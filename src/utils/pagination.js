/**
 * Generates compact page number tokens with ellipses for large server-side datasets.
 * Always shows first page, last page, current page, and one sibling on each side.
 */
export function buildPaginationTokens(currentPage, totalPages) {
  if (totalPages <= 0) return [];
  const safeCurrent = Math.min(Math.max(1, currentPage), totalPages);

  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const tokens = [1];
  const leftSibling = Math.max(2, safeCurrent - 1);
  const rightSibling = Math.min(totalPages - 1, safeCurrent + 1);

  if (leftSibling > 2) {
    tokens.push('ellipsis-left');
  } else {
    for (let p = 2; p < leftSibling; p += 1) {
      tokens.push(p);
    }
  }

  for (let p = leftSibling; p <= rightSibling; p += 1) {
    tokens.push(p);
  }

  if (rightSibling < totalPages - 1) {
    tokens.push('ellipsis-right');
  } else {
    for (let p = rightSibling + 1; p < totalPages; p += 1) {
      tokens.push(p);
    }
  }

  tokens.push(totalPages);
  return tokens;
}

/**
 * Computes "Showing X-Y of Z" bounds safely, including empty datasets.
 */
export function computeShowingRange(page, limit, total) {
  if (total <= 0) {
    return { start: 0, end: 0, total: 0 };
  }
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, limit);
  const start = Math.min((safePage - 1) * safeLimit + 1, total);
  const end = Math.min(safePage * safeLimit, total);
  return { start, end, total };
}
