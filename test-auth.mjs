import { handler as login } from "./src/handlers/auth/login.mjs";
import { handler as logout } from "./src/handlers/auth/logout.mjs";
import { closeDb } from "./src/shared/db.mjs";

process.env.JWT_SECRET = "test-only-secret-change-me-0123456789abcdef";

const EMAIL = "admin@findesk.internal";
const PASSWORD = "Admin@123";   // the plain password you hashed

const post = (obj) => ({ body: JSON.stringify(obj) });   // fake API Gateway event
const show = (label, r) => console.log(label, "=>", r.statusCode, r.body.slice(0, 80));

const good = await login(post({ email: EMAIL, password: PASSWORD }));
show("1 correct login        ", good);
show("2 wrong password       ", await login(post({ email: EMAIL, password: "wrong" })));
show("3 unknown email        ", await login(post({ email: "nobody@x.com", password: "wrong" })));
show("4 missing password     ", await login(post({ email: EMAIL })));
show("5 broken body          ", await login({ body: "{not json" }));

const token = JSON.parse(good.body).token;
show("6 logout with token    ", await logout({ headers: { authorization: `Bearer ${token}` } }));
show("7 logout without token ", await logout({ headers: {} }));


for (const [email, pw] of [
  ["marketing@findesk.internal", "Marketing@123"],
  ["finance@findesk.internal", "Finance@123"],
  ["operations@findesk.internal", "Operations@123"],
]) {
  const r = await login(post({ email, password: pw }));
  const b = JSON.parse(r.body);
  console.log("login", email, "=>", r.statusCode, b.role, b.name);
}
await closeDb();