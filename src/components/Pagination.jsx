import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  buildPaginationTokens,
  computeShowingRange,
} from '../utils/pagination.js';

export default function Pagination({
  page,
  limit,
  total,
  totalPages,
  loading = false,
  onPageChange,
}) {
  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);
  const tokens = buildPaginationTokens(safePage, safeTotalPages);
  const range = computeShowingRange(safePage, limit, total);

  const canGoPrev = safePage > 1 && !loading;
  const canGoNext = safePage < safeTotalPages && !loading;

  return (
    <div
      data-testid="table-pagination"
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-stone-200 bg-white px-4 sm:px-6 py-3"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-stone-600 tabular-nums">
        <span data-testid="pagination-showing">
          Showing {range.start}-{range.end} of {range.total}
        </span>
        <span className="text-stone-300" aria-hidden="true">
          ·
        </span>
        <span data-testid="pagination-page-of" className="font-medium text-stone-800">
          Page {safePage} of {safeTotalPages}
        </span>
      </div>

      <nav
        aria-label="Table pagination"
        className="flex items-center gap-1.5 flex-wrap"
      >
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={!canGoPrev}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Previous</span>
        </button>

        <div className="flex items-center gap-1">
          {tokens.map((token) => {
            if (typeof token !== 'number') {
              return (
                <span
                  key={token}
                  aria-hidden="true"
                  className="px-2 py-1 text-sm text-stone-400 select-none"
                >
                  ...
                </span>
              );
            }

            const isCurrent = token === safePage;
            return (
              <button
                key={token}
                type="button"
                onClick={() => onPageChange(token)}
                disabled={loading || isCurrent}
                aria-label={`Go to page ${token}`}
                aria-current={isCurrent ? 'page' : undefined}
                className={`min-w-[34px] h-[34px] px-2 rounded-lg text-xs sm:text-sm font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                  isCurrent
                    ? 'bg-[#0e241e] text-white'
                    : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 hover:border-stone-300 disabled:opacity-50'
                }`}
              >
                {token}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={!canGoNext}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <span>Next</span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
