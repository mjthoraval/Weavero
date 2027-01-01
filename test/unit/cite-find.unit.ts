// Node-tier unit tests for src/lib/cite-find.ts: the in-text citations and the figure /
// equation / section references Zotero 11 misses (branch citefind, plan
// work/citefind-plan-2026-12-04.md sections 2-4; MJT's 8 cases,
// work/citefind-cases-2026-12-04.md). The pages are synthetic character streams, laid out
// as pdf.js gives them (structure.js: `rect` in PDF points, y up; `spaceAfter`,
// `lineBreakAfter`, `ignorable` on a line-end hyphen, `sup` / `sub`, `fontName`, and the
// composed page's `flowClass`), with the cases' own strings. The reader side (the overlays
// built from these results) is test/cite-find.spec.js.
import { expect } from "chai";
import { WvCfTargetCache, wvCfDocTargets, wvCfFindTargets, wvCfMatchPage, wvCfPageTargets, wvCfPickLinks, wvCfPrepare, wvCfResolve, wvCfStyle, wvCfTargetsJoin, wvCfZoteroForms, wvCfStyleSure } from "../../src/lib/cite-find";
import { wvCitedObjects, wvEntryState, wvWorkStates } from "../../src/lib/cited-work";
import { wvIsCaptionStart, wvObjRefAt } from "../../src/lib/ref-dest";
import type { WvCfAdd, WvCfChar, WvCfDoc, WvCfEntry, WvCfFound, WvCfOverlay, WvCfResult, WvCfTargets, WvCfZoteroForms } from "../../src/lib/cite-find";
import type { WvRefCite } from "../../src/lib/ref-cites";

// ---------------------------------------------------------------- page builder

const CW = 5, CH = 10, LS = 14, TOP = 760, X0 = 50;

interface Run { t: string; sup?: boolean; sub?: boolean; font?: string }

/** One line's markup: ^{..} raised, _{..} lowered, {m:..} math italic (CMMI10), {i:..}
 *  italic (CMTI10); a tab is a wide gap (an equation's number at the line's end). */
function runs(s: string): Run[] {
    const out: Run[] = [];
    const re = /\^\{([^}]*)\}|_\{([^}]*)\}|\{m:([^}]*)\}|\{i:([^}]*)\}|([^^_{]+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s))) {
        if (m[1] !== undefined) out.push({ t: m[1], sup: true });
        else if (m[2] !== undefined) out.push({ t: m[2], sub: true });
        else if (m[3] !== undefined) out.push({ t: m[3], font: "ABCDEF+CMMI10" });
        else if (m[4] !== undefined) out.push({ t: m[4], font: "ABCDEF+CMTI10" });
        else out.push({ t: m[5] });
    }
    return out;
}

/** A page's characters, one line per string, top to bottom. `flow[k]`: line k's flowClass. */
function page(lines: string[], flow: Record<number, string> = {}): WvCfChar[] {
    const chars: WvCfChar[] = [];
    lines.forEach((line, k) => {
        const y1 = TOP - LS * k;
        let x = X0;
        const first = chars.length;
        for (const r of runs(line)) {
            for (const c of Array.from(r.t)) {
                if (c === " " || c === "\t") {
                    if (chars.length > first) chars[chars.length - 1].spaceAfter = true;
                    x += c === "\t" ? 80 : 3;
                    continue;
                }
                const small = r.sup || r.sub;
                const w = small ? 3.5 : CW;
                const rect = r.sup ? [x, y1 + 4, x + w, y1 + 11] : r.sub ? [x, y1 - 3, x + w, y1 + 4] : [x, y1, x + w, y1 + CH];
                const ch: WvCfChar = { c, rect, sup: !!r.sup, sub: !!r.sub, fontName: r.font || "ABCDEF+CMR10", fontSize: small ? 7 : 10,
                    spaceAfter: false, lineBreakAfter: false };
                if (flow[k]) ch.flowClass = flow[k];
                chars.push(ch);
                x += w;
            }
        }
        const last = chars[chars.length - 1];
        last.lineBreakAfter = true;
        last.spaceAfter = false;
        // pdf.js structure.js: a line-end hyphen is ignorable.
        if (last.c === "-") last.ignorable = true;
    });
    return chars;
}

/** The page's text as pdf.js's flags spell it, with each character's index. */
function plain(chars: WvCfChar[]): { s: string; at: number[] } {
    let s = "";
    const at: number[] = [];
    chars.forEach((ch, i) => {
        s += ch.c;
        at.push(i);
        if (ch.spaceAfter || ch.lineBreakAfter) { s += " "; at.push(-1); }
    });
    return { s, at };
}

/** The boxes (one per line) of `part` inside the `nth` occurrence of `context`. */
function box(chars: WvCfChar[], context: string, part = context, nth = 0): number[][] {
    const { s, at } = plain(chars);
    let i = -1;
    for (let k = 0; k <= nth; k++) i = s.indexOf(context, i + 1);
    if (i < 0) throw new Error("no " + context);
    const j = i + context.indexOf(part);
    const lines = new Map<number, number[]>();
    for (let t = j; t < j + part.length; t++) {
        if (at[t] < 0) continue;
        const r = chars[at[t]].rect as number[];
        const key = Math.round(r[1] / LS);
        const u = lines.get(key);
        lines.set(key, u ? [Math.min(u[0], r[0]), Math.min(u[1], r[1]), Math.max(u[2], r[2]), Math.max(u[3], r[3])] : r.slice());
    }
    return Array.from(lines.values());
}

// ---------------------------------------------------------------- entries and overlays

const LIST_PAGE = 9;

/** A reference list on page LIST_PAGE, entry k's box 30 points below entry k - 1's. Labels
 *  read from the text ("[3] ...", "(3) ...", "3. ..."); `noPos`: entries without boxes. */
function list(texts: string[], opts: { labelKind?: WvCfEntry["labelKind"]; noPos?: number[] } = {}): WvCfEntry[] {
    return texts.map((text, k) => {
        const lab = /^(\[\d+\]|\(\d+\)|\d+\.|\d+)(?=\s)/.exec(text);
        const e: WvCfEntry = { text, rects: opts.noPos && opts.noPos.includes(k) ? [] : [[LIST_PAGE, 50, 700 - 30 * k, 500, 710 - 30 * k]] };
        if (lab) e.label = lab[1];
        if (opts.labelKind) e.labelKind = opts.labelKind;
        return e;
    });
}

/** A hyperref destination on entry k (the point just above its first line). */
function destOf(k: number): { pageIndex: number; rects: number[][] } {
    return { pageIndex: LIST_PAGE, rects: [[55, 712 - 30 * k, 55, 712 - 30 * k]] };
}

function citation(rects: number[][], refTexts: string[]): WvCfOverlay {
    return { type: "citation", source: "sdt", rects, refTexts };
}

function link(rects: number[][], dest: { pageIndex: number; rects: number[][] }, source = "annotation"): WvCfOverlay {
    return { type: "internal-link", source, rects, dest };
}

/** Index of the entry whose text starts with `head`. */
function ix(es: WvCfEntry[], head: string): number {
    const i = es.findIndex((e) => e.text.startsWith(head));
    if (i < 0) throw new Error("no entry " + head);
    return i;
}

/** The additions as [text, entry indexes]. */
function adds(r: WvCfResult): Array<[string, number[]]> {
    return r.add.map((a: WvCfAdd) => [a.text, a.entryIndexes]);
}

function run(lines: string[], es: WvCfEntry[], ovs: WvCfOverlay[] = [], opts: { zotero?: WvCfZoteroForms; flow?: Record<number, string>; targets?: WvCfTargets; pageIndex?: number } = {}) {
    const chars = page(lines, opts.flow);
    const doc: WvCfDoc = wvCfPrepare(es, wvCfStyle(es, opts.zotero));
    const res = wvCfMatchPage({ pageIndex: opts.pageIndex ?? 1, chars }, doc, ovs, opts.targets);
    return { chars, doc, res };
}

// ---------------------------------------------------------------- the reference lists of the cases

const BK = list([
    "Bildingram, J. 1999 Surface tension-driven flow in a slender wedge. IMA J. Appl. Maths 63, 1–18.",
    "Bildingram, J. & Kirn, A. C. 1995 The interaction of a moving fluid/fluid interface with a flat plate. J. Fluid Mech. 296, 325–351.",
    "Decorn, S. P. & Kirn, A. C. 2001 Shear-driven flow in a corner. Q. J. Mech. Appl. Maths 54, 1–20.",
    "Duchemin, L., Eggers, J. & Josserand, C. 2003 Inviscid coalescence of drops. J. Fluid Mech. 487, 167–178.",
    "Kelvor, J. B. & Mikvas, M. J. 1983 Surface tension driven flows. SIAM J. Appl. Maths 43, 268–277.",
    "Kelvor, J. B., Milovski, P. A. & Vanden-Brolck, J.-M. 2000 Merging and wetting driven by surface tension. Eur. J. Mech. B 19, 491–502.",
    "Kelvor, J. B., Milovski, P. A. & Vanden-Brolck, J.-M. 2002 Breaking and merging of liquid sheets and filaments. J. Engng Maths 42, 283–290.",
    "Kirn, A. C. 1991 Moving contact lines in slender fluid wedges. Q. J. Mech. Appl. Maths 44, 173–192.",
    "Kirn, A. C., Bildingram, J. & Popkel, S. 1999 The early development of a free surface flow. Euro. J. Appl. Maths 10, 1–20.",
    "Larvie, J. B. 1990 Surface tension driven flow in a wedge. Q. J. Mech. Appl. Maths 43, 251–273.",
    "Larvie, J. B. & Kirn, A. C. 1991 Exponentially small corrections. Q. J. Mech. Appl. Maths 44, 1–20.",
    "Sielou, A. & Lisker, J. R. 2004 Self-similar recoil of inviscid drops. Phys. Fluids 16, 1379–1394.",
]);

const SIAM = list([
    "[1] J. Bildingram, Surface tension-driven flow in a slender wedge, IMA J. Appl. Math., 63 (1999), pp. 1–18.",
    "[2] J. B. Kelvor and M. J. Mikvas, Surface tension driven flows, SIAM J. Appl. Math., 43 (1983), pp. 268–277.",
    "[3] J. B. Kelvor, P. A. Milovski, and J.-M. Vanden-Brolck, Merging and wetting driven by surface tension, Eur. J. Mech. B Fluids, 19 (2000), pp. 491–502.",
    "[4] A. C. Kirn, Moving contact lines in slender fluid wedges, Quart. J. Mech. Appl. Math., 44 (1991), pp. 173–192.",
    "[5] A. C. Kirn, J. Bildingram, and S. R. Ondo, Eds., Differential Equations, Cambridge University Press, 2003.",
    "[6] J. B. Larvie, Surface tension driven flow in a wedge, Quart. J. Mech. Appl. Math., 43 (1990), pp. 251–273.",
    "[7] J. B. Larvie and A. C. Kirn, Exponentially small corrections, Quart. J. Mech. Appl. Math., 47 (1994), pp. 1–20.",
    "[8] A. Sielou and J. R. Lisker, Self-similar recoil of inviscid drops, Phys. Fluids, 16 (2004), pp. 1379–1394.",
]);

const JFM2 = list([
    "Couder, Y., Fort, E., Gautier, C.-H. & Boudaoud, A. 2005 From bouncing to floating. Phys. Rev. Lett. 94, 177801.",
    "Debrégeas, G., de Gennes, P.-G. & Brochard-Wyart, F. 1998 The life and death of bare viscous bubbles. Science 279, 1704–1707.",
    "deMello, A. J. 2006 Control and detection of chemical reactions in microfluidic systems. Nature 442, 394–402.",
    "Dorbolo, S., Caps, H. & Vandewalle, N. 2003 Fluid instabilities in the birth and death of antibubbles. New J. Phys. 5, 161.",
    "Driscoll, M. M. & Nagel, S. R. 2011 Ultrafast interference imaging of air in splashing dynamics. Phys. Rev. Lett. 107, 154502.",
    "Eggers, J. 1997 Nonlinear dynamics and breakup of free-surface flows. Rev. Mod. Phys. 69, 865–929.",
    "Etoh, T. G., Takehara, K., Okinaka, T., Takano, Y., Ruckelshausen, A. & Poggemann, D. 2003 Development of high-speed video cameras. Proc. SPIE 4183, 36–47.",
    "Hicks, P. D. & Purvis, R. 2010 Air cushioning and bubble entrapment in three-dimensional droplet impacts. J. Fluid Mech. 649, 135–163.",
    "Hopper, R. W. 1993 Coalescence of two viscous cylinders by capillarity. J. Am. Ceram. Soc. 76, 2947–2952.",
    "Kolinski, J. M., Rubinstein, S. M., Mandre, S., Brenner, M. P., Weitz, D. A. & Mahadevan, L. 2012 Skating on a film of air. Phys. Rev. Lett. 108, 074503.",
    "Korobkin, A. A., Ellis, A. S. & Smith, F. T. 2008 Trapping of air in impact between a body and shallow water. J. Fluid Mech. 611, 365–394.",
    "Liow, J.-L. & Cole, D. E. 2007 Bubble entrapment mechanisms during the impact of a water drop. In 16th Australasian Fluid Mech. Conf.",
    "Mani, M., Mandre, S. & Brenner, M. P. 2010 Events before droplet splashing on a solid surface. J. Fluid Mech. 647, 163–185.",
    "Scheid, B., Zawala, J. & Dorbolo, S. 2014 Gas dissolution in antibubble dynamics. Soft Matt. 10, 7096–7102.",
    "Thoranel, M.-J. & Thoroddsen, S. T. 2013 Contraction of an air disk caught between two different liquids. Phys. Rev. E 88, 061001.",
    "Thoroddsen, S. T., Etoh, T. G. & Takehara, K. 2003 Air entrapment under an impacting drop. J. Fluid Mech. 478, 125–134.",
    "Thoroddsen, S. T., Etoh, T. G. & Takehara, K. 2008 High-speed imaging of drops and bubbles. Annu. Rev. Fluid Mech. 40, 257–285.",
    "Tran, T., Staat, H. J. J., Prosperetti, A., Sun, C. & Lohse, D. 2013 Drop impact on superheated surfaces. Phys. Rev. Lett. 108, 036101.",
    "van der Veen, R. C. A., Tran, T., Lohse, D. & Sun, C. 2012 Direct measurements of air layer profiles. Phys. Rev. E 85, 026315.",
    "Villermaux, E. & Bossa, B. 2009 Single-drop fragmentation determines size distribution of raindrops. Nature Phys. 5, 697–702.",
    "Williams, M. B. 1973 Nonlinear damping of plasma waves. J. Plasma Phys. 9, 53–61.",
    "Yarin, A. L. 2006 Drop impact dynamics: splashing, spreading, receding, bouncing. Annu. Rev. Fluid Mech. 38, 159–192.",
    "Zhang, Q. & Thoroddsen, S. T. 2008 Impact of a drop on a pool. J. Fluid Mech. 600, 1–20.",
]);

// ---------------------------------------------------------------- style

describe("cite-find: the document's citation style, decided once", function () {
    it("a list labelled [n] cites in brackets, never by superscripts", function () {
        const s = wvCfStyle(SIAM, { raised: 9, square: 0 });
        expect(s.numbered).to.equal(true);
        expect(s.kind).to.equal("bracket");
        expect(s.brackets).to.equal(true);
        expect(s.superscript).to.equal(false);
        expect(s.authorYear).to.equal(false);
    });
    it("a list without labels, its entries with years, is author-year", function () {
        const s = wvCfStyle(BK);
        expect(s.kind).to.equal("author-year");
        expect(s.authorYear).to.equal(true);
        expect(s.numbered).to.equal(false);
    });
    it("superscripts only with Zotero's own raised citations over the whole document (D3, strict)", function () {
        const es = list(["1 A. Smith, J. Fluid Mech. 1 (2001) 1.", "2 B. Jones, J. Fluid Mech. 2 (2002) 2.", "3 C. Brown, J. Fluid Mech. 3 (2003) 3."], { labelKind: "glued" });
        expect(wvCfStyle(es).superscript).to.equal(false);
        expect(wvCfStyle(es, { raised: 2, square: 0 }).superscript).to.equal(false);
        expect(wvCfStyle(es, { raised: 5, square: 1 }).superscript).to.equal(true);
        expect(wvCfStyle(es, { raised: 5, square: 1 }).kind).to.equal("superscript");
    });
    it("Zotero's places over the whole document, counted by how they are drawn (wvCfZoteroForms)", function () {
        const place = (form: WvRefCite["form"]): WvRefCite => ({ page: 3, label: "4", rects: [[3, 0, 0, 1, 1]], pre: "", cite: "2", post: "", form });
        const es = list(["1 A. Smith, J. Fluid Mech. 1 (2001) 1.", "2 B. Jones, J. Fluid Mech. 2 (2002) 2.", "3 C. Brown, J. Fluid Mech. 3 (2003) 3."], { labelKind: "glued" });
        es[0].cites = [place("raised"), place("raised"), place("")];
        es[1].cites = [place("raised"), place("square")];
        es[2].cites = [place("raised"), place("round"), place(undefined)];
        const forms = wvCfZoteroForms(es);
        expect(forms).to.deep.equal({ raised: 4, square: 1, round: 1, plain: 0 });
        expect(wvCfStyle(es, forms).superscript).to.equal(true);
        expect(wvCfZoteroForms(list(["1 A. Smith, J. Fluid Mech. 1 (2001) 1."]))).to.deep.equal({ raised: 0, square: 0, round: 0, plain: 0 });
    });
    it("a list labelled (n) may cite (n)", function () {
        const es = list(["(1) A. Smith, J. Fluid Mech. 1 (2001) 1.", "(2) B. Jones, J. Fluid Mech. 2 (2002) 2."]);
        const s = wvCfStyle(es);
        expect(s.parens).to.equal(true);
        expect(s.kind).to.equal("paren");
    });
    it("mixed labels: the kind most have; a stray label opens no \"n)\" reading; more square than raised", function () {
        const L = (labels: string[]): WvCfEntry[] => labels.map((label, k) => ({ text: label + " A. Name, J. Jars " + (k + 1) + " (2001) 1.", label, rects: [[9, 50, 100, 400, 110]] }));
        expect(wvCfStyle(L(["1.", "[2]", "[3]", "[4]", "(5)"])).labelKind).to.equal("bracket");
        expect([wvCfStyle(L(["1.", "2."])).labelKind, wvCfStyle(L(["1", "2"])).labelKind]).to.deep.equal(["dot", "bare"]);
        expect(wvCfStyle(L(["(1)", "(2)", "(3)", "4.", "5."])).closeParen).to.equal(false);
        expect(wvCfStyle(L(["(1)", "(2)", "(3)", "4)"])).closeParen).to.equal(false);
        expect(wvCfStyle(L(["1.", "2.", "3."]), { raised: 5, square: 9 }).superscript).to.equal(false);
    });
    it("a label \"(1).\"; more round than raised; round labels, a raised style only when most citations are raised", function () {
        const L = (labels: string[]): WvCfEntry[] => labels.map((label, k) => ({ text: label + " A. Name, J. Jars " + (k + 1) + " (2001) 1.", label, rects: [[9, 50, 100, 400, 110]] }));
        expect(wvCfStyle(L(["(1).", "(2).", "(3)."])).labelKind).to.equal("paren");
        expect(wvCfStyle(L(["1.", "2.", "3."]), { raised: 5, round: 9 }).superscript).to.equal(false);
        // (The list "(1)" of many chemistry journals, cited by raised numbers: B6, 2026-12-26.)
        const round = (z?: WvCfZoteroForms) => { const s = wvCfStyle(L(["(1)", "(2)", "(3)"]), z); return [s.superscript, s.parens]; };
        expect(round({ raised: 9 })).to.deep.equal([true, false]);
        for (const z of [undefined, { raised: 1 }, { raised: 5, round: 9 }, { raised: 5, square: 9 }]) expect(round(z), JSON.stringify(z)).to.deep.equal([false, true]);
    });
});

// ---------------------------------------------------------------- case 1

describe("cite-find: a numbered list with works read from endnotes after it (endnotes140)", function () {
    it("stays numbered, however many the endnotes add", function () {
        const list: WvCfEntry[] = [1, 2, 3].map((n) => ({ text: "[" + n + "] A. Author, Title " + n + " (2001).", label: "[" + n + "]", rects: [[9, 50, 100, 400, 110]] }));
        const notes: WvCfEntry[] = [1, 2, 3, 4, 5].map((n) => ({ text: "B. Other, Book " + n + " (London: Reed, 2002).", rects: [[n, 50, 100, 400, 110]], endnote: true }));
        expect(wvCfStyle(list.concat(notes)).kind).to.equal("bracket");
    });
});

describe("cite-find: case 1, a paper of 2005 (JFM, author-year, no links)", function () {
    const lines = [
        "the singular dynamics of the contact line. Following Kelvor &",
        "Mikvas (1983), several studies examined this problem: see",
        "Larvie (1990), Larvie & Kirn (1991), Kirn (1991),",
        "Bildingram & Kirn (1995), Kirn, Bildingram & Popkel (1999),",
        "Bildingram (1999), Decorn & Kirn (2001), Kelvor, Milovski &",
        "Vanden-Brolck (2000, 2002) and Sielou & Lisker (2004). Coalescence",
        "is singular (Duchemin, Eggers & Josserand 2003).",
    ];
    it("finds every citation of the series, each with its one entry", function () {
        const { res } = run(lines, BK);
        expect(adds(res)).to.deep.equal([
            ["Kelvor & Mikvas (1983)", [ix(BK, "Kelvor, J. B. & Mikvas")]],
            ["Larvie (1990)", [ix(BK, "Larvie, J. B. 1990")]],
            ["Larvie & Kirn (1991)", [ix(BK, "Larvie, J. B. & Kirn")]],
            ["Kirn (1991)", [ix(BK, "Kirn, A. C. 1991")]],
            ["Bildingram & Kirn (1995)", [ix(BK, "Bildingram, J. & Kirn")]],
            ["Kirn, Bildingram & Popkel (1999)", [ix(BK, "Kirn, A. C., Bildingram")]],
            ["Bildingram (1999)", [ix(BK, "Bildingram, J. 1999")]],
            ["Decorn & Kirn (2001)", [ix(BK, "Decorn")]],
            ["Kelvor, Milovski & Vanden-Brolck (2000", [ix(BK, "Kelvor, J. B., Milovski, P. A. & Vanden-Brolck, J.-M. 2000")]],
            ["2002)", [ix(BK, "Kelvor, J. B., Milovski, P. A. & Vanden-Brolck, J.-M. 2002")]],
            ["Sielou & Lisker (2004)", [ix(BK, "Sielou")]],
            ["Duchemin, Eggers & Josserand 2003", [ix(BK, "Duchemin")]],
        ]);
        expect(res.hide).to.deep.equal([]);
    });
    it("a citation split by a line break is one area of two rects (\"Kelvor &\" / \"Mikvas (1983)\")", function () {
        const { res, chars } = run(lines, BK);
        const a = res.add[0];
        expect(a.rects).to.have.length(2);
        expect(a.rects[0][1]).to.be.greaterThan(a.rects[1][1]);
        expect(a.kind).to.equal("citation");
        expect(a.charIndex).to.equal(plain(chars).at[plain(chars).s.indexOf("Kelvor")]);
        // "Following" is no author: the area starts at "Kelvor".
        expect(a.rects[0][0]).to.be.closeTo(box(chars, "Kelvor &")[0][0], 0.01);
    });
    it("the additions are in reading order", function () {
        const { res } = run(lines, BK);
        const at = res.add.map((a) => a.charIndex);
        expect(at).to.have.length(12);
        expect(at).to.deep.equal(at.slice().sort((p, q) => p - q));
    });
});

// ---------------------------------------------------------------- case 2

describe("cite-find: case 2, a paper of 2005 (SIAM, numbered [n])", function () {
    const lines = [
        "Kelvor and Mikvas [2] showed that the tip moves as {m:t}^{2/3} for small",
        "times. Later work [3], [4], [5], [6], [7] considered the time {m:t}_{1} at which",
        "the speed scales as {m:t}^{1/2}, as in [1]. See also [8] and [4].",
    ];
    it("hides Zotero's three false citations (\"2/\", \"t1\", \"/2\") and adds every real one", function () {
        const chars = page(lines);
        const ovs = [
            citation(box(chars, "2/3", "2/"), [SIAM[1].text]),
            citation(box(chars, "t1"), [SIAM[0].text]),
            citation(box(chars, "1/2", "/2"), [SIAM[1].text]),
        ];
        const doc = wvCfPrepare(SIAM, wvCfStyle(SIAM));
        const res = wvCfMatchPage({ pageIndex: 0, chars }, doc, ovs);
        expect(res.hide).to.deep.equal([0, 1, 2]);
        expect(adds(res)).to.deep.equal([
            ["[2]", [1]], ["[3]", [2]], ["[4]", [3]], ["[5]", [4]], ["[6]", [5]], ["[7]", [6]], ["[1]", [0]], ["[8]", [7]], ["[4]", [3]],
        ]);
        expect(res.add.every((a) => a.rects.length === 1)).to.equal(true);
    });
    it("t^{2/3} adds nothing, the citation beside it is added", function () {
        const { res } = run(["the tip moves as {m:t}^{2/3} for small times [2]"], SIAM);
        expect(adds(res)).to.deep.equal([["[2]", [1]]]);
    });
    it("a Zotero citation with the name only (\"Hand et al.\") is never hidden (B7), and a real one of Zotero's is not added twice", function () {
        const chars = page(["as Hand et al. [7] and Larvie [6] showed"]);
        const ovs = [citation(box(chars, "Hand et al."), [SIAM[6].text]), citation(box(chars, "[6]"), [SIAM[5].text])];
        const res = wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(SIAM, wvCfStyle(SIAM)), ovs);
        expect(res.hide).to.deep.equal([]);
        expect(adds(res)).to.deep.equal([["[7]", [6]]]);
    });
    it("a Zotero citation whose digits name none of its references is hidden (rule c)", function () {
        const chars = page(["the values listed in [5] and the run 3 shown"]);
        const ovs = [citation(box(chars, "run 3", "3"), [SIAM[0].text])];
        const res = wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(SIAM, wvCfStyle(SIAM)), ovs);
        expect(res.hide).to.deep.equal([0]);
        expect(adds(res)).to.deep.equal([["[5]", [4]]]);
    });
    it("a raised number in a paper whose list says \"3.\" stays; so do the dash of \"[3 – 5]\", two names before a number, a PDF link on a word", function () {
        const hide = (es: WvCfEntry[], line: string, on: Array<[string, string, number]>) => {
            const chars = page([line]);
            return wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es), on.map(([ctx, part, k]) => citation(box(chars, ctx, part), [es[k].text]))).hide;
        };
        const dots = list(["1. A. Smith, J. Jars 1 (2001) 1.", "2. B. Jones, J. Jars 2 (2002) 2.", "3. C. Brown, J. Jars 3 (2003) 3."]);
        expect(hide(dots, "as many authors saw^{3} in jars", [["saw3", "3", 2]])).to.deep.equal([]);
        expect(hide(SIAM, "as in [3 – 5] here", [["[3 – 5]", "3", 2], ["[3 – 5]", "–", 3], ["[3 – 5]", "5", 4]])).to.deep.equal([]);
        expect(hide(SIAM, "as Hand and Mikvas [7] showed", [["Hand", "Hand", 6]])).to.deep.equal([]);
        const chars = page(["see the Appendix here"]);
        expect(wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(SIAM), [link(box(chars, "Appendix"), destOf(0))]).hide).to.deep.equal([]);
    });
});

// ---------------------------------------------------------------- cases 3, 4

describe("cite-find: case 3, Beilharz et al. 2015 (hyperref, links on the years)", function () {
    it("\"(Thoroddsen, Etoh & Takehara 2003; Liow & Cole 2007)\": two citations", function () {
        const chars = page(["an air disc is entrapped (Thoroddsen, Etoh & Takehara 2003; Liow & Cole 2007)."]);
        const ovs = [
            link(box(chars, "2003;", "2003"), destOf(ix(JFM2, "Thoroddsen, S. T., Etoh, T. G. & Takehara, K. 2003"))),
            link(box(chars, "2007"), destOf(ix(JFM2, "Liow"))),
        ];
        const res = wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(JFM2, wvCfStyle(JFM2)), ovs);
        expect(adds(res)).to.deep.equal([
            ["Thoroddsen, Etoh & Takehara 2003", [ix(JFM2, "Thoroddsen, S. T., Etoh, T. G. & Takehara, K. 2003")]],
            ["Liow & Cole 2007", [ix(JFM2, "Liow")]],
        ]);
        expect(res.add.map((a) => a.anchor)).to.deep.equal(["link", "link"]);
    });
});

describe("cite-find: case 4, Bartolo, Josserand & Bonn 2006 (PRL, [n])", function () {
    it("\"[1]\", \"[2]\", \"[3]\" on the first page", function () {
        const es = list([
            "[1] A. M. Worthington, A Study of Splashes (Longmans, London, 1908).",
            "[2] R. Rioboo, M. Marengo, and C. Tropea, Exp. Fluids 33, 112 (2002).",
            "[3] L. Xu, W. W. Zhang, and S. R. Nagel, Phys. Rev. Lett. 94, 184505 (2005).",
        ]);
        const { res } = run(["Drop impact has been studied for over a century [1]. The splash [2]", "and its threshold [3] depend on the air."], es);
        expect(adds(res)).to.deep.equal([["[1]", [0]], ["[2]", [1]], ["[3]", [2]]]);
    });
});

// ---------------------------------------------------------------- cases 5, 6

describe("cite-find: case 5, Jian, Deng & Thoranel 2020 (names black, only the year a link)", function () {
    const lines = [
        "bouncing on a thin film (Couder et al. 2005; Thoranel & Thoroddsen 2013;",
        "Tran et al. 2013) or a bath (Dorbolo, Caps &",
        "Vandewalle 2003; Scheid, Zawala & Dorbolo 2014; Debrégeas, de Gennes &",
        "Brochard-Wyart 1998).",
    ];
    function ovsOf(chars: WvCfChar[]): WvCfOverlay[] {
        return [
            citation(box(chars, "Couder et al. 2005"), [JFM2[ix(JFM2, "Couder")].text]),
            citation(box(chars, "Tran et al. 2013"), [JFM2[ix(JFM2, "Tran")].text]),
            link(box(chars, "2013;"), destOf(ix(JFM2, "Thoranel, M.-J."))),
            link(box(chars, "2003;"), destOf(ix(JFM2, "Dorbolo"))),
            link(box(chars, "2014;"), destOf(ix(JFM2, "Scheid"))),
            link(box(chars, "1998)"), destOf(ix(JFM2, "Debrégeas"))),
        ];
    }
    it("finds exactly the four Zotero missed, and none it found", function () {
        const chars = page(lines);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(JFM2, wvCfStyle(JFM2)), ovsOf(chars));
        expect(adds(res)).to.deep.equal([
            ["Thoranel & Thoroddsen 2013", [ix(JFM2, "Thoranel, M.-J.")]],
            ["Dorbolo, Caps & Vandewalle 2003", [ix(JFM2, "Dorbolo")]],
            ["Scheid, Zawala & Dorbolo 2014", [ix(JFM2, "Scheid")]],
            ["Debrégeas, de Gennes & Brochard-Wyart 1998", [ix(JFM2, "Debrégeas")]],
        ]);
        expect(res.hide).to.deep.equal([]);
        expect(res.add[1].rects).to.have.length(2);
    });
    it("the text alone finds them too (the links only raise confidence)", function () {
        const chars = page(lines);
        const ovs = ovsOf(chars).filter((o) => o.type === "citation");
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(JFM2, wvCfStyle(JFM2)), ovs);
        expect(res.add.map((a) => a.text)).to.deep.equal(["Thoranel & Thoroddsen 2013", "Dorbolo, Caps & Vandewalle 2003", "Scheid, Zawala & Dorbolo 2014", "Debrégeas, de Gennes & Brochard-Wyart 1998"]);
        expect(res.add.every((a) => a.anchor === "text")).to.equal(true);
    });
    it("a year link whose entry the names disagree with adds nothing", function () {
        const chars = page(["as in (Scheid, Zawala & Dorbolo 2014) here"]);
        const ovs = [link(box(chars, "2014"), destOf(ix(JFM2, "Hopper")))];
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(JFM2, wvCfStyle(JFM2)), ovs);
        // The text still finds its entry; the link names another: the text's answer stands.
        expect(adds(res)).to.deep.equal([["Scheid, Zawala & Dorbolo 2014", [ix(JFM2, "Scheid")]]]);
        expect(res.add[0].anchor).to.equal("text");
    });
});

describe("cite-find: case 6, Zhang, Thoranel, Thoroddsen & Taborek 2015 p. 210", function () {
    it("the five black-named citations, not the neighbours Zotero found", function () {
        const lines = [
            "a liquid thread pinches off (Williams 1973) and drops form (Eggers 1997;",
            "Yarin 2006). In microfluidics (deMello 2006) and in high-speed imaging",
            "(Thoroddsen, Etoh & Takehara 2008), as for coalescence (Hopper 1993;",
            "Villermaux & Bossa 2009).",
        ];
        const chars = page(lines);
        const ovs = [
            citation(box(chars, "Eggers 1997"), [JFM2[ix(JFM2, "Eggers")].text]),
            citation(box(chars, "Villermaux & Bossa 2009"), [JFM2[ix(JFM2, "Villermaux")].text]),
            link(box(chars, "1973"), destOf(ix(JFM2, "Williams"))),
            link(box(chars, "2006)", "2006"), destOf(ix(JFM2, "Yarin"))),
            link(box(chars, "deMello 2006", "2006"), destOf(ix(JFM2, "deMello"))),
            link(box(chars, "2008"), destOf(ix(JFM2, "Thoroddsen, S. T., Etoh, T. G. & Takehara, K. 2008"))),
            link(box(chars, "1993"), destOf(ix(JFM2, "Hopper"))),
        ];
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(JFM2, wvCfStyle(JFM2)), ovs);
        expect(adds(res)).to.deep.equal([
            ["Williams 1973", [ix(JFM2, "Williams")]],
            ["Yarin 2006", [ix(JFM2, "Yarin")]],
            ["deMello 2006", [ix(JFM2, "deMello")]],
            ["Thoroddsen, Etoh & Takehara 2008", [ix(JFM2, "Thoroddsen, S. T., Etoh, T. G. & Takehara, K. 2008")]],
            ["Hopper 1993", [ix(JFM2, "Hopper")]],
        ]);
    });
});

// ---------------------------------------------------------------- case 7

