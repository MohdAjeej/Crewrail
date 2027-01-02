/** Only HTTPS links, or links on this site, are followed. Anything else (javascript:, data:, plain HTTP) is refused. */
export function safeDownloadUrl(value: unknown, origin = window.location.origin): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, origin);
    return url.protocol === 'https:' || url.origin === origin ? url.href : null;
  } catch {
    return null;
  }
}
