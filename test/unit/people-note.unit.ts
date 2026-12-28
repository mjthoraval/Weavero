// Node-tier unit tests for src/lib/people-note.ts -- a researcher's note in people.json: its words, which the searches and
// an older Weavero read, and the same note as Zotero's editor keeps it (notetab140, MJT 2026-12-22 13:17 "B for now").
// The editor's side: test/people-notetab.spec.js. Invented text.
import { expect } from "chai";
import { wvPpNoteBody, wvPpNoteFor, wvPpNoteFormatted, wvPpNoteHtml, wvPpNoteJoin, wvPpNoteSetHtml, wvPpNoteSetText, wvPpNoteValid, wvPpNoteWords } from "../../src/lib/people-note";
import { wvPpNewRecord, wvPpNormalizeRecord } from "../../src/lib/people-record";
import { wvPpHasNotes, wvPpMergeInto } from "../../src/lib/people-list";

const box = (body: string, attrs = "") => "<div" + attrs + " data-schema-version=\"9\">" + body + "</div>";

describe("lib/people-note -- a note's words and its format", () => {
    it("plain words given to the editor and read back are the same, whatever is in them", () => {
        for (const t of [
            "Met at the drops workshop\nAsked about the cavity data",
            "a < b & c > d, <b>not bold</b> &amp; \"quoted\"",
            "one\n\n\nfour, after two empty lines",
            "  two spaces before,  two  between",
            "é, 笔记, 𝛼 and an emoji 🙂",
            "&lt; stays as typed; &#39; too",
        ]) expect(wvPpNoteWords(wvPpNoteHtml(t)), t).to.equal(t);
        expect(wvPpNoteWords(wvPpNoteHtml("a\r\nb"))).to.equal("a\nb");
        expect(wvPpNoteHtml("<img src=x onerror=y>")).to.equal("<p>&lt;img src=x onerror=y&gt;</p>");
    });

    it("no tag, attribute or comment among the words; a line per paragraph, heading, list entry and cell", () => {
        const html = box("<h1>Visit</h1>\n<p>The <strong>cavity</strong> <a href=\"https://example.org/?a=1&amp;b=2\">data</a>,<br>second line</p>\n<ul>\n<li>\none\n</li>\n<li>two</li>\n</ul>\n<!-- hidden -->"
            + "<table><tbody><tr><td><p>left</p></td><td><p>right</p></td></tr></tbody></table>\n<pre class=\"math\">$$x &lt; y$$</pre>");
        expect(wvPpNoteWords(html)).to.equal("Visit\nThe cavity data,\nsecond line\none\ntwo\nleft\nright\n$$x < y$$");
        for (const w of ["strong", "href", "example", "schema", "hidden"]) expect(wvPpNoteWords(html)).not.to.include(w);
    });

    it("a broken tag, an unknown entity, a number no character has: no throw, no loop", () => {
        for (const t of ["<p", "a < b", "&#0; &#99999999; &nosuch;", "<<<>>>", "<p title='a>b'>x</p>", ""]) expect(() => wvPpNoteWords(t)).not.to.throw();
        expect(wvPpNoteWords("<p title='a>b'>x</p>")).to.equal("x");
        const long = "<".repeat(20000), t0 = Date.now();
        wvPpNoteWords(long + "<p " + "a=\"".repeat(5000));
        expect(Date.now() - t0, "time on a malformed text").to.be.below(1500);
    });

    it("written from the editor: the words beside the format; emptied: neither", () => {
        const r: { notes: string; notesHtml?: string } = { notes: "" };
        wvPpNoteSetHtml(r, box("<p>Bring the <strong>films</strong></p>"));
        expect(r.notes).to.equal("Bring the films");
        expect(wvPpNoteFor(r)).to.equal(r.notesHtml);
        expect(wvPpNoteFormatted(r)).to.equal(true);
        wvPpNoteSetHtml(r, box("<p>Plain now</p>\n<p></p>\n<p>end</p>"));
        expect(r.notes).to.equal("Plain now\n\nend");
        expect(wvPpNoteFormatted(r)).to.equal(false);
        wvPpNoteSetHtml(r, box("<p></p>"));
        expect(r).to.deep.equal({ notes: "" });
        wvPpNoteSetHtml(r, box("<p>x</p>"));
        wvPpNoteSetText(r, "typed in the side pane");
        expect(r).to.deep.equal({ notes: "typed in the side pane" });
    });

    it("the format counts only while its words are the note's: an older Weavero's rewrite has the last word", () => {
        const html = box("<p>Bring the <em>films</em></p>");
        expect(wvPpNoteValid({ notes: "Bring the films", notesHtml: html })).to.equal(html);
        expect(wvPpNoteValid({ notes: "Bring the slides", notesHtml: html })).to.equal("");
        expect(wvPpNoteFor({ notes: "Bring the slides", notesHtml: html })).to.equal("<p>Bring the slides</p>");
        expect(wvPpNoteValid({ notes: "x", notesHtml: 5 })).to.equal("");
    });

    it("a record read from the file keeps the format that is still the note's, and drops the other", () => {
        const r = wvPpNewRecord("p1", "Ostrander", "Wilhelmina"), html = box("<p>Bring the <em>films</em></p>");
        const read = (o: object) => wvPpNormalizeRecord(JSON.parse(JSON.stringify(Object.assign({}, r, o))));
        expect(read({ notes: "Bring the films", notesHtml: html })).to.include({ notes: "Bring the films", notesHtml: html });
        expect(read({ notes: "Other", notesHtml: html })).to.include({ notes: "Other" }).and.not.have.property("notesHtml");
        expect(read({ notes: "Other" })).to.not.have.property("notesHtml");
    });

    it("two researchers made one: both notes, in order, their cited items once each", () => {
        const plain = { notes: "first" }, words = { notes: "second" };
        wvPpNoteJoin(plain, words);
        expect(plain).to.deep.equal({ notes: "first\n\nsecond" });
        const cite = (keys: string[]) => " data-citation-items=\"" + encodeURIComponent(JSON.stringify(keys.map((k) => ({ uris: ["http://zotero.org/users/0/items/" + k], itemData: { title: k } })))) + "\"";
        const a = { notes: "", notesHtml: "" }, b = { notes: "", notesHtml: "" };
        wvPpNoteSetHtml(a, box("<p><b>one</b></p>", cite(["AAAA1111", "BBBB2222"])));
        wvPpNoteSetHtml(b, box("<p><i>two</i></p>", cite(["BBBB2222", "CCCC3333"])));
        wvPpNoteJoin(a, b);
        expect(a.notes).to.equal("one\n\ntwo");
        expect(wvPpNoteBody(a.notesHtml)).to.include("<b>one</b>").and.include("<i>two</i>").and.not.include("data-schema-version");
        const items = JSON.parse(decodeURIComponent((/data-citation-items="([^"]*)"/.exec(a.notesHtml) as RegExpExecArray)[1]));
        expect(items.map((x: { itemData: { title: string } }) => x.itemData.title)).to.deep.equal(["AAAA1111", "BBBB2222", "CCCC3333"]);
        const keep = wvPpNewRecord("p1", "Ostrander", "Wilhelmina"), drop = wvPpNewRecord("p2", "Ostrander", "W.");
        wvPpNoteSetHtml(drop, box("<p><b>kept</b></p>"));
        wvPpMergeInto(keep, drop);
        expect(keep.notesHtml).to.equal(drop.notesHtml);
        expect(wvPpHasNotes(keep)).to.equal(true);
    });
});

describe("lib/people-note -- a note read from a file", () => {
    it("keeps its format, without pictures", () => {
        const html = box("<p>Bring <strong>the films</strong><img src=\"https://example.org/a.png\"></p>");
        expect(wvPpNoteValid({ notes: "Bring the films", notesHtml: html })).to.equal(box("<p>Bring <strong>the films</strong></p>"));
        const rec = wvPpNormalizeRecord({ ...wvPpNewRecord("p1", "Doe", "J"), notes: "x", notesHtml: "<p>x</p><img src=\"https://example.org/a.png\">" });
        expect(rec!.notesHtml).to.equal("<p>x</p>");
        const nested = "<p>x</p><im<img>g src=\"https://example.org/a.png\">";
        expect(wvPpNoteValid({ notes: wvPpNoteWords(nested), notesHtml: nested })).to.equal("");
    });
    it("a contact detail that is not one is dropped when the file is read", () => {
        const rec = wvPpNormalizeRecord({ ...wvPpNewRecord("p1", "Doe", "J"), contact: [{ id: "c1", kind: "web", label: "x", value: "file:///tmp/a" }, { id: "c2", kind: "email", label: "x", value: "a@example.org" }] });
        expect(rec!.contact!.map((c) => c.id)).to.deep.equal(["c2"]);
    });
    it("made one with a record without a note: the note as it was; a plain note and a formatted one: both", () => {
        const keep = { notes: "first" };
        wvPpNoteJoin(keep, { notes: "" });
        expect(keep).to.deep.equal({ notes: "first" });
        const b: { notes: string; notesHtml?: string } = { notes: "" };
        wvPpNoteSetHtml(b, box("<p><b>two</b></p>"));
        wvPpNoteJoin(keep, b);
        expect(keep.notes).to.equal("first\n\ntwo");
    });
    it("a line break of the file is a space, but in a block of code; characters by their numbers", () => {
        expect(wvPpNoteWords("<p>one\ntwo</p>")).to.equal("one two");
        expect(wvPpNoteWords("<pre>a\n  b</pre>")).to.equal("a\n  b");
        expect(wvPpNoteWords("<p>&#8211; &#x2014; &#0; &#99999999;</p>")).to.equal("– — &#0; &#99999999;");
    });
});
