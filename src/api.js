import { loadAuthSession, isSessionExpired } from './utils/authStorage.js';
import { buildCsvContent } from './utils/csvExport.js';

/**
 * Set USE_MOCK to false once your backend server is running and VITE_API_URL is configured.
 */
export const USE_MOCK = false;

const API_BASE_URL = (
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) ||
  (typeof import.meta !== 'undefined' && import.meta.env?.DEV
    ? 'https://ceadx3zvg8.execute-api.ap-south-1.amazonaws.com'
    : '')
).replace(/\/+$/, '');

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

let unauthorizedHandler = null;
let mockLatencyMs = typeof window !== 'undefined' ? 160 : 0;

export class ApiError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function setMockLatencyMs(ms) {
  mockLatencyMs = Math.max(0, Number(ms) || 0);
}

/**
 * Demo credentials available when USE_MOCK is true.
 */
export const MOCK_ACCOUNTS = [
  {
    email: 'admin@findesk.internal',
    password: 'Admin@123',
    role: 'admin',
    name: 'Arjun Mehta',
  },
  {
    email: 'marketing@findesk.internal',
    password: 'Marketing@123',
    role: 'marketing',
    name: 'Priya Nair',
  },
  {
    email: 'finance@findesk.internal',
    password: 'Finance@123',
    role: 'finance',
    name: 'Rohan Kulkarni',
  },
  {
    email: 'operations@findesk.internal',
    password: 'Operations@123',
    role: 'operations',
    name: 'Sneha Iyer',
  },
];

// Deterministic PRNG (Mulberry32) so mock records stay stable across reloads and pagination
function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST_NAMES = [
  'Aarav', 'Aditi', 'Akash', 'Ananya', 'Arjun', 'Bhavna', 'Chaitanya', 'Deepak',
  'Devika', 'Esha', 'Gaurav', 'Harshita', 'Ishaan', 'Jhanvi', 'Kabir', 'Kavya',
  'Kunal', 'Lavanya', 'Manish', 'Meera', 'Nikhil', 'Nisha', 'Omkar', 'Pallavi',
  'Pranav', 'Pooja', 'Rahul', 'Rhea', 'Rohan', 'Sakshi', 'Sameer', 'Shreya',
  'Siddharth', 'Tanvi', 'Utkarsh', 'Vaishnavi', 'Varun', 'Vidya', 'Vikram', 'Yash',
];

const LAST_NAMES = [
  'Sharma', 'Verma', 'Patel', 'Mehta', 'Nair', 'Kulkarni', 'Iyer', 'Deshmukh',
  'Reddy', 'Chatterjee', 'Banerjee', 'Joshi', 'Kapoor', 'Malhotra', 'Bhatia',
  'Rao', 'Menon', 'Sinha', 'Gupta', 'Agarwal', 'Tiwari', 'Mishra', 'Bose', 'Saxena',
  'Srivastava', 'Goyal', 'Chopra', 'Khanna', 'Bajaj', 'Jain',
];

const EMAIL_DOMAINS = [
  'mail.in', 'outlook.com', 'finmail.co', 'corpnet.in', 'gmail.com', 'proton.me',
];

const LOAN_STATUSES = ['Disbursed', 'Approved', 'Pending Review', 'Underwriting', 'Rejected'];
const LOAN_PRODUCTS = ['Working Capital', 'Personal Credit', 'SME Term Loan', 'Equipment Finance'];
const MARKETING_CHANNELS = ['Organic Search', 'Partner Referral', 'App Campaign', 'Direct Web'];
const FINANCE_RAILS = ['IMPS', 'NEFT', 'RTGS', 'UPI Autopay'];
const KYC_STATUSES = ['Verified', 'Verified', 'Verified', 'Pending', 'Flagged'];
const PAN_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

let cachedMockData = null;

function padNumber(num, length) {
  return String(num).padStart(length, '0');
}

