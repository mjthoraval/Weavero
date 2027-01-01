// Judges what one source tree reads in a set of papers, case by case (scripts/test-papers.mjs; pure, no files).
//
// A CASE is one thing that was wrong in one paper. It names the answers it needs (`need`), and an answer is a line of
// the answer file: a heading, a reference or a citation, as the page prints it. A case is right when all its answers
// are; a total over many papers hides one that comes back, so none is made.

/** Letters and digits only, small, accents and ligatures folded: spaces and hyphens a file loses do not count. */
export const plain = (s) => String(s || "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/** The words as they stand: for the cases that are about the spaces themselves. */
export const spaced = (s) => String(s || "").normalize("NFC").replace(/\s+/g, " ").trim();
/** A printed address may be left out: two references are compared without theirs (and with them: a space in one, at a
 *  line's end, leaves its second half here). */
const noAddress = (s) => String(s || "").replace(/\b(?:doi:?\s*|https?:\/\/\S*?)?10\.\d{4,}\/\S+|https?:\/\/\S+/gi, " ");

/** 1 - (letters to insert, delete or change) / (length of the longer): the likeness the public test set uses. */
export const likeness = compared;
function compared(a, b) {
    if (a === b) return 1;
    const n = Math.max(a.length, b.length);
    if (!a.length || !b.length || Math.min(a.length, b.length) / n < LIKE) return 0;
    let row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        row = next;
    }
    return 1 - row[b.length] / n;
}
/** From this likeness on, a text stands for the answer (a scan's misread letters are no fault of the outline). */
export const LIKE = 0.8;

/** Every way the page's heading may be given: with its number or without, and other accepted titles. */
const titles = (a) => [a.title, ...(a.titles || [])].flatMap((t) => (a.label ? [t, a.label + " " + t] : [t]));
const like = (a, title, exact) => Math.max(...titles(a).map((t) => (exact ? (spaced(t) === spaced(title) ? 1 : 0) : likeness(plain(t), plain(title)))));

/** One heading against the entries of the outline (or of the file's own bookmarks): "" when right, else what is wrong. */
export function judgeHeading(a, row, how = {}) {
    const list = how.in === "bookmarks" ? row.bookmarks : row.outline;
    if (!list) return "no outline was read";
    const hit = list.filter((e) => like(a, e.title, how.exact) >= (a.verdict === "none" ? 0.9 : LIKE));
    if (a.verdict === "none") return hit.some((e) => !a.page || !e.page || e.page === a.page) ? "is an entry, and should not be" : "";
    if (!hit.length) return "no such entry";
    const there = hit.filter((e) => e.page === a.page);
    if (!there.length) return "on page " + hit.map((e) => e.page).join(", ") + ", not " + a.page;
    if (how.once && there.length > 1) return "is " + there.length + " entries, and should be one";
    if (how.level !== false && !there.some((e) => e.level === a.level)) return "at level " + there.map((e) => e.level).join(", ") + ", not " + a.level;
    return "";
}

const refLike = (a, text, likeness = compared) => Math.max(...[a.text, ...(a.texts || [])].flatMap((t) => (a.label ? [t, a.label + t] : [t])).map((t) => {
    const x = noAddress(t), y = noAddress(text), v = likeness(plain(x), plain(y));
    return v === 1 || (x === t && y === text) ? v : Math.max(v, likeness(plain(t), plain(text)));
}));
const bestRow = (a, refs) => refs.reduce((best, r) => { const v = refLike(a, r.text); return v > best.v ? { v, r } : best; }, { v: 0, r: null });

/** One reference: a row that says what the page prints, and not a neighbour with it (then the likeness falls). A note that
 *  names several works (`parts`) may also be cut into them, one row each, with none lost. */
export function judgeRef(a, row, how = {}) {
    if (!row.refs) return "no references were read";
    const { v } = bestRow(a, row.refs), need = how.like || LIKE;
    if (a.verdict === "none") return v >= 0.9 ? "is a row, and should not be" : "";
    if (v >= need) return "";
    const lost = (a.parts || []).filter((p) => bestRow({ text: p.text }, row.refs).v < need).length;
    if (a.parts && lost < a.parts.length) return lost ? lost + " of its " + a.parts.length + " works is no row" : "";
    return "no row is it (the nearest is " + Math.round(v * 100) + " % alike)";
}

