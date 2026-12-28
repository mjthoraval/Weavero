// The words of a paper in a list, the same in every list (refline148; MJT 2026-12-26 12:47, "Decide a better way to
// display references, in a more uniform way across the plugin depending on the space available. Start from what is done
// in the 4 sections format, adding the issue and page numbers"). Two parts: who and what, "Moreau et al. 2026" then the
// title; and where, "J. Invented Flows 12 (3), 45–67". Pure; drawn by modules/ref-line.ts wvRefDraw.

import type { WvCoWhere } from "./cited-online";
import { wvRefIssue } from "./ref-issue";

/** `cite`: who and when. `title`: with its markup. `pub`: the journal, book, publisher or repository, the one part that is
 *  shortened when the line is too long; `journal`: it is a journal, in italics. `nums`: what follows `pub`, with the sign
 *  between the two. "" for what is not known. */
export interface WvRefWords { cite: string; title: string; pub: string; journal: boolean; nums: string }
export type WvRefWhere = Pick<WvRefWords, "pub" | "journal" | "nums">;

/** What is known of where a paper was published. `container`: what it is in when that is no journal (a book, a website).
 *  `number`: a preprint's or a report's. `year`: the paper's, which an issue may repeat. */
export interface WvRefFields { journal?: string; container?: string; publisher?: string; volume?: string; issue?: string; pages?: string; number?: string; year?: string }

const tidy = (s: string | undefined): string => String(s || "").replace(/\s+/g, " ").trim();

/** Pages, a dash between the first and the last: "45-67" is "45–67", "5-5" is "5"; a form that is no range, as written. */
export function wvRefPages(s: string | undefined): string {
    return tidy(s).split(/\s*,\s*/).filter((p) => !!p).map((p) => {
        const m = /^([\p{L}]{0,3}\d+[a-z]?)\s*(?:--|[-\u2010-\u2014])\s*([\p{L}]{0,3}\d+[a-z]?)$/u.exec(p);
        return m ? (m[1] === m[2] ? m[1] : m[1] + "–" + m[2]) : p;
    }).join(", ");
}

export function wvRefWhere(f: WvRefFields): WvRefWhere {
    const journal = tidy(f.journal), pub = journal || tidy(f.container), house = tidy(f.publisher);
    if (!pub && house) {
        // "arXiv:2601.01234 [physics.flu-dyn]", which names its repository.
        const no = tidy(f.number).replace(/\s*\[[^\]]*\]$/, "");
        if (no.toLowerCase().startsWith(house.toLowerCase())) return { pub: "", journal: false, nums: no };
        return { pub: house, journal: false, nums: no ? " " + no : "" };
    }
    const volume = tidy(f.volume), issue = wvRefIssue(tidy(f.issue), f.year), pages = wvRefPages(f.pages);
    const at = [volume, issue ? "(" + issue + ")" : ""].filter((s) => !!s).join(" ");
    const nums = (pub && at ? " " : "") + at + (pages ? (pub || at ? ", " : "") + pages : "");
    return { pub, journal: !!journal, nums };
}

/** Where a work OpenAlex lists is. An arXiv preprint by its number, which its DOI holds. */
export function wvRefWorkWhere(w: { doi: string; pub: string; year?: string } & WvCoWhere): WvRefWhere {
    const arxiv = /^10\.48550\/arxiv\.(.+)$/i.exec(w.doi);
    if (arxiv && (w.place === "repository" || !w.pub)) return wvRefWhere({ publisher: "arXiv", number: "arXiv:" + arxiv[1] });
    return wvRefWhere({ [w.place ? "container" : "journal"]: w.pub, volume: w.volume, issue: w.issue, pages: w.pages, year: w.year });
}

/** The second part as one string. */
export const wvRefWhereText = (w: WvRefWhere): string => w.pub + w.nums;

/** "Moreau et al. 2026", without the marks Zotero puts around the names of its Creator column. */
export const wvRefCite = (who: string, year: string): string => [tidy(who.replace(/[\u2066-\u2069]/g, "")), year].filter((s) => !!s).join(" ");

/** The year of a date as Zotero keeps it ("2026-03-00 March 2026"); "" for none ("0000-00-00 in press"). */
export function wvRefYear(date: string): string {
    const m = /(?<!\d)\d{4}(?!\d)/.exec(date);
    return m && m[0] !== "0000" ? m[0] : "";
}
