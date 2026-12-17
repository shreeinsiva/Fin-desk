
import { randomBytes, createHash } from "node:crypto";
import { getDb } from "../../shared/db.mjs";
import { json, badRequest, serverError } from "../../shared/response.mjs";

const RESET_LIFETIME_MS = 15 * 60 * 1000;
const REQUEST_COOLDOWN_MS = 60 * 1000;

const GENERIC_RESPONSE = json(202, {
  message: "If an account exists for that email address, a password reset link has been generated. Check your backend terminal.",
});

let ttlIndexPromise;

function parseBody(event) {
  try {
    const raw = event?.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event?.body;

    const body = JSON.parse(raw);

    return body && typeof body === "object" && !Array.isArray(body)
      ? body
      : null;
  } catch {
    return null;
  }
}

async function ensureResetTokenTtlIndex(db) {
  if (!ttlIndexPromise) {
    ttlIndexPromise = db.collection("password_resets")
      .createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0 }
      )
      .catch((error) => {
        ttlIndexPromise = undefined;
        throw error;
      });
  }

  await ttlIndexPromise;
}

function createResetUrl(token) {
  const frontendUrl = process.env.FRONTEND_URL;

  if (!frontendUrl) {
    throw new Error("FRONTEND_URL is missing.");
  }

  const base = new URL(frontendUrl);

  if (
    base.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(base.hostname)
  ) {
    throw new Error("Console reset links are allowed only on localhost.");
  }

  const link = new URL("/reset-password", base.origin);
  link.searchParams.set("token", token);

  return link.toString();
}

export async function handler(event) {
  const body = parseBody(event);

  if (!body || typeof body.email !== "string") {
    return badRequest("A valid email address is required.");
  }

  const email = body.email.trim().toLowerCase();

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return GENERIC_RESPONSE;
  }

  const localResetEnabled =
    process.env.RESET_LINK_MODE === "console" &&
    process.env.NODE_ENV !== "production" &&
    !process.env.AWS_LAMBDA_FUNCTION_NAME;

  if (!localResetEnabled) {
    return serverError();
  }

  try {
    const db = await getDb();

    await ensureResetTokenTtlIndex(db);

    const user = await db.collection("users").findOne(
      {
        email,
        status: { $ne: "inactive" },
      },
      {
        projection: {
          _id: 0,
          id: 1,
          email: 1,
        },
      }
    );

    if (!user) {
      return GENERIC_RESPONSE;
    }

    const resets = db.collection("password_resets");

    const previous = await resets.findOne(
      { _id: String(user.id) },
      { projection: { requestedAt: 1 } }
    );

    const now = new Date();

    if (
      previous?.requestedAt &&
      now.getTime() - new Date(previous.requestedAt).getTime() <
        REQUEST_COOLDOWN_MS
    ) {
      return GENERIC_RESPONSE;
    }

    const rawToken = randomBytes(32).toString("hex");

    const tokenHash = createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const expiresAt = new Date(
      now.getTime() + RESET_LIFETIME_MS
    );

    await resets.replaceOne(
      { _id: String(user.id) },
      {
        _id: String(user.id),
        tokenHash,
        requestedAt: now,
        expiresAt,
      },
      { upsert: true }
    );

    const resetUrl = createResetUrl(rawToken);

    console.log("\n========================================");
    console.log(" FIN DESK - LOCAL PASSWORD RESET LINK");
    console.log("========================================");
    console.log(resetUrl);
    console.log("Expires in 15 minutes.");
    console.log("This link can only be used once.");
    console.log("========================================\n");

    return GENERIC_RESPONSE;

  } catch (error) {
    console.error(
      "Forgot password failed:",
      error?.name || "UnknownError"
    );

    return serverError();
  }
}
