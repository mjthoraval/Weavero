// Feeds and the followed researchers (DEC-48, MJT 2026-12-11 14:46, "A"): ONE Follow list,
// the ★ on a Researchers record. Pure: no Zotero, no DOM; modules/feeds.ts reads and writes
// the stores (feeds/settings.json through _wvFdSettingsSet, people.json through
// _wvPeopleSave, so a people.json that is read-only -- unreadable, or a newer Weavero's -- is
// never written).
//
// What MJT decided, and where it lives here:
//   Q1  the ★ records are the list the ranking reads (wvFdFollows); the names typed in
//       Settings -> Feeds move over once, with a Review and an Undo (wvFdMovePlan /
//       wvFdMoveApply / wvFdMoveUndo).
//   Q2  every ★ record counts from the switch-over, also one never typed (the Review lists
//       who joins: `joins`).
//   Q3  a typed name matching several records gets no ★: it waits as "Which one?" (`ask`)
//       and keeps counting as a plain name until MJT picks. The move marks its candidates To
//       check (`checked`, taken off again by Undo); the card of each candidate asks "Which
//       one?" with Follow This One / None of Them (master 2026-12-16 04:3x, point B).
//       THE RULE (B4): a name's candidates are the records whose name or forms fit it exactly,
//       else those that fit it by initials (wvFdAskCands), computed from the name each time.
//       A name is settled as soon as ANY of its candidates is ★ -- by Follow This One, the
//       star, Follow ▸, an exact or an initials fit alike --, so two names that share a
//       candidate are both settled by its ★; None of Them settles its own name only. A
//       settled name leaves `ask` (it stays in `seen`: it no longer counts as a plain name);
//       a check mark the move set comes off once no unanswered name has that record as a
//       candidate (wvFdAskSettle).
//   Q9  This Is Me (the record's `self`) is the user for Feeds: its name and other forms
//       replace "Your names" (wvFdIdentity); the typed names it lacks are offered as its
//       other forms; no This Is Me record = no own-paper boost.
//
// The typed lists (`followed`, `myNames`) are never cleared: a previous Weavero still reads
// them and ranks as before. The switch-over is the `move` mark beside them. A released
// Weavero (1.3.x) rewrites settings.json with its five lists only, so the mark can be lost
// (master 2026-12-16 02:43, "down and up again"): the move is then offered again, and it is
// safe -- a record already ★ is "already", a name with a record of its own is never made
// twice, a form already there is not added again -- and its own Undo gives back only what
// that move did. What the FIRST move did is then no longer undoable by Undo: by hand in
// Researchers (un-star, remove), as any other record.
//
// Matching: a typed name against the records uses the Researchers matcher (people-record.ts
// wvPpNameMatch, the record's name and its other forms, never a rejected form), as Add /
// Show Researcher do; a feed item's authors against a follow use the Feeds matcher
// (feed-score.ts wvFdNameMatches), as the typed list did.

import { WvPpLine, WV_PP_NAME_FACT, wvPpNameForms, wvPpNameMatch, wvPpSplitName, wvPpFormKey, wvPpNewRecord } from "./people-record";
import { WvFdName, wvFdNameParse, wvFdNameMatches } from "./feed-score";

/** The fields of a Researchers record this file reads or writes. */
export interface WvFdFollowRec {
    id: string;
    last: string;
    first: string;
    followed: boolean;
    self?: true;
    check?: boolean;
    variants?: string[];
    lines?: WvPpLine[];
    created?: string;
    modified?: string;
}

/** The switch-over mark, in feeds/settings.json: when, and what the move did (for its
 *  Undo); `ask` the typed names that matched several records; `seen` every typed name the
 *  move reviewed (a name typed after it, by an older Weavero or an import, is offered). */
export interface WvFdMove {
    v: 1;
    at: string;
    starred: string[];
    created: string[];
    forms: Array<{ id: string; value: string }>;
    ask: string[];
    seen: string[];
    /** The candidates of the `ask` names the move marked To check (those that were not), for
     *  Undo and for the answer to take off again. Absent in a mark written before it. */
    checked?: string[];
}

/** The lists as feeds.ts keeps them (feed-score.ts WvFdLists) plus the mark. */
export interface WvFdListsMv { myNames: string[]; followed: string[]; move?: WvFdMove | null }

/** One entry of the follow list: a record (`id`), or a typed name (`id` null). */
export interface WvFdFollow { id: string | null; name: string; forms: string[] }

