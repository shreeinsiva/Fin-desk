import bcrypt from "bcryptjs";
import { getDb, closeDb } from "../src/shared/db.mjs";

const ACCOUNTS = [
  { id: "u1", email: "admin@findesk.internal",      name: "Arjun Mehta",    role: "admin",      password: "Admin@123" },
  { id: "u2", email: "marketing@findesk.internal",  name: "Priya Nair",     role: "marketing",  password: "Marketing@123" },
  { id: "u3", email: "finance@findesk.internal",    name: "Rohan Kulkarni", role: "finance",    password: "Finance@123" },
  { id: "u4", email: "operations@findesk.internal", name: "Sneha Iyer",     role: "operations", password: "Operations@123" },
];

const db = await getDb();
const users = db.collection("users");

await users.deleteMany({});
for (const { password, ...account } of ACCOUNTS) {
  await users.insertOne({ ...account, passwordHash: await bcrypt.hash(password, 10) });
}
await users.createIndex({ email: 1 }, { unique: true });

console.log("users saved:", await users.countDocuments());
await closeDb();