function generateDob(rand) {
  const year = 1972 + Math.floor(rand() * 31);
  const month = 1 + Math.floor(rand() * 12);
  const day = 1 + Math.floor(rand() * 28);
  return `${year}-${padNumber(month, 2)}-${padNumber(day, 2)}`;
}

function generateRecentDate(rand) {
  const baseMs = Date.UTC(2026, 11, 9);
  const offsetDays = Math.floor(rand() * 320);
  const d = new Date(baseMs - offsetDays * 86400000);
  return `${d.getUTCFullYear()}-${padNumber(d.getUTCMonth() + 1, 2)}-${padNumber(d.getUTCDate(), 2)}`;
}

function getMockDatasets() {
  if (cachedMockData) return cachedMockData;

  const rand = createSeededRandom(20261210);

  const pickName = () => {
    const first = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)];
    const last = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)];
    return { first, last, fullName: `${first} ${last}` };
  };

  // 1,240 Admin Loans (live & dummy)
  const loans = Array.from({ length: 1240 }, (_, index) => {
    const { fullName } = pickName();
    const source = rand() < 0.68 ? 'live' : 'dummy';
    const amount = (25 + Math.floor(rand() * 975)) * 1000;
    const status = LOAN_STATUSES[Math.floor(rand() * LOAN_STATUSES.length)];
    const date = generateRecentDate(rand);
    const product = LOAN_PRODUCTS[index % LOAN_PRODUCTS.length];
    const tenureMonths = [12, 24, 36, 48][index % 4];
    const interestRate = Number((9.5 + (index % 7) * 0.65).toFixed(2));
    return {
      loanId: `LN-2026-${padNumber(index + 1, 5)}`,
      borrowerName: fullName,
      amount,
      status,
      source,
      date,
      product,
      tenureMonths,
      interestRate,
      reviewNote: '',
    };
  });

  // 1,180 Marketing Users
  const marketingUsers = Array.from({ length: 1180 }, (_, index) => {
    const { first, last, fullName } = pickName();
    const domain = EMAIL_DOMAINS[Math.floor(rand() * EMAIL_DOMAINS.length)];
    const email = `${first.toLowerCase()}.${last.toLowerCase()}${index + 10}@${domain}`;
    const dob = generateDob(rand);
    const prefix = 70 + Math.floor(rand() * 29);
    const partA = padNumber(Math.floor(rand() * 1000), 3);
    const partB = padNumber(Math.floor(rand() * 100000), 5);
    const channel = MARKETING_CHANNELS[index % MARKETING_CHANNELS.length];
    const joinedDate = generateRecentDate(rand);
    return {
      id: `USR-${padNumber(index + 1, 5)}`,
      userName: fullName,
      email,
      dob,
      mobileNumber: `+91 ${prefix}${partA} ${partB}`,
      channel,
      joinedDate,
    };
  });

  // 1,320 Finance Transactions (masked bank account numbers like XXXXXX1234)
  const financeTransactions = Array.from({ length: 1320 }, (_, index) => {
    const { fullName } = pickName();
    const amount = 1500 + Math.floor(rand() * 485000);
    const last4 = padNumber(Math.floor(rand() * 10000), 4);
    const rail = FINANCE_RAILS[index % FINANCE_RAILS.length];
    const settledDate = generateRecentDate(rand);
    return {
      transactionId: `TXN-${padNumber(900001 + index, 6)}`,
      userName: fullName,
      amount,
      bankAccountNumber: `XXXXXX${last4}`,
      rail,
      settledDate,
    };
  });

  // 1,150 Operations KYC Records (masked Aadhaar XXXX-XXXX-1234 and masked PAN XXXXX1234F)
  const operationsKyc = Array.from({ length: 1150 }, (_, index) => {
    const { first, last, fullName } = pickName();
    const domain = EMAIL_DOMAINS[Math.floor(rand() * EMAIL_DOMAINS.length)];
    const email = `${first.toLowerCase()}.${last.toLowerCase()}${index + 200}@${domain}`;
    const dob = generateDob(rand);
    const aadhaarLast4 = padNumber(Math.floor(rand() * 10000), 4);
    const panDigits = padNumber(Math.floor(rand() * 10000), 4);
    const panFinalChar = PAN_LETTERS[Math.floor(rand() * PAN_LETTERS.length)];
    const kycStatus = KYC_STATUSES[index % KYC_STATUSES.length];
    return {
      id: `KYC-${padNumber(index + 1, 5)}`,
      userName: fullName,
      email,
      dob,
      aadhaarNumber: `XXXX-XXXX-${aadhaarLast4}`,
      panNumber: `XXXXX${panDigits}${panFinalChar}`,
      kycStatus,
      reviewNote: '',
    };
  });

  cachedMockData = {
    loans,
    marketingUsers,
    financeTransactions,
    operationsKyc,
  };
  return cachedMockData;
}