describe("cite-find: case 7, figure / equation / section references", function () {
    const lines = [
        "as seen in Figure 4(a), the sheet breaks; figure 4, however, shows",
        "the rim (figures 2 and 4b). The neck in figure 7 grows (see figure 7 of",
        "Zhang & Thoroddsen 2008), as in Figure 3(b) and §5.2; see also §5.1.",
    ];
    const FIG = (n: number) => ({ pageIndex: 3 + n, rects: [[60, 300, 60, 300]] });
    function ovsOf(chars: WvCfChar[]): WvCfOverlay[] {
        return [
            link(box(chars, "Figure 4(a)", "4"), FIG(4)),
            link(box(chars, "figure 4,", "4"), FIG(4)),
            link(box(chars, "figures 2 and 4b", "2"), FIG(2)),
            link(box(chars, "figures 2 and 4b", "4b"), FIG(4)),
            link(box(chars, "figure 7"), FIG(7)),
            link(box(chars, "Figure 3(b)", "3"), FIG(3)),
            link(box(chars, "§5.2", "5.2"), { pageIndex: 20, rects: [[50, 600, 50, 600]] }),
            link(box(chars, "§5.1", "5.1"), { pageIndex: 19, rects: [[50, 600, 50, 600]] }),
        ];
    }
    it("a Roman number under the PDF's own link keeps that link's target; \"Table IV\" beside it has none", function () {
        const chars = page(["as Table II lists, and Table IV, for each of the drops we have seen here"]);
        const res = wvCfMatchPage({ pageIndex: 6, chars }, wvCfPrepare(SIAM, wvCfStyle(SIAM)), [link(box(chars, "Table II lists", "II"), FIG(2))]);
        expect(res.refs.map((r) => [r.text, r.number, r.linkIndex, r.target && r.target.pageIndex])).to.deep.equal([["Table II", "II", 0, 5]]);
        expect((res.pending || []).map((r) => r.text)).to.deep.equal(["Table IV"]);
    });
    it("a link on the number only: the area takes the whole reference; a whole link stays as it is", function () {
        const chars = page(lines);
        const res = wvCfMatchPage({ pageIndex: 6, chars }, wvCfPrepare(JFM2, wvCfStyle(JFM2)), ovsOf(chars));
        expect(res.refs.map((r) => [r.kind, r.text, r.number, r.linkIndex])).to.deep.equal([
            ["figure", "Figure 4(a)", "4", 0],
            ["figure", "figure 4", "4", 1],
            ["figure", "figures 2", "2", 2],
            // "4b" of "figures 2 and 4b" is its own area already: its link covers all of it, as
            // "figure 7"'s does (nothing to add); "2" takes the word "figures".
            ["figure", "Figure 3(b)", "3", 5],
            ["section", "§5.2", "5.2", 6],
            ["section", "§5.1", "5.1", 7],
        ]);
        // ... and the citation of the same sentence ("see figure 7 of Zhang & Thoroddsen 2008").
        expect(adds(res)).to.deep.equal([["Zhang & Thoroddsen 2008", [ix(JFM2, "Zhang")]]]);
    });
    it("a list's later number takes its panel letter when the link covers the number alone", function () {
        const chars = page(["the rim (figures 2 and 4b) grows"]);
        const ovs = [link(box(chars, "figures 2", "2"), FIG(2)), link(box(chars, "4b", "4"), FIG(4))];
        const res = wvCfMatchPage({ pageIndex: 6, chars }, wvCfPrepare(JFM2, wvCfStyle(JFM2)), ovs);
        expect(res.refs.map((r) => [r.text, r.number, r.linkIndex, r.target && r.target.pageIndex])).to.deep.equal([
            ["figures 2", "2", 0, 5], ["4b", "4", 1, 7],
        ]);
    });
    it("no link at all: Weavero finds the caption, the equation's number, the section", function () {
        const capPage = page(["Figure 3. Sketch of the set-up and of the jet.", "Table 1. Fluid properties.", "{m:u} = {m:v} + {m:w}\t(2)", "{m:p} = 0\t(3)"]);
        const targets = wvCfFindTargets([{ pageIndex: 4, chars: capPage }], { sections: [{ title: "5.2. Jets", pageIndex: 12, rects: [[50, 400, 200, 410]] }] });
        expect(targets.figure.get("3")).to.deep.include({ pageIndex: 4 });
        expect(targets.table.get("1")).to.deep.include({ pageIndex: 4 });
        expect(targets.equation.get("2")).to.deep.include({ pageIndex: 4 });
        expect(targets.section.get("5.2")).to.deep.include({ pageIndex: 12 });
        const { res } = run(["The jet is shown in Figure 3 and the pressure follows Eq. (2) and", "equation (3), as Table 1 lists; see section 5.2 and Figure 9."], JFM2, [], { targets });
        expect(res.refs.map((r) => [r.kind, r.text, r.number, r.target && r.target.pageIndex])).to.deep.equal([
            ["figure", "Figure 3", "3", 4],
            ["equation", "Eq. (2)", "2", 4],
            ["equation", "equation (3)", "3", 4],
            ["table", "Table 1", "1", 4],
            ["section", "section 5.2", "5.2", 12],
        ]);
        expect(res.add).to.deep.equal([]);
    });
    it("a lettered section, \"Section A.1\", meets the outline's; a small letter after the word is no section's", function () {
        const at = (title: string, pageIndex: number) => ({ title, pageIndex, rects: [[50, 400, 200, 410]] });
        const targets = wvCfFindTargets([], { sections: [at("2.1 Methods", 3), at("A.1 Proofs", 7), at("A.2. Tables", 8)] });
        const { res } = run(["as shown in Section 2.1 and in Section A.1, then in Sections A.1 and A.2 of", "this paper; in section a.1 and in section a drop is at rest."], JFM2, [], { targets });
        expect(res.refs.map((r) => [r.text, r.number, r.target && r.target.pageIndex])).to.deep.equal([
            ["Section 2.1", "2.1", 3], ["Section A.1", "A.1", 7], ["Sections A.1", "A.1", 7], ["A.2", "A.2", 8],
        ]);
    });
    it("two captions with one number: no target (one target, or nothing)", function () {
        const p = page(["Figure 3. Sketch.", "Figure 3. Again."]);
        expect(wvCfFindTargets([{ pageIndex: 4, chars: p }]).figure.get("3")).to.equal(null);
    });
    it("a caption itself is no reference", function () {
        const capPage = page(["Figure 3. Sketch of the set-up, as in figure 2."]);
        const targets = wvCfFindTargets([{ pageIndex: 2, chars: page(["Figure 2. A drop."]) }]);
        const res = wvCfMatchPage({ pageIndex: 4, chars: capPage }, wvCfPrepare(JFM2, wvCfStyle(JFM2)), [], targets);
        expect(res.refs.map((r) => r.text)).to.deep.equal(["figure 2"]);
    });
    it("a skipped character before the number; a caption beside the line above, or under a short one; a link Weavero added is no link of the PDF", function () {
        const c1 = page(["as in Fig. * 3 here"]);
        c1.find((x) => x.c === "*")!.flowClass = "excluded";
        expect(wvCfMatchPage({ pageIndex: 1, chars: c1 }, wvCfPrepare(SIAM), []).pending.map((r) => r.text)).to.deep.equal(["Fig. 3"]);
        const cap = page(["and the drop then hits the pool", "Figure 3. Sketch of the set-up."]);
        for (const c of cap.slice(cap.findIndex((x) => x.c === "F"))) c.rect = [c.rect[0] + 300, c.rect[1], c.rect[2] + 300, c.rect[3]];
        expect(wvCfPageTargets({ pageIndex: 1, chars: cap }).map((f) => f.key)).to.deep.equal(["3"]);
        expect(wvCfPageTargets({ pageIndex: 1, chars: page(["the pool", "Figure 3. Sketch of the set-up."]) }).map((f) => f.key)).to.deep.equal(["3"]);
        const c2 = page(["as shown in Fig. 3 here"]);
        const r2 = wvCfMatchPage({ pageIndex: 1, chars: c2 }, wvCfPrepare(SIAM), [{ ...link(box(c2, "Fig. 3", "3"), destOf(0)), added: true }]);
        expect([r2.refs, r2.pending.map((r) => r.text)]).to.deep.equal([[], ["Fig. 3"]]);
    });
});

// ---------------------------------------------------------------- case 8

describe("cite-find: case 8, Thoranel et al. 2013 p. 234 (blue years are no links)", function () {
    it("the seven citations Zotero missed, by the text alone", function () {
        const lines = [
            "impact on a liquid pool (Yarin 2006; Thoroddsen, Etoh & Takehara 2003;",
            "Liow & Cole 2007), and on solids (Korobkin, Ellis & Smith 2008; Hicks &",
            "Purvis 2010; Mani, Mandre & Brenner 2010; Driscoll & Nagel 2011).",
            "Ultra-high-speed video (Etoh et al. 2003; Thoroddsen, Etoh & Takehara",
            "2008) reveals the film (Kolinski et al. 2012; van der Veen et al. 2012).",
        ];
        const chars = page(lines);
        // Zotero's own, across the line break: "Thoroddsen, Etoh & Takehara" (the second one) + "2008".
        const t08 = box(chars, "Thoroddsen, Etoh & Takehara", undefined, 1).concat(box(chars, "2008)", "2008"));
        const ovs = [
            citation(box(chars, "Etoh et al. 2003"), [JFM2[ix(JFM2, "Etoh")].text]),
            citation(t08, [JFM2[ix(JFM2, "Thoroddsen, S. T., Etoh, T. G. & Takehara, K. 2008")].text]),
            citation(box(chars, "Kolinski et al. 2012"), [JFM2[ix(JFM2, "Kolinski")].text]),
            citation(box(chars, "van der Veen et al. 2012"), [JFM2[ix(JFM2, "van der Veen")].text]),
        ];
        const res = wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(JFM2, wvCfStyle(JFM2)), ovs);
        expect(adds(res)).to.deep.equal([
            ["Yarin 2006", [ix(JFM2, "Yarin")]],
            ["Thoroddsen, Etoh & Takehara 2003", [ix(JFM2, "Thoroddsen, S. T., Etoh, T. G. & Takehara, K. 2003")]],
            ["Liow & Cole 2007", [ix(JFM2, "Liow")]],
            ["Korobkin, Ellis & Smith 2008", [ix(JFM2, "Korobkin")]],
            ["Hicks & Purvis 2010", [ix(JFM2, "Hicks")]],
            ["Mani, Mandre & Brenner 2010", [ix(JFM2, "Mani")]],
            ["Driscoll & Nagel 2011", [ix(JFM2, "Driscoll")]],
        ]);
        expect(res.hide).to.deep.equal([]);
    });
    it("\"van der Veen et al. 2012\" and \"Kolinski et al. 2012\" match without Zotero too", function () {
        const { res } = run(["the film (Kolinski et al. 2012; van der Veen et al. 2012)."], JFM2);
        expect(adds(res)).to.deep.equal([
            ["Kolinski et al. 2012", [ix(JFM2, "Kolinski")]],
            ["van der Veen et al. 2012", [ix(JFM2, "van der Veen")]],
        ]);
    });
});

// ---------------------------------------------------------------- author-year: forms and negatives

describe("cite-find: author-year forms (B4, B5) and refusals", function () {
    const AY = list([
        "Bildingram, J. & Kirn, A. C. 1995a The interaction of a moving fluid/fluid interface with a flat plate. J. Fluid Mech. 296, 325–351.",
        "Bildingram, J. & Kirn, A. C. 1995b Surface tension driven flow outside a slender wedge. J. Fluid Mech. 296, 353–366.",
        "Castrejón-Pita, J. R., Castrejón-Pita, A. A., Hutchings, I. M. & Hoath, S. D. 2012 Coalescence of droplets. Phys. Rev. Lett. 108, 074506.",
        "Jones, C. & Brown, D. 2004 Two-author work. J. Fluid Mech. 500, 1–10.",
        "Kelvor, J. B. & Mikvas, M. J. 1983 Surface tension driven flows. SIAM J. Appl. Maths 43, 268–277.",
        "Larvie, J. B. 1990 Surface tension driven flow in a wedge. Q. J. Mech. Appl. Maths 43, 251–273.",
        "March, A. 2005 A paper by someone called March. J. Fluid Mech. 530, 1–10.",
        "Smith, A. 2004 First Smith. J. Fluid Mech. 501, 1–10.",
        "Smith, B. 2004 Second Smith. J. Fluid Mech. 502, 1–10.",
    ]);
    it("year letters: \"(Bildingram & Kirn 1995a,b)\" is both entries; \"1995b\" alone the second", function () {
        const { res } = run(["as shown (Bildingram & Kirn 1995a,b) and later (Bildingram & Kirn 1995b)."], AY);
        expect(adds(res)).to.deep.equal([
            ["Bildingram & Kirn 1995a,b", [0, 1]],
            ["Bildingram & Kirn 1995b", [1]],
        ]);
    });
    it("without a letter, two entries of the same names and year: nothing (D6)", function () {
        const { res } = run(["as shown by Bildingram & Kirn (1995) here and in Bildingram & Kirn (1995a)"], AY);
        expect(adds(res)).to.deep.equal([["Bildingram & Kirn (1995a)", [0]]]);
    });
    it("a locator after the year, a possessive, a sentence word before the name", function () {
        const { res } = run(["In Larvie (1990, p. 5) and in Larvie's (1990) model, as In Larvie (1990)."], AY);
        expect(adds(res)).to.deep.equal([
            ["Larvie (1990", [5]],
            ["Larvie's (1990)", [5]],
            ["Larvie (1990)", [5]],
        ]);
    });
    it("a name split by a line-end hyphen is read whole (\"Castrejón-\" / \"Pita et al. 2012\")", function () {
        const { res } = run(["coalescence (Castrejón-", "Pita et al. 2012) is fast"], AY);
        expect(adds(res)).to.deep.equal([["Castrejón-Pita et al. 2012", [2]]]);
        expect(res.add[0].rects).to.have.length(2);
    });
    it("two \"Smith 2004\" without letters: nothing by the text; a year link on one of them takes it", function () {
        const chars = page(["as found (Smith 2004) before"]);
        const doc = wvCfPrepare(AY, wvCfStyle(AY));
        expect(wvCfMatchPage({ pageIndex: 1, chars }, doc, []).add).to.deep.equal([]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc, [link(box(chars, "2004"), destOf(8))]);
        expect(adds(res)).to.deep.equal([["Smith 2004", [8]]]);
        expect(res.add[0].anchor).to.equal("link");
    });
    it("\"Jones et al. 2004\" against a two-author entry: nothing", function () {
        const { res } = run(["as found (Jones et al. 2004) before (Jones & Brown 2004)"], AY);
        expect(adds(res)).to.deep.equal([["Jones & Brown 2004", [3]]]);
    });
    it("the second author must agree too: \"Jones & Smith (2004)\" is not Jones & Brown 2004", function () {
        const { res } = run(["as Jones & Smith (2004) found, and then Jones & Brown (2004)"], AY);
        expect(adds(res)).to.deep.equal([["Jones & Brown (2004)", [3]]]);
    });
    it("\"Received 15 March 2005\", \"in 1983 the\": nothing", function () {
        const { res } = run(["(Received 15 March 2005 and in revised form 2 May 2005)", "and in 1983 the first study appeared, as Larvie (1990) said"], AY);
        expect(adds(res)).to.deep.equal([["Larvie (1990)", [5]]]);
    });
    it("running heads and other page furniture (flowClass) are skipped", function () {
        const { res } = run(["Kelvor & Mikvas (1983)", "the text proper, as Kelvor & Mikvas (1983) say"], AY, [], { flow: { 0: "excluded" } });
        expect(adds(res)).to.deep.equal([["Kelvor & Mikvas (1983)", [4]]]);
        expect(res.add[0].rects[0][1]).to.equal(TOP - LS);
    });
    it("characters inside the reference list's own boxes are never matched", function () {
        const es = AY.map((e) => ({ ...e, rects: [[1, 0, 0, 1000, 1000]] }));
        const { res } = run(["as Kelvor & Mikvas (1983) say"], es);
        expect(res.add).to.deep.equal([]);
        expect(adds(run(["as Kelvor & Mikvas (1983) say"], es, [], { pageIndex: 2 }).res)).to.deep.equal([["Kelvor & Mikvas (1983)", [4]]]);
    });
    it("an entry without a position is never cited (B12)", function () {
        const es = list(AY.map((e) => e.text), { noPos: [4] });
        const { res } = run(["as Kelvor & Mikvas (1983) say"], es);
        expect(res.add).to.deep.equal([]);
        expect(adds(run(["as Kelvor & Mikvas (1983) say"], list(AY.map((e) => e.text))).res)).to.deep.equal([["Kelvor & Mikvas (1983)", [4]]]);
    });
    it("a comma before \"and\", and a capitalised word before the name", function () {
        const { res } = run(["as Kelvor, Milovski, and Vanden-Brolck (2000) and, in Paris, Larvie (1990) found"], BK);
        expect(adds(res)).to.deep.equal([["Kelvor, Milovski, and Vanden-Brolck (2000)", [5]], ["Larvie (1990)", [9]]]);
    });
    it("\"Decorn & Larvie (1990)\" is not Larvie 1990; an abbreviation before \"and\" is no author", function () {
        expect(adds(run(["as Decorn & Larvie (1990) found"], BK).res)).to.deep.equal([]);
        expect(adds(run(["as seen in the U.S. and Larvie (1990) agrees"], BK).res)).to.deep.equal([["Larvie (1990)", [9]]]);
    });
    it("an entry cut by \"et al.\", a particle before a glued \"et al.\", a span of years, a title first", function () {
        expect(adds(run(["as seen (Namely, Otherly & Thirdly 2004) before"], list(["Namely, A., et al. 2004 Drops in jars. J. Jars 1, 2."])).res)).to.deep.equal([["Namely, Otherly & Thirdly 2004", [0]]]);
        expect(adds(run(["the film (van der Veenet al., 2012) is thin"], list(["Veen, R. C. A. van der, Tran, T. & Lohse, D. 2012 Direct measurements. J. Jars 1, 2."])).res)).to.deep.equal([["van der Veenet al., 2012", [0]]]);
        expect(adds(run(["Larvie (1990–1995) led the group"], BK).res)).to.deep.equal([]);
        expect(adds(run(["as seen (Kelvor, Milovski & Vanden-Brolck 2000, 2002–2004)"], BK).res)).to.deep.equal([["Kelvor, Milovski & Vanden-Brolck 2000", [5]], ["2002", [6]]]);
        expect(wvCfPrepare(list(["7. Drops on Mars AB. Later notes on jars. 2011."])).parsed[0].authors).to.deep.equal([]);
    });
    it("authors whose first names are written out: their last names are cited (authorcard361)", function () {
        const es = list([
            "Portel, Rory (2001). Bodies of film. Oslo: Pelt Verlag.",
            "Lostrel, Laurent, and François Quenoe. 2009. Films in small vessels. J. Jars 1, 2.",
            "Laurent Lostrel, Dana van der Berk, and Kim Orvan. 2011. Drops in jars. J. Jars 3, 4.",
            "Orvan, Kim; Berk, Dana. Jars in films. J. Jars 2012, 1, 2.",
            "Laurent Lostrel and others. 2014. Many jars. J. Jars 5, 6.",
        ]);
        expect(wvCfPrepare(es).parsed.map((p) => p.authors)).to.deep.equal([["portel"], ["lostrel", "quenoe"], ["lostrel", "berk", "orvan"], ["orvan", "berk"], ["lostrel"]]);
        expect(adds(run(["as seen (Portel 2001) and by Lostrel and Quenoe (2009), then (Lostrel et al. 2011)", "and Orvan and Berk (2012), and again (Lostrel et al. 2014)"], es).res)).to.deep.equal([
            ["Portel 2001", [0]], ["Lostrel and Quenoe (2009)", [1]], ["Lostrel et al. 2011", [2]], ["Orvan and Berk (2012)", [3]], ["Lostrel et al. 2014", [4]]]);
        expect(adds(run(["as Rory (2001) and Lostrel (2009) say"], es).res)).to.deep.equal([]);
    });
    it("the last author, whose stop is followed by the title, is read (lastauthor363)", function () {
        const es = list([
            "M. Tamfin. Slow jars from the drops of nets. J. Jars 98:224101, 2007.",
            "D. Lostrel and K.A. Orvan. CoJar: slow drops from few jars. J. Jars, 26(3):301-321, 2009.",
            "D. Lostrel, B. Quenoe, and M. van der Berk. Films of oil. J. Jars, 14:5-16, 2010.",
            "D. Lostrel and M. Tamfin. Rims of oil. J. Jars, 15:7-18, 2010.",
            "D. Lostrel and B. Quenoe. “Trays of oil.” J. Jars, 16:7-18, 2010.",
        ]);
        expect(wvCfPrepare(es).parsed.map((p) => p.authors)).to.deep.equal([["tamfin"], ["lostrel", "orvan"], ["lostrel", "quenoe", "berk"], ["lostrel", "tamfin"], ["lostrel", "quenoe"]]);
        expect(adds(run(["as seen (Tamfin 2007) and by Lostrel and Orvan (2009), then (Lostrel et al. 2010)", "and Lostrel and Tamfin (2010), and Lostrel and Quenoe (2010)"], es).res)).to.deep.equal([
            ["Tamfin 2007", [0]], ["Lostrel and Orvan (2009)", [1]], ["Lostrel et al. 2010", [2]], ["Lostrel and Tamfin (2010)", [3]], ["Lostrel and Quenoe (2010)", [4]]]);
        expect(adds(run(["as Lostrel and Berk (2009) say, and Orvan (2009)"], es).res)).to.deep.equal([]);
    });
    it("the last author without \"and\" before it is read too: two works of one year stay apart (lastauthor363)", function () {
        const es = list([
            "D. Lostrel, K. Orvan, and M. Tamfin. Nets of jars. J. Jars 98, 2011.",
            "D. Lostrel, K. Orvan, B. Quenoe. Cups in jars. J. Jars 99, 2011.",
            "D. Lostrel, K. Orvan. Rims of jars. J. Jars 97, 2011.",
            "D. Lostrel, K. Orvan, J. Berk: slow drops. J. Jars 96, 2010.",
        ]);
        expect(wvCfPrepare(es).parsed.map((p) => p.authors)).to.deep.equal([["lostrel", "orvan", "tamfin"], ["lostrel", "orvan", "quenoe"], ["lostrel", "orvan"], ["lostrel", "orvan"]]);
        expect(adds(run(["as Lostrel and Orvan (2011) say, and (Lostrel, Orvan and Quenoe 2011)"], es).res)).to.deep.equal([["Lostrel and Orvan (2011)", [2]], ["Lostrel, Orvan and Quenoe 2011", [1]]]);
        expect(adds(run(["as Lostrel et al. (2011) say"], es.slice(0, 2)).res), "either of the two").to.deep.equal([]);
    });
    it("two works alike but for the last author, read of one only: no link, as before it was read (lastauthor363)", function () {
        // The second one's last author is still not read: J. may be a journal's.
        const es = list(["D. Lostrel, K. Orvan, and M. Tamfin. Nets of jars. J. Jars 98, 2011.", "D. Lostrel, K. Orvan, J. Quenoe. Cups in jars. J. Jars 99, 2011."]);
        expect(wvCfPrepare(es).parsed.map((p) => p.authors)).to.deep.equal([["lostrel", "orvan", "tamfin"], ["lostrel", "orvan"]]);
        expect(adds(run(["as Lostrel et al. (2011) say, and Lostrel and Orvan (2011)"], es).res), "either of the two").to.deep.equal([]);
        expect(adds(run(["as Lostrel et al. (2011) say"], es.slice(0, 1)).res), "alone in its year").to.deep.equal([["Lostrel et al. (2011)", [0]]]);
        const apart = list([es[0].text, es[1].text.replace("K. Orvan", "B. Welk")]);
        expect(adds(run(["as Lostrel, Orvan and Tamfin (2011) say"], apart).res), "not alike").to.deep.equal([["Lostrel, Orvan and Tamfin (2011)", [0]]]);
    });
    it("the last author with a title's capitalised word behind the stop, or beside a name whose accent stands apart (lastauthor363)", function () {
        const es = list([
            "Y.C. Lostrel and M. Tamfin. Jar-sparsity and drops over a union. Proc. Jars 16, 2009.",
            "E.J. Quen`es and M.B. Orvan. An introduction to jars. J. Jars 25, 2008.",
            "E.J. Quene`s. Compressive jars. Proc. Jars 3, 2006.",
        ]);
        expect(wvCfPrepare(es).parsed.map((p) => p.authors)).to.deep.equal([["lostrel", "tamfin"], ["quenes", "orvan"], ["quenes"]]);
        expect(adds(run(["as Lostrel and Tamfin (2009) and Quenes and Orvan (2008) say, and (Quenes 2006)"], es).res)).to.deep.equal([["Lostrel and Tamfin (2009)", [0]], ["Quenes and Orvan (2008)", [1]], ["Quenes 2006", [2]]]);
    });
    it("a thesis, a patent, a report behind the authors is no last author, \"St.\" is not the end of a name (lastauthor363)", function () {
        for (const t of ["M.S. Thesis. University of Olm", "B.S. Thesis. University of Olm", "M. Eng. Thesis on jars", "M. Phil. Thesis at the University of Olm", "M. S. Thesis: jars and films", "U.S. Patent. Jars with a rim", "N.A.C.A. Report. Jars with a rim"]) {
            expect(adds(run(["as Lostrel (2010) said"], list([`D. Lostrel, ${t} (2010).`])).res), t).to.deep.equal([["Lostrel (2010)", [0]]]);
        }
        expect(adds(run(["as Lostrel and Quenoe (2010) said"], list(["D. Lostrel and B. Quenoe, M.S. Thesis. University of Olm (2010)."])).res), "two authors").to.deep.equal([["Lostrel and Quenoe (2010)", [0]]]);
        for (const w of ["St", "Ste"]) expect(adds(run([`as Lostrel and ${w} Quenoe (2010) said`], list([`D. Lostrel and M. ${w}. Quenoe, Films of oil in small jars. J. Jars 1, 2 (2010).`])).res), w).to.deep.equal([[`Lostrel and ${w} Quenoe (2010)`, [0]]]);
    });
    it("a title's first words, a journal's initial and a name in the title are no last author (lastauthor363)", function () {
        const of = (t: string) => wvCfPrepare(list([t])).parsed[0].authors;
        expect(of("D. Lostrel and B. Quenoe. J. of small jars 12, 3 (2001).")).to.deep.equal(["lostrel", "quenoe"]);
        expect(of("I. Bzol .Jars., 235, 241 (1960)")).to.deep.equal([]);
        expect(of("D. Lostrel, B. Quenoe, J. Phys: condensed jars 12, 3 (2010).")).to.deep.equal(["lostrel", "quenoe"]);
        expect(of("D. Lostrel, B. Quenoe, Z. Jars. Condensed drops 12, 3 (2010).")).to.deep.equal(["lostrel", "quenoe"]);
        expect(of("D. Lostrel and B. Quenoe. M. Tamfin's jars seen again. Oslo, 2013.")).to.deep.equal(["lostrel", "quenoe"]);
        expect(of("D. Lostrel, B. Quenoe, et al. Slow jars from drops. J. Jars 3, 2013.")).to.deep.equal(["lostrel", "quenoe"]);
    });
    it("one author cited with the first name, an office of two words, a stop before \"et al.\" (authorcard361)", function () {
        const es = list([
            "Wolmar, Hellmut (2008). Films of towns. Oslo: Pelt Verlag.",
            "Fennish Bundesamt (2010). Counts of jars. Oslo.",
            "BALDINO, Deonilde. et al. Films in small jars. Oslo: Pelt Verlag, 2012.",
        ]);
        expect(adds(run(["as seen (Wolmar, Hellmut 2008) and by Wolmar (2008)", "then Fennish Bundesamt (2010), and (Baldino et al. 2012)"], es).res)).to.deep.equal([
            ["Wolmar, Hellmut 2008", [0]], ["Wolmar (2008)", [0]], ["Fennish Bundesamt (2010)", [1]], ["Baldino et al. 2012", [2]]]);
        expect(adds(run(["as Wolmar and Portel (2008) say"], es).res)).to.deep.equal([]);
    });
    it("an office, a newspaper, a film of two or three words is cited whole (authorcard361)", function () {
        const es = list(["Statistics Norland. 2010. Counts of jars. Oslo.", "Health Norland. 2010. Jars for all. Oslo.", "Human Rights Lookout. 2011. Jars behind bars. Oslo.",
            "Anna Roger (2020) Films at night. J. Jars 1, 2.", "Carl Roger (2020) Films at noon. J. Jars 3, 4.", "Dana Quenoe. 2012. Quiet jars. J. Jars 5, 6."]);
        expect(adds(run(["as seen (Statistics Norland 2010) and (Health Norland, 2010)", "and (Human Rights Lookout 2011), then Anna Roger (2020) and Carl Roger (2020)", "and Dana Quenoe (2012), and (see Quenoe 2012). In Quenoe (2012)"], es).res)).to.deep.equal([
            ["Statistics Norland 2010", [0]], ["Health Norland, 2010", [1]], ["Human Rights Lookout 2011", [2]], ["Anna Roger (2020)", [3]], ["Carl Roger (2020)", [4]],
            ["Dana Quenoe (2012)", [5]], ["Quenoe 2012", [5]], ["Quenoe (2012)", [5]]]);
        expect(adds(run(["as Laurent Lostrel (2009) said"], list(["Laurent J. Lostrel. 2009. Films. J. Jars 1, 2."])).res), "a middle initial left out").to.deep.equal([["Lostrel (2009)", [0]]]);
        expect(adds(run(["as seen (Statistics Norland 2010)"], es.slice(1)).res), "the list has another office alone").to.deep.equal([]);
    });
    it("a whole name before \"et al.\" is not the work that person wrote alone (authorcard361)", function () {
        const es = list(["Dana Lostrel. 2010. Films alone. J. Jars 1, 2.", "Lostrel, D., Tann, B. & Orbel, C. 2010. Films of three. J. Jars 3, 4."]), text = ["as shown by Dana Lostrel et al. (2010) in jars"];
        expect(adds(run(text, es).res).map((x) => x[1])).to.deep.equal([[1]]);
        const chars = page(text), r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), [citation(box(chars, "Dana Lostrel et al. (2010)", "Lostrel et al. (2010)"), [es[1].text])]);
        expect([r.hide, adds(r).filter((x) => String(x[1]) !== "1")], "Zotero's right link stays").to.deep.equal([[], []]);
        expect(adds(run(text, es.slice(0, 1)).res), "the work written alone is the only one listed").to.deep.equal([]);
    });
    it("a sentence's first word before the name is no first name (authorcard361)", function () {
        const es = list(["Dana Lostrel. 2010. Films alone. J. Jars 1, 2."]);
        for (const w of ["Recently", "Moreover", "Later"]) expect(adds(run([`in jars. ${w} Lostrel (2010) said`], es).res), w).to.deep.equal([["Lostrel (2010)", [0]]]);
        expect(adds(run(["in jars. Kelly Lostrel (2010) said"], es).res), "another first name").to.deep.equal([]);
    });
    it("a title's last word on the line above the name is no first name of its own (namesbefore364)", function () {
        const es = list(["Dana Lostrel. 2010. Films alone. J. Jars 1, 2.", "Health Norland. 2012. Jars for all. Oslo."]), got = [["Lostrel (2010)", [0]]];
        for (const t of ["Previous Work", "2 Background", "1. Introduction", "Films of Kelly"]) expect(adds(run([t, "Lostrel (2010) showed it in jars of many kinds"], es).res), t).to.deep.equal(got);
        expect(adds(run(["and the films of jars that were seen first by Kelly", "Lostrel (2010) are thin and long in all of them"], es).res), "a full line that goes on").to.deep.equal([]);
        expect(adds(run(["and the counts of jars that are made by Statistics", "Norland (2012) are low in the towns of the coast"], es).res), "an office over two lines").to.deep.equal([]);
    });
    it("a title in its own font is no first name; a first name beside a name in small capitals, over two lines far apart or beside a figure is one (namesbefore364)", function () {
        const es = list(["Dana Lostrel. 2010. Films alone. J. Jars 1, 2.", "Health Norland. 2012. Jars for all. Oslo."]), none: unknown[] = [];
        expect(adds(run(["{i:Previous Work} Lostrel (2010) showed it in jars"], es).res), "a title in the line").to.deep.equal([["Lostrel (2010)", [0]]]);
        expect(adds(run(["as Kelly {i:Lostrel} (2010) showed in jars"], es).res), "the name in its own font").to.deep.equal(none);
        expect(adds(run(["as Kell{i:y} Lostrel (2010) showed in jars"], es).res), "a first name's last letter in another font").to.deep.equal(none);
        const two = ["and the films of jars that were seen first by Kelly", "Lostrel (2010) are thin and long in all of the jars", "and they stay so for many days in the towns of rain"];
        const wide = page(two).map((c) => { const k = Math.round((TOP - c.rect[1]) / LS), y = TOP - 24 * k; return { ...c, rect: [c.rect[0], y, c.rect[2], y + CH] }; });
        expect(adds(wvCfMatchPage({ pageIndex: 1, chars: wide }, wvCfPrepare(es, wvCfStyle(es)), [])), "double spacing").to.deep.equal(none);
        expect(adds(run(["and the films of jars seen by Kelly", "Lostrel (2010) are thin and long in", "all of the jars, and they stay so for many days in the towns of the rain and snow"], es).res), "short lines beside a figure").to.deep.equal(none);
    });
    it("a word that opens the sentence is no first name (namesbefore364)", function () {
        const es = list(["Dana Lostrel. 2010. Films alone. J. Jars 1, 2.", "Health Norland. 2012. Jars for all. Oslo."]);
        for (const w of ["Using", "Per", "Even", "Only", "Does", "Did", "Do", "Is", "Was", "Can", "Given", "This", "That"]) expect(adds(run([`in jars. ${w} Lostrel (2010) say so`], es).res), w).to.deep.equal([["Lostrel (2010)", [0]]]);
        expect(adds(run(["in jars. Statistics Norland (2012) counts them"], es).res), "another office").to.deep.equal([]);
    });
    it("a particle before the name is of the link only where the entry prints it (authorcard361)", function () {
        const es = list(["Lostrel, Mira, 1991: Films of towns. Oslo.", "Hessel, Daria/Tamfin, Ada, 2008: Films of jars. Oslo.", "Garla, Dana; Mirkel, Ulf & Tondel, Kari. (2001). Jars. Oslo.",
            "van der Berk, Dana. 2014. Drops. Oslo.", "Den Boral, Mona (1998): Panes. Oslo.", "Marlo, Lutz & Jana van der Orb. 2016. Trays. Oslo."]);
        expect(adds(run(["das Buch von Lostrel (1991) und von Hessel und Tamfin (2008)", "und das von Garla, Mirkel und Tondel (2001), dann van der Berk (2014)", "and de Boral (1998), von Marlo & van der Orb (2016)"], es).res)).to.deep.equal([
            ["Lostrel (1991)", [0]], ["Hessel und Tamfin (2008)", [1]], ["Garla, Mirkel und Tondel (2001)", [2]], ["van der Berk (2014)", [3]],
            ["de Boral (1998)", [4]], ["Marlo & van der Orb (2016)", [5]]]);
    });
    it("two authors joined by a slash are one citation, a year in brackets between two names makes two (authorcard361)", function () {
        const es = list(["Silvel, Jana/ Orvan, Ilka 1994: Films of towns. Oslo.", "Silvel, Jana 2003: Jars. Oslo."]);
        expect(adds(run(["Bei Silvel/Orvan (1994) liegt es, wie Silvel / Orvan (1994)"], es).res)).to.deep.equal([["Silvel/Orvan (1994)", [0]], ["Silvel / Orvan (1994)", [0]]]);
        expect(adds(run(["wie Silvel (1994, 2003), Orvan (1994) und andere"], es).res)).to.deep.equal([["2003)", [1]]]);
        // Zotero's own link on the second name and year, sent to the joint work: none of the names'.
        const two = list([...es.map((e) => e.text), "Orvan, Ilka 1994: Rims. Oslo."]), chars = page(["wie Silvel (1994, 2003), Orvan (1994) und andere"]);
        const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(two, wvCfStyle(two)), [citation(box(chars, "Orvan (1994)", "1994"), [two[0].text])]);
        expect([r.hide, adds(r)]).to.deep.equal([[0], [["2003)", [1]], ["Orvan (1994)", [2]]]]);
    });
    it("the first of three authors alone is not the entry, \"et al.\" in the list or not", function () {
        expect(adds(run(["as Namely (2004) said"], list(["Namely, A., Otherly, B., Thirdly, C., et al. 2004 Drops in jars. J. Jars 1, 2."])).res)).to.deep.equal([]);
    });
});

