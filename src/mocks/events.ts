/** Development-only stand-in for the backend Server-Sent Events stream. */
export function emitMockEvent(topic: string, data: unknown) {
  window.dispatchEvent(new CustomEvent('crewrail:event', { detail: { topic, data, at: new Date().toISOString() } }));
}