/**
 * Resets cached mock data (useful in deterministic unit tests).
 */
export function resetMockDatasets() {
  cachedMockData = null;
}

function waitWithSignal(ms, signal) {
  if (ms <= 0) {
    if (signal?.aborted) {
      return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'));
    }
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('The operation was aborted.', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('The operation was aborted.', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function sortRows(rows, sortBy, sortOrder = 'asc') {
  if (!sortBy) return rows;
  const dir = sortOrder === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const valA = a[sortBy];
    const valB = b[sortBy];
    if (typeof valA === 'number' && typeof valB === 'number') {
      return (valA - valB) * dir;
    }
    return String(valA ?? '').localeCompare(String(valB ?? ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    }) * dir;
  });
}

function paginateRows(rows, page = 1, limit = 10) {
  const safeLimit = Math.max(1, Number(limit) || 10);
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIndex = (safePage - 1) * safeLimit;
  return {
    data: rows.slice(startIndex, startIndex + safeLimit),
    page: safePage,
    limit: safeLimit,
    total,
    totalPages,
  };
}

function triggerUnauthorized() {
  if (typeof unauthorizedHandler === 'function') {
    unauthorizedHandler();
  }
}

function buildQueryString(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

function assertValidSessionForMock() {
  const session = loadAuthSession();
  if (!session || !session.token || isSessionExpired(session.expiresAt)) {
    triggerUnauthorized();
    throw new ApiError('Session expired, please login again', 401);
  }
  return session;
}

async function request(path, options = {}) {
  const {
    method = 'GET',
    body,
    query,
    requireAuth = true,
    signal,
    overrideToken,
    responseType = 'json',
  } = options;

  const session = loadAuthSession();
  const token = overrideToken ?? session?.token ?? null;

  if (requireAuth) {
    if (!token || (session && isSessionExpired(session.expiresAt) && !overrideToken)) {
      triggerUnauthorized();
      throw new ApiError('Session expired, please login again', 401);
    }
  }

  const headers = {
    Accept: responseType === 'text' ? 'text/csv' : 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const url = `${API_BASE_URL}${path}${buildQueryString(query)}`;

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError('Unable to reach the FinDesk API server. Please check your connection.', 0);
  }

  if (response.status === 401) {
    if (requireAuth) {
      triggerUnauthorized();
      throw new ApiError('Session expired, please login again', 401);
    }
    let errorMsg = 'Invalid email or password.';
    try {
      const errData = await response.json();
      if (errData && typeof errData.message === 'string') {
        errorMsg = errData.message;
      }
    } catch {
      // keep default
    }
    throw new ApiError(errorMsg, 401);
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson && typeof errJson.message === 'string') {
        message = errJson.message;
      }
    } catch {
      // keep default
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return null;
  }

  return responseType === 'text' ? response.text() : response.json();
}

/**
 * POST /auth/login
 * Returns { token, role, name, expiresAt }
 */
export async function login({ email, password }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');

  if (!normalizedEmail || !rawPassword) {
    throw new ApiError('Please enter both email and password.', 400);
  }

  if (USE_MOCK) {
    await waitWithSignal(Math.min(mockLatencyMs, 180));
    const match = MOCK_ACCOUNTS.find(
      (account) =>
        account.email.toLowerCase() === normalizedEmail &&
        account.password === rawPassword
    );

    if (!match) {
      throw new ApiError('Invalid email or password.', 401);
    }

    const expiresAt = new Date(Date.now() + TWENTY_FOUR_HOURS_MS).toISOString();
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;

    return {
      token: `fd_live_${match.role}_${randomPart}`,
      role: match.role,
      name: match.name,
      expiresAt,
    };
  }

  return request('/auth/login', {
    method: 'POST',
    body: { email: normalizedEmail, password: rawPassword },
    requireAuth: false,
  });
}

/**
 * POST /auth/logout
 * Sends Authorization: Bearer <token> before client clears session state.
 */
export async function logout(tokenOverride) {
  if (USE_MOCK) {
    await waitWithSignal(Math.min(mockLatencyMs, 60));
    return { success: true };
  }

  try {
    return await request('/auth/logout', {
      method: 'POST',
      requireAuth: false,
      overrideToken: tokenOverride,
    });
  } catch {
    return { success: false };
  }
}

/**
 * GET /admin/summary
 */
export async function getAdminSummary({ signal } = {}) {
  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(Math.min(mockLatencyMs, 80), signal);
    const { loans } = getMockDatasets();
    const liveLoans = loans.filter((l) => l.source === 'live');
    const liveVolume = liveLoans.reduce((sum, l) => sum + l.amount, 0);
    const disbursedCount = loans.filter((l) => l.status === 'Disbursed').length;
    const pendingReviewCount = loans.filter((l) => l.status === 'Pending Review').length;
    return {
      totalLoans: loans.length,
      liveLoansCount: liveLoans.length,
      dummyLoansCount: loans.length - liveLoans.length,
      liveVolume,
      disbursedCount,
      pendingReviewCount,
    };
  }
  return request('/admin/summary', { method: 'GET', signal });
}

/**
 * GET /marketing/summary
 */
export async function getMarketingSummary({ signal } = {}) {
  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(Math.min(mockLatencyMs, 80), signal);
    const { marketingUsers } = getMockDatasets();
    const recentCutoff = '2026-11-01';
    const recentSignups = marketingUsers.filter((u) => u.joinedDate >= recentCutoff).length;
    const organicCount = marketingUsers.filter((u) => u.channel === 'Organic Search').length;
    const referralCount = marketingUsers.filter((u) => u.channel === 'Partner Referral').length;
    return {
      totalUsers: marketingUsers.length,
      recentSignups,
      organicCount,
      referralCount,
    };
  }
  return request('/marketing/summary', { method: 'GET', signal });
}

