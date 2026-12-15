import { maskAadhaar, maskPan } from "./masking.mjs";

export function toKycRow(doc) {
  return {
    id: doc.id,
    userName: doc.userName,
    email: doc.email,
    dob: doc.dob,
    aadhaarNumber: maskAadhaar(doc.aadhaarNumber),
    panNumber: maskPan(doc.panNumber),
    kycStatus: doc.kycStatus,
    reviewNote: doc.reviewNote ?? "",
  };
}

export function toLoanRow(doc) {
  return {
    loanId: doc.loanId,
    borrowerName: doc.borrowerName,
    amount: doc.amount,
    status: doc.status,
    source: doc.source,
    date: doc.date,
    product: doc.product,
    tenureMonths: doc.tenureMonths,
    interestRate: doc.interestRate,
    reviewNote: doc.reviewNote ?? "",
  };
}