// Base URL for backend API requests.
// Empty in local development so Vite's dev proxy (/api -> http://localhost:5000) works.
// In production builds, set VITE_API_URL (e.g. https://your-api.example.com).
export const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

/**
 * Error thrown by apiFetch when the server responds with a non-2xx HTTP status.
 */
export class ApiError extends Error {
  constructor(status, message, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

/**
 * Fetch wrapper that prefixes API_BASE, parses JSON responses, and throws an
 * ApiError containing the HTTP status and server error message on failure.
 */
export async function apiFetch(path, options = {}) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const response = await fetch(`${API_BASE}${normalizedPath}`, options);

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message =
      (data && (data.error || data.message)) ||
      `Server error: ${response.status}`;
    throw new ApiError(response.status, message, data);
  }

  return data;
}
