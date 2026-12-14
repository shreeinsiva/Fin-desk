import bcrypt from "bcryptjs";

const plain = process.argv[2];                 // the text you type after the filename
if (!plain) {
  console.log("Usage: node make-hash.mjs <password>");
  process.exit(1);                             // stop with an error code
}
console.log(await bcrypt.hash(plain, 10));     // 10 = cost; await because hashing takes time