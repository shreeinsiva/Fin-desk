import bcrypt from "bcryptjs";

const HASH = "$2b$10$bVRwW0jE012/F/blPZDUoeQ0UOdhmMXim6hx6/.55HmHFEcIBSbkG";   // the exact text inside the quotes there
const PASSWORD = "Admin@123";    // the text you typed to make that hash

console.log("hash length:", HASH.length, "(must be 60)");
console.log("hash starts:", HASH.slice(0, 7), "(should look like $2a$10$ or $2b$10$)");
console.log("compare:", await bcrypt.compare(PASSWORD, HASH));   // must print true

const fresh = await bcrypt.hash(PASSWORD, 10);                    // sanity check on bcrypt itself
console.log("fresh hash works:", await bcrypt.compare(PASSWORD, fresh));