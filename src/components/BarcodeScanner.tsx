import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import type { IScannerControls } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';
import { Dialog } from './Dialog';
import { sanitizeScannedText } from '../utils/text';
import { createNativeBarcodeDetector } from '../utils/nativeBarcodeDetector';
import { FlashIcon, SwitchCameraIcon } from './icons';

interface BarcodeScannerProps {
  onDetected: (text: string) => void;
  onClose: () => void;
}

interface ZoomCapability {
  min: number;
  max: number;
  step: number;
}

// Mobile browsers often default to a low-res, fixed-focus camera stream,
// which reads as "blurry" for barcode scanning at close range. Requesting a
// high resolution plus continuous autofocus (where supported) helps;
// unsupported constraints are silently ignored per spec, so this degrades
// safely on devices/browsers that don't honor them.
const BASE_VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 1920 },
  height: { ideal: 1080 },
  advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
};

// Matches everything and always returns the (single) active video track —
// the zxing controls API wants a filter shaped like this even though in
// practice there's only ever one video track to find.
const anyTrack = (track: MediaStreamTrack) => [track];

export function BarcodeScanner({ onDetected, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectedRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [zoomCapability, setZoomCapability] = useState<ZoomCapability | null>(null);
  const [zoomValue, setZoomValue] = useState<number | null>(null);
  const [usingNativeDetector, setUsingNativeDetector] = useState(false);

  const handleResult = useCallback((text: string) => {
    if (detectedRef.current) return;
    detectedRef.current = true;
    onDetectedRef.current(sanitizeScannedText(text));
  }, []);

  useEffect(() => {
    detectedRef.current = false;
    setError(null);
    setTorchOn(false);
    setTorchSupported(false);
    setZoomCapability(null);
    setZoomValue(null);
    setUsingNativeDetector(false);

    const videoConstraints: MediaTrackConstraints = deviceId
      ? { ...BASE_VIDEO_CONSTRAINTS, deviceId: { exact: deviceId } }
      : { ...BASE_VIDEO_CONSTRAINTS, facingMode: 'environment' };

    const hints = new Map();
    hints.set(DecodeHintType.TRY_HARDER, true);
    const reader = new BrowserMultiFormatReader(hints);
    let cancelled = false;

    reader
      .decodeFromConstraints({ video: videoConstraints }, videoRef.current!, (result) => {
        if (result) handleResult(result.getText());
      })
      .then((controls) => {
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
        setTorchSupported(Boolean(controls.switchTorch));

        const capabilities = controls.streamVideoCapabilitiesGet?.(anyTrack) as
          | (MediaTrackCapabilities & { zoom?: ZoomCapability })
          | undefined;
        if (capabilities?.zoom) {
          setZoomCapability(capabilities.zoom);
          const settings = controls.streamVideoSettingsGet?.(anyTrack);
          setZoomValue(settings?.zoom ?? capabilities.zoom.min);
        }

        BrowserMultiFormatReader.listVideoInputDevices()
          .then((list) => {
            if (!cancelled) setDevices(list);
          })
          .catch(() => {});

        // Run the native detector (Chromium/Android, ML-Kit backed) in
        // parallel with ZXing — it's far more tolerant of soft/blurry
        // frames, so it often succeeds where classic decoding fails.
        // Whichever path detects first wins.
        const nativeDetector = createNativeBarcodeDetector();
        if (nativeDetector) {
          setUsingNativeDetector(true);
          const tick = () => {
            if (cancelled || detectedRef.current) return;
            const video = videoRef.current;
            if (!video || video.readyState < 2) {
              rafRef.current = requestAnimationFrame(tick);
              return;
            }
            nativeDetector
              .detect(video)
              .then((results) => {
                if (results.length > 0) {
                  handleResult(results[0].rawValue);
                  return;
                }
                if (!cancelled && !detectedRef.current) rafRef.current = requestAnimationFrame(tick);
              })
              .catch(() => {
                if (!cancelled && !detectedRef.current) rafRef.current = requestAnimationFrame(tick);
              });
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to access camera');
      });

    return () => {
      cancelled = true;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, [deviceId, handleResult]);

  function refocus() {
    controlsRef.current?.streamVideoConstraintsApply?.({
      advanced: [{ focusMode: 'single-shot' } as MediaTrackConstraintSet],
    });
    setTimeout(() => {
      controlsRef.current?.streamVideoConstraintsApply?.({
        advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
      });
    }, 800);
  }

  async function toggleTorch() {
    const next = !torchOn;
    try {
      await controlsRef.current?.switchTorch?.(next);
      setTorchOn(next);
    } catch {
      // torch not actually available on this device despite feature detection
    }
  }

  function applyZoom(value: number) {
    setZoomValue(value);
    controlsRef.current?.streamVideoConstraintsApply?.({
      advanced: [{ zoom: value } as MediaTrackConstraintSet],
    });
  }

  function switchCamera() {
    if (devices.length < 2) return;
    const currentIndex = devices.findIndex((d) => d.deviceId === deviceId);
    const next = devices[(currentIndex + 1 + devices.length) % devices.length];
    setDeviceId(next.deviceId);
  }

  return (
    <Dialog title="Scan barcode" onClose={onClose} wide>
      <div className="scanner-body">
        <div className="scanner-frame" onClick={refocus} role="button" tabIndex={0} aria-label="Tap to refocus">
          <video ref={videoRef} className="scanner-video" muted playsInline />
          <div className="scanner-guide" />
        </div>

        {(devices.length > 1 || torchSupported) && (
          <div className="scanner-controls">
            {devices.length > 1 && (
              <button type="button" className="secondary" onClick={switchCamera}>
                <SwitchCameraIcon width={16} height={16} /> Switch camera
              </button>
            )}
            {torchSupported && (
              <button type="button" className="secondary" onClick={toggleTorch}>
                <FlashIcon width={16} height={16} /> {torchOn ? 'Flash off' : 'Flash on'}
              </button>
            )}
          </div>
        )}

        {zoomCapability && zoomValue !== null && zoomCapability.max > zoomCapability.min && (
          <label className="zoom-control">
            Zoom
            <input
              type="range"
              min={zoomCapability.min}
              max={zoomCapability.max}
              step={zoomCapability.step || 0.1}
              value={zoomValue}
              onChange={(e) => applyZoom(Number(e.target.value))}
            />
          </label>
        )}

        {error ? (
          <p className="scanner-error">
            {error} — check camera permissions, or type the serial number instead.
          </p>
        ) : (
          <p className="scanner-hint">
            Fill the box with the barcode. Tap the video if it looks soft to refocus.
            {usingNativeDetector && <span className="scanner-badge"> Enhanced detection active.</span>}
          </p>
        )}
        <button type="button" className="secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
}
