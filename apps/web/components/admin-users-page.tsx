"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { AdminUserForm } from "@/components/admin-user-form";
import { SearchPagination } from "@/components/search/search-pagination";
import { deleteAdminUser, getAdminUsers, type AdminUser, type UsersPage } from "@/lib/admin-users-api";
import { ADMIN_SEARCH_QUERY_MAX, adminSearchQuerySchema } from "@/lib/admin-user-form-schema";

type AdminUserPanel =
  | { mode: "create" }
  | { mode: "view" | "edit"; userId: string };

const PRIMARY_BUTTON_CLASS =
  "rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50";
const SECONDARY_BUTTON_CLASS =
  "rounded-full border border-gray-700 px-4 py-2 text-sm font-bold text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50";
const INPUT_CLASS =
  "w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white outline-none placeholder:text-gray-500 focus:border-red-500 disabled:text-gray-400";

export function AdminUsersPage({
  canManage,
  currentUserId,
}: {
  canManage: boolean;
  currentUserId: string;
}) {
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<UsersPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [panel, setPanel] = useState<AdminUserPanel | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    getAdminUsers({
      q: appliedQuery,
      page,
      signal: controller.signal,
    })
      .then((response) => {
        if (!controller.signal.aborted) setResult(response);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not load users.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [appliedQuery, page, attempt]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = adminSearchQuerySchema.safeParse(query);
    if (!result.success) {
      setActionError(result.error.issues[0]?.message ?? "Invalid search.");
      return;
    }

    setLoading(true);
    setError(null);
    setActionError(null);
    setResult(null);
    setPage(1);
    setAppliedQuery(result.data);
    setAttempt((value) => value + 1);
  }

  function retry() {
    setLoading(true);
    setError(null);
    setResult(null);
    setAttempt((value) => value + 1);
  }

  function changePage(nextPage: number) {
    setLoading(true);
    setError(null);
    setActionError(null);
    setResult(null);
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function refreshAfterMutation() {
    setPanel(null);
    setLoading(true);
    setError(null);
    setActionError(null);
    setResult(null);
    setAttempt((value) => value + 1);
  }

  async function handleDelete(user: AdminUser) {
    if (!canManage || deletingId) return;
    if (!window.confirm(`Delete ${user.username}? This cannot be undone.`)) return;

    setDeletingId(user.id);
    setActionError(null);
    try {
      await deleteAdminUser(user.id);
      setPanel(null);
      setLoading(true);
      setError(null);
      setResult(null);
      if (result?.data.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        setAttempt((value) => value + 1);
      }
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Could not delete this user.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="px-4 py-4">
      <form onSubmit={applySearch} className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search users"
            placeholder="Search by username or email"
            autoComplete="off"
            maxLength={ADMIN_SEARCH_QUERY_MAX}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={`${INPUT_CLASS} h-10 rounded-full pl-9`}
          />
        </div>
        <button type="submit" className={PRIMARY_BUTTON_CLASS}>
          Search
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between border-b border-gray-800 pb-3">
        <div>
          <h2 className="text-base font-bold">Users</h2>
          {!loading && !error && result ? (
            <p className="text-sm text-gray-400">
              {result.total} {result.total === 1 ? "user" : "users"}
            </p>
          ) : null}
        </div>
        {canManage ? (
          <button
            type="button"
            onClick={() => setPanel({ mode: "create" })}
            className={PRIMARY_BUTTON_CLASS}
          >
            Create user
          </button>
        ) : null}
      </div>

      {panel ? (
        <AdminUserForm
          key={panel.mode === "create" ? "create" : `${panel.mode}-${panel.userId}`}
          {...panel}
          canManage={canManage}
          currentUserId={currentUserId}
          onClose={() => setPanel(null)}
          onSaved={refreshAfterMutation}
        />
      ) : null}

      {actionError ? (
        <p role="alert" className="py-3 text-sm text-red-500">
          {actionError}
        </p>
      ) : null}

      {loading ? (
        <div
          role="status"
          aria-label="Loading users"
          className="flex flex-col gap-3 py-4"
        >
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-xl bg-gray-900" />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <p role="alert" className="text-sm text-gray-400">
            {error}
          </p>
          <button type="button" onClick={retry} className={PRIMARY_BUTTON_CLASS}>
            Retry
          </button>
        </div>
      ) : result?.data.length === 0 ? (
        <p className="py-10 text-center text-sm text-gray-400">
          {appliedQuery ? `No users found for "${appliedQuery}".` : "No users found."}
        </p>
      ) : result ? (
        <div className="py-4">
          <div className="flex flex-col gap-3">
            {result.data.map((user) => (
              <article
                key={user.id}
                className="rounded-xl border border-gray-800 bg-gray-900 p-4"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-white">{user.username}</h3>
                      {user.id === currentUserId ? (
                        <span className="text-xs text-gray-400">You</span>
                      ) : null}
                      <span
                        className={
                          user.role === "ADMIN"
                            ? "rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white"
                            : "rounded-full bg-gray-800 px-2 py-0.5 text-xs font-bold text-gray-300"
                        }
                      >
                        {user.role}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm text-gray-400">
                      {user.email ?? "No email"}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      Joined{" "}
                      {new Date(user.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPanel({ mode: "view", userId: user.id })}
                      className={SECONDARY_BUTTON_CLASS}
                    >
                      View
                    </button>
                    {canManage ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setPanel({ mode: "edit", userId: user.id })}
                          className={SECONDARY_BUTTON_CLASS}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(user)}
                          disabled={deletingId === user.id || user.id === currentUserId}
                          title={user.id === currentUserId ? "You cannot delete your own account" : undefined}
                          className="rounded-full border border-red-600 px-4 py-2 text-sm font-bold text-red-500 hover:bg-red-950 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {deletingId === user.id ? "Deleting..." : "Delete"}
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
          <SearchPagination result={result} onPage={changePage} />
        </div>
      ) : null}
    </div>
  );
}