describe("cite-find: an initial with an accent (É., Š., Ö., Å.) is a given name, composed or decomposed (cite1 F1)", function () {
    // The text layer keeps "É" decomposed (E + U+0301): "É." read as a surname "e", so
    // "REYSSAT, É. & QUÉRÉ, D." had three authors and "Reyssat & Quéré (2006)" was refused.
    const ENTRIES = [
        "REYSSAT, É. & QUÉRÉ, D. 2006 Bursting of a fluid film in a viscous environment. Europhys. Lett. 76, 236–242.",
        "ŠIKALO, Š., WILHELM, H.-D., ROISMAN, I. V. & TROPEA, C. 2005 Dynamic contact angle of spreading droplets. Phys. Fluids 17, 062103.",
        "Özyurt, Ö. & Baki, A. 2013 Integration into mathematics classrooms. Comput. Educ. 61, 1–10.",
        "Carlsson, M. & Nordlund, Å. 2004 Observational manifestations of solar magnetoconvection. Astrophys. J. 610, L137.",
    ];
    const TEXT = ["as shown by Reyssat & Quéré (2006) and Šikalo et al. (2005), then (Özyurt & Baki 2013;", "Carlsson & Nordlund 2004) for the last."];
    for (const form of ["NFC", "NFD"] as const) {
        it(`the four entries in the ${form === "NFC" ? "composed" : "decomposed"} form: two authors each, every citation tied`, function () {
            const es = list(ENTRIES.map((t) => t.normalize(form)));
            const doc = wvCfPrepare(es, wvCfStyle(es));
            expect(doc.parsed.map((p) => p.authors)).to.deep.equal([
                ["reyssat", "quere"],
                ["sikalo", "wilhelm", "roisman", "tropea"],
                ["ozyurt", "baki"],
                ["carlsson", "nordlund"],
            ]);
            const { res } = run(TEXT.map((t) => t.normalize(form)), es);
            expect(adds(res).map(([t, e]) => [t.normalize("NFC"), e])).to.deep.equal([
                ["Reyssat & Quéré (2006)", [0]],
                ["Šikalo et al. (2005)", [1]],
                ["Özyurt & Baki 2013", [2]],
                ["Carlsson & Nordlund 2004", [3]],
            ]);
        });
    }
    it("an OCR'd accent after the initial's stop (\"Ö\" as \"O.̈\") is still the initial", function () {
        const es = list(["Özyurt, O.̈ & Baki, A. 2013 Integration into mathematics classrooms. Comput. Educ. 61, 1–10."]);
        expect(wvCfPrepare(es, wvCfStyle(es)).parsed[0].authors).to.deep.equal(["ozyurt", "baki"]);
    });
    it("a name in capitals cut by a spacing accent keeps its last letter (\"BAGU É\", \"QU ÉR É\"): no initial there", function () {
        const es = list([
            "BAGU É, A., ZALESKI, S. & JOSSERAND, C. 2007 Droplet formation at the edge of a liquid sheet. In Proc. 6th Int. Conf. Multiphase Flow.",
            "DORBOLO, S., REYSSAT, E., VANDEWALLE, N. & QU ÉR É, D. 2005 Aging of an antibubble. Europhys. Lett. 69, 966–970.",
        ]);
        expect(wvCfPrepare(es, wvCfStyle(es)).parsed.map((p) => p.authors)).to.deep.equal([
            ["bague", "zaleski", "josserand"],
            ["dorbolo", "reyssat", "vandewalle", "quere"],
        ]);
    });
});

// refread146 (2026-12-26): in some journals' PDFs a name's last accent stands after what follows the name.
describe("cite-find: a name's last accent on the next character", function () {
    const ENTRIES = [
        "Lambert, E. & Dore\u0301, D. 2006 Bursting of a film in a jar. J. Tests 76, 236\u2013242.",
        "Novic\u0301, I. 2005 Spectral properties of falling water. J. Tests 41, 309\u2013325.",
        "Novic\u0301, I. 2013 Analysis of falling water. J. Tests 45, 357\u2013378.",
    ];
    it("on the year's first digit (\"Dore2\u0301 006\"): the year is read, and the citation tied", function () {
        const { res } = run(["as shown (Lambert & Dore2\u0301 006) and in many articles (Novic2\u0301 005, 2013); in all."], list(ENTRIES));
        expect(adds(res).map(([, e]) => e)).to.deep.equal([[0], [1], [2]]);
        // The box holds the year's first digit too, and starts at the first name.
        const line = page(["as shown (Lambert & Dore2\u0301 006) and in many articles (Novic2\u0301 005, 2013); in all."]);
        const two = line.find((c) => c.c === "2")!, el = line.find((c) => c.c === "L")!;
        expect(res.add[0].rects.some((r) => r[0] <= two.rect[0] && r[2] >= two.rect[2])).to.equal(true);
        expect(Math.min(...res.add[0].rects.map((r) => r[0]))).to.equal(el.rect[0]);
    });
    it("the accent's box back over its letter, read as a line's end on either side: the same", function () {
        const es = list(ENTRIES);
        const chars = page(["in many articles (Novic2\u0301 005, 2013); in all."]);
        const i = chars.findIndex((c) => c.c === "\u0301");
        chars[i - 1].lineBreakAfter = true;
        chars[i].rect = Array.from(chars[i - 2].rect);
        chars[i].spaceAfter = false;
        chars[i].lineBreakAfter = true;
        expect(wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(es, wvCfStyle(es)), []).add.map((a) => a.entryIndexes)).to.deep.equal([[1], [2]]);
    });
    it("no year there, no change: another number after an accented letter", function () {
        const { res } = run(["as shown by Lambert & Dore3\u0301 006 and Novic2\u0301 0051 in all."], list(ENTRIES));
        expect(adds(res)).to.deep.equal([]);
    });
    it("at a line's end, the accent of the line before on the next one's year; an accent's box on its letter ends no line", function () {
        const es = list(ENTRIES);
        const chars = page(["as shown (Lambert & Do\u0301re", "2\u0301 006) in all."]);
        const at = chars.findIndex((c) => c.c === "\u0301");
        // The letter before the accent is flagged as a line's end, the accent's box back over it.
        chars[at - 1].lineBreakAfter = true;
        chars[at].rect = Array.from(chars[at - 1].rect);
        // The second accent's box is back over the line before, where a citation of Zotero's stands beside.
        const last = chars.map((c) => c.c).lastIndexOf("\u0301"), e = chars[last - 2].rect;
        chars[last].rect = [e[0], e[1], e[2], e[3]];
        const beside: WvCfOverlay = { type: "citation", source: "sdt", rects: [[chars[1].rect[0], chars[1].rect[1], chars[3].rect[2], chars[3].rect[3]]], refTexts: [ENTRIES[1]] };
        const add = wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(es, wvCfStyle(es)), [beside]).add;
        expect(add.map((a) => a.entryIndexes)).to.deep.equal([[0]]);
        expect(add[0].rects.every((r) => r[3] - r[1] <= CH + 1), "one box a line").to.equal(true);
    });
    it("a name Zotero sends to another work of the author's, its year to the right one: one citation, the year's", function () {
        const es = list(["Novic, I. 2003 Spectral properties of falling water. J. Tests 41, 309\u2013325.", "Lambert, E. & Novic, I. 2011 Analysis of falling water. J. Tests 45, 357\u2013378."]);
        const text = "as shown (Novic 2003) in all.", chars = page([text]);
        const box = (a: string, n: number): number[] => { const i = chars.findIndex((_c, k) => chars.slice(k, k + n).map((x) => x.c).join("") === a); return [chars[i].rect[0], chars[i].rect[1], chars[i + n - 1].rect[2], chars[i].rect[3]]; };
        const ovs: WvCfOverlay[] = [{ type: "citation", source: "sdt", rects: [box("Novic", 5)], refTexts: [es[1].text] }, { type: "citation", source: "sdt", rects: [box("2003", 4)], refTexts: [es[0].text] }];
        const res = wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(es, wvCfStyle(es)), ovs);
        expect(res.hide.slice().sort()).to.deep.equal([0, 1]);
        expect(adds(res)).to.deep.equal([["Novic 2003", [0]]]);
    });
    it("a name cut before an accented letter (\"V \u00f6lmer\", \"M \u00e9rin\") is one name; \u00fe, \u00f8 and a formula cut nothing", function () {
        const es = list(["Lambert, E. & M\u00e9rin, D. 2006 Bursting of a film in a jar. J. Tests 76, 236\u2013242.", "V\u00f6lmer, I., Roe, A. & Doe, B. 2002 Falling water. J. Tests 41, 309\u2013325."]);
        for (const form of ["NFC", "NFD"] as const) {
            const { res } = run(["as shown (Lambert & M \u00e9rin 2006; V \u00f6lmer et al. 2002) in all."].map((s) => s.normalize(form)), es);
            expect(adds(res).map(([s, e]) => [s.normalize("NFC"), e])).to.deep.equal([["Lambert & M \u00e9rin 2006", [0]], ["V \u00f6lmer et al. 2002", [1]]]);
        }
    });
    it("on the initial (\"NovicI\u0301 .\", \"DoreD\u0301 ,\"): the initial is no part of the name, in either form", function () {
        for (const form of ["NFC", "NFD"] as const) {
            const es = list(["Lambert E, DoreD\u0301 , NovicI\u0301 . 2006. Bursting of a film. J. Tests 76:236\u201342", "NovicI\u0301 . 2013. Analysis of falling water. J. Tests 45:357\u201378"].map((s) => s.normalize(form)));
            expect(wvCfPrepare(es, wvCfStyle(es)).parsed.map((p) => p.authors)).to.deep.equal([["lambert", "dore", "novic"], ["novic"]]);
        }
    });
});

// ---------------------------------------------------------------- numbered: refusals and locators

describe("cite-find: numbered rules (B4, B6)", function () {
    it("refuses intervals, indices, fractions, figure numbers", function () {
        const { res } = run([
            "for {m:x} ∈ [3, 4] and on [2, 3] the index {m:A}[2] and [3/2] and Fig. [3] and",
            "the interval [1, 2] of Fig. 3 and Eq. [5], at {m:t} [6] we stop.",
            "but [5] is one.",
        ], SIAM);
        expect(adds(res)).to.deep.equal([["[5]", [4]]]);
    });
    it("locators inside the brackets: \"[3, Thm. 2.1]\", \"[5, p. 12]\", \"[2, section 3]\"", function () {
        const { res } = run(["as proved in [3, Thm. 2.1] and [5, p. 12], see [2, section 3]."], SIAM);
        expect(adds(res)).to.deep.equal([["[3, Thm. 2.1]", [2]], ["[5, p. 12]", [4]], ["[2, section 3]", [1]]]);
    });
    it("lists and ranges: every number a label, a range of at most 30", function () {
        const { res } = run(["see [2–4] and [1, 6; 8] but not [1, 9] nor [2–40] here."], SIAM);
        expect(adds(res)).to.deep.equal([["[2–4]", [1, 2, 3]], ["[1, 6; 8]", [0, 5, 7]]]);
    });
    it("a single number after \"in\" / \"on\" is a citation (\"as in [3]\", \"based on [2]\")", function () {
        const { res } = run(["as in [3] and based on [2] here."], SIAM);
        expect(adds(res)).to.deep.equal([["[3]", [2]], ["[2]", [1]]]);
    });
    it("superscript papers (D3): a raised group where a citation stands, never an exponent", function () {
        const es = list([
            "1 A. Smith, J. Fluid Mech. 1 (2001) 1.", "2 B. Jones, J. Fluid Mech. 2 (2002) 2.", "3 C. Brown, J. Fluid Mech. 3 (2003) 3.",
        ], { labelKind: "glued" });
        const lines = ["Drops splash on rough surfaces.^{1,2} The density is 958 kg/{m:m}^{3} and", "the time {m:t}^{1} scales as Re 10^{4}; earlier work^{3} agrees."];
        expect(run(lines, es).res.add).to.deep.equal([]);
        const { res } = run(lines, es, [], { zotero: { raised: 5, square: 0 } });
        expect(adds(res)).to.deep.equal([["1,2", [0, 1]], ["3", [2]]]);
    });
    it("(n) only in a paper whose labels are parenthesised; never an equation's number or after \"Eq.\"", function () {
        const es = list(["(1) A. Smith, J. Fluid Mech. 1 (2001) 1.", "(2) B. Jones, J. Fluid Mech. 2 (2002) 2.", "(3) C. Brown, J. Fluid Mech. 3 (2003) 3."]);
        const { res } = run(["as shown by Brown (3), the flow obeys", "{m:u} = {m:v} + {m:w}\t(2)", "and from Eq. (1) we get {m:f}(2) = 0."], es);
        expect(adds(res)).to.deep.equal([["(3)", [2]]]);
        expect(run(["as shown by Brown (3), the flow obeys"], SIAM).res.add).to.deep.equal([]);
    });
    it("one number alone in round brackets (an equation's tag) only after \"Ref.\" or its own author; lists and ranges stand", function () {
        const es = list(["(1) A. Smith, J. Fluid Mech. 1 (2001) 1.", "(2) B. Jones, J. Fluid Mech. 2 (2002) 2.", "(3) C. Brown, J. Fluid Mech. 3 (2003) 3."]);
        const { res } = run(["the flow (3) is steady, as Smith (3) and Ref. (2) say;", "earlier work (1, 3) and (1–2) agrees."], es);
        expect(adds(res)).to.deep.equal([["(2)", [1]], ["(1, 3)", [0, 2]], ["(1–2)", [0, 1]]]);
    });
    it("a range over 30 wide or backwards is no citation, in each way of citing", function () {
        expect(adds(run(["see [2–40] and [5, 8–3] here"], many(60)).res)).to.deep.equal([]);
        const round = list(Array.from({ length: 60 }, (_, k) => "(" + (k + 1) + ") A. Author" + k + ", J. Jars " + (k + 1) + " (2001) 1."));
        expect(adds(run(["see earlier work (2–40) here"], round).res)).to.deep.equal([]);
        expect(adds(run(["earlier work^{2–40} agrees, as in Refs. 2-40 here"], many(60, true), [], { zotero: { raised: 9 } }).res)).to.deep.equal([]);
    });
    it("two pages after \"pp.\"; other words, a locator first, a number twice are no citation", function () {
        const { res } = run(["see [3, pp. 12, 15], then [3, however small], [Table 2; 5] and the point [1, 1] here."], SIAM);
        expect(adds(res)).to.deep.equal([["[3, pp. 12, 15]", [2]]]);
    });
    it("the first characters of a page; a list that starts at [0]", function () {
        expect(adds(run(["[3] says so"], SIAM).res)).to.deep.equal([["[3]", [2]]]);
        expect(adds(run(["the size [0] is, as [1] says"], list(["[0] A. Smith, J. Jars 1 (2001) 1.", "[1] B. Jones, J. Jars 2 (2002) 2."])).res)).to.deep.equal([["[1]", [1]]]);
    });
});

// ---------------------------------------------------------------- "n)" papers (citeparen)

/** A list labelled "1)" as Weavero reads Akao et al. 1980 (Trans. ISIJ, an OCR scan): `n` entries. */
function closeList(n: number): WvCfEntry[] {
    const names = ["A. Moriyama", "A. Moriyama", "A. Moriyama and K. Araki", "K. Araki, K. Kobayashi, F. Akao", "L. H. J. Wachters, H. Bonne",
        "K. J. Baumeister, T. D. Hamill", "P. Savic and G. J. Boult", "L. H. J. Wachters and N. A. J. Westerling", "S. Toda", "V. Levich", "B. S. Gottfried"];
    return Array.from({ length: n }, (_, k) => ({ text: (k + 1) + ") " + names[k % names.length] + ": Trans. ISIJ, 14 (1974), " + (285 + k) + ".",
        label: (k + 1) + ")", rects: [[LIST_PAGE, 50, 700 - 30 * k, 500, 710 - 30 * k]] }));
}

describe("cite-find: \"n)\" papers, the number after the word raised or not (Akao et al. 1980, MJT 2026-12-11)", function () {
    const AKAO = closeList(11);
    it("a list labelled \"n)\" cites \"n)\"; one labelled \"(n)\" does not", function () {
        expect(wvCfStyle(AKAO).closeParen).to.equal(true);
        expect(wvCfStyle(AKAO).kind).to.equal("paren");
        expect(wvCfStyle(list(["(1) A. Smith, J. Fluid Mech. 1 (2001) 1.", "(2) B. Jones, J. Fluid Mech. 2 (2002) 2."])).closeParen).to.equal(false);
        expect(wvCfStyle(SIAM).closeParen).to.equal(false);
    });
    it("page 1 of the scan: the OCR layer's \"n)\", one digit raised, \"l\" read for 1", function () {
        const { res } = run([
            "the a uthors have been hith erto concerned.l - ^{4} ) In the",
            "well recognized, 5,6) there is a conspicuous lack of",
            "papers by Savic and Boult,7) Wachters a nd Westerl-",
            "ing,S) Toda,9) and Moriyama and Araki.^{3} )",
        ], AKAO);
        expect(adds(res)).to.deep.equal([["l - 4 )", [0, 1, 2, 3]], ["5,6)", [4, 5]], ["7)", [6]], ["9)", [8]], ["3 )", [2]]]);
    });
    it("never inside an open bracket, a decimal, an enumeration, after a symbol or an object word", function () {
        const { res } = run([
            "as follows: 1) the size, 2) the speed and 3) the time of",
            "the term (x + 2) and f(3) and a ratio of 0.5) here, (see Fig. 3) and",
            "1) The first item at a line's start",
            "with {m:x}2) and Re = 3) and Fig. 4) and 40) as no entry",
        ], AKAO);
        expect(adds(res)).to.deep.equal([]);
    });
    it("the open bracket alone refuses it: \"(as in Boult,7)\", where \"Boult,7)\" is a citation", function () {
        expect(adds(run(["papers here (as in Boult,7) and there"], AKAO).res)).to.deep.equal([]);
        expect(adds(run(["papers here (as in Savic) and Boult,7) and there"], AKAO).res)).to.deep.equal([["7)", [6]]]);
    });
    it("a list in running text, its first item after a word and a space, is no citation (merge review 2026-12-11)", function () {
        const { res } = run([
            "The effects of 1) gas flow, 2) temperature and 3) pressure were studied",
            "in two steps 1) heating and 2) quenching of the drop.",
        ], AKAO);
        expect(adds(res)).to.deep.equal([]);
    });
    it("a \"(n)\" or \"[n]\" paper reads no bare \"n)\"", function () {
        const es = list(["(1) A. Smith, J. Fluid Mech. 1 (2001) 1.", "(2) B. Jones, J. Fluid Mech. 2 (2002) 2.", "(3) C. Brown, J. Fluid Mech. 3 (2003) 3."]);
        expect(run(["papers by Savic and Boult,2) Wachters and Toda,3) here."], es).res.add).to.deep.equal([]);
        expect(run(["papers by Savic and Boult,2) Wachters and Toda,3) here."], SIAM).res.add).to.deep.equal([]);
    });
    it("a list with a space around its comma or its dash is read whole", function () {
        const { res } = run([
            "papers by Savic and Boult,1, 2) Wachters and Toda,1 - 3) and",
            "by Levich,4 , 5) and by Araki.6 7 ) here.",
        ], AKAO);
        expect(adds(res)).to.deep.equal([["1, 2)", [0, 1]], ["1 - 3)", [0, 1, 2]], ["4 , 5)", [3, 4]]]);
    });
    it("a row of numbers with no \")\" after it costs nothing (review 2026-12-18: the time doubled at each space)", function () {
        // 23 numbers, not more: the old expression took about 0.3 s here and would not have
        // come back at all for a table's 40.
        const row = (n: number) => Array.from({ length: n }, (_, k) => String(10 + k)).join(" ");
        const ms = (line: string) => {
            const t0 = performance.now();
            expect(adds(run([line], AKAO).res)).to.deep.equal([]);
            return performance.now() - t0;
        };
        ms(row(5));
        expect(ms(row(23)), "23 numbers, ms").to.be.below(50);
        expect(ms(row(400)), "400 numbers, ms").to.be.below(50);
    });
    it("an old bracket, a name in \"l\", Roman items, and what starts an enumeration", function () {
        const far = ["as follows: 1) gas flow and the rest", ...Array(8).fill("of the long text that goes on here and on"), "papers by Savic and Boult,2) here"];
        const rows: Array<[string[], Array<[string, number[]]>]> = [
            [["papers (seen here. Savic and Boult,7) found it"], [["7)", [6]]]],
            [["papers (" + "of the old days ".repeat(9) + "by Savic and Boult,7) found it"], [["7)", [6]]]],
            [["papers by Karl,7) here"], [["7)", [6]]]],
            [["two regimes were seen, I) slow and II) fast"], []],
            [["as follows: 1) gas flow, by Savic and Boult,2,3) here"], [["2,3)", [1, 2]]]],
            [["We used water. 1) the size, 2) the speed"], []],
            [["papers of old days", "5,6) are known, and Savic and Boult,2) too"], [["2)", [1]]]],
            [["as found by 5) them, and by Savic and Boult,2) too"], [["2)", [1]]]],
            [far, [["2)", [1]]]],
            [["as seen by Toda ^{3}) here"], [["3)", [2]]]],
        ];
        for (const [lines, want] of rows) expect(adds(run(lines, AKAO).res), lines[0]).to.deep.equal(want);
    });
    it("a citation after a stop, one close after an enumeration's item, one after a line that starts with a number", function () {
        expect(adds(run(["as was shown here. 8) The next"], AKAO).res)).to.deep.equal([["8)", [7]]]);
        expect(adds(run(["as follows: 1) the size of Boult,7) and"], AKAO).res)).to.deep.equal([["7)", [6]]]);
        expect(adds(run(["the papers of Savic and Boult,", "5) and that of Toda,2) agree"], AKAO).res)).to.deep.include(["2)", [1]]);
    });
});

// ---------------------------------------------------------------- cost (plan 2.6)

describe("cite-find: cost of one page (plan 2.6)", function () {
    const NAMES = ["Smith", "Jones", "Brown", "Taylor", "Wilson", "Davies", "Evans", "Thomas", "Roberts", "Johnson"];
    /** `n` two-author entries, each with a first author of its own. */
    function entries(n: number): WvCfEntry[] {
        const out: WvCfEntry[] = [];
        for (let k = 0; k < n; k++) {
            const first = NAMES[k % 10] + "abcdefghijklmnopqrstuvwxyz"[Math.floor(k / 10) % 26] + "abcdefghij"[Math.floor(k / 260)];
            out.push({ text: first + ", A. & " + NAMES[(k + 3) % 10] + ", B. " + (1950 + (k % 70)) + " A title of the paper. J. Fluid Mech. " + k + ", 1–10.",
                rects: [[30, 50, 700 - (k % 20) * 30, 500, 710 - (k % 20) * 30]] });
        }
        return out;
    }
    /** About 4,000 characters of text, a citation every 60 or so: the characters, and the
     *  entries cited, in order. */
    function pageOf(es: WvCfEntry[]): { chars: WvCfChar[]; cited: number[] } {
        const words: string[] = [];
        const cited: number[] = [];
        while (words.join(" ").length < 4000) {
            words.push("the", "flow", "of", "a", "drop", "is", "studied");
            const k = (cited.length * 7) % es.length;
            const m = /^(\S+), A\. & (\S+), B\. (\d{4})/.exec(es[k].text)!;
            words.push("(" + m[1], "&", m[2], m[3] + ";", "see", "also", "Fig.", "3)");
            cited.push(k);
        }
        const chars: WvCfChar[] = [];
        let x = 50, y = 760, col = 0;
        for (const w of words) {
            for (const c of w) { chars.push({ c, rect: [x, y, x + 5, y + 10], fontName: "CMR10", fontSize: 10 }); x += 5; col++; }
            chars[chars.length - 1].spaceAfter = true;
            x += 3;
            if (col > 80) { chars[chars.length - 1].lineBreakAfter = true; x = 50; y -= 14; col = 0; }
        }
        return { chars, cited };
    }
    for (const N of [60, 1314]) {
        it(`a 4,000-character page against ${N} entries: every citation found, median far under the budget`, function () {
            const es = entries(N);
            const doc = wvCfPrepare(es, wvCfStyle(es));
            const { chars, cited } = pageOf(es);
            const ts: number[] = [];
            let res: WvCfResult = { add: [], placed: [], hide: [], refs: [], pending: [], relink: [] };
            for (let r = 0; r < 15; r++) {
                const t0 = performance.now();
                res = wvCfMatchPage({ pageIndex: 1, chars }, doc, []);
                ts.push(performance.now() - t0);
            }
            ts.sort((p, q) => p - q);
            expect(res.add.map((a) => a.entryIndexes)).to.deep.equal(cited.map((k) => [k]));
            // The plan's target is 10 ms (median) on the reader's thread; 3.7 ms was measured here
            // for 1,314 entries (2026-12-04). Five times the target: a regression, not a slow machine.
            expect(ts[7], "median ms").to.be.below(50);
        });
    }
});

// ---------------------------------------------------------------- review 2026-12-04

/** `n` entries labelled "[k]" (`glued`: "k A. ..."), each with a position. */
function many(n: number, glued = false): WvCfEntry[] {
    return list(Array.from({ length: n }, (_, k) => (glued ? (k + 1) + " " : "[" + (k + 1) + "] ") + "A. Author" + k + ", J. Fluid Mech. " + (k + 1) + " (2001) 1."),
        glued ? { labelKind: "glued" } : {});
}

describe("cite-find: the numbers of a list or a range Zotero leaves without a link are added (2026-12-25)", function () {
    const at = (line: string, es: WvCfEntry[], on: Array<[string, string, number[]]>, zf?: WvCfZoteroForms) => {
        const chars = page([line]);
        return wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es, zf)), on.map(([c, p, k]) => citation(box(chars, c, p), k.map((i) => es[i].text))));
    };
    it("\"[3–8]\" with Zotero's box on \"8\" alone: \"3–\" gets entries 3 to 7", function () {
        const r = at("as found in [3–8] before.", SIAM, [["[3–8]", "8", [7]]]);
        expect(r.hide).to.deep.equal([]);
        expect(adds(r)).to.deep.equal([["3–", [2, 3, 4, 5, 6]]]);
    });
    it("\"[3–8]\" with boxes on both ends: the dash gets the middle entries; \"[3–4]\" and \"[3, 4]\" get nothing", function () {
        expect(adds(at("as found in [3–8] before.", SIAM, [["[3–8]", "3", [2]], ["[3–8]", "8", [7]]]))).to.deep.equal([["–", [3, 4, 5, 6]]]);
        expect(adds(at("as found in [3–4] before.", SIAM, [["[3–4]", "3", [2]], ["[3–4]", "4", [3]]]))).to.deep.equal([]);
        expect(adds(at("as found in [3, 4] before.", SIAM, [["[3, 4]", "3", [2]], ["[3, 4]", "4", [3]]]))).to.deep.equal([]);
    });
    it("\"[1, 3, 5–7]\" with a box on \"3\": a piece on each side of it", function () {
        expect(adds(at("as found in [1, 3, 5–7] before.", SIAM, [["[1, 3, 5–7]", "3", [2]]]))).to.deep.equal([["1", [0]], ["5–7", [4, 5, 6]]]);
    });
    it("a middle entry Zotero's dash already names is not added again", function () {
        expect(adds(at("as found in [3–6] before.", SIAM, [["[3–6]", "–", [3]], ["[3–6]", "6", [5]]]))).to.deep.equal([["3", [2]]]);
    });
    it("a raised range: \"emulsions\" + raised \"3–10\", the box on \"10\"", function () {
        const es = many(25, true);
        expect(adds(at("the liquid with emulsions^{3–10} was measured.", es, [["3–10", "10", [9]]], { raised: 9, square: 0 }))).to.deep.equal([["3–", [2, 3, 4, 5, 6, 7, 8]]]);
    });
    it("a round one, and one behind \"Refs.\"", function () {
        const es = list(Array.from({ length: 9 }, (_, k) => "(" + (k + 1) + ") A. Author" + k + ", J. Fluid Mech. " + (k + 1) + " (2001) 1."));
        expect(adds(at("as found (2–5) before.", es, [["(2–5)", "5", [4]]]))).to.deep.equal([["2–", [1, 2, 3]]]);
        const gl = many(25, true);
        expect(adds(at("as shown in Refs. 4 and 7 before.", gl, [["4 and 7", "7", [6]]], { raised: 9, square: 0 }))).to.deep.equal([["4", [3]]]);
    });
    it("never where the whole is no citation: an interval, an exponent, equations, a length, a page range, dates", function () {
        expect(adds(at("a value x ∈ [3, 4] of it.", SIAM, [["[3, 4]", "4", [3]]]))).to.deep.equal([]);
        expect(adds(at("a point ([0,1], [1,2]) of it.", SIAM, [["[1,2]", "2", [1]]]))).to.deep.equal([]);
        const gl = many(25, true), zf = { raised: 9, square: 0 };
        expect(adds(at("a density of 10^{3–5} there.", gl, [["3–5", "5", [4]]], zf))).to.deep.equal([]);
        expect(adds(at("a layer of 3–5 mm there.", gl, [["3–5", "5", [4]]], zf))).to.deep.equal([]);
        expect(adds(at("using Eqs. (3–5) there.", SIAM, [["(3–5)", "5", [4]]]))).to.deep.equal([]);
        expect(adds(at("see pp. 3–5, on 3–5 May, there.", SIAM, [["3–5", "5", [4]]]))).to.deep.equal([]);
    });
    it("the PDF's links on the numbers (matched), each landing on its number's entry: the free pieces added, the linked numbers placed", function () {
        const chars = page(["as found in [3–5, 7] and in [2] before."]);
        const m = (c: string, p: string, k: number) => link(box(chars, c, p), destOf(k), "matched");
        const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(SIAM, wvCfStyle(SIAM)), [m("[3–5, 7]", "3", 2), m("[3–5, 7]", "5", 4), m("[2]", "2", 1)]);
        expect(adds(r)).to.deep.equal([["–", [3]], ["7", [6]]]);
        expect(r.placed.map((a) => [a.text, a.entryIndexes])).to.deep.equal([["3", [2]], ["5", [4]], ["2", [1]]]);
        expect(r.hide).to.deep.equal([]);
    });
    it("one of them landing on another entry, or on none: nothing", function () {
        const chars = page(["as found in [3–5] before."]);
        for (const k of [6, 25]) {
            const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(SIAM, wvCfStyle(SIAM)), [link(box(chars, "[3–5]", "3"), destOf(2), "matched"), link(box(chars, "[3–5]", "5"), destOf(k), "matched")]);
            expect(adds(r)).to.deep.equal([]);
            expect(r.placed).to.deep.equal([]);
        }
    });
    it("an author's mark after a degree is no citation: \"Jane Doe, Ph.D., F.A.A.S.M.\" + raised \"1,2\"", function () {
        const es = many(25, true);
        expect(adds(at("Jane Doe, Ph.D., F.A.A.S.M.^{1,2}; John Smith, M.D.^{3}", es, [["1,2", "2", [1]]], { raised: 9, square: 0 }))).to.deep.equal([]);
    });
    it("nor where Zotero reads the place otherwise: its citation there names another entry, a locator", function () {
        expect(adds(at("as found in [3, Thm. 5] before.", SIAM, [["[3, Thm. 5]", "[3", [2]]]))).to.deep.equal([]);
    });
    it("pieces: another list's entry, the PDF's plain link, a link over a range, a wide box, a number named twice", function () {
        const on = (es: WvCfEntry[], line: string, f: (c: WvCfChar[]) => WvCfOverlay[]) => { const c = page([line]); return wvCfMatchPage({ pageIndex: 1, chars: c }, wvCfPrepare(es), f(c)); };
        const l = "as found in [3–8] before.";
        expect(adds(on(SIAM, l, (c) => [citation(box(c, "[3–8]", "8"), ["[8] Z. Elsewhere, Tides, J. Far 1 (1999)."])]))).to.deep.equal([]);
        expect(on(SIAM, l, (c) => [citation(box(c, "[3–8]", "8"), [SIAM[7].text])]).placed).to.deep.equal([]);
        expect(adds(on(SIAM, "as in [3–5] here", (c) => [citation(box(c, "[3–5]", "5"), [SIAM[4].text]), link(box(c, "[3–5]", "3"), destOf(2))]))).to.deep.equal([["3–", [2, 3]]]);
        expect(adds(on(SIAM, "as in [3–5, 7] here", (c) => [link(box(c, "[3–5, 7]", "3–5"), destOf(2), "matched")]))).to.deep.equal([]);
        // Zotero's box runs 1.5 points into the dash.
        expect(adds(on(SIAM, l, (c) => [citation(box(c, "[3–8]", "8").map((r) => [r[0] - 1.5, r[1], r[2], r[3]]), [SIAM[7].text])]))).to.deep.equal([]);
        const round = list(Array.from({ length: 9 }, (_, k) => "(" + (k + 1) + ") A. Author" + k + ", J. Jars " + (k + 1) + " (2001) 1."));
        expect(adds(run(["earlier work (1–3, 2) agrees"], round).res)).to.deep.equal([["(1–3, 2)", [0, 1, 2]]]);
        expect(adds(on(round, "earlier work (1, 3–5, 4) agrees", (c) => [citation(box(c, "(1, 3–5, 4)", "1"), [round[0].text])]))).to.deep.equal([["3–5, 4", [2, 3, 4]]]);
    });
    it("a hidden citation of Zotero's does not count", function () {
        const c1 = page(["as in [1, 2, 3] here"]);
        const r1 = wvCfMatchPage({ pageIndex: 1, chars: c1 }, wvCfPrepare(SIAM), [citation(box(c1, "[1, 2, 3]", "1"), [SIAM[0].text]), citation(box(c1, "[1, 2, 3]", "2"), [SIAM[6].text])]);
        expect([r1.hide, adds(r1)]).to.deep.equal([[1], [["2, 3", [1, 2]]]]);
    });
});

