// The colours Zotero's reader shows a PDF's pages in, for a page drawn outside a reader (the
// library's picture of a cited place, modules/cite-preview.ts _wvCpLibPicture).
//
// UPSTREAM CONSTRAINT -- the four built-in themes are zotero/reader src/common/defines.js
// DEFAULT_THEMES, which no window but the reader's holds: copied, and held to the reader's own by
// test/cite-preview.spec.js. The choice is reader.js's constructor: the preference of the colour
// scheme (xpcom/reader.js: reader.lightTheme / reader.darkTheme) names a built-in theme or one of
// the user's (synced setting readerCustomThemes); none, or one that is gone: the white page.

export type WvRgb = [number, number, number];
export interface WvPageTheme { background: string; foreground: string }

export const WV_READER_THEMES: ReadonlyArray<WvPageTheme & { id: string }> = [
    { id: "dark", background: "#2E3440", foreground: "#D8DEE9" },
    { id: "black", background: "#000000", foreground: "#FFFFFF" },
    { id: "snow", background: "#ECEFF4", foreground: "#3B4252" },
    { id: "sepia", background: "#F4ECD8", foreground: "#5B4636" },
];

/** "#RRGGBB" as three numbers 0-255, or null. */
export function wvHexRgb(hex: unknown): WvRgb | null {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(typeof hex === "string" ? hex : "");
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

/** The theme `id` (a preference's value) names, or null: the white page. */
export function wvReaderTheme(id: unknown, custom: unknown): WvPageTheme | null {
    if (!id) return null;
    const own = (Array.isArray(custom) ? custom : []) as Array<Partial<WvPageTheme & { id: string }> | null>;
    // The user's after the built-in ones, as the reader's Map: the last of an id wins.
    const t = [...WV_READER_THEMES, ...own].reverse().find((x) => !!x && x.id === id);
    return t && wvHexRgb(t.background) && wvHexRgb(t.foreground) ? { background: t.background as string, foreground: t.foreground as string } : null;
}

/** Is a page of these colours a dark one? (The reader's getModeBasedOnColors, common/lib/utilities.js.) */
export function wvThemeIsDark(t: WvPageTheme): boolean {
    const lum = (hex: string) => {
        const [r, g, b] = (wvHexRgb(hex) || [0, 0, 0]).map((v) => linear(v / 255));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return lum(t.background) <= lum(t.foreground);
}

// ---- CIELAB (D50), as the reader's colours are computed in (zotero/pdf.js src/display/blender/color.js) ----

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const gamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const WHITE = [0.96422, 1, 0.82521];

/** sRGB (0-255) to Lab. */
export function wvLab(c: ArrayLike<number>): WvRgb {
    const r = linear(c[0] / 255), g = linear(c[1] / 255), b = linear(c[2] / 255);
    const f = [0.4360747 * r + 0.3850649 * g + 0.1430804 * b, 0.2225045 * r + 0.7168786 * g + 0.0606169 * b,
        0.0139322 * r + 0.0971045 * g + 0.7141733 * b].map((v, i) => {
        const x = v / WHITE[i];
        return x > 216 / 24389 ? Math.cbrt(x) : (24389 / 27 * x + 16) / 116;
    });
    return [116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])];
}

/** Lab to sRGB (0-255, cut to what a screen shows). */
export function wvFromLab(lab: ArrayLike<number>): WvRgb {
    const fy = (lab[0] + 16) / 116;
    const [x, y, z] = [fy + lab[1] / 500, fy, fy - lab[2] / 200].map((f, i) => (f > 6 / 29 ? f * f * f : (116 * f - 16) * 27 / 24389) * WHITE[i]);
    return [3.1338561 * x - 1.6168667 * y - 0.4906146 * z, -0.9787684 * x + 1.9161415 * y + 0.0334540 * z,
        0.0719453 * x - 0.2289914 * y + 1.4052427 * z].map((v) => Math.max(0, Math.min(255, 255 * gamma(v)))) as WvRgb;
}

/** Colour (Lab chroma) under which ink is black or grey to the reader, and from which it is all colour here
 *  (between the two, in proportion: a scan's or a soft edge's pixels have no step). */
const GREY = 10, COLOURED = 20;

