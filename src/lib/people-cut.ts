// A name written in one string, cut into its last and first names (out of people-record.ts, peoplefix357). Pure: no Zotero.

import { wvHanSplits } from "./people-han";

/** A name as a source wrote it, without the comma it left at an end ("S Thorvelsen ," with no first name after it;
 *  rowalign140, the master 2026-12-22 15:20); its spaces single. The value kept is the source's. */
export function wvPpNameTidy(name: string): string {
    return String(name || "").replace(/\s+/g, " ").replace(/^[\s,;]+|[\s,;]+$/g, "");
}

/** "Jr.", "Sr", "III": which of the name, no name itself. "JR" without a dot is two initials ("Farrow JR"), but in a name in capitals. */
const isSuffix = (w: string, before = ""): boolean => /^(?:[JS]r\.?|[js]r\.?|[JS]R\.|[JS]nr\.?|I{2,3}\.?|IV\.?)$/.test(w) || (/^[JS]R$/.test(w) && /\p{Lu}{3}/u.test(before) && !/\p{Ll}/u.test(before));
/** The suffix goes after the given name, as reference lists and Zotero write it ("Farrow, Orvin Jr."), and last when the given name
 *  goes first. */
export const wvPpGivenFirst = (last: string, first: string): string => {
    const ws = first.split(" "), x = ws.length > 1 && last && isSuffix(ws[ws.length - 1], last) ? ws.pop() : "";
    return [ws.join(" "), last, x].filter(Boolean).join(" ");
};

/** What belongs to the last name before it. The first ones in any case; the others in small letters only, as "Do", "Las", "Am" or
 *  "Ben" are given names too; in Arabic letters "son of", "daughter of", "father of", "servant of", "house of". */
