import assert from "node:assert/strict";
import test from "node:test";
import { createApiServer } from "../src/server.mjs";

async function withServer(handlers, run) {
  const server = createApiServer({ handlers });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

test("health endpoint responds without accessing the database", async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
  });
});

test("CORS preflight allows the local Vite origin and API headers", async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/admin/loans/export`, {
      method: "OPTIONS",
      headers: { Origin: "http://localhost:3000" },
    });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:3000");
    assert.match(response.headers.get("access-control-allow-headers"), /Authorization/i);
  });
});

test("GET /admin/loans/export forwards auth and query data to its handler", async () => {
  let event;
  await withServer({
    adminLoansExport: async (requestEvent) => {
      event = requestEvent;
      return {
        statusCode: 200,
        headers: { "Content-Type": "text/csv; charset=utf-8" },
        body: "Loan ID\r\nLN-000001\r\n",
      };
    },
  }, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/admin/loans/export?status=Approved&search=LN-000001`,
      { headers: { Authorization: "Bearer example-token" } }
    );

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^text\/csv/);
    assert.equal(await response.text(), "Loan ID\r\nLN-000001\r\n");
  });

  assert.equal(event.headers.authorization, "Bearer example-token");
  assert.deepEqual(event.queryStringParameters, {
    status: "Approved",
    search: "LN-000001",
  });
});

test("GET /marketing/users/export forwards auth and query data", async () => {
  let event;

  await withServer({
    marketingUsersExport: async (requestEvent) => {
      event = requestEvent;
      return {
        statusCode: 200,
        headers: { "Content-Type": "text/csv; charset=utf-8" },
        body: "User ID\r\nUSR-00001\r\n",
      };
    },
  }, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/marketing/users/export?search=Ravi&sortBy=userName`,
      { headers: { Authorization: "Bearer example-token" } }
    );

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^text\/csv/);
    assert.equal(await response.text(), "User ID\r\nUSR-00001\r\n");
  });

  assert.equal(event.headers.authorization, "Bearer example-token");
  assert.deepEqual(event.queryStringParameters, {
    search: "Ravi",
    sortBy: "userName",
  });
});

test("GET /finance/transactions/export forwards auth and query data", async () => {
  let event;

  await withServer({
    financeTransactionsExport: async (requestEvent) => {
      event = requestEvent;
      return {
        statusCode: 200,
        headers: { "Content-Type": "text/csv; charset=utf-8" },
        body: "Transaction ID\r\nTXN-900001\r\n",
      };
    },
  }, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/finance/transactions/export?search=TXN-900001&sortBy=amount&sortOrder=asc`,
      { headers: { Authorization: "Bearer example-token" } }
    );

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^text\/csv/);
    assert.equal(await response.text(), "Transaction ID\r\nTXN-900001\r\n");
  });

  assert.equal(event.headers.authorization, "Bearer example-token");
  assert.deepEqual(event.queryStringParameters, {
    search: "TXN-900001",
    sortBy: "amount",
    sortOrder: "asc",
  });
});

test("GET /operations/kyc/export forwards auth and query data", async () => {
  let event;

  await withServer({
    operationsKycExport: async (requestEvent) => {
      event = requestEvent;
      return {
        statusCode: 200,
        headers: { "Content-Type": "text/csv; charset=utf-8" },
        body: "KYC ID\r\nKYC-00001\r\n",
      };
    },
  }, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/operations/kyc/export?kycStatus=Verified&search=Ravi`,
      { headers: { Authorization: "Bearer example-token" } }
    );

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^text\/csv/);
    assert.equal(await response.text(), "KYC ID\r\nKYC-00001\r\n");
  });

  assert.equal(event.headers.authorization, "Bearer example-token");
  assert.deepEqual(event.queryStringParameters, {
    kycStatus: "Verified",
    search: "Ravi",
  });
});

test("PATCH loan status passes the decoded loan id and request body", async () => {
  let event;
  await withServer({
    adminLoanStatus: async (requestEvent) => {
      event = requestEvent;
      return { statusCode: 200, headers: {}, body: '{"status":"Approved"}' };
    },
  }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/admin/loans/LN-000001/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Approved" }),
    });
    assert.equal(response.status, 200);
  });

  assert.deepEqual(event.pathParameters, { loanId: "LN-000001" });
  assert.deepEqual(JSON.parse(event.body), { status: "Approved" });
});

test("unknown API paths return a JSON 404", async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/not-a-route`);
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { message: "Route not found." });
  });
});
