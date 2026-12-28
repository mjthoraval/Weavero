// Is a record by the people a printed reference names? A family name alone is not enough: J. Wang is many people, and "Quen, G." is not Queng
// (a second reader's pairs, 2026-12-27). Read from what the reference opens with, its names; the record's names as "Jorun K. Pell". Pure.
// Guard: test/unit/ref-names.unit.ts.

import { wvRefCompact } from "./ref-match";

/** What an entry opens with: its number or label. */
const LABEL = /^\s*(?:\[[^\]]{1,12}\]|\(\d{1,4}\)|\d{1,4}[.)]?(?=\s))\s*/u;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

interface Tok { c: string; raw: string; start: number; end: number }

/** Is `name` ("Jorun K. Pell") the first author the names `lead` open with: its family name whole, and its given name or initial? "full"
 *  when both write the given name out. A name without any is in doubt: no. */
export function wvRnFirst(lead: string, name: string): "" | "initial" | "full" {
    const RANK = /,?\s+(Jr|Sr|II|III|IV)\b\.?/iu, named = lead.replace(LABEL, ""), rank = [RANK.exec(named.slice(0, 40)), RANK.exec(name)].map((m) => (m ? m[1].toLowerCase() : ""));
    if (rank[0] && rank[1] && rank[0] !== rank[1]) return "";
    const t = named.replace(/,?\s+(?:Jr|Sr|II|III|IV)\b\.?/gu, "");
    const toks: Tok[] = Array.from(t.matchAll(/[\p{L}\p{M}'’]+(?:[-‐‑–][\p{L}\p{M}'’]+)*/gu)).slice(0, 12).map((m) => ({ c: wvRefCompact(m[0]), raw: m[0], start: m.index, end: m.index + m[0].length })).filter((x) => x.c);
    const ws = name.replace(/,?\s+(?:jr|sr|i{2,3}|iv)\.?$/i, "").split(/[\s.]+/).filter((x) => wvRefCompact(x)), w = ws.map((x) => wvRefCompact(x));
    if (!toks.length || !w.length) return "";
    const gap = (i: number) => t.slice(toks[i].end, toks[i + 1] ? toks[i + 1].start : t.length);
    // Names all in capitals: "WANG JUN" has no initials but single letters.
    const caps = toks.slice(0, 2).every((x) => /^\p{Lu}+$/u.test(x.raw)) && toks.slice(0, 2).some((x) => x.raw.length > 3);
    const initials = (x: Tok) => (caps && x.raw.length > 1 && !(x === toks[1] && x.raw.length < 3) ? false : /^\p{Lu}{1,3}$/u.test(x.raw));
    // A name in Chinese or Japanese letters: the whole of it, in either order.
    if (CJK.test(toks[0].c)) return [w.join(""), w.slice(-1).concat(w.slice(0, -1)).join("")].some((x) => x === toks[0].c || (toks.length > 1 && /^\s+$/.test(gap(0)) && x === toks[0].c + toks[1].c)) ? "full" : "";
    /** The last word of the family name `fam` when it stands from word `i` on, else -1. An initial is none of it. */
    const family = (i: number, fam: string): number => {
        let s = "";
        for (let j = i; j < toks.length && (j === i || (/^\s+$/.test(gap(j - 1)) && !initials(toks[j]))); j++) { s += toks[j].c; if (s === fam) return j; if (s.length > fam.length) break; }
        return -1;
    };
    /** Is word `i` one between two people? "de Souza" goes on with a name, as "y Dusk" does; "y R. Dusk" is someone else. */
    const joins = (i: number): boolean => /^(?:and|et|und|with|eds?)$/.test(toks[i].raw) || (/^[yei]$/.test(toks[i].raw) && !!toks[i + 1] && !!toks[i + 2] && /^[.\s]+$/.test(gap(i + 1)));
    const given = (x: Tok, g: string[]): boolean => {
        if (x.c[0] !== g[0][0]) return false;
        if (x.c.length === 1 || g[0].length === 1) return true;
        if (initials(x)) return !g[1] || x.c[1] === g[1][0];
        // Whole given names: "Jorun" for Jorun Karl, "Jorun-Karl" for Jorun; not "Dan" for Daniela, nor "Xiao-Li" for Xiao Ming.
        const heads = (l: string[]) => l.map((_, i) => l.slice(0, i + 1).join("")), mine = x.raw.split(/[-‐‑–]/).map((y) => wvRefCompact(y)).filter(Boolean);
        return heads(g).includes(x.c) || heads(mine).includes(g.join(""));
    };
    const middle = (x: Tok | undefined, g: string[]): boolean => !x || !g[1] || x.c[0] === g[1][0];
    const said = (x: Tok, g: string[]) => (x.c.length > 1 && !initials(x) && g[0].length > 1 ? "full" : "initial");
    for (const n of [1, 2, 3]) {
        const fam = w.slice(-n).join(""), g = ws.slice(0, -n).flatMap((x) => x.split(/[-‐‑–]/)).map((x) => wvRefCompact(x)).filter(Boolean);
        if (!g.length || fam.length < 2) continue;
        // "Pell, Jorun K." and "Pell JK".
        const j = family(0, fam), x = toks[j + 1];
        if (j >= 0 && x && (/^\s*,\s*$/.test(gap(j)) || (/^\s+$/.test(gap(j)) && initials(x))) && given(x, g)) {
            const y = toks[j + 2];
            if (middle(y && y.raw.length === 1 && /^[.\s‐‑–-]+$/u.test(gap(j + 1)) ? y : undefined, g)) return said(x, g);
            continue;
        }
        // "J. K. Pell" and "Jorun Pell".
        if (!given(toks[0], g)) continue;
        for (let i = 1; i < 5 && toks[i] && /^[.\s‐‑–-]+$/u.test(gap(i - 1)); i++) {
            const k = family(i, fam);
            // A second family name after it is another person's.
            if (k >= 0) {
                if (!(toks[k + 1] && /^\s+$/.test(gap(k)) && !joins(k + 1)) && middle(i > 1 ? toks[1] : undefined, g)) return said(toks[0], g);
                break;
            }
            if (toks[i].raw.length > 1 && !g.includes(toks[i].c)) break;
        }
    }
    return "";
}