export interface WvFdMovePlan {
    /** One record matches exactly: it gets the ★. */
    follow: Array<{ name: string; id: string }>;
    /** No record: a new one, ★ and To check. */
    create: string[];
    /** Several records, or only by initials: no ★, "Which one?" (Q3). */
    ask: Array<{ name: string; ids: string[] }>;
    /** Its record is ★ already. */
    already: Array<{ name: string; id: string }>;
    /** ★ records never typed, which join the ranking (Q2). */
    joins: string[];
    /** This Is Me, and the typed Your names it lacks (offered as its other forms, Q9). */
    selfId: string | null;
    forms: string[];
    /** Typed Your names with no This Is Me record to take them: said, never applied. */
    noSelf: string[];
    /** Every typed name reviewed. */
    seen: string[];
}

const strs = (a: unknown): string[] => {
    const out: string[] = [];
    for (const x of Array.isArray(a) ? a : []) if (typeof x === "string" && x && !out.includes(x)) out.push(x);
    return out;
};
const clean = (s: string) => String(s || "").replace(/\s+/g, " ").trim();

/** The mark as stored, or null when it is not a whole one. */
export function wvFdMoveNorm(m: unknown): WvFdMove | null {
    if (!m || typeof m !== "object") return null;
    const o = m as Record<string, unknown>;
    if (o.v !== 1 || typeof o.at !== "string" || !o.at) return null;
    const forms: Array<{ id: string; value: string }> = [];
    for (const f of Array.isArray(o.forms) ? o.forms : []) {
        const x = f as { id?: unknown; value?: unknown } | null;
        if (x && typeof x.id === "string" && x.id && typeof x.value === "string" && x.value) forms.push({ id: x.id, value: x.value });
    }
    const out: WvFdMove = { v: 1, at: o.at, starred: strs(o.starred), created: strs(o.created), forms, ask: strs(o.ask), seen: strs(o.seen) };
    // Stored only when the move marked a record (a mark without it is the shape earlier builds wrote).
    const checked = strs(o.checked);
    if (checked.length) out.checked = checked;
    return out;
}

/** The mark of a switch-over that did nothing (no typed name to review): written the first
 *  time this version ranks by the ★ records, so that names typed later (an import, a 1.3.x
 *  edit) are plain names beside the ★ records, never instead of them (master's review,
 *  2026-12-16 03:03, point 1). */
export function wvFdMoveEmpty(at: string): WvFdMove {
    return { v: 1, at, starred: [], created: [], forms: [], ask: [], seen: [] };
}

/** Settings offers Undo once the move reviewed a typed name (`seen`): an answer to "Which one?"
 *  (None of Them, or a ★ set another way) can leave nothing of the move's own -- no ★, no record,
 *  no other form, no To check mark -- and still changed what counts (master's review of round 3,
 *  2026-12-16 04:4x). The mark of an empty switch-over reviewed nothing: no Undo. */
export function wvFdMoveCanUndo(m: Pick<WvFdMove, "starred" | "created" | "seen" | "checked"> & { forms: unknown[] } | null | undefined): boolean {
    if (!m) return false;
    return m.seen.length + m.starred.length + m.created.length + m.forms.length + (m.checked || []).length > 0;
}

/** Each typed name once (blank lines out, spaces folded; the first spelling kept). */
function typed(list: string[] | null | undefined): string[] {
    const out: string[] = [];
    for (const raw of list || []) {
        const n = clean(raw);
        if (n && !out.some((x) => x === n || (wvPpFormKey(x) && wvPpFormKey(x) === wvPpFormKey(n)))) out.push(n);
    }
    return out;
}

/** The typed lines as the dev line read them (blank ones out), for the ranking before the move. */
function asTyped(list: string[] | null | undefined): string[] {
    return (list || []).filter((n) => typeof n === "string" && clean(n) !== "");
}

const seenHas = (seen: string[], n: string) => seen.some((x) => x === n || (wvPpFormKey(x) !== "" && wvPpFormKey(x) === wvPpFormKey(n)));

/** The typed names the move never reviewed (typed after it). */
export function wvFdUnreviewed(s: WvFdListsMv): { followed: string[]; myNames: string[] } {
    const seen = s.move ? s.move.seen : [];
    return { followed: typed(s.followed).filter((n) => !seenHas(seen, n)), myNames: typed(s.myNames).filter((n) => !seenHas(seen, n)) };
}

