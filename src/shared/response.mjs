export function json(statusCode, body) {
  return {
    statusCode: statusCode,
    //headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}