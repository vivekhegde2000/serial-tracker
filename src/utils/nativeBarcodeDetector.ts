// Wraps the browser-native Shape Detection API (Chromium/Android — backed by
// Google ML Kit's on-device model). It reads frames far more tolerantly than
// a classic decoding algorithm like ZXing — it can often still pull a value
// out of a soft/motion-blurred frame that ZXing can't. Zero bundle cost since
// it's a built-in API; not in TS's DOM lib yet since it's non-standard, so we
// declare the minimal shape we use and feature-detect at runtime.
export interface DetectedBarcode {
  rawValue: string;
  format: string;
}

interface NativeBarcodeDetector {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
}

const BARCODE_FORMATS = [
  'code_128',
  'code_39',
  'code_93',
  'codabar',
  'ean_13',
  'ean_8',
  'itf',
  'upc_a',
  'upc_e',
  'qr_code',
  'data_matrix',
  'pdf417',
  'aztec',
];

export function createNativeBarcodeDetector(): NativeBarcodeDetector | null {
  const Ctor = (window as unknown as { BarcodeDetector?: NativeBarcodeDetectorConstructor })
    .BarcodeDetector;
  if (!Ctor) return null;
  try {
    return new Ctor({ formats: BARCODE_FORMATS });
  } catch {
    return null;
  }
}
