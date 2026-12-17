import { unauthorized, forbidden } from "./response.mjs";
import { verifySessionToken } from "./jwt.mjs";
import {
  isValidRole,
  canAccess,
  ROLE_MODULES
} from "./rbac.mjs";
import { getDb } from "./db.mjs";

function readBearerToken(event) {
  const header = event.headers?.authorization;
  if (typeof header !== "string") return null;

  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;

  return token;
}

export async function authenticate(event, allowedRoles) {
  const token = readBearerToken(event);
  if (!token) return { error: unauthorized() };

  const payload = verifySessionToken(token);

  if (!payload || !payload.sub) {
    return { error: unauthorized() };
  }

  const db = await getDb();

  const account = await db.collection("users").findOne(
    { id: String(payload.sub) },
    {
      projection: {
        _id: 0,
        id: 1,
        name: 1,
        role: 1,
        status: 1,
        passwordVersion: 1
      }
    }
  );

  if (!account || account.status === "inactive" || !isValidRole(account.role)) {
    return { error: unauthorized() };
  }
  // Reject login tokens created before a password reset.
if (
  Number(payload.passwordVersion ?? 0) !==
  Number(account.passwordVersion ?? 0)
) {
  return { error: unauthorized() };
}

 if (!canAccess(account.role, allowedRoles)) {
  return { error: forbidden() };
}

// Admin always retains access.
// Other roles must have their module permission enabled.
if (account.role !== "admin") {
  const setting = await db.collection("role_permissions").findOne(
    { role: account.role },
    { projection: { _id: 0, enabled: 1 } }
  );

  // Existing roles remain enabled unless Admin disables them.
  if (setting?.enabled === false) {
    return { error: forbidden() };
  }
}

  return {
    user: {
      id: account.id,
      name: account.name,
      role: account.role,
      tokenId: payload.jti,
      tokenExp: payload.exp
    }
  };
}