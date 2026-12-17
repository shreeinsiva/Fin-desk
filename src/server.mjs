import {
  listHandler as adminUsers,
  createHandler as adminUsersCreate,
  updateHandler as adminUserUpdate,
  statusHandler as adminUserStatus,
  deleteHandler as adminUserDelete,
} from "./handlers/admin/users.mjs";
import { handler as financeTransactionsExport } from "./handlers/finance/transactionsExport.mjs";
import { handler as operationsKycExport } from "./handlers/operations/kycexport.mjs";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { closeDb } from "./shared/db.mjs";
import { json, serverError } from "./shared/response.mjs";
import { handler as adminLoans } from "./handlers/admin/loans.mjs";
import { handler as adminLoansExport } from "./handlers/admin/loansexport.mjs";
import { handler as adminLoanStatus } from "./handlers/admin/loanstatus.mjs";
import { handler as adminSummary } from "./handlers/admin/summary.mjs";
import { handler as login } from "./handlers/auth/login.mjs";
import { handler as logout } from "./handlers/auth/logout.mjs";
import { handler as forgotPassword } from "./handlers/auth/forgotpassword.mjs";
import { handler as resetPassword } from "./handlers/auth/resetpassword.mjs";
import { handler as financeSummary } from "./handlers/finance/summary.mjs";
import { handler as financeTransactions } from "./handlers/finance/transactions.mjs";
import { handler as marketingSummary } from "./handlers/marketing/summary.mjs";
import { handler as marketingUsers } from "./handlers/marketing/users.mjs";
import { handler as marketingUsersExport } from "./handlers/marketing/usersexport.mjs";
import { handler as operationsKyc } from "./handlers/operations/kyc.mjs";
import { handler as operationsKycStatus } from "./handlers/operations/kycStatus.mjs";
import { handler as operationsSummary } from "./handlers/operations/summary.mjs";
import { listHandler as adminAuditLogs } from "./handlers/admin/auditlogs.mjs";
import {
  listHandler as adminRolePermissions,
  updateHandler as adminRolePermissionUpdate
} from "./handlers/admin/permissions.mjs";

const BODY_LIMIT_BYTES = 1024 * 1024;
const DEFAULT_CORS_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"];

const defaultHandlers = {
  adminLoans,
  adminLoansExport,
  adminLoanStatus,
  adminSummary,
  login,
  logout,
  financeSummary,
  financeTransactions,
  marketingSummary,
  marketingUsers,
  marketingUsersExport,
  operationsKyc,
  operationsKycStatus,
  operationsSummary,
financeTransactionsExport,
operationsKycExport,
adminUsers,
adminUsersCreate,
adminUserUpdate,
adminUserStatus,
adminUserDelete,
adminRolePermissions,
adminRolePermissionUpdate,
adminAuditLogs,
forgotPassword,
resetPassword,
};

const routes = [
  { method: "POST", path: "/auth/login", handler: "login" },
  { method: "POST", path: "/auth/logout", handler: "logout" },
  { method: "POST", path: "/auth/forgot-password", handler: "forgotPassword" },
{ method: "POST", path: "/auth/reset-password", handler: "resetPassword" },
  { method: "GET", path: "/admin/summary", handler: "adminSummary" },
  { method: "GET", path: "/admin/loans/export", handler: "adminLoansExport" },
  { method: "GET", path: "/admin/loans", handler: "adminLoans" },
  {
    method: "PATCH",
    pattern: /^\/admin\/loans\/([^/]+)\/status$/,
    parameter: "loanId",
    handler: "adminLoanStatus",
  },
  { method: "GET", path: "/marketing/summary", handler: "marketingSummary" },
  { method: "GET", path: "/marketing/users/export", handler: "marketingUsersExport" },
  { method: "GET", path: "/marketing/users", handler: "marketingUsers" },
  { method: "GET", path: "/finance/summary", handler: "financeSummary" },
  { method: "GET", path: "/finance/transactions", handler: "financeTransactions" },
  { method: "GET", path: "/finance/transactions/export", handler: "financeTransactionsExport" },
  { method: "GET", path: "/operations/summary", handler: "operationsSummary" },
  { method: "GET", path: "/operations/kyc", handler: "operationsKyc" },
  { method: "GET", path: "/operations/kyc/export", handler: "operationsKycExport" },
  {
    method: "PATCH",
    pattern: /^\/operations\/kyc\/([^/]+)\/status$/,
    parameter: "id",
    handler: "operationsKycStatus",
  },
  { method: "GET", path: "/admin/users", handler: "adminUsers" },

{ method: "POST", path: "/admin/users", handler: "adminUsersCreate" },

{
  method: "PATCH",
  pattern: /^\/admin\/users\/([^/]+)\/status$/,
  parameter: "id",
  handler: "adminUserStatus"
},

{
  method: "PATCH",
  pattern: /^\/admin\/users\/([^/]+)$/,
  parameter: "id",
  handler: "adminUserUpdate"
},
{
  method: "DELETE",
  pattern: /^\/admin\/users\/([^/]+)$/,
  parameter: "id",
  handler: "adminUserDelete",
},
{
  method: "GET",
  path: "/admin/permissions",
  handler: "adminRolePermissions",
},
{
  method: "PATCH",
  pattern: /^\/admin\/permissions\/([^/]+)$/,
  parameter: "role",
  handler: "adminRolePermissionUpdate",
},
{
  method: "GET",
  path: "/admin/audit-logs",
  handler: "adminAuditLogs",
},
];

function findRoute(method, pathname) {
  for (const route of routes) {
    if (route.method !== method) continue;
    if (route.path === pathname) return { route, pathParameters: {} };
    if (!route.pattern) continue;

    const match = pathname.match(route.pattern);
    if (match) {
      return {
        route,
        pathParameters: { [route.parameter]: decodeURIComponent(match[1]) },
      };
    }
  }
  return null;
}

