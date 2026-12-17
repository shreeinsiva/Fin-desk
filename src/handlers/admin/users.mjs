import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { writeAuditLog } from "../../shared/audit.mjs";

import {
  ok,
  json,
  badRequest,
  notFound
} from "../../shared/response.mjs";

import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";
import {
  parseListParams,
  parseEnum,
  buildSearchFilter,
  readJsonBody
} from "../../shared/request.mjs";

import { paginate } from "../../shared/pagination.mjs";
import { ROLES } from "../../shared/rbac.mjs";

const USER_STATUSES = ["active", "inactive"];

const SORTABLE = [
  "id",
  "name",
  "email",
  "role",
  "status",
  "createdAt"
];

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status ?? "active",
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null
  };
}

function auditUser(user) {
  return {
    name: user.name,
    role: user.role,
    status: user.status ?? "active",
  };
}

function validEmail(email) {
  return (
    typeof email === "string" &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

// GET /admin/users
export const listHandler = route(["admin"], async (event, currentUser) => {
    const list = parseListParams(event, {
    sortable: SORTABLE,
    defaultSortBy: "name",
    defaultSortOrder: "asc"
  });

  if (list.error) return list.error;

  const role = parseEnum(event, "role", ROLES);
  if (role.error) return role.error;

  const status = parseEnum(event, "status", USER_STATUSES);
  if (status.error) return status.error;

  const clauses = [];

  const searchFilter = buildSearchFilter(
    list.params.search,
    ["name", "email"]
  );

  if (Object.keys(searchFilter).length) {
    clauses.push(searchFilter);
  }

  if (role.value) {
    clauses.push({ role: role.value });
  }

  if (status.value === "active") {
    // Existing seeded accounts without status count as active.
    clauses.push({
      $or: [
        { status: "active" },
        { status: { $exists: false } }
      ]
    });
  } else if (status.value === "inactive") {
    clauses.push({ status: "inactive" });
  }

  const filter = clauses.length
    ? { $and: clauses }
    : {};

  const db = await getDb();

  const result = await paginate(
    db.collection("users"),
    filter,
    list.params
  );

  return ok({
    ...result,
    data: result.data.map(publicUser)
  });
});

// POST /admin/users
export const createHandler = route(["admin"], async (event, currentUser) => {
  const body = readJsonBody(event);
  if (!body) return badRequest("Request body must be valid JSON.");

  const { name, email, role, password } = body;

  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    return badRequest("Name is required and must be at most 100 characters.");
  }

  const normalizedEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!validEmail(normalizedEmail)) {
    return badRequest("A valid email address is required.");
  }

  if (!ROLES.includes(role)) {
    return badRequest(`Role must be one of: ${ROLES.join(", ")}.`);
  }

  // This is the initial password when creating an employee,
  // not a password-reset feature.
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    return badRequest("Initial password must be between 12 and 128 characters.");
  }

  const db = await getDb();
  const users = db.collection("users");

  const existing = await users.findOne({ email: normalizedEmail });

  if (existing) {
    return json(409, { message: "An employee with this email already exists." });
  }

  const now = new Date().toISOString();

  const newUser = {
    id: `usr_${randomUUID()}`,
    name: name.trim(),
    email: normalizedEmail,
    role,
    passwordHash: await bcrypt.hash(password, 12),
    status: "active",
    createdAt: now,
    updatedAt: now
  };

  await users.insertOne(newUser);

await writeAuditLog(db, {
  actor: currentUser,
  action: "employee.created",
  entityType: "employee",
  entityId: newUser.id,
  after: auditUser(newUser),
});

return json(201, publicUser(newUser));
});

