import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  exportAdminLoans,
  getAdminLoans,
  getAdminSummary,
  updateLoanStatus,
} from '../../api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useServerTable } from '../../hooks/useServerTable.js';
import { downloadCsvFile } from '../../utils/csvExport.js';
import {
  formatCompactCurrency,
  formatCount,
  formatCurrency,
  formatDate,
} from '../../utils/formatters.js';
import DataTable from '../DataTable.jsx';
import DetailDrawer from '../DetailDrawer.jsx';
import SummaryStrip from '../SummaryStrip.jsx';



const LOAN_STATUS_OPTIONS = [
  'Disbursed',
  'Approved',
  'Pending Review',
  'Underwriting',
  'Rejected',
];

const STATUS_TEXT_CLASS = {
  Disbursed: 'text-emerald-800 font-medium',
  Approved: 'text-sky-800 font-medium',
  'Pending Review': 'text-amber-700 font-medium',
  Underwriting: 'text-stone-700 font-medium',
  Rejected: 'text-red-700 font-medium',
};

export default function LoansTable() {
  const { notify } = useToast();
  const [statusFilter, setStatusFilter] = useState('all');
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [selectedLoan, setSelectedLoan] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadSummary = useCallback(() => {
    const controller = new AbortController();
    setSummaryLoading(true);
    getAdminSummary({ signal: controller.signal })
      .then((res) => {
        setSummary(res);
        setSummaryLoading(false);
      })
      .catch(() => {
        setSummaryLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    return loadSummary();
  }, [loadSummary]);

  const extraParams = useMemo(
    () => ({ status: statusFilter }),
    [statusFilter]
  );

  const table = useServerTable({
    fetcher: getAdminLoans,
    extraParams,
    limit: 10,
    debounceMs: 400,
  });

  const metrics = useMemo(
    () => [
      {
        label: 'Total Loans',
        value: summary ? formatCount(summary.totalLoans) : '—',
        hint: summary
          ? `${formatCount(summary.liveLoansCount)} live · ${formatCount(summary.dummyLoansCount)} dummy`
          : undefined,
      },
      {
        label: 'Live Portfolio Volume',
        value: summary ? formatCompactCurrency(summary.liveVolume) : '—',
        hint: 'Active production book',
      },
      {
        label: 'Disbursed',
        value: summary ? formatCount(summary.disbursedCount) : '—',
        hint: 'Completed payouts',
      },
      {
        label: 'Pending Review',
        value: summary ? formatCount(summary.pendingReviewCount) : '—',
        hint: 'Awaiting decision',
      },
    ],
    [summary]
  );

  const handleOpenInspect = useCallback((loan) => {
    setSelectedLoan(loan);
    setReviewNote(loan.reviewNote || '');
  }, []);

  const handleStatusUpdate = async (nextStatus) => {
    if (!selectedLoan || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const updated = await updateLoanStatus(selectedLoan.loanId, {
        status: nextStatus,
        reviewNote,
      });
      setSelectedLoan(updated);
      table.retry();
      loadSummary();
      notify(`${updated.loanId} updated to ${updated.status}`);
    } catch {
      notify('Unable to update loan status', 'info');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleExportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const csv = await exportAdminLoans({
        search: table.searchInput,
        status: statusFilter,
        sortBy: table.sortBy || 'date',
        sortOrder: table.sortBy ? table.sortOrder : 'desc',
      });
      downloadCsvFile('findesk-loans.csv', csv);
      notify('Loan CSV exported');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to export loans', 'info');
    } finally {
      setExporting(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        key: 'loanId',
        header: 'Loan ID',
        sortable: true,
        cellClassName: 'font-mono text-xs sm:text-[13px] text-stone-800 tabular-nums',
        render: (row) => row.loanId,
      },
      {
        key: 'borrowerName',
        header: 'Borrower Name',
        sortable: true,
        cellClassName: 'font-medium text-stone-950',
        render: (row) => row.borrowerName,
      },
      {
        key: 'amount',
        header: 'Amount',
        align: 'right',
        sortable: true,
        cellClassName:
          'font-mono text-xs sm:text-[13px] font-medium text-stone-950 tabular-nums',
        render: (row) => formatCurrency(row.amount),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (row) => (
          <span className={STATUS_TEXT_CLASS[row.status] || 'text-stone-700'}>
            {row.status}
          </span>
        ),
      },
     
      {
        key: 'date',
        header: 'Date',
        align: 'right',
        sortable: true,
        cellClassName: 'text-stone-600 tabular-nums',
        render: (row) => formatDate(row.date),
      },
    ],
    []
  );

  const filterToolbar = (
    <div className="flex flex-wrap items-center gap-2">

      <select
        aria-label="Filter loans by status"
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs sm:text-sm text-stone-700 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
      >
        <option value="all">All Statuses</option>
        {LOAN_STATUS_OPTIONS.map((st) => (
          <option key={st} value={st}>
            {st}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <>
      <SummaryStrip
        metrics={metrics}
        loading={summaryLoading}
        testId="admin-summary-strip"
      />

      <DataTable
        tableTestId="loans-table"
        columns={columns}
        rows={table.rows}
        rowKey={(row) => row.loanId}
        page={table.page}
        limit={table.limit}
        total={table.total}
        totalPages={table.totalPages}
        loading={table.loading}
        error={table.error}
        searchInput={table.searchInput}
        searchPlaceholder="Search loan ID, borrower, status..."
        searchAriaLabel="Search loans"
        sortBy={table.sortBy}
        sortOrder={table.sortOrder}
        onSort={table.toggleSort}
        onExportCsv={handleExportCsv}
        exporting={exporting}
        onRowInspect={handleOpenInspect}
        inspectRowLabel={(row) => `Inspect loan ${row.loanId}`}
        toolbarSlot={filterToolbar}
        onSearchChange={table.setSearchInput}
        onPageChange={table.setPage}
        onRetry={table.retry}
      />

      <DetailDrawer
        open={Boolean(selectedLoan)}
        title={selectedLoan?.borrowerName || 'Loan Details'}
        subtitle={selectedLoan?.loanId}
        onClose={() => setSelectedLoan(null)}
      >
        {selectedLoan && (
          <>
            <dl className="grid grid-cols-2 gap-4 text-sm border-b border-stone-200 pb-5">
              <div>
                <dt className="text-xs text-stone-500">Loan Amount</dt>
                <dd className="mt-1 font-mono font-semibold text-stone-950 tabular-nums">
                  {formatCurrency(selectedLoan.amount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Current Status</dt>
                <dd
                  data-testid="drawer-loan-status"
                  className={`mt-1 ${STATUS_TEXT_CLASS[selectedLoan.status] || 'text-stone-900'}`}
                >
                  {selectedLoan.status}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Environment Source</dt>
                <dd className="mt-1 font-medium text-stone-900">
                  {selectedLoan.source === 'live' ? 'Live' : 'Dummy'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Application Date</dt>
                <dd className="mt-1 text-stone-900 tabular-nums">
                  {formatDate(selectedLoan.date)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Product</dt>
                <dd className="mt-1 text-stone-900">{selectedLoan.product}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Terms</dt>
                <dd className="mt-1 font-mono text-xs text-stone-800 tabular-nums">
                  {selectedLoan.tenureMonths} mo · {selectedLoan.interestRate}% APR
                </dd>
              </div>
            </dl>

            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-stone-950">
                Update Loan Decision
              </h3>
              <div>
                <label
                  htmlFor="loan-review-note"
                  className="block text-xs font-medium text-stone-600 mb-1.5"
                >
                  Internal Review Note (optional)
                </label>
                <textarea
                  id="loan-review-note"
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Add credit committee or disbursement note..."
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                {['Approved', 'Disbursed', 'Pending Review', 'Rejected'].map(
                  (targetStatus) => {
                    const isCurrent = selectedLoan.status === targetStatus;
                    return (
                      <button
                        key={targetStatus}
                        type="button"
                        disabled={updatingStatus || isCurrent}
                        onClick={() => handleStatusUpdate(targetStatus)}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                          targetStatus === 'Disbursed'
                            ? 'bg-[#0e241e] text-white hover:bg-[#14352c] disabled:opacity-45'
                            : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 disabled:opacity-45'
                        }`}
                      >
                        {isCurrent ? `${targetStatus} (Current)` : `Mark ${targetStatus}`}
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          </>
        )}
      </DetailDrawer>
    </>
  );
}
