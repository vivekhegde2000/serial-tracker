import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import type { IScannerControls } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';
import { Dialog } from './Dialog';
import { sanitizeScannedText } from '../utils/text';

interface BarcodeScannerProps {
  onDetected: (text: string) => void;
  onClose: () => void;
}

// Mobile browsers often default to a low-res, fixed-focus camera stream,
// which reads as "blurry" for barcode scanning at close range. Requesting
// a high resolution plus continuous autofocus (where supported) fixes it;
// unsupported constraints are silently ignored per spec, so this degrades
// safely on devices/browsers that don't honor them.
const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: 'environment',
  width: { ideal: 1920 },
  height: { ideal: 1080 },
  advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
};

export function BarcodeScanner({ onDetected, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hints = new Map();
    hints.set(DecodeHintType.TRY_HARDER, true);
    const reader = new BrowserMultiFormatReader(hints);
    let cancelled = false;

    reader
      .decodeFromConstraints(
        { video: VIDEO_CONSTRAINTS },
        videoRef.current!,
        (result, _err, controls) => {
          if (cancelled) return;
          controlsRef.current = controls;
          if (result) {
            controls.stop();
            onDetectedRef.current(sanitizeScannedText(result.getText()));
          }
        },
      )
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to access camera');
        }
      });

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
    };
  }, []);

  return (
    <Dialog title="Scan barcode" onClose={onClose} wide>
      <div className="scanner-body">
        <div className="scanner-frame">
          <video ref={videoRef} className="scanner-video" muted playsInline />
          <div className="scanner-guide" />
        </div>
        {error ? (
          <p className="scanner-error">
            {error} — check camera permissions, or type the serial number instead.
          </p>
        ) : (
          <p className="scanner-hint">
            Fill the box with the barcode, steady the phone ~10-15cm away, and let it refocus
          </p>
        )}
        <button type="button" className="secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
}