/** Switched over: the mark is there, or nothing was ever typed (then nothing to review --
 *  and names typed later make the move due again). */
export function wvFdMoved(s: WvFdListsMv): boolean {
    if (s.move) return true;
    return !typed(s.followed).length && !typed(s.myNames).length;
}

/** "Last, First" (a one-part name alone). */
export function wvFdRecName(r: { last: string; first: string }): string {
    const l = clean(r.last), f = clean(r.first);
    return l && f ? l + ", " + f : l || f;
}

/** How a typed name fits a record: its name, then its other forms (never a rejected one). */
function fit(r: WvFdFollowRec, name: string): "exact" | "initials" | null {
    const n = wvPpSplitName(name);
    let m = wvPpNameMatch(r.last, r.first, n.last, n.first);
    if (m === "exact") return m;
    for (const v of wvPpNameForms(r)) {
        const x = wvPpSplitName(v);
        const mv = wvPpNameMatch(x.last, x.first, n.last, n.first);
        if (mv === "exact") return mv;
        if (mv && !m) m = mv;
    }
    return m;
}

/** The follow list the ranking reads. Before the switch-over: the typed names, as before.
 *  After: the ★ records (name + forms), the "Which one?" names no ★ record matches yet,
 *  and the typed names the move never reviewed (as plain names, until reviewed). */
export function wvFdFollows(recs: WvFdFollowRec[], s: WvFdListsMv): WvFdFollow[] {
    // Before the switch-over the score must not move at all: every typed line, as the dev line
    // counted them (feeds.ts there: `s.followed.filter(...)`), never merged by name key -- "Smith,
    // John" and "John Smith" are two lines, 40 + 10 (review of c59cfad9, Minor 5).
    if (!wvFdMoved(s)) return asTyped(s.followed).map((name) => ({ id: null, name, forms: [] }));
    const stars = recs.filter((r) => r.followed === true);
    const out: WvFdFollow[] = stars.map((r) => ({ id: r.id, name: wvFdRecName(r), forms: wvPpNameForms(r) }));
    const push = (n: string) => {
        if (out.some((f) => f.id === null && wvPpFormKey(f.name) === wvPpFormKey(n))) return;
        out.push({ id: null, name: n, forms: [] });
    };
    // A "Which one?" name until one of its candidates is ★ (the rule, Q3 above): by an initials
    // fit too, so "Smith, J." and a ★ "Smith, John" never count twice.
    for (const n of s.move ? s.move.ask : []) if (!wvFdAskSettled(recs, n)) push(n);
    for (const n of wvFdUnreviewed(s).followed) if (!stars.some((r) => fit(r, n) === "exact")) push(n);
    return out;
}

/** The user's own names for Feeds. Before the switch-over: Your names, as typed. After:
 *  This Is Me's name and other forms; none without such a record (Q9). */
export function wvFdIdentity(recs: WvFdFollowRec[], s: WvFdListsMv): string[] {
    if (!wvFdMoved(s)) return asTyped(s.myNames);
    const me = recs.find((r) => r.self === true);
    const out = me ? [wvFdRecName(me), ...wvPpNameForms(me)] : [];
    // A Your name typed after the move (an import, a 1.3.x edit) counts as typed until the
    // Review takes it, as a followed name does (master's review 2026-12-16 03:03, point 1).
    for (const n of wvFdUnreviewed(s).myNames) if (!seenHas(out, n)) out.push(n);
    return out;
}

/** A follow's names, parsed once: a pass asks for them for every feed item (300 follows of 6 names took
 *  12.6 ms an item, over the pass's 8 ms slice; rev-feeds 10, 2026-12-23). The follows of a pass are made
 *  at its start and not changed after. */
const PARSED = new WeakMap<Pick<WvFdFollow, "name" | "forms">, WvFdName[]>();
function namesOf(f: Pick<WvFdFollow, "name" | "forms">): WvFdName[] {
    let ns = PARSED.get(f);
    if (!ns) PARSED.set(f, ns = [f.name, ...f.forms].map(wvFdNameParse).filter((n) => n) as WvFdName[]);
    return ns;
}

/** The follows among a feed item's authors, each by its own name, once. */
export function wvFdFollowedIn(follows: WvFdFollow[], authors: Array<WvFdName | null>): string[] {
    const out: string[] = [];
    for (const f of follows) {
        const names = namesOf(f);
        if (names.some((n) => authors.some((a) => wvFdNameMatches(n, a))) && !out.includes(f.name)) out.push(f.name);
    }
    return out;
}