/** Do the other names `lead` prints fit the record's second author (`second`, "" when it has one author)? Another person of the same name
 *  has other co-authors. Where the first stands alone, or with "et al.", that one decides (the master, 2026-12-27). */
export function wvRnOthers(lead: string, first: string, second: string): boolean {
    const own = new Set(first.split(/[\s.‐‑–-]+/).map((x) => wvRefCompact(x)).filter(Boolean)), rest = lead.replace(LABEL, "").replace(/,?\s+(?:Jr|Sr|II|III|IV)\b\.?/gu, "");
    const others = (rest.match(CJK.test(rest) ? /[\p{L}\p{M}]+/gu : /(?<!\p{L})\p{Lu}[\p{L}\p{M}'’]+(?:[-‐‑–][\p{L}\p{M}'’]+)*/gu) || []).filter((x) => !/^\p{Lu}{2,3}$/u.test(x) && !/^(?:Eds?|Et|Al)$/.test(x) && !x.split(/[-‐‑–]/).every((y) => own.has(wvRefCompact(y)))).map((x) => wvRefCompact(x)).filter((x) => x && !own.has(x) && x !== wvRefCompact(first) && x !== Array.from(own).reverse().join(""));
    if (!others.length) return true;
    if (!second) return false;
    const w = second.replace(/,?\s+(?:jr|sr|i{2,3}|iv)\.?$/i, "").split(/[\s.,]+/).map((x) => wvRefCompact(x)).filter((x) => x.length > 1);
    return [w[w.length - 1], w[0], w.slice(-2).join(""), w.join("")].some((x) => !!x && others.includes(x));
}
