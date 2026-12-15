import { serverError } from "./response.mjs";
import { authenticate } from "./auth.mjs";

export function route(allowedRoles, work) {
  return async (event) => {
    try {
const auth = await authenticate(event, allowedRoles);
      if (auth.error) return auth.error;
      return await work(event, auth.user);
    } catch (err) {
      console.error("handler failed:", err?.name);
      return serverError();
    }
  };
}