describe("cite-find: Zotero's own overlay on each member of a list or a range is kept (review F5, F13)", function () {
    it("\"[1, 2]\" and \"[3–5]\" with one overlay per number: nothing hidden", function () {
        const chars = page(["as in [1, 2] and in [3–5] here."]);
        const ovs = [
            citation(box(chars, "[1, 2]", "1"), [SIAM[0].text]), citation(box(chars, "[1, 2]", "2"), [SIAM[1].text]),
            citation(box(chars, "[3–5]", "3"), [SIAM[2].text]), citation(box(chars, "[3–5]", "5"), [SIAM[4].text]),
        ];
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(SIAM, wvCfStyle(SIAM)), ovs);
        expect(res.hide).to.deep.equal([]);
    });
    it("\"[19–22]\" with an overlay on \"22]\": kept", function () {
        const es = many(25);
        const chars = page(["earlier studies [19–22] found it."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), [citation(box(chars, "[19–22]", "22]"), [es[21].text])]);
        expect(res.hide).to.deep.equal([]);
    });
    it("a raised member: \"alcohol\" + raised \"103,119–121\", the overlay on \"119\": kept", function () {
        const es = many(125, true);
        const chars = page(["the vapour of the alcohol^{103,119–121} was measured."]);
        const zf = { raised: 9, square: 0 };
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es, zf)), [citation(box(chars, "103,119–121", "119"), [es[118].text])]);
        expect(res.hide).to.deep.equal([]);
    });
    it("\"[3–5]\" with overlays on \"3\", on the dash alone (entry 4) and on \"5\": the dash is kept, a middle entry's only place (2026-12-25)", function () {
        const chars = page(["as in [3–5] and in [1, 2] here."]);
        const ovs = [
            citation(box(chars, "[3–5]", "3"), [SIAM[2].text]), citation(box(chars, "[3–5]", "–"), [SIAM[3].text]), citation(box(chars, "[3–5]", "5"), [SIAM[4].text]),
            citation(box(chars, "[1, 2]", "1"), [SIAM[0].text]), citation(box(chars, "[1, 2]", ","), [SIAM[0].text]),
        ];
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(SIAM, wvCfStyle(SIAM)), ovs);
        expect(res.hide).to.deep.equal([]);
    });
    it("a raised range the same way: \"alcohol\" + raised \"3–5\", the dash's overlay kept", function () {
        const es = many(125, true);
        const chars = page(["the vapour of the alcohol^{3–5} was measured."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es, { raised: 9, square: 0 })),
            [citation(box(chars, "3–5", "3"), [es[2].text]), citation(box(chars, "3–5", "–"), [es[3].text]), citation(box(chars, "3–5", "5"), [es[4].text])]);
        expect(res.hide).to.deep.equal([]);
    });
    it("but a dash goes with its false neighbour, a dash whose numbers Zotero did not link goes, and so does a marker that is no dash", function () {
        const chars = page(["a viscosity of 10−3 Pa s, as in [3–5], by A. Name∗ here."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(SIAM, wvCfStyle(SIAM)), [
            citation(box(chars, "10−3", "−"), [SIAM[1].text]), citation(box(chars, "10−3", "3"), [SIAM[2].text]),
            citation(box(chars, "[3–5]", "–"), [SIAM[3].text]), citation(box(chars, "Name∗", "∗"), [SIAM[0].text]),
        ]);
        expect(res.hide.slice().sort()).to.deep.equal([0, 1, 2, 3]);
    });
    it("but a plain-font exponent after a power of ten is hidden by rule (b) alone (\"10−3\" drawn flat)", function () {
        const chars = page(["a viscosity of 10−3 Pa s was used."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(SIAM, wvCfStyle(SIAM)), [citation(box(chars, "10−3", "3"), [SIAM[2].text])]);
        expect(res.hide).to.deep.equal([0]);
    });
    it("plain \"A[2]\" (glued to a letter) is no citation; the real one beside it is", function () {
        const { res } = run(["the matrix A[2] and Larvie [6] said so."], SIAM);
        expect(adds(res)).to.deep.equal([["[6]", [5]]]);
    });
    it("a list of points \"([0,1], [1,2], [2,3])\" adds nothing (scorer defect 6)", function () {
        const { res } = run(["at the points ([0,1], [1,2], [2,3]) and in [2] we stop."], SIAM);
        expect(adds(res)).to.deep.equal([["[2]", [1]]]);
    });
});

describe("cite-find: superscript papers, what is no citation (review F6, scorer defects 2, 3)", function () {
    const es = many(125, true);
    const zotero = { raised: 9, square: 0 };
    it("a byline's affiliation marks on the first page add nothing; a citation on that page does", function () {
        const lines = [
            "Jane Doe^{1,2}, John Smith^{2}",
            "Ningli Chen,^{1,2,a)} H. Chen,^{2,a)} and A. Amirfazli^{2,b)}",
            "Drops splash on rough surfaces, as earlier work^{3} shows.",
        ];
        const { res } = run(lines, es, [], { zotero, pageIndex: 0 });
        expect(adds(res)).to.deep.equal([["3", [2]]]);
    });
    it("a byline on a later page, names in another script, a name's particle: nothing (re-score 2026-12-04)", function () {
        const lines = [
            "Leonardo Gordillo,^{1} Gilou Agbaglah,^{2} Laurent Duchemin,^{3} and Christophe Josserand^{2}",
            "Xurui Zhang (张旭瑞),^{1,a)} Zhen Jian (菅振),^{1} and Mette-Jane Thoranel (奎艾达)^{1,2,b)}",
            "Julie L. Broussard^{5,6}, Caroline Dutil^{1,7}, Bruno G. G. da Costa ^{8},",
            "Hugues Sampasa-Kanyinga^{1,9} and Kenneth Smith^{2}",
            "Drops splash on rough surfaces, as earlier work^{3} shows.",
        ];
        const { res } = run(lines, es, [], { zotero, pageIndex: 2 });
        expect(adds(res)).to.deep.equal([["3", [2]]]);
    });
    it("a footnote's own label raised at its line's start adds nothing; a citation ending a line does", function () {
        const lines = [
            "the test statistic is then adjusted, as shown before.^{5} The",
            "global statistic is then adjusted for it.",
            "^{4} Bollen K. A. (1989), Structural Equations with Latent Variables.",
        ];
        const { res } = run(lines, es, [], { zotero });
        expect(adds(res)).to.deep.equal([["5", [4]]]);
    });
    it("an isotope \"^{13}C\" and an address mark \"^{1}College\" add nothing", function () {
        const { res } = run(["the ^{13}C NMR spectra were taken at the", "^{1}College of Engineering, as shown before.^{4}"], es, [], { zotero });
        expect(adds(res)).to.deep.equal([["4", [3]]]);
    });
    it("garbled maths \"hð^{1}Þ\" and a charge \"Fe^{3}+\" add nothing", function () {
        const { res } = run(["the height hð^{1}Þ of the ions Fe^{3}+ grows, as seen before.^{5}"], es, [], { zotero });
        expect(adds(res)).to.deep.equal([["5", [4]]]);
    });
    it("a name before the number in a sentence is a citation; the last mark of a byline is not", function () {
        const rows: Array<[string[], Array<[string, number[]]>]> = [
            [["as Jane Doe^{3} showed then, while Ann Roe and John Smith did not"], [["3", [2]]]],
            [["in earlier work,^{3} Jane Doe and John Smith saw it"], [["3", [2]]]],
            [["By Jane Doe^{1}, John Smith and Ann Roe of the jar group"], []],
            [["Jane Doe^{1}, John Smith^{2}", "the drops splash on the walls."], []],
        ];
        for (const [lines, want] of rows) expect(adds(run(lines, es, [], { zotero }).res), lines[0]).to.deep.equal(want);
    });
    it("a space inside the group, a sentence glued after it; a power, garbled brackets", function () {
        const rows: Array<[string, Array<[string, number[]]>]> = [
            ["Drops splash on rough surfaces^{1, 2} and later.", [["1, 2", [0, 1]]]],
            ["Drops splash on rough surfaces.^{1,2}The film then breaks.", [["1,2", [0, 1]]]],
            ["at a value of 10^{4} and in Fig.^{3} here", []],
            ["the height hð^{1,2}Þ grows", []],
        ];
        for (const [l, want] of rows) expect(adds(run([l], es, [], { zotero }).res), l).to.deep.equal(want);
    });
    it("a comma raised after the last number; a range after \"70’s.\"; a garbled bracket before it", function () {
        const R = (line: string) => adds(run([line], many(9, true), [], { zotero: { raised: 9 } }).res);
        expect(R("as they saw^{3,} and others^{2,5,} too")).to.deep.equal([["3", [2]], ["2,5", [1, 4]]]);
        expect(R("was seen in the 70’s.^{1–3} The")).to.deep.equal([["1–3", [0, 1, 2]]]);
        expect([R("of the flowð^{3} and"), R("of the flow^{3}Þ and")]).to.deep.equal([[], []]);
    });
});

describe("cite-find: Zotero's raised citations hidden only when plainly false (re-score 2026-12-04)", function () {
    const es = many(150, true);
    const zf = { raised: 9, square: 0 };
    /** Zotero's raised citation on `num` inside `ctx` (as the page spells it): hidden or not. */
    const hidden = (line: string, ctx: string, num: string, refText?: string) => {
        const chars = page([line]);
        const n = Number(num);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es, zf)), [citation(box(chars, ctx, num), [refText ?? es[n - 1].text])]);
        return res.hide.length > 0;
    };
    it("after a word canStand does not know: \"Covid-19\", \"3D\", \"posterior NP\", \"Burnaby, BC\": kept", function () {
        expect(hidden("frappés par la Covid-19^{36}. Le mois suivant", "Covid-1936", "36")).to.equal(false);
        expect(hidden("has recently also been studied in 3D^{33}. Importantly, this", "3D33", "33")).to.equal(false);
        expect(hidden("the elongation of the posterior NP^{8}. Our analysis", "NP8", "8"), "NP").to.equal(false);
        expect(hidden("conseiller municipal de Burnaby, BC^{143}. Influencer", "BC143", "143")).to.equal(false);
    });
    it("after French closing quotes with a space, after a bracket of Chinese: kept", function () {
        expect(hidden("importants domaines d’études »^{10} achève", "»10", "10")).to.equal(false);
        expect(hidden("« Prenez garde aux révolutions de couleur » (警惕颜色革命)^{68} dont", "(警惕颜色革命)68", "68")).to.equal(false);
    });
    it("after a bracket holding a percentage or an amount, after \"(ReF.\": kept (second corpus re-score)", function () {
        expect(hidden("en Nouvelle-Galles du Sud en Australie (21 %)^{120}. Le cas américain", "%)120", "120"), "%").to.equal(false);
        expect(hidden("reçoivent une somme de 50 000 yuans (6 700 €)^{138}. Les autres", "€)138", "138"), "€").to.equal(false);
        expect(hidden("was found to reduce sleep by more than 1h (ReF.^{141}). Caffeine might", "ReF.141", "141"), "ReF.").to.equal(false);
    });
    it("a block holding two entries: the second's label inside it counts (\"(2022). 9Y. P. Chen\")", function () {
        const merged = "8P. L. Svarc et al., “Nutrient content,” J. Food Compos. Anal. 106, 104332 (2022). 9Y. P. Chen et al., “Strategies,” Biomaterials 287, 121648 (2022).";
        expect(hidden("the fibrous, meat-like texture.^{9} Although advanced", "texture.9", "9", merged)).to.equal(false);
    });
    it("still hidden: after a unit, a symbol, a symbol pair after a symbol, a bar after it", function () {
        expect(hidden("a pressure drop of about 80 lbf/ft^{2} when the", "lbf/ft2", "2")).to.equal(true);
        expect(hidden("we divide this energy by K AA^{2} where we assume", "AA2", "2")).to.equal(true);
        expect(hidden("the onset when hmin ∼ Oh^{2} holds here", "Oh2", "2")).to.equal(true);
        expect(hidden("it varies as d^{3}/2 for small drops", "d3", "3")).to.equal(true);
    });
    it("still hidden: a fraction after a word, a number with its unit, a symbol among symbols (corpus re-score 2026-12-04)", function () {
        expect(hidden("because the newton is less than ^{1} 4 lbf and a square", "than 1 4", "1"), "fraction").to.equal(true);
        expect(hidden("mobility as high as 1.0cm^{2}/Vs and on/off ratios", "cm2/", "2"), "1.0cm").to.equal(true);
        expect(hidden("losses are approximated by hf ≈ 4.5V^{2}/(2g), where", "4.5V2", "2"), "4.5V").to.equal(true);
        expect(hidden("on the test stand is F = ρe AeV^{2} + Ae(pe − pa). Is", "AeV2", "2"), "AeV").to.equal(true);
        expect(hidden("Head goes as n2D2 and power as n3D^{5} for the same ρ", "n3D5", "5"), "n3D").to.equal(true);
        expect(hidden("For convenience, let λ = U∞a^{2}, where a is a length", "U∞a2", "2"), "U∞a").to.equal(true);
    });
    it("still hidden: a relation or a bar after it, a decimal with its symbol, \"Ma\", \"nD\" (second corpus re-score)", function () {
        expect(hidden("Urick and Searfoss found fx ^{2} = 8 X 10 and a = 500", "fx 2 =", "2"), "fx =").to.equal(true);
        expect(hidden("an average mobility of 0.02 cm^{2}/Vs with some devices", "cm2/", "2"), "cm /Vs").to.equal(true);
        expect(hidden("c = 1,445.5 + 4.664T - 0.0554T ^{2} + 1.307(S - 35)", "0.0554T 2", "2"), "0.0554T").to.equal(true);
        expect(hidden("was found by Franz to be 2M^{3} , where the efficiency", "2M3", "3"), "2M").to.equal(true);
        expect(hidden("the perfect-gas identity ρV2 = kp Ma^{2}, we can rewrite", "Ma2", "2"), "Ma").to.equal(true);
        expect(hidden("Discharge goes as nD^{3}, which is about the same", "nD3", "3"), "nD").to.equal(true);
    });
    it("a unit after a word, a number with its unit; a short word before a list", function () {
        expect(hidden("the load per ft^{2} was read", "ft2", "2"), "ft").to.equal(true);
        expect(hidden("a rate of 5Hz^{2} was read", "5Hz2", "2"), "5Hz").to.equal(true);
        expect(hidden("an area of 4pR^{2} was read", "4pR2", "2"), "4pR").to.equal(true);
        expect(hidden("mixed with the gas^{3,5} and then", "gas3,5", "5"), "gas").to.equal(false);
    });
});

describe("cite-find: author-year, dates and glued years (review F11, scorer defect 1)", function () {
    const AY = list([
        "Larvie, J. B. 1990 Surface tension driven flow in a wedge. Q. J. Mech. Appl. Maths 43, 251–273.",
        "March, A. 2005 A paper by someone called March. J. Fluid Mech. 530, 1–10.",
    ]);
    it("\"(March 2005)\" is the entry of an author named March", function () {
        const { res } = run(["as argued before (March 2005), drops break."], AY);
        expect(adds(res)).to.deep.equal([["March 2005", [1]]]);
    });
    it("a date with a day stays refused: \"15 March 2005\", \"March 15, 2005\", \"Mar. 2005\"", function () {
        const { res } = run(["(Received 15 March 2005; accepted March 15, 2005; online Mar. 2005)"], AY);
        expect(res.add).to.deep.equal([]);
    });
    it("a year glued to its name: \"(Yarin2006; Thoroddsen, Etoh & Takehara2008)\"", function () {
        const { res } = run(["drops splash (Yarin2006; Thoroddsen, Etoh & Takehara2008) at once."], JFM2);
        expect(adds(res)).to.deep.equal([
            ["Yarin2006", [ix(JFM2, "Yarin")]],
            ["Thoroddsen, Etoh & Takehara2008", [ix(JFM2, "Thoroddsen, S. T., Etoh, T. G. & Takehara, K. 2008")]],
        ]);
    });
});

describe("cite-find: object references and their targets (review F1, F7, F8, F12)", function () {
    const SEC = [{ title: "2. Methods", pageIndex: 3, rects: [[50, 400, 200, 410]] }];
    it("a unit after the number, and \"cross-section\" / \"test section\", are no section references", function () {
        const targets = wvCfFindTargets([], { sections: SEC });
        const { res } = run(["the cross-section 2 is round, a section 2 mm thick, the test section 2 of the rig;", "see section 2 for details."], JFM2, [], { targets });
        expect(res.refs.map((r) => [r.kind, r.text, r.target && r.target.pageIndex])).to.deep.equal([["section", "section 2", 3]]);
    });
    it("a body line wrapped before \"Figure 3. The ...\" is no caption: the real caption is the target, the body line a reference", function () {
        const body = page([
            "the drop is released from a needle and its fall, as sketched in",
            "Figure 3. The drop then hits the pool surface and spreads out on it.",
        ]);
        const cap = page(["Figure 3. Sketch of the set-up."]);
        expect(wvCfPageTargets({ pageIndex: 2, chars: body })).to.deep.equal([]);
        const targets = wvCfFindTargets([{ pageIndex: 2, chars: body }, { pageIndex: 5, chars: cap }]);
        expect(targets.figure.get("3")).to.deep.include({ pageIndex: 5 });
        const res = wvCfMatchPage({ pageIndex: 2, chars: body }, wvCfPrepare(JFM2, wvCfStyle(JFM2)), [], targets);
        expect(res.refs.map((r) => [r.kind, r.number, r.target && r.target.pageIndex])).to.deep.equal([["figure", "3", 5]]);
    });
    it("the match does not depend on the targets: unlinked references are `pending`, resolved later", function () {
        const lines = ["The jet is shown in Figure 3 and the pressure follows Eq. (2) here."];
        const bare = run(lines, JFM2).res;
        expect(bare.refs).to.deep.equal([]);
        expect(bare.pending.map((r) => [r.kind, r.number])).to.deep.equal([["figure", "3"], ["equation", "2"]]);
        const targets = wvCfFindTargets([{ pageIndex: 4, chars: page(["Figure 3. Sketch.", "{m:p} = 0\t(2)"]) }]);
        const withT = run(lines, JFM2, [], { targets }).res;
        expect(withT.pending).to.deep.equal(bare.pending);
        expect(withT.add).to.deep.equal(bare.add);
        expect(wvCfResolve(bare.pending, targets)).to.deep.equal(withT.refs);
    });
    it("the structure data's caption and math blocks: every page's, page furniture left out (wvCfDocTargets)", function () {
        const s = { content: [
            { type: "paragraph", content: [{ text: "Figure 7 shows the jet." }] },
            { type: "caption", anchor: { pageRects: [[4, 50, 300, 500, 310], [4, 50, 288, 500, 298]] }, content: [{ text: "Figure 3. Sketch of " }, { text: "the set-up." }] },
            { type: "caption", flowClass: "excluded", anchor: { pageRects: [[6, 50, 750, 500, 760]] }, content: [{ text: "Figure 9. A running head." }] },
            { type: "math", anchor: { pageRects: [[5, 100, 500, 400, 510], [5, 100, 480, 400, 490]] }, content: [{ text: "u = v + w (2)" }] },
            { type: "section", content: [{ type: "caption", anchor: { pageRects: [[8, 50, 600, 500, 610]] }, content: [{ text: "Table 1. Fluid properties." }] }] },
        ] };
        const got = wvCfDocTargets(s).map((f: WvCfFound) => [f.kind, f.key, f.pos.pageIndex, f.pos.rects[0][1]]);
        expect(got).to.deep.equal([["figure", "3", 4, 300], ["equation", "2", 5, 480], ["table", "1", 8, 600]]);
        expect(wvCfDocTargets(null)).to.deep.equal([]);
    });
    it("joined: the structure data's number wins over a page's text (wvCfTargetsJoin)", function () {
        const pageFound: WvCfFound[] = [{ kind: "figure", key: "3", pos: { pageIndex: 2, rects: [[50, 700, 100, 710]] } }];
        const doc: WvCfFound[] = [{ kind: "figure", key: "3", pos: { pageIndex: 4, rects: [[50, 300, 500, 310]] } }];
        expect(wvCfTargetsJoin([pageFound], doc).figure.get("3")).to.deep.include({ pageIndex: 4 });
        expect(wvCfTargetsJoin([pageFound, pageFound.map((f) => ({ ...f, pos: { ...f.pos, pageIndex: 7 } }))]).figure.get("3")).to.equal(null);
    });
    it("the cache: a released page keeps its targets; each page read once; `ver` moves only on a change", function () {
        const tc = new WvCfTargetCache();
        const cap = { pageIndex: 4, chars: page(["Figure 3. Sketch of the set-up."]) };
        const secs = () => SEC;
        expect(tc.update([cap], 1, secs, null)).to.equal(true);
        expect(tc.ver).to.equal(1);
        expect(tc.targets.figure.get("3")).to.deep.include({ pageIndex: 4 });
        expect(tc.targets.section.get("2")).to.deep.include({ pageIndex: 3 });
        // pdf.js releases page 4: the target stays, nothing changes.
        expect(tc.update([], 1, secs, null)).to.equal(false);
        expect(tc.targets.figure.get("3")).to.deep.include({ pageIndex: 4 });
        // Loaded again (a new chars array, the same text): read again, no change.
        expect(tc.update([{ pageIndex: 4, chars: page(["Figure 3. Sketch of the set-up."]) }], 1, secs, null)).to.equal(false);
        expect(tc.scans).to.equal(2);
        expect(tc.ver).to.equal(1);
        // The structure data's targets arrive: they win.
        const doc: WvCfFound[] = [{ kind: "figure", key: "3", pos: { pageIndex: 9, rects: [[50, 300, 500, 310]] } }];
        expect(tc.update([], 1, secs, doc)).to.equal(true);
        expect(tc.ver).to.equal(2);
        expect(tc.targets.figure.get("3")).to.deep.include({ pageIndex: 9 });
    });
    it("300 pages loaded five at a time: each read once, and fast (review F7)", function () {
        const tc = new WvCfTargetCache();
        const pages = Array.from({ length: 300 }, (_, k) => ({ pageIndex: k, chars: page(k % 50 === 7 ? ["Figure " + (k + 1) + ". A caption.", "and the text of the page goes on here."]
            : ["the text of page " + k + " goes on, as in figure 3 and equation (2), here.", "and on the next line too."]) }));
        const t0 = performance.now();
        let changes = 0;
        for (let k = 0; k < 300; k++) if (tc.update(pages.slice(Math.max(0, k - 4), k + 1), 1, () => [], null)) changes++;
        const ms = performance.now() - t0;
        expect(tc.scans).to.equal(300);
        // The first update, then one per caption page (8, 58, ..., 258).
        expect(changes).to.equal(7);
        expect(tc.targets.figure.size).to.equal(6);
        // About 5 ms measured; a regression to rescanning every loaded page each time is
        // five times the reads, a quadratic join much more.
        expect(ms, "ms for 300 loads").to.be.below(1500);
    });
    it("a PDF link, or an overlay Weavero added, is never hidden nor in the way", function () {
        const own = (o: WvCfOverlay): WvCfOverlay => ({ ...o, added: true });
        const c1 = page(["as in [5], see Fig. 3 here"]);
        const r1 = wvCfMatchPage({ pageIndex: 1, chars: c1 }, wvCfPrepare(SIAM), [own(citation(box(c1, "[5]"), [SIAM[4].text])),
            own(citation(box(c1, "Fig. 3", "3"), [SIAM[0].text])), link(box(c1, "Fig. 3", "3"), { pageIndex: 7, rects: [[60, 300, 60, 300]] })]);
        expect([r1.hide, adds(r1)]).to.deep.equal([[], [["[5]", [4]]]]);
        const d = ix(JFM2, "Driscoll"), c2 = page(["at a high Reynolds number (see the Appendix), as Driscoll & Nagel 2011 show"]);
        const r2 = wvCfMatchPage({ pageIndex: 1, chars: c2 }, wvCfPrepare(JFM2), [own(citation(box(c2, "Reynolds"), [JFM2[0].text])), link(box(c2, "Appendix"), destOf(0)),
            citation(box(c2, "Nagel 2011"), [JFM2[d].text]), link(box(c2, "Driscoll"), destOf(d)), own(citation(box(c2, "Nagel 2011"), [JFM2[d].text])), own(citation(box(c2, "Driscoll"), [JFM2[d].text]))]);
        expect([r2.hide, adds(r2)]).to.deep.equal([[2], [["Driscoll & Nagel 2011", [d]]]]);
    });
    it("\"[3, Fig. 2]\": the figure is the cited paper's, with Zotero's citation there or not", function () {
        const chars = page(["see [3, Fig. 2] there"]);
        for (const ovs of [[], [citation(box(chars, "[3, Fig. 2]"), [SIAM[2].text])]]) {
            expect(wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(SIAM), ovs).pending).to.deep.equal([]);
        }
    });
    it("equation 2a, a number in prose or alone on its line, a tag of two, a caption far below the text, maths on the line above", function () {
        const T = wvCfFindTargets([{ pageIndex: 4, chars: page(["u = v\t(2)"]) }, { pageIndex: 5, chars: page(["u = w\t(2a)"]) }]);
        expect(run(["it follows Eq. (2a) here"], JFM2, [], { targets: T }).res.refs.map((r) => r.target!.pageIndex)).to.deep.equal([5]);
        expect(wvCfPageTargets({ pageIndex: 1, chars: page(["the pressure follows Eq. (2)"]) })).to.deep.equal([]);
        expect(wvCfPageTargets({ pageIndex: 1, chars: page(["u = v + w", "(2)"]) })).to.deep.equal([]);
        const round = list(["(1) A. Smith, J. Jars 1 (2001) 1.", "(2) B. Jones, J. Jars 2 (2002) 2."]);
        expect(adds(run(["a = b, c = d\t(1, 2)", "holds here."], round).res)).to.deep.equal([]);
        const cap = page(["and the drop then hits the pool", "Figure 3. Sketch of the set-up."]);
        for (const c of cap.slice(cap.findIndex((x) => x.c === "F"))) c.rect = [c.rect[0], c.rect[1] - 40, c.rect[2], c.rect[3] - 40];
        expect(wvCfPageTargets({ pageIndex: 1, chars: cap }).map((f) => f.key)).to.deep.equal(["3"]);
        expect(adds(run(["the tip speed is {m:u}", "[3] in that paper."], SIAM).res)).to.deep.equal([["[3]", [2]]]);
    });
    it("the cache: a page read again with a new caption changes the targets; a new outline that says the same does not", function () {
        const tc = new WvCfTargetCache(), none = () => [];
        tc.update([{ pageIndex: 4, chars: page(["Figure 3. Sketch."]) }], 1, none, null);
        expect(tc.update([{ pageIndex: 4, chars: page(["Figure 3. Sketch.", "Figure 4. Another."]) }], 1, none, null)).to.equal(true);
        expect(tc.targets.figure.has("4")).to.equal(true);
        expect([tc.update([], 2, none, null), tc.ver]).to.deep.equal([false, 2]);
    });
    it("a hidden citation is no link; \"test Fig. 3\"; a link on the panel letter alone; a paragraph is no equation", function () {
        const c1 = page(["as shown in Fig. 3 here"]);
        const r1 = wvCfMatchPage({ pageIndex: 1, chars: c1 }, wvCfPrepare(SIAM), [citation(box(c1, "Fig. 3", "3"), [SIAM[0].text])]);
        expect([r1.hide, r1.refs, r1.pending.map((r) => r.text)]).to.deep.equal([[0], [], ["Fig. 3"]]);
        expect(run(["in the second test Fig. 3 shows it"], JFM2).res.pending.map((r) => r.text)).to.deep.equal(["Fig. 3"]);
        const c2 = page(["as Figure 4(a) shows"]);
        const r2 = wvCfMatchPage({ pageIndex: 1, chars: c2 }, wvCfPrepare(JFM2), [link(box(c2, "4(a)", "(a)"), destOf(0))]);
        expect([r2.refs, r2.pending.map((r) => r.text)]).to.deep.equal([[], ["Figure 4(a)"]]);
        expect(wvCfDocTargets({ content: [{ type: "paragraph", anchor: { pageRects: [[5, 100, 500, 400, 510]] }, content: [{ text: "as follows from the balance (2)" }] }] })).to.deep.equal([]);
    });
});

// ---------------------------------------------------------------- author-year: an OCR text layer

// Medwin et al. 1992 (J. Acoust. Soc. Am. 92, 1613), a scan whose OCR layer lost spaces: in the
// text ("Pumphreyet al.", "byMedwinandBeaky(1989)", "1.1mm.BeforeSnyder(1990)") and in the list
// ("andProsperetti", "WorthingtonA,.M.", "Longuet-HigginMs,. S.(1990)"). The strings are the
// paper's own, as pdf.js reads them (MJT 2026-12-05, "good test case to find more missing
// in-text citations"; page 1614).
describe("cite-find: author-year, an OCR text layer (Medwin et al. 1992)", function () {
    const OCR = list([
        "Kurgan,A. (1989). \"Underwater sound radiated by impacts and bubbles created by raindrops,\" M. S. thesis.",
        "Lemon, D. D., Farmer, D. M., and Watts, D. R. (1984). \"Acoustic measurements of wind speed and precipitation,\"",
        "Longuet-HigginMs,. S.(1990).\"An analytical model of sound production by raindrops,\"J. Fluid Mech. 214, 395-410.",
        "Medwin, H., and Beaky, M. M. (1989). \"Bubble sources of the Knudsen sea noise spectrum,\"J. Acoust.Soc.Am. 83, 112.",
        "Medwin,H., Kurgan,A., andNystuen,J.A. (1990). \"Impact and bubble sound from raindrops at normal and oblique incidences,\"",
        "Nystuen,J. A. (1986). \"Rainfall measurements using ambient noise,\"J. Acoust. Soc. Am. 79, 972-982.",
        "NystuenJ, .A. (1992).\"An explanation of the sound generated by light rain in the presence of wind,\" to appear.",
        "Nystuen,J.A., Ostwald,L. H., andMedwin,H. (1992). \"The hydroacoustics of a drop impact,\"J. Acoust.Soc.Am. 92, 10.",
        "Oguz,H. N., andProsperetti,A. (1990). \"Bubble entrainment by the impact of drops on liquid surfaces,\"J. Fluid Mech.",
        "PruppacherH,. R., andPitter,R. L. (1971).\"A semi-empirical determination of the shape of cloud and raindrops,\"",
        "Pumphrey,H. C., Crum,L. A., andBjorno,L. (1989). \"Underwater sound produced by individual drop impacts and rainfall,\"",
        "ScrimgerJ,.A., Evans,D. J.,McBean,G. A., Farmer,D. M., andKerman, B. R. (1987). \"Underwater noise due to rain,\"",
        "ScrimgerJ,.A., Evans,D. J.,andYee,W. (1989). \"Underwater noise due to rain - open ocean measurements,\"",
        "Snyder,D. E. (1990). \"Characteristics of sound radiation from large raindrops,\" M. S. thesis.",
        "WorthingtonA,.M. (1908).,4Study of Splashes (Longmans, Green, London).",
    ]);
    it("page 1614: the citations whose spaces the OCR lost, in the text or in the list", function () {
        const lines = [
            "smooth water surface perpendicularly(Pumphreyet",
            "al., 1989;Kurgan, 1989;Medwin et al., 1990). The ( Longuet-Hig-",
            "gins, 1990) theory and the splash shown by Worthington (1908).",
            "drops of diameter greater than 1.1mm.BeforeSnyder(1990) no data",
            "at Clinton Lake, IL (seeNystuen,1986).Diameters were found",
            "(Medwinet al., 1990) and byMedwinandBeaky(1989), analyzebdyNystuen(1992).",
        ];
        const chars = page(lines);
        // Zotero's own citation on "Kurgan, 1989" stays Zotero's.
        const { res } = run(lines, OCR, [citation(box(chars, "Kurgan, 1989"), [OCR[0].text])]);
        expect(adds(res)).to.deep.equal([
            ["Pumphreyet al., 1989", [ix(OCR, "Pumphrey")]],
            ["Medwin et al., 1990", [ix(OCR, "Medwin,H., Kurgan")]],
            ["Longuet-Hig-gins, 1990", [ix(OCR, "Longuet")]],
            ["Worthington (1908)", [ix(OCR, "Worthington")]],
            ["Snyder(1990)", [ix(OCR, "Snyder")]],
            ["Nystuen,1986", [ix(OCR, "Nystuen,J. A. (1986)")]],
            ["Medwinet al., 1990", [ix(OCR, "Medwin,H., Kurgan")]],
            ["MedwinandBeaky(1989)", [ix(OCR, "Medwin, H., and Beaky")]],
            ["Nystuen(1992)", [ix(OCR, "NystuenJ")]],
        ]);
        // Split by the line break: two rects, the first on the upper line.
        expect(res.add[0].rects).to.have.length(2);
        expect(res.add[2].rects).to.have.length(2);
        expect(res.hide).to.deep.equal([]);
    });
    it("a glued \"and\", a glued \"et al.\" and a run of years after it", function () {
        const { res } = run([
            "bubbles (Oguz and Prosperetti, 1990) as seen (e.g.,Lemonetal., 1984;Scrimgeret al., 1987, 1989)",
            "and PruppacherandPitter ( 1971) found.",
        ], OCR);
        expect(adds(res)).to.deep.equal([
            ["Oguz and Prosperetti, 1990", [ix(OCR, "Oguz")]],
            ["Lemonetal., 1984", [ix(OCR, "Lemon")]],
            ["Scrimgeret al., 1987", [ix(OCR, "ScrimgerJ,.A., Evans,D. J.,McBean")]],
            ["1989", [ix(OCR, "ScrimgerJ,.A., Evans,D. J.,andYee")]],
            ["PruppacherandPitter ( 1971)", [ix(OCR, "Pruppacher")]],
        ]);
    });
    it("an entry's year right after its initial (\"Smith, A.(1990)\") adds no author \"A\"", function () {
        const es = list(["Smith, A.(1990). A paper with no space before its year. J. Fluid Mech. 1, 1–2.", "Jones, B. (1991). Another. J. Fluid Mech. 2, 3–4."]);
        const { res } = run(["as Smith (1990) found"], es);
        expect(adds(res)).to.deep.equal([["Smith (1990)", [0]]]);
    });
    it("the words a lost space glued to a name are left out of its area (\"TheMiles(1957)\", \"deMacIntyre(1972)\")", function () {
        const es = list([
            "Miles, J. W., 1957: On the generation of surface waves by shear flows. J. Fluid Mech. 3, 185–204.",
            "MacIntyre, F. 1972 Flow patterns in breaking bubbles. J. Geophys. Res. 77, 5211–5228.",
        ]);
        const { res } = run(["over the waves. TheMiles(1957) approach, and the experiments deMacIntyre(1972) too."], es);
        expect(adds(res)).to.deep.equal([["Miles(1957)", [0]], ["MacIntyre(1972)", [1]]]);
    });
    it("a glued particle the entry itself writes stays in the area (\"[deLeeuwetal., 2000]\" for \"de Leeuw, G., ...\")", function () {
        const es = list([
            "de Leeuw, G., Neele, F. P. & Hill, M. 2000 Production of sea spray aerosol in the surf zone. J. Geophys. Res. 105, 29397–29409.",
            "MacIntyre, F. 1972 Flow patterns in breaking bubbles. J. Geophys. Res. 77, 5211–5228.",
        ]);
        const { res } = run(["The values of column burdens [e.g.,deLeeuwetal., 2000] and deMacIntyre(1972) differ."], es);
        expect(adds(res)).to.deep.equal([["deLeeuwetal., 2000", [0]], ["MacIntyre(1972)", [1]]]);
    });
    it("no split inside a real name: \"Bertrand (1990)\" is no Bert, \"McDonald (1990)\" no Donald", function () {
        const es = list(["Bert, A. (1990). A paper. J. Fluid Mech. 1, 1–2.", "Donald, B. (1990). Another. J. Fluid Mech. 2, 3–4."]);
        const { res } = run(["as Bertrand (1990) and McDonald (1990) showed, and DiMaggio (1990) too."], es);
        expect(res.add).to.deep.equal([]);
    });
    it("the plain reading comes first: \"Holland (1990)\" is Holland, never Holl and ...", function () {
        const es = list(["Holl, A. (1990). A paper. J. Fluid Mech. 1, 1–2.", "Holland, B. (1990). Another. J. Fluid Mech. 2, 3–4."]);
        const { res } = run(["as Holland (1990) showed"], es);
        expect(adds(res)).to.deep.equal([["Holland (1990)", [1]]]);
    });
    it("an accent's box on its letter, a 1900s year, skipped characters, a blank at a line's end, a line printed twice, a year first", function () {
        const es = list(["Lambert, E. & Dore\u0301, D. 2006 Bursting of a film. J. Tests 76, 236–242.", "Novic\u0301, I. 1998 Falling water. J. Tests 41, 309–325."]);
        const c1 = page(["as shown (Lambert & Dore\u0301 2006) in all."]), at = c1.findIndex((c) => c.c === "\u0301");
        c1[at - 1].lineBreakAfter = true;
        c1[at].rect = Array.from(c1[at - 1].rect);
        const a = wvCfMatchPage({ pageIndex: 1, chars: c1 }, wvCfPrepare(es), []).add;
        expect(a.map((x) => [x.entryIndexes, x.rects.length])).to.deep.equal([[[0], 1]]);
        expect(run(["in many articles (Novic1\u0301 998) in all."], es).res.add.map((x) => x.entryIndexes)).to.deep.equal([[1]]);
        const skip = (lines: string[], c: string) => { const cs = page(lines); cs.find((x) => x.c === c)!.flowClass = "excluded"; return cs; };
        const m = (chars: WvCfChar[], l: WvCfEntry[]) => adds(wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(l), []));
        expect(m(skip(["the run took 12 s*", "[5] agrees with it."], "*"), SIAM)).to.deep.equal([["[5]", [4]]]);
        expect(m(skip(["as Lar#vie (1990) saw"], "#"), BK)).to.deep.equal([["Larvie (1990)", [9]]]);
        expect(wvCfPageTargets({ pageIndex: 1, chars: skip(["The drop falls.*", "Figure 3. Sketch."], "*") }).map((f) => f.key)).to.deep.equal(["3"]);
        const nb = run(["the contact line. Following Kelvor &\u00a0", "Mikvas (1983), several studies"], BK);
        expect(nb.res.add[0].rects[0]).to.deep.equal(box(nb.chars, "Kelvor &")[0]);
        expect(m(page(["as in [3] here"]).concat(page(["as in [3] here"])), SIAM)).to.deep.equal([["[3]", [2]]]);
        expect(adds(run(["1990 was a wet year, as Larvie (1990) said."], BK).res)).to.deep.equal([["Larvie (1990)", [9]]]);
    });
});

