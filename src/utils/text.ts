// Barcode decoders sometimes include invisible control/separator characters
// (e.g. the GS1 group separator) that look identical to the human eye but
// break exact-match duplicate lookups. Strip those before storing/comparing.
export function sanitizeScannedText(text: string): string {
  // eslint-disable-next-line no-control-regex -- intentionally stripping control chars
  return text.replace(/[\x00-\x1f\x7f]/g, '').trim();
}

// "1 item", "3 items".
export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
