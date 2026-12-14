import { unauthorized, forbidden } from "./response.mjs";
import { verifySessionToken } from "./jwt.mjs";
import { isValidRole, canAccess } from "./rbac.mjs";

function readBearerToken(event) {
  const header = event.headers?.authorization;
  if (typeof header !== "string") return null;
  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token;
}

export function authenticate(event, allowedRoles) {
  const token = readBearerToken(event);
  if (!token) return { error: unauthorized() };

  const payload = verifySessionToken(token);
  if (!payload || !isValidRole(payload.role)) {
    return { error: unauthorized() };
  }
  if (!canAccess(payload.role, allowedRoles)) {
    return { error: forbidden() };
  }
  return {
    user: { id: payload.sub, role: payload.role, name: payload.name,
            tokenId: payload.jti, tokenExp: payload.exp },
  };
}