import { faker, pad, personName, birthDate, recentDate, emailFor } from "./common.mjs";
import { getDb, closeDb } from "../src/shared/db.mjs";

function makeMarketingUsers(count) {
  return Array.from({ length: count }, (_, i) => {
    const name = personName();
    return {
      id: `USR-${pad(i + 1)}`,
      userName: name,
      email: emailFor(name, i + 1),
      dob: birthDate(),
      mobileNumber: faker.helpers.arrayElement(["6", "7", "8", "9"]) + faker.string.numeric(9),
      channel: faker.helpers.arrayElement(["Organic", "Referral", "Paid Ads", "Social Media", "Partner"]),
      joinedDate: recentDate("2025-01-01"),
    };
  });
}
const db = await getDb();
const users = db.collection("marketing_users");

await users.createIndex({ id: 1 }, { unique: true });

const documents = makeMarketingUsers(1000);

const result = await users.bulkWrite(
  documents.map((user) => ({
    updateOne: {
      filter: { id: user.id },
      update: { $setOnInsert: user },
      upsert: true
    }
  })),
  { ordered: false }
);

await users.createIndex({ joinedDate: -1 });
await users.createIndex({ channel: 1 });

console.log("New marketing users:", result.upsertedCount);
console.log("Total marketing users:", await users.countDocuments());

await closeDb();