/** One citation: the link at that place goes to the entries the page names (`to`), and to no other. */
export function judgeCitation(a, row, _how, answers) {
    if (!row.links || !row.refs) return "no citations were read";
    const got = new Set(row.links.filter((l) => l.page === a.page && near(l, a.regions)).flatMap((l) => l.to));
    const want = a.to.map((id) => answers.get(id));
    if (want.some((w) => !w)) return "the answer names a reference the answer file does not have";
    const rows = want.map((w) => { const b = bestRow(w, row.refs); return b.v >= LIKE ? b.r.id : null; });
    for (let i = 0; i < want.length; i++) if (!rows[i]) return "its entry " + want[i].id + " was not read";
    for (let i = 0; i < want.length; i++) if (!got.has(rows[i])) return "no link to " + want[i].id;
    for (const id of got) if (!rows.includes(id)) return "a link to another entry: " + spaced(row.refs.find((r) => r.id === id)?.text).slice(0, 60);
    return "";
}

/** The place of a citation: the link's box and a region of the answer ([page, x1, y1, x2, y2]) meet. */
const near = (l, regions) => (regions || []).some(([p, x1, y1, x2, y2]) => p === l.page && l.box && l.box[0] < x2 && l.box[2] > x1 && l.box[1] < y2 && l.box[3] > y1);

/** The likeness, or 0 for two texts that cannot reach LIKE: one letter changed spoils three groups of three at most. */
const quick = (a, b) => {
    const n = Math.max(a.length, b.length), left = new Map();
    for (let i = 0; i + 3 <= a.length; i++) { const g = a.slice(i, i + 3); left.set(g, (left.get(g) || 0) + 1); }
    let same = 0;
    for (let i = 0; i + 3 <= b.length; i++) { const g = b.slice(i, i + 3), k = left.get(g); if (k) { same++; left.set(g, k - 1); } }
    return same < n - 2 - 3 * (1 - LIKE) * n - 1e-6 ? 0 : compared(a, b);
};
/** How far a link's target is the reference: by its words, and by the first part of them (Zotero keeps no more of some), long
 *  enough to hold more than the authors, who may have written two. */
const PART = 80;
function asOpened(want, text) {
    const t = plain(text), n = (x) => Math.min(x.length, t.length);
    return { whole: refLike(want, text, quick), part: Math.max(0, ...[want.text, (want.label || "") + want.text].map(plain).map((x) => (n(x) < PART ? 0 : quick(x.slice(0, n(x)), t.slice(0, n(x)))))) };
}
/** The references of the paper a link's target may be: like enough, and none of the paper's others is more like it (two of the
 *  same authors in one journal differ by a year and a page). Kept by paper and target: many links open the same one. */
const seen = new WeakMap();
function opened(paper, text, answers) {
    const kept = seen.get(answers) || seen.set(answers, new Map()).get(answers), key = paper + "\n" + text;
    if (kept.has(key)) return kept.get(key);
    const refs = [...answers.values()].filter((r) => r.type === "ref" && r.paper === paper).map((r) => ({ id: r.id, ...asOpened(r, text) }));
    const best = Math.max(0, ...refs.map((r) => Math.max(r.whole, r.part)));
    const ids = refs.filter((r) => (r.whole >= LIKE || r.part >= 0.9) && Math.max(r.whole, r.part) === best).map((r) => r.id);
    kept.set(key, ids);
    return ids;
}

/** A citation of a "links" case, as the reader shows it with Weavero: the links on it open the references the page means (`to`) and nothing else, or
 *  (verdict "none") no link to a reference is there: an equation's number, a name that cites nothing. A link's target is known
 *  by its words: it may be no reference of the list at all, but a row of a table or a heading. */
