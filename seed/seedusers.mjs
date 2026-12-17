import bcrypt from "bcryptjs";
import { getDb, closeDb } from "../src/shared/db.mjs";

const ACCOUNTS = [
  { id: "u1", email: "shreekanth555777@gmail.com",      name: "shreekanth",    role: "admin",      password: "Admin@123" },
  { id: "u2", email: "marketing@findesk.internal",  name: "Priya Nair",     role: "marketing",  password: "Marketing@123" },
  { id: "u3", email: "finance@findesk.internal",    name: "Rohan Kulkarni", role: "finance",    password: "Finance@123" },
  { id: "u4", email: "operations@findesk.internal", name: "Sneha Iyer",     role: "operations", password: "Operations@123" },
];

const db = await getDb();
const users = db.collection("users");

// Ensure email addresses remain unique.
await users.createIndex({ email: 1 }, { unique: true });

for (const { password, ...account } of ACCOUNTS) {
  // Check whether this ID or email already exists.
  const existing = await users.findOne({
    $or: [
      { id: account.id },
      { email: account.email }
    ]
  });

  // Never overwrite an existing employee.
  if (existing) {
    console.log(`Skipped existing account: ${account.email}`);
    continue;
  }

  const now = new Date().toISOString();

  await users.insertOne({
    ...account,
    passwordHash: await bcrypt.hash(password, 12),
    status: "active",
    passwordVersion: 0,
    createdAt: now,
    updatedAt: now
  });

  console.log(`Created account: ${account.email}`);
}

console.log("Total employee accounts:", await users.countDocuments());

await closeDb();
