const onlyDigits = (value) => String(value ?? "").replace(/\D/g, "");

export function maskBankAccount(value) {
  const digits = onlyDigits(value);
  return digits.length < 4 ? "XXXXXX" : "XXXXXX" + digits.slice(-4);
}

export function maskAadhaar(value) {
  const digits = onlyDigits(value);
  return digits.length < 4 ? "XXXX-XXXX-XXXX" : "XXXX-XXXX-" + digits.slice(-4);
}

export function maskPan(value) {
  const pan = String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return pan.length === 10 ? "XXXXX" + pan.slice(5) : "XXXXXXXXXX";
}