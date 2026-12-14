import jwt from "jsonwebtoken";
import { signSessionToken } from "./src/shared/jwt.mjs";
import { authenticate } from "./src/shared/auth.mjs";

process.env.JWT_SECRET = "test-only-secret-change-me-0123456789abcdef"; // test value only

const bearer = (t) => ({ headers: { authorization: `Bearer ${t}` } }); // fake API Gateway event
const show = (label, r) =>
  console.log(label, "=>", r.error ? r.error.statusCode : "OK, role=" + r.user.role);

const { token, expiresAt } = signSessionToken({ id: "u1", role: "finance", name: "Test" });
console.log("expiresAt:", expiresAt);

show("1 finance on finance route ", authenticate(bearer(token), ["admin", "finance"]));
show("2 finance on admin route   ", authenticate(bearer(token), ["admin"]));
show("3 no header                ", authenticate({ headers: {} }, ["admin"]));
show("4 garbage token            ", authenticate(bearer("abc.def.ghi"), ["admin"]));
show("5 tampered token           ", authenticate(bearer(token + "x"), ["admin", "finance"]));

const expired = jwt.sign({ role: "admin", name: "x" }, process.env.JWT_SECRET, { expiresIn: -10 });
show("6 expired token            ", authenticate(bearer(expired), ["admin"]));

const fakeRole = jwt.sign({ role: "hacker", name: "x" }, process.env.JWT_SECRET, { expiresIn: "1h" });
show("7 valid signature, bad role", authenticate(bearer(fakeRole), ["admin"]));