// The "Why relevant" section's reasons as rows to be read at a glance (whyrel140, MJT 2026-12-22
// 15:49: "This should be better structured so that it can be read faster and find the useful
// information at a glance"): what is drawn of each reason of lib/feed-score.ts wvFdScore -- how much
// it counts, whether it stands out, how a list of names is shortened. Pure; modules/feeds.ts draws.

import { WV_FD_WEIGHTS, WvFdReason, wvFdNameMatches, wvFdNameParse, wvFdNearLevel } from "./feed-score";
import { wvHanName, wvHanShown, wvHanTurned } from "./people-han";

/** How much a reason counts, in words (the bar's tooltip): it counts most, a lot, a little. */
export type WvFdWhyWeight = "most" | "much" | "little";

export interface WvFdWhyRow {
    r: WvFdReason;
    /** Its part of the weight of all the reasons shown, 0..1 (the bar). */
    share: number;
    weight: WvFdWhyWeight;
    /** Written stronger: the first one, and a second that counts at least half as much. */
    strong: boolean;
}

export interface WvFdWhy {
    /** A scored feed's own reasons, in its words. */
    own: string[];
    rows: WvFdWhyRow[];
    /** Whether the rows make the score. A scored feed's item keeps the feed's score: Weavero's
     *  weights are no part of it, so no bar says they are. */
    weighed: boolean;
}

/** From this part of the weight a reason counts "a lot". */
const MUCH = 0.2;

export function wvFdWhy(reasons: WvFdReason[]): WvFdWhy {
    const own = reasons.filter((r) => r.k === "radar").map((r) => String(r.t || "")).filter((t) => t);
    const weighed = !reasons.some((r) => r.k === "radar");
    const loc = reasons.filter((r) => r.k !== "radar").slice().sort((a, b) => b.w - a.w);
    const sum = loc.reduce((a, r) => a + Math.max(0, r.w), 0);
    const rows = loc.map((r, i) => {
        const share = sum > 0 ? Math.max(0, r.w) / sum : 0;
        return {
            r, share,
            weight: (i === 0 ? "most" : share >= MUCH ? "much" : "little") as WvFdWhyWeight,
            strong: i === 0 || (i === 1 && r.w >= loc[0].w / 2),
        };
    });
    return { own, rows, weighed };
}

/** How close the paper a reason points at is. The user's own paper's closeness is not kept in the
 *  reason, only its weight: the weight is textOwn times it. A "lib" reason with no paper: "Close". */
export function wvFdWhyLevel(r: WvFdReason): "strong" | "moderate" | "weak" {
    if (r.k === "own") return wvFdNearLevel(r.s != null ? r.s : r.w / WV_FD_WEIGHTS.textOwn);
    if (r.k === "lib" && !r.id) return "moderate";
    return wvFdNearLevel(r.s || 0);
}

export interface WvFdWhyCreator { lastName: string; firstName: string }

/** A creator's name in Chinese characters, whole ("奎艾达"); "" for any other. */
const hanWhole = (c: WvFdWhyCreator): string => {
    const l = wvHanName(c.lastName), f = wvHanName(c.firstName);
    return l && (f || !c.firstName) ? l + f : "";
};

/** An author's name as a reason keeps and shows it: "Bo Qiang Li"; in Chinese characters whole, the
 *  family name first ("奎艾达"; until 1.4.0 "艾达 奎", hanrev141b). */
export function wvFdWhyPerson(last: string, first: string): string {
    return hanWhole({ lastName: last, firstName: first }) || (first ? first + " " + last : last);
}

/** The creator of the feed item a reason's name stands for: written the same, else the first one
 *  the name fits (a followed name is written as the user typed it). A score kept from before 1.4.0
 *  has a name in Chinese characters turned round ("艾达 奎"): `full` finds it. */
export function wvFdWhyCreator(name: string, creators: WvFdWhyCreator[]): WvFdWhyCreator | null {
    const full = (c: WvFdWhyCreator) => (c.firstName ? c.firstName + " " + c.lastName : c.lastName);
    const whole = wvHanName(name);
    const same = creators.find((c) => full(c) === name) || (whole ? creators.find((c) => hanWhole(c) === whole) || creators.find((c) => wvHanTurned(name, hanWhole(c))) : undefined);
    if (same) return same;
    const n = wvFdNameParse(name);
    return creators.find((c) => wvFdNameMatches(n, wvFdNameParse(c.firstName ? c.lastName + ", " + c.firstName : c.lastName))) || null;
}

/** A reason's name as it is read: one in Chinese characters whole, the family name first, however
 *  the reason keeps it ("奎, 艾达", a followed researcher; "艾达 奎", before 1.4.0). */
export function wvFdWhyShown(name: string, creators: WvFdWhyCreator[]): string {
    if (!wvHanName(name)) return name;
    const c = wvFdWhyCreator(name, creators);
    return (c && hanWhole(c)) || wvHanShown(name);
}

/** The names of a reason, short: one name whole; several, the surnames -- except two people of one
 *  surname, a name no creator of the item answers to, and a name in Chinese characters (three
 *  characters, and a family name many share), which stay whole. */
export function wvFdWhyNames(names: string[], creators: WvFdWhyCreator[]): string[] {
    const shown = names.map((n) => wvFdWhyShown(n, creators));
    if (names.length < 2) return shown;
    const last = names.map((n) => { const c = wvHanName(n) ? null : wvFdWhyCreator(n, creators); return c ? c.lastName : ""; });
    return shown.map((n, i) => (last[i] && last.filter((l) => l === last[i]).length === 1 ? last[i] : n));
}

/** The shorter ways to write a name shown whole, longest first, for a pane too narrow for it:
 *  "Sandvik, Ingrid T.", "Sandvik, I. T.", "Sandvik" (the master, 2026-12-22 16:51). The name alone
 *  when no creator of the item answers to it, or in Chinese characters; no initials of a first name
 *  in another script. */
export function wvFdWhyForms(name: string, creators: WvFdWhyCreator[]): string[] {
    if (wvHanName(name)) return [wvFdWhyShown(name, creators)];
    const c = wvFdWhyCreator(name, creators);
    if (!c || !c.lastName) return [name];
    const out = [name];
    const parts = c.firstName.split(/[\s.]+/).filter((x) => x);
    if (parts.length && parts.every((x) => /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}]/u.test(x))) {
        const ini = parts.map((x) => x.split("-").filter((y) => y).map((y) => y[0].toUpperCase() + ".").join("-")).join(" ");
        out.push(name.includes(",") ? c.lastName + ", " + ini : ini + " " + c.lastName);
    }
    out.push(c.lastName);
    return out.filter((x, i) => out.slice(0, i).every((y) => x.length < y.length));
}

/** How many of the items `widths` fit on one line of `avail` px, `gap` between them, with room
 *  for the "+N" (`more` px) when some do not. At least one: the first is then cut by an ellipsis. */
export function wvFdWhyFit(widths: number[], avail: number, more: number, gap: number): number {
    const all = widths.reduce((a, w) => a + w, 0) + gap * Math.max(0, widths.length - 1);
    if (all <= avail) return widths.length;
    let used = 0, n = 0;
    for (const w of widths) {
        const next = used + (n ? gap : 0) + w;
        if (next + gap + more > avail) break;
        used = next;
        n++;
    }
    return Math.max(1, n);
}