/** `data` (RGBA pixels of a page printed on white) in `theme`'s colours, in place.
 *
 *  The reader recolours what a page draws, before it is pixels (zotero/pdf.js blender.js calcStyle):
 *  black to white along the theme's foreground to its background; a colour, on a dark theme, to one
 *  lightness (80, or the foreground's) with its hue. Here a pixel is first told apart as so much ink on
 *  so much white paper -- the ink the purest there is, a grey being black ink, thin -- the ink is
 *  recoloured by the reader's rule and laid as thin on the theme's paper: so the soft edges of letters
 *  come out as the reader's.
 *
 *  Those edges may be coloured where the ink is not: the worker's letters are smoothed by the screen's
 *  red, green and blue parts, and a black stem ends orange on its left and blue on its right (seen
 *  2026-12-23: unnoticed on white, bright on dark). Over five pixels of a row those colours even out, so
 *  where a pixel is unlike both its neighbours the ink is that of the five, and black ink is laid by
 *  each part's own thickness. `width`: the pixels of a row. What pixels cannot tell: a photograph is recoloured too (the reader dims it). */
export function wvThemePixels(data: Uint8ClampedArray, theme: WvPageTheme, width = data.length / 4): void {
    const bg = wvHexRgb(theme.background), fg = wvHexRgb(theme.foreground);
    if (!bg || !fg) return;
    const dark = wvThemeIsDark(theme), bgLab = wvLab(bg), fgLab = wvLab(fg);
    const inks = new Map<number, { ink: WvRgb; k: number }>();
    /** The ink (r, g, b) in the theme, and how much it counts as a colour (0 to 1). */
    const inkOf = (r: number, g: number, b: number): { ink: WvRgb; k: number } => {
        // To 6 bits a channel: a picture has few inks, and the Lab sums are the cost.
        const key = (r >> 2) << 12 | (g >> 2) << 6 | (b >> 2);
        const had = inks.get(key);
        if (had) return had;
        const lab = wvLab([r, g, b]), chroma = Math.hypot(lab[1], lab[2]);
        const grey = wvFromLab(bgLab.map((v, i) => v + (fgLab[i] - v) * (1 - lab[0] / 100)));
        const k = Math.max(0, Math.min(1, (chroma - GREY) / (COLOURED - GREY)));
        let ink = grey;
        if (k > 0) {
            const more = Math.max(1.2, 20 / chroma);
            const colour = dark ? wvFromLab([Math.min(80, fgLab[0]), lab[1] * more, lab[2] * more]) : [r, g, b];
            ink = grey.map((v, i) => v + (colour[i] - v) * k) as WvRgb;
        }
        const out = { ink, k };
        inks.set(key, out);
        return out;
    };
    const src = new Uint8ClampedArray(data), step = 4 * width;
    /** Are the pixels at i and j nearly the same? */
    const same = (i: number, j: number) => Math.abs(src[i] - src[j]) + Math.abs(src[i + 1] - src[j + 1]) + Math.abs(src[i + 2] - src[j + 2]) < 24;
    for (let row = 0; row < src.length; row += step) {
        const end = Math.min(row + step, src.length);
        for (let i = row; i < end; i += 4) {
            const r = src[i], g = src[i + 1], b = src[i + 2], paper = Math.min(r, g, b), t = 255 - paper;
            if (!t) { data[i] = bg[0]; data[i + 1] = bg[1]; data[i + 2] = bg[2]; continue; }
            if (r === g && g === b) {
                for (let c = 0; c < 3; c++) data[i + c] = bg[c] + (fg[c] - bg[c]) * t / 255;
                continue;
            }
            if ((i > row && same(i, i - 4)) || (i + 4 < end && same(i, i + 4))) {
                const up = 255 / t, { ink } = inkOf((r - paper) * up, (g - paper) * up, (b - paper) * up);
                for (let c = 0; c < 3; c++) data[i + c] = bg[c] + (ink[c] - bg[c]) * t / 255;
                continue;
            }
            let R = 0, G = 0, B = 0;
            for (let j = Math.max(row, i - 8); j <= i + 8 && j < end; j += 4) { R += 255 - src[j]; G += 255 - src[j + 1]; B += 255 - src[j + 2]; }
            const most = Math.max(R, G, B);
            const { ink, k } = inkOf(255 * (1 - R / most), 255 * (1 - G / most), 255 * (1 - B / most));
            // As thick as this pixel's three parts together are, of that ink's.
            const thick = Math.min(1, (765 - r - g - b) / 255 * most / (R + G + B));
            for (let c = 0; c < 3; c++) {
                const own = (255 - src[i + c]) / 255;
                data[i + c] = bg[c] + (1 - k) * (fg[c] - bg[c]) * own + k * (ink[c] - bg[c]) * thick;
            }
        }
    }
}
