import { useCallback, useEffect, useRef, useState } from 'react';
import { useDebounce } from './useDebounce.js';

export function useServerTable({
  fetcher,
  extraParams,
  limit = 10,
  debounceMs = 400,
}) {
  const [rows, setRows] = useState([]);
  const [page, setPageState] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [sortOrder, setSortOrder] = useState('asc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const debouncedSearch = useDebounce(searchInput, debounceMs);
  const extraKey = JSON.stringify(extraParams || {});
  const prevFilterSignature = useRef(
    `${debouncedSearch}|${extraKey}|${sortBy}|${sortOrder}`
  );

  const setPage = useCallback((nextPage) => {
    setPageState(Math.max(1, nextPage));
  }, []);

  const toggleSort = useCallback((columnKey) => {
    setSortBy((currentKey) => {
      if (currentKey !== columnKey) {
        setSortOrder('asc');
        return columnKey;
      }
      setSortOrder((currentOrder) => (currentOrder === 'asc' ? 'desc' : 'asc'));
      return currentKey;
    });
  }, []);

  const retry = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    const signature = `${debouncedSearch}|${extraKey}|${sortBy}|${sortOrder}`;
    if (prevFilterSignature.current !== signature) {
      prevFilterSignature.current = signature;
      if (page !== 1) {
        setPageState(1);
        return undefined;
      }
    }

    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setError(null);

    const parsedExtra = JSON.parse(extraKey);

    fetcher({
      ...parsedExtra,
      page,
      limit,
      search: debouncedSearch,
      sortBy,
      sortOrder,
      signal: controller.signal,
    })
      .then((res) => {
        if (!active) return;
        setRows(res.data);
        setTotal(res.total);
        setTotalPages(res.totalPages);
        if (res.page !== page) {
          setPageState(res.page);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err && err.name === 'AbortError') {
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Failed to load records. Please try again.';
        setError(message);
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [fetcher, page, limit, debouncedSearch, extraKey, sortBy, sortOrder, reloadNonce]);

  return {
    rows,
    page,
    limit,
    total,
    totalPages,
    searchInput,
    sortBy,
    sortOrder,
    setSearchInput,
    setPage,
    toggleSort,
    loading,
    error,
    retry,
  };
}
