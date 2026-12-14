import test from "node:test";
import assert from "node:assert/strict";
import { paginate, findAllRows } from "./src/shared/pagination.mjs";

function fakeCollection(count) {
  const docs = Array.from({ length: count }, (_, i) => ({ _id: i, n: i + 1 }));
  return {
    countDocuments: async () => docs.length,
    find() {
      let rows = [...docs];
      const cursor = {
        sort(spec) {
          const [[key, dir]] = Object.entries(spec);
          rows.sort((a, b) => (a[key] - b[key]) * dir);
          return cursor;
        },
        skip(n) { rows = rows.slice(n); return cursor; },
        limit(n) { rows = rows.slice(0, n); return cursor; },
        toArray: async () => rows.map(({ _id, ...rest }) => rest),
      };
      return cursor;
    },
  };
}

test("page 1 returns the first 10 rows and the totals", async () => {
  const r = await paginate(fakeCollection(25), {}, { page: 1, limit: 10, sortBy: "n", sortOrder: "asc" });
  assert.equal(r.data.length, 10);
  assert.equal(r.data[0].n, 1);
  assert.equal(r.total, 25);
  assert.equal(r.totalPages, 3);
  assert.equal(r.page, 1);
  assert.equal(r.limit, 10);
});

test("the last page holds the remainder", async () => {
  const r = await paginate(fakeCollection(25), {}, { page: 3, limit: 10, sortBy: "n", sortOrder: "asc" });
  assert.deepEqual(r.data.map((x) => x.n), [21, 22, 23, 24, 25]);
});

test("sort order desc puts the biggest first", async () => {
  const r = await paginate(fakeCollection(25), {}, { page: 1, limit: 3, sortBy: "n", sortOrder: "desc" });
  assert.deepEqual(r.data.map((x) => x.n), [25, 24, 23]);
});

test("an empty collection still reports 1 page", async () => {
  const r = await paginate(fakeCollection(0), {}, { page: 1, limit: 10, sortBy: "n", sortOrder: "asc" });
  assert.equal(r.total, 0);
  assert.equal(r.totalPages, 1);
  assert.deepEqual(r.data, []);
});

test("findAllRows returns every row for exports", async () => {
  const r = await findAllRows(fakeCollection(25), {}, { sortBy: "n", sortOrder: "asc" });
  assert.equal(r.tooMany, false);
  assert.equal(r.rows.length, 25);
});