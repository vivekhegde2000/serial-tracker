import type { Item } from "../types/item";
import { googleApiError, googleAuthHeaders, googleFetchWithRetry } from "./googleFetch";

// Uses the Sheets API (not Drive's CSV-to-Sheet conversion) because the
// conversion guesses every cell's type: serial numbers like "00123" lost
// their leading zeros, "12E5" became 1200000, long numeric serials turned
// into 1.23E+18, and the tab was named after the file, so the title showed
// up twice. Here every cell's type is set explicitly. The Sheets API
// accepts the same `drive.file` scope the app already has for files it
// creates, so no new permission is needed. The Google Cloud project only
// has to have the Google Sheets API enabled.

export const SHEET_TAB_TITLE = "Items";
// Set explicitly so the follow-up auto-resize request knows it without
// reading it back (Google's JSON responses may omit a zero value).
const SHEET_ID = 0;
const HEADERS = ["Item name", "Serial number", "Location", "Created at (local time)"];
// Matches formatDateTime's "Dec 05, 2026, 10:59 AM" (the "mm" after "h:"
// is minutes in Sheets' pattern syntax).
const DATE_TIME_PATTERN = "mmm dd, yyyy, h:mm AM/PM";
const HEADER_BACKGROUND = { red: 0.93, green: 0.94, blue: 0.96 };
const DEFAULT_ROW_COUNT = 1000;

// Sheets stores date-times as days since 1899-12-30 (25569 is 1970-01-01).
// Uses the device's local wall-clock time, so the sheet shows the same time
// the app does, regardless of the spreadsheet's own time-zone setting.
export function toSheetsDateSerial(iso: string): number | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const localAsUtcMs = Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  );
  return localAsUtcMs / 86_400_000 + 25569;
}

// stringValue is stored verbatim: never parsed as a number, date or formula.
function textCell(value: string) {
  return { userEnteredValue: { stringValue: value } };
}

function dateCell(iso: string) {
  const serial = toSheetsDateSerial(iso);
  if (serial === null) return textCell(iso);
  return {
    userEnteredValue: { numberValue: serial },
    userEnteredFormat: { numberFormat: { type: "DATE_TIME", pattern: DATE_TIME_PATTERN } },
  };
}

function headerCell(value: string) {
  return {
    userEnteredValue: { stringValue: value },
    userEnteredFormat: { textFormat: { bold: true }, backgroundColor: HEADER_BACKGROUND },
  };
}

// A starting width per column from its longest value, so columns are
// readable even if the follow-up auto-resize request fails.
function estimateColumnWidths(items: Item[]): number[] {
  const longest = HEADERS.map((header) => header.length);
  for (const item of items) {
    longest[0] = Math.max(longest[0], item.itemName.length);
    longest[1] = Math.max(longest[1], item.serialNumber.length);
    longest[2] = Math.max(longest[2], item.location.length);
  }
  longest[3] = Math.max(longest[3], "Dec 05, 2026, 10:59 AM".length);
  return longest.map((chars) => Math.min(400, Math.max(100, chars * 8 + 24)));
}

// The spreadsheets.create request body. Pure, so it can be unit-tested.
export function buildSpreadsheetRequest(title: string, items: Item[]) {
  const rows = items.map((item) => ({
    values: [
      textCell(item.itemName),
      textCell(item.serialNumber),
      textCell(item.location),
      dateCell(item.createdAt),
    ],
  }));

  return {
    properties: { title },
    sheets: [
      {
        properties: {
          sheetId: SHEET_ID,
          title: SHEET_TAB_TITLE,
          gridProperties: {
            frozenRowCount: 1,
            rowCount: Math.max(DEFAULT_ROW_COUNT, items.length + 1),
          },
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: [{ values: HEADERS.map(headerCell) }, ...rows],
            columnMetadata: estimateColumnWidths(items).map((pixelSize) => ({ pixelSize })),
          },
        ],
      },
    ],
  };
}

export interface SheetExportResult {
  id: string;
  url: string;
}

// Best effort: sizes the columns to their contents. The sheet is already
// complete and usable if this fails, so a failure is ignored.
async function autoResizeColumns(accessToken: string, spreadsheetId: string, sheetId: number): Promise<void> {
  try {
    await googleFetchWithRetry(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: "POST",
        headers: { ...googleAuthHeaders(accessToken), "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: [
            {
              autoResizeDimensions: {
                dimensions: { sheetId, dimension: "COLUMNS", startIndex: 0, endIndex: HEADERS.length },
              },
            },
          ],
        }),
      },
    );
  } catch {
    // Column widths from estimateColumnWidths remain.
  }
}

export async function createItemsSpreadsheet(
  accessToken: string,
  title: string,
  items: Item[],
): Promise<SheetExportResult> {
  const response = await googleFetchWithRetry(
    "https://sheets.googleapis.com/v4/spreadsheets?fields=spreadsheetId,spreadsheetUrl",
    {
      method: "POST",
      headers: { ...googleAuthHeaders(accessToken), "Content-Type": "application/json" },
      body: JSON.stringify(buildSpreadsheetRequest(title, items)),
    },
  );
  if (!response.ok) {
    throw await googleApiError(response, "Could not create the Google Sheet");
  }
  const data = await response.json();
  if (typeof data.spreadsheetId !== "string" || typeof data.spreadsheetUrl !== "string") {
    throw new Error("Google Sheets did not return the new spreadsheet's link.");
  }

  await autoResizeColumns(accessToken, data.spreadsheetId, SHEET_ID);

  return { id: data.spreadsheetId, url: data.spreadsheetUrl };
}
