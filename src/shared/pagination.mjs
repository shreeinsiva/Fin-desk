import { MAX_EXPORT_ROWS } from "./constants.mjs";

function sortSpec(sortBy, sortOrder) {
  return { [sortBy]: sortOrder === "asc" ? 1 : -1, _id: 1 };
}

export async function paginate(collection, filter, { page, limit, sortBy, sortOrder }) {
  const [total, data] = await Promise.all([
    collection.countDocuments(filter),
    collection
      .find(filter, { projection: { _id: 0 } })
      .sort(sortSpec(sortBy, sortOrder))
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
  ]);
  return { data, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function findAllRows(collection, filter, { sortBy, sortOrder }) {
  const rows = await collection
    .find(filter, { projection: { _id: 0 } })
    .sort(sortSpec(sortBy, sortOrder))
    .limit(MAX_EXPORT_ROWS + 1)
    .toArray();
  if (rows.length > MAX_EXPORT_ROWS) return { tooMany: true, rows: [] };
  return { tooMany: false, rows };
}
