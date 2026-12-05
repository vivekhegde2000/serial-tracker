import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Dialog } from './Dialog';
import { sanitizeScannedText } from '../utils/text';
import { createNativeBarcodeDetector } from '../utils/nativeBarcodeDetector';
import { CameraIcon, FlashIcon, SwitchCameraIcon } from './icons';

interface BarcodeScannerProps {
  onDetected: (text: string) => void;
  onClose: () => void;
}

interface ZoomCapability {
  min: number;
  max: number;
  step: number;
}

type ExtendedCapabilities = MediaTrackCapabilities & { torch?: boolean; zoom?: ZoomCapability };

interface ScannedCode {
  value: string;
  format: string;
}

type ScanStatus =
  | { kind: 'idle' }
  | { kind: 'capturing' }
  | { kind: 'notFound' }
  | { kind: 'choose'; codes: ScannedCode[] };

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

// After Capture is tapped, keep trying frames for this long before
// reporting "not found". A single frame is often soft from hand shake;
// a short burst gets several chances without making the user re-tap.
const CAPTURE_WINDOW_MS = 1500;

// How far past the visible guide box to keep when cropping, as a fraction
// of the box's size. Linear barcodes need a blank "quiet zone" on each
// side to decode, which gets clipped if the user fills the box exactly.
const GUIDE_PADDING = 0.05;

// Resolves after the browser has painted, so a status change (e.g. the
// button switching to "Reading…") shows before a synchronous ZXing decode
// blocks the main thread.
function afterPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

function formatLabel(format: string): string {
  return format.replace(/_/g, ' ').toUpperCase();
}

