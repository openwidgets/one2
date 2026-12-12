/**
 * Return a same-origin path for post-authentication navigation.
 * Reject protocol-relative URLs, backslashes, encoded backslashes, control characters and foreign origins.
 */
export function safeInternalRedirect(value, origin) {
  if (typeof value !== "string" || !value || value.length > 2048 || typeof origin !== "string" || !origin) {
    return "/";
  }
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /%5c/i.test(value) || /[\u0000-\u001f\u007f]/.test(value)) {
    return "/";
  }
  try {
    const base = new URL(origin);
    const target = new URL(value, base);
    if (target.origin !== base.origin || target.username || target.password) return "/";
    return target.pathname + target.search + target.hash;
  } catch {
    return "/";
  }
}
