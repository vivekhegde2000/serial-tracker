import { useState } from "react";
import { GOOGLE_CLIENT_ID, isGoogleAuthConfigured } from "../auth/useGoogleAuth";
import { useGoogleAccount } from "../auth/googleAuthContext";
import { forgetCachedDriveAccessToken, getDriveAccessToken } from "../sync/driveToken";
import { GoogleAccessExpiredError } from "../sync/googleFetch";
import { createItemsSpreadsheet } from "../sync/sheetExport";
import { formatDateTimeWithSeconds } from "../utils/date";
import type { Item } from "../types/item";
import { GoogleIcon } from "./icons";

interface ExportToSheetButtonProps {
  filteredItems: Item[];
  allItems: Item[];
}

type ExportStatus = "idle" | "exporting" | "error";

interface ExportedSheet {
  title: string;
  url: string;
}

// Creates a new spreadsheet in the user's Google Drive each time; it's a
// snapshot, and later changes in the app don't update it.
//
// Exports exactly what the list is showing: when a search is active, only
// the matching items, and the button and spreadsheet title both say so.
//
// Works without "Sign in with Google" (it asks for Drive access itself).
// When signed in, the sheet always goes to the signed-in account.
export function ExportToSheetButton({ filteredItems, allItems }: ExportToSheetButtonProps) {
  const { profile } = useGoogleAccount();
  const [status, setStatus] = useState<ExportStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [exported, setExported] = useState<ExportedSheet | null>(null);

  if (!isGoogleAuthConfigured) return null;

  const isFiltered = filteredItems.length !== allItems.length;
  const count = filteredItems.length;

  async function handleExport() {
    if (!GOOGLE_CLIENT_ID || filteredItems.length === 0) return;
    setStatus("exporting");
    setError(null);
    setExported(null);
    try {
      const accessToken = await getDriveAccessToken(GOOGLE_CLIENT_ID, profile?.email);
      const title =
        `Item Serial Tracker - ${formatDateTimeWithSeconds(new Date().toISOString())}` +
        (isFiltered ? " (filtered)" : "");
      const result = await createItemsSpreadsheet(accessToken, title, filteredItems);
      setExported({ title, url: result.url });
      setStatus("idle");
    } catch (err) {
      if (err instanceof GoogleAccessExpiredError) forgetCachedDriveAccessToken();
      setStatus("error");
      setError(err instanceof Error ? err.message : "Export failed. Please try again.");
    }
  }

  const label = isFiltered ? `Export filtered (${count}) to Google Sheet` : `Export to Google Sheet (${count})`;

  return (
    <div className="sheet-export">
      <button type="button" className="secondary" onClick={handleExport} disabled={status === "exporting" || count === 0}>
        <GoogleIcon />
        {status === "exporting" ? "Exporting…" : label}
      </button>
      {exported && (
        <p className="sheet-export-result" role="status">
          Saved to your Google Drive as “{exported.title}”.{" "}
          <a className="sheet-export-link" href={exported.url} target="_blank" rel="noreferrer">
            Open spreadsheet
          </a>
        </p>
      )}
      {error && (
        <p className="account-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