/** The citation-alert persons (typed names, `citedPersons`) among a feed item's authors, for the
 *  ranking: who watches someone's citations finds them important (MJT 2026-12-19 22:10, "ca compte
 *  de partout"). One person counts once (counts140): an author a follow already counts is left out,
 *  and per author only the first name that is them -- two spellings of one person, or one name that
 *  fits two authors, give one entry. */
export function wvFdCitedIn(cited: string[], follows: Array<Pick<WvFdFollow, "name" | "forms">>, authors: Array<WvFdName | null>): string[] {
    const out: string[] = [];
    const cn: Array<{ c: string; n: WvFdName }> = [];
    for (const c of cited) { const n = wvFdNameParse(c); if (n) cn.push({ c, n }); }
    if (!cn.length) return out;
    const fol = follows.map(namesOf);
    for (const a of authors) {
        if (!a || fol.some((ns) => ns.some((n) => wvFdNameMatches(n, a)))) continue;
        const hit = cn.find((x) => wvFdNameMatches(x.n, a));
        if (hit && !out.includes(hit.c)) out.push(hit.c);
    }
    return out;
}

/** What the move would do (the Review). Every typed name is sorted, whether or not a mark
 *  exists: a name reviewed by an earlier move that was lost meets its record "already". */
export function wvFdMovePlan(recs: WvFdFollowRec[], s: WvFdListsMv): WvFdMovePlan {
    // With a mark kept, only what it never saw; without one, everything typed.
    const names = s.move ? wvFdUnreviewed(s) : { followed: typed(s.followed), myNames: typed(s.myNames) };
    const p: WvFdMovePlan = { follow: [], create: [], ask: [], already: [], joins: [], selfId: null, forms: [], noSelf: [], seen: [] };
    for (const name of names.followed) {
        p.seen.push(name);
        const exact = recs.filter((r) => fit(r, name) === "exact");
        const near = recs.filter((r) => fit(r, name) === "initials");
        if (exact.length === 1) {
            if (exact[0].followed) p.already.push({ name, id: exact[0].id });
            else p.follow.push({ name, id: exact[0].id });
        }
        else if (exact.length > 1 || near.length) {
            // Several records of the name, or only by initials: one of them ★ already is the
            // user's pick (the rule: any ★ candidate settles the name).
            const cands = exact.length ? exact : near;
            const st = cands.filter((r) => r.followed);
            if (st.length) p.already.push({ name, id: st[0].id });
            else p.ask.push({ name, ids: cands.map((r) => r.id) });
        }
        else p.create.push(name);
    }
    const typedAll = typed(s.followed);
    for (const r of recs) {
        if (r.followed && !typedAll.some((n) => fit(r, n) === "exact") && !p.already.some((x) => x.id === r.id)) p.joins.push(r.id);
    }
    const me = recs.find((r) => r.self === true) || null;
    p.selfId = me ? me.id : null;
    for (const n of names.myNames) {
        p.seen.push(n);
        if (!me) { p.noSelf.push(n); continue; }
        const k = wvPpFormKey(n);
        if (!k || k === wvPpFormKey(wvFdRecName(me))) continue;
        if (wvPpNameForms(me).some((v) => wvPpFormKey(v) === k)) continue;
        // A form the user rejected on the record is not offered back.
        if ((me.lines || []).some((l) => l.fact === WV_PP_NAME_FACT && l.status === "rejected" && wvPpFormKey(l.value) === k)) continue;
        if (!p.forms.some((v) => wvPpFormKey(v) === k)) p.forms.push(n);
    }
    return p;
}

/** The move applied to `recs` (changed in place; new records pushed): returns its mark.
 *  The caller saves people.json, then the mark (people first: a mark without its records
 *  would hide the Review). `at`: an ISO time, also the new records' created/modified, so
 *  Undo tells a record edited since from one left as made. With a mark already there (a
 *  second Review of names typed later), the result carries both moves' steps. */
