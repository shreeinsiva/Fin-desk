import test from "node:test";
import assert from "node:assert/strict";
import { readJsonBody, escapeRegex, parseListParams, parseSortSearch, parseEnum, buildSearchFilter } from "./src/shared/request.mjs";

const OPTIONS = { sortable: ["loanId", "amount", "date"], defaultSortBy: "date" };
const ev = (queryStringParameters) => ({ queryStringParameters });

test("defaults: page 1, limit 10, default sort", () => {
  const r = parseListParams(ev(undefined), OPTIONS);
  assert.deepEqual(r.params, { page: 1, limit: 10, sortBy: "date", sortOrder: "desc", search: "" });
});

test("valid values are accepted", () => {
  const r = parseListParams(ev({ page: "3", limit: "25", sortBy: "amount", sortOrder: "asc", search: "  Ravi " }), OPTIONS);
  assert.deepEqual(r.params, { page: 3, limit: 25, sortBy: "amount", sortOrder: "asc", search: "Ravi" });
});

test("bad page or limit gives 400", () => {
  for (const q of [{ page: "0" }, { page: "abc" }, { page: "-1" }, { limit: "0" }, { limit: "1000" }, { limit: "5.5" }]) {
    assert.equal(parseListParams(ev(q), OPTIONS).error.statusCode, 400, JSON.stringify(q));
  }
});

test("limit 50 is the largest allowed", () => {
  assert.equal(parseListParams(ev({ limit: "50" }), OPTIONS).params.limit, 50);
  assert.equal(parseListParams(ev({ limit: "51" }), OPTIONS).error.statusCode, 400);
});

test("sortBy must be on the allowed list, sortOrder must be asc or desc", () => {
  assert.equal(parseListParams(ev({ sortBy: "passwordHash" }), OPTIONS).error.statusCode, 400);
  assert.equal(parseListParams(ev({ sortOrder: "sideways" }), OPTIONS).error.statusCode, 400);
});

test("search is trimmed and cut to 50 characters", () => {
  const r = parseSortSearch(ev({ search: "x".repeat(80) }), OPTIONS);
  assert.equal(r.params.search.length, 50);
});

test("parseEnum: empty and 'all' mean no filter, listed words pass, others fail", () => {
  const allowed = ["live", "dummy"];
  assert.equal(parseEnum(ev(undefined), "source", allowed).value, undefined);
  assert.equal(parseEnum(ev({ source: "all" }), "source", allowed).value, undefined);
  assert.equal(parseEnum(ev({ source: "live" }), "source", allowed).value, "live");
  assert.equal(parseEnum(ev({ source: "hack" }), "source", allowed).error.statusCode, 400);
});

test("parseEnum understands url-encoded words", () => {
  const r = parseEnum(ev({ status: "Pending%20Review" }), "status", ["Pending Review", "Approved"]);
  assert.equal(r.value, "Pending Review");
});

test("search text is escaped so it cannot act as a regex", () => {
  assert.equal(escapeRegex("a.b(c)*"), "a\\.b\\(c\\)\\*");
  const f = buildSearchFilter("(.*", ["name", "email"]);
  assert.equal(f.$or.length, 2);
  assert.equal(f.$or[0].name.$regex, "\\(\\.\\*");
  assert.equal(f.$or[0].name.$options, "i");
  assert.deepEqual(buildSearchFilter("", ["name"]), {});
});

test("readJsonBody accepts objects only", () => {
  assert.deepEqual(readJsonBody({ body: '{"a":1}' }), { a: 1 });
  assert.equal(readJsonBody({ body: "{broken" }), null);
  assert.equal(readJsonBody({ body: "[1,2]" }), null);
  assert.equal(readJsonBody({ body: "null" }), null);
  assert.equal(readJsonBody({}), null);
  const b64 = Buffer.from('{"x":2}').toString("base64");
  assert.deepEqual(readJsonBody({ body: b64, isBase64Encoded: true }), { x: 2 });
});