// A pattern with Unicode classes (\p{Lu}, \p{L}...) in two forms: as written, and short, for the texts whose characters
// are all in the domain below: Latin letters and combining marks, the everyday Greek and Cyrillic ones, Chinese, Japanese
// and Korean, punctuation, the signs of mathematics. Rare letters stay outside, where capitals and small ones alternate
// and a list would grow long again, and so does what Unicode may still fill. Zotero's engine prepares a pattern
// at its first use, and again after a memory clean-up: 0.5 to 0.7 ms for one with such a class (655 ranges for \p{Lu}),
// 160 of them for one list of references, in one go on the window's thread (refslearn147, 2026-12-26). The two forms
// give the same answer on every text: the short one is used on no other. No source file calls this: the build puts
// it around the patterns of the files that read the references (scripts/short-rx-build.mjs), so the rules stay written
// as they were, and the unit tests read them as they are written.

const OUTSIDE = /[^\u0300-\u036f\0-\u017f\u02c6-\u02dd\u0384-\u03ce\u0400-\u045f\u0490-\u0491\u2000-\u20bf\u2100-\u218b\u2190-\u23ff\u2460-\u27bf\u3000-\u30ff\u4e00-\u9fef\uac00-\ud7a3\ufb00-\ufb06\uff00-\uffef\ufffd]/;

/** The members of each class within the domain; test/unit/short-rx.unit.ts compares them with the engine's own. */
export const SHORT_CLASSES: Record<string, string> = {
    Lu: "\\u0041-\\u005a\\u00c0-\\u00d6\\u00d8-\\u00de\\u0100\\u0102\\u0104\\u0106\\u0108\\u010a\\u010c\\u010e\\u0110\\u0112\\u0114\\u0116\\u0118\\u011a\\u011c\\u011e\\u0120\\u0122\\u0124\\u0126\\u0128\\u012a\\u012c\\u012e\\u0130\\u0132\\u0134\\u0136\\u0139\\u013b\\u013d\\u013f\\u0141\\u0143\\u0145\\u0147\\u014a\\u014c\\u014e\\u0150\\u0152\\u0154\\u0156\\u0158\\u015a\\u015c\\u015e\\u0160\\u0162\\u0164\\u0166\\u0168\\u016a\\u016c\\u016e\\u0170\\u0172\\u0174\\u0176\\u0178\\u0179\\u017b\\u017d\\u0386\\u0388-\\u038a\\u038c\\u038e\\u038f\\u0391-\\u03a1\\u03a3-\\u03ab\\u0400-\\u042f\\u0490\\u2102\\u2107\\u210b-\\u210d\\u2110-\\u2112\\u2115\\u2119-\\u211d\\u2124\\u2126\\u2128\\u212a-\\u212d\\u2130-\\u2133\\u213e\\u213f\\u2145\\u2183\\uff21-\\uff3a",
    Ll: "\\u0061-\\u007a\\u00b5\\u00df-\\u00f6\\u00f8-\\u00ff\\u0101\\u0103\\u0105\\u0107\\u0109\\u010b\\u010d\\u010f\\u0111\\u0113\\u0115\\u0117\\u0119\\u011b\\u011d\\u011f\\u0121\\u0123\\u0125\\u0127\\u0129\\u012b\\u012d\\u012f\\u0131\\u0133\\u0135\\u0137\\u0138\\u013a\\u013c\\u013e\\u0140\\u0142\\u0144\\u0146\\u0148\\u0149\\u014b\\u014d\\u014f\\u0151\\u0153\\u0155\\u0157\\u0159\\u015b\\u015d\\u015f\\u0161\\u0163\\u0165\\u0167\\u0169\\u016b\\u016d\\u016f\\u0171\\u0173\\u0175\\u0177\\u017a\\u017c\\u017e\\u017f\\u0390\\u03ac-\\u03ce\\u0430-\\u045f\\u0491\\u210a\\u210e\\u210f\\u2113\\u212f\\u2134\\u2139\\u213c\\u213d\\u2146-\\u2149\\u214e\\u2184\\ufb00-\\ufb06\\uff41-\\uff5a",
    L: "\\u0041-\\u005a\\u0061-\\u007a\\u00aa\\u00b5\\u00ba\\u00c0-\\u00d6\\u00d8-\\u00f6\\u00f8-\\u017f\\u02c6-\\u02d1\\u0386\\u0388-\\u038a\\u038c\\u038e-\\u03a1\\u03a3-\\u03ce\\u0400-\\u045f\\u0490\\u0491\\u2071\\u207f\\u2090-\\u209c\\u2102\\u2107\\u210a-\\u2113\\u2115\\u2119-\\u211d\\u2124\\u2126\\u2128\\u212a-\\u212d\\u212f-\\u2139\\u213c-\\u213f\\u2145-\\u2149\\u214e\\u2183\\u2184\\u3005\\u3006\\u3031-\\u3035\\u303b\\u303c\\u3041-\\u3096\\u309d-\\u309f\\u30a1-\\u30fa\\u30fc-\\u30ff\\u4e00-\\u9fef\\uac00-\\ud7a3\\ufb00-\\ufb06\\uff21-\\uff3a\\uff41-\\uff5a\\uff66-\\uffbe\\uffc2-\\uffc7\\uffca-\\uffcf\\uffd2-\\uffd7\\uffda-\\uffdc",
    N: "\\u0030-\\u0039\\u00b2\\u00b3\\u00b9\\u00bc-\\u00be\\u2070\\u2074-\\u2079\\u2080-\\u2089\\u2150-\\u2182\\u2185-\\u2189\\u2460-\\u249b\\u24ea-\\u24ff\\u2776-\\u2793\\u3007\\u3021-\\u3029\\u3038-\\u303a\\uff10-\\uff19",
    M: "\\u0300-\\u036f\\u302a-\\u302f\\u3099\\u309a",
    Lo: "\\u00aa\\u00ba\\u2135-\\u2138\\u3006\\u303c\\u3041-\\u3096\\u309f\\u30a1-\\u30fa\\u30ff\\u4e00-\\u9fef\\uac00-\\ud7a3\\uff66-\\uff6f\\uff71-\\uff9d\\uffa0-\\uffbe\\uffc2-\\uffc7\\uffca-\\uffcf\\uffd2-\\uffd7\\uffda-\\uffdc",
    Nd: "\\u0030-\\u0039\\uff10-\\uff19",
    "Script=Han": "\\u3005\\u3007\\u3021-\\u3029\\u3038-\\u303b\\u4e00-\\u9fef",
    "Script=Greek": "\\u0384\\u0386\\u0388-\\u038a\\u038c\\u038e-\\u03a1\\u03a3-\\u03ce\\u2126",
    "Script=Latin": "\\u0041-\\u005a\\u0061-\\u007a\\u00aa\\u00ba\\u00c0-\\u00d6\\u00d8-\\u00f6\\u00f8-\\u017f\\u2071\\u207f\\u2090-\\u209c\\u212a\\u212b\\u2132\\u214e\\u2160-\\u2188\\ufb00-\\ufb06\\uff21-\\uff3a\\uff41-\\uff5a",
    "Script=Cyrillic": "\\u0400-\\u045f\\u0490\\u0491",
    "Script=Hangul": "\\u302e\\u302f\\uac00-\\ud7a3\\uffa0-\\uffbe\\uffc2-\\uffc7\\uffca-\\uffcf\\uffd2-\\uffd7\\uffda-\\uffdc",
    "Script=Katakana": "\\u30a1-\\u30fa\\u30fd-\\u30ff\\uff66-\\uff6f\\uff71-\\uff9d",
    "Script=Hiragana": "\\u3041-\\u3096\\u309d-\\u309f",
};

