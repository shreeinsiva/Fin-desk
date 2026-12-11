import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPaginationTokens,
  computeShowingRange,
} from './pagination.js';
import {
  canRoleAccessPath,
  getNavItemsForRole,
} from './roles.js';
import {
  clearAuthSession,
  getRemainingMs,
  isSessionExpired,
  loadAuthSession,
  saveAuthSession,
} from './authStorage.js';
import { buildCsvContent, escapeCsvCell } from './csvExport.js';
import { formatCompactCurrency, formatSessionRemaining } from './formatters.js';
import {
  getAdminLoans,
  getAdminSummary,
  getFinanceSummary,
  getFinanceTransactions,
  getMarketingSummary,
  getMarketingUsers,
  getOperationsKyc,
  getOperationsSummary,
  login,
  logout,
  MOCK_ACCOUNTS,
  resetMockDatasets,
  setMockLatencyMs,
  setUnauthorizedHandler,
  updateKycStatus,
  updateLoanStatus,
} from '../api.js';

setMockLatencyMs(0);

test('pagination tokens include ellipses on large page counts', () => {
  assert.deepEqual(buildPaginationTokens(1, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(buildPaginationTokens(1, 124), [1, 2, 'ellipsis-right', 124]);
  assert.deepEqual(buildPaginationTokens(50, 124), [
    1,
    'ellipsis-left',
    49,
    50,
    51,
    'ellipsis-right',
    124,
  ]);
  assert.deepEqual(buildPaginationTokens(124, 124), [
    1,
    'ellipsis-left',
    123,
    124,
  ]);
});

test('computeShowingRange handles normal, last, and empty pages', () => {
  assert.deepEqual(computeShowingRange(1, 10, 1000), {
    start: 1,
    end: 10,
    total: 1000,
  });
  assert.deepEqual(computeShowingRange(100, 10, 995), {
    start: 991,
    end: 995,
    total: 995,
  });
  assert.deepEqual(computeShowingRange(1, 10, 0), {
    start: 0,
    end: 0,
    total: 0,
  });
});

test('CSV export neutralizes formula injection and escapes quotes/commas', () => {
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('+1234'), "'+1234");
  assert.equal(escapeCsvCell('Smith, "Jr"'), '"Smith, ""Jr"""');
  const csv = buildCsvContent(
    [{ id: 'TXN-1', note: '=SUM(A1)', account: 'XXXXXX1234' }],
    [
      { header: 'ID', getValue: (r) => r.id },
      { header: 'Note', getValue: (r) => r.note },
      { header: 'Account', getValue: (r) => r.account },
    ]
  );
  assert.equal(csv, "ID,Note,Account\r\nTXN-1,'=SUM(A1),XXXXXX1234");
});

test('compact INR currency and session countdown format cleanly', () => {
  assert.equal(formatCompactCurrency(42_500_000), '₹4.25 Cr');
  assert.equal(formatCompactCurrency(750_000), '₹7.50 L');
  assert.equal(formatSessionRemaining(23 * 3600_000 + 5 * 60_000), '23h 05m left');
  assert.equal(formatSessionRemaining(0), 'Expired');
});

test('role route permissions and sidebar nav filtering are strictly enforced', () => {
  assert.equal(canRoleAccessPath('admin', '/admin'), true);
  assert.equal(canRoleAccessPath('admin', '/marketing'), true);
  assert.equal(canRoleAccessPath('marketing', '/marketing'), true);
  assert.equal(canRoleAccessPath('marketing', '/admin'), false);
  assert.equal(canRoleAccessPath('finance', '/operations'), false);
  assert.equal(canRoleAccessPath('operations', '/finance'), false);

  assert.deepEqual(
    getNavItemsForRole('admin').map((i) => i.path),
    ['/admin', '/marketing', '/finance', '/operations']
  );
  assert.deepEqual(
    getNavItemsForRole('finance').map((i) => i.path),
    ['/finance']
  );
  assert.deepEqual(
    getNavItemsForRole('operations').map((i) => i.path),
    ['/operations']
  );
});

test('auth session storage tracks expiry accurately in memory', () => {
  const now = Date.parse('2026-12-10T10:00:00.000Z');
  const future = '2026-12-11T10:00:00.000Z';
  const past = '2026-12-10T09:59:59.000Z';

  assert.equal(isSessionExpired(future, now), false);
  assert.equal(isSessionExpired(past, now), true);
  assert.equal(getRemainingMs(future, now), 24 * 60 * 60 * 1000);
  assert.equal(getRemainingMs(past, now), 0);

  saveAuthSession({
    token: 'test-token-value',
    role: 'admin',
    name: 'Arjun Mehta',
    expiresAt: future,
  });
  assert.equal(loadAuthSession()?.role, 'admin');
  clearAuthSession();
  assert.equal(loadAuthSession(), null);
});

test('mock API supports pagination, sorting, filtering, summaries, mutations, and 401 expiry', async () => {
  resetMockDatasets();
  clearAuthSession();
  const adminAccount = MOCK_ACCOUNTS.find((a) => a.role === 'admin');

  await assert.rejects(
    () => login({ email: adminAccount.email, password: 'WrongPassword' }),
    /Invalid email or password/
  );

  const auth = await login({
    email: adminAccount.email,
    password: adminAccount.password,
  });
  assert.equal(auth.role, 'admin');
  assert.ok(auth.token.length > 10);
  assert.equal(isSessionExpired(auth.expiresAt), false);
  saveAuthSession(auth);

  const adminSummary = await getAdminSummary();
  assert.equal(adminSummary.totalLoans, 1240);
  assert.equal(
    adminSummary.liveLoansCount + adminSummary.dummyLoansCount,
    adminSummary.totalLoans
  );

  const sortedDesc = await getAdminLoans({
    page: 1,
    limit: 10,
    sortBy: 'amount',
    sortOrder: 'desc',
  });
  assert.equal(sortedDesc.data.length, 10);
  assert.ok(sortedDesc.data[0].amount >= sortedDesc.data[1].amount);

  const liveLoans = await getAdminLoans({ page: 1, limit: 10, source: 'live' });
  const dummyLoans = await getAdminLoans({ page: 1, limit: 10, source: 'dummy' });
  assert.equal(liveLoans.total + dummyLoans.total, adminSummary.totalLoans);
  assert.ok(liveLoans.data.every((loan) => loan.source === 'live'));
  assert.ok(dummyLoans.data.every((loan) => loan.source === 'dummy'));

  const targetLoan = liveLoans.data[0];
  const updatedLoan = await updateLoanStatus(targetLoan.loanId, {
    status: 'Disbursed',
    reviewNote: 'Cleared by credit desk',
  });
  assert.equal(updatedLoan.status, 'Disbursed');
  assert.equal(updatedLoan.reviewNote, 'Cleared by credit desk');

  const marketingSummary = await getMarketingSummary();
  const marketing = await getMarketingUsers({ page: 2, limit: 10 });
  assert.equal(marketing.total, marketingSummary.totalUsers);
  assert.ok(marketing.total >= 1000);

  const financeSummary = await getFinanceSummary();
  const finance = await getFinanceTransactions({ page: 1, limit: 10 });
  assert.equal(finance.total, financeSummary.totalTransactions);
  assert.ok(
    finance.data.every((row) => /^XXXXXX\d{4}$/.test(row.bankAccountNumber))
  );

  const opsSummary = await getOperationsSummary();
  const flaggedKyc = await getOperationsKyc({
    page: 1,
    limit: 10,
    kycStatus: 'Flagged',
  });
  assert.equal(flaggedKyc.total, opsSummary.flaggedCount);
  assert.ok(
    flaggedKyc.data.every((row) => /^XXXX-XXXX-\d{4}$/.test(row.aadhaarNumber))
  );
  assert.ok(
    flaggedKyc.data.every((row) => /^XXXXX\d{4}[A-Z]$/.test(row.panNumber))
  );

  const updatedKyc = await updateKycStatus(flaggedKyc.data[0].id, {
    kycStatus: 'Verified',
    reviewNote: 'Re-verified Aadhaar',
  });
  assert.equal(updatedKyc.kycStatus, 'Verified');
  const nextOpsSummary = await getOperationsSummary();
  assert.equal(nextOpsSummary.flaggedCount, opsSummary.flaggedCount - 1);
  assert.equal(nextOpsSummary.verifiedCount, opsSummary.verifiedCount + 1);

  let unauthorizedCalled = false;
  setUnauthorizedHandler(() => {
    unauthorizedCalled = true;
  });
  saveAuthSession({
    ...auth,
    expiresAt: new Date(Date.now() - 1000).toISOString(),
  });
  await assert.rejects(
    () => getFinanceTransactions({ page: 1, limit: 10 }),
    (err) => err instanceof Error && err.status === 401
  );
  assert.equal(unauthorizedCalled, true);

  setUnauthorizedHandler(null);
  await logout(auth.token);
  clearAuthSession();
  resetMockDatasets();
});