// PATCH /admin/users/{id}
export const updateHandler = route(["admin"], async (event, currentUser) => {
  const id = event.pathParameters?.id;

  if (typeof id !== "string" || !id) {
    return badRequest("Invalid employee id.");
  }

  const body = readJsonBody(event);
  if (!body) return badRequest("Request body must be valid JSON.");

  const allowedFields = ["name", "email", "role"];

  if (Object.keys(body).some((key) => !allowedFields.includes(key))) {
    return badRequest("Only name, email and role can be updated here.");
  }

  const db = await getDb();
  const users = db.collection("users");

  const existing = await users.findOne({ id });

  if (!existing) return notFound("Employee not found.");

  const changes = {};

  if (Object.hasOwn(body, "name")) {
    if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 100) {
      return badRequest("Invalid employee name.");
    }

    changes.name = body.name.trim();
  }

  if (Object.hasOwn(body, "email")) {
    const email = typeof body.email === "string"
      ? body.email.trim().toLowerCase()
      : "";

    if (!validEmail(email)) {
      return badRequest("A valid email address is required.");
    }

    const duplicate = await users.findOne({
      email,
      id: { $ne: id }
    });

    if (duplicate) {
      return json(409, { message: "An employee with this email already exists." });
    }

    changes.email = email;
  }

  if (Object.hasOwn(body, "role")) {
    if (!ROLES.includes(body.role)) {
      return badRequest(`Role must be one of: ${ROLES.join(", ")}.`);
    }

    if (currentUser.id === id && body.role !== "admin") {
      return badRequest("You cannot change your own Admin role.");
    }

    if (
      existing.role === "admin" &&
      existing.status !== "inactive" &&
      body.role !== "admin"
    ) {
      const activeAdmins = await users.countDocuments({
        role: "admin",
        status: { $ne: "inactive" }
      });

      if (activeAdmins <= 1) {
        return badRequest("At least one active Admin must remain.");
      }
    }

    changes.role = body.role;
  }

  if (!Object.keys(changes).length) {
    return badRequest("Provide at least one field to update.");
  }

  changes.updatedAt = new Date().toISOString();

  await users.updateOne({ id }, { $set: changes });

 const updated = await users.findOne({ id });

await writeAuditLog(db, {
  actor: currentUser,
  action:
    body.status === "inactive"
      ? "employee.deactivated"
      : "employee.activated",
  entityType: "employee",
  entityId: id,
  before: auditUser(existing),
  after: auditUser(updated),
});

return ok(publicUser(updated));
});

// PATCH /admin/users/{id}/status
export const statusHandler = route(["admin"], async (event, currentUser) => {
  const id = event.pathParameters?.id;

  if (typeof id !== "string" || !id) {
    return badRequest("Invalid employee id.");
  }

  const body = readJsonBody(event);
  if (!body) return badRequest("Request body must be valid JSON.");

  if (
    Object.keys(body).length !== 1 ||
    !USER_STATUSES.includes(body.status)
  ) {
    return badRequest("Status must be active or inactive.");
  }

  const db = await getDb();
  const users = db.collection("users");

  const existing = await users.findOne({ id });

  if (!existing) return notFound("Employee not found.");

  if (currentUser.id === id && body.status === "inactive") {
    return badRequest("You cannot deactivate your own account.");
  }

  if (
    existing.role === "admin" &&
    existing.status !== "inactive" &&
    body.status === "inactive"
  ) {
    const activeAdmins = await users.countDocuments({
      role: "admin",
      status: { $ne: "inactive" }
    });

    if (activeAdmins <= 1) {
      return badRequest("At least one active Admin must remain.");
    }
  }

  await users.updateOne(
    { id },
    {
      $set: {
        status: body.status,
        updatedAt: new Date().toISOString()
      }
    }
  );

  const updated = await users.findOne({ id });

await writeAuditLog(db, {
  actor: currentUser,
  action: "employee.updated",
  entityType: "employee",
  entityId: id,
  before: auditUser(existing),
  after: {
    ...auditUser(updated),
    emailChanged: existing.email !== updated.email,
  },
});

return ok(publicUser(updated));
});

// DELETE /admin/users/{id}
export const deleteHandler = route(["admin"], async (event, currentUser) => {
  const id = event.pathParameters?.id;

  if (typeof id !== "string" || !id) {
    return badRequest("Invalid employee id.");
  }

  // An Admin cannot delete their own account.
  if (currentUser.id === id) {
    return badRequest("You cannot delete your own account.");
  }

  const db = await getDb();
  const users = db.collection("users");

  const existing = await users.findOne({ id });

  if (!existing) {
    return notFound("Employee not found.");
  }

  // Deactivate the account before permanently deleting it.
  if (existing.status !== "inactive") {
    return badRequest("Deactivate the employee before permanently deleting the account.");
  }

  // Never allow the system to lose its last active Admin.
  if (existing.role === "admin") {
    const activeAdmins = await users.countDocuments({
      id: { $ne: id },
      role: "admin",
      status: { $ne: "inactive" },
    });

    if (activeAdmins < 1) {
      return badRequest("At least one active Admin must remain.");
    }
  }

  const result = await users.deleteOne({ id });

  if (result.deletedCount !== 1) {
    return notFound("Employee not found.");
  }

 await writeAuditLog(db, {
  actor: currentUser,
  action: "employee.deleted",
  entityType: "employee",
  entityId: id,
  before: auditUser(existing),
  after: null,
});

return ok({
  message: "Employee account permanently deleted.",
  id,
});
});