
import assert from "node:assert/strict";

import { handler } from "./src/handlers/marketing/users.mjs";
import { signSessionToken } from "./src/shared/jwt.mjs";

process.env.JWT_SECRET =
  "test-only-secret-change-me-0123456789abcdef";

function makeEvent(role, query = {}) {
  const headers = {};

  if (role) {
    const { token } = signSessionToken({
      id: "test-user-001",
      role,
      name: "Test User"
    });

    headers.authorization = `Bearer ${token}`;
  }

  return {
    headers,
    queryStringParameters: query
  };
}

async function main() {

  // TEST 1: No token
  const noToken = await handler(makeEvent(null));

  assert.equal(noToken.statusCode, 401);
  console.log("PASS: Missing token returns 401");

  // TEST 2: Finance cannot access Marketing
  const finance = await handler(makeEvent("finance"));

  assert.equal(finance.statusCode, 403);
  console.log("PASS: Finance receives 403");

  // TEST 3: Marketing can access
  const marketing = await handler(
    makeEvent("marketing", { page: "1", limit: "10" })
  );

  assert.equal(marketing.statusCode, 200);
  console.log("PASS: Marketing can access users");

  // TEST 4: Admin can access
  const admin = await handler(
    makeEvent("admin", { page: "1", limit: "10" })
  );

  assert.equal(admin.statusCode, 200);
  console.log("PASS: Admin can access Marketing data");

  const result = JSON.parse(admin.body);

  assert.equal(result.total, 1000);
  assert.equal(result.data.length, 10);
  assert.equal(result.page, 1);
  assert.equal(result.limit, 10);
  assert.equal(result.totalPages, 100);

  console.log("PASS: Pagination returns 10 of 1000");

  // TEST 5: Sensitive or unnecessary fields are excluded
  const user = result.data[0];

  assert.deepEqual(
    Object.keys(user).sort(),
    ["dob", "email", "id", "mobileNumber", "userName"].sort()
  );

  assert.ok(!("channel" in user));
  assert.ok(!("joinedDate" in user));

  console.log("PASS: Only required fields are returned");

  // TEST 6: Invalid page
  const invalidPage = await handler(
    makeEvent("marketing", { page: "0" })
  );

  assert.equal(invalidPage.statusCode, 400);
  console.log("PASS: Invalid page rejected");

  // TEST 7: Search
  const searchTerm = user.userName;

  const searchResponse = await handler(
    makeEvent("marketing", { search: searchTerm })
  );

  assert.equal(searchResponse.statusCode, 200);

  const searchResult = JSON.parse(searchResponse.body);

  assert.ok(searchResult.data.length > 0);
  assert.ok(
    searchResult.data.every(
      (item) =>
        item.userName.toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

  console.log("PASS: Marketing search works");

  console.log("\nAll 7 Marketing tests passed.");

}

await main();
