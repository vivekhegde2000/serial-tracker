import { googleAuthHeaders, googleFetchWithRetry } from "./googleFetch";

const BOUNDARY = "item-serial-tracker-sheet-export-boundary";

export interface SheetExportResult {
  id: string;
  webViewLink: string;
}

// Creates a brand-new Google Sheet from `csvContent` via the Drive API's
// import/convert-on-upload behavior: uploading a file whose target mimeType
// is a Sheets document causes Drive to convert the uploaded CSV into a
// native spreadsheet. Deliberately uses the Drive API rather than the
// Sheets API so this stays covered by the same `drive.file` scope already
// granted for sync, instead of requiring the separate, sensitive
// `spreadsheets` scope for what both scopes would classify as an app-created
// file either way.
export async function createGoogleSheetFromCsv(
  accessToken: string,
  title: string,
  csvContent: string,
): Promise<SheetExportResult> {
  const metadata = { name: title, mimeType: "application/vnd.google-apps.spreadsheet" };
  const body =
    `--${BOUNDARY}\r\n` +
    "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
    `${JSON.stringify(metadata)}\r\n` +
    `--${BOUNDARY}\r\n` +
    "Content-Type: text/csv\r\n\r\n" +
    `${csvContent}\r\n` +
    `--${BOUNDARY}--`;

  const response = await googleFetchWithRetry(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink",
    {
      method: "POST",
      headers: {
        ...googleAuthHeaders(accessToken),
        "Content-Type": `multipart/related; boundary=${BOUNDARY}`,
      },
      body,
    },
  );
  if (!response.ok) {
    throw new Error(`Could not create the Google Sheet (${response.status}).`);
  }
  const data = await response.json();
  return { id: data.id as string, webViewLink: data.webViewLink as string };
}
