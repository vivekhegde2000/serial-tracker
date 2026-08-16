import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import type { IScannerControls } from '@zxing/browser';
import { Dialog } from './Dialog';
import { sanitizeScannedText } from '../utils/text';

interface BarcodeScannerProps {
  onDetected: (text: string) => void;
  onClose: () => void;
}

export function BarcodeScanner({ onDetected, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const reader = new BrowserMultiFormatReader();
    let cancelled = false;

    reader
      .decodeFromConstraints(
        { video: { facingMode: 'environment' } },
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
    <Dialog title="Scan barcode" onClose={onClose}>
      <div className="scanner-body">
        <video ref={videoRef} className="scanner-video" muted playsInline />
        {error ? (
          <p className="scanner-error">
            {error} — check camera permissions, or type the serial number instead.
          </p>
        ) : (
          <p className="scanner-hint">Point the camera at the barcode</p>
        )}
        <button type="button" className="secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
}
