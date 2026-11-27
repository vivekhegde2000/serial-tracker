import { useState } from "react";
import Papa from "papaparse";
import { GOOGLE_CLIENT_ID, isGoogleAuthConfigured } from "../auth/useGoogleAuth";
import { getDriveAccessToken } from "../sync/driveToken";
import { createGoogleSheetFromCsv } from "../sync/sheetExport";
import { formatDateTime } from "../utils/date";
import type { Item } from "../types/item";
import { GoogleIcon } from "./icons";

interface ExportToSheetButtonProps {
  items: Item[];
}

type ExportStatus = "idle" | "exporting" | "error";

// Row shape deliberately mirrors ExportButton's CSV columns for a
// consistent look between the two export formats, but is defined
// independently here -- this feature is additive alongside the existing
// local CSV export, not a change to it.
function toCsv(items: Item[]): string {
  const rows = items.map((item) => ({
    "Item name": item.itemName,
    "Serial number": item.serialNumber,
    Location: item.location,
    "Created at (local time)": formatDateTime(item.createdAt),
  }));
  return Papa.unparse(rows);
}

// Doesn't require having used "Sign in with Google" first -- it requests
// Drive access itself on first use (and transparently reuses the cached
// token if sync already granted it this session).
export function ExportToSheetButton({ items }: ExportToSheetButtonProps) {
  const [status, setStatus] = useState<ExportStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);

  if (!isGoogleAuthConfigured) return null;

  async function handleExport() {
    if (!GOOGLE_CLIENT_ID || items.length === 0) return;
    setStatus("exporting");
    setError(null);
    setLink(null);
    try {
      const accessToken = await getDriveAccessToken(GOOGLE_CLIENT_ID);
      const title = `Item Serial Tracker - ${formatDateTime(new Date().toISOString())}`;
      const result = await createGoogleSheetFromCsv(accessToken, title, toCsv(items));
      setLink(result.webViewLink);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Export failed. Please try again.");
    }
  }

  return (
    <div className="sheet-export">
      <button
        type="button"
        className="secondary"
        onClick={handleExport}
        disabled={status === "exporting" || items.length === 0}
      >
        <GoogleIcon />
        {status === "exporting" ? "Exporting…" : "Export to Google Sheet"}
      </button>
      {link && (
        <a className="sheet-export-link" href={link} target="_blank" rel="noreferrer">
          Open spreadsheet
        </a>
      )}
      {error && (
        <p className="account-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
