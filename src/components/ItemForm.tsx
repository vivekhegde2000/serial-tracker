import { lazy, Suspense, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { Item, ItemInput } from '../types/item';
import { sanitizeScannedText } from '../utils/text';
import { AlertIcon, CameraIcon } from './icons';

const BarcodeScanner = lazy(() =>
  import('./BarcodeScanner').then((m) => ({ default: m.BarcodeScanner })),
);

interface ItemFormProps {
  initialItem?: Item;
  onSubmit: (input: ItemInput) => Promise<void>;
  onCancel: () => void;
  checkDuplicate: (serialNumber: string, excludeId?: string) => Promise<Item | undefined>;
}

export function ItemForm({ initialItem, onSubmit, onCancel, checkDuplicate }: ItemFormProps) {
  const [itemName, setItemName] = useState(initialItem?.itemName ?? '');
  const [serialNumber, setSerialNumber] = useState(initialItem?.serialNumber ?? '');
  const [location, setLocation] = useState(initialItem?.location ?? '');
  const [showScanner, setShowScanner] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<Item | null>(null);
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(initialItem);

  // Proactively flag a duplicate as soon as the serial number field settles
  // (whether typed or auto-filled by a scan) rather than waiting for submit.
  useEffect(() => {
    setDuplicateWarning(null);
    const serial = sanitizeScannedText(serialNumber);
    if (!serial) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      const match = await checkDuplicate(serial, initialItem?.id);
      if (!cancelled) setDuplicateWarning(match ?? null);
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [serialNumber, initialItem?.id, checkDuplicate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanSerial = sanitizeScannedText(serialNumber);
    if (!itemName.trim() || !cleanSerial) return;

    if (!duplicateWarning) {
      const match = await checkDuplicate(cleanSerial, initialItem?.id);
      if (match) {
        setDuplicateWarning(match);
        return;
      }
    }

    setSaving(true);
    try {
      await onSubmit({ itemName: itemName.trim(), serialNumber: cleanSerial, location: location.trim() });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <form className="item-form" onSubmit={handleSubmit}>
        <label>
          Item name
          <input
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="e.g. Router"
            required
            autoFocus
          />
        </label>

        <label>
          Serial number
          <div className="serial-input-row">
            <input
              type="text"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="Type or scan"
              required
            />
            <button type="button" className="secondary scan-button" onClick={() => setShowScanner(true)}>
              <CameraIcon /> Scan
            </button>
          </div>
        </label>

        <label>
          Location <span className="optional-tag">(optional)</span>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Warehouse A, Rack 3"
          />
        </label>

        {duplicateWarning && (
          <p className="duplicate-warning" role="alert">
            <AlertIcon />
            <span>
              This serial number already exists — Item: <strong>{duplicateWarning.itemName}</strong>
              {duplicateWarning.location && (
                <>
                  , Location: <strong>{duplicateWarning.location}</strong>
                </>
              )}
              . Submitting again will save anyway.
            </span>
          </p>
        )}

        <div className="form-actions">
          <button type="submit" disabled={saving}>
            {duplicateWarning ? 'Save anyway' : isEditing ? 'Save changes' : 'Add item'}
          </button>
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>

      {showScanner && (
        <Suspense fallback={null}>
          <BarcodeScanner
            onDetected={(text) => {
              setSerialNumber(text);
              setShowScanner(false);
            }}
            onClose={() => setShowScanner(false)}
          />
        </Suspense>
      )}
    </>
  );
}