/**
 * GET /finance/summary
 */
export async function getFinanceSummary({ signal } = {}) {
  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(Math.min(mockLatencyMs, 80), signal);
    const { financeTransactions } = getMockDatasets();
    const totalVolume = financeTransactions.reduce((sum, t) => sum + t.amount, 0);
    const avgAmount = financeTransactions.length
      ? Math.round(totalVolume / financeTransactions.length)
      : 0;
    const highValueCount = financeTransactions.filter((t) => t.amount >= 300000).length;
    return {
      totalTransactions: financeTransactions.length,
      totalVolume,
      avgAmount,
      highValueCount,
    };
  }
  return request('/finance/summary', { method: 'GET', signal });
}

/**
 * GET /operations/summary
 */
export async function getOperationsSummary({ signal } = {}) {
  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(Math.min(mockLatencyMs, 80), signal);
    const { operationsKyc } = getMockDatasets();
    const verifiedCount = operationsKyc.filter((k) => k.kycStatus === 'Verified').length;
    const pendingCount = operationsKyc.filter((k) => k.kycStatus === 'Pending').length;
    const flaggedCount = operationsKyc.filter((k) => k.kycStatus === 'Flagged').length;
    return {
      totalProfiles: operationsKyc.length,
      verifiedCount,
      pendingCount,
      flaggedCount,
    };
  }
  return request('/operations/summary', { method: 'GET', signal });
}