const ANY = /^(?:le|la|de|du|des|van|von|der|den|da|di|del|della|dos|ten|ter|al|el|bin|ibn|st\.?)$/i;
const SMALL = /^(?:do|das|los|las|zu|zum|zur|vom|am|im|af|av|dei|degli|dello|delle|dalla|dal|dall|lo|li|op|te|het|(?:van)?['\u2019]t|ben|bint|abu|abou|abd|ould|ait|bar|und|\u0444\u043e\u043d|\u0432\u0430\u043d|\u0434\u0435|\u0628\u0646|\u0627\u0628\u0646|\u0628\u0646\u062a|[\u0623\u0627]\u0628\u0648|[\u0623\u0627]\u0628\u064a|\u0639\u0628\u062f|\u0622\u0644)$/;
const isParticle = (w: string): boolean => ANY.test(w) || SMALL.test(w);
/** Between the two halves of one last name: "Silva e Costa", "Ortega y Gasset". */
const isAnd = (w: string): boolean => /^[eyi]$/.test(w);
/** A word that can be the first of them: an initial ("Ana L. e Quenoe") is none, nor is a word in small letters, whose "e" is one too. */
const isHalf = (w: string): boolean => !w.endsWith(".") && /\p{Lu}[\p{L}\p{M}'\u2019]*\p{Ll}|\p{Lu}{4}/u.test(w.normalize("NFC"));

/** Van, Le, Di: given names too, before these family names ("Hung Van Nguyen"). A short list: a name cut the other way is compared as the same (wvPpNameWhole). */
const GIVEN = /^(?:V[aA]n|VAN|L[eE]|D[iI])$/;
const AFTER_GIVEN = new Set(("nguyen tran le pham hoang huynh phan vu vo dang bui do ho ngo duong ly dinh trinh truong doan dao luong mai lam "
    + "wang li zhang liu chen yang huang zhao wu zhou xu sun zhu hu guo he lin gao luo zheng liang xie tang deng feng cao peng zeng xiao tian pan yuan cai jiang ye cheng wei lu ding shen yao").split(" "));
const bare = (w: string): string => w.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\u0111/g, "d");
const isVanLeDi = (w: string): boolean => GIVEN.test(w.normalize("NFD").replace(/\p{M}/gu, ""));
const isGiven = (w: string, next: string): boolean => isVanLeDi(w) && AFTER_GIVEN.has(bare(next));
/** What a name may have been cut before, one way or the other: a particle, in capitals too ("Do", "Ben"), or without its accent ("V\u0103n"). */
const isMoved = (w: string): boolean => isParticle(w) || SMALL.test(w.toLowerCase()) || isVanLeDi(w);

/** A group that signs: its name is one, never cut ("ATLAS Collaboration"). */
const isGroup = (s: string): boolean => /\s(?:Collaborations?|Consortium|Group|Team|Network|Society)$/i.test(s);

/** "First Last" (one string, as OpenAlex and theses.fr write names) split
 *  into last and first names: the last word is the last name, unless a
 *  particle stands before it ("Le Dizèrn", "van der Waals", "de Gessard", not "Hung Van Nguyen"); in
 *  Chinese characters the last name comes first (lib/people-han.ts). "Jr."
 *  and the like stand after the first name (wvPpGivenFirst). A group's
 *  name is a last name whole. */
export function wvPpSplitName(name: string): { last: string; first: string } {
    const s = wvPpNameTidy(name);
    // The suffix, between commas or as the last word of what stands before the first one.
    const by = s.split(/\s*,\s*/), at = by.findIndex((x, i) => i > 0 && isSuffix(x, by[0])), w0 = by[0].split(" ");
    const suf = isGroup(s) ? "" : at > 0 ? by.splice(at, 1)[0] : w0.length > (by.length > 1 ? 1 : 2) && isSuffix(w0[w0.length - 1], w0[0]) ? w0.pop()! : "";
    if (suf) { by[0] = w0.join(" "); const n = wvPpSplitName(by.join(", ")); return { last: n.last, first: (n.first + " " + suf).trim() }; }
    if (isGroup(s)) return { last: s, first: "" };
    const c = s.indexOf(",");
    if (c > 0) return { last: s.slice(0, c).trim(), first: s.slice(c + 1).trim() };
    const han = wvHanSplits(s)[0];
    if (han) return han;
    const parts = s.split(" ");
    if (parts.length < 2) return { last: s, first: "" };
    let k = parts.length - 1;
    if (!isGiven(parts[k - 1], parts[k])) for (;;) {
        if (k > 1 && isParticle(parts[k - 1])) k--;
        else if (k > 2 && isAnd(parts[k - 1]) && isHalf(parts[k - 2])) k -= 2;
        else break;
    }
    return { last: parts.slice(k).join(" "), first: parts.slice(0, k).join(" ") };
}

/** The two parts of a record's name, cut again when its last name is only "Jr." or the like, or "Collaboration", or when its first name ends in "do",
 *  "de los", as they were cut until 1.4.0 (peoplefix357): the record is found by its name again. A name the user
 *  typed is never cut again (wvPpNormalizeRecord). */
export function wvPpNameAgain(last: string, first: string): { last: string; first: string } {
    return (first.includes(" ") && isSuffix(last, first)) || (first && isGroup(" " + last)) || (first.includes(" ") && !last.includes(" ") && SMALL.test(first.slice(first.lastIndexOf(" ") + 1))) ? wvPpSplitName(first + " " + last) : { last, first };
}

/** The two parts as two names are compared, whichever way each was cut: what belongs to the last name and stands at the end of the first
 *  name goes to the last name. Zotero's cleanAuthor takes the last word alone ("Nguyen" | "Hung Van"), a source or an older record more
 *  ("Van Nguyen" | "Hung"); so does the first half of a last name ("Ana Lostrel e" | "Quenoe"). To compare only: the record keeps its name as it was saved. */
export function wvPpNameWhole(last: string, first: string): { last: string; first: string } {
    // Most names: the first name ends in an initial or in a word longer than any particle, nothing to cut again (once per creator in the big loops).
    const w = first.slice(first.lastIndexOf(" ") + 1);
    if (last.length > 4 && w && (w === first || w.length > 5 || (w.length === 2 && w[1] === ".")) && !isGroup(" " + last)) return { last, first };
    const n = wvPpNameAgain(last.trim(), first.trim());
    if (!n.last || !n.first.includes(" ") || n.first.includes(",")) return n;
    const f = n.first.trim().split(/\s+/), suf = f.length > 1 && isSuffix(f[f.length - 1], n.last) ? f.pop()! : "", and = n.last.split(" ").slice(0, -1).every(isMoved);
    let k = f.length;
    for (;;) {
        if (k > 1 && isMoved(f[k - 1])) k--;
        else if (k > 2 && and && isAnd(f[k - 1]) && isHalf(f[k - 2])) k -= 2;
        else break;
    }
    return k === f.length ? n : { last: [...f.slice(k), n.last].join(" "), first: [...f.slice(0, k), suf].filter(Boolean).join(" ") };
}

/** The cuts of a name there are, its own first: with the particles before the last name (wvPpNameWhole), and with the last word alone. */
export function wvPpNameCuts(last: string, first: string): Array<{ last: string; first: string }> {
    const w = wvPpNameWhole(last, first), ws = w.last.split(" "), k = ws.length - 1, bareLast = w.first && k > 0 && ws.slice(0, k).every(isMoved) ? { last: ws[k], first: w.first + " " + ws.slice(0, k).join(" ") } : w;
    return [{ last, first }, w, bareLast].filter((n, i, all) => all.findIndex((m) => m.last === n.last && m.first === n.first) === i);
}

/** The first names of one last name, both folded: the same, or of initials that agree as far as the shorter goes. */
export function wvPpFirstFit(fa: string, fb: string): "exact" | "initials" | null {
    if (fa === fb) return "exact";
    if (!fa || !fb) return null;
    // Initials agree; a full first name on both sides must agree too ("Aldwin" is not "Albert"), as far as the shorter written word goes.
    const wa = fa.split(" ").filter(Boolean), wb = fb.split(" ").filter(Boolean), n = Math.min(wa.length, wb.length);
    for (let i = 0; i < n; i++) if (wa[i].length > 1 && wb[i].length > 1 ? wa[i] !== wb[i] : wa[i][0] !== wb[i][0]) return null;
    return n ? "initials" : null;
}
