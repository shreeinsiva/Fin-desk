
import { useEffect, useState } from 'react';
import { getAdminAuditLogs } from '../api.js';

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString();
}

function formatAction(action) {
  return String(action || 'Unknown action')
    .replaceAll('.', ' ')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function readRecords(result) {
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.items)) return result.items;
  if (Array.isArray(result?.results)) return result.results;
  return [];
}

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 1,
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadLogs() {
      setLoading(true);
      setError('');

      try {
        const result = await getAdminAuditLogs({
          page,
          limit: 10,
          search,
          signal: controller.signal,
        });

        if (!active) return;

        const rows = readRecords(result);

        setLogs(rows);
        setPagination({
          total: Number(result?.total ?? rows.length),
          totalPages: Number(result?.totalPages ?? 1),
        });
      } catch (err) {
        if (!active || err.name === 'AbortError') return;
        setError(err.message || 'Unable to load audit logs.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadLogs();

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, search]);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-stone-950">
          Audit Logs
        </h2>
        <p className="text-sm text-stone-600">
          Review important actions performed across FinDesk.
        </p>
      </div>

      <input
        type="search"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        placeholder="Search actor, action or record ID..."
        aria-label="Search audit logs"
        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"
      />

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3">Date & Time</th>
              <th className="px-4 py-3">Performed By</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Affected Record</th>
              <th className="px-4 py-3">Changes</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-stone-100">
            {loading && (
              <tr>
                <td colSpan="5" className="px-4 py-8 text-center text-stone-500">
                  Loading audit logs...
                </td>
              </tr>
            )}

            {!loading && logs.length === 0 && (
              <tr>
                <td colSpan="5" className="px-4 py-8 text-center text-stone-500">
                  No audit records found.
                </td>
              </tr>
            )}

            {!loading && logs.map((log) => (
              <tr key={log.id} className="align-top hover:bg-stone-50">
                <td className="whitespace-nowrap px-4 py-3 text-stone-600">
                  {formatDate(log.createdAt)}
                </td>

                <td className="px-4 py-3">
                  <p className="font-medium text-stone-900">
                    {log.actorRole || 'Unknown'}
                  </p>
                  <p className="text-xs text-stone-500">
                    {log.actorId}
                  </p>
                </td>

                <td className="px-4 py-3">
                  <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                    {formatAction(log.action)}
                  </span>
                </td>

                <td className="px-4 py-3">
                  <p className="font-medium text-stone-800 capitalize">
                    {log.entityType}
                  </p>
                  <p className="break-all text-xs text-stone-500">
                    {log.entityId}
                  </p>
                </td>

                <td className="px-4 py-3">
                  <details>
                    <summary className="cursor-pointer text-sm font-medium text-emerald-800">
                      View changes
                    </summary>

                    <div className="mt-2 max-w-xs space-y-2">
                      <div>
                        <p className="text-xs font-semibold text-stone-500">
                          Before
                        </p>
                        <pre className="whitespace-pre-wrap break-all rounded bg-stone-50 p-2 text-xs text-stone-700">
                          {JSON.stringify(log.before, null, 2) ?? 'null'}
                        </pre>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-stone-500">
                          After
                        </p>
                        <pre className="whitespace-pre-wrap break-all rounded bg-stone-50 p-2 text-xs text-stone-700">
                          {JSON.stringify(log.after, null, 2) ?? 'null'}
                        </pre>
                      </div>
                    </div>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-stone-500">
          {pagination.total} audit record(s) · Page {page} of {pagination.totalPages}
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => current - 1)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm disabled:opacity-40"
          >
            Previous
          </button>

          <button
            type="button"
            disabled={page >= pagination.totalPages || loading}
            onClick={() => setPage((current) => current + 1)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
