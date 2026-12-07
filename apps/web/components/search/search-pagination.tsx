import { ChevronLeft, ChevronRight } from "lucide-react";
import type { SearchPage } from "@/lib/search-api";

export function SearchPagination<T>({
  result,
  onPage,
}: {
  result: SearchPage<T>;
  onPage: (page: number) => void;
}) {
  if (result.totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-3 border-t border-gray-800 px-4 py-4">
      <button
        type="button"
        onClick={() => onPage(result.page - 1)}
        disabled={result.page <= 1}
        className="flex items-center gap-1 rounded-lg border border-gray-800 px-3 py-2 text-sm font-bold text-white hover:bg-gray-800 disabled:text-gray-500"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Previous
      </button>

      <span className="text-sm text-gray-400">
        Page {result.page} of {result.totalPages}
      </span>

      <button
        type="button"
        onClick={() => onPage(result.page + 1)}
        disabled={!result.hasMore}
        className="flex items-center gap-1 rounded-lg border border-gray-800 px-3 py-2 text-sm font-bold text-white hover:bg-gray-800 disabled:text-gray-500"
      >
        Next
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}