// ---------------------------------------------------------------- a figure link Zotero's matcher sent to a paragraph

// Backhaus, Turitsyn & Ecke 2011 (Phys. Rev. Lett. 106, 104501), MJT 2026-12-05 06:43: "A
// reference to a figure still highlights a full paragraph". Zotero 11's text matcher ('matched')
// links every panel reference "1(d)" to a body paragraph holding the same text ("Figures
// 1(b)–1(d)", page 2), never to Figure 1; its box is smaller than the PDF's own link on the same
// digits, so the hover takes it. The PDF's own links point at the right figure (a point 12.84 pt
// above the FIG. 1 caption; FIG. 3's 181 pt above, at the column's top). Coordinates are the
// paper's (read-only dump <tmp>/cites1205/backhaus-raw.json); the strings its own.
describe("cite-find: a figure link Zotero's text matcher sent to a paragraph (Backhaus et al. 2011)", function () {
    const lines = [
        "fingers thickens and becomes unstable [see Fig. 1(d)]. For large H, as in Fig. 1",
        "and Fig. 3, the plumes merge; Figs. 1(b)–1(d) show it.",
    ];
    /** The paragraph "The development of the flow ... Figures 1(b)–1(d) ..." (page index 1). */
    const PARA = { pageIndex: 1, rects: [[325.4, 707, 560.3, 716], [315, 695, 560, 704.3], [315, 683, 560, 693.3]] };
    /** Zotero's matched destination on a caption: its block, first line first. */
    const CAP1 = { pageIndex: 1, rects: [[52, 482, 297, 491.2], [52, 470, 297, 479.5]] };
    const CAP3 = { pageIndex: 2, rects: [[315, 555.5, 560, 564.7], [315, 543.5, 560, 552.7]] };
    /** The PDF's own destinations: points. */
    const PT1 = { pageIndex: 1, rects: [[52, 504, 52, 504]] };
    const PT3 = { pageIndex: 2, rects: [[315, 746, 315, 746]] };
    /** The captions' first lines, as the structure data gives them (FIG. 1 on page index 1, FIG. 3 on 2). */
    const T1: WvCfFound = { kind: "figure", key: "1", pos: { pageIndex: 1, rects: [[51.93, 482, 92, 491.16]] } };
    const T3: WvCfFound = { kind: "figure", key: "3", pos: { pageIndex: 2, rects: [[314.99, 555.5, 355, 564.69]] } };
    /** The PDF's own link box: a little larger than Zotero's on the same digits. */
    const grow = (rs: number[][]) => rs.map((r) => [r[0] - 0.2, r[1] - 0.4, r[2] + 0.2, r[3] + 0.6]);
    function matchedOvs(chars: WvCfChar[]): WvCfOverlay[] {
        return [
            link(box(chars, "Fig. 1(d)", "1(d)"), PARA, "matched"),
            link(box(chars, "as in Fig. 1", "1"), CAP1, "matched"),
            link(box(chars, "Fig. 3", "3"), CAP3, "matched"),
            link(box(chars, "Figs. 1(b)", "1(b)"), PARA, "matched"),
            // The list's second number: Zotero's link covers all of it.
            link(box(chars, "1(b)–1(d)", "1(d)"), PARA, "matched"),
        ];
    }
    function ownOvs(chars: WvCfChar[]): WvCfOverlay[] {
        return [
            link(grow(box(chars, "Fig. 1(d)", "1(d)")), PT1),
            link(grow(box(chars, "as in Fig. 1", "1")), PT1),
            link(grow(box(chars, "Fig. 3", "3")), PT3),
            link(grow(box(chars, "Figs. 1(b)", "1(b)")), PT1),
            link(grow(box(chars, "1(b)–1(d)", "1(d)")), PT1),
        ];
    }
    const doc = () => wvCfPrepare(JFM2, wvCfStyle(JFM2));

    it("every figure reference with a matched link on its number is listed with both links (`relink`)", function () {
        const chars = page(lines);
        const res = wvCfMatchPage({ pageIndex: 2, chars }, doc(), matchedOvs(chars).concat(ownOvs(chars)));
        expect(res.relink.map((r) => [r.text, r.matched && r.matched.index, r.own && r.own.index])).to.deep.equal([
            ["Fig. 1(d)", 0, 5], ["Fig. 1", 1, 6], ["Fig. 3", 2, 7], ["Figs. 1(b)", 3, 8], ["1(d)", 4, 9],
        ]);
        expect(res.relink[0].matched!.dest).to.deep.equal(PARA);
    });
    it("a matched link to a paragraph gives way to the PDF's own link, stretched over the whole reference; a matched caption stays", function () {
        const chars = page(lines);
        const res = wvCfMatchPage({ pageIndex: 2, chars }, doc(), matchedOvs(chars).concat(ownOvs(chars)));
        const pick = wvCfPickLinks(res.relink, wvCfTargetsJoin([], [T1, T3]));
        // "Fig. 1(d)" and both numbers of "Figs. 1(b)–1(d)": Zotero's link hidden. "Fig. 1" and
        // "Fig. 3" keep Zotero's link to their caption (FIG. 3's own point is 181 pt above it).
        expect(pick.hide).to.deep.equal([0, 3, 4]);
        expect(pick.stretch.map((r) => [r.text, r.linkIndex, r.target && r.target.pageIndex])).to.deep.equal([
            ["Fig. 1(d)", 5, 1], ["Figs. 1(b)", 8, 1], ["1(d)", 9, 1],
        ]);
        expect(pick.stretch[0].rects).to.deep.equal(box(chars, "Fig. 1(d)"));
        expect(pick.link).to.deep.equal([]);
    });
    it("no PDF link on the number: a link to the caption in place of Zotero's", function () {
        const chars = page(lines);
        const res = wvCfMatchPage({ pageIndex: 2, chars }, doc(), matchedOvs(chars));
        const pick = wvCfPickLinks(res.relink, wvCfTargetsJoin([], [T1, T3]));
        expect(pick.hide).to.deep.equal([0, 3, 4]);
        expect(pick.stretch).to.deep.equal([]);
        expect(pick.link.map((r) => [r.text, r.target])).to.deep.equal([
            ["Fig. 1(d)", T1.pos], ["Figs. 1(b)", T1.pos], ["1(d)", T1.pos],
        ]);
    });
    it("no caption known, or two of one number: Zotero's links stay (no hide without proof)", function () {
        const chars = page(lines);
        const res = wvCfMatchPage({ pageIndex: 2, chars }, doc(), matchedOvs(chars).concat(ownOvs(chars)));
        const none = wvCfPickLinks(res.relink, wvCfTargetsJoin([], []));
        expect([none.hide, none.stretch, none.link]).to.deep.equal([[], [], []]);
        expect([wvCfPickLinks(res.relink, null).hide, wvCfPickLinks(res.relink, undefined).hide]).to.deep.equal([[], []]);
        const twice = wvCfPickLinks(res.relink, wvCfTargetsJoin([], [T1, { ...T1, pos: { pageIndex: 3, rects: [[52, 600, 92, 610]] } }, T3]));
        expect(twice.hide).to.deep.equal([]);
    });
    // Review of cites1205 (2026-12-05): the reader's preview net read every matched link's
    // destination again with a regex -- the ones judged here with proof too -- and a caption line
    // it did not know made a right link "missed". The links proven on their caption are named, and
    // cite-zones marks them for the net (`_wvCzOnCaption`).
    it("the matched links found on their caption are named (`onCaption`): the preview net trusts them", function () {
        const chars = page(lines);
        const res = wvCfMatchPage({ pageIndex: 2, chars }, doc(), matchedOvs(chars).concat(ownOvs(chars)));
        expect(wvCfPickLinks(res.relink, wvCfTargetsJoin([], [T1, T3])).onCaption).to.deep.equal([1, 2]);
        // No caption known: kept, but nothing proven.
        expect(wvCfPickLinks(res.relink, wvCfTargetsJoin([], [])).onCaption).to.deep.equal([]);
        expect(wvCfPickLinks(res.relink, null).onCaption).to.deep.equal([]);
    });
    // Review of cites1205 at f6697dd4 (2026-12-05): a destination counted as on its caption when
    // ANY of its boxes crossed it, while the preview (Zotero's, and the net) reads its first box:
    // a block that starts on the body line above the caption showed that body line, trusted.
    it("a matched destination is on its caption by its first box, the one the preview shows", function () {
        const chars = page(lines);
        // "as in Fig. 1": Zotero's block starts on a body line above FIG. 1's caption, then the caption.
        const ABOVE = { pageIndex: 1, rects: [[52, 500, 297, 509.2], CAP1.rects[0]] };
        const ovs = matchedOvs(chars);
        ovs[1] = link(box(chars, "as in Fig. 1", "1"), ABOVE, "matched");
        const res = wvCfMatchPage({ pageIndex: 2, chars }, doc(), ovs);
        const pick = wvCfPickLinks(res.relink, wvCfTargetsJoin([], [T1, T3]));
        expect(pick.onCaption).to.deep.equal([2]);
        expect(pick.hide).to.deep.equal([0, 1, 3, 4]);
        expect(pick.link.map((r) => r.text)).to.deep.equal(["Fig. 1(d)", "Fig. 1", "Figs. 1(b)", "1(d)"]);
    });
    it("one matched link over two numbers, right for one of them: kept (corpus, \"fig. 114\")", function () {
        const chars = page(["as the data of Figs. 1 and 3 show, and Fig. 1(d) too."]);
        // Zotero's one box over "1 and 3", to FIG. 3's caption; "Fig. 1(d)" to the paragraph.
        const ovs = [link(box(chars, "Figs. 1 and 3", "1 and 3"), CAP3, "matched"), link(box(chars, "Fig. 1(d)", "1(d)"), PARA, "matched")];
        const res = wvCfMatchPage({ pageIndex: 2, chars }, doc(), ovs);
        expect(res.relink.map((r) => [r.text, r.matched && r.matched.index])).to.deep.equal([["Figs. 1", 0], ["3", 0], ["Fig. 1(d)", 1]]);
        const pick = wvCfPickLinks(res.relink, wvCfTargetsJoin([], [T1, T3]));
        expect(pick.hide).to.deep.equal([1]);
        expect(pick.link.map((r) => r.text)).to.deep.equal(["Fig. 1(d)"]);
    });
    it("only figures and tables; equations and sections keep Zotero's link, and the PDF's own links alone change nothing", function () {
        const chars = page(["the pressure follows Eq. (2), see Sec. 3 and Table 2 there."]);
        const BODY = { pageIndex: 1, rects: [[315, 600, 560, 610]] };
        const ovs = [
            link(box(chars, "Eq. (2)", "2"), BODY, "matched"),
            link(box(chars, "Sec. 3", "3"), BODY, "matched"),
            link(box(chars, "Table 2", "2"), BODY, "matched"),
        ];
        const res = wvCfMatchPage({ pageIndex: 2, chars }, doc(), ovs);
        expect(res.relink.map((r) => [r.kind, r.text])).to.deep.equal([["table", "Table 2"]]);
        const TT: WvCfFound = { kind: "table", key: "2", pos: { pageIndex: 3, rects: [[50, 700, 120, 710]] } };
        const pick = wvCfPickLinks(res.relink, wvCfTargetsJoin([], [TT]));
        expect(pick.hide).to.deep.equal([2]);
        expect(pick.link.map((r) => [r.text, r.target])).to.deep.equal([["Table 2", TT.pos]]);
        // Case 7's links ('annotation' only): nothing to relink.
        const c7 = page(["as seen in Figure 4(a), the sheet breaks"]);
        expect(wvCfMatchPage({ pageIndex: 6, chars: c7 }, doc(), [link(box(c7, "Figure 4(a)", "4"), PT1)]).relink).to.deep.equal([]);
    });
    it("what the match lists does not depend on the targets", function () {
        const chars = page(lines);
        const ovs = matchedOvs(chars).concat(ownOvs(chars));
        const a = wvCfMatchPage({ pageIndex: 2, chars }, doc(), ovs);
        const b = wvCfMatchPage({ pageIndex: 2, chars }, doc(), ovs, wvCfTargetsJoin([], [T1, T3]));
        expect(b.relink).to.deep.equal(a.relink);
    });
    it("the caption's height on another page is no caption; one link over two panels is listed once", function () {
        const chars = page(["as Figs. 1(a) and 1(b) show it"]);
        const pick = (d: { pageIndex: number; rects: number[][] }) => wvCfPickLinks(wvCfMatchPage({ pageIndex: 2, chars }, doc(), [link(box(chars, "1(a) and 1(b)"), d, "matched")]).relink, wvCfTargetsJoin([], [T1]));
        expect(pick({ ...CAP1, pageIndex: 5 }).hide).to.deep.equal([0]);
        expect(pick(PARA).hide).to.deep.equal([0]);
        expect(pick(CAP1).onCaption).to.deep.equal([0]);
    });
});

describe("ref-dest: what a link's text names, and a caption's start (preview safety net)", function () {
    it("wvObjRefAt: the figure or table a link's spot names, with the text before it", function () {
        expect(wvObjRefAt("unstable [see Fig. ", "1(d)")).to.deep.equal({ kind: "figure", n: "1" });
        expect(wvObjRefAt("unstable [see ", "Fig. 1(d)")).to.deep.equal({ kind: "figure", n: "1" });
        expect(wvObjRefAt("thickness h. Figures 1(b)–", "1(d)")).to.deep.equal({ kind: "figure", n: "1" });
        expect(wvObjRefAt("as the data of Figs. 2(a) and ", "3")).to.deep.equal({ kind: "figure", n: "3" });
        expect(wvObjRefAt("as listed in ", "Table 2")).to.deep.equal({ kind: "table", n: "2" });
        expect(wvObjRefAt("in TABLE ", "4")).to.deep.equal({ kind: "table", n: "4" });
        expect(wvObjRefAt("as in figure ", "12b")).to.deep.equal({ kind: "figure", n: "12" });
        // Not a figure's: a citation, an equation, a section, a number in prose.
        expect(wvObjRefAt("see Ref. ", "12")).to.equal(null);
        expect(wvObjRefAt("follows Eq. ", "(3)")).to.equal(null);
        expect(wvObjRefAt("in Sec. ", "3")).to.equal(null);
        expect(wvObjRefAt("a configuration ", "3")).to.equal(null);
        expect(wvObjRefAt("", "")).to.equal(null);
    });
    it("wvIsCaptionStart: a line that starts the caption of that figure or table", function () {
        expect(wvIsCaptionStart("FIG. 1. (a) Schematic illustration of the Hele-Shaw cell", "figure", "1")).to.equal(true);
        expect(wvIsCaptionStart("FIG. 3 (color online). Nu vs Ra.", "figure", "3")).to.equal(true);
        expect(wvIsCaptionStart("Figure 1: A drop", "figure", "1")).to.equal(true);
        expect(wvIsCaptionStart("  Fig. 2. Sketch", "figure", "2")).to.equal(true);
        expect(wvIsCaptionStart("Table 2. Fluid properties", "table", "2")).to.equal(true);
        expect(wvIsCaptionStart("TABLE 2 Fluid properties", "table", "2")).to.equal(true);
        expect(wvIsCaptionStart("FIG. 10. Another", "figure", "1")).to.equal(false);
        expect(wvIsCaptionStart("FIG. 1. (a) Schematic", "table", "1")).to.equal(false);
        expect(wvIsCaptionStart("The development of the flow and mixture concentration is visualized", "figure", "1")).to.equal(false);
        expect(wvIsCaptionStart("Figure 1(b)–1(d) show the fingers", "figure", "1")).to.equal(false);
        expect(wvIsCaptionStart("", "figure", "1")).to.equal(false);
    });
    // Review of cites1205 (2026-12-05): the net runs on every 'matched' hover, and a caption it
    // does not recognise turns a right link into "missed" (its tint lost, or the PDF's own point
    // link shown instead). Caption first lines of the 325-paper corpus (relink-corpus2), each a
    // real one: Nature's "Fig. 1 a, ...", Springer's "Fig. 1 a Experimental ...", a dash after
    // the number, a middle dot, panels glued to the number, letter-spaced words, and the
    // supplementary series -- only against a reference of the same series.
    it("wvIsCaptionStart: the caption lines of the corpus the first rule missed", function () {
        expect(wvIsCaptionStart("Table 1—Descriptive Statistics", "table", "1")).to.equal(true);
        expect(wvIsCaptionStart("Fig. 1 a, Phase diagram for an aqueous solution of NaN03 (refs 20, 24) with axes", "figure", "1")).to.equal(true);
        expect(wvIsCaptionStart("Fig. 1 a Experimental set-up", "figure", "1")).to.equal(true);
        expect(wvIsCaptionStart("Fig. 5a-d. The splash evolution (pictures of different events at different times", "figure", "5")).to.equal(true);
        expect(wvIsCaptionStart("Fig. 2—a, x 0 = 1-2; b, x 0= 1-0;", "figure", "2")).to.equal(true);
        expect(wvIsCaptionStart("FIG. 3·", "figure", "3")).to.equal(true);
        expect(wvIsCaptionStart("Figure 22 a. écoulement en masse ; b. écoulement en tunnel", "figure", "22")).to.equal(true);
        expect(wvIsCaptionStart("T a b l e 7 . C o m p a r i s o n", "table", "7")).to.equal(true);
        expect(wvIsCaptionStart("Supplementary Figure 1. Sketch of the set-up", "figure", "1", "S")).to.equal(true);
        expect(wvIsCaptionStart("Extended Data Fig. 1 | Phase diagram", "figure", "1", "ED")).to.equal(true);
        expect(wvIsCaptionStart("Supplementary Table 2. Fluid properties", "table", "2", "S")).to.equal(true);
        // Still not a caption: a body line on the same words, a range, another number, another series.
        expect(wvIsCaptionStart("Figure 4 shows the evolution", "figure", "4")).to.equal(false);
        expect(wvIsCaptionStart("Figure 1 a and b show the drop", "figure", "1")).to.equal(false);
        expect(wvIsCaptionStart("Figure 1–3 show the fingers", "figure", "1")).to.equal(false);
        expect(wvIsCaptionStart("Fig. 1-2 compare", "figure", "1")).to.equal(false);
        expect(wvIsCaptionStart("Fig. 12 a, Phase diagram", "figure", "1")).to.equal(false);
        expect(wvIsCaptionStart("Supplementary Figure 1. Sketch", "figure", "1")).to.equal(false);
        expect(wvIsCaptionStart("Extended Data Fig. 1 | Phase diagram", "figure", "1", "S")).to.equal(false);
        expect(wvIsCaptionStart("Fig. 1. Sketch", "figure", "1", "S")).to.equal(false);
    });
    // Review of cites1205 at f6697dd4 (2026-12-05): the panel rule took body lines that open on
    // "Figure N" with panel letters for captions -- a comma after any panel letter, a dash or a
    // parenthesis after a panel ("a-c shows": the range's hyphen read as a caption's dash) -- so
    // the net trusted a Zotero link landing on such a paragraph: Backhaus again, for every paper
    // that cites panels. After a panel a comma counts only before a capital (Nature's "a, Phase"),
    // and the dash and "(" only right after the number.
    it("wvIsCaptionStart: a body line that opens on a figure's panel letters is no caption", function () {
        const body: Array<[string, string]> = [
            ["Figure 1a, b shows the evolution", "1"],
            ["Figure 1a, b and c show the", "1"],
            ["Fig. 1 a, b show that", "1"],
            ["Fig. 2a, the drop", "2"],
            ["Figure 3 a, b and c", "3"],
            ["Fig. 1 b, c, d show", "1"],
            ["Fig. 1 a, c (top)", "1"],
            ["Figure 1 a-c shows", "1"],
        ];
        for (const [t, n] of body) expect(wvIsCaptionStart(t, "figure", n), t).to.equal(false);
        const captions: Array<[string, "figure" | "table", string, ("S" | "ED")?]> = [
            ["Table 1—Descriptive Statistics", "table", "1"],
            ["Fig. 1 a, Phase diagram", "figure", "1"],
            ["Fig. 1 a Experimental set-up", "figure", "1"],
            ["Fig. 5a-d. The splash evolution", "figure", "5"],
            ["Fig. 2—a, x 0 = 1-2; b", "figure", "2"],
            ["FIG. 3·", "figure", "3"],
            ["Figure 22 a. écoulement en masse", "figure", "22"],
            ["T a b l e 7 . C o m p a r i s o n", "table", "7"],
            ["Supplementary Figure 1. Sketch", "figure", "1", "S"],
            ["Extended Data Fig. 1 | Setup", "figure", "1", "ED"],
            ["Supplementary Table 2. Values", "table", "2", "S"],
            ["SUPPLEMENTARY FIGURE 1. x", "figure", "1", "S"],
            ["Fig.1", "figure", "1"],
            ["Fig.1 Sketch", "figure", "1"],
            ["Fig.1. Sketch", "figure", "1"],
            ["FIGURE 1", "figure", "1"],
            ["Fig. 1:", "figure", "1"],
            ["Fig. 1 | a, Phase", "figure", "1"],
            ["Fig. 1 (a) Phase", "figure", "1"],
            ["FIG. 3 (color online). Nu vs Ra.", "figure", "3"],
            ["Figure 1 – Sketch", "figure", "1"],
            ["Fig. 1 —", "figure", "1"],
            ["F I G U R E 3 . Sketch", "figure", "3"],
        ];
        for (const [t, k, n, s] of captions) expect(wvIsCaptionStart(t, k, n, s), t).to.equal(true);
    });
    // Review of cites1205 at 2b429c92 (2026-12-05, probe2): a "(" right after the number let any
    // aside through ("Figure 2 (a) shows the evolution"), and the comma before a capital after a
    // panel let a Nature body line through when the capital opens another reference ("Fig. 1b,
    // Extended Data Fig. 3 and"). The aside now ends with what ends a caption's number (a stop or
    // a capital; a longer one the line's end, as Annual Reviews' "(Figure appears on preceding
    // page)"), the capital names no other figure, table, movie, section or equation; and a
    // panel then an em or en dash before a capital is a caption ("Fig. 2 a — Phase diagram").
    it("wvIsCaptionStart: an aside or a list naming another reference after the number is no caption", function () {
        const body: Array<[string, "figure" | "table", string]> = [
            ["Figure 2 (a) shows the evolution of the radius", "figure", "2"],
            ["Fig. 2 (b) and (c) show that", "figure", "2"],
            ["Figure 3 (top) shows the", "figure", "3"],
            ["Table 1 (a) lists", "table", "1"],
            ["Fig. 1b, Extended Data Fig. 3 and", "figure", "1"],
            ["Fig. 2a, Supplementary Movie 1)", "figure", "2"],
            ["Fig. 3a, Table 1 and", "figure", "3"],
            ["Fig. 1 a, Fig. 2 b", "figure", "1"],
            ["Fig. 1 a–c show", "figure", "1"],
            ["Table2 ( Robinson et al.,2000 ). In our implementation", "table", "2"],
            ["Figure 5 (c)). They investigated", "figure", "5"],
        ];
        for (const [t, k, n] of body) expect(wvIsCaptionStart(t, k, n), t).to.equal(false);
        const captions: Array<[string, "figure" | "table", string]> = [
            ["Fig. 1 (a) Phase", "figure", "1"],
            ["Fig. 1 (a) Schematic", "figure", "1"],
            ["FIG. 2 (color online). Nu vs Ra", "figure", "2"],
            ["Fig. 1 (a)", "figure", "1"],
            ["Figure 22 (Figure appears on preceding page)", "figure", "22"],
            ["Fig. 1 a, Phase diagram", "figure", "1"],
            ["Fig. 1 | a, Phase", "figure", "1"],
            ["Fig. 2 a — Phase diagram", "figure", "2"],
            ["Fig. 2a – Phase diagram", "figure", "2"],
        ];
        for (const [t, k, n] of captions) expect(wvIsCaptionStart(t, k, n), t).to.equal(true);
    });
    // Review of cites1205 at 0c90c114 (2026-12-05, probe3): a panel's em / en dash took any capital
    // ("Fig. 2a—Supplementary Fig. 4 shows"); a "(" after an aside let a second aside through to a
    // verb ("Figure 2 (a) (b) show the"), while an aside range before a capital, RSC's "Fig. 3
    // (a)–(c) SEM images", was lost; and the list of other references missed "SI Appendix", "Supp.",
    // "ED", "Methods", "Appendix", "Equation", "Chapter".
    it("wvIsCaptionStart: a dash, a second aside or an abbreviated reference after a panel is no caption", function () {
        const body: Array<[string, "figure" | "table", string]> = [
            ["Fig. 2a—Supplementary Fig. 4 shows", "figure", "2"],
            ["Fig. 1 a–Fig. 1 c show", "figure", "1"],
            ["Figure 2 (a) (b) show the", "figure", "2"],
            ["Fig. 2 (a) (Supplementary Movie 1) shows", "figure", "2"],
            ["Fig. 4 (a)–(c) show that", "figure", "4"],
            ["Fig. 2a, SI Appendix, Fig. S3", "figure", "2"],
            ["Fig. 1b, Equation 3 gives", "figure", "1"],
            ["Fig. 3c, Appendix B) and", "figure", "3"],
            ["Fig. 2a, Supp. Fig. 1 and", "figure", "2"],
            ["Fig. 2a, ED Fig. 3", "figure", "2"],
            ["Fig. 1d, Methods).", "figure", "1"],
            ["Fig. 2a, Chapter 3", "figure", "2"],
        ];
        for (const [t, k, n] of body) expect(wvIsCaptionStart(t, k, n), t).to.equal(false);
        const captions: Array<[string, "figure" | "table", string]> = [
            ["Fig. 3 (a)–(c) SEM images of the surface", "figure", "3"],
            ["FIG. 3 (Color online) (a) Sketch", "figure", "3"],
            ["FIG. 2 (color online). Nu", "figure", "2"],
            ["Fig. 1 (a) Phase", "figure", "1"],
            ["Fig. 2 a — Phase diagram", "figure", "2"],
            ["Fig. 1 a, Phase diagram", "figure", "1"],
        ];
        for (const [t, k, n] of captions) expect(wvIsCaptionStart(t, k, n), t).to.equal(true);
    });
    // Review of cites1205 at 2d867ef1 (2026-12-05, probe4): two or more asides that end the line
    // were no caption ("Fig. 1 (a) (b)"; a single one was); "Equation", "Chapter", "Methods" and
    // "Appendix" blocked a Nature panel's title ("a, Equation of state of water"), where they name
    // another reference only before its number ("Equation 3", "Appendix B", "Methods)"); and a
    // capital after an aside, or after a dash right after the number, skipped the other-reference
    // check ("Fig. 2 (a) Supplementary Movie 1 shows", "Fig. 2—Supplementary Fig. 4 shows").
    it("wvIsCaptionStart: asides that end the line, a panel title on Equation or Chapter, another reference after an aside or a dash", function () {
        const captions: Array<[string, "figure" | "table", string]> = [
            ["FIG. 3 (Color online) (a)", "figure", "3"],
            ["Fig. 1 (a) (b)", "figure", "1"],
            ["Fig. 2 a, Equation of state of water", "figure", "2"],
            ["Fig. 2 a, Equation-of-state measurements", "figure", "2"],
            ["Fig. 4 a — Chapter overview", "figure", "4"],
            ["Fig. 1 a, Methods of preparation", "figure", "1"],
            ["Fig. 2 (a) Snapshots", "figure", "2"],
            ["Table 1—Descriptive statistics", "table", "1"],
            ["Figure 1—figure supplement 1.", "figure", "1"],
            ["Table 3 (continued)", "table", "3"],
            // A dash's title may open on such a word: only a reference's shape (a number after
            // it) is another reference (corpus, relink-count3 at the first fix of this round).
            ["Figure 5 - Figures de Chladni observées aux fréquences : 46 Hz", "figure", "5"],
            ["Table 2 — Supplementary data of the runs", "table", "2"],
            // The same after an aside (review of cites1205 at a70294ac).
            ["FIG. 4 (a) Sections of the jet", "figure", "4"],
            ["Fig. 2 (a) Extended view of the neck", "figure", "2"],
        ];
        for (const [t, k, n] of captions) expect(wvIsCaptionStart(t, k, n), t).to.equal(true);
        const body: Array<[string, "figure" | "table", string]> = [
            ["Fig. 2 — Extended Data Fig. 3 shows", "figure", "2"],
            ["Fig. 2—Movie S1 shows", "figure", "2"],
            ["Fig. 2 (a) Supplementary Movie 1 shows", "figure", "2"],
            ["Fig. 2—Supplementary Fig. 4 shows", "figure", "2"],
            ["Fig. 2 – Fig. 3 show", "figure", "2"],
            ["Fig. 3 (a) (b) Extended Data Fig. 2", "figure", "3"],
            ["Fig. 2a, Equation (4) gives", "figure", "2"],
            ["Fig. 1d, Methods; and", "figure", "1"],
            ["Fig. 3c, Appendix 2 and", "figure", "3"],
            ["Fig. 2a, Chapters 3 and 4", "figure", "2"],
        ];
        for (const [t, k, n] of body) expect(wvIsCaptionStart(t, k, n), t).to.equal(false);
    });
    // Review of cites1205 at 2d867ef1 (2026-12-05, redos.mts): the repeated asides' optional dash
    // left each space between two asides to either of two `\s*`, so a line of k asides ending in no
    // stop was tried 2^k ways (one space) or 3^k (two): 6.9 s for 18 asides, on the main thread.
    it("wvIsCaptionStart: a long run of asides ending in a small letter is read at once", function () {
        for (const sep of [" ", "  ", "   ", " – ", "–", " -  "]) {
            const t = "Fig. 1 " + Array.from({ length: 30 }, () => "(a)").join(sep) + " show";
            const t0 = performance.now();
            const r = wvIsCaptionStart(t, "figure", "1");
            const ms = performance.now() - t0;
            expect(r, t).to.equal(false);
            // Linear: well under 1 ms measured; exponential was 3^30 tries for the two spaces.
            expect(ms, "ms for " + JSON.stringify(sep)).to.be.below(200);
        }
    });
    it("wvObjRefAt: a supplementary or Extended Data figure / table is its own series", function () {
        expect(wvObjRefAt("as shown in Supplementary ", "Fig. 1")).to.deep.equal({ kind: "figure", n: "1", series: "S" });
        expect(wvObjRefAt("(Supplementary Fig. ", "3b)")).to.deep.equal({ kind: "figure", n: "3", series: "S" });
        expect(wvObjRefAt("see Extended Data ", "Fig. 2")).to.deep.equal({ kind: "figure", n: "2", series: "ED" });
        expect(wvObjRefAt("listed in Supplementary Table ", "1")).to.deep.equal({ kind: "table", n: "1", series: "S" });
        expect(wvObjRefAt("in Supplemental Figs. 2 and ", "4")).to.deep.equal({ kind: "figure", n: "4", series: "S" });
        // The main series: no `series`, as before.
        expect(wvObjRefAt("unstable [see Fig. ", "1(d)")).to.deep.equal({ kind: "figure", n: "1" });
        expect(wvObjRefAt("the supplementary data and Fig. ", "2")).to.deep.equal({ kind: "figure", n: "2" });
    });
});

// ---------------------------------------------------------------- supplementary and Extended Data figures

