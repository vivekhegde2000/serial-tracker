import { lazy, Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Item, ItemRowInput } from "../types/item";
import { sanitizeScannedText } from "../utils/text";
import { AlertIcon, CameraIcon, PlusIcon, TrashIcon } from "./icons";

const BarcodeScanner = lazy(() =>
  import("./BarcodeScanner").then((m) => ({ default: m.BarcodeScanner })),
);

interface RowState {
  key: string;
  id?: string;
  itemName: string;
  serialNumber: string;
  duplicate: Item | null;
  inFormDuplicate: boolean;
}

function emptyRow(): RowState {
  return {
    key: crypto.randomUUID(),
    itemName: "",
    serialNumber: "",
    duplicate: null,
    inFormDuplicate: false,
  };
}

interface ItemRowsFormProps {
  mode: "add" | "edit";
  initialLocation?: string;
  initialItems?: Item[];
  onSubmit: (
    location: string,
    rows: ItemRowInput[],
    removedIds: string[],
  ) => Promise<void>;
  onCancel: () => void;
  checkDuplicate: (
    serialNumber: string,
    excludeId?: string,
  ) => Promise<Item | undefined>;
}

export function ItemRowsForm({
  mode,
  initialLocation,
  initialItems,
  onSubmit,
  onCancel,
  checkDuplicate,
}: ItemRowsFormProps) {
  const [location, setLocation] = useState(initialLocation ?? "");
  const [rows, setRows] = useState<RowState[]>(() => {
    if (initialItems && initialItems.length > 0) {
      return initialItems.map((item) => ({
        key: item.id,
        id: item.id,
        itemName: item.itemName,
        serialNumber: item.serialNumber,
        duplicate: null,
        inFormDuplicate: false,
      }));
    }
    return [emptyRow()];
  });
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [scanningKey, setScanningKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmAnyway, setConfirmAnyway] = useState(false);
  const [saving, setSaving] = useState(false);

  const serialsKey = rows.map((r) => `${r.key}:${r.serialNumber}`).join("|");

  // Re-checks every row's serial number for duplicates — both against other
  // rows in this same form (a hard error) and against the database (a soft
  // warning, since the existing single-item flow allows "save anyway"). Runs
  // as one debounced pass over all rows rather than one effect per row.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      const sanitized = rows.map((r) => sanitizeScannedText(r.serialNumber));
      const countBySerial = new Map<string, number>();
      for (const serial of sanitized) {
        if (!serial) continue;
        countBySerial.set(serial, (countBySerial.get(serial) ?? 0) + 1);
      }

      const dbMatches = await Promise.all(
        rows.map((r, i) =>
          sanitized[i]
            ? checkDuplicate(sanitized[i], r.id)
            : Promise.resolve(undefined),
        ),
      );

      if (cancelled) return;
      setRows((prev) =>
        prev.map((r, i) => ({
          ...r,
          inFormDuplicate: sanitized[i]
            ? (countBySerial.get(sanitized[i]) ?? 0) > 1
            : false,
          duplicate: dbMatches[i] ?? null,
        })),
      );
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally keyed on serial values only, not the whole rows array
  }, [serialsKey, checkDuplicate]);

  function updateRow(
    key: string,
    field: "itemName" | "serialNumber",
    value: string,
  ) {
    setConfirmAnyway(false);
    setError(null);
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)),
    );
  }

  function addRow() {
    setError(null);
    setRows((prev) => [...prev, emptyRow()]);
  }

  function removeRow(key: string) {
    setRows((prev) => {
      if (prev.length <= 1) return prev;
      const target = prev.find((r) => r.key === key);
      if (target?.id) setRemovedIds((ids) => [...ids, target.id!]);
      return prev.filter((r) => r.key !== key);
    });
  }

  const hasDbDuplicate = rows.some((r) => r.duplicate);
  const hasInFormDuplicate = rows.some((r) => r.inFormDuplicate);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const cleaned = rows.map((r) => ({
      ...r,
      itemName: r.itemName.trim(),
      serial: sanitizeScannedText(r.serialNumber),
    }));

    if (!location.trim()) {
      setError("Location is required.");
      return;
    }

    if (cleaned.some((r) => !r.itemName || !r.serial)) {
      setError("Fill in the item name and serial number for every row.");
      return;
    }

    if (hasInFormDuplicate) {
      setError(
        "Two or more rows below have the same serial number. Fix that before saving.",
      );
      return;
    }

    if (hasDbDuplicate && !confirmAnyway) {
      setConfirmAnyway(true);
      return;
    }

    setSaving(true);
    try {
      await onSubmit(
        location.trim(),
        cleaned.map((r) => ({
          id: r.id,
          itemName: r.itemName,
          serialNumber: r.serial,
        })),
        removedIds,
      );
    } finally {
      setSaving(false);
    }
  }

  const saveAnyway = hasDbDuplicate && confirmAnyway;
  const submitLabel = saveAnyway
    ? "Save anyway"
    : mode === "edit"
      ? "Save changes"
      : rows.length > 1
        ? `Save ${rows.length} items`
        : "Save item";

  return (
    <>
      <form className="item-rows-form" onSubmit={handleSubmit}>
        <label>
          Location
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Warehouse A, Rack 3"
            required
            autoFocus
          />
        </label>

        <div className="rows-list">
          {rows.map((row, index) => (
            <div className="row-card" key={row.key}>
              <div className="row-card-head">
                <span className="row-index">Item {index + 1}</span>
                {rows.length > 1 && (
                  <button
                    type="button"
                    className="icon-button danger"
                    onClick={() => removeRow(row.key)}
                    aria-label={`Remove item ${index + 1}`}
                  >
                    <TrashIcon width={16} height={16} />
                  </button>
                )}
              </div>

              <label>
                Item name
                <input
                  type="text"
                  value={row.itemName}
                  onChange={(e) =>
                    updateRow(row.key, "itemName", e.target.value)
                  }
                  placeholder="e.g. Router"
                  required
                />
              </label>

              <label>
                Serial number
                <div className="serial-input-row">
                  <input
                    type="text"
                    value={row.serialNumber}
                    onChange={(e) =>
                      updateRow(row.key, "serialNumber", e.target.value)
                    }
                    placeholder="Type or scan"
                    required
                  />
                  <button
                    type="button"
                    className="secondary scan-button"
                    onClick={() => setScanningKey(row.key)}
                  >
                    <CameraIcon /> Scan
                  </button>
                </div>
              </label>

              {row.inFormDuplicate && (
                <p className="duplicate-warning" role="alert">
                  <AlertIcon />
                  <span>This serial number is used by another row below.</span>
                </p>
              )}
              {!row.inFormDuplicate && row.duplicate && (
                <p className="duplicate-warning" role="alert">
                  <AlertIcon />
                  <span>
                    This serial number already exists — Item:{" "}
                    <strong>{row.duplicate.itemName}</strong>
                    {row.duplicate.location && (
                      <>
                        , Location: <strong>{row.duplicate.location}</strong>
                      </>
                    )}
                    . Submitting again will save anyway.
                  </span>
                </p>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          className="secondary add-row-button"
          onClick={addRow}
        >
          <PlusIcon width={16} height={16} /> Add another item
        </button>

        {error && (
          <p className="duplicate-warning" role="alert">
            <AlertIcon />
            <span>{error}</span>
          </p>
        )}

        <div className="form-actions">
          <button type="submit" disabled={saving}>
            {submitLabel}
          </button>
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>

      {scanningKey && (
        <Suspense fallback={null}>
          <BarcodeScanner
            onDetected={(text) => {
              updateRow(scanningKey, "serialNumber", text);
              setScanningKey(null);
            }}
            onClose={() => setScanningKey(null)}
          />
        </Suspense>
      )}
    </>
  );
}
