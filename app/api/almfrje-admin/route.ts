import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { almfrjeEnv, almfrjeEnvOk } from '@/lib/almfrje-env';
import { listAllAuthUsers, orphanAccounts, phoneOfAuthUser } from '@/lib/almfrje-accounts';
import { normalizePhone } from '@/lib/almfrje-phone';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// عمليات إدارية على مستخدمي المفارجة (تعديل اسم/جوال/كلمة مرور أي مستخدم).
// تتطلّب الخدمة service_role (لا يُكشف للمتصفّح)، لذا تُنفَّذ على الخادم فقط بعد
// التحقّق من أن المُستدعي مديرٌ مفعّل عبر رمز جلسته (access token).

async function handle(request: NextRequest) {
  // قاعدة المفارجة المعزولة (مع رجوع للمشتركة) — حتى تستهدف نفس قاعدة بيانات التطبيق.
  const env = almfrjeEnv();
  if (!almfrjeEnvOk(env)) {
    return NextResponse.json({ ok: false, error: 'إعداد الخادم ناقص (SUPABASE_SERVICE_ROLE_KEY)' }, { status: 500 });
  }
  const url = env.url!;
  const anon = env.anon!;
  const service = env.service!;

  // ١) تحقّق من هوية المُستدعي عبر رمز الجلسة
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return NextResponse.json({ ok: false, error: 'غير مصرح' }, { status: 401 });

  const asUser = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: ures, error: uerr } = await asUser.auth.getUser();
  if (uerr || !ures?.user) return NextResponse.json({ ok: false, error: 'جلسة غير صالحة' }, { status: 401 });
  const callerId = ures.user.id;

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  // ٢) تأكّد أن المُستدعي مديرٌ مفعّل
  const { data: meRow } = await admin.from('almfrje_members').select('role,is_active').eq('user_id', callerId).maybeSingle();
  if (!meRow || meRow.role !== 'admin' || !meRow.is_active) {
    return NextResponse.json({ ok: false, error: 'للمدير فقط' }, { status: 403 });
  }

  // ٣) نفّذ التعديل المطلوب
  let body: { action?: string; user_id?: string; full_name?: string; phone?: string; username?: string | null; pin?: string; person_id?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, error: 'طلب غير صالح' }, { status: 400 }); }
  const action = String(body.action || '');

  // حسابات دخول بلا صفّ عضوية (يتيمة): أصحابها يرون «بانتظار التفعيل» ولا يظهرون في الكشوف.
  if (action === 'orphans') {
    try {
      const users = await listAllAuthUsers(admin);
      const { data: mems, error: me } = await admin.from('almfrje_members').select('user_id');
      if (me) throw new Error(me.message);
      const orphans = orphanAccounts(users, (mems || []).map((r) => String((r as { user_id: string }).user_id)));
      // اقتراح ربط بالشجرة: شخصٌ حيّ جواله في ملفه يطابق جوال الحساب
      const phones = orphans.map((u) => normalizePhone(phoneOfAuthUser(u))).filter((x) => x.length >= 9);
      const byPhone = new Map<string, number>();
      if (phones.length) {
        const { data: ps } = await admin.from('almfrje_persons').select('id,phone,status').in('phone', phones);
        for (const r of (ps || []) as { id: number; phone: string; status?: string }[]) {
          if (r.status !== 'dead') byPhone.set(normalizePhone(r.phone), r.id);
        }
      }
      return NextResponse.json({ ok: true, orphans: orphans.map((u) => {
        const meta = (u.user_metadata || {}) as Record<string, unknown>;
        const phone = normalizePhone(phoneOfAuthUser(u));
        return { user_id: u.id, phone, full_name: String(meta.full_name || ''), created_at: u.created_at || null,
          last_sign_in_at: u.last_sign_in_at || null, person_id: byPhone.get(phone) || null };
      }) });
    } catch (e) {
      return NextResponse.json({ ok: false, error: 'تعذّر جلب الحسابات: ' + (e as Error).message }, { status: 500 });
    }
  }

  const targetId = body.user_id;
  if (!targetId) return NextResponse.json({ ok: false, error: 'user_id مطلوب' }, { status: 400 });

  // إعادة ربط حسابٍ يتيم بالعضوية وتفعيله (زائر مسجَّل مفعّل، مع ربطه بشخصه إن عُرف)
  if (action === 'restore') {
    const { data: au, error: ae } = await admin.auth.admin.getUserById(targetId);
    if (ae || !au?.user) return NextResponse.json({ ok: false, error: 'لم يُعثر على حساب الدخول' }, { status: 404 });
    const meta = (au.user.user_metadata || {}) as Record<string, unknown>;
    const phone = normalizePhone(phoneOfAuthUser(au.user));
    const pid = Number(body.person_id) > 0 ? Number(body.person_id) : null;
    let full_name = String(body.full_name || meta.full_name || '').trim();
    if (!full_name && pid) {
      const { data: pp } = await admin.from('almfrje_persons').select('name').eq('id', pid).maybeSingle();
      full_name = String((pp as { name?: string } | null)?.name || '');
    }
    const { error } = await admin.from('almfrje_members').upsert({
      user_id: targetId, full_name: full_name || phone, phone: phone || null, role: 'viewer',
      is_active: true, perms: {}, person_id: pid,
    }, { onConflict: 'user_id' });
    if (error) return NextResponse.json({ ok: false, error: 'تعذّر التفعيل: ' + error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // حذف الحساب نهائياً: صفّ العضوية + حساب الدخول معاً (فيستطيع صاحبه التسجيل من جديد بجواله)
  if (action === 'delete_account') {
    if (targetId === callerId) return NextResponse.json({ ok: false, error: 'لا يمكنك حذف حسابك' }, { status: 400 });
    const { error: de } = await admin.from('almfrje_members').delete().eq('user_id', targetId);
    if (de) return NextResponse.json({ ok: false, error: 'تعذّر حذف العضوية: ' + de.message }, { status: 500 });
    const { error: ue } = await admin.auth.admin.deleteUser(targetId);
    if (ue && !/not.?found/i.test(ue.message)) return NextResponse.json({ ok: false, error: 'حُذفت العضوية وتعذّر حذف حساب الدخول: ' + ue.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // تحديث جدول الأعضاء (الاسم/الجوال/اسم المستخدم)
  const memberUpd: Record<string, unknown> = {};
  if (typeof body.full_name === 'string') memberUpd.full_name = body.full_name;
  if (typeof body.phone === 'string') memberUpd.phone = body.phone;
  if (body.username !== undefined) memberUpd.username = body.username || null;
  if (Object.keys(memberUpd).length) {
    const { error } = await admin.from('almfrje_members').update(memberUpd).eq('user_id', targetId);
    if (error) return NextResponse.json({ ok: false, error: 'تعذّر تحديث البيانات: ' + error.message }, { status: 500 });
  }

  // تحديث بيانات المصادقة (البريد المشتق من الجوال + كلمة المرور)
  const authUpd: { email?: string; password?: string; email_confirm?: boolean } = {};
  if (typeof body.phone === 'string' && body.phone) { authUpd.email = `${body.phone}@almfrje.app`; authUpd.email_confirm = true; }
  if (typeof body.pin === 'string' && body.pin.length >= 4) authUpd.password = `${body.pin}@Almfrje`;   // كلمة مرور حرّة ٤ خانات فأكثر
  if (authUpd.email || authUpd.password) {
    const { error } = await admin.auth.admin.updateUserById(targetId, authUpd);
    if (error) return NextResponse.json({ ok: false, error: 'تعذّر تحديث الدخول: ' + error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function POST(request: NextRequest) { return handle(request); }
