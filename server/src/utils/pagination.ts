// Offset pagination: page 3 with limit 20 skips the first 40 rows and returns the next 20.
// Simple, and it lets the UI jump to any page. The tradeoff: on very large tables,
// OFFSET gets slower the deeper you go, and rows added meanwhile can shift pages.
// Cursor pagination ("give me 20 after id X") avoids both, if we ever need it.

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export function getSkip(page: number, limit: number): number {
  return (page - 1) * limit;
}

export function buildPagination(page: number, limit: number, total: number): Pagination {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}