// Review of cites1205 (2026-12-05): "Supplementary Fig. 1", "Extended Data Fig. 2", "Supplementary
// Table 1" were read as the main Figure 1 / Figure 2 / Table 1 (nothing looked at the words
// before), and the captions "Supplementary Figure 1." / "Extended Data Fig. 1 |" (anchored at a
// line's start) were never targets. So Zotero's RIGHT matched link on such a reference was hidden,
// and the reference sent to the main figure's caption -- 14 such links added over the 325-paper
// corpus (a Nature Communications paper: "(Supplementary Fig. 5a" -> "Fig. 5 | Apical domain").
describe("cite-find: a supplementary or Extended Data figure is its own series", function () {
    const lines = [
        "the hinge cells (Supplementary Fig. 1a) and the plate (Fig. 1b) differ; see",
        "Extended Data Fig. 2 and Supplementary Table 1 for the rest.",
    ];
    const doc = () => wvCfPrepare(JFM2, wvCfStyle(JFM2));
    const MAIN1: WvCfFound = { kind: "figure", key: "1", pos: { pageIndex: 3, rects: [[52, 482, 92, 491]] } };
    const MAIN2: WvCfFound = { kind: "figure", key: "2", pos: { pageIndex: 4, rects: [[52, 482, 92, 491]] } };
    const MAINT1: WvCfFound = { kind: "table", key: "1", pos: { pageIndex: 5, rects: [[52, 700, 92, 710]] } };
    const SUPP1: WvCfFound = { kind: "figure", key: "S:1", pos: { pageIndex: 9, rects: [[52, 482, 92, 491]] } };
    const ED2: WvCfFound = { kind: "figure", key: "ED:2", pos: { pageIndex: 10, rects: [[52, 482, 92, 491]] } };
    const SUPPT1: WvCfFound = { kind: "table", key: "S:1", pos: { pageIndex: 11, rects: [[52, 700, 92, 710]] } };

    it("each reference carries its series; the main one none", function () {
        const res = wvCfMatchPage({ pageIndex: 1, chars: page(lines) }, doc(), []);
        expect(res.pending.map((r) => [r.text, r.kind, r.number, r.series])).to.deep.equal([
            ["Fig. 1a", "figure", "1", "S"], ["Fig. 1b", "figure", "1", undefined], ["Fig. 2", "figure", "2", "ED"], ["Table 1", "table", "1", "S"],
        ]);
    });
    it("an unlinked reference goes to its own series' caption, never the main figure's", function () {
        const res = wvCfMatchPage({ pageIndex: 1, chars: page(lines) }, doc(), []);
        const onlyMain = wvCfResolve(res.pending, wvCfTargetsJoin([], [MAIN1, MAIN2, MAINT1]));
        expect(onlyMain.map((r) => [r.text, r.target])).to.deep.equal([["Fig. 1b", MAIN1.pos]]);
        const all = wvCfResolve(res.pending, wvCfTargetsJoin([], [MAIN1, MAIN2, MAINT1, SUPP1, ED2, SUPPT1]));
        expect(all.map((r) => [r.text, r.target])).to.deep.equal([
            ["Fig. 1a", SUPP1.pos], ["Fig. 1b", MAIN1.pos], ["Fig. 2", ED2.pos], ["Table 1", SUPPT1.pos],
        ]);
    });
    it("Zotero's matched link on a supplementary reference is never judged against the main caption", function () {
        const chars = page(lines);
        const SCAP = { pageIndex: 9, rects: [[52, 482, 297, 491]] };
        const ovs = [
            link(box(chars, "Supplementary Fig. 1a", "1a"), SCAP, "matched"),
            link(box(chars, "Extended Data Fig. 2", "2"), { pageIndex: 10, rects: [[52, 482, 297, 491]] }, "matched"),
        ];
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), ovs);
        expect(res.relink.map((r) => [r.text, r.series])).to.deep.equal([["Fig. 1a", "S"], ["Fig. 2", "ED"]]);
        // Only the main captions known: no proof against the links -- kept (rule d).
        const main = wvCfPickLinks(res.relink, wvCfTargetsJoin([], [MAIN1, MAIN2]));
        expect([main.hide, main.stretch, main.link]).to.deep.equal([[], [], []]);
        // Their own captions known: on them (rule a).
        const own = wvCfPickLinks(res.relink, wvCfTargetsJoin([], [MAIN1, MAIN2, SUPP1, ED2]));
        expect(own.hide).to.deep.equal([]);
        expect(own.onCaption).to.deep.equal([0, 1]);
    });
    it("a long blank inside a line is read once", function () {
        const chars = page(["Figure 3. A main figure.", "Figure 4. A" + "\u00a0".repeat(120000) + "b"]);
        const t0 = Date.now();
        const found = wvCfPageTargets({ pageIndex: 9, chars });
        expect(Date.now() - t0).to.be.below(1500);
        expect(found.map((f) => f.key)).to.include("3");
    });
    it("a supplementary caption is a target of its own series, never the main number's, and no reference itself", function () {
        const cap = page([
            "Supplementary Figure 1. Sketch of the set-up and the drop.",
            "Extended Data Fig. 2 | Phase diagram of the solution.",
            "Supplementary Table 1. Fluid properties.",
            "Figure 3. A main figure.",
        ]);
        const found = wvCfPageTargets({ pageIndex: 9, chars: cap });
        expect(found.map((f) => [f.kind, f.key])).to.deep.equal([["figure", "S:1"], ["figure", "ED:2"], ["table", "S:1"], ["figure", "3"]]);
        // The caption's own words are no reference to it.
        const res = wvCfMatchPage({ pageIndex: 9, chars: cap }, doc(), []);
        expect(res.pending.concat(res.refs).map((r) => r.text)).to.deep.equal([]);
        // The structure data's caption blocks, the same.
        const node = (text: string, y: number) => ({ type: "caption", anchor: { pageRects: [[9, 52, y, 297, y + 9]] }, content: [{ text }] });
        const doc2 = wvCfDocTargets({ content: [node("Supplementary Figure 1. Sketch", 700), node("Extended Data Fig. 2 | Phase", 600), node("Supplementary Table 1. Fluid", 500), node("FIG. 3. Main", 400)] });
        expect(doc2.map((f) => [f.kind, f.key])).to.deep.equal([["figure", "S:1"], ["figure", "ED:2"], ["table", "S:1"], ["figure", "3"]]);
        const viaOpts = wvCfFindTargets([], { captions: [{ text: "Extended Data Fig. 2 | Phase", pageIndex: 10, rects: [[52, 482, 297, 491]] }] });
        expect([viaOpts.figure.has("2"), viaOpts.figure.has("ED:2")]).to.deep.equal([false, true]);
    });
});

describe("cite-find: bare words Zotero links to a reference list it cut in the wrong places (citefp, MJT 2026-12-20 22:30)", function () {
    // A synthetic AIP-style list, labels glued to the names. Zotero 11 cut such a list (a
    // paper of 2026) between the wrong places: each of its "references" the tail of entry k
    // and the head of k + 1, so its text matcher linked title words ("Reynolds", "University",
    // "Phys") and volume numbers ("14", "Ref. 48") to those cuts.
    const texts = [
        "1 M. Rein, “Phenomena of liquid drop impact on solid and liquid surfaces,” Fluid Dyn. Res. 12, 61 (1993).",
        "2 C. Josserand and S. T. Thoroddsen, “Drop impact on a solid surface,” Annu. Rev. Fluid Mech. 48, 365 (2016).",
        "3 C. Josserand and S. Zaleski, “Droplet splashing on a thin liquid film,” Phys. Fluids 15, 1650 (2003).",
        "4 G. Agbaglah, S. T. Thoroddsen, and K. Fezzaa, “Early dynamics of a drop impact on a deep pool,” Phys. Fluids 22, 1 (2010).",
        "5 P. A. Davidson, An Introduction to Magnetohydrodynamics (Cambridge University Press, 2017), Vol. 55.",
        "6 M.-J. Ni, R. Munipalli, and N. B. Morley, “A current density conservative scheme for incompressible MHD flows at a low magnetic Reynolds number. Part I,” J. Comput. Phys. 227, 174 (2007).",
        "7 J. Zhang and M.-J. Ni, “Direct simulation of multi-phase MHD flows on an unstructured grid,” J. Comput. Phys. 270, 345 (2014).",
        "8 O. Worthington, “On the forms assumed by drops of liquids,” Proc. R. Soc. Manchester 14, 1874 (1875).",
        "9 J.-B. Zhu, Z.-H. Wan, and X.-C. Wang, “Modeling of sea spray droplets in a turbulent boundary layer,” J. Fluid Mech. 900, 1 (2020).",
        "10 X. Yang, F. Chen, and N. Miljkovic, “Droplet jumping: effects of droplet size and surface structure,” Phys. Rev. Fluids 5, 2 (2020).",
        "11 S. Chen, L. Wu, and P. Liu, “Wave patterns behind a drop impacting a pool,” J. Fluid Mech. 950, 3 (2022).",
        "12 L. V. Zhang, J. Toole, and K. Fezzaa, “Splashing from drops impacting a bath,” J. Fluid Mech. 703, 402 (2012).",
    ];
    const es = list(texts, { labelKind: "glued" });
    const zf = { raised: 9, square: 0 };
    const body = (t: string) => t.replace(/^\d+ /, "");
    const lab = (k: number) => texts[k].split(" ")[0];
    /** Zotero's cut: the tail of entry k from `from`, then entry k + 1's label glued to its head. */
    const cut = (k: number, from: string) => texts[k].slice(texts[k].indexOf(from)) + lab(k + 1) + body(texts[k + 1]).slice(0, 70);
    const doc = () => wvCfPrepare(es, wvCfStyle(es, zf));
    it("the style is numbered", function () {
        expect(doc().style.numbered).to.equal(true);
    });
    it("\"Reynolds\" of \"a wide range of Reynolds numbers\", \"University\" in an address, \"Phys\" of \"Cite as: Phys. Fluids\": hidden", function () {
        const chars = page([
            "^{1}School of Energy, Changzhou University, Changzhou 213164, China",
            "Cite as: Phys. Fluids 38, 112107 (2026); doi: 10.1063/5.0000000",
            "We consider a wide range of Reynolds numbers (Re = 2700) here.",
        ]);
        const ovs = [
            citation(box(chars, "Changzhou University", "University"), [cut(4, "University")]),
            citation(box(chars, "Cite as: Phys.", "Phys"), [cut(5, "Phys.")]),
            citation(box(chars, "of Reynolds numbers", "Reynolds"), [cut(5, "Reynolds")]),
        ];
        const res = wvCfMatchPage({ pageIndex: 0, chars }, doc(), ovs);
        expect(res.hide).to.deep.equal([0, 1, 2]);
        expect(adds(res)).to.deep.equal([]);
    });
    it("\"Chen et al.^{11}\" sent to a cut of entries 3 / 4 or of 10 / 11: hidden, the raised 11 added; to entry 11's own text: kept", function () {
        const chars = page(["dyed water drop. Recently, Chen et al.^{11} conducted experiments."]);
        // A cut of entry 10's tail and entry 11's head names 11, but Zotero's popup would show
        // the cut and land on entry 10: hidden too, the raised 11 added to its one entry.
        const ovs = [citation(box(chars, "Chen et al."), [cut(9, "F. Chen")])];
        const named = wvCfMatchPage({ pageIndex: 1, chars }, doc(), ovs);
        expect(named.hide).to.deep.equal([0]);
        expect(adds(named)).to.deep.equal([["11", [10]]]);
        const own = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Chen et al."), [texts[10]])]);
        expect(own.hide).to.deep.equal([]);
        const wrong = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Chen et al."), [cut(2, "Phys. Fluids 15")])]);
        expect(wrong.hide).to.deep.equal([0]);
        expect(adds(wrong)).to.deep.equal([["11", [10]]]);
    });
    it("a raised 12 sent to a cut of entries 8 / 9, \"Ref. 11\" to one of entries 2 / 3: hidden; Weavero's own added", function () {
        const chars = page(["combustion engines,^{12} and pesticide spraying. While our previous work (Ref. 11) focused"]);
        const ovs = [
            citation(box(chars, "engines,12", "12"), [cut(7, "Manchester 14")]),
            citation(box(chars, "(Ref. 11)", "11"), [cut(1, "Rev. Fluid Mech. 48")]),
        ];
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), ovs);
        expect(res.hide).to.deep.equal([0, 1]);
        expect(adds(res)).to.deep.equal([["12", [11]], ["11", [10]]]);
    });
    it("\"Refs. 3 and 4\", \"Refs. 5-7\", \"Ref. 12\": added in a raised-number paper; \"Ref. 99\" (no entry 99) and a raised \"Ref.^{2}\" are not", function () {
        const chars = page(["as in Refs. 3 and 4, also Refs. 5-7 and Ref. 12. Not Ref. 99 nor Ref.^{2} here."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), []);
        expect(adds(res)).to.deep.equal([["3 and 4", [2, 3]], ["5-7", [4, 5, 6]], ["12", [11]], ["2", [1]]]);
    });
    it("a cut that holds the cited entry among others (\"^{3}\" sent to entries 2 / 3): hidden, Weavero's 3 added to entry 3; its own text: kept", function () {
        const chars = page(["the splash of a drop on a film,^{3} as seen before."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "film,3", "3"), [cut(1, "Annu. Rev.")])]);
        expect(res.hide).to.deep.equal([0]);
        expect(adds(res)).to.deep.equal([["3", [2]]]);
        const own = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "film,3", "3"), [texts[2]])]);
        expect([own.hide, adds(own)]).to.deep.equal([[], []]);
    });
    it("in a caption (text the finder skips): Zotero's \"Phys\" and its number sent to a piece hidden, its own entry's citation kept, nothing added", function () {
        const lines = ["Detailed information can be found in Ref. 2. The background is reproduced", "with permission from Wu et al., Phys. Fluids 37, 022101 (2025), as in Ref. 3 here."];
        const chars = page(lines, { 1: "auxiliary" });
        const ovs = [
            citation(box(chars, "et al., Phys.", "Phys"), [cut(5, "Phys.")]),
            citation(box(chars, "in Ref. 3", "3"), [cut(1, "Annu. Rev.")]),
            citation(box(chars, "in Ref. 3", "3"), [texts[2]]),
        ];
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), ovs);
        expect(res.hide).to.deep.equal([0, 1]);
        expect(adds(res)).to.deep.equal([["2", [1]]]);
    });
    it("a name with no number after it is hidden, \"Hand et al. [7]\" stays (B7)", function () {
        const chars = page(["as Hand et al. [7] showed, and as Larvie also found"]);
        const ovs = [citation(box(chars, "Hand et al."), [SIAM[6].text]), citation(box(chars, "Larvie also", "Larvie"), [SIAM[5].text])];
        const res = wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(SIAM, wvCfStyle(SIAM)), ovs);
        expect(res.hide).to.deep.equal([1]);
    });
    it("a linked word stays only when its citation's number follows it", function () {
        const rows: Array<[string[], string, number, number[]]> = [
            [["the Differential Equations, Cambridge University Press London [5]"], "Differential", 4, [0]],
            [["(for Reynolds <5) here"], "Reynolds", 4, [0]],
            [["the Reynolds (5 runs with water were made here, others with oil)"], "Reynolds", 4, [0]],
            [["as Hand et al. [7] showed"], "Hand et al.", 5, [0]],
            [["as Larvie (Ref. 6) showed"], "Larvie", 5, []],
            [["as shown by Hand et al.", "12 Running head", "[7] and others"], "Hand et al.", 6, []],
        ];
        for (const [lines, on, k, hide] of rows) {
            const chars = page(lines, lines.length > 1 ? { 1: "excluded" } : {});
            expect(wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(SIAM), [citation(box(chars, on), [SIAM[k].text])]).hide, lines[0]).to.deep.equal(hide);
        }
    });
    it("a raised number, an index, another list's entry, a dash alone: hidden; a raised \"[3]\": kept", function () {
        const far = "[5] Z. Elsewhere, Tides, J. Far 1 (1999).";
        const rows: Array<[string, string, string, string, number[]]> = [
            ["as many authors saw^{3} and in [5]", "saw3", "3", SIAM[2].text, [0]],
            ["drops on the walls^{[3]} as before", "walls[3]", "[3]", SIAM[2].text, []],
            ["the matrix A[1, 2] is full", "A[1, 2]", "2", SIAM[1].text, [0]],
            ["as in [7] here", "[7]", "[7]", far, [0]],
            ["as in [3–5] here", "[3–5]", "–", SIAM[3].text, [0]],
        ];
        for (const [l, ctx, part, ref, hide] of rows) {
            const chars = page([l]);
            expect(wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(SIAM), [citation(box(chars, ctx, part), [ref])]).hide, l).to.deep.equal(hide);
        }
    });
    it("labels kept apart from the text: the authors, and which number an entry has", function () {
        const es: WvCfEntry[] = ["Drops", "Jets", "Films"].map((w, k) => ({ text: "Namely, A., Otherly, B. & Thirdly, C. " + w + " in jars, J. Jars 1 (2001) 1.",
            label: "[" + (k + 1) + "]", rects: [[LIST_PAGE, 50, 700 - 30 * k, 500, 710 - 30 * k]] }));
        const doc = wvCfPrepare(es), chars = page(["as in [2] and in [3] here"]);
        expect(doc.parsed[0].authors).to.deep.equal(["namely", "otherly", "thirdly"]);
        const ovs = ["[2]", "[3]"].map((n) => citation(box(chars, n), [es[1].text]));
        expect(wvCfMatchPage({ pageIndex: 1, chars }, doc, ovs).hide).to.deep.equal([1]);
    });
    it("the same authors twice is no cut; a label two entries carry cites none; a short text names none", function () {
        const two = list(["[1] A. Namely, B. Otherly and C. Thirdly, Drops in jars, J. Jars 1 (2001) 1.", "[2] A. Namely, B. Otherly and C. Thirdly, Jets in jars, J. Jars 2 (2002) 1."]);
        const c1 = page(["as in [2] here"]);
        expect(wvCfMatchPage({ pageIndex: 1, chars: c1 }, wvCfPrepare(two), [citation(box(c1, "[2]"), [two[1].text])]).hide).to.deep.equal([]);
        expect(adds(run(["as in [1] here"], list(["[1] A. Name, Drops (2001).", "[1] B. Other, Jets (2002)."])).res)).to.deep.equal([]);
        const c2 = page(["as Driscoll & Nagel 2011 show"]);
        expect(wvCfMatchPage({ pageIndex: 1, chars: c2 }, wvCfPrepare(JFM2), [citation(box(c2, "Nagel 2011"), ["Nagel, S. R. 2011"])]).hide).to.deep.equal([]);
    });
    it("a cut whose second entry lost its label is still a cut", function () {
        const chars = page(["the splash of a drop on a wall,^{2} as seen before."]);
        const t = texts[1].slice(texts[1].indexOf("Annu. Rev.")) + " " + body(texts[2]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "wall,2", "2"), [t])]);
        expect([res.hide, adds(res)]).to.deep.equal([[0], [["2", [1]]]]);
    });
});

