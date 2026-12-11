import { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import { getMarketingSummary, getMarketingUsers } from '../../api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useServerTable } from '../../hooks/useServerTable.js';
import { buildCsvContent, downloadCsvFile } from '../../utils/csvExport.js';
import { formatCount, formatDate } from '../../utils/formatters.js';
import DataTable from '../DataTable.jsx';
import DetailDrawer from '../DetailDrawer.jsx';
import SummaryStrip from '../SummaryStrip.jsx';

const EMPTY_EXTRA = {};

export default function MarketingTable() {
  const { notify } = useToast();
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setSummaryLoading(true);
    getMarketingSummary({ signal: controller.signal })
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
    fetcher: getMarketingUsers,
    extraParams: EMPTY_EXTRA,
    limit: 10,
    debounceMs: 400,
  });

  const metrics = useMemo(
    () => [
      {
        label: 'Total Users',
        value: summary ? formatCount(summary.totalUsers) : '—',
        hint: 'Registered profiles',
      },
      {
        label: 'Recent Signups',
        value: summary ? formatCount(summary.recentSignups) : '—',
        hint: 'Since Nov 2026',
      },
      {
        label: 'Organic Search',
        value: summary ? formatCount(summary.organicCount) : '—',
        hint: 'Direct discovery',
      },
      {
        label: 'Partner Referrals',
        value: summary ? formatCount(summary.referralCount) : '—',
        hint: 'Affiliate cohort',
      },
    ],
    [summary]
  );

  const handleExportCsv = () => {
    const csv = buildCsvContent(table.rows, [
      { header: 'User Name', getValue: (r) => r.userName },
      { header: 'Email', getValue: (r) => r.email },
      { header: 'DOB', getValue: (r) => r.dob },
      { header: 'Mobile Number', getValue: (r) => r.mobileNumber },
    ]);
    downloadCsvFile(`findesk-marketing-users-page-${table.page}.csv`, csv);
    notify(`Exported ${table.rows.length} user records to CSV`);
  };

  const handleCopyEmail = useCallback(
    async (email) => {
      try {
        await navigator.clipboard.writeText(email);
        notify('Copied email address');
      } catch {
        notify('Copy unavailable in this browser', 'info');
      }
    },
    [notify]
  );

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
        key: 'mobileNumber',
        header: 'Mobile Number',
        cellClassName:
          'font-mono text-xs sm:text-[13px] text-stone-800 tabular-nums',
        render: (row) => row.mobileNumber,
      },
    ],
    []
  );

  return (
    <>
      <SummaryStrip
        metrics={metrics}
        loading={summaryLoading}
        testId="marketing-summary-strip"
      />

      <DataTable
        tableTestId="marketing-table"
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
        searchPlaceholder="Search name, email, DOB, mobile..."
        searchAriaLabel="Search marketing users"
        sortBy={table.sortBy}
        sortOrder={table.sortOrder}
        onSort={table.toggleSort}
        onExportCsv={handleExportCsv}
        onRowInspect={setSelectedUser}
        inspectRowLabel={(row) => `Inspect user ${row.userName}`}
        onSearchChange={table.setSearchInput}
        onPageChange={table.setPage}
        onRetry={table.retry}
      />

      <DetailDrawer
        open={Boolean(selectedUser)}
        title={selectedUser?.userName || 'Customer Profile'}
        subtitle={selectedUser?.id}
        onClose={() => setSelectedUser(null)}
      >
        {selectedUser && (
          <div className="space-y-5">
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-xs text-stone-500">Email Address</dt>
                <dd className="mt-1 font-medium text-stone-950 break-all">
                  {selectedUser.email}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs text-stone-500">Date of Birth</dt>
                  <dd className="mt-1 text-stone-900 tabular-nums">
                    {formatDate(selectedUser.dob)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Mobile Number</dt>
                  <dd className="mt-1 font-mono text-xs text-stone-900 tabular-nums">
                    {selectedUser.mobileNumber}
                  </dd>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 border-t border-stone-200 pt-4">
                <div>
                  <dt className="text-xs text-stone-500">Acquisition Channel</dt>
                  <dd className="mt-1 font-medium text-stone-900">
                    {selectedUser.channel}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Joined Date</dt>
                  <dd className="mt-1 text-stone-900 tabular-nums">
                    {formatDate(selectedUser.joinedDate)}
                  </dd>
                </div>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => handleCopyEmail(selectedUser.email)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0e241e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14352c] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Email Address</span>
            </button>
          </div>
        )}
      </DetailDrawer>
    </>
  );
}