/**
 * GET /admin/loans?page=1&limit=10&source=live|dummy&status=...&search=...&sortBy=...&sortOrder=...
 */
export async function getAdminLoans({
  page = 1,
  limit = 10,
  search = '',
  source = 'all',
  status = 'all',
  sortBy = '',
  sortOrder = 'asc',
  signal,
} = {}) {
  const sourceParam = source === 'live' || source === 'dummy' ? source : undefined;
  const statusParam = status && status !== 'all' ? status : undefined;

  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(mockLatencyMs, signal);
    const { loans } = getMockDatasets();
    const term = String(search || '').trim().toLowerCase();

    const filtered = loans.filter((loan) => {
      if (sourceParam && loan.source !== sourceParam) return false;
      if (statusParam && loan.status !== statusParam) return false;
      if (!term) return true;
      return (
        loan.loanId.toLowerCase().includes(term) ||
        loan.borrowerName.toLowerCase().includes(term) ||
        loan.status.toLowerCase().includes(term) ||
        loan.source.toLowerCase().includes(term) ||
        loan.date.includes(term)
      );
    });

    const sorted = sortRows(filtered, sortBy, sortOrder);
    return paginateRows(sorted, page, limit);
  }

  return request('/admin/loans', {
    method: 'GET',
    query: {
      page,
      limit,
      search: search ? search.trim() : undefined,
      source: sourceParam,
      status: statusParam,
      sortBy: sortBy || undefined,
      sortOrder: sortBy ? sortOrder : undefined,
    },
    signal,
  });
}

/**
 * GET /admin/loans/export?source=...&status=...&search=...&sortBy=...&sortOrder=...
 */
export async function exportAdminLoans({
  search = '',
  source = 'all',
  status = 'all',
  sortBy = 'date',
  sortOrder = 'desc',
} = {}) {
  const sourceParam = source === 'live' || source === 'dummy' ? source : undefined;
  const statusParam = status && status !== 'all' ? status : undefined;

  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(mockLatencyMs);
    const { loans } = getMockDatasets();
    const term = String(search || '').trim().slice(0, 50).toLowerCase();
    const filtered = loans.filter((loan) => {
      if (sourceParam && loan.source !== sourceParam) return false;
      if (statusParam && loan.status !== statusParam) return false;
      if (!term) return true;
      return loan.loanId.toLowerCase().includes(term) ||
        loan.borrowerName.toLowerCase().includes(term);
    });
    const sorted = sortRows(filtered, sortBy, sortOrder);

    return buildCsvContent(sorted, [
      { header: 'Loan ID', getValue: (loan) => loan.loanId },
      { header: 'Borrower Name', getValue: (loan) => loan.borrowerName },
      { header: 'Amount', getValue: (loan) => loan.amount },
      { header: 'Status', getValue: (loan) => loan.status },
      { header: 'Source', getValue: (loan) => loan.source },
      { header: 'Date', getValue: (loan) => loan.date },
      { header: 'Product', getValue: (loan) => loan.product },
      { header: 'Tenure Months', getValue: (loan) => loan.tenureMonths },
      { header: 'Interest Rate', getValue: (loan) => loan.interestRate },
      { header: 'Review Note', getValue: (loan) => loan.reviewNote ?? '' },
    ]);
  }

  return request('/admin/loans/export', {
    method: 'GET',
    query: {
      search: search ? search.trim() : undefined,
      source: sourceParam,
      status: statusParam,
      sortBy,
      sortOrder,
    },
    responseType: 'text',
  });
}