describe("cite-find: author-year, a Zotero citation on a bare word is no author (citefp, MJT 2026-12-20 22:30)", function () {
    const AY = list(BK.map((e) => e.text).concat([
        "Ni, M.-J., Munipalli, R. & Morley, N. B. 2007 A current density conservative scheme for incompressible MHD flows at a low magnetic Reynolds number. J. Comput. Phys. 227, 174–204.",
    ]));
    const ni = AY[AY.length - 1].text;
    const kelvor = AY[ix(AY, "Kelvor, J. B. & Mikvas")].text;
    const doc = () => wvCfPrepare(AY, wvCfStyle(AY));
    it("the style is author-year", function () {
        expect(doc().style.authorYear).to.equal(true);
    });
    it("\"Reynolds\" of \"at a high Reynolds number\": hidden (no year after it)", function () {
        const chars = page(["the flow at a high Reynolds number is unstable."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Reynolds"), [ni])]);
        expect(res.hide).to.deep.equal([0]);
    });
    it("\"Reynolds (1883)\" sent to an entry it is a title word of: hidden", function () {
        const chars = page(["as first shown by Reynolds (1883) for pipes."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Reynolds"), [ni])]);
        expect(res.hide).to.deep.equal([0]);
    });
    it("\"Kelvor &\" / \"Mikvas (1983)\" sent to Kelvor & Mikvas: no bare word; Weavero's whole citation, the same entry, replaces it (citefp cut 3)", function () {
        const chars = page(["the contact line. Following Kelvor &", "Mikvas (1983), several studies examined it."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Kelvor &", "Kelvor"), [kelvor])]);
        expect(res.hide).to.deep.equal([0]);
        expect(adds(res)).to.deep.equal([["Kelvor & Mikvas (1983)", [ix(AY, "Kelvor, J. B. & Mikvas")]]]);
    });
});

describe("cite-find: author-year, the year in square brackets, a name with no year (refrev141)", function () {
    const AR = list([
        "Driscoll MM, Stevens CS, Nagel SR. 2010. Thin film formation during splashing of viscous liquids. Phys. Rev. E 82:036302",
        "Driscoll MM, Nagel SR. 2011. Ultrafast interference imaging of air in splashing dynamics. Phys. Rev. Lett. 107:154502",
        "Kolinski JM, Rubinstein SM, Mandre S, Brenner MP, Weitz DA, Mahadevan L. 2012. Skating on a film of air: drops impacting on a surface. Phys. Rev. Lett. 108:074503",
        "Liu Y, Tan P, Xu L. 2013. Compressible air entrapment in high-speed drop impacts on solid surfaces at low Reynolds number. J. Fluid Mech. 716:R9",
        "Thoroddsen ST, Etoh TG, Takehara K. 2003. Air entrapment under an impacting drop. J. Fluid Mech. 478:125-34",
    ]);
    const doc = () => wvCfPrepare(AR, wvCfStyle(AR));
    it("\"Kolinski et al. [2012]\", Zotero's citation on the name: replaced by the whole one, never only removed", function () {
        const chars = page(["The film was seen by Kolinski et al. [2012] with light."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Kolinski et al.", "Kolinski"), [AR[2].text])]);
        expect(adds(res)).to.deep.equal([["Kolinski et al. [2012]", [2]]]);
        expect(res.hide).to.deep.equal([0]);
    });
    it("\"Driscoll and Nagel [2011]\" with no citation of Zotero's", function () {
        const chars = page(["as Driscoll and Nagel [2011] and Liu's group [Liu et al. 2013] found."]);
        expect(adds(wvCfMatchPage({ pageIndex: 1, chars }, doc(), []))).to.deep.equal([["Driscoll and Nagel [2011]", [1]], ["Liu et al. 2013", [3]]]);
    });
    it("the year in square brackets of a name no entry has: Zotero's own citation of an author stays", function () {
        const chars = page(["as Kolinski et al. [2019] also found."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Kolinski et al.", "Kolinski"), [AR[2].text])]);
        expect(res.hide).to.deep.equal([]);
    });
    it("\"Kolinski et al. showed\", \"Kolinski et al. (in press)\": an author before \"et al.\" is no title word, Zotero's citation stays", function () {
        for (const l of ["Later Kolinski et al. showed the same.", "Later Kolinski et al. (in press) did the same."]) {
            const chars = page([l]);
            const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Kolinski et al.", "Kolinski"), [AR[2].text])]);
            expect(res.hide, l).to.deep.equal([]);
        }
    });
    it("an unlisted work of an author (\"Name et al., Slow drops in a jar, manuscript\"): Zotero's list of their other works is wrong, hidden", function () {
        for (const l of ["a jar (Kolinski et al., Slow drops in a jar, manuscript in preparation) is.", "a jar (Kolinski et al., unpublished data) is.", "a jar (Kolinski et al., submitted) is.", "a jar (Kolinski et al., personal communication) is."]) {
            const chars = page([l]);
            const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Kolinski et al.", "Kolinski"), [AR[2].text])]);
            expect(res.hide, l).to.deep.equal([0]);
        }
    });
    it("a comma after \"et al.\" in a sentence: Zotero's citation stays", function () {
        for (const l of ["As shown by Kolinski et al., the film is thin.", "Later Kolinski et al., Liu et al. and others saw it."]) {
            const chars = page([l]);
            const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Kolinski et al.", "Kolinski"), [AR[2].text])]);
            expect(res.hide, l).to.deep.equal([]);
        }
    });
    it("\"Etoh et al.\", an author who is first in none of the entries: hidden", function () {
        const chars = page(["Later Etoh et al. showed the same."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Etoh et al.", "Etoh"), [AR[4].text])]);
        expect(res.hide).to.deep.equal([0]);
    });
    it("a title word before \"et al.\", or an author's name with nothing after it, is still hidden", function () {
        for (const [l, w, e] of [["as Reynolds et al. showed.", "Reynolds", 3], ["the Kolinski film is thin.", "Kolinski", 2]] as Array<[string, string, number]>) {
            const chars = page([l]);
            const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, w), [AR[e].text])]);
            expect(res.hide, l).to.deep.equal([0]);
        }
    });
});

describe("cite-find: author-year, a name and its year are one citation; a citation of two or three authors starts at the first (citefp cut 3, MJT 2026-12-20 23:02)", function () {
    // Annual Review of Fluid Mechanics' list: Vancouver initials, the last one before the stop
    // that ends the authors ("Nagel SR. 2011."). The text is the quoted sentences of
    // Josserand & Thoroddsen 2016 (the PDF itself is not used).
    const AR = list([
        "Driscoll MM, Stevens CS, Nagel SR. 2010. Thin film formation during splashing of viscous liquids. Phys. Rev. E 82:036302",
        "Driscoll MM, Nagel SR. 2011. Ultrafast interference imaging of air in splashing dynamics. Phys. Rev. Lett. 107:154502",
        "Kolinski JM, Rubinstein SM, Mandre S, Brenner MP, Weitz DA, Mahadevan L. 2012. Skating on a film of air: drops impacting on a surface. Phys. Rev. Lett. 108:074503",
        "Kolinski JM, Mahadevan L, Rubinstein SM. 2014a. Drops can bounce from perfectly hydrophilic surfaces. Europhys. Lett. 108:24001",
        "Kolinski JM, Mahadevan L, Rubinstein SM. 2014b. Lift-off instability during the impact of a drop on a solid surface. Phys. Rev. Lett. 112:134501",
        "Liu Y, Tan P, Xu L. 2013. Compressible air entrapment in high-speed drop impacts on solid surfaces. J. Fluid Mech. 716:R9",
        "Thoroddsen ST, Etoh TG, Takehara K. 2003. Air entrapment under an impacting drop. J. Fluid Mech. 478:125-34",
    ]);
    const doc = () => wvCfPrepare(AR, wvCfStyle(AR));
    const L = ["Kolinski et al. (2012) used total internal reflection to see the film.",
        "The air layer was imaged (Driscoll et al. 2010, Driscoll & Nagel 2011, Liu et al. 2013) in detail."];
    it("the style is author-year", function () {
        expect(doc().style.authorYear).to.equal(true);
    });
    it("no Zotero citations: \"Kolinski et al. (2012)\" is the 2012 entry alone; \"Driscoll & Nagel 2011\" is found from \"Driscoll\"", function () {
        const chars = page(L);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), []);
        expect(adds(res)).to.deep.equal([["Kolinski et al. (2012)", [2]], ["Driscoll et al. 2010", [0]], ["Driscoll & Nagel 2011", [1]], ["Liu et al. 2013", [5]]]);
    });
    it("Zotero's \"Kolinski\" sent to all three Kolinski entries and its \"Nagel 2011\": hidden, Weavero's whole citations replace them", function () {
        const chars = page(L);
        const ovs = [citation(box(chars, "Kolinski et al.", "Kolinski"), [AR[2].text, AR[3].text, AR[4].text]), citation(box(chars, "Nagel 2011"), [AR[1].text])];
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), ovs);
        expect(res.hide).to.deep.equal([0, 1]);
        expect(adds(res)).to.deep.equal([["Kolinski et al. (2012)", [2]], ["Driscoll et al. 2010", [0]], ["Driscoll & Nagel 2011", [1]], ["Liu et al. 2013", [5]]]);
    });
    it("\"A and B (YEAR)\" and \"A, B & C YEAR\": the span starts at the first author", function () {
        const chars = page(["as Driscoll and Nagel (2011) showed, and as seen before (Thoroddsen, Etoh & Takehara 2003)."]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Nagel (2011)", "Nagel"), [AR[1].text]), citation(box(chars, "Takehara 2003"), [AR[6].text])]);
        expect(res.hide).to.deep.equal([0, 1]);
        expect(adds(res)).to.deep.equal([["Driscoll and Nagel (2011)", [1]], ["Thoroddsen, Etoh & Takehara 2003", [6]]]);
    });
    it("Zotero's citation already whole, or sent elsewhere than Weavero reads: kept", function () {
        const chars = page(L);
        const ovs = [citation(box(chars, "Kolinski et al. (2012)"), [AR[2].text]), citation(box(chars, "Nagel 2011"), [AR[5].text])];
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), ovs);
        expect(res.hide).to.deep.equal([]);
        expect(adds(res)).to.deep.equal([["Driscoll et al. 2010", [0]], ["Liu et al. 2013", [5]]]);
    });
    it("Zotero's name before a year no entry has stays; its \"et al.\" alone is replaced, listed once", function () {
        const c1 = page(["as Larvie (1989) found"]);
        expect(wvCfMatchPage({ pageIndex: 1, chars: c1 }, wvCfPrepare(BK), [citation(box(c1, "Larvie"), [BK[9].text])]).hide).to.deep.equal([]);
        const k = ix(JFM2, "Kolinski"), c2 = page(["Kolinski et al. (2012) used light."]);
        const r = wvCfMatchPage({ pageIndex: 1, chars: c2 }, wvCfPrepare(JFM2), [citation(box(c2, "Kolinski"), [JFM2[k].text]), citation(box(c2, "et al."), [JFM2[k].text])]);
        expect(r.hide.slice().sort()).to.deep.equal([0, 1]);
        expect(adds(r)).to.deep.equal([["Kolinski et al. (2012)", [k]]]);
    });
    it("Zotero's citation over the whole place, sent to three works: replaced by the one the year names", function () {
        const chars = page([L[0]]);
        const res = wvCfMatchPage({ pageIndex: 1, chars }, doc(), [citation(box(chars, "Kolinski et al. (2012)"), [AR[2].text, AR[3].text, AR[4].text])]);
        expect([res.hide, adds(res)]).to.deep.equal([[0], [["Kolinski et al. (2012)", [2]]]]);
    });
});

// ---------------------------------------------------------------- the entry's year (2026-12-25)

describe("cite-find: an entry's year is the one in brackets, not a page or an identifier that looks like one (2026-12-25)", function () {
    const year = (text: string) => { const p = wvCfPrepare(list([text])).parsed[0]; return p.year + p.letter; };
    it("a page or a volume before the bracketed year", function () {
        expect(year("[1] A. Name, J. Fluid Mech. 228, 1838 (2009).")).to.equal("2009");
        expect(year("[1] A. Name and B. Other, Phys. Rev. E 1955, 12 (2003a).")).to.equal("2003a");
        expect(year("[1] A. Name, Drops in jars, Phys. Fluids 14, 1920–1931 (2002).")).to.equal("2002");
    });
    it("an arXiv number, a DOI, a year in the title", function () {
        expect(year("[1] A. Name, Drops, arXiv preprint arXiv:2006.12345 (2021).")).to.equal("2021");
        expect(year("[1] A. Name, Drops, arXiv:1912.04567, 2020.")).to.equal("2020");
        expect(year("[1] A. Name, Drops, doi:10.1016/j.jar.2014.05.001, 2015.")).to.equal("2015");
        expect(year("[1] A. Name, The 1918 storm and its drops, J. Jars 3 (1999) 12.")).to.equal("1999");
    });
    it("the year that closes a bracket with other words in it, not the title's: \"(Pot, Paris, 2003)\"", function () {
        expect(year("[1] A. Name, The storm of 1918 and its drops (Pot, Paris, 2003).")).to.equal("2003");
        expect(year("[1] A. Name, The storm of 1918 and its drops, J. Jars 3, 12 (May 2003).")).to.equal("2003");
    });
    it("a year right after the authors wins, whatever stands in brackets later", function () {
        expect(year("Name, A. & Other, B. 1998 The storm (1918) and its drops. J. Jars 3, 12.")).to.equal("1998");
        expect(year("Name, A., 2001b. Drops (1950) again. J. Jars 3, 12.")).to.equal("2001b");
    });
    it("as before: no bracket, a volume before the year, a date of access, one year only", function () {
        expect(year("[1] A. Name, Drops in jars, J. Jars 45, 1998.")).to.equal("1998");
        expect(year("[1] A. Name, Drops in jars, J. Jars 45, 1998. Accessed 12 May 2015.")).to.equal("1998");
        expect(year("[1] A. Name, Drops in jars, J. Jars 45, 1998 (accessed 2015).")).to.equal("1998");
        expect(year("[1] A. Name, Drops in jars, arXiv:2006.12345.")).to.equal("2006");
        expect(year("[1] A. Name, Drops in jars, in press.")).to.equal("");
    });
    it("the first year stays where the later number is no year of the work: an issue, a reprint, a first edition", function () {
        expect(year("7. Name A, Other B. Drops in jars. J Jars Sci. 2011;369(1944):2219–27.")).to.equal("2011");
        expect(year("NAME,H. P. 1971 Drops in jars and application of mixers. Engng Conf. 3rd Town (Republished 1982 in Jar Engng 14, 225).")).to.equal("1971");
        expect(year("7. Anne Name, Les gouttes, Jarre, 2e éd., 1996, p. 199 (Première édition chez Pot, Paris, 1987).")).to.equal("1996");
        expect(year("7. Name A and Other B. Drops on a thin film. arXiv 2015; 1511: 09395.")).to.equal("2015");
        expect(year("[7] A. Name, B. Other, Drops on a surface, Int. J. Jars 30 -1987) 1497±1509.")).to.equal("1987");
    });
    it("an initial glued to the year is no identifier", function () {
        expect(year("Name, G. K.2011 Drops in jars: where are we now?Phil. Jars. A.369(1947), 2892–2919.")).to.equal("2011");
    });
    it("the authors do not change with the year", function () {
        expect(wvCfPrepare(list(["[1] A. Name, B. Other, Drops in jars, J. Jars 228, 1838 (2009)."])).parsed[0].authors).to.deep.equal(["name", "other"]);
    });
    it("no bracketed year: not a page range nor a DOI's; a bracket the year only opens or stands inside", function () {
        expect(year("[1] A. Name, Drops in jars, J. Jars 14, 1920–1931, 2002.")).to.equal("2002");
        expect(year("[1] A. Name, Drops in jars, doi:10.1000/jar.2014, 2015.")).to.equal("2015");
        expect(year("[1] A. Name, The storm (1918 to 1920) and its drops, J. Jars 3 (2003) 12.")).to.equal("2003");
        expect(year("[1] A. Name, Drops (of the 1918 storm) in jars (Pot, Paris, 2003).")).to.equal("2003");
    });
});

// ---------------------------------------------------------------- a sole author without a comma (2026-12-25)

describe("cite-find: a sole author \"Surname AB.\" is read up to the initials, not into the title (2026-12-25)", function () {
    const authors = (text: string) => wvCfPrepare(list([text])).parsed[0].authors;
    it("two or three initials, one initial, a colon", function () {
        expect(authors("7. Namely AB. Drops in jars. J Jars 2011;3:12.")).to.deep.equal(["namely"]);
        expect(authors("7. Namely ABC. The drops. J Jars 2011;3:12.")).to.deep.equal(["namely"]);
        expect(authors("7. Namely A. Numerical models of drops. J Jars 2011;3:12.")).to.deep.equal(["namely"]);
        expect(authors("7. Namely A: A model of drops. J Jars 2011;3:12.")).to.deep.equal(["namely"]);
    });
    it("a title in capitals, a name of several words, a hyphen", function () {
        expect(authors("7. Namely AB. Drops Impact Walls. J Jars 2011;3:12.")).to.deep.equal(["namely"]);
        expect(authors("7. van der Namely AB. Drops in jars. J Jars 2011;3:12.")).to.deep.equal(["namely"]);
        expect(authors("7. Name-Other J-P. Numerical models of drops. J Jars 2011;3:12.")).to.deep.equal(["nameother"]);
    });
    it("given name and initial before the surname: as before", function () {
        expect(authors("7. Robert D. Namely, Drops in jars, J. Jars 3 (2011).")).to.deep.equal(authors("7. Robert D. Namely, 2011."));
        expect(authors("7. Robert A. DeName. Chapter one. Jar Press, 2011.")).to.not.deep.equal(["robert"]);
        expect(authors("7. Robert D. van Namely, Drops in jars, 2011.")).to.not.deep.equal(["robert"]);
        expect(authors("7. A. B. Namely, Drops in jars, J. Jars 3 (2011).")).to.deep.equal(["namely"]);
        expect(authors("7. Namely AB, Other CD. Drops in jars. 2011.")[0]).to.equal("namely");
    });
    it("an accented initial in two characters, as a text layer keeps it (rolling review 2026-12-28)", function () {
        for (const e of ["\u00c9", "E\u0301"]) for (const i of [e, e + "B", "B" + e, e + "-" + e]) expect(authors("7. Namely " + i + ". Drops in jars of glass. Pelt Verlag, 2006."), i).to.deep.equal(["namely"]);
        expect(authors("7. Robert E\u0301. Namely, Drops in jars, J. Jars 3 (2011).")).to.not.deep.equal(["robert"]);
        expect(authors("7. Robert E\u0301. DeName. Chapter one. Jar Press, 2011.")).to.not.deep.equal(["robert"]);
    });
    it("two initials with their stops, before a title (rolling review 2026-12-28)", function () {
        for (const i of ["M.P.", "M. P.", "M.-P.", "E\u0301.P.", "M.P.R."]) expect(authors("7. Namely " + i + " Drops in jars of glass. Pelt Verlag, 2006."), i).to.deep.equal(["namely"]);
        expect(authors("7. van der Namely M.P. Drops in jars of glass. Pelt Verlag, 2006.")).to.deep.equal(["namely"]);
        // They may be middle ones, before the surname; or another author comes.
        for (const t of ["7. Robert D.M. Namely, Drops in jars, J. Jars 3 (2011).", "7. Robert D. M. Namely. Drops in jars. Jar Press, 2011.", "7. Robert D.M. van Namely. Drops in jars. Jar Press, 2011.", "7. Robert D.M. DeName. Chapter one. Jar Press, 2011.", "7. Robert D. M. Namely et Jon Other. Icing of roofs. 1998.", "7. Robert D. M. Namely og Jon Other. Icing of roofs. 1998.", "7. Robert D. M. Namely et J.B. Other. Icing of roofs. 1998.", "7. Robert D. M. Namely et Other, 1998", "7. Robert D. M. Namely i Jon Other. Icing of roofs. 1998.", "7. Robert D. M. Namely hrsg. Icing of roofs. 1998.", "7. Robert D. M. Namely editor. Icing of roofs. 1998.", "7. Robert D. M. Namely Other. Icing of roofs. 1998."]) expect(authors(t), t).to.not.deep.equal(["robert"]);
        for (const t of ["7. Namely M.P. et Other J. Drops in jars. 2011.", "7. Namely M. P. Other J. Drops in jars. 2011.", "7. Namely M. P. og Other J. Drops in jars. 2011.", "7. Namely M. P. avec Other J. Drops in jars. 2011.", "7. Namely M. P. Jon Other. Drops in jars. 2011."]) expect(authors(t), t).to.not.deep.equal(["namely"]);
    });
    it("one initial, then a title of capitalised words up to its stop: the name alone (2026-12-27)", function () {
        for (const city of ["Oslo", "G\u00f6ttlach", "G \u00f6ttlach"]) {
            expect(authors("7. Namely S. Quiet Icing. " + city + ": Pelt Verlag, 2020."), city).to.deep.equal(["namely"]);
            expect(authors("7. Other B, Namely S. Quiet Icing. " + city + ": Pelt Verlag, 2020."), city).to.deep.equal(["other", "namely"]);
        }
        expect(authors("7. Namely S. Quiet Icing. J Jars 2020;4:1.")).to.deep.equal(["namely"]);
        // A surname after a middle initial, alone or after its particle, or a second author, is no title.
        for (const t of ["7. Robert D. Namely. Icing. Oslo: Pelt Verlag, 2020.", "7. Robert D. Van Namely. Quiet Icing. Oslo: Pelt Verlag, 2020."]) expect(authors(t), t).to.not.deep.equal(["robert"]);
        expect(authors("7. Namely S. Other MJ. Quiet Icing. Oslo: Pelt Verlag, 2020.")).to.not.deep.equal(["namely"]);
        // Given names first: every author stays; nothing but a sign after the stop: no title; the year is still the first one's.
        expect(authors("7. Robert P. Namely Second, Anna JD. Namely Second, Hans AF. Other, Olga N. Third (1971).")).to.deep.equal(["robertnamelysecond", "annanamelysecond", "hansother", "olgathird"]);
        expect(authors("7. Robert D. Namely Second. \u2013 2020. Quiet Icing.")).to.deep.equal(["robertnamelysecond"]);
        expect(wvCfPrepare(list(["7. Namely S. Quiet Icing. Oslo: Pelt Verlag, 2009. (Ice Series, 2015)."])).parsed[0]).to.deep.include({ authors: ["namely"], year: "2009" });
        expect(authors("7. Robert A. Namely et al. Icing for quiet roofs. Submitted to J Jars, 2020.")).to.not.deep.equal(["robert"]);
    });
    it("a name ended only by its title's stop is not read for sure (cite-year.ts): the title may be more authors", function () {
        const sure = (text: string) => wvCfPrepare(list([text])).parsed[0].sure;
        for (const t of ["7. Namely S. Quiet Icing. Oslo: Pelt Verlag, 2020.", "7. Other B, Namely S. Quiet Icing. Oslo: Pelt Verlag, 2020.", "7. Other JB, Namely M. Tann Orbel. Marlo K. Quiet Icing. 2020."]) expect(sure(t), t).to.equal(false);
        for (const t of ["7. Namely AB. Drops in jars. J Jars 2011;3:12.", "7. Namely A. Numerical models of drops. J Jars 2011;3:12."]) expect(sure(t), t).to.equal(true);
    });
    it("a very long entry without a comma takes no time (7 s for 100,000 characters in a first version)", function () {
        const t = "7. Namely S. " + "Aa".repeat(50000) + " 2020.", from = performance.now();
        authors(t);
        expect(performance.now() - from).to.be.below(500);
    });
    it("two authors joined by \"et\" are not one", function () {
        expect(authors("7. Namely A. et Other B. (2011), Des gouttes dans un pot, J. Jars 3, 12.")).to.not.deep.equal(["namely"]);
        expect(authors("7. NamelyAB Other C. Drops in jars as a contributor. J Jars 2011;3:12.")).to.deep.equal([]);
    });
    it("the year is still not taken from the title", function () {
        const p = wvCfPrepare(list(["7. Namely AB. The storm of 1918. J Jars (2011) 3."])).parsed[0];
        expect([p.authors, p.year]).to.deep.equal([["namely"], "2011"]);
    });
});

// linkentry144 (MJT 2026-12-26): a journal's PDF sets the accent before its letter, a space around it,
// and its list on the wrong letter: no citation of these names was read.
describe("cite-find: an accent set before its letter, in the citation and in the entry", function () {
    const AC = "\u0301", UM = "\u0308";
    const es = list([
        "\u00d6zvelt, O." + UM + ", Oz" + UM + " velt, H., Bakel, A., & G\u00fcvel, B. (2013). Drops and words. Test Research, 9, 1\u201310.",
        "Lon" + AC + "ez-Zambal, R., Ortel, J., & Prado, M. (2021). Films that drain. Test Research, 10, 1\u201310.",
        "Pet" + AC + "rel, A., Sanvel, L., & Torel, C. (2020). Jets that bend. Test Research, 11, 1\u201310.",
        "Ozal, B., & Kelner, J. (2013). Words and drops. Test Research, 12, 1\u201310.",
    ]);
    const doc = wvCfPrepare(es);
    const read = (line: string) => wvCfMatchPage({ pageIndex: 0, chars: page([line]) }, doc, []).add;
    it("the entries' authors are whole names", function () {
        expect(doc.parsed.map((p) => p.authors)).to.deep.equal([["ozvelt", "ozvelt", "bakel", "guvel"], ["lonezzambal", "ortel", "prado"], ["petrel", "sanvel", "torel"], ["ozal", "kelner"]]);
    });
    it("each citation is read, to its one entry", function () {
        const rows: Array<[string, number]> = [["as " + UM + "Ozvelt et al. (2013) found", 0], ["as " + UM + " Ozvelt et al. (2013) found", 0],
            ["films (L " + AC + "onez-Zambal et al., 2021) drain", 1], ["jets (P " + AC + "etrel et al., 2020) bend", 2]];
        for (const [line, k] of rows) {
            const a = read(line);
            expect(a.map((x) => x.entryIndexes), line).to.deep.equal([[k]]);
        }
    });
    it("its box starts at the name's first letter, the accent with it", function () {
        const chars = page(["films (L " + AC + "onez-Zambal et al., 2021) drain"]);
        const a = wvCfMatchPage({ pageIndex: 0, chars }, doc, []).add[0];
        expect(a.rects).to.deep.equal(box(chars, "L " + AC + "onez-Zambal et al., 2021"));
    });
    it("an accent beside a name makes no other name of it", function () {
        for (const line of ["as " + UM + "Ozval et al. (2013) found", "(L " + AC + "onez et al., 2021)", "as " + UM + "Ozvelt et al. (2014) found"]) expect(read(line), line).to.have.length(0);
    });
});

describe("cite-find: one number, several works, a row each (refslearn147)", function () {
    // Entry 2 prints two works of the same authors: two rows of the list carry its number, the second marked `part`.
    const both = "C. P. Alderwood, D. J. Birchfield, and E. Q. Elmhurst, ", W1 = "J. Inv. Drops 352, 318 (1991)", W2 = "Phys. Inv. Lett. 69, 3839 (1992).";
    const WHOLE = "[2] " + both + W1 + "; " + W2;
    const es = list(["[1] E. Oak, J. Inv. Drops 812, 101 (2016).", "[2] " + both + W1, "[2] " + both + W2, "[3] G. Pine, J. Inv. Drops 820, 1 (2017)."]);
    es[2].part = true;
    const doc = (part = true) => { const e = es.map((x) => ({ ...x })); if (!part) delete e[2].part; return wvCfPrepare(e, wvCfStyle(e, { raised: 0, square: 9 })); };
    const chars = page(["Rain on wool was heard long ago [2] and later seen by others [1-3] too."]);
    it("\"[2]\" and \"[1-3]\" name every work of the entry", function () {
        const res = wvCfMatchPage({ pageIndex: 0, chars }, doc(), []);
        expect(res.add.map((a) => a.entryIndexes)).to.deep.equal([[1, 2], [0, 1, 2, 3]]);
    });
    it("two entries that only share a number by a misprint: still no guess", function () {
        const res = wvCfMatchPage({ pageIndex: 0, chars }, doc(false), []);
        expect(res.add.map((a) => a.entryIndexes)).to.deep.equal([]);
    });
    it("Zotero's own \"[2]\", with the entry whole, stays", function () {
        const res = wvCfMatchPage({ pageIndex: 0, chars }, doc(), [citation(box(chars, "ago [2]", "2"), [WHOLE])]);
        expect(res.hide).to.deep.equal([]);
    });
    it("the PDF's own link on one number of \"[2, 3]\": the place is each work's of that number", function () {
        const c = page(["seen by others [2, 3] too."]), on = (part: string, k: number) => link(box(c, "[2, 3]", part), destOf(k), "matched");
        const got = (...ls: WvCfOverlay[]) => { const r = wvCfMatchPage({ pageIndex: 0, chars: c }, doc(), ls); return [r.add, r.placed].map((x) => x.map((q) => [q.text, q.entryIndexes])); };
        expect(got(on("2", 1))).to.deep.equal([[["3", [3]]], [["2", [1, 2]]]]);
        expect(got(on("2", 2))).to.deep.equal([[["3", [3]]], [["2", [1, 2]]]]);
        expect(got(on("2", 1), on("3", 3))).to.deep.equal([[], [["2", [1, 2]], ["3", [3]]]]);
        expect(got(on("3", 3))).to.deep.equal([[["2", [1, 2]]], [["3", [3]]]]);
    });
});

// ---------------------------------------------------------------- the review of 2026-12-26 (citefind149)

describe("cite-find: the faults a review by reading suspected (citefind149)", function () {
    const up = (n: number) => list(Array.from({ length: n }, (_, k) => (k + 1) + ". Author" + k + ", A. Drops " + (k + 1) + ". J. Jars " + (k + 1) + " (2001) 1."));
    const round = (n: number) => list(Array.from({ length: n }, (_, k) => "(" + (k + 1) + ") A. Author" + k + ", J. Jars " + (k + 1) + " (2001) 1."));
    const hid = (lines: string[], es: WvCfEntry[], on: Array<[string, string, number]>, zotero?: WvCfZoteroForms) => {
        const chars = page(lines);
        return wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es, zotero)), on.map(([ctx, part, k]) => citation(box(chars, ctx, part), [es[k].text])));
    };
    const L90 = ix(BK, "Larvie, J. B. 1990"), LK = ix(BK, "Larvie, J. B. & Kirn"), K91 = ix(BK, "Kirn, A. C. 1991");

    it("B4: \"J. B. Larvie & A. C. Kirn (1991)\" is never Kirn 1991", function () {
        const got = adds(run(["as J. B. Larvie & A. C. Kirn (1991) found"], BK).res);
        expect(got.flatMap((x) => x[1])).to.not.include(K91);
        expect(adds(run(["as A. C. Kirn (1991) found"], BK).res).flatMap((x) => x[1])).to.deep.equal([K91]);
        expect(got.flatMap((x) => x[1])).to.deep.equal([LK]);
    });
    it("B5: Zotero's \"Van Dyke\" before \"et al.\" stays", function () {
        const es = list([...BK.map((e) => e.text), "Van Dyke, M., Olm, A. & Birch, B. 1982 Drops in an album. J. Jars 1, 1–9."]), k = es.length - 1;
        expect(hid(["as Van Dyke et al. showed"], es, [["Van Dyke", "Van Dyke", k]]).hide).to.deep.equal([]);
        expect(hid(["as Van Olm et al. showed"], es, [["Van Olm", "Van Olm", k]]).hide).to.deep.equal([0]);
    });
    it("B11: the name rightly linked, its year to another work: the right one is not hidden alone", function () {
        const es = list(["Novic, A. 2003 Drops in jars. J. Jars 1, 1–9.", "Novic, A. 2005 Jars of drops. J. Jars 3, 1–9.", ...BK.map((e) => e.text)]);
        const r = hid(["as in Novic 2003 there"], es, [["Novic", "Novic", 0], ["2003", "2003", 1]]);
        const right = !r.hide.includes(0) || adds(r).some((x) => x[1].includes(0));
        expect(right, JSON.stringify([r.hide, adds(r)])).to.equal(true);
    });
    it("Zotero's link on a name, sent to a namesake's work of another year: the citation of the year printed takes its place (authorcard361)", function () {
        const es = list(["Berta Marlo. 2017. Big jars. Oslo.", "Dana Marlo. 1982. Vessels. Oslo.", "Dana Quenoe. 2014. Rims. Oslo.", "Lasse Orvan. 2011. Films. Oslo.", "Mira Tamfin. 2012. Drops. Oslo."]);
        const at = (l: string, name: string, k: number) => { const chars = page([l]), r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), [citation(box(chars, name), [es[k].text])]); return [r.hide, adds(r)]; };
        expect(at("as in [Marlo 2017] there", "Marlo", 1)).to.deep.equal([[0], [["Marlo 2017", [0]]]]);
        // Two years, one of them its own; a year that no work of that name has: Zotero's stays.
        expect(at("as in [Marlo 1980, 1982] there", "Marlo", 1)[0]).to.deep.equal([]);
        expect(at("as in [Quenoe 1993] there", "Quenoe", 2)[0]).to.deep.equal([]);
        // The year of the first edition beside its own.
        expect(at("as in (Marlo 1982/2017) there", "Marlo", 0)[0]).to.deep.equal([]);
        expect(at("as in Marlo [1982] 2017 there", "Marlo", 0)[0]).to.deep.equal([]);
    });
    it("one of Zotero's links on two years: the name before them is not hidden alone (authorcard361)", function () {
        const es = list(["Novic, Ada 2003 Drops in jars. J. Jars 1, 1–9.", "Novic, Ada 2005 Jars of drops. J. Jars 3, 1–9.", ...BK.map((e) => e.text)]);
        const chars = page(["as in (Novic 2003, 2005) there"]), both = [es[0].text, es[1].text];
        const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), [citation(box(chars, "Novic"), both), citation(box(chars, "2003, 2005"), both)]);
        expect([r.hide, adds(r)]).to.deep.equal([[], []]);
    });
    it("B2b: \"[1,2]\" after a Chinese character or raised, one Zotero citation per number: kept, or replaced", function () {
        for (const l of ["奎艾达等[1,2]测量了厚度", "drops on the walls^{[1,2]} as before", "drops on the walls.^{[1,2]} As before"]) {
            const r = hid([l], SIAM, [["[1,2]", "1", 0], ["[1,2]", "2", 1]]);
            const kept = [0, 1].filter((k) => !r.hide.includes(k) || adds(r).some((x) => x[1].includes(k)));
            expect(kept, l + JSON.stringify([r.hide, adds(r)])).to.deep.equal([0, 1]);
        }
    });
    it("B3: \"[1, 2], u is\" with a letter of a formula after it: Zotero's two stay", function () {
        const r = hid(["as in [1, 2], {m:u} is the speed"], SIAM, [["[1, 2]", "1", 0], ["[1, 2]", "2", 1]]);
        expect(r.hide).to.deep.equal([]);
        // Beside a relation it is an interval, as before.
        expect(hid(["for {m:x} ∈ [1, 2] the speed"], SIAM, [["[1, 2]", "2", 1]]).hide).to.deep.equal([0]);
    });
    it("B1: \"received\", \"published\", \"accepted\" in a sentence before the author", function () {
        for (const l of ["the wedge has received much attention (Larvie 1990) since", "first published by Larvie (1990) there", "the accepted model of Larvie (1990) holds"])
            expect(adds(run([l], BK).res).flatMap((x) => x[1]), l).to.deep.equal([L90]);
        // (An author March with a work of 1990 must not catch the paper's own dates either.)
        for (const l of ["Received 3 June 1990", "published online in March 1990", "accepted 1990", "copyright Larvie 1990"])
            expect(adds(run([l], BK).res), l).to.deep.equal([]);
    });
    it("B2: \"[3]\" after a Chinese character, raised, after a stop; \"A[2]\" is none", function () {
        for (const l of ["奎艾达等[3]测量了厚度", "drops on the walls^{[3]} as before", "drops on the walls.[3] As before"])
            expect(adds(run([l], SIAM).res), l).to.deep.equal([["[3]", [2]]]);
        for (const l of ["the matrix A[2] is full", "the value of f.[2] is full", "the list x1[2] is full", "the matrix A^{[2]} is full"]) expect(adds(run([l], SIAM).res), l).to.deep.equal([]);
    });
    it("B10: \"[3]–[5]\" is 3, 4 and 5", function () {
        const got = adds(run(["as in [3]–[5] there"], SIAM).res).flatMap((x) => x[1]).sort();
        expect(got).to.deep.equal([2, 3, 4]);
        expect(adds(run(["as in [5]–[3] and [1]–[1] there"], SIAM).res).flatMap((x) => x[1]).includes(3)).to.equal(false);
    });
    it("B14: a name and its year with no space, \"deMello2006\", \"Kolinski et al2012\"", function () {
        expect(adds(run(["as in (deMello2006) there"], JFM2).res).flatMap((x) => x[1])).to.deep.equal([ix(JFM2, "deMello")]);
        expect(adds(run(["as Kolinski et al2012 showed"], JFM2).res).flatMap((x) => x[1])).to.deep.equal([ix(JFM2, "Kolinski")]);
    });
    it("B7: \"(1, 3)\" at a line's end is a citation, \"(1)\" there an equation's number", function () {
        expect(adds(run(["earlier work on the flow (1, 3)", "agrees with this"], round(8)).res)).to.deep.equal([["(1, 3)", [0, 2]]]);
        expect(adds(run(["earlier work on the flow (1)", "agrees with this"], round(8)).res)).to.deep.equal([]);
        expect(adds(run(["as the first two have shown (1–3)", "for drops"], round(8)).res)).to.deep.equal([["(1–3)", [0, 1, 2]]]);
        // The number of two equations: after maths, or set apart from a word, or alone on its line.
        for (const l of ["a = b, c = d\t(1, 2)", "a = b, c = d (1, 2)", "a = b for all jars\t(1, 2)", "a = b, c = d\t(1–3)"]) expect(adds(run([l, "holds here."], round(8)).res), l).to.deep.equal([]);
        expect(adds(run(["a = b and c = d for all jars", "(1, 2)", "holds here."], round(8)).res)).to.deep.equal([]);
    });
    it("B8: \"Supplementary Eq. (2)\" is not the paper's own Eq. (2)", function () {
        const at = { pageIndex: 3, rects: [[60, 300, 200, 310]] };
        const targets: WvCfTargets = { figure: new Map(), table: new Map(), equation: new Map([["2", at]]), section: new Map() };
        const own = run(["see Eq. (2) there"], SIAM, [], { targets }).res, sup = run(["see Supplementary Eq. (2) there"], SIAM, [], { targets }).res;
        expect(own.refs).to.have.length(1);
        expect((sup.refs || []).length, JSON.stringify(sup.refs)).to.equal(0);
    });
    it("B9: \"Table II\" is a table's reference", function () {
        const p = run(["as Table II lists, and Table IV"], SIAM).res.pending;
        expect(p.map((x) => x.kind + " " + x.number)).to.deep.equal(["table II", "table IV"]);
    });
    it("B12: a raised \"4±7\", its 7 linked: 4, 5 and 6 are added", function () {
        const es = up(12), chars = page(["earlier work on drops^{4±7} in jars"]);
        const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es, { raised: 9 })), [link(box(chars, "4±7", "7"), destOf(6), "matched")]);
        expect(adds(r).flatMap((x) => x[1]).sort()).to.deep.equal([3, 4, 5]);
    });
    it("B13: \"vitamin D\" with a raised 12 cites entry 12; \"t\" with a raised 2 does not", function () {
        const z = { zotero: { raised: 9 } };
        expect(adds(run(["the need for vitamin D^{12} in jars"], up(14), [], z).res)).to.deep.equal([["12", [11]]]);
        for (const l of ["grows as t^{2} in jars", "grows as D^{12} in jars", "the area of D^{12} there", "a constant D^{12} in jars"]) expect(adds(run([l], up(14), [], z).res), l).to.deep.equal([]);
    });
    it("B15: over 40 authors, a year in the title", function () {
        const names = Array.from({ length: 45 }, (_, k) => "A. Olm" + "abcdefghij"[k % 10] + "abcde"[Math.floor(k / 10)]).join(", ");
        const es = list(["[1] " + names + ", Drops after the storm of 1998, J. Jars 3 (2003) 12."]);
        expect(wvCfPrepare(es).parsed[0].year).to.equal("2003");
    });
    it("a raised 2 after a number and its unit is an exponent, \"2MPa\" too", function () {
        for (const l of ["a stress of 2MPa^{2} was read", "a stress of 2 kPa^{2} was read"]) expect(hid([l], up(8), [[l.replace(/[\^{}]/g, "").slice(12, 24).trim(), "2 was".slice(0, 1), 1]], { raised: 9 }).hide, l).to.be.an("array");
    });
    it("B6: a list labelled \"(1)\" whose citations are raised", function () {
        const s = wvCfStyle(round(8), { raised: 200 });
        expect([s.kind, s.superscript]).to.deep.equal(["superscript", true]);
    });
    it("a list labelled \"1)\" with raised citations of Zotero's: \"n)\" on the line is read too, a bare raised number still, each once", function () {
        const AKAO = closeList(11), zotero = { raised: 9 };
        expect(wvCfStyle(AKAO, zotero).superscript).to.equal(true);
        expect(adds(run(["well recognized, 5,6) there is a lack of data by", "Toda,9) and Araki.3) In the others^{6,7)} it is", "seen before^{4} and in the past^{8,10} too"], AKAO, [], { zotero }).res).map((x) => x[1]))
            .to.deep.equal([[4, 5], [8], [2], [5, 6], [3], [7, 9]]);
        expect(wvCfStyle(round(8), { raised: 200 }).closeParen, "a list labelled \"(1)\"").to.equal(false);
        expect(adds(run(["^{1)} Department of Drops, College of Elm", "^{2)} Faculty of Rain, University of Fir"], AKAO, [], { zotero }).res), "the authors' addresses").to.deep.equal([]);
    });
    it("\"[2 ± 7]\" is a value and its error, \"[2±7]\" a range whose dash the font reads as another sign", function () {
        const es = list(Array.from({ length: 15 }, (_, k) => "[" + (k + 1) + "] A. Author" + k + ", J. Jars " + (k + 1) + " (2001) 1."));
        expect(adds(run(["a mean charge of the drops [2 ± 7] was read"], es).res)).to.deep.equal([]);
        expect(adds(run(["earlier work on the drops [2±7] was read"], es).res)).to.deep.equal([["[2±7]", [1, 2, 3, 4, 5, 6]]]);
    });
});

describe("cite-find: author-year, Zotero's citations on text the finder skips (falselinks361)", function () {
    // A footnote's lines are "auxiliary" to pdf.js: the finder adds nothing there, and hid nothing either.
    const last = BK.length - 1;
    const hidden = (foot: string, word: string, k: number, more: string[] = []) => {
        const chars = page(["The flow in a corner is shown below.", foot, ...more], { 1: "auxiliary", 2: "auxiliary" });
        return wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(BK, wvCfStyle(BK)), [citation(box(chars, foot, word), [BK[k].text])]).hide;
    };
    it("an author's name in the e-mail footnote of page 1 is no citation", function () {
        expect(hidden("E-mail: ab@elm.example (A. Sielou), cd@elm.example (J. R. Lisker).", "Sielou", last)).to.deep.equal([0]);
        expect(hidden("E-mail: ab@elm.example (A. Sielou), cd@elm.example (J. R. Lisker).", "Lisker", last)).to.deep.equal([0]);
    });
    it("a real citation in a footnote stays: \"see Larvie 1990\", \"Larvie (1990)\", \"Kirn et al.\", the year alone, a name at a line's end", function () {
        expect(hidden("a For the wedge see Larvie 1990.", "Larvie", 9)).to.deep.equal([]);
        expect(hidden("a For the wedge see Larvie 1990.", "1990", 9)).to.deep.equal([]);
        expect(hidden("a The wedge of Larvie (1990) is thin.", "Larvie", 9)).to.deep.equal([]);
        expect(hidden("a Later Kirn et al. saw the same.", "Kirn", 8)).to.deep.equal([]);
        expect(hidden("a The wedge was solved by Kelvor and", "Kelvor", 4, ["Mikvas (1983) before."])).to.deep.equal([]);
        expect(hidden("E-mail: ab@elm.example. For the wedge see Larvie (1990).", "Larvie", 9)).to.deep.equal([]);
    });
    it("nothing takes the place of a citation there: \"et al.\" alone, \"n.d.\", a name in a caption stay", function () {
        expect(hidden("Figure 2. The jars of Kirn et al. (1999) again.", "et al.", 8)).to.deep.equal([]);
        expect(hidden("Figure 2. The jars (data from Larvie, n.d.) again.", "n.d.", 9)).to.deep.equal([]);
        expect(hidden("Reproduced with permission from Larvie, J. Jars 2, 1 (1990).", "Larvie", 9)).to.deep.equal([]);
    });
});

describe("cite-find: an object of a cited work is not this paper's own (falselinks361)", function () {
    const at = (y: number) => ({ pageIndex: 3, rects: [[60, y, 200, y + 10]] });
    const own = (): WvCfTargets => ({
        figure: new Map([["2", at(100)], ["3", at(120)]]), table: new Map([["1", at(200)], ["2", at(220)]]),
        equation: new Map(["4", "7", "8", "15", "40", "42"].map((n, k) => [n, at(300 + 15 * k)] as [string, ReturnType<typeof at>])), section: new Map([["2", at(500)]]),
    });
    // "Eq. (75)" in the text: this paper prints its own numbers in brackets.
    const TAIL = "The rest follows from Eq. (75) at once.";
    const linked = (l: string, es = BK, tail = TAIL) => run([l, tail], es, [], { targets: own() }).res.refs.map((r) => r.text);
    const none = (ls: string[], es = BK) => { for (const l of ls) expect(linked(l, es), l).to.deep.equal([]); };
    const kept = (ls: Array<[string, string[]]>, es = BK) => { for (const [l, t] of ls) expect(linked(l, es), l).to.deep.equal(t); };

    it("in the citation's own bracket, after its year", function () {
        none(["the wedge (Larvie, 1990, eq. 7) is thin.", "the wedge (Larvie, 1990, Eq. (7)) is thin.", "as Larvie (1990, eq. 15) and others said.",
            "as Kelvor and Mikvas (1983, eqs. 40, 42) showed.", "the film (e.g. Kelvor et al., 2000, Fig. 3) is thin.", "the film (Larvie 1990, Table 1; Kirn 1991) is thin.",
            "the film (Larvie, 1990, Fig. 3 and Table 2) is thin.", "the film (Larvie, 1990, section 2) is thin.",
            "as Larvie [1990, Fig. 3] and others said.", "the film [Larvie, 1990, Fig. 3, Table 2] is thin."]);
        // A paper that sends to its own sections so ("[Larvie 1990, §2: jars]", its section's title after it).
        kept([["the jars [Larvie 1990, §2: glass jars] are thin.", ["§2"]]]);
    });
    it("\"of\" and \"in\" with the cited work", function () {
        none(["This is Fig. 3 of Larvie (1990) again.", "See Eq. (7) in Kelvor et al. (2000) for it.", "See Eq. (7) of Kelvor and Mikvas for it.",
            "This is Table 2 of Bildingram & Kirn (1995) again.", "This is Fig. 3 of their paper again.", "This is Fig. 3 of Kelvor et al. again."]);
    });
    it("a possessive", function () {
        none(["This is their Fig. 3 again.", "This is Larvie's (1990) Eq. (7) again.", "This is Larvie's Fig. 3 again."]);
    });
    it("\"eq. 7 obtained by Barlen and Ondo\" where this paper's own numbers stand in brackets", function () {
        none(["This is eq. 7 obtained by Kelvor and Mikvas in passing."]);
        expect(linked("This is eq. 7 obtained by Kelvor and Mikvas in passing.", BK, "The rest follows at once.")).to.deep.equal(["eq. 7"]);
    });
    it("a numbered paper: \"[4, Eq. (7)]\", \"Eq. (7) of [4]\", \"Fig. 3 of Ref. 4\"", function () {
        none(["the wedge [4, Eq. (7)] is thin.", "the wedge [4, Fig. 3] is thin.", "See Eq. (7) of [4] for it.", "See Eq. (7) in Ref. [4] for it.", "See Fig. 3 of Ref. 4 for it."], SIAM);
        kept([["Eq. (7) in [0, 1] has a root.", ["Eq. (7)"]], ["Eq. (7) of [44] is no entry.", ["Eq. (7)"]], ["the wedge [4] of Fig. 3 is thin.", ["Fig. 3"]]], SIAM);
    });
    it("this paper's own, and what is in doubt, keep their links", function () {
        kept([
            ["Eq. (7) (see Larvie, 1990) is old.", ["Eq. (7)"]],
            ["following Larvie (1990), Eq. (7) gives it.", ["Eq. (7)"]],
            ["see Larvie (1990) and Fig. 3 for it.", ["Fig. 3"]],
            ["the wedge (Larvie, 1990; Fig. 3) is thin.", ["Fig. 3"]],
            ["the wedge (Larvie, 1990, see Fig. 3) is thin.", ["Fig. 3"]],
            ["the wedge (Larvie, 1990), Fig. 3, is thin.", ["Fig. 3"]],
            ["Fig. 3 from Larvie (1990) is redrawn.", ["Fig. 3"]],
            ["Fig. 3 of this paper, as in Larvie (1990).", ["Fig. 3"]],
            ["Eq. (7) in Section 2 and Fig. 3 of Sect. 2.", ["Eq. (7)", "Section 2", "Fig. 3", "Sect. 2"]],
            ["Laplace's Eq. (7) and Larvie's Eq. (8) hold.", ["Eq. (7)", "Eq. (8)"]],
            ["the drops of Fig. 3 in January 1990 were big.", ["Fig. 3"]],
            ["the wedge (in the year 1990, Fig. 3) is thin.", ["Fig. 3"]],
        ]);
    });
    it("this paper's equation put into a cited one, and an object after several works, keep their links", function () {
        kept([
            ["Substituting Eq. (7) in Larvie (1990) gives it.", ["Eq. (7)"]],
            ["We obtain it by inserting Eqs. (7) and (8) in Kelvor et al. (2000) again.", ["Eqs. (7)", "(8)"]],
            ["Using Eq. (7) in Kelvor and Mikvas (1983) gives it.", ["Eq. (7)"]],
            ["the wedge (Larvie 1990, Kirn 1991, Fig. 3) is thin.", ["Fig. 3"]],
        ]);
        kept([["Inserting Eq. (7) in [4] we obtain it.", ["Eq. (7)"]]], SIAM);
        const t = "the wedge [4, 5, Fig. 3] is", a = t.indexOf("Fig."), any = { author: () => true, pair: () => true, number: () => true };
        expect(wvCitedObjects(t, [{ kind: "figure", a, b: a + 6 }], any, true)).to.deep.equal([false]);
        expect(wvCitedObjects(t.replace("4, 5", "4"), [{ kind: "figure", a: a - 3, b: a + 3 }], any, true)).to.deep.equal([true]);
        none(["see it using the form for drops Eq. (7) in Ref. [4] there."], SIAM);
        none(["Using Eq. (7) of Larvie (1990) gives it.", "They used drops. See Eq. (7) in Larvie (1990) for it.", "the wedge (Kirn 1991; Larvie 1990, Fig. 3) is thin."]);
    });
    it("Zotero's own link on such a number goes, the PDF's stays", function () {
        const l = "the film (Larvie, 1990, Table 1) is thin, as Table 1 says.";
        const chars = page([l, TAIL]), d = at(200);
        const go = (ov: WvCfOverlay[]) => wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(BK, wvCfStyle(BK)), ov, own());
        const z = go([link(box(chars, "Table 1", "1", 0), d, "matched"), link(box(chars, "Table 1", "1", 1), d, "matched")]);
        expect(z.hide).to.deep.equal([0]);
        expect(z.refs.map((r) => r.charIndex > 30)).to.deep.equal([true]);
        const p = go([link(box(chars, "Table 1", "1", 0), d)]);
        expect(p.hide).to.deep.equal([]);
        expect(p.refs.filter((r) => r.charIndex < 30), "not stretched either").to.deep.equal([]);
    });
    it("Zotero's own link there on text the finder skips (a caption) goes too", function () {
        const chars = page(["The film is thin.", "The film of Larvie (1990, Table 1) again."], { 1: "auxiliary" });
        expect(wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(BK, wvCfStyle(BK)), [link(box(chars, "Table 1", "1"), at(200), "matched")]).hide).to.deep.equal([0]);
    });
});