/** `source` with its classes as short lists; null when one of them has none here, or is a negated one (\P{L}). */
export function wvShortSource(source: string): string | null {
    let out = "", inClass = false;
    for (let i = 0; i < source.length; i++) {
        const c = source[i];
        if (c === "\\") {
            const m = /^\\([pP])\{([^}]+)\}/.exec(source.slice(i, i + 40));
            if (!m) { out += c + source[++i]; continue; }
            const list = m[1] === "p" ? SHORT_CLASSES[m[2]] : undefined;
            if (list === undefined) return null;
            out += inClass ? list : "[" + list + "]";
            i += m[0].length - 1;
            continue;
        }
        if (c === "[" && !inClass) inClass = true;
        else if (c === "]" && inClass) inClass = false;
        out += c;
    }
    return out;
}

let lastText = "", lastInside = true;
function inside(t: string): boolean {
    if (t !== lastText) {
        // One list is read in one go: once it is done, its last text is let go.
        if (!lastText) void Promise.resolve().then(() => { lastText = ""; lastInside = true; }); // ignored: two assignments, nothing there can fail
        lastInside = !OUTSIDE.test(t);
        lastText = t;
    }
    return lastInside;
}

/** A pattern in its two forms, used as a RegExp is: test, exec, and as the argument of a text's own methods. One with
 *  "g" or "y" keeps its place between two calls of exec or test, so those stay with the form as written. */
class ShortRx {
    private short: RegExp | null | undefined;
    constructor(private readonly full: RegExp) {}
    private of(t: string): RegExp {
        if (!inside(t)) return this.full;
        if (this.short === undefined) {
            const s = wvShortSource(this.full.source);
            this.short = s === null ? null : new RegExp(s, this.full.flags);
        }
        return this.short || this.full;
    }
    get source() { return this.full.source; }
    get flags() { return this.full.flags; }
    get global() { return this.full.global; }
    get lastIndex() { return this.full.lastIndex; }
    set lastIndex(n: number) { this.full.lastIndex = n; }
    test(s: string) { const t = String(s); return this.full.global || this.full.sticky ? this.full.test(t) : this.of(t).test(t); }
    exec(s: string) { const t = String(s); return this.full.global || this.full.sticky ? this.full.exec(t) : this.of(t).exec(t); }
    [Symbol.match](t: string) { return t.match(this.of(t)); }
    [Symbol.matchAll](t: string) { return t.matchAll(this.of(t)); }
    [Symbol.replace](t: string, by: string | ((m: string, ...a: string[]) => string)) { return t.replace(this.of(t), by as string); }
    [Symbol.search](t: string) { return t.search(this.of(t)); }
    [Symbol.split](t: string, limit?: number) { return t.split(this.of(t), limit); }
}

/** `rx` in its two forms when it can have them, else `rx` itself. "i" takes letters of other cases into a class, from
 *  outside the domain too: such a pattern stays as it is. */
export function wvShortRx(rx: RegExp): RegExp {
    return !/\\p\{/.test(rx.source) || !rx.unicode || rx.ignoreCase || rx.sticky ? rx : new ShortRx(rx) as unknown as RegExp;
}
