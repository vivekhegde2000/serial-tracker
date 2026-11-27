const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 500;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Shared by every Drive-backed call (sync's JSON file, the Sheets export).
// Retries transient failures (rate limiting, server errors) with capped
// exponential backoff. Auth and client errors (401/403/404/...) are
// returned as-is so callers can handle them explicitly rather than retried.
export async function googleFetchWithRetry(url: string, init: RequestInit, attempt = 0): Promise<Response> {
  const response = await fetch(url, init);
  if ((response.status === 429 || response.status >= 500) && attempt < MAX_RETRIES) {
    await delay(RETRY_BASE_DELAY_MS * 2 ** attempt);
    return googleFetchWithRetry(url, init, attempt + 1);
  }
  return response;
}

export function googleAuthHeaders(accessToken: string): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}
