"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { ZodError } from "zod";
import { createAdminUser, getAdminUser, updateAdminUser, type AdminUser, type GlobalRole } from "@/lib/admin-users-api";
import { createAdminUserSchema, editAdminUserSchema, parseAdminRole } from "@/lib/admin-user-form-schema";

const ROLES: GlobalRole[] = ["USER", "MODERATOR", "ADMIN"];
const INPUT_CLASS =
  "mt-1 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white outline-none placeholder:text-gray-500 focus:border-red-500 disabled:text-gray-400";
const ERROR_CLASS = "mt-1 text-xs text-red-500";

function collectFieldErrors(error: ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

type AdminUserFormProps = {
  canManage: boolean;
  currentUserId: string;
  onClose: () => void;
  onSaved: () => void;
} & (
  | { mode: "create"; userId?: never }
  | { mode: "view" | "edit"; userId: string }
);

export function AdminUserForm(props: AdminUserFormProps) {
  const { mode, canManage, currentUserId, onClose, onSaved } = props;
  const userId = props.mode === "create" ? null : props.userId;
  const canChangeRole = canManage && !(mode !== "create" && userId === currentUserId);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<GlobalRole>("USER");
  const [loading, setLoading] = useState(mode !== "create");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  useEffect(() => {
    if (mode === "create" || !userId) return;

    const controller = new AbortController();
    getAdminUser(userId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setUser(data);
        setEmail(data.email ?? "");
        setUsername(data.username);
        setRole(data.role);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(err instanceof Error ? err.message : "Could not load this user.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [mode, userId, attempt]);

  function retry() {
    setLoading(true);
    setLoadError(null);
    setAttempt((value) => value + 1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || mode === "view" || submitting) return;

    const createResult =
      mode === "create"
        ? createAdminUserSchema.safeParse({ email, username, password, role })
        : null;
    const editResult =
      mode === "create"
        ? null
        : editAdminUserSchema.safeParse({
            username,
            role,
            ...(email.trim() ? { email } : {}),
            ...(password ? { password } : {}),
          });

    if (createResult && !createResult.success) {
      setFieldErrors(collectFieldErrors(createResult.error));
      return;
    }
    if (editResult && !editResult.success) {
      setFieldErrors(collectFieldErrors(editResult.error));
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    setError(null);
    try {
      if (createResult?.success) {
        await createAdminUser({
          email: createResult.data.email,
          username: createResult.data.username,
          password: createResult.data.password,
          role: createResult.data.role,
        });
      } else if (editResult?.success && userId) {
        await updateAdminUser(userId, {
          ...(editResult.data.email ? { email: editResult.data.email } : {}),
          username: editResult.data.username,
          role: editResult.data.role,
          ...(editResult.data.password ? { password: editResult.data.password } : {}),
        });
      }
      onSaved();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : mode === "create"
            ? "Could not create this user."
            : "Could not save your changes.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const title = mode === "create" ? "Create user" : mode === "edit" ? "Edit user" : "View user";

  return (
    <section className="my-4 rounded-xl border border-gray-800 bg-gray-900 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-white">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close user form"
          className="rounded-full border border-gray-700 px-3 py-1 text-sm font-bold text-white hover:bg-gray-800 disabled:opacity-50"
        >
          Close
        </button>
      </div>

      {loading ? (
        <div
          role="status"
          aria-label="Loading user details"
          className="mt-4 h-48 animate-pulse rounded-lg bg-gray-800"
        />
      ) : loadError ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <p role="alert" className="text-sm text-gray-400">
            {loadError}
          </p>
          <button
            type="button"
            onClick={retry}
            className="rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-4">
          <fieldset disabled={mode === "view" || submitting} className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold text-gray-300">
              Username
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  clearFieldError("username");
                }}
                className={INPUT_CLASS}
              />
              {fieldErrors.username ? (
                <span role="alert" className={ERROR_CLASS}>
                  {fieldErrors.username}
                </span>
              ) : null}
            </label>
            <label className="text-sm font-semibold text-gray-300">
              Email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  clearFieldError("email");
                }}
                className={INPUT_CLASS}
              />
              {fieldErrors.email ? (
                <span role="alert" className={ERROR_CLASS}>
                  {fieldErrors.email}
                </span>
              ) : null}
            </label>
            <label className="text-sm font-semibold text-gray-300">
              Password
              <input
                type="password"
                autoComplete="new-password"
                placeholder={
                  mode === "view"
                    ? "Not shown"
                    : mode === "edit"
                      ? "Leave blank to keep current password"
                      : "Password"
                }
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearFieldError("password");
                }}
                className={INPUT_CLASS}
              />
              {fieldErrors.password ? (
                <span role="alert" className={ERROR_CLASS}>
                  {fieldErrors.password}
                </span>
              ) : null}
            </label>
            {mode !== "view" && canChangeRole ? (
              <label className="text-sm font-semibold text-gray-300">
                Role
                <select
                  value={role}
                  onChange={(event) => setRole(parseAdminRole(event.target.value))}
                  className={INPUT_CLASS}
                >
                  {ROLES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                {fieldErrors.role ? (
                  <span role="alert" className={ERROR_CLASS}>
                    {fieldErrors.role}
                  </span>
                ) : null}
              </label>
            ) : (
              <label className="text-sm font-semibold text-gray-300">
                Role
                <input type="text" value={role} disabled className={INPUT_CLASS} />
              </label>
            )}
            {user ? (
              <>
                <label className="text-sm font-semibold text-gray-300">
                  Email verification
                  <input
                    type="text"
                    value={user.emailVerified ? "Verified" : "Not verified"}
                    disabled
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="text-sm font-semibold text-gray-300">
                  Joined
                  <input
                    type="text"
                    value={new Date(user.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                    disabled
                    className={INPUT_CLASS}
                  />
                </label>
              </>
            ) : null}
          </fieldset>

          {error ? (
            <p role="alert" className="mt-4 text-sm text-red-500">
              {error}
            </p>
          ) : null}

          {mode !== "view" ? (
            <div className="mt-4 flex justify-end border-t border-gray-800 pt-4">
              <button
                type="submit"
                disabled={!canManage || submitting}
                className="rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting
                  ? mode === "create"
                    ? "Creating..."
                    : "Saving..."
                  : mode === "create"
                    ? "Create user"
                    : "Save changes"}
              </button>
            </div>
          ) : null}
        </form>
      )}
    </section>
  );
}