/**
 * PATCH /admin/loans/:loanId/status
 */
export async function updateLoanStatus(loanId, { status, reviewNote = '' }) {
  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(Math.min(mockLatencyMs, 100));
    const { loans } = getMockDatasets();
    const idx = loans.findIndex((item) => item.loanId === loanId);
    if (idx === -1) {
      throw new ApiError('Loan record not found.', 404);
    }
    const updated = {
      ...loans[idx],
      status,
      reviewNote: String(reviewNote || '').trim(),
    };
    loans[idx] = updated;
    return updated;
  }

  return request(`/admin/loans/${encodeURIComponent(loanId)}/status`, {
    method: 'PATCH',
    body: { status, reviewNote },
  });
}

/**
 * GET /marketing/users?page=1&limit=10&search=...&sortBy=...&sortOrder=...
 */
export async function getMarketingUsers({
  page = 1,
  limit = 10,
  search = '',
  sortBy = '',
  sortOrder = 'asc',
  signal,
} = {}) {
  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(mockLatencyMs, signal);
    const { marketingUsers } = getMockDatasets();
    const term = String(search || '').trim().toLowerCase();

    const filtered = term
      ? marketingUsers.filter(
          (row) =>
            row.userName.toLowerCase().includes(term) ||
            row.email.toLowerCase().includes(term) ||
            row.dob.includes(term) ||
            row.mobileNumber.toLowerCase().includes(term)
        )
      : marketingUsers;

    const sorted = sortRows(filtered, sortBy, sortOrder);
    return paginateRows(sorted, page, limit);
  }

  return request('/marketing/users', {
    method: 'GET',
    query: {
      page,
      limit,
      search: search ? search.trim() : undefined,
      sortBy: sortBy || undefined,
      sortOrder: sortBy ? sortOrder : undefined,
    },
    signal,
  });
}

/**
 * GET /finance/transactions?page=1&limit=10&search=...&sortBy=...&sortOrder=...
 */
export async function getFinanceTransactions({
  page = 1,
  limit = 10,
  search = '',
  sortBy = '',
  sortOrder = 'asc',
  signal,
} = {}) {
  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(mockLatencyMs, signal);
    const { financeTransactions } = getMockDatasets();
    const term = String(search || '').trim().toLowerCase();

    const filtered = term
      ? financeTransactions.filter(
          (row) =>
            row.transactionId.toLowerCase().includes(term) ||
            row.userName.toLowerCase().includes(term) ||
            row.bankAccountNumber.toLowerCase().includes(term) ||
            String(row.amount).includes(term)
        )
      : financeTransactions;

    const sorted = sortRows(filtered, sortBy, sortOrder);
    return paginateRows(sorted, page, limit);
  }

  return request('/finance/transactions', {
    method: 'GET',
    query: {
      page,
      limit,
      search: search ? search.trim() : undefined,
      sortBy: sortBy || undefined,
      sortOrder: sortBy ? sortOrder : undefined,
    },
    signal,
  });
}

/**
 * GET /operations/kyc?page=1&limit=10&kycStatus=...&search=...&sortBy=...&sortOrder=...
 */
export async function getOperationsKyc({
  page = 1,
  limit = 10,
  search = '',
  kycStatus = 'all',
  sortBy = '',
  sortOrder = 'asc',
  signal,
} = {}) {
  const statusParam = kycStatus && kycStatus !== 'all' ? kycStatus : undefined;

  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(mockLatencyMs, signal);
    const { operationsKyc } = getMockDatasets();
    const term = String(search || '').trim().toLowerCase();

    const filtered = operationsKyc.filter((row) => {
      if (statusParam && row.kycStatus !== statusParam) return false;
      if (!term) return true;
      return (
        row.userName.toLowerCase().includes(term) ||
        row.email.toLowerCase().includes(term) ||
        row.dob.includes(term) ||
        row.aadhaarNumber.toLowerCase().includes(term) ||
        row.panNumber.toLowerCase().includes(term) ||
        row.kycStatus.toLowerCase().includes(term)
      );
    });

    const sorted = sortRows(filtered, sortBy, sortOrder);
    return paginateRows(sorted, page, limit);
  }

  return request('/operations/kyc', {
    method: 'GET',
    query: {
      page,
      limit,
      search: search ? search.trim() : undefined,
      kycStatus: statusParam,
      sortBy: sortBy || undefined,
      sortOrder: sortBy ? sortOrder : undefined,
    },
    signal,
  });
}

