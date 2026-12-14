import { ok, serverError } from "../../shared/response.mjs";
import { authenticate } from "../../shared/auth.mjs";
import { ROLES } from "../../shared/rbac.mjs";

export async function handler(event) {
  try {
    const auth = authenticate(event, ROLES);   // any of the 4 roles may log out
    if (auth.error) return auth.error;         // bad or expired token: 401
    return ok({ success: true });
  } catch (err) {
    console.error("logout failed:", err.name);
    return serverError();
  }
}