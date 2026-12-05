const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 500;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Thrown for a 401 from any Google API: the access token has expired early
// or the user removed this app's access in their Google account. Callers
// drop the cached token on this error so the next tap asks Google again
// instead of failing the same way forever.
export class GoogleAccessExpiredError extends Error {
  constructor() {
    super("Your Google access has expired or was removed. Tap again to reconnect.");
    this.name = "GoogleAccessExpiredError";
  }
}

// Shared by every Google API call (sync's Drive file, the Sheets export).
// Retries transient failures (rate limiting, server errors) with capped
// exponential backoff. A 401 becomes GoogleAccessExpiredError; other client
// errors (403/404/...) are returned as-is for callers to handle.
export async function googleFetchWithRetry(url: string, init: RequestInit, attempt = 0): Promise<Response> {
  const response = await fetch(url, init);
  if ((response.status === 429 || response.status >= 500) && attempt < MAX_RETRIES) {
    await delay(RETRY_BASE_DELAY_MS * 2 ** attempt);
    return googleFetchWithRetry(url, init, attempt + 1);
  }
  if (response.status === 401) {
    throw new GoogleAccessExpiredError();
  }
  return response;
}

export function googleAuthHeaders(accessToken: string): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

// Builds an error that includes Google's own explanation when there is one
// (e.g. "Google Sheets API has not been used in project ... or it is
// disabled"), which is far more actionable than a bare status code.
export async function googleApiError(response: Response, action: string): Promise<Error> {
  let detail = "";
  try {
    const data = await response.json();
    if (typeof data?.error?.message === "string") detail = data.error.message;
  } catch {
    // Body wasn't JSON; the status code alone will have to do.
  }
  return new Error(detail ? `${action}: ${detail} (${response.status})` : `${action} (${response.status}).`);
}
