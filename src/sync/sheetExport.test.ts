import { describe, expect, it } from "vitest";
import { SHEET_TAB_TITLE, buildSpreadsheetRequest, toSheetsDateSerial } from "./sheetExport";
import type { Item } from "../types/item";

function makeItem(overrides: Partial<Item> & Pick<Item, "id">): Item {
  return {
    itemName: "Router",
    serialNumber: "SN-1",
    location: "Warehouse A",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("toSheetsDateSerial", () => {
  it("converts local midnight to a whole Sheets day number", () => {
    // 46361 is Dec 5, 2026 in Sheets' day count (days since Dec 30, 1899).
    expect(toSheetsDateSerial(new Date(2026, 11, 5).toISOString())).toBe(46361);
  });

  it("adds the local time of day as a fraction", () => {
    const serial = toSheetsDateSerial(new Date(2026, 11, 5, 10, 59).toISOString());
    expect(serial).toBeCloseTo(46361 + (10 * 60 + 59) / 1440, 9);
  });

  it("returns null for an invalid date", () => {
    expect(toSheetsDateSerial("not a date")).toBeNull();
  });
});

describe("buildSpreadsheetRequest", () => {
  const items = [
    makeItem({ id: "a", serialNumber: "00012345" }),
    makeItem({ id: "b", serialNumber: "12E5" }),
    makeItem({ id: "c", serialNumber: "=HYPERLINK(\"x\")", itemName: "3-4" }),
  ];
  const request = buildSpreadsheetRequest("Item Serial Tracker - export", items);
  const sheet = request.sheets[0];
  const rows = sheet.data[0].rowData;

  it("names the tab differently from the file", () => {
    expect(request.properties.title).toBe("Item Serial Tracker - export");
    expect(sheet.properties.title).toBe(SHEET_TAB_TITLE);
  });

  it("freezes a bold header row", () => {
    expect(sheet.properties.gridProperties.frozenRowCount).toBe(1);
    expect(rows[0].values.map((cell) => cell.userEnteredValue)).toEqual([
      { stringValue: "Item name" },
      { stringValue: "Serial number" },
      { stringValue: "Location" },
      { stringValue: "Created at (local time)" },
    ]);
    expect(rows[0].values[0]).toMatchObject({ userEnteredFormat: { textFormat: { bold: true } } });
  });

  it("stores names, serials and locations as plain text, never numbers or formulas", () => {
    expect(rows.slice(1).map((row) => row.values[1].userEnteredValue)).toEqual([
      { stringValue: "00012345" },
      { stringValue: "12E5" },
      { stringValue: "=HYPERLINK(\"x\")" },
    ]);
    expect(rows[3].values[0].userEnteredValue).toEqual({ stringValue: "3-4" });
  });

  it("stores the created time as a real date-time value", () => {
    expect(rows[1].values[3]).toMatchObject({
      userEnteredValue: { numberValue: toSheetsDateSerial(items[0].createdAt) },
      userEnteredFormat: { numberFormat: { type: "DATE_TIME" } },
    });
  });

  it("makes room for every row when exporting more than the default grid holds", () => {
    const many = Array.from({ length: 1500 }, (_, i) => makeItem({ id: String(i) }));
    const big = buildSpreadsheetRequest("big", many);
    expect(big.sheets[0].properties.gridProperties.rowCount).toBeGreaterThanOrEqual(1501);
  });
});
