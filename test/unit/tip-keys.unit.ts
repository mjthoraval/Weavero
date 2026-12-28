// The shortcuts in the tooltips of Zotero's reader toolbar (lib/tip-keys.ts): which button has which, per platform, and its words.
import { expect } from "chai";
// @ts-ignore -- Node's own module, without @types/node (as people-zbmath.unit.ts)
import { readFileSync } from "node:fs";
import { wvTipKey, wvTipKeyName, wvTipWithKey, type WvTipPlace } from "../../src/lib/tip-keys";

const ftl = (loc: string) => readFileSync(new URL("../../src/locale/" + loc + "/weavero.ftl", import.meta.url), "utf8");
const sayIn = (loc: string) => { const f = ftl(loc); return (id: string, args: Record<string, string> = {}) => new RegExp("^" + id + " = (.*?)\\r?$", "m").exec(f)![1].replace(/\{ \$(\w+) \}/g, (_m, k: string) => args[k]); };
const say = sayIn("en-US");
const at = (o: Partial<WvTipPlace> = {}): WvTipPlace => ({ type: "pdf", mac: false, paginated: false, readingMode: false, readAloud: false, ...o });
const name = (id: string, tool = "", o: Partial<WvTipPlace> = {}): string | null => { const p = at(o), k = wvTipKey(id, tool, p); return k && wvTipKeyName(k, p.mac, say); };

describe("the shortcut of a reader toolbar button", () => {
    it("Back: Alt+Left, ⌘[ on a Mac; none while Read Aloud has Alt+Left", () => {
        expect(name("navigateBack")).to.equal("Alt+Left");
        expect(name("navigateBack", "", { mac: true })).to.equal("⌘[");
        expect(name("navigateBack", "", { readAloud: true })).to.equal(null);
        expect(name("navigateBack", "", { mac: true, readAloud: true })).to.equal("⌘[");
    });
    it("zoom, Read Aloud, Find", () => {
        expect(["zoomOut", "zoomIn", "zoomAuto", "read-aloud"].map((i) => name(i))).to.deep.equal(["Ctrl+-", "Ctrl++", "Ctrl+0", "Ctrl+Shift+R"]);
        expect(name("read-aloud", "", { mac: true })).to.equal("⇧⌘R");
        expect(name("", "find")).to.equal("Ctrl+F");
    });
    it("the tools: six in a PDF, three elsewhere", () => {
        const all = ["highlight", "underline", "note", "text", "area", "ink"];
        expect(all.map((t) => name("", t))).to.deep.equal([1, 2, 3, 4, 5, 6].map((n) => "Alt+" + n));
        expect(all.map((t) => name("", t, { type: "epub", mac: true }))).to.deep.equal(["⌥1", "⌥2", "⌥3", null, null, null]);
    });
    it("the pages: a PDF, a book in pages; not a scrolled book, not Reading Mode", () => {
        const two = (o: Partial<WvTipPlace>) => ["previous", "next"].map((i) => name(i, "", o));
        expect(two({})).to.deep.equal(["Alt+Up", "Alt+Down"]);
        expect(two({ type: "epub", paginated: true })).to.deep.equal(["Page Up", "Page Down"]);
        expect(two({ type: "epub" })).to.deep.equal([null, null]);
        expect(two({ readingMode: true })).to.deep.equal([null, null]);
    });
    it("a button without a shortcut", () => {
        for (const id of ["sidebarToggle", "readingMode", "appearance", "wv-tbo-more", ""]) expect(name(id), id).to.equal(null);
    });
    it("after Zotero's words, once", () => {
        expect(wvTipWithKey("Back", "Alt+Left", say)).to.equal("Back (Alt+Left)");
        for (const w of ["Back (Alt+Left)", "Back (Alt+Left Arrow)", "返回（Alt+←）", "Back Alt+Left", ""]) expect(wvTipWithKey(w, "Alt+Left", say)).to.equal(w);
    });
    it("in the user's language", () => {
        const back = (loc: string, w: string) => wvTipWithKey(w, wvTipKeyName(wvTipKey("navigateBack", "", at())!, false, sayIn(loc)), sayIn(loc));
        expect([back("de", "Zurück"), back("fr-FR", "Retour"), back("zh-CN", "返回")]).to.deep.equal(["Zurück (Alt+Pfeil links)", "Retour (Alt+Gauche)", "返回（Alt+左箭头）"]);
    });
});
