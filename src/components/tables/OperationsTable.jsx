import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getOperationsKyc,
  getOperationsSummary,
  updateKycStatus,
} from '../../api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useServerTable } from '../../hooks/useServerTable.js';
import { buildCsvContent, downloadCsvFile } from '../../utils/csvExport.js';
import { formatCount, formatDate } from '../../utils/formatters.js';
import DataTable from '../DataTable.jsx';
import DetailDrawer from '../DetailDrawer.jsx';
import SummaryStrip from '../SummaryStrip.jsx';

const KYC_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'Verified', label: 'Verified' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Flagged', label: 'Flagged' },
];

const KYC_STATUS_CLASS = {
  Verified: 'text-emerald-800 font-medium',
  Pending: 'text-amber-700 font-medium',
  Flagged: 'text-red-700 font-medium',
};

export default function OperationsTable() {
  const { notify } = useToast();
  const [kycStatusFilter, setKycStatusFilter] = useState('all');
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [selectedKyc, setSelectedKyc] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadSummary = useCallback(() => {
    const controller = new AbortController();
    setSummaryLoading(true);
    getOperationsSummary({ signal: controller.signal })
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
    () => ({ kycStatus: kycStatusFilter }),
    [kycStatusFilter]
  );

  const table = useServerTable({
    fetcher: getOperationsKyc,
    extraParams,
    limit: 10,
    debounceMs: 400,
  });

  const metrics = useMemo(
    () => [
      {
        label: 'KYC Profiles',
        value: summary ? formatCount(summary.totalProfiles) : '—',
        hint: 'Total customer records',
      },
      {
        label: 'Verified',
        value: summary ? formatCount(summary.verifiedCount) : '—',
        hint: 'Cleared compliance',
      },
      {
        label: 'Pending Review',
        value: summary ? formatCount(summary.pendingCount) : '—',
        hint: 'In verification queue',
      },
      {
        label: 'Flagged',
        value: summary ? formatCount(summary.flaggedCount) : '—',
        hint: 'Re-KYC required',
      },
    ],
    [summary]
  );

  const handleOpenInspect = useCallback((record) => {
    setSelectedKyc(record);
    setReviewNote(record.reviewNote || '');
  }, []);

  const handleKycDecision = async (nextStatus) => {
    if (!selectedKyc || updating) return;
    setUpdating(true);
    try {
      const updated = await updateKycStatus(selectedKyc.id, {
        kycStatus: nextStatus,
        reviewNote,
      });
      setSelectedKyc(updated);
      table.retry();
      loadSummary();
      notify(`${updated.userName} KYC marked ${updated.kycStatus}`);
    } catch {
      notify('Unable to update KYC status', 'info');
    } finally {
      setUpdating(false);
    }
  };

  const handleExportCsv = () => {
    const csv = buildCsvContent(table.rows, [
      { header: 'User Name', getValue: (r) => r.userName },
      { header: 'Email', getValue: (r) => r.email },
      { header: 'DOB', getValue: (r) => r.dob },
      { header: 'Aadhaar Number', getValue: (r) => r.aadhaarNumber },
      { header: 'PAN Number', getValue: (r) => r.panNumber },
      { header: 'KYC Status', getValue: (r) => r.kycStatus },
    ]);
    downloadCsvFile(`findesk-operations-kyc-page-${table.page}.csv`, csv);
    notify(`Exported ${table.rows.length} masked KYC records to CSV`);
  };

  const columns = useMemo(
    () => [
      {
        key: 'userName',
        header: 'User Name',
        sortable: true,
        cellClassName: 'font-medium text-stone-950',
        render: (row) => row.userName,
      },
      {
        key: 'email',
        header: 'Email',
        sortable: true,
        cellClassName: 'text-stone-600',
        render: (row) => row.email,
      },
      {
        key: 'dob',
        header: 'DOB',
        sortable: true,
        cellClassName: 'text-stone-700 tabular-nums',
        render: (row) => formatDate(row.dob),
      },
      {
        key: 'aadhaarNumber',
        header: 'Aadhaar Number',
        cellClassName:
          'font-mono text-xs sm:text-[13px] text-stone-800 tabular-nums',
        render: (row) => row.aadhaarNumber,
      },
      {
        key: 'panNumber',
        header: 'PAN Number',
        cellClassName:
          'font-mono text-xs sm:text-[13px] text-stone-800 tabular-nums',
        render: (row) => row.panNumber,
      },
      {
        key: 'kycStatus',
        header: 'KYC Status',
        sortable: true,
        render: (row) => (
          <span className={KYC_STATUS_CLASS[row.kycStatus]}>
            {row.kycStatus}
          </span>
        ),
      },
    ],
    []
  );

  const filterToggle = (
    <div
      role="group"
      aria-label="Filter KYC records by status"
      className="inline-flex items-center rounded-lg bg-[#f2f2ee] p-0.5 border border-stone-200"
    >
      {KYC_FILTERS.map((opt) => {
        const active = kycStatusFilter === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => setKycStatusFilter(opt.value)}
            className={`rounded-md px-2.5 py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
              active
                ? 'bg-white text-stone-950 shadow-xs'
                : 'text-stone-600 hover:text-stone-950'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <SummaryStrip
        metrics={metrics}
        loading={summaryLoading}
        testId="operations-summary-strip"
      />

      <DataTable
        tableTestId="operations-table"
        columns={columns}
        rows={table.rows}
        rowKey={(row) => row.id}
        page={table.page}
        limit={table.limit}
        total={table.total}
        totalPages={table.totalPages}
        loading={table.loading}
        error={table.error}
        searchInput={table.searchInput}
        searchPlaceholder="Search name, email, Aadhaar, PAN..."
        searchAriaLabel="Search KYC records"
        sortBy={table.sortBy}
        sortOrder={table.sortOrder}
        onSort={table.toggleSort}
        onExportCsv={handleExportCsv}
        onRowInspect={handleOpenInspect}
        inspectRowLabel={(row) => `Inspect KYC record for ${row.userName}`}
        toolbarSlot={filterToggle}
        onSearchChange={table.setSearchInput}
        onPageChange={table.setPage}
        onRetry={table.retry}
      />

      <DetailDrawer
        open={Boolean(selectedKyc)}
        title={selectedKyc?.userName || 'KYC Dossier'}
        subtitle={selectedKyc?.id}
        onClose={() => setSelectedKyc(null)}
      >
        {selectedKyc && (
          <>
            <dl className="space-y-4 text-sm border-b border-stone-200 pb-5">
              <div>
                <dt className="text-xs text-stone-500">Email</dt>
                <dd className="mt-1 text-stone-900 break-all">
                  {selectedKyc.email}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs text-stone-500">Date of Birth</dt>
                  <dd className="mt-1 text-stone-900 tabular-nums">
                    {formatDate(selectedKyc.dob)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Verification Status</dt>
                  <dd
                    data-testid="drawer-kyc-status"
                    className={`mt-1 ${KYC_STATUS_CLASS[selectedKyc.kycStatus]}`}
                  >
                    {selectedKyc.kycStatus}
                  </dd>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <dt className="text-xs text-stone-500">Masked Aadhaar</dt>
                  <dd className="mt-1 font-mono text-xs text-stone-900 tabular-nums">
                    {selectedKyc.aadhaarNumber}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Masked PAN</dt>
                  <dd className="mt-1 font-mono text-xs text-stone-900 tabular-nums">
                    {selectedKyc.panNumber}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-stone-950">
                KYC Verification Decision
              </h3>
              <div>
                <label
                  htmlFor="kyc-review-note"
                  className="block text-xs font-medium text-stone-600 mb-1.5"
                >
                  Compliance Note (optional)
                </label>
                <textarea
                  id="kyc-review-note"
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Record verification remarks or mismatch reason..."
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                {['Verified', 'Pending', 'Flagged'].map((targetStatus) => {
                  const isCurrent = selectedKyc.kycStatus === targetStatus;
                  return (
                    <button
                      key={targetStatus}
                      type="button"
                      disabled={updating || isCurrent}
                      onClick={() => handleKycDecision(targetStatus)}
                      className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                        targetStatus === 'Verified'
                          ? 'bg-[#0e241e] text-white hover:bg-[#14352c] disabled:opacity-45'
                          : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 disabled:opacity-45'
                      }`}
                    >
                      {isCurrent ? targetStatus : `Mark ${targetStatus}`}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </DetailDrawer>
    </>
  );
}
