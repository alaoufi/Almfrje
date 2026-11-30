import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getCloudflareContext } from '@opennextjs/cloudflare';

// جذر الموقع. على Cloudflare Workers لا تُخدَم الملفات الثابتة عبر rewrite، فيُعالَج الجذر هنا:
// - co.alaoufi.me/ ← تُعرض حاسبة التكاليف (public/costs/index.html) على الجذر نفسه بلا /costs/
// - غيره ← تحويل إلى تطبيق المفرجي /almfrje/
export const dynamic = 'force-dynamic';

const NO_CACHE = 'no-store, no-cache, must-revalidate, max-age=0';

async function costsHtml(url: string): Promise<string | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const assets = (env as unknown as { ASSETS?: { fetch: (u: string) => Promise<Response> } }).ASSETS;
    if (assets) {
      for (const p of ['/costs/', '/costs/index.html']) {
        const r = await assets.fetch(new URL(p, url).toString());
        if (r.ok) return await r.text();
      }
    }
  } catch {
    // خارج Cloudflare (تشغيل محلي): نقرأ الملف من public مباشرة
  }
  try {
    return await readFile(path.join(process.cwd(), 'public', 'costs', 'index.html'), 'utf8');
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const host = (req.headers.get('host') || '').toLowerCase().split(':')[0];
  if (host === 'co.alaoufi.me') {
    const html = await costsHtml(req.url);
    if (html) {
      return new Response(html, {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': NO_CACHE },
      });
    }
    return Response.redirect(new URL('/costs/', req.url), 307);
  }
  return Response.redirect(new URL('/almfrje/', req.url), 307);
}