export function wvFdMoveApply(recs: WvFdFollowRec[], p: WvFdMovePlan, at: string, mkId: () => string, prev?: WvFdMove | null): WvFdMove {
    const m: WvFdMove = prev
        ? { v: 1, at: prev.at, starred: prev.starred.slice(), created: prev.created.slice(), forms: prev.forms.slice(), ask: prev.ask.slice(), seen: prev.seen.slice(), checked: (prev.checked || []).slice() }
        : { v: 1, at, starred: [], created: [], forms: [], ask: [], seen: [], checked: [] };
    const checked = m.checked || (m.checked = []);
    for (const f of p.follow) {
        const r = recs.find((x) => x.id === f.id);
        if (!r || r.followed) continue;
        r.followed = true;
        if (!m.starred.includes(r.id)) m.starred.push(r.id);
    }
    for (const name of p.create) {
        // Never twice: a record made meanwhile (or by this loop) for the same name is taken.
        const have = recs.find((x) => fit(x, name) === "exact");
        if (have) {
            if (!have.followed) { have.followed = true; if (!m.starred.includes(have.id)) m.starred.push(have.id); }
            continue;
        }
        const n = wvPpSplitName(name);
        const r = wvPpNewRecord(mkId(), n.last, n.first, new Date(at)) as WvFdFollowRec;
        r.followed = true;
        r.check = true;
        recs.push(r);
        m.created.push(r.id);
    }
    for (const a of p.ask) {
        if (!m.ask.includes(a.name)) m.ask.push(a.name);
        // Its candidates To check, where it asks "Which one?"; only those that were not (Undo
        // takes off only what the move set).
        for (const id of a.ids) {
            const r = recs.find((x) => x.id === id);
            if (!r || r.check === true || checked.includes(id)) continue;
            r.check = true;
            checked.push(id);
        }
    }
    const me = p.selfId ? recs.find((x) => x.id === p.selfId) : null;
    if (me) {
        for (const v of p.forms) {
            const k = wvPpFormKey(v);
            if (wvPpNameForms(me).some((x) => wvPpFormKey(x) === k)) continue;
            if (!me.lines) me.lines = [];
            me.lines.push({ fact: WV_PP_NAME_FACT, value: v, source: "me", status: "chosen" });
            m.forms.push({ id: me.id, value: v });
        }
    }
    for (const n of p.seen) if (!seenHas(m.seen, n)) m.seen.push(n);
    if (!checked.length) delete m.checked;
    return m;
}

/** What Undo would do: un-star what the move starred (and a record it made that the user
 *  edited since), remove the records it made and left as made, take its form lines off.
 *  Only the move's own steps: never a ★ or a record it did not make. */
export function wvFdMoveUndoPlan(recs: WvFdFollowRec[], m: WvFdMove): { unstar: string[]; remove: string[]; forms: Array<{ id: string; value: string }>; uncheck: string[] } {
    const out = { unstar: [] as string[], remove: [] as string[], forms: [] as Array<{ id: string; value: string }>, uncheck: [] as string[] };
    const byId = (id: string) => recs.find((r) => r.id === id) || null;
    for (const id of m.starred) { const r = byId(id); if (r && r.followed) out.unstar.push(id); }
    for (const id of m.created) {
        const r = byId(id);
        if (!r) continue;
        if (r.modified === m.at || r.modified === r.created) out.remove.push(id);
        else if (r.followed) out.unstar.push(id);
    }
    for (const f of m.forms) {
        const r = byId(f.id);
        if (r && (r.lines || []).some((l) => l.fact === WV_PP_NAME_FACT && l.source === "me" && l.value === f.value)) out.forms.push(f);
    }
    // The To check marks it set on the "Which one?" candidates, still on (a record it removes
    // goes whole).
    for (const id of m.checked || []) {
        const r = byId(id);
        if (r && r.check === true && !out.remove.includes(id)) out.uncheck.push(id);
    }
    return out;
}

/** Undo applied to `recs` (in place). Returns the records changed and the ids removed. */
export function wvFdMoveUndo(recs: WvFdFollowRec[], m: WvFdMove): { changed: WvFdFollowRec[]; removed: string[] } {
    const u = wvFdMoveUndoPlan(recs, m);
    const changed: WvFdFollowRec[] = [];
    for (const id of u.unstar) { const r = recs.find((x) => x.id === id); if (r) { r.followed = false; if (!changed.includes(r)) changed.push(r); } }
    for (const f of u.forms) {
        const r = recs.find((x) => x.id === f.id);
        if (!r || !r.lines) continue;
        const i = r.lines.findIndex((l) => l.fact === WV_PP_NAME_FACT && l.source === "me" && l.value === f.value);
        if (i >= 0) { r.lines.splice(i, 1); if (!changed.includes(r)) changed.push(r); }
    }
    for (const id of u.uncheck) { const r = recs.find((x) => x.id === id); if (r) { r.check = false; if (!changed.includes(r)) changed.push(r); } }
    for (const id of u.remove) { const i = recs.findIndex((x) => x.id === id); if (i >= 0) recs.splice(i, 1); }
    return { changed: changed.filter((r) => !u.remove.includes(r.id)), removed: u.remove };
}

