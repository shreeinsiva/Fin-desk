import { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import { getFinanceSummary, getFinanceTransactions } from '../../api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useServerTable } from '../../hooks/useServerTable.js';
import { buildCsvContent, downloadCsvFile } from '../../utils/csvExport.js';
import {
  formatCompactCurrency,
  formatCount,
  formatCurrency,
  formatDate,
} from '../../utils/formatters.js';
import DataTable from '../DataTable.jsx';
import DetailDrawer from '../DetailDrawer.jsx';
import SummaryStrip from '../SummaryStrip.jsx';

const EMPTY_EXTRA = {};

export default function FinanceTable() {
  const { notify } = useToast();
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [selectedTxn, setSelectedTxn] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setSummaryLoading(true);
    getFinanceSummary({ signal: controller.signal })
      .then((res) => {
        setSummary(res);
        setSummaryLoading(false);
      })
      .catch(() => {
        setSummaryLoading(false);
      });
    return () => controller.abort();
  }, []);

  const table = useServerTable({
    fetcher: getFinanceTransactions,
    extraParams: EMPTY_EXTRA,
    limit: 10,
    debounceMs: 400,
  });

  const metrics = useMemo(
    () => [
      {
        label: 'Total Transactions',
        value: summary ? formatCount(summary.totalTransactions) : '—',
        hint: 'Settled ledger rows',
      },
      {
        label: 'Settled Volume',
        value: summary ? formatCompactCurrency(summary.totalVolume) : '—',
        hint: 'Aggregate INR value',
      },
      {
        label: 'Average Ticket',
        value: summary ? formatCurrency(summary.avgAmount) : '—',
        hint: 'Mean transfer size',
      },
      {
        label: 'High-Value Transfers',
        value: summary ? formatCount(summary.highValueCount) : '—',
        hint: 'Transactions ≥ ₹3,00,000',
      },
    ],
    [summary]
  );

  const handleExportCsv = () => {
    const csv = buildCsvContent(table.rows, [
      { header: 'Transaction ID', getValue: (r) => r.transactionId },
      { header: 'User Name', getValue: (r) => r.userName },
      { header: 'Amount (INR)', getValue: (r) => r.amount },
      { header: 'Bank Account Number', getValue: (r) => r.bankAccountNumber },
    ]);
    downloadCsvFile(`findesk-finance-transactions-page-${table.page}.csv`, csv);
    notify(`Exported ${table.rows.length} masked transactions to CSV`);
  };

  const handleCopyTxnId = useCallback(
    async (txnId) => {
      try {
        await navigator.clipboard.writeText(txnId);
        notify(`Copied ${txnId}`);
      } catch {
        notify('Copy unavailable in this browser', 'info');
      }
    },
    [notify]
  );

  const columns = useMemo(
    () => [
      {
        key: 'transactionId',
        header: 'Transaction ID',
        sortable: true,
        cellClassName:
          'font-mono text-xs sm:text-[13px] text-stone-800 tabular-nums',
        render: (row) => row.transactionId,
      },
      {
        key: 'userName',
        header: 'User Name',
        sortable: true,
        cellClassName: 'font-medium text-stone-950',
        render: (row) => row.userName,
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
        key: 'bankAccountNumber',
        header: 'Bank Account Number',
        align: 'right',
        cellClassName:
          'font-mono text-xs sm:text-[13px] text-stone-700 tabular-nums',
        render: (row) => row.bankAccountNumber,
      },
    ],
    []
  );

  return (
    <>
      <SummaryStrip
        metrics={metrics}
        loading={summaryLoading}
        testId="finance-summary-strip"
      />

      <DataTable
        tableTestId="finance-table"
        columns={columns}
        rows={table.rows}
        rowKey={(row) => row.transactionId}
        page={table.page}
        limit={table.limit}
        total={table.total}
        totalPages={table.totalPages}
        loading={table.loading}
        error={table.error}
        searchInput={table.searchInput}
        searchPlaceholder="Search transaction ID, user, account..."
        searchAriaLabel="Search finance transactions"
        sortBy={table.sortBy}
        sortOrder={table.sortOrder}
        onSort={table.toggleSort}
        onExportCsv={handleExportCsv}
        onRowInspect={setSelectedTxn}
        inspectRowLabel={(row) => `Inspect transaction ${row.transactionId}`}
        onSearchChange={table.setSearchInput}
        onPageChange={table.setPage}
        onRetry={table.retry}
      />

      <DetailDrawer
        open={Boolean(selectedTxn)}
        title="Transaction Receipt"
        subtitle={selectedTxn?.transactionId}
        onClose={() => setSelectedTxn(null)}
      >
        {selectedTxn && (
          <div className="space-y-5">
            <div className="rounded-xl border border-stone-200 bg-[#f7f7f5] p-4">
              <p className="text-xs text-stone-500">Settled Amount</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-stone-950 tabular-nums">
                {formatCurrency(selectedTxn.amount)}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-stone-500">Account Holder</dt>
                <dd className="mt-1 font-medium text-stone-950">
                  {selectedTxn.userName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Masked Account</dt>
                <dd className="mt-1 font-mono text-xs text-stone-900 tabular-nums">
                  {selectedTxn.bankAccountNumber}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Payment Rail</dt>
                <dd className="mt-1 font-medium text-stone-900">
                  {selectedTxn.rail}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Settlement Date</dt>
                <dd className="mt-1 text-stone-900 tabular-nums">
                  {formatDate(selectedTxn.settledDate)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => handleCopyTxnId(selectedTxn.transactionId)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0e241e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14352c] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Transaction ID</span>
            </button>
          </div>
        )}
      </DetailDrawer>
    </>
  );
}