export function judgePlace(a, row, _how, answers) {
    if (!row.shown) return "no links on the pages were read";
    const there = row.shown.filter((l) => l.page === a.page && near(l, a.regions)), texts = there.flatMap((l) => l.to.length ? l.to : [""]);
    const words = (t) => (t ? "\"" + spaced(t).slice(0, 60) + "\"" : "nothing");
    if (a.verdict === "none") return texts.length ? "opens " + words(texts[0]) + ", and should be no link" : "";
    const want = (a.to || []).map((id) => answers.get(id));
    if (!want.length || want.some((w) => !w)) return "the answer names a reference the answer file does not have";
    if (!there.length) return "no link is there";
    const ids = texts.map((t) => opened(a.paper, t, answers)), other = texts.find((_t, i) => !want.some((w) => ids[i].includes(w.id))), lost = want.find((w) => !ids.some((x) => x.includes(w.id)));
    if (other !== undefined) return "opens " + words(other);
    return lost ? "does not open " + lost.id : "";
}

/** One reference against the paper's library (the answer's side "A"; in the public form, `library.A`: "work", and "versions", the book of it): marked with the record of the work, or its copy, and with no
 *  other, nor with another one as perhaps the work (an unsure mark). When the library holds only the book of a cited chapter, no mark, or one that says it is the book; when it holds
 *  neither, none. Another version of the work is not the work. */
export function judgeMatch(a, row, _how, answers) {
    if (!row.marks || !row.refs) return "no matches were read";
    const ref = answers.get(a.ref);
    if (!ref) return "the answer names a reference the answer file does not have";
    const b = bestRow(ref, row.refs);
    if (b.v < LIKE || [...answers.values()].some((r) => r.type === "ref" && r.paper === ref.paper && r !== ref && bestRow(r, [b.r]).v > b.v)) return "its entry " + ref.id + " was not read";
    const m = row.marks.find((x) => x.ref === b.r.id), side = a.library ? { same: a.library.A.work, book: a.library.A.versions } : a.A, same = side.same || [], book = side.book || [];
    if (!m) return same.length ? "is not found: " + same[0] : "";
    if (!m.keys.length) return "is marked, with no record named";
    const good = m.book ? (same.length ? [] : book) : same, other = [...m.keys, ...(m.unsure || [])].filter((k) => !good.includes(k));
    if (!other.length) return "";
    if (m.book && same.length) return "is marked with a book, and the library has the work: " + same[0];
    if (!m.keys.some((k) => other.includes(k))) return "is not sure, perhaps another record: " + other.join(", ");
    return (m.keys.every((k) => book.includes(k)) ? "is marked with its book, and not told so: " : "is marked with another record: ") + m.keys.join(", ");
}

const JUDGES = { heading: judgeHeading, ref: judgeRef, citation: judgeCitation, match: judgeMatch };
/** A citation is judged on what the code finds in the text, or in a "links" case on what the page's links open. */
const judgeOf = (a, c) => (a.type === "citation" && c.feature === "links" ? judgePlace : JUDGES[a.type]);

const idOf = (how) => (typeof how === "string" ? how : how.id);

/** What makes a guard stop a join: "seen red" on the code before its repair, or "damage": each of its answers was taken out of a right
 *  reading and the judge noticed. `damage.entries` names them, so an answer added later is not proved, and the guard only warns again. */
export const proofOf = (c) => (c.seenRed ? "seen red" : c.damage && (c.need || []).every((how) => (c.damage.entries || []).includes(idOf(how))) ? "damage" : null);

/**
 * Every case against what was read.
 * `cases`: { case, paper, feature, what, need, state: "guard" | "open", seenRed: {...} | null, damage: { date, entries } }; `need` = answer ids, or
 *   { id, once: true (one entry, no second copy), exact: true (the spaces count), in: "bookmarks" (the file's own), level: false (not looked at), like: 0.9 }
 * `answers`: the lines of the answer file; `rows`: the lines the reader wrote.
 * One verdict a case and paper:
 *   right      all its answers are as on the page
 *   RED        a solved case is wrong again, and its guard is proved (proofOf): this stops a join
 *   warning    a solved case is wrong, but its guard is not proved: look at it, it stops nothing
 *   not read   the paper could not be read, or an answer is missing: nothing is proved, so this stops a join too
 *   open       known to be wrong still
 *   now right  was known to be wrong, and is right: make it a guard
 */
export function judge(cases, answers, rows) {
    const byId = new Map(answers.filter((a) => a.id && a.type !== "paper").map((a) => [a.id, a]));
    const read = new Map(rows.map((r) => [r.paper, r]));
    return cases.map((c) => {
        const row = read.get(c.paper), wrong = [], proof = proofOf(c);
        const out = (verdict, why) => ({ case: c.case, paper: c.paper, feature: c.feature, what: c.what, proof, verdict, wrong: why });
        if (!row || row.status !== "ok") return out("not read", [row ? row.message || "failed" : "the paper is not in the set"]);
        if (!c.need || !c.need.length) return out("not read", ["the case names no answer"]);
        for (const how of c.need.map((x) => (typeof x === "string" ? { id: x } : x))) {
            const { id } = how, a = byId.get(id);
            if (!a || !judgeOf(a, c)) return out("not read", ["no answer " + id]);
            if (a.verdict === "optional" || a.status === "disputed" || a.status === "as-read") return out("not read", ["answer " + id + " is " + (a.verdict === "optional" ? "optional" : a.status) + ": it cannot guard"]);
            const why = judgeOf(a, c)(a, row, how, byId);
            if (why) wrong.push(id + ": " + why);
        }
        if (c.state === "open") return out(wrong.length ? "open" : "now right", wrong);
        return out(!wrong.length ? "right" : proof ? "RED" : "warning", wrong);
    });
}

/** 0 = every guard is right; 1 = a guard is red or could not be read. No case at all proves nothing: 1. */
export const exitCode = (verdicts) => (!verdicts.length || verdicts.some((v) => v.verdict === "RED" || v.verdict === "not read") ? 1 : 0);

/** Why a part of the code read nothing (a broken import), each reason once: a case only says that nothing was read. */
export const reasons = (rows) => [...new Set(rows.flatMap((r) => r.notRead || []))];

/** What is read otherwise than in the kept reading ("as read today, unchecked"): to look at, never red. */
export function changed(kept, rows) {
    const old = new Map(kept.map((r) => [r.paper, r])), out = [];
    const parts = { refs: (r) => (r.refs || []).map((e) => e.text), citations: (r) => (r.links || []).map((l) => l.page + "|" + l.box + "|" + l.to), "matches": (r) => (r.marks || []).map((m) => m.ref + "|" + m.keys + "|" + (m.book || "") + "|" + (m.unsure || "")), "links on the pages": (r) => (r.shown || []).map((l) => l.page + "|" + l.box + "|" + l.to), outline: (r) => (r.outline || []).map((e) => e.level + "|" + e.page + "|" + e.title), bookmarks: (r) => (r.bookmarks || []).map((e) => e.level + "|" + e.page + "|" + e.title) };
    for (const r of rows) {
        const o = old.get(r.paper);
        if (!o) continue;
        for (const [name, f] of Object.entries(parts)) {
            const a = f(o), b = f(r), A = new Set(a), B = new Set(b);
            const gone = a.filter((x) => !B.has(x)).length, more = b.filter((x) => !A.has(x)).length;
            if (gone || more) out.push({ paper: r.paper, part: name, gone, new: more });
        }
    }
    return out;
}

/** What was read, as the public test set wants a program's output ("testset-output/1"), for its own scorer and compare. */
export function publicOutput(rows, version, edition) {
    const no = "no such feature", off = "exists, not run";
    const head = { format: "testset-output/1", edition, run: "A", mode: "offline", program: "Weavero", version, features: { references: "run", matching: off, citations: "run", outline: "run", captions: no, links: off, page_labels: off } };
    const page = (e) => (e.page >= 1 ? { page: e.page } : {});
    return [head, ...rows.map((r) => (r.status !== "ok" ? { paper: r.paper, status: "failed", message: String(r.message || "") } : {
        paper: r.paper, status: "ok",
        refs: (r.refs || []).map((e) => ({ id: e.id, text: e.text, ...(e.label ? { label: e.label } : {}), ...page(e) })),
        links: (r.links || []).map((l) => ({ page: l.page, text: l.text, to: l.to })),
        outline: (r.outline || []).filter((e) => e.page >= 1).map((e) => ({ title: e.title, level: e.level, page: e.page })),
    }))];
}
