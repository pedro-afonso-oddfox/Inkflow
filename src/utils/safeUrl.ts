/**
 * URL guards for anything that came from outside the app's own code: deep
 * link parameters, Google Places results, data other users wrote.
 */

/** Only plain web links: no javascript:, intent:, file:, custom schemes... */
export function isSafeWebUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  return /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(url.trim());
}

const TRUSTED_IMAGE_HOSTS = [
  "firebasestorage.googleapis.com",
  "storage.googleapis.com",
  "images.unsplash.com", // demo seed data
];

/**
 * Images we load from a deep link must come from our own Firebase Storage, so
 * a crafted inkflow:// link can't make the app fetch (and track the user
 * through) an arbitrary server.
 */
export function isTrustedImageUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  const m = /^https:\/\/([^/?#:]+)(?:[/?#]|$)/i.exec(url.trim());
  if (!m) return false;
  const host = m[1].toLowerCase();
  return TRUSTED_IMAGE_HOSTS.includes(host) || host.endsWith(".firebasestorage.app");
}
