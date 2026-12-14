const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export function json(statusCode, data) {
  return { statusCode, headers: JSON_HEADERS, body: JSON.stringify(data) };
}

export function ok(data) {
  return json(200, data);
}

export function badRequest(message = "Bad request.") {
  return json(400, { message });
}

export function unauthorized(message = "Session expired, please login again") {
  return json(401, { message });
}

export function forbidden(message = "Forbidden: insufficient role permissions") {
  return json(403, { message });
}

export function notFound(message = "Not found.") {
  return json(404, { message });
}

export function serverError() {
  return json(500, { message: "Something went wrong. Please try again." });
}

export function csv(filename, text) {
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
    body: text,
  };
}