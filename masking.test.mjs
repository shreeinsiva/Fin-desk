import test from "node:test";
import assert from "node:assert/strict";
import { maskBankAccount, maskAadhaar, maskPan } from "./src/shared/masking.mjs";

test("bank account keeps only the last 4 digits", () => {
  assert.equal(maskBankAccount("123456789012"), "XXXXXX9012");
});

test("aadhaar keeps only the last 4 digits", () => {
  assert.equal(maskAadhaar("234567891234"), "XXXX-XXXX-1234");
  assert.equal(maskAadhaar("2345 6789 1234"), "XXXX-XXXX-1234");
});

test("pan keeps digits and last letter", () => {
  assert.equal(maskPan("ABCPD1234F"), "XXXXX1234F");
  assert.equal(maskPan("abcpd1234f"), "XXXXX1234F");
});

test("missing or broken values never leak and never crash", () => {
  assert.equal(maskBankAccount(null), "XXXXXX");
  assert.equal(maskBankAccount("12"), "XXXXXX");
  assert.equal(maskAadhaar(undefined), "XXXX-XXXX-XXXX");
  assert.equal(maskPan("SHORT"), "XXXXXXXXXX");
});

test("the full number is never present in the output", () => {
  assert.ok(!maskBankAccount("123456789012").includes("12345"));
  assert.ok(!maskAadhaar("234567891234").includes("2345"));
  assert.ok(!maskPan("ABCPD1234F").includes("ABCPD"));
});