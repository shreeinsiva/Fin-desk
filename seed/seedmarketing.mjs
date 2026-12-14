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
await users.deleteMany({});
await users.insertMany(makeMarketingUsers(1000));

await users.createIndex({ id: 1 }, { unique: true });
await users.createIndex({ joinedDate: -1 });
await users.createIndex({ channel: 1 });

console.log("marketing users saved:", await users.countDocuments());
await closeDb();