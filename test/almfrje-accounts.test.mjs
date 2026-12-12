import test from 'node:test';
import assert from 'node:assert/strict';
import { findAuthUserByEmail, listAllAuthUsers, orphanAccounts, phoneOfAuthUser } from '../lib/almfrje-accounts.ts';

const fakeAdmin = (users, perPageSeen = []) => ({
  auth: { admin: { listUsers: async ({ page, perPage }) => {
    perPageSeen.push(page);
    return { data: { users: users.slice((page - 1) * perPage, page * perPage) }, error: null };
  } } },
});

test('orphanAccounts keeps only almfrje logins without a member row, never the guest', () => {
  const users = [
    { id: 'a', email: '0500000001@almfrje.app' },
    { id: 'b', email: '0500000002@almfrje.app' },
    { id: 'g', email: 'guest@almfrje.app' },
    { id: 'x', email: 'someone@example.com' },
  ];
  assert.deepEqual(orphanAccounts(users, ['a']).map((u) => u.id), ['b']);
});

test('findAuthUserByEmail matches case-insensitively and returns null when missing', async () => {
  const admin = fakeAdmin([{ id: 'a', email: '0500000001@almfrje.app' }]);
  assert.equal((await findAuthUserByEmail(admin, '0500000001@ALMFRJE.app')).id, 'a');
  assert.equal(await findAuthUserByEmail(admin, 'none@almfrje.app'), null);
});

test('listAllAuthUsers follows pagination until a short page', async () => {
  const users = Array.from({ length: 1500 }, (_, i) => ({ id: String(i), email: `${i}@almfrje.app` }));
  const pages = [];
  assert.equal((await listAllAuthUsers(fakeAdmin(users, pages))).length, 1500);
  assert.deepEqual(pages, [1, 2]);
});

test('phoneOfAuthUser prefers metadata, falls back to the email prefix', () => {
  assert.equal(phoneOfAuthUser({ id: '1', email: '0511111111@almfrje.app', user_metadata: { phone: '0522222222' } }), '0522222222');
  assert.equal(phoneOfAuthUser({ id: '1', email: '0511111111@almfrje.app' }), '0511111111');
});
