import test, { after } from "node:test";
import assert from "node:assert/strict";
import { handler as login } from "../src/handlers/auth/login.mjs";
import { handler as summary } from "../src/handlers/marketing/summary.mjs";
import { handler as users } from "../src/handlers/marketing/users.mjs";
import { closeDb } from "../src/shared/db.mjs";

async function tokenFor(email, password) {
  const r = await login({ body: JSON.stringify({ email, password }) });
  assert.equal(r.statusCode, 200, `login failed for ${email}`);
  return JSON.parse(r.body).token;
}
const asUser = (token) => ({ headers: { authorization: `Bearer ${token}` } });

const tokens = {
  marketing: await tokenFor("marketing@findesk.internal", "Marketing@123"),
  admin: await tokenFor("admin@findesk.internal", "Admin@123"),
  finance: await tokenFor("finance@findesk.internal", "Finance@123"),
};

after(closeDb);

test("missing token returns 401", async () => {
  assert.equal((await summary({ headers: {} })).statusCode, 401);
});

test("finance receives 403", async () => {
  assert.equal((await summary(asUser(tokens.finance))).statusCode, 403);
});

test("marketing and admin can read the summary", async () => {
  assert.equal((await summary(asUser(tokens.marketing))).statusCode, 200);
  assert.equal((await summary(asUser(tokens.admin))).statusCode, 200);
});

test("the answer has exactly the four contract fields, all numbers", async () => {
  const body = JSON.parse((await summary(asUser(tokens.marketing))).body);
  assert.deepEqual(Object.keys(body).sort(), ["organicCount", "recentSignups", "referralCount", "totalUsers"]);
  for (const value of Object.values(body)) assert.equal(typeof value, "number");
});

test("totalUsers matches the total shown by the users table", async () => {
  const sum = JSON.parse((await summary(asUser(tokens.marketing))).body);
  const list = JSON.parse((await users({ ...asUser(tokens.marketing), queryStringParameters: { limit: "1" } })).body);
  assert.equal(sum.totalUsers, list.total);
});

test("the numbers make sense together", async () => {
  const s = JSON.parse((await summary(asUser(tokens.marketing))).body);
  assert.ok(s.totalUsers > 0);
  assert.ok(s.recentSignups <= s.totalUsers);
  assert.ok(s.organicCount + s.referralCount <= s.totalUsers);
});