import { badRequest } from "./response.mjs";

export function readJsonBody(event) {
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function getQuery(event, name) {
  const raw = event.queryStringParameters?.[name];
  if (typeof raw !== "string") return undefined;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readInt(raw, fallback, min, max) {
  if (raw === undefined || raw === "") return fallback;
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return n >= min && n <= max ? n : null;
}

export function parseSortSearch(event, { sortable, defaultSortBy, defaultSortOrder = "desc" }) {
  const sortBy = getQuery(event, "sortBy") || defaultSortBy;
  if (!sortable.includes(sortBy)) {
    return { error: badRequest(`sortBy must be one of: ${sortable.join(", ")}.`) };
  }
  const sortOrder = getQuery(event, "sortOrder") || defaultSortOrder;
  if (sortOrder !== "asc" && sortOrder !== "desc") {
    return { error: badRequest("sortOrder must be asc or desc.") };
  }
  const search = (getQuery(event, "search") ?? "").trim().slice(0, 50);
  return { params: { sortBy, sortOrder, search } };
}

export function parseListParams(event, options) {
  const page = readInt(getQuery(event, "page"), 1, 1, 100000);
  if (page === null) return { error: badRequest("page must be a whole number of 1 or more.") };

  const limit = readInt(getQuery(event, "limit"), 10, 1, 50);
  if (limit === null) return { error: badRequest("limit must be a whole number from 1 to 50.") };

  const rest = parseSortSearch(event, options);
  if (rest.error) return rest;
  return { params: { page, limit, ...rest.params } };
}

export function parseEnum(event, name, allowed) {
  const raw = getQuery(event, name);
  if (raw === undefined || raw === "" || raw.toLowerCase() === "all") return { value: undefined };
  if (!allowed.includes(raw)) {
    return { error: badRequest(`${name} must be one of: ${allowed.join(", ")}.`) };
  }
  return { value: raw };
}

export function buildSearchFilter(search, fields) {
  if (!search) return {};
  const pattern = escapeRegex(search);
  return { $or: fields.map((field) => ({ [field]: { $regex: pattern, $options: "i" } })) };
}