/**
 * PATCH /operations/kyc/:id/status
 */
export async function updateKycStatus(id, { kycStatus, reviewNote = '' }) {
  if (USE_MOCK) {
    assertValidSessionForMock();
    await waitWithSignal(Math.min(mockLatencyMs, 100));
    const { operationsKyc } = getMockDatasets();
    const idx = operationsKyc.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new ApiError('KYC record not found.', 404);
    }
    const updated = {
      ...operationsKyc[idx],
      kycStatus,
      reviewNote: String(reviewNote || '').trim(),
    };
    operationsKyc[idx] = updated;
    return updated;
  }

  return request(`/operations/kyc/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { kycStatus, reviewNote },
  });
}


/**
 * GET /admin/users
 * List employees with pagination, search and filters.
 */
export async function getAdminUsers({
  page = 1,
  limit = 10,
  search = '',
  role = 'all',
  status = 'all',
  signal,
} = {}) {
  return request('/admin/users', {
    method: 'GET',
    query: {
      page,
      limit,
      search: search.trim() || undefined,
      role: role === 'all' ? undefined : role,
      status: status === 'all' ? undefined : status,
    },
    signal,
  });
}

/**
 * POST /admin/users
 * Create a new employee with an initial password.
 */
export async function createAdminUser({ name, email, role, password }) {
  return request('/admin/users', {
    method: 'POST',
    body: { name, email, role, password },
  });
}

/**
 * PATCH /admin/users/:id
 * Update employee profile and role.
 */
export async function updateAdminUser(id, { name, email, role }) {
  return request(`/admin/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { name, email, role },
  });
}

/**
 * PATCH /admin/users/:id/status
 * Activate or deactivate an employee.
 */
export async function updateAdminUserStatus(id, { status }) {
  return request(`/admin/users/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { status },
  });
}

/**
 * DELETE /admin/users/:id
 */
export async function deleteAdminUser(id) {
  return request(`/admin/users/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/**
 * GET /admin/permissions
 */
export async function getAdminRolePermissions({ signal } = {}) {
  return request("/admin/permissions", {
    method: "GET",
    signal,
  });
}

/**
 * PATCH /admin/permissions/:role
 */
export async function updateAdminRolePermission(role, { enabled }) {
  return request(
    `/admin/permissions/${encodeURIComponent(role)}`,
    {
      method: "PATCH",
      body: { enabled },
    }
  );
}
/**
 * GET /admin/audit-logs
 */
export async function getAdminAuditLogs({
  page = 1,
  limit = 10,
  search = '',
  signal,
} = {}) {
  return request('/admin/audit-logs', {
    method: 'GET',
    query: {
      page,
      limit,
      search: search.trim() || undefined,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    },
    signal,
  });
}
/**
 * POST /auth/forgot-password
 * Requests a local password-reset link.
 */
export async function requestPasswordReset(email) {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (!normalizedEmail) {
    throw new ApiError('Please enter your registered email.', 400);
  }

  return request('/auth/forgot-password', {
    method: 'POST',
    body: { email: normalizedEmail },
    requireAuth: false,
  });
}

/**
 * POST /auth/reset-password
 * Sets a new password using the reset token.
 */
export async function submitPasswordReset({ token, password }) {
  return request('/auth/reset-password', {
    method: 'POST',
    body: { token, password },
    requireAuth: false,
  });
}