// A researcher's note, kept in their record (people.json; MJT 2026-12-22 13:17, "B for now: I am afraid that the data
// could be broken outside of the Weavero interface"), written in Zotero's note editor (modules/people-notes.ts).
//
//   - `notes` stays what it has always been, the note's WORDS: the search, "With notes", the line under a found name and
//     every older Weavero read it.
//   - `notesHtml` is the same note as Zotero's editor keeps it, formatted. It counts only while its words are `notes`
//     (wvPpNoteValid): an older Weavero that rewrites the words, or drops the field it does not know, has the last word,
//     and the format of the file stays the same.
//
// Pure: no Zotero, no DOM. The HTML here is never drawn by Weavero: Zotero's editor reads it through its own schema.

/** What a record holds of a note. */
export interface WvPpNoteOf { notes: string; notesHtml?: string }

const TOKEN = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+|</g;
/** The elements that are a line of their own even when empty; those that only break the line. */
const LINES = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "pre"]);
const BREAKS = new Set(["li", "ul", "ol", "blockquote", "div", "table", "thead", "tbody", "tr", "td", "th", "hr"]);
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " " };

function decode(s: string): string {
    return s.replace(/&(?:#(\d+)|#[xX]([\da-fA-F]+)|([a-zA-Z]+));/g, (all, dec, hex, name) => {
        if (name) return NAMED[name] || all;
        const n = dec ? parseInt(dec, 10) : parseInt(hex, 16);
        return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
    });
}

/** The words of the note `html`, one line per paragraph, heading or list entry; no tag, no attribute. */
export function wvPpNoteWords(html: string): string {
    const lines: string[] = [];
    let cur = "", pre = 0;
    const flush = (always: boolean) => { if (always || cur.trim()) lines.push(cur); cur = ""; };
    TOKEN.lastIndex = 0;
    for (const m of String(html || "").matchAll(TOKEN)) {
        const tag = m[2] ? m[2].toLowerCase() : "";
        if (!tag) {
            if (m[0].startsWith("<!--")) continue;
            const text = pre ? m[0] : m[0].replace(/[ \t\r\n]+/g, " ");
            cur += decode(cur || pre ? text : text.replace(/^ /, ""));
            continue;
        }
        if (tag === "br") { flush(true); continue; }
        if (LINES.has(tag)) {
            flush(!!m[1]);
            if (tag === "pre") pre = m[1] ? 0 : 1;
        }
        else if (BREAKS.has(tag)) flush(false);
    }
    flush(false);
    return lines.join("\n").replace(/ /g, " ").replace(/[ \t]+$/gm, "").replace(/\n+$/, "");
}

/** Plain text as Zotero's editor takes it: a paragraph per line, nothing in it read as a tag, spaces kept. */
export function wvPpNoteHtml(text: string): string {
    return String(text || "").replace(/\r\n?/g, "\n").split("\n").map((l) => "<p>"
        + l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\t/g, "    ")
            .replace(/ {2,}/g, (s) => "&nbsp;".repeat(s.length - 1) + " ").replace(/^ /, "&nbsp;").replace(/ $/, "&nbsp;")
        + "</p>").join("\n");
}

const BOX = /^\s*<div\b([^>]*\bdata-schema-version="(\d+)"[^>]*)>([\s\S]*)<\/div>\s*$/;

/** What is inside the container Zotero's editor puts around a note (its schema version, its cited items' data). */
export function wvPpNoteBody(html: string): string {
    const m = BOX.exec(String(html || ""));
    return m ? m[3] : String(html || "");
}

/** Whether there is anything in the note: a word, or a table or a rule without one. */
export function wvPpNoteHas(html: string): boolean {
    return !!wvPpNoteWords(html).trim() || /<(?:table|hr)\b/i.test(html);
}

/** The formatted note of `r` when it still is the note: its words are the record's. Without pictures, as Weavero
 *  writes it (modules/people-notes.ts): one in the file came from elsewhere. */
export function wvPpNoteValid(r: { notes?: unknown; notesHtml?: unknown }): string {
    const html = typeof r.notesHtml === "string" ? r.notesHtml : "";
    if (!html || wvPpNoteWords(html) !== (typeof r.notes === "string" ? r.notes : "")) return "";
    const out = html.replace(/<(?:img|image)\b[^>]*(?:>|$)/gi, "");
    // One written inside another tag's name leaves a new one behind: then the plain words.
    return /<(?:img|image)\b/i.test(out) ? "" : out;
}

/** `r`'s note as Zotero's editor is given it: the formatted one, or its plain words. "" for none. */
export function wvPpNoteFor(r: WvPpNoteOf): string {
    return wvPpNoteValid(r) || (r.notes ? wvPpNoteHtml(r.notes) : "");
}

/** The note written: `html` from Zotero's editor. An empty one leaves no trace. */
export function wvPpNoteSetHtml(r: WvPpNoteOf, html: string): void {
    r.notes = wvPpNoteWords(html);
    if (wvPpNoteHas(html)) r.notesHtml = html;
    else { r.notes = ""; delete r.notesHtml; }
}

/** The note written as plain words (the side pane's field). */
export function wvPpNoteSetText(r: WvPpNoteOf, text: string): void {
    r.notes = text;
    delete r.notesHtml;
}

/** Whether the note has anything plain words cannot hold: bold, a heading, a list, a link, a citation, a colour... */
export function wvPpNoteFormatted(r: WvPpNoteOf): boolean {
    return !!r.notesHtml && /<(?!\/?(?:p|br)\b)[a-z]|<p\s+[^>\s]/i.test(wvPpNoteBody(r.notesHtml));
}

/** The cited items' data of a note's container. */
function cited(attrs: string): Array<{ uris?: unknown }> {
    const m = /\bdata-citation-items="([^"]*)"/.exec(attrs);
    try { const l: unknown = m ? JSON.parse(decodeURIComponent(m[1])) : []; return Array.isArray(l) ? l as Array<{ uris?: unknown }> : []; } catch (e) { return []; }
}

/** Two researchers made one: `drop`'s note after `keep`'s, an empty line between. */
export function wvPpNoteJoin(keep: WvPpNoteOf, drop: WvPpNoteOf): void {
    const has = (r: WvPpNoteOf) => !!r.notesHtml || !!(r.notes && r.notes.trim());
    if (!has(drop)) return;
    if (!has(keep)) { keep.notes = drop.notes; if (drop.notesHtml) keep.notesHtml = drop.notesHtml; else delete keep.notesHtml; return; }
    if (!keep.notesHtml && !drop.notesHtml) { keep.notes = keep.notes + "\n\n" + drop.notes; return; }
    const a = BOX.exec(wvPpNoteFor(keep)), b = BOX.exec(wvPpNoteFor(drop));
    const items = a ? cited(a[1]) : [];
    for (const c of b ? cited(b[1]) : []) if (!items.some((x) => JSON.stringify(x.uris) === JSON.stringify(c.uris))) items.push(c);
    const v = Math.max(a ? Number(a[2]) : 0, b ? Number(b[2]) : 0);
    const body = wvPpNoteBody(wvPpNoteFor(keep)) + "\n<p></p>\n" + wvPpNoteBody(wvPpNoteFor(drop));
    wvPpNoteSetHtml(keep, "<div" + (items.length ? " data-citation-items=\"" + encodeURIComponent(JSON.stringify(items)) + "\"" : "") + " data-schema-version=\"" + v + "\">" + body + "</div>");
}
