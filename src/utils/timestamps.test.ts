import { describe, expect, it } from "vitest";
import { nextUpdatedAt } from "./timestamps";

describe("nextUpdatedAt", () => {
  const now = Date.parse("2026-12-05T10:00:00.000Z");

  it("uses the current time when the previous version is older", () => {
    expect(nextUpdatedAt("2026-12-05T09:00:00.000Z", now)).toBe("2026-12-05T10:00:00.000Z");
  });

  it("stays just after a previous version written by a device whose clock runs ahead", () => {
    expect(nextUpdatedAt("2026-12-05T11:00:00.000Z", now)).toBe("2026-12-05T11:00:00.001Z");
  });

  it("always moves forward when the previous version has exactly the current time", () => {
    expect(nextUpdatedAt("2026-12-05T10:00:00.000Z", now)).toBe("2026-12-05T10:00:00.001Z");
  });

  it("falls back to the current time when there is no usable previous value", () => {
    expect(nextUpdatedAt(null, now)).toBe("2026-12-05T10:00:00.000Z");
    expect(nextUpdatedAt("not a date", now)).toBe("2026-12-05T10:00:00.000Z");
  });
});