/** The records a "Which one?" name may be (the rule, Q3 at the top): those that fit it
 *  exactly, else those that fit it by initials. Computed from the name each time, so a record
 *  renamed, merged or removed since the move never breaks it. */
export function wvFdAskCands(recs: WvFdFollowRec[], name: string): WvFdFollowRec[] {
    const exact = recs.filter((r) => fit(r, name) === "exact");
    return exact.length ? exact : recs.filter((r) => fit(r, name) === "initials");
}

/** A "Which one?" name is settled once any of its candidates is ★. */
export function wvFdAskSettled(recs: WvFdFollowRec[], name: string): boolean {
    return wvFdAskCands(recs, name).some((r) => r.followed === true);
}

/** The "Which one?" names still to answer, each with its candidates now (none = no record of
 *  that name left: Settings lists it, nobody's card asks). */
export function wvFdAskOpen(recs: WvFdFollowRec[], m: WvFdMove | null | undefined): Array<{ name: string; ids: string[] }> {
    const out: Array<{ name: string; ids: string[] }> = [];
    for (const name of m ? m.ask : []) {
        const c = wvFdAskCands(recs, name);
        if (!c.some((r) => r.followed === true)) out.push({ name, ids: c.map((r) => r.id) });
    }
    return out;
}

/** The mark with every settled name out of `ask`, and the records whose To check mark the move
 *  set and no unanswered name needs any more (`uncheck`: taken out of `checked`, their mark to
 *  take off). `drop`: a name answered None of Them. Records and mark unchanged when nothing
 *  settles (`changed` false). Pure: the caller changes the records. */
export function wvFdAskSettle(recs: WvFdFollowRec[], m: WvFdMove, drop?: string | null): { move: WvFdMove; uncheck: string[]; changed: boolean } {
    const open = wvFdAskOpen(recs, m).filter((a) => a.name !== drop);
    const need = new Set<string>();
    for (const a of open) for (const id of a.ids) need.add(id);
    const had = m.checked || [];
    const keep = had.filter((id) => need.has(id));
    const uncheck = had.filter((id) => !need.has(id) && recs.some((r) => r.id === id && r.check === true));
    const ask = open.map((a) => a.name);
    const changed = ask.length !== m.ask.length || keep.length !== had.length;
    const move: WvFdMove = Object.assign({}, m, { ask, checked: keep });
    if (!keep.length) delete move.checked;
    return { move, uncheck, changed };
}

/** What the ranking reads of the records, as one string: the ★ records' names and forms,
 *  and This Is Me's -- a change of anything else (a note, a tag) rescores nothing. */
export function wvFdFollowSig(recs: WvFdFollowRec[]): string {
    const parts: string[] = [];
    for (const r of recs) {
        if (!r.followed && r.self !== true) continue;
        parts.push((r.followed ? "F" : "-") + (r.self === true ? "S" : "-") + r.id + ":" + wvFdRecName(r) + "|" + wvPpNameForms(r).join("|"));
    }
    return parts.sort().join("\n");
}

/** The Review as one string: what the move would do, record by record. Settings keeps the one
 *  it showed and the move refuses to run on another (a record ★ or made in Researchers while
 *  Settings was open): the plan applied is the plan shown (master's review of 3b, point 4). */
export function wvFdMovePlanSig(p: WvFdMovePlan): string {
    return JSON.stringify([p.follow, p.create, p.ask, p.already, p.joins, p.selfId, p.forms, p.noSelf]);
}

/** Who "you" are for Feeds now, as Settings says it -- what wvFdIdentity counts, never more
 *  (master's review of 3b, point 2). `self`: This Is Me counts. `self-later`: a record is
 *  marked This Is Me but the typed names are not moved yet, and no Your name was typed: no
 *  own paper counts until the move. `typed`: the Your names typed in an earlier version
 *  count (before the move, or typed after it with no This Is Me). `none`: nothing counts. */
