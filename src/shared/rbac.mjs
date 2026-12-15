export const ROLES = ["admin", "marketing", "finance", "operations"]; // exact spellings React uses

export function isValidRole(role) {
  return ROLES.includes(role);                // true only if role is in the list ("Admin" fails)
}

export function canAccess(role, allowedRoles) {
  return isValidRole(role) && allowedRoles.includes(role);
  // && means AND: the role must be a known role AND be in this route's allowed list
}

// Each employee role has its own business module.
export const ROLE_MODULES = {
  marketing: "marketing",
  finance: "finance",
  operations: "operations",
};