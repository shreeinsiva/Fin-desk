import { getDb } from "../../shared/db.mjs";
import bcrypt from "bcryptjs";
import { ok, badRequest, unauthorized, serverError } from "../../shared/response.mjs";
import { signSessionToken } from "../../shared/jwt.mjs";



// Used when the email does not exist, so the answer takes the same time either way.
// Otherwise an attacker could measure "fast = no such email, slow = email exists".
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

function parseBody(event) {                    // event.body is TEXT (or base64 text)
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;
    const parsed = JSON.parse(raw);            // text -> object
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;                               // missing or broken JSON
  }
}

export async function handler(event) {        // the function Lambda calls
  try {
    const body = parseBody(event);
    if (!body) return badRequest("Request body must be valid JSON.");

    const { email, password } = body;          // pull two values out of the object
    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return badRequest("Email and password are required.");
    }
    if (email.length > 254 || password.length > 128) {
      return unauthorized("Invalid email or password."); // absurdly long input: no work for us
    }

const db = await getDb();
const user = await db.collection("users").findOne(
  { email: email.trim().toLowerCase() },
 {
  projection: {
    _id: 0,
    id: 1,
    name: 1,
    role: 1,
    passwordHash: 1,
    status: 1,
    passwordVersion: 1
  }
}
);    

    const matches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

    if (!user || !matches || user.status === "inactive") {
      return unauthorized("Invalid email or password."); // SAME message: never reveal which was wrong
    }

    const { token, expiresAt } = signSessionToken(user);
    return ok({ token, role: user.role, name: user.name, expiresAt }); // exactly the contract
  } catch (err) {
    console.error("login failed:", err.name);  // log the error TYPE only, never password or token
    return serverError();
  }
}