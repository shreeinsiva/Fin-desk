import jwt from "jsonwebtoken";               // the package we installed
import { randomUUID } from "node:crypto";     // built into Node: makes a unique id

function getSecret() {                        // not exported = private to this file
  const secret = process.env.JWT_SECRET;      // read from environment, NEVER written in code
  if (!secret || secret.length < 32) {        // a short secret is easy to guess
    throw new Error("JWT_SECRET is missing or too short");
  }
  return secret;
}

export function signSessionToken(user) {      // called by login after the password is correct
  const token = jwt.sign(
   {
  role: user.role,
  name: user.name,
  passwordVersion: Number(user.passwordVersion ?? 0),
},                                             // payload: only non-sensitive facts
    getSecret(),                              // the signing secret
    {
      algorithm: "HS256",                     // signing method (we pin it, never trust the token's own claim)
      expiresIn: "24h",                       // adds "exp": the BACKEND decides the 24 hours
      subject: String(user.id),               // adds "sub": who this ticket belongs to
      jwtid: randomUUID(),                    // adds "jti": unique ticket id (used for logout later)
    }
  );
  const { exp } = jwt.decode(token);          // read exp back (seconds since 1970)
  return { token, expiresAt: new Date(exp * 1000).toISOString() }; // frontend wants a date text
}

export function verifySessionToken(token) {
  const secret = getSecret();                 // outside try: a missing secret is OUR bug, not a 401
  try {
    return jwt.verify(token, secret, { algorithms: ["HS256"] }); // checks signature AND expiry
  } catch {
    return null;                              // tampered, expired, or garbage -> just "no"
  }
}