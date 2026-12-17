
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";

import { getDb } from "../../shared/db.mjs";
import {
  ok,
  badRequest,
  serverError,
} from "../../shared/response.mjs";

const INVALID_LINK =
  "This password reset link is invalid or expired. Request a new link.";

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

export async function handler(event) {
  const body = parseBody(event);

  if (
    !body ||
    typeof body.token !== "string" ||
    typeof body.password !== "string"
  ) {
    return badRequest("Reset token and new password are required.");
  }

  // The reset token must be a 64-character hexadecimal string.
  if (!/^[a-f0-9]{64}$/i.test(body.token)) {
    return badRequest(INVALID_LINK);
  }

  // Require a password of at least 12 characters.
  if (
    body.password.length < 12 ||
    Buffer.byteLength(body.password, "utf8") > 72
  ) {
    return badRequest(
      "Password must contain at least 12 characters and no more than 72 UTF-8 bytes."
    );
  }

  try {
    const db = await getDb();

    const resets = db.collection("password_resets");
    const users = db.collection("users");

    // Hash the token because MongoDB stores only its hash.
    const tokenHash = createHash("sha256")
      .update(body.token)
      .digest("hex");

    const now = new Date();

    // Find an unused token that has not expired.
    const resetRecord = await resets.findOne({
      tokenHash,
      expiresAt: { $gt: now },
      usedAt: { $exists: false },
    });

    if (!resetRecord) {
      return badRequest(INVALID_LINK);
    }

    // Hash the new password before consuming the token.
    const passwordHash = await bcrypt.hash(body.password, 12);

    // Atomically claim the token so it cannot be used twice.
    const claimed = await resets.updateOne(
      {
        _id: resetRecord._id,
        tokenHash,
        expiresAt: { $gt: new Date() },
        usedAt: { $exists: false },
      },
      {
        $set: { usedAt: new Date() },
      }
    );

    if (claimed.modifiedCount !== 1) {
      return badRequest(INVALID_LINK);
    }

    // Update the account and invalidate older login sessions.
    const updated = await users.updateOne(
      {
        id: String(resetRecord._id),
        status: { $ne: "inactive" },
      },
      {
        $set: {
          passwordHash,
          updatedAt: new Date().toISOString(),
        },
        $inc: {
          passwordVersion: 1,
        },
      }
    );

    // Remove the consumed reset record.
    await resets.deleteOne({ _id: resetRecord._id });

    if (updated.matchedCount !== 1) {
      return badRequest(INVALID_LINK);
    }

    return ok({
      message:
        "Password reset successfully. Please log in using your new password.",
    });

  } catch (error) {
    console.error(
      "Reset password failed:",
      error?.name || "UnknownError"
    );

    return serverError();
  }
}
