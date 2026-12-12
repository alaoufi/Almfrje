// =============================================================================
//  حسابات الدخول (Supabase Auth) وصفوف العضوية — منطق خادم مشترك لمسارات المفرجي.
// =============================================================================
//  «الحساب اليتيم»: حساب دخول موجود في المصادقة بلا صفّ في almfrje_members.
//  ينشأ حين يُحذف صفّ العضوية وحده (رفض طلب/حذف حساب قديم). صاحبه يدخل فيرى
//  «حسابك بانتظار التفعيل» إلى الأبد، ولا يظهر للإدارة، وإعادة تسجيله تُرفض
//  بـ«مسجّل مسبقاً». هذه الأدوات تكشفه وتعيد ربطه أو تحذفه نهائياً.
// =============================================================================

export const GUEST_EMAIL = 'guest@almfrje.app';

export type AuthUserLite = {
  id: string;
  email?: string | null;
  created_at?: string;
  last_sign_in_at?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

type ListUsersResult = { data: { users: AuthUserLite[] } | null; error: { message: string } | null };
export type AuthAdminLike = {
  auth: { admin: { listUsers: (o: { page: number; perPage: number }) => Promise<ListUsersResult> } };
};

const PER_PAGE = 1000;
const MAX_PAGES = 50;

/** كل حسابات الدخول (بالصفحات). */
export async function listAllAuthUsers(admin: AuthAdminLike): Promise<AuthUserLite[]> {
  const out: AuthUserLite[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: PER_PAGE });
    if (error) throw new Error(error.message);
    const users = (data && data.users) || [];
    out.push(...users);
    if (users.length < PER_PAGE) break;
  }
  return out;
}

/** حساب الدخول بهذا البريد (مطابقة بلا حساسية حالة الأحرف) أو null. */
export async function findAuthUserByEmail(admin: AuthAdminLike, email: string): Promise<AuthUserLite | null> {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return null;
  const all = await listAllAuthUsers(admin);
  return all.find((u) => String(u.email || '').toLowerCase() === target) || null;
}

/** الحسابات اليتيمة لموقع المفرجي: بريد @almfrje.app (عدا الزائر) بلا صفّ عضوية. */
export function orphanAccounts(users: AuthUserLite[], memberIds: Iterable<string>): AuthUserLite[] {
  const has = new Set(memberIds);
  return users.filter((u) => {
    const e = String(u.email || '').toLowerCase();
    return e.endsWith('@almfrje.app') && e !== GUEST_EMAIL && !has.has(u.id);
  });
}

/** الجوال المشتق من بريد الدخول (05XXXXXXXX@almfrje.app) أو من بيانات الحساب. */
export function phoneOfAuthUser(u: AuthUserLite): string {
  const meta = (u.user_metadata || {}) as Record<string, unknown>;
  const fromMeta = String(meta.phone || '').trim();
  if (fromMeta) return fromMeta;
  return String(u.email || '').split('@')[0] || '';
}
