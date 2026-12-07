const LOCAL_API_URL = "http://localhost:3001";

/**
 * Base URL the *browser* uses to reach the API.
 * - Local dev: http://localhost:3001 (default)
 * - Docker:    /api (same origin, baked in via NEXT_PUBLIC_API_URL)
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? LOCAL_API_URL).replace(/\/+$/, "");

/**
 * Base URL used by *server-side* code (server components, route handlers).
 * Inside Docker the web container reaches the API directly on the internal
 * network (API_INTERNAL_URL=http://api:3001). Relative browser URLs cannot be
 * used by server fetch, so fall back to local development when necessary.
 */
const serverApiUrl = process.env.API_INTERNAL_URL ?? API_URL;
export const SERVER_API_URL = /^https?:\/\//.test(serverApiUrl)
  ? serverApiUrl.replace(/\/+$/, "")
  : LOCAL_API_URL;