// Copies just the part of the current video frame under the on-screen guide
// box into `canvas`. Decoding only this region is what keeps neighbouring
// barcodes/QR codes on the same label from being picked up. The math
// assumes the video uses `object-fit: cover` (see .scanner-video): the
// frame is scaled to cover the element and the overflow cropped equally on
// both sides, so screen coordinates map back to frame pixels via the cover
// scale plus that crop offset.
function grabGuideRegion(
  video: HTMLVideoElement,
  guide: HTMLElement,
  canvas: HTMLCanvasElement,
): HTMLCanvasElement | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const videoRect = video.getBoundingClientRect();
  const guideRect = guide.getBoundingClientRect();
  if (!vw || !vh || !videoRect.width || !videoRect.height) return null;

  const scale = Math.max(videoRect.width / vw, videoRect.height / vh);
  const offsetX = (vw * scale - videoRect.width) / 2;
  const offsetY = (vh * scale - videoRect.height) / 2;
  const padX = guideRect.width * GUIDE_PADDING;
  const padY = guideRect.height * GUIDE_PADDING;
  const toFrameX = (x: number) => Math.min(vw, Math.max(0, (x - videoRect.left + offsetX) / scale));
  const toFrameY = (y: number) => Math.min(vh, Math.max(0, (y - videoRect.top + offsetY) / scale));

  const sx = toFrameX(guideRect.left - padX);
  const sy = toFrameY(guideRect.top - padY);
  const sw = toFrameX(guideRect.right + padX) - sx;
  const sh = toFrameY(guideRect.bottom + padY) - sy;
  if (sw < 1 || sh < 1) return null;

  canvas.width = Math.round(sw);
  canvas.height = Math.round(sh);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function BarcodeScanner({ onDetected, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const guideRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  // Bumped to abandon an in-flight capture (camera switch, unmount, or a
  // newer capture), so a stale burst can't report a result afterwards.
  const captureTokenRef = useRef(0);
  const zxingReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const nativeDetectorRef = useRef<ReturnType<typeof createNativeBarcodeDetector>>(null);

  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<ScanStatus>({ kind: 'idle' });
  const [cameraReady, setCameraReady] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [zoomCapability, setZoomCapability] = useState<ZoomCapability | null>(null);
  const [zoomValue, setZoomValue] = useState<number | null>(null);
  const [usingNativeDetector, setUsingNativeDetector] = useState(false);

  // Decoders are created once and reused for every capture. Both are kept:
  // the native detector (Chromium/Android, ML Kit backed) is far more
  // tolerant of soft frames and can report several codes at once; ZXing is
  // the fallback where it's missing (iOS Safari, Firefox) or finds nothing.
  useEffect(() => {
    const hints = new Map();
    hints.set(DecodeHintType.TRY_HARDER, true);
    zxingReaderRef.current = new BrowserMultiFormatReader(hints);
    nativeDetectorRef.current = createNativeBarcodeDetector();
    setUsingNativeDetector(nativeDetectorRef.current !== null);
  }, []);

  // Opens the camera as a plain preview. Nothing is decoded until the user
  // taps Capture.
  useEffect(() => {
    captureTokenRef.current++;
    setStatus({ kind: 'idle' });
    setCameraReady(false);
    setError(null);
    setTorchOn(false);
    setTorchSupported(false);
    setZoomCapability(null);
    setZoomValue(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera is not available in this browser');
      return;
    }

    const videoConstraints: MediaTrackConstraints = deviceId
      ? { ...BASE_VIDEO_CONSTRAINTS, deviceId: { exact: deviceId } }
      : { ...BASE_VIDEO_CONSTRAINTS, facingMode: 'environment' };

    let cancelled = false;
    let stream: MediaStream | null = null;
    const video = videoRef.current;
    const captureToken = captureTokenRef;

    navigator.mediaDevices
      .getUserMedia({ video: videoConstraints, audio: false })
      .then(async (mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        if (!video) return;
        video.srcObject = mediaStream;
        await video.play().catch(() => {});
        if (cancelled) return;
        setCameraReady(true);

        const track = mediaStream.getVideoTracks()[0] ?? null;
        trackRef.current = track;
        const capabilities = track?.getCapabilities?.() as ExtendedCapabilities | undefined;
        setTorchSupported(Boolean(capabilities?.torch));
        if (capabilities?.zoom) {
          setZoomCapability(capabilities.zoom);
          const settings = track.getSettings() as MediaTrackSettings & { zoom?: number };
          setZoomValue(settings.zoom ?? capabilities.zoom.min);
        }

        navigator.mediaDevices
          .enumerateDevices()
          .then((list) => {
            if (!cancelled) setDevices(list.filter((d) => d.kind === 'videoinput'));
          })
          .catch(() => {});
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to access camera');
      });

    return () => {
      cancelled = true;
      captureToken.current++;
      stream?.getTracks().forEach((t) => t.stop());
      trackRef.current = null;
      if (video) video.srcObject = null;
    };
  }, [deviceId]);

  async function decodeFrame(canvas: HTMLCanvasElement): Promise<ScannedCode[]> {
    const native = nativeDetectorRef.current;
    if (native) {
      try {
        const results = await native.detect(canvas);
        const seen = new Set<string>();
        const codes: ScannedCode[] = [];
        for (const r of results) {
          const value = sanitizeScannedText(r.rawValue);
          if (!value || seen.has(value)) continue;
          seen.add(value);
          codes.push({ value, format: r.format });
        }
        if (codes.length > 0) return codes;
      } catch {
        // fall through to ZXing
      }
    }

    const reader = zxingReaderRef.current;
    if (reader) {
      try {
        const result = reader.decodeFromCanvas(canvas);
        const value = sanitizeScannedText(result.getText());
        if (value) return [{ value, format: BarcodeFormat[result.getBarcodeFormat()] ?? '' }];
      } catch {
        // NotFoundException etc. — no code in this frame
      }
    }
    return [];
  }

  async function capture() {
    const video = videoRef.current;
    const guide = guideRef.current;
    if (!video || !guide || !cameraReady) return;
    canvasRef.current ??= document.createElement('canvas');
    const canvas = canvasRef.current;

    const token = ++captureTokenRef.current;
    setStatus({ kind: 'capturing' });
    const deadline = performance.now() + CAPTURE_WINDOW_MS;

    do {
      await afterPaint();
      if (token !== captureTokenRef.current) return;
      const frame = grabGuideRegion(video, guide, canvas);
      if (!frame) continue;
      const codes = await decodeFrame(frame);
      if (token !== captureTokenRef.current) return;
      if (codes.length === 1) {
        onDetected(codes[0].value);
        return;
      }
      if (codes.length > 1) {
        setStatus({ kind: 'choose', codes });
        return;
      }
    } while (performance.now() < deadline);

    setStatus({ kind: 'notFound' });
  }

  function applyTrackConstraints(constraints: MediaTrackConstraintSet) {
    trackRef.current?.applyConstraints({ advanced: [constraints] }).catch(() => {});
  }

  function refocus() {
    applyTrackConstraints({ focusMode: 'single-shot' } as MediaTrackConstraintSet);
    setTimeout(() => {
      applyTrackConstraints({ focusMode: 'continuous' } as MediaTrackConstraintSet);
    }, 800);
  }

  async function toggleTorch() {
    const next = !torchOn;
    try {
      await trackRef.current?.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // torch not actually available on this device despite feature detection
    }
  }

  function applyZoom(value: number) {
    setZoomValue(value);
    applyTrackConstraints({ zoom: value } as MediaTrackConstraintSet);
  }

  function switchCamera() {
    if (devices.length < 2) return;
    const currentId = deviceId ?? trackRef.current?.getSettings().deviceId;
    const currentIndex = devices.findIndex((d) => d.deviceId === currentId);
    const next = devices[(currentIndex + 1 + devices.length) % devices.length];
    setDeviceId(next.deviceId);
  }

  const capturing = status.kind === 'capturing';

  return (
    <Dialog
      title="Scan barcode"
      onClose={onClose}
      wide
      footer={
        <div className="dialog-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancel
          </button>
          {!error && (
            <button
              type="button"
              className="scanner-capture"
              onClick={capture}
              disabled={!cameraReady || capturing}
            >
              <CameraIcon width={18} height={18} /> {capturing ? 'Reading…' : 'Capture'}
            </button>
          )}
        </div>
      }
    >
      <div className="scanner-body">
        <div className="scanner-frame" onClick={refocus} role="button" tabIndex={0} aria-label="Tap to refocus">
          <video ref={videoRef} className="scanner-video" muted playsInline />
          <div ref={guideRef} className="scanner-guide" />
        </div>

        {status.kind === 'notFound' && (
          <p className="scanner-error" role="alert">
            No code found inside the box. Hold steady and tap Capture again.
          </p>
        )}

        {status.kind === 'choose' && (
          <div className="scanner-choices" role="group" aria-label="Choose a code">
            <p className="scanner-hint">More than one code is inside the box. Tap the one you want:</p>
            {status.codes.map((code) => (
              <button
                key={code.value}
                type="button"
                className="secondary scanner-choice"
                onClick={() => onDetected(code.value)}
              >
                <span className="scanner-choice-value">{code.value}</span>
                {code.format && <span className="scanner-choice-format">{formatLabel(code.format)}</span>}
              </button>
            ))}
          </div>
        )}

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
            Fit only the code you want inside the box, then tap Capture. Tap the video if it looks soft to refocus.
            {usingNativeDetector && <span className="scanner-badge"> Enhanced detection active.</span>}
          </p>
        )}
      </div>
    </Dialog>
  );
}
