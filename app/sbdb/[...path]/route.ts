import { almfrjeEnv } from '@/lib/almfrje-env';

// وسيط قاعدة بيانات المفارجة عبر نطاق الموقع (/sbdb).
// بعض الشبكات تحجب نطاق Supabase مباشرة، فيحوّل العميل اتصاله إلى هذا المسار.
// كان الوسيط معرّفاً كـ rewrite في next.config.mjs فقط، لكن على Cloudflare
// Workers (OpenNext) لا يُمرَّر rewrite إلى وجهة خارجية، ففشل «عبر الموقع»
// أيضاً. هذا المسار الخادمي الحقيقي يمرّر الطلب بنفسه فيعمل على Workers.
// الوجهة ثابتة من بيئة المفارجة وحدها — لا يُمرَّر لأي نطاق آخر.
export const dynamic = 'force-dynamic';

const ALLOWED_PREFIXES = ['auth/v1/', 'rest/v1/', 'storage/v1/'];
const FALLBACK_URL = 'https://noupszhgfyqhfotokabj.supabase.co';

// ترويسات لا تُمرَّر كما هي (تخصّ الاتصال الحالي لا الوجهة).
const HOP_HEADERS = new Set([
  'host', 'connection', 'keep-alive', 'transfer-encoding', 'te', 'trailer',
  'upgrade', 'proxy-authorization', 'proxy-authenticate', 'content-length',
  'cf-connecting-ip', 'cf-ipcountry', 'cf-ray', 'cf-visitor', 'x-forwarded-for',
  'x-forwarded-host', 'x-forwarded-proto', 'x-real-ip',
]);

async function proxy(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const joined = (path || []).join('/');
  if (!ALLOWED_PREFIXES.some((p) => (joined + '/').startsWith(p))) {
    return Response.json({ ok: false, error: 'مسار غير مسموح' }, { status: 404 });
  }
  const base = (almfrjeEnv().url || FALLBACK_URL).replace(/\/+$/, '');
  const src = new URL(req.url);
  const target = `${base}/${joined}${src.search}`;

  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (!HOP_HEADERS.has(key.toLowerCase())) headers.set(key, value);
  });

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      redirect: 'manual',
    });
  } catch {
    return Response.json(
      { ok: false, error: 'تعذّر الوصول لقاعدة البيانات عبر الموقع' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const outHeaders = new Headers(upstream.headers);
  outHeaders.delete('content-encoding');
  outHeaders.delete('content-length');
  outHeaders.delete('transfer-encoding');
  outHeaders.set('Cache-Control', 'no-store');
  return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
export const OPTIONS = proxy;
