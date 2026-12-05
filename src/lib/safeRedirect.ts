/** Only same-site paths: "@evil.com", "//evil.com" or "/\\evil.com" would leave the site. */
export function safeNextPath(requested: string | null, fallback = '/dashboard'): string {
  if (!requested) return fallback;
  return /^\/(?![/\\])/.test(requested) && !/[\u0000-\u001f]/.test(requested) ? requested : fallback;
}
