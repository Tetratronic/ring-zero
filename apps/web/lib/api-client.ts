import { API_URL } from "./api";

const AUTH_ACTION_PATH_REGEX = /^\/auth\/(login|register|logout|refresh|session|2fa\/verify)\/?$/;
const SESSION_LOCK = "auth-session";
const LAST_REFRESH_KEY = "auth:last-refresh";
// Access tokens live 15 minutes; rotate well before the server-rendered pages see them expire.
const KEEP_ALIVE_MS = 10 * 60_000;

// Browser requests in the same tab share refresh-token rotation.
let refreshAttempt: Promise<boolean> | null = null;
let sessionCheck: Promise<boolean> | null = null;
let refreshVersion = 0;
let refreshing = false;
let loggingOut = false;
const refreshListeners = new Set<() => void>();

function apiUrl(path: string): string {
  return new URL(
    `${API_URL}${path}`,
    typeof window === "undefined" ? undefined : window.location.origin,
  ).href;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function isApiStatus(error: unknown, ...statuses: number[]): error is ApiError {
  return error instanceof ApiError && statuses.includes(error.status);
}

/** Extract a readable message from an API JSON error response. */
export function extractApiMessage(body: unknown, fallback: string): string {
  if (typeof body === "object" && body !== null && "message" in body) {
    const { message } = body;
    if (Array.isArray(message) && message.length > 0) return String(message[0]);
    if (typeof message === "string" && message.length > 0) return message;
  }
  return fallback;
}

/** Tabs share one cookie jar, so only one of them may rotate the refresh token at a time. */
async function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return task();
  return await navigator.locks.request(SESSION_LOCK, task);
}

function lastRefreshAt(): number {
  try {
    return Number(window.localStorage.getItem(LAST_REFRESH_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function markRefreshed(): void {
  try {
    window.localStorage.setItem(LAST_REFRESH_KEY, String(Date.now()));
  } catch {
    // Ignore storage errors in private/restricted browser contexts.
  }
}

/** Subscribe to session refreshes in this tab or sibling tabs. */
export function onSessionRefreshed(listener: () => void): () => void {
  refreshListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === LAST_REFRESH_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    refreshListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function isLoggingOut(): boolean {
  return loggingOut;
}

function refreshSession(requestVersion: number): Promise<boolean> {
  // A late 401 may belong to a request sent before the last refresh finished.
  if (refreshAttempt && (refreshing || requestVersion !== refreshVersion)) {
    return refreshAttempt;
  }

  refreshing = true;
  refreshAttempt = withSessionLock(async () => {
    const response = await fetch(apiUrl("/auth/refresh"), {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      // One cancelled request must not cancel another request's refresh.
      signal: AbortSignal.timeout(5_000),
    });
    if (response.status === 401 || response.status === 403) return false;
    if (!response.ok) throw new Error("Could not refresh your session. Try again.");
    markRefreshed();
    return true;
  }).finally(() => {
    refreshing = false;
    refreshVersion += 1;
  });
  void refreshAttempt
    .then((refreshed) => {
      if (refreshed) refreshListeners.forEach((listener) => listener());
    })
    .catch(() => undefined);
  return refreshAttempt;
}

/** Make a browser API request and retry once after an expired session. */
export async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const version = refreshVersion;
  const isAuthAction = AUTH_ACTION_PATH_REGEX.test(path.split("?")[0]);
  const request = new Request(apiUrl(path), {
    ...options,
    credentials: "include",
    cache: "no-store",
  });
  // Clone before fetch consumes the body, only when a 401 retry is possible.
  const retry = !isAuthAction && !loggingOut ? request.clone() : null;
  // Enrollment replaces the session cookies, so serialize it with refreshes in other tabs.
  const send = path === "/auth/2fa/enable"
    ? (request: Request) => withSessionLock(() => fetch(request))
    : fetch;
  const response = await send(request);
  if (response.status !== 401 || !retry || loggingOut) return response;

  request.signal.throwIfAborted();
  if (!(await refreshSession(version)) || loggingOut) return response;
  request.signal.throwIfAborted();
  return send(retry);
}

/** Check or silently refresh the current session without triggering 401 errors. */
export function checkSession(): Promise<boolean> {
  if (sessionCheck) return sessionCheck;

  sessionCheck = withSessionLock(async () => {
    try {
      const response = await fetch(apiUrl("/auth/session"), {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) return false;
      const body: unknown = await response.json().catch(() => null);
      return (
        typeof body === "object" &&
        body !== null &&
        "authenticated" in body &&
        body.authenticated === true
      );
    } catch {
      return false;
    }
  }).finally(() => {
    sessionCheck = null;
  });

  return sessionCheck;
}

/** Rotate tokens before the access cookie expires so server-rendered pages never see a lapsed session. */
export function keepSessionAlive(): Promise<boolean> {
  if (Date.now() - lastRefreshAt() < KEEP_ALIVE_MS) return Promise.resolve(true);
  return refreshSession(refreshVersion);
}

/** Clear cookies after any pending rotation so refresh cannot undo logout. */
export async function logoutSession(): Promise<void> {
  loggingOut = true;
  try {
    if (refreshing && refreshAttempt) await refreshAttempt.catch(() => undefined);
    const response = await withSessionLock(() =>
      fetch(apiUrl("/auth/logout"), {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      }),
    );
    if (!response.ok) throw new Error("Could not sign out. Try again.");
  } finally {
    refreshVersion += 1;
    refreshAttempt = Promise.resolve(false);
    loggingOut = false;
  }
}
