// Text on the accent, readable whatever the accent is (acctext361; the family tree's central box in dark, white on bright cyan,
// 2026-12-30). Zotero's --color-accent is its own blue on Windows and the system's selection color on Linux and macOS (zotero
// scss/base/_base.scss), so it can be anything: white is 4.42:1 on that blue, 3.65:1 on Ubuntu's orange, 1.64:1 on that cyan, and
// Zotero's --color-accent-text is only as good as the system's pair. Here the text is white or black by the accent's luminance
// (the Y of XYZ is WCAG's), and an accent of middle lightness is darkened just enough for white, as on Zotero's own blue.
// Always 4.5:1 or more, so the text on it is never made fainter (no opacity). Guards: test/unit/on-accent.unit.ts (every accent),
// test/on-accent.spec.js (as drawn).

/** Up to this luminance the text is white, the accent brought down to FILL_Y at most; over it, black on the accent as it is. */
const TURN_Y = 0.3, FILL_Y = 0.176, TINT = 0.2;
const ACCENT = "var(--color-accent, var(--accent-blue, #4072e5))";
/** 0 up to TURN_Y, 1 over it; and the other way round. */
const OVER = `clamp(0, (y - ${TURN_Y}) * 100000, 1)`, UNDER = `clamp(0, (${TURN_Y} - y) * 100000, 1)`;
const DOWN = `max(min(1, ${FILL_Y} / max(y, 0.0001)), ${OVER})`;
const grey = (t: string, alpha: number): string => `color(from ${ACCENT} xyz-d65 calc(0.9505 * ${t}) calc(${t}) calc(1.089 * ${t}) / ${alpha})`;

const fillAt = (k: number): string => `color(from ${ACCENT} xyz-d65 calc(x * ${DOWN} * ${k}) calc(y * ${DOWN} * ${k}) calc(z * ${DOWN} * ${k}) / 1)`;
/** The ground, in a stylesheet. */
export const WV_ACCENT_FILL = fillAt(1);
/** The text on it. */
export const WV_ACCENT_INK = grey(UNDER, 1);
/** Both, and the border when there is one: the declarations of a chip, a button that is on. */
export const WV_ON_ACCENT = `background: ${WV_ACCENT_FILL}; border-color: ${WV_ACCENT_FILL}; color: ${WV_ACCENT_INK};`;
/** Such a button under the pointer: its ground a little darker, never lighter, which would take white text under 4.5:1; black
 *  text is on a ground light enough for it (6:1 at least). */
export const WV_ACCENT_HOVER = 0.85;
export const WV_ON_ACCENT_HOVER = `background: ${fillAt(WV_ACCENT_HOVER)};`;
/** A patch on it that has text too (initials in their circle): away from the text's color. */
export const WV_ACCENT_TINT = grey(OVER, TINT);

type Rgb = [number, number, number];
const toLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toSrgb = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const hex = (c: Rgb): string => "#" + c.map((v) => Math.round(255 * Math.min(1, Math.max(0, v))).toString(16).padStart(2, "0")).join("");

/** The same three for an accent known as "#rrggbb": a picture that is a file has no stylesheet. */
export function wvOnAccent(accent: string): { fill: string; ink: string; tint: string } {
    const lin = [1, 3, 5].map((i) => toLinear(parseInt(accent.slice(i, i + 2), 16) / 255)) as Rgb;
    const y = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2], white = y <= TURN_Y, k = white ? Math.min(1, FILL_Y / Math.max(y, 0.0001)) : 1;
    const fill = lin.map((v) => toSrgb(v * k)) as Rgb, away = white ? 0 : 1;
    return { fill: hex(fill), ink: white ? "#ffffff" : "#000000", tint: hex(fill.map((v) => v * (1 - TINT) + away * TINT) as Rgb) };
}