export type WvFdYou = { kind: "self"; name: string } | { kind: "self-later"; name: string } | { kind: "typed"; names: string[] } | { kind: "none" };
export function wvFdYou(recs: WvFdFollowRec[], s: WvFdListsMv): WvFdYou {
    const me = recs.find((r) => r.self === true) || null;
    const mine = wvFdIdentity(recs, s);
    if (!wvFdMoved(s)) {
        if (mine.length) return { kind: "typed", names: mine };
        return me ? { kind: "self-later", name: wvFdRecName(me) } : { kind: "none" };
    }
    if (me) return { kind: "self", name: wvFdRecName(me) };
    return mine.length ? { kind: "typed", names: mine } : { kind: "none" };
}

/** With Researchers switched off, how many ★ records still count in the ranking (DEC-48 Q4,
 *  and its refinement of 2026-12-11 15:26: nobody followed = nothing to say, 0). Before the
 *  switch-over no record counts, so 0 too. */
export function wvFdOffFollowed(recs: WvFdFollowRec[], s: WvFdListsMv, peopleOn: boolean): number {
    if (peopleOn || !wvFdMoved(s)) return 0;
    return recs.filter((r) => r.followed === true).length;
}

/** The Relevance Features switches of the Feeds right-click (DEC-48 Q5 "S-E", page state SE1):
 *  Followed Researchers, Your Papers, Keyword Alerts. */
export interface WvFdRankOn { followed: boolean; mine: boolean; alerts: boolean }

/** What the ranking reads with the switches applied: a switch off takes its signal out --
 *  nobody followed (typed or ★), no own-paper names, no alert. The lists themselves are never
 *  changed (the alerts file still names them). Every switch on: the same objects, so the
 *  scores' signature is the one it was before the switches existed. */
export function wvFdRankView<S extends { myNames: string[]; followed: string[]; alerts: string[] }>(s: S, follows: WvFdFollow[], mine: string[], on: WvFdRankOn): { s: S; follows: WvFdFollow[]; mine: string[] } {
    if (on.followed && on.mine && on.alerts) return { s, follows, mine };
    const v: S = Object.assign({}, s);
    if (!on.followed) v.followed = [];
    if (!on.mine) v.myNames = [];
    if (!on.alerts) v.alerts = [];
    return { s: v, follows: on.followed ? follows : [], mine: on.mine ? mine : [] };
}

/** A record an author's name matches (people.ts _wvPeopleFindByName). */
export interface WvFdNameHit { rec: { id: string; followed?: boolean }; match: "exact" | "initials" }

/** What an author's right-click offers (DEC-48 Q7, page FA1 / FA2): one exact match -> Follow
 *  or Unfollow on it (initials-only namesakes aside); no record at all -> Follow makes one (To
 *  check) and follows it; several exact matches, or only initials-matching ones -> Follow ▸,
 *  one entry per match -- never a ★ on a guess (Q3). */
export type WvFdAuthorFollow = { kind: "toggle"; id: string; followed: boolean } | { kind: "new" } | { kind: "pick"; ids: string[] };

export function wvFdAuthorFollow(hits: WvFdNameHit[]): WvFdAuthorFollow {
    const exact = hits.filter((h) => h.match === "exact");
    if (exact.length === 1) return { kind: "toggle", id: exact[0].rec.id, followed: exact[0].rec.followed === true };
    if (!hits.length) return { kind: "new" };
    const ids: string[] = [];
    for (const h of exact.length ? exact : hits) if (!ids.includes(h.rec.id)) ids.push(h.rec.id);
    return { kind: "pick", ids };
}

/** What a refused move, Undo or answer carries (modules/feeds.ts): the reason, in words the log keeps in English. */
export interface WvFdRefused { wvFdPeopleReadOnly?: string; wvFdWriteFailed?: string; wvFdNotCand?: boolean }

/** The refusal `e` as weavero-pref-feeds-refused's arguments; null for any other failure. */
export function wvFdRefusalOf(e: unknown): { why: "newer" | "unreadable" | "write" | "gone"; file: string } | null {
    const x = (e && typeof e === "object" ? e : {}) as WvFdRefused;
    if (x.wvFdPeopleReadOnly) return { why: x.wvFdPeopleReadOnly === "newer" ? "newer" : "unreadable", file: "" };
    if (x.wvFdWriteFailed) return { why: "write", file: x.wvFdWriteFailed };
    return x.wvFdNotCand ? { why: "gone", file: "" } : null;
}
