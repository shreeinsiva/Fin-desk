import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import Pagination from './Pagination.jsx';

export default function DataTable({
  columns,
  rows,
  rowKey,
  page,
  limit,
  total,
  totalPages,
  loading,
  error,
  searchInput,
  searchPlaceholder,
  searchAriaLabel,
  sortBy,
  sortOrder = 'asc',
  onSort,
  onExportCsv,
  exporting = false,
  onRowInspect,
  inspectRowLabel,
  emptyTitle = 'No matching records found',
  emptyDescription = 'Try adjusting your search query or filter selection.',
  toolbarSlot,
  onSearchChange,
  onPageChange,
  onRetry,
  tableTestId,
}) {
  const totalColSpan = columns.length + (onRowInspect ? 1 : 0);

  return (
    <div
      data-testid={tableTestId}
      className="bg-white border border-[#e4e4df] rounded-xl overflow-hidden"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 px-4 sm:px-6 py-3 border-b border-stone-200">
        <div className="relative w-full lg:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchAriaLabel}
            className="w-full rounded-lg border border-stone-300 bg-white pl-9 pr-9 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
          />
          {searchInput.length > 0 && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {toolbarSlot}
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              disabled={loading || exporting || rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-stone-700 hover:bg-stone-50 hover:text-stone-950 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
            </button>
          )}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          data-testid="table-error-state"
          className="px-6 py-14 text-center"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-red-50 text-red-600 border border-red-200">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-display text-base font-semibold text-stone-900">
            Unable to load records
          </h3>
          <p className="mt-1 text-sm text-stone-600 max-w-md mx-auto">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0e241e] px-4 py-2 text-sm font-medium text-white hover:bg-[#14352c] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-stone-200 bg-[#f7f7f5]">
                {columns.map((col) => {
                  const isSorted = sortBy === col.key;
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={
                        col.sortable
                          ? isSorted
                            ? sortOrder === 'asc'
                              ? 'ascending'
                              : 'descending'
                            : 'none'
                          : undefined
                      }
                      className={`px-4 sm:px-6 py-2.5 text-xs font-semibold text-stone-600 whitespace-nowrap ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col.sortable && onSort ? (
                        <button
                          type="button"
                          onClick={() => onSort(col.key)}
                          className={`inline-flex items-center gap-1 hover:text-stone-950 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700 rounded ${
                            col.align === 'right' ? 'flex-row-reverse' : ''
                          }`}
                        >
                          <span>{col.header}</span>
                          {isSorted ? (
                            sortOrder === 'asc' ? (
                              <ArrowUp className="h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 text-stone-400" aria-hidden="true" />
                          )}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
                {onRowInspect && (
                  <th
                    scope="col"
                    className="px-4 sm:px-6 py-2.5 text-right text-xs font-semibold text-stone-600 whitespace-nowrap"
                  >
                    <span className="sr-only">Inspect</span>
                  </th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-stone-100 text-sm">
              {loading ? (
                Array.from({ length: limit }, (_, idx) => (
                  <tr
                    key={`skeleton-${idx}`}
                    data-testid="table-skeleton-row"
                    className="h-[41px]"
                  >
                    {columns.map((col) => (
                      <td key={`${col.key}-${idx}`} className="px-4 sm:px-6 py-2">
                        <div
                          className={`h-4 rounded bg-stone-200/75 animate-pulse ${
                            col.align === 'right' ? 'ml-auto w-24' : 'w-32 max-w-full'
                          }`}
                        />
                      </td>
                    ))}
                    {onRowInspect && (
                      <td className="px-4 sm:px-6 py-2">
                        <div className="ml-auto h-4 w-12 rounded bg-stone-200/75 animate-pulse" />
                      </td>
                    )}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={totalColSpan}
                    data-testid="table-empty-state"
                    className="px-6 py-14 text-center"
                  >
                    <p className="font-display text-base font-semibold text-stone-900">
                      {emptyTitle}
                    </p>
                    <p className="mt-1 text-sm text-stone-500">
                      {emptyDescription}
                    </p>
                    {searchInput.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => onSearchChange('')}
                        className="mt-4 inline-flex items-center rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors"
                      >
                        Clear search
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={rowKey(row)}
                    className="h-[41px] hover:bg-emerald-50/35 transition-colors"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 sm:px-6 py-2 whitespace-nowrap ${
                          col.align === 'right' ? 'text-right' : 'text-left'
                        } ${col.cellClassName || ''}`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                    {onRowInspect && (
                      <td className="px-4 sm:px-6 py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onRowInspect(row)}
                          aria-label={
                            inspectRowLabel
                              ? inspectRowLabel(row)
                              : `Inspect record ${rowKey(row)}`
                          }
                          className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 rounded"
                        >
                          Inspect
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {!error && (
        <Pagination
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          loading={loading}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}