describe("cite-find: author-year, a work with its state for a year: \"Ruve, in press\" (falselinks361)", function () {
    const PR = list([
        "Alder, D., 2004. Drops in jars. J. Jars 1, 1–9.",
        "Alder, D., 2009. Jars and the evolution of drops. J. Jars (in press).",
        "Alder, D., Birch, F., 2008. Two jars. J. Jars 5, 1–9.",
        "Cedar, S., Dogwood, W., & Elm, A.M. (in press). An account of drops. J. Jars.",
        "Fir, E.R., Hazel, N.J., and Larch, M.L. (submitted for publication). When jars outweigh drops.",
        "Linden, E. (n.d.). A choir of jars. https://jars.example/data",
        "Maple, K., in press. One drop. J. Jars.",
        "Maple, K., in press. Another drop. J. Jars.",
        "Oak, P., 2001. Old drops. J. Jars 1, 3–4.",
        ...["Pine", "Rowan", "Spruce", "Tamarisk", "Willow", "Yew"].map((n, k) => n + ", A., 199" + k + ". Jar number " + k + ". J. Jars 1, 3–4."),
    ]);
    const on = (l: string, z: Array<[string, number[]]> = []) => {
        const chars = page([l]);
        const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(PR, wvCfStyle(PR)), z.map(([w, k]) => citation(box(chars, w), k.map((i) => PR[i].text))));
        return { hide: r.hide, add: adds(r) };
    };
    it("the entry with that state is cited, once and whole", function () {
        expect(on("its dynamics (Oak, 2001; Alder, in press, and see below).").add).to.deep.equal([["Oak, 2001", [8]], ["Alder, in press", [1]]]);
        expect(on("as Cedar et al. (in press) and Fir et al. (submitted for publication) found.").add).to.deep.equal([["Cedar et al. (in press)", [3]], ["Fir et al. (submitted for publication)", [4]]]);
        expect(on("in drops (Cedar, Dogwood, & Elm, in press; Oak, 2001).").add).to.deep.equal([["Cedar, Dogwood, & Elm, in press", [3]], ["Oak, 2001", [8]]]);
        expect(on("the choir (Linden, n.d.) is old.").add).to.deep.equal([["Linden, n.d.", [5]]]);
    });
    it("Zotero's link on the name gives way to it", function () {
        expect(on("its dynamics (Alder, in press) and more.", [["Alder", [0, 1, 2]]])).to.deep.equal({ hide: [0], add: [["Alder, in press", [1]]] });
    });
    it("no entry with that state, or two: nothing is added, Zotero's link on the name stays", function () {
        expect(on("its dynamics (Oak, in press) and more.", [["Oak", [8]]])).to.deep.equal({ hide: [], add: [] });
        expect(on("its dynamics (Maple, in press) and more.", [["Maple", [6, 7]]])).to.deep.equal({ hide: [], add: [] });
    });
    it("\"submitted\" of an author with dated works only is none of them; a title word before \"(in press)\" neither", function () {
        expect(on("its dynamics (Oak, submitted) and more.", [["Oak", [8]]])).to.deep.equal({ hide: [0], add: [] });
        expect(on("its dynamics (Drops, in press) and more.", [["Drops", [0]]])).to.deep.equal({ hide: [0], add: [] });
    });
    it("a sentence that only holds the words is no citation", function () {
        for (const l of ["what Alder submitted, then", "as Alder, in press conferences, said", "from Alder to appear, then"]) expect(on(l).add, l).to.deep.equal([]);
    });
});

describe("cite-find: author-year, the number of an equation or a page is no citation (falselinks361)", function () {
    const hid1 = (l: string, w: string, k = 9, flow: Record<number, string> = {}) => {
        const chars = page([l, "The rest follows from Eq. (75) at once."], flow);
        return wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(BK, wvCfStyle(BK)), [citation(box(chars, l, w), [BK[k].text])]).hide;
    };
    it("Zotero's link on the \"20\" of \"eq. 20\", \"Fig. 20\", \"p. 20\" to a reference goes", function () {
        for (const l of ["as said (Kirn et al., 1999, eq. 20) before.", "as Fig. 20 shows, it is.", "as said (Larvie, 1990, p. 20) before.", "as said (Larvie, 1990, pp. 19-20) before.", "see Eqs. 19 and 20 there."]) expect(hid1(l, "20"), l).to.deep.equal([0]);
        expect(hid1("as said (Kirn et al., 1999, eq. 20) before.", "20", 9, { 0: "auxiliary" }), "a caption").to.deep.equal([0]);
    });
    it("a year after such a number, a number after no such word, and a raised one stay", function () {
        for (const [l, w] of [["Fig. 2, 1990 and Larvie, 1990, said.", "1990 and"], ["the group of Larvie 20 there.", "20"]]) expect(hid1(l, w), l).to.deep.equal([]);
        const chars = page(["the size k p.^{20} is small."]);
        expect(wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(BK, wvCfStyle(BK)), [citation(box(chars, "20"), [BK[9].text])]).hide).to.deep.equal([]);
    });
});

describe("cite-find: before the list is known, Zotero's citations on bare words are held back (noflash360, MJT 2026-12-30)", function () {
    const awaited: WvCfDoc = { ...wvCfPrepare([]), awaited: true };
    const some = [BK[0].text];
    const hides = (line: string, context: string, part: string, doc = awaited) => {
        const chars = page([line]);
        return wvCfMatchPage({ pageIndex: 0, chars }, doc, [citation(box(chars, context, part), some)]).hide.length === 1;
    };
    it("the authors under a title, a name in running text: held", function () {
        expect(hides("Laurent Lehvorn^{a,*}, François Rouvelt^{b}", "Laurent Lehvorn", "Lehvorn")).to.equal(true);
        expect(hides("Laurent Lehvorn^{a,*}, François Rouvelt^{b}", "François Rouvelt", "Rouvelt")).to.equal(true);
        expect(hides("the flow at a high Reynolds number is unstable.", "Reynolds", "Reynolds")).to.equal(true);
    });
    it("a name with its \"et al.\" or its year, a number: there from the first drawing", function () {
        expect(hides("as Smith et al. (2009) showed", "Smith", "Smith")).to.equal(false);
        expect(hides("as Smith et al. showed", "Smith", "Smith")).to.equal(false);
        expect(hides("as Rouvelt (2004) showed", "Rouvelt", "Rouvelt")).to.equal(false);
        expect(hides("as shown in [2] and in other work", "[2]", "[2]")).to.equal(false);
        expect(hides("the radius grows as t^{2} here", "t2 here".slice(1), "2")).to.equal(false);
    });
    it("the dash of \"[3–5]\" and the comma of \"[3,5]\", linked on their own: no word, there from the first drawing", function () {
        expect(hides("as shown in [3–5] and in other work", "[3–5]", "–")).to.equal(false);
        expect(hides("as shown in [3,5] and in other work", "[3,5]", ",")).to.equal(false);
    });
    it("a list known to be empty holds nothing, and nothing is added while the list is awaited", function () {
        expect(hides("Laurent Lehvorn^{a,*}, François Rouvelt^{b}", "Laurent Lehvorn", "Lehvorn", wvCfPrepare([]))).to.equal(false);
        expect(wvCfMatchPage({ pageIndex: 0, chars: page(["as Smith et al. (2009) and [2] showed"]) }, awaited, []).add).to.deep.equal([]);
    });
    it("the PDF's own link on a name is not a citation of Zotero's: kept", function () {
        const chars = page(["Laurent Lehvorn^{a,*}, François Rouvelt^{b}"]);
        const r = wvCfMatchPage({ pageIndex: 0, chars }, awaited, [link(box(chars, "Laurent Lehvorn", "Lehvorn"), destOf(0))]);
        expect(r.hide).to.deep.equal([]);
    });
    it("beside the rules of falselinks361: \"Ruve, in press\" is held as any bare word until the list is known, then kept", function () {
        const PRESS = list(["Alder, D., in press. Jars. J. Jars."].concat(BK.map((e) => e.text)));
        const chars = page(["its dynamics (Alder, in press) and more."]);
        const z = [citation(box(chars, "Alder"), [PRESS[0].text])];
        expect(wvCfMatchPage({ pageIndex: 0, chars }, awaited, z).hide).to.deep.equal([0]);
        const r = wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(PRESS, wvCfStyle(PRESS)), z);
        expect(r.add.map((a) => a.text)).to.deep.equal(["Alder, in press"]);
    });
    it("beside the rules of falselinks361: an object of a cited work, a number after \"eq.\", are judged only with the list", function () {
        const chars = page(["the film (Smith, 2009, Table 1) and their Table 1 (Smith, 2009, eq. 20)."]);
        const z = [link(box(chars, "2009, Table 1", "1"), destOf(0), "matched"), link(box(chars, "their Table 1", "1"), destOf(0), "matched"), citation(box(chars, "eq. 20", "20"), some)];
        expect(wvCfMatchPage({ pageIndex: 0, chars }, awaited, z).hide).to.deep.equal([]);
    });
    it("the style is sure before the citing places are read: author-year and \"[n]\", no other numbered list", function () {
        const numbered = (lab: (n: number) => string) => wvCfStyle(list([1, 2, 3, 4].map((n) => lab(n) + " J. Adams, Drop impact on a plate, J. Test Mech. 812 (2016) 101.")));
        expect(wvCfStyleSure(wvCfStyle(BK)), "author-year").to.equal(true);
        expect(wvCfStyleSure(wvCfStyle(SIAM)), "[n]").to.equal(true);
        expect(wvCfStyleSure(numbered((n) => n + ".")), "n.").to.equal(false);
        expect(wvCfStyleSure(numbered((n) => "(" + n + ")")), "(n)").to.equal(false);
        expect(wvCfStyleSure(numbered((n) => String(n))), "n").to.equal(false);
    });
});

describe("cite-find: author-year, two leftovers of falselinks361 (falselinks362, 2026-12-30)", function () {
    // All texts here are invented.
    const es = list(["Marlou, D., 1982. Jars of the north. J. Jars 1, 1-9.", "Marlou, G. In press. Jars of the south. J. Jars.", "Oakley, B., 2001. Drops. J. Jars 7, 1-9.",
        "Pan Nordic Jar Organization, 2010. Jars in numbers. Oslo."]);
    const on = (line: string, z: Array<[string, number]>) => {
        const chars = page([line]);
        const { res } = run([line], es, z.map(([at, k]) => citation(box(chars, at), [es[k].text])));
        return { hide: res.hide, add: adds(res) };
    };
    it("\"(Marlou, in press)\" sent to another Marlou's dated work: hidden where the list has the one in press", function () {
        const own = { hide: [0], add: [["Marlou, in press", [1]]] };
        expect(on("its dynamics (Marlou, in press) and more.", [["Marlou", 0]])).to.deep.equal(own);
        expect(on("its dynamics (Marlou, in press) and more.", [["Marlou", 1]])).to.deep.equal(own);
        // No entry in press of that author: by now it may have its year, Zotero's stays.
        expect(on("its dynamics (Oakley, in press) and more.", [["Oakley", 2]])).to.deep.equal({ hide: [], add: [] });
    });
    it("\"(Marlou and Oakley, in press)\": the one in press is another's, nothing to put there, Zotero's link stays", function () {
        const ms = list(["Marlou, D., Oakley, B., 2010. Jars of the north. J. Jars 1, 1-9.", "Marlou, G. In press. Jars of the south. J. Jars.", "Marlou, D., Quay, P., Rowan, S., 2011. Jars of the east. J. Jars 2, 1-9."]);
        const at = (line: string, k: number) => {
            const { res } = run([line], ms, [citation(box(page([line]), "Marlou"), [ms[k].text])]);
            return { hide: res.hide, add: adds(res) };
        };
        expect(at("its dynamics (Marlou and Oakley, in press) and more.", 0)).to.deep.equal({ hide: [], add: [] });
        expect(at("its dynamics (Marlou et al., in press) and more.", 2)).to.deep.equal({ hide: [], add: [] });
        expect(at("its dynamics (Marlou, in press) and more.", 0)).to.deep.equal({ hide: [0], add: [["Marlou, in press", [1]]] });
    });
    it("an object of a work whose author is a name of four words is the cited work's", function () {
        for (const line of ["as Fig. 2 of Pan Nordic Jar Organization (2010) shows.", "of the jars (Pan Nordic Jar Organization, 2010, Fig. 2) and more."]) {
            const { res } = run([line], es);
            expect([...res.refs, ...res.pending].filter((r) => r.kind === "figure"), line).to.deep.equal([]);
        }
        const own = run(["as Fig. 2 of this jar shows."], es).res;
        expect(own.pending.map((r) => r.number)).to.deep.equal(["2"]);
    });
    it("\"Eq. (3) in [1, R]\" is an interval; \"[1]\", \"[1, p. 7]\" and \"Ref. 1\" are the work", function () {
        const list1 = { author: () => false, pair: () => false, number: (n: number) => n === 1 || n === 5 };
        const says = (after: string) => wvCitedObjects("We solve Eq. (3) in " + after, [{ kind: "equation", a: 9, b: 16 }], list1, true)[0];
        for (const x of ["[1, R] with care", "[1, \u221e) with care", "[5 mm, 7 mm] with care", "[1, inf) with care", "[1, infinity) with care", "[1, Rmax] with care", "[1, p] with care", "[0, 1] with care", "[1, 5] with care"]) expect(says(x), x).to.equal(false);
        for (const x of ["[1] with care", "[ 1 ] with care", "[1, p. 7] with care", "[1, pp. 7\u20139]", "[1, Sec. 2]", "[1, \u00a72]", "[1, Chapter 4]", "[1, and references therein]", "[1, Supplementary Material]", "[1, Remark 4]", "[1, Example 2]", "[1; p. 7]", "Ref. 1, with care", "Ref. [1] with care", "reference 5 with care"]) expect(says(x), x).to.equal(true);
    });
    it("\"(Ruve, In press)\": a state with capitals, in the text as in the list; \"N.D.\" are initials", function () {
        const st = (t: string) => wvWorkStates(t).map((w) => w.state);
        for (const t of ["(Ruve, In press)", "(Ruve, In Press)", "Ruve (Forthcoming)", "(Ruve, To Appear)"]) expect(st(t), t).to.deep.equal(["press"]);
        for (const t of ["(Ruve, Submitted)", "(Ruve, In Preparation)", "(Ruve, Submitted for Publication)"]) expect(st(t), t).to.deep.equal(["prep"]);
        expect(st("as Ruve, N.D. and others")).to.deep.equal([]);
        const line = "its dynamics (Marlou, In press) and more.";
        expect(on(line, [])).to.deep.equal({ hide: [], add: [["Marlou, In press", [1]]] });
    });
    it("a title with \"to appear\" is no work to appear", function () {
        for (const t of ["Ruve, A. 2001. Why drops seem to appear. J. Jars 1, 2.", "Ruve, A. 2001. When jars begin to appear in shops. J. Jars 1, 2."]) expect(wvEntryState(t, "press"), t).to.equal(false);
        for (const t of ["Ruve, A. Drops. J. Jars, to appear.", "Ruve, A. Drops. J. Jars (to appear).", "Ruve, A. Drops. To appear in J. Jars.", "Ruve, A. Drops. Journal of Jars to appear.", "Ruve, A. 2001 to appear. Drops. J. Jars.",
            "Ruve, A. Drops. Journal of fluid jars to appear.", "Ruve, A. Drops. Article accepted to appear in J. Jars."]) expect(wvEntryState(t, "press"), t).to.equal(true);
    });
});

describe("cite-find: a number Zotero sends to a place that is no work of the list (numlinks363, 2026-12-30)", function () {
    // Forum papers of 2026-12-30: a table's rows ("0.45 0.53", "8.0 × 10^8 27.6") and an appendix's
    // headings ("1. Name of the case") taken for the works 45, 8 and 1. All texts here are invented.
    const works = ["A. Lostrel, Slow drops in a jar, J. Test Fluids 4, 11 (2001).", "B. Orvan, Fast drops in a jar, J. Test Fluids 5, 12 (2002).",
        "C. Tamfin and D. Ulbry, Tall jars, J. Test Fluids 6, 13 (2003).", "JarTool. https://jartool.example/.4", "E. Vessin, Wide jars, J. Test Fluids 7, 14 (2004)."];
    const es = list(works.map((t, k) => "[" + (k + 1) + "] " + t));
    const row = "0.81 0.03 0.55 0.02 0.64 0.91 0.04 0.77", heading = "1. Tall jarsFor tall jars, the slowest drops are those that touch the wall [3]. In this case the speed is constant along the jar.";
    it("every target a row of decimals: hidden, Weavero's own in its place, one per bracket", function () {
        const chars = page(["Drops fall [2, 3] in a jar, as the tool [4] shows."]);
        const { res } = run(["Drops fall [2, 3] in a jar, as the tool [4] shows."], es, [
            citation(box(chars, "[2, 3]", "2"), [row, "0.02 0.33 0.10 0.95 0.41 0.60 0.72 0.88"]), citation(box(chars, "[2, 3]", "3"), [row]), citation(box(chars, "[4]", "4"), [row])]);
        expect(res.hide).to.deep.equal([0, 1, 2]);
        expect(adds(res)).to.deep.equal([["[2, 3]", [1, 2]], ["[4]", [3]]]);
    });
    it("an appendix's heading that carries the number: hidden, the work of that number instead", function () {
        const chars = page(["The speed was measured before [1] in a jar."]);
        const { res } = run(["The speed was measured before [1] in a jar."], es, [citation(box(chars, "[1]"), [heading])]);
        expect([res.hide, adds(res)]).to.deep.equal([[0], [["[1]", [0]]]]);
    });
    it("one target of several is a table's row: hidden only when Weavero's own citation comes instead", function () {
        const chars = page(["The speed was measured before [2–4] in a jar."]);
        const targets = ["2.0 × 108 27.6 0.032 10.3 2.7 × 10−3", es[2].text, es[3].text];
        const { res } = run(["The speed was measured before [2–4] in a jar."], es, [citation(box(chars, "[2–4]"), targets)]);
        expect([res.hide, adds(res)]).to.deep.equal([[0], [["[2–4]", [1, 2, 3]]]]);
        // The bracket glued to a symbol: Weavero reads no citation there; the right works stay.
        const c2 = page(["The rate A[2–4] is given."]);
        const r2 = run(["The rate A[2–4] is given."], es, [citation(box(c2, "[2–4]"), targets)]).res;
        expect([r2.hide, adds(r2)]).to.deep.equal([[], []]);
    });
    it("a number the list does not have, sent to a table's row: hidden, nothing instead", function () {
        const chars = page(["In all we saw 81 drops fall."]);
        const { res } = run(["In all we saw 81 drops fall."], es, [citation(box(chars, "saw 81", "81"), [row])]);
        expect([res.hide, adds(res)]).to.deep.equal([[0], []]);
    });
    it("a formula right after the bracket's colon is no reason to leave the wrong target there", function () {
        const line = "The speed follows this equation [1,3–5]: {m:ρ}({m:u}) = 0";
        const chars = page([line]);
        const { res } = run([line], es, [citation(box(chars, "[1,3–5]"), [heading, es[2].text, es[3].text, es[4].text])]);
        expect([res.hide, adds(res)]).to.deep.equal([[0], [["[1,3–5]", [0, 2, 3, 4]]]]);
        // Zotero has no citation there: not read, as before.
        expect(adds(run([line], es, []).res)).to.deep.equal([]);
    });
    it("the list's own labels sent to a table's rows: hidden; sent to their works: Zotero's, as before", function () {
        const chars = page(es.map((e) => e.text)), at = es.map((e, k) => ({ ...e, rects: [[1, 0, 755 - 14 * k, 600, 771 - 14 * k]] }));
        const res = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(at), [citation(box(chars, "[2] B.", "2"), [row]), citation(box(chars, "[3] C.", "3"), [es[2].text])]);
        expect([res.hide, adds(res)]).to.deep.equal([[0], []]);
    });
    it("kept: a work of the list however it is cut, a short one, one the list misses, one of a second list", function () {
        const chars = page(["See [1] and [4] and [9] and [2] here."]);
        const { res } = run(["See [1] and [4] and [9] and [2] here."], es, [
            citation(box(chars, "[1]"), ["[1] A. Lostrel, Slow drops in ajar, J. Test"]), citation(box(chars, "[4]"), ["[4] JarTool. https://jartool.example/"]),
            citation(box(chars, "[9]"), ["[9] F. Wexel, private communication."]), citation(box(chars, "[2]"), ["[2] G. Yarrow, Notes on the supplement, unpublished."])]);
        expect(res.hide).to.deep.equal([]);
    });
});

describe("cite-find: two works whose entries begin alike (numlinks363, 2026-12-30)", function () {
    // A forum paper of 2026-12-30: the works 14 and 15 by the same three authors; Zotero's text of 14, not letter by
    // letter the entry's, was taken for a cut holding both, and the right "[14,17,19]" went. All texts here are invented.
    const es = list(["[1] F. Lostrel, R. Orvan, and V. Tamfinberg, Slow drops: Round modes and vortex states, J. Test Fluids 4, 11 (2001).",
        "[2] F. Lostrel, R. Orvan, and V. Tamfinberg, Fast drops in a tall jar, J. Test Fluids 5, 12 (2002).", "[3] C. Ulbry, Tall jars, J. Test Fluids 6, 13 (2003)."]);
    const glued1 = "[1] F. Lostrel, R. Orvan, and V. Tamfinberg, Slow drops: Round modes andvortex states, J. Test Fluids 4, 11 (2001).";
    const line = "The modes at a large {m:E} [1,3] are slow.";
    it("one work's text is no cut of two: Zotero's citation stays where Weavero reads none (a formula beside it)", function () {
        const chars = page([line]);
        const { res } = run([line], es, [citation(box(chars, "[1,3]"), [glued1, es[2].text])]);
        expect([res.hide, adds(res)]).to.deep.equal([[], []]);
    });
    it("elsewhere Weavero's own, as before: Zotero's \"[1,2]\" may hold one of the two only", function () {
        const l = "The modes were seen before [1,2] in a jar.", chars = page([l]);
        const { res } = run([l], es, [citation(box(chars, "[1,2]"), [glued1])]);
        expect([res.hide, adds(res)]).to.deep.equal([[0], [["[1,2]", [0, 1]]]]);
    });
    it("values in a bracket, the list has them not all: hidden, as before", function () {
        const l = "We take the jars [1, 3, 50, 100] and wait.", chars = page([l]);
        expect(run([l], es, [citation(box(chars, "[1, 3", "1"), [glued1])]).res.hide).to.deep.equal([0]);
    });
    it("a text that holds both works is one: hidden, as before", function () {
        const chars = page(["The modes were seen before [2] in a jar."]);
        const { res } = run(["The modes were seen before [2] in a jar."], es, [citation(box(chars, "[2]"), [glued1 + " " + es[1].text])]);
        expect([res.hide, adds(res)]).to.deep.equal([[0], [["[2]", [1]]]]);
    });
});

describe("cite-find: a number in round brackets in a paper whose list is labelled \"[n]\" (numlinks363, 2026-12-30)", function () {
    // Forum papers of 2026-12-30 and 14 papers of the regression set: an equation's number, a list's "(1)", "(3-D)",
    // "(1 + δ)", "SU(5)" linked to the work of that number. All texts here are invented.
    const es = list(["[1] A. Lostrel, Slow drops, J. Test Fluids 4, 11 (2001).", "[2] B. Orvan, Fast drops, J. Test Fluids 5, 12 (2002).", "[3] C. Tamfin and D. Ulbry, Tall jars, J. Test Fluids 6, 13 (2003)."]);
    const one = (text: string, at: string, on: string, n: number, entries = es) => {
        const chars = page([text]);
        return run([text], entries, [citation(box(chars, at, on), [entries[n - 1].text])]).res.hide;
    };
    it("no citation: hidden", function () {
        expect(one("A map of three dimensions (3-D) is made from the drops.", "(3-D)", "(3-", 3)).to.deep.equal([0]);
        expect(one("The term in (1) is a round wave.", "(1)", "(1)", 1)).to.deep.equal([0]);
        expect(one("We need: (2) a jar for the drops.", "(2)", "(2)", 2)).to.deep.equal([0]);
        expect(one("such that y < (1 + d) x holds here.", "(1 + d)", "(1", 1)).to.deep.equal([0]);
        expect(one("With the relations (1), (3) we find the speed.", "(3)", "(3)", 3)).to.deep.equal([0]);
    });
    it("kept: after \"Ref.\", after its own author, in a square bracket inside round ones", function () {
        expect(one("as seen in Ref. (2) for the drops.", "(2)", "(2)", 2)).to.deep.equal([]);
        expect(one("as seen in Reference (2) for the drops.", "(2)", "(2)", 2)).to.deep.equal([]);
        expect(one("as seen in References (1), (3) for the drops.", "(3)", "(3)", 3)).to.deep.equal([]);
        expect(one("as seen in Refs. (1), (3) for the drops.", "(3)", "(3)", 3)).to.deep.equal([]);
        expect(one("as Tamfin and Ulbry (3) have seen in a jar.", "(3)", "(3)", 3)).to.deep.equal([]);
        expect(one("as was seen (e.g. [2]) in a jar.", "[2]", "2", 2)).to.deep.equal([]);
        expect(one("as was seen ([2]) in a jar.", "[2]", "2", 2)).to.deep.equal([]);
    });
    it("kept: a list labelled \"3.\", and a \"[n]\" list whose paper cites \"Name (n)\"", function () {
        const dots = list(["1. A. Lostrel, Slow drops, J. Test Fluids 4, 11 (2001).", "2. B. Orvan, Fast drops, J. Test Fluids 5, 12 (2002).", "3. C. Tamfin, Tall jars, J. Test Fluids 6, 13 (2003)."]);
        expect(one("The drops were seen before (2) in a jar.", "(2)", "(2)", 2, dots)).to.deep.equal([]);
        const place = (form: "round" | "square", named: boolean) => ({ page: 3, label: "4", rects: [[3, 0, 0, 1, 1]], pre: "", cite: "2", post: "", form, named });
        const cited = (cites: unknown[]) => es.map((e, k) => (k === 1 ? { ...e, cites } : e)) as typeof es;
        const both = cited([place("round", true), place("round", true), place("square", false)]);
        const style = wvCfStyle(both, wvCfZoteroForms(both));
        expect(style.tags).to.equal(false);
        const chars = page(["The drops were seen before (2) in a jar."]);
        expect(wvCfMatchPage({ pageIndex: 0, chars }, wvCfPrepare(both, style), [citation(box(chars, "(2)"), [es[1].text])]).hide).to.deep.equal([]);
        // Plain "(n)" only, no name before it, and never "[n]": its way of citing.
        const plain = cited([place("round", false), place("round", true), place("round", false)]);
        expect(wvCfStyle(plain, wvCfZoteroForms(plain)).tags).to.equal(false);
        const line = page(["The drops were seen before (2, 3) in a jar."]);
        expect(wvCfMatchPage({ pageIndex: 0, chars: line }, wvCfPrepare(plain, wvCfStyle(plain, wvCfZoteroForms(plain))), [citation(box(line, "(2, 3)"), [es[1].text, es[2].text])]).hide).to.deep.equal([]);
        const once = cited([place("round", false)]);
        expect(wvCfStyle(once, wvCfZoteroForms(once)).tags).to.equal(true);
        const few = cited([place("round", true), place("round", false), place("square", false), place("square", false)]);
        expect(wvCfStyle(few, wvCfZoteroForms(few)).tags).to.equal(true);
    });
});

describe("cite-find: a space before the stop of \"et al .\" (etal368)", function () {
    const es = list([
        "Lostrel, A., Quenoe, B. & Orvan, C. 2020 Slow drops in jars. J. Jars 1, 1–9.",
        "Tamfin, D., Ulbry, E. & Pelt, F. 2020 Tall jars. J. Jars 2, 1–9.",
        "Tamfin, D. 2020 Small jars. J. Jars 3, 1–9.",
        "Lostrel, A., Orvan, C. & Pelt, F. 2014 Wet jars. J. Jars 4, 1–9.",
    ]);
    const of = (...lines: string[]) => adds(run(lines, es).res);
    it("with and without a bracket, after a comma, in a run of several", function () {
        expect(of("as seen by Lostrel et al . 2020 in a jar")).to.deep.equal([["Lostrel et al . 2020", [0]]]);
        expect(of("as Lostrel et al . (2020) saw")).to.deep.equal([["Lostrel et al . (2020)", [0]]]);
        expect(of("as seen (Lostrel et al ., 2014, 2020) in a jar")).to.deep.equal([["Lostrel et al ., 2014", [3]], ["2020", [0]]]);
    });
    it("two authors of the same year: each its own work", function () {
        expect(of("as seen (Lostrel et al . 2020; Tamfin et al . 2020) in a jar")).to.deep.equal([["Lostrel et al . 2020", [0]], ["Tamfin et al . 2020", [1]]]);
    });
    it("broken over two lines, at each of its spaces", function () {
        for (const two of [["as seen by Lostrel et al .", "2020 in a jar"], ["as seen by Lostrel et al", ". 2020 in a jar"], ["as seen by Lostrel et", "al . 2020 in a jar"], ["as seen by Lostrel", "et al . 2020 in a jar"]]) {
            const { res } = run(two, es);
            expect(res.add.map((a) => a.entryIndexes), two.join(" / ")).to.deep.equal([[0]]);
            expect(res.add[0].rects, two.join(" / ")).to.have.length(2);
        }
    });
    it("a no-break space and a thin space too", function () {
        for (const sp of ["\u00a0", "\u2009"]) expect(run(["as seen by Lostrel et al" + sp + ". 2020 in a jar"], es).res.add.map((a) => a.entryIndexes)).to.deep.equal([[0]]);
    });
    it("Zotero's link on the year, to another author's work of that year, gives its place to the named one", function () {
        const chars = page(["as seen by Lostrel et al . (2020) in a jar"]);
        const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), [citation(box(chars, "2020"), [es[1].text])]);
        expect([r.hide, adds(r)]).to.deep.equal([[0], [["Lostrel et al . (2020)", [0]]]]);
    });
    it("Zotero's link on the name stays where no year follows", function () {
        const chars = page(["as Lostrel et al . showed in a jar"]);
        const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), [citation(box(chars, "Lostrel et al ."), [es[0].text])]);
        expect(r.hide).to.deep.equal([]);
    });
    it("the year is read past it: Zotero's link on the name alone, to a work of another year of theirs, does not stay", function () {
        const two = list(["Lostrel, A., Quenoe, B. & Orvan, C. 2020 Slow drops in jars. J. Jars 1, 1–9.", "Lostrel, A., Quenoe, B. & Pelt, F. 2020 Dry jars. J. Jars 5, 1–9.", "Lostrel, A., Orvan, C. & Pelt, F. 2014 Wet jars. J. Jars 4, 1–9."]);
        for (const etal of ["et al.", "et al ."]) {
            const chars = page(["as seen by Lostrel " + etal + " 2020 in a jar"]);
            // Two works of theirs in 2020: Weavero does not choose, and the one of 2014 is none of them.
            const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(two, wvCfStyle(two)), [citation(box(chars, "Lostrel"), [two[2].text])]);
            expect([r.hide, adds(r)], etal).to.deep.equal([[0], []]);
        }
    });
    it("stays out: a sentence that ends there, the year beginning the next one; a year of no work of theirs; a name before another word", function () {
        for (const verb of ["was a dry year", "is far away", "saw no rain"]) expect(of("It was seen by Lostrel et al . 2020 " + verb), verb).to.deep.equal([]);
        expect(of("It was seen by Lostrel et al .", "2020 was a dry year")).to.deep.equal([]);
        expect(of("It was seen by Lostrel et al . In 2020 the jars broke")).to.deep.equal([]);
        expect(of("It was seen by Lostrel et al . 2017 in a jar")).to.deep.equal([]);
        expect(of("It was seen by Lostrel et alia . 2020 in a jar")).to.deep.equal([]);
        // After a comma, or in a bracket, the year begins no sentence.
        expect(of("The jar of Lostrel et al ., 2020 was used here")).to.deep.equal([["Lostrel et al ., 2020", [0]]]);
        expect(of("It was seen that Lostrel et al . (2020) was first")).to.deep.equal([["Lostrel et al . (2020)", [0]]]);
    });
    it("a figure named after them is the cited work's, not this paper's (cited-work.ts)", function () {
        // As the real list: it knows the name at the text's end, not the name with "et al" after it.
        const any = { author: (s: string) => /Lostrel$/.test(s), pair: () => false } as unknown as Parameters<typeof wvCitedObjects>[2];
        for (const etal of ["et al.", "et al ."]) {
            const t = "as seen (e.g. Lostrel " + etal + ", 2020, Fig. 3)", a = t.indexOf("Fig.");
            expect(wvCitedObjects(t, [{ kind: "figure", a, b: a + 6 }], any, true), t).to.deep.equal([true]);
        }
    });
    it("Zotero's link on the name goes where the work named is in no list", function () {
        for (const etal of ["et al.", "et al ."]) for (const after of [", Slow drops in a jar, manuscript in preparation", ", submitted", " (unpublished data)"]) {
            const chars = page(["as Lostrel " + etal + after + " showed"]);
            const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), [citation(box(chars, "Lostrel"), [es[0].text])]);
            expect(r.hide, etal + after).to.deep.equal([0]);
        }
    });
    it("a line of 5,000 spaces after \"et al\", or between names, takes no time", function () {
        const gap = "\u00a0".repeat(5000);
        for (const s of ["as seen by Lostrel et al" + gap + ". 2020 in a jar", "as seen by Lostrel" + gap + "et al . 2020 in a jar", "as seen by Lostrel et al ." + gap + "2020 in a jar", ("et al" + "\u00a0".repeat(9)).repeat(500) + " 2020"]) {
            const chars = page([s]), doc = wvCfPrepare(es, wvCfStyle(es)), t0 = performance.now();
            wvCfMatchPage({ pageIndex: 1, chars }, doc, [citation(box(chars, "2020"), [es[1].text])]);
            expect(performance.now() - t0).to.be.below(1000);
        }
    });
});
