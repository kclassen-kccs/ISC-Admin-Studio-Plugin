// Colour math for the tenant's ISC branding (see hooks/useBrandColors):
// which text colour reads on a brand fill, and how far a brand colour has to
// be darkened or lightened before it reads as text on the app's surfaces.

const DARK_TEXT = "#111827";
const LIGHT_TEXT = "#ffffff";

function rgb(hex) {
  const h = String(hex || "").replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

const toHex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

export function luma(hex) {
  const c = rgb(hex);
  return c ? 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] : null;
}

/** "#rrggbb" for a valid 3- or 6-digit hex, else null. */
export function normalizeHex(hex) {
  const c = rgb(hex);
  return c ? toHex(c) : null;
}

/** hex mixed toward black (toward = 0) or white (255) by t (0-1). */
export function mixToward(hex, toward, t) {
  const c = rgb(hex);
  return c ? toHex(c.map((v) => v + (toward - v) * t)) : null;
}

/** The text colour for a brand fill: near-black on light fills (a yellow button), white on the rest. */
export function textOn(hex) {
  const l = luma(hex);
  return l != null && l > 150 ? DARK_TEXT : LIGHT_TEXT;
}

/**
 * hex as text on the app's white surface (surface "light") or its #111827
 * dark one ("dark"): darkened or lightened in 10% steps until it's dark or
 * light enough to read, keeping its hue.
 */
export function readableOn(hex, surface) {
  const base = normalizeHex(hex);
  if (!base) return null;
  const ok = (h) => (surface === "dark" ? luma(h) >= 140 : luma(h) <= 120);
  for (let t = 0; t <= 0.8; t += 0.1) {
    const h = mixToward(base, surface === "dark" ? 255 : 0, t);
    if (ok(h)) return h;
  }
  return mixToward(base, surface === "dark" ? 255 : 0, 0.8);
}
