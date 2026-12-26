import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('sbdb proxy is a real server route (Workers cannot proxy via rewrite)', async () => {
  const route = await readFile(new URL('../app/sbdb/[...path]/route.ts', import.meta.url), 'utf8');
  // وجهة ثابتة من بيئة المفارجة، ومسارات Supabase اللازمة فقط
  assert.match(route, /almfrjeEnv\(\)\.url/);
  for (const p of ['auth/v1/', 'rest/v1/', 'storage/v1/']) assert.ok(route.includes(p), p);
  assert.match(route, /export const GET = proxy/);
  assert.match(route, /export const POST = proxy/);
  assert.match(route, /no-store/);
});