async function readBody(request) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of request) {
    totalBytes += chunk.length;
    if (totalBytes > BODY_LIMIT_BYTES) {
      throw Object.assign(new Error("Request body is too large."), { statusCode: 413 });
    }
    chunks.push(chunk);
  }

  return totalBytes ? Buffer.concat(chunks).toString("utf8") : undefined;
}

function setCorsHeaders(response, origin) {
  if (!origin) return;

  response.setHeader("Vary", "Origin");
  response.setHeader("Access-Control-Allow-Origin", origin);
response.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Authorization,Content-Type");
}

function send(response, result) {
  response.statusCode = result.statusCode;
  for (const [name, value] of Object.entries(result.headers || {})) {
    response.setHeader(name, value);
  }
  response.end(result.body ?? "");
}

export function createApiServer({ handlers = {} } = {}) {
  const allHandlers = { ...defaultHandlers, ...handlers };
  const allowedOrigins = new Set(
    (process.env.CORS_ORIGINS || DEFAULT_CORS_ORIGINS.join(","))
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  );

  return createServer(async (request, response) => {
    const origin = request.headers.origin;
    if (origin && allowedOrigins.has(origin)) setCorsHeaders(response, origin);

    if (origin && !allowedOrigins.has(origin)) {
      send(response, json(403, { message: "Origin is not allowed." }));
      return;
    }

    if (request.method === "OPTIONS") {
      response.statusCode = 204;
      response.end();
      return;
    }

    let url;
    try {
      url = new URL(request.url, "http://localhost");
    } catch {
      send(response, json(400, { message: "Invalid request URL." }));
      return;
    }

    if (request.method === "GET" && url.pathname === "/health") {
      send(response, json(200, { status: "ok" }));
      return;
    }

    let match;
    try {
      match = findRoute(request.method, url.pathname);
    } catch {
      send(response, json(400, { message: "Invalid path parameter encoding." }));
      return;
    }

    if (!match) {
      send(response, json(404, { message: "Route not found." }));
      return;
    }

    try {
      const body = await readBody(request);
      const event = {
        headers: request.headers,
        queryStringParameters: Object.fromEntries(url.searchParams.entries()),
        pathParameters: match.pathParameters,
        body,
      };
      const result = await allHandlers[match.route.handler](event);
      send(response, result);
    } catch (error) {
      if (error?.statusCode === 413) {
        send(response, json(413, { message: "Request body is too large." }));
        return;
      }

      console.error("API server request failed:", error instanceof Error ? error.name : "UnknownError");
      send(response, serverError());
    }
  });
}

export async function handler(event) {
  const method =
    event.requestContext?.http?.method || event.httpMethod || "GET";

  const pathname = event.rawPath || event.path || "/";

  // API Gateway header names are normally lowercase.
  const headers = Object.fromEntries(
    Object.entries(event.headers || {}).map(([name, value]) => [
      name.toLowerCase(),
      value,
    ])
  );

  // Apply the same allowed-origin policy as the local server.
  const allowedOrigins = new Set(
    (process.env.CORS_ORIGINS || DEFAULT_CORS_ORIGINS.join(","))
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  );

  const origin = headers.origin;

  const corsHeaders =
    origin && allowedOrigins.has(origin)
      ? {
          Vary: "Origin",
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
          "Access-Control-Allow-Headers": "Authorization,Content-Type",
        }
      : {};

  const withCors = (result) => ({
    ...result,
    headers: { ...(result.headers || {}), ...corsHeaders },
  });

  if (origin && !allowedOrigins.has(origin)) {
    return json(403, { message: "Origin is not allowed." });
  }

  if (method === "OPTIONS") {
    return {
      statusCode: 204,
      headers: {
        ...corsHeaders,
        "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Authorization,Content-Type",
      },
      body: "",
    };
  }

  if (method === "GET" && pathname === "/health") {
    return withCors(json(200, { status: "ok" }));
  }

  let match;

  try {
    match = findRoute(method, pathname);
  } catch {
    return withCors(
      json(400, { message: "Invalid path parameter encoding." })
    );
  }

  if (!match) {
    return withCors(json(404, { message: "Route not found." }));
  }

  try {
    let body = event.body ?? undefined;

    if (event.isBase64Encoded && body) {
      body = Buffer.from(body, "base64").toString("utf8");
    }

    if (body && Buffer.byteLength(body, "utf8") > BODY_LIMIT_BYTES) {
      return withCors(
        json(413, { message: "Request body is too large." })
      );
    }

    const apiEvent = {
      headers,
      queryStringParameters: event.queryStringParameters || {},
      pathParameters: match.pathParameters,
      body,
    };

    const result = await defaultHandlers[match.route.handler](apiEvent);

    return withCors(result);
  } catch (error) {
    console.error(
      "Lambda request failed:",
      error instanceof Error ? error.name : "UnknownError"
    );

    return withCors(serverError());
  }
}


function startServer() {
  const host = process.env.HOST || "127.0.0.1";
  const port = Number(process.env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  const server = createApiServer();
  server.listen(port, host, () => {
    console.log(`API listening at http://${host}:${port}`);
  });

  const shutdown = (signal) => {
    console.log(`Received ${signal}; shutting down FinDesk API.`);
    server.close((error) => {
      if (error) {
        console.error("API server shutdown failed:", error.name);
        process.exitCode = 1;
      }
      closeDb().catch((dbError) => {
        console.error("Database shutdown failed:", dbError.name);
        process.exitCode = 1;
      });
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  startServer();
}
