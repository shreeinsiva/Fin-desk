import test from "node:test";
import assert from "node:assert/strict";
import { route } from "./src/shared/handler.mjs";
import { signSessionToken } from "./src/shared/jwt.mjs";
import { ok } from "./src/shared/response.mjs";

process.env.JWT_SECRET = "test-only-secret-change-me-0123456789abcdef";

const bearer = (role) => ({ headers: { authorization: `Bearer ${signSessionToken({ id: "u1", role, name: "T" }).token}` } });

test("no token gives 401", async () => {
  const h = route(["admin"], async () => ok({}));
  assert.equal((await h({ headers: {} })).statusCode, 401);
});

test("wrong role gives 403, right role gives 200", async () => {
  const h = route(["admin", "finance"], async () => ok({ fine: true }));
  assert.equal((await h(bearer("marketing"))).statusCode, 403);
  assert.equal((await h(bearer("finance"))).statusCode, 200);
  assert.equal((await h(bearer("admin"))).statusCode, 200);
});

test("the work function receives the verified user", async () => {
  const h = route(["admin"], async (event, user) => ok({ role: user.role, name: user.name }));
  assert.deepEqual(JSON.parse((await h(bearer("admin"))).body), { role: "admin", name: "T" });
});

test("a crash inside the work becomes a safe 500 with no details", async () => {
  const h = route(["admin"], async () => { throw new Error("db password is hunter2"); });
  const r = await h(bearer("admin"));
  assert.equal(r.statusCode, 500);
  assert.ok(!r.body.includes("hunter2"));
});