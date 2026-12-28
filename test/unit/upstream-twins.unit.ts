// No Weavero wrap on a ZoteroPane member that only forwards to the library view (test/upstream-twins.json `forwarders`):
// Zotero 11's own code calls the view past it, so such a wrap misses those calls without a word (2026-12-26, the
// right-click on a pinned parent). Read in the source, since some wraps are there for the length of one gesture.
import { expect } from "chai";
// @ts-ignore
import { readdirSync, readFileSync } from "node:fs";
// @ts-ignore
import { fileURLToPath } from "node:url";
import twins from "../upstream-twins.json";

interface Wrap { member: string; file: string; why: string; behind?: string }
const SRC = fileURLToPath(new URL("../../src/modules", import.meta.url));
// How the source names a window's ZoteroPane.
const PANE = "(?:ZP|zp|zoteroPane|[\\w.]*ZoteroPane)";

/** The wraps in `text` on a listed forwarder: `pane.member = ` something else than what it was, or wvWrap(pane, "member". */
function wrapsIn(text: string): Array<{ member: string; at: number }> {
    const names = twins.forwarders.join("|");
    const re = new RegExp("\\b" + PANE + "\\.(" + names + ")\\s*=(?![=>]|\\s*(?:orig|undefined)\\b)|\\bwvWrap\\(\\s*" + PANE + "\\s*,\\s*\"(" + names + ")\"", "g");
    return [...text.matchAll(re)].map((m) => ({ member: m[1] || m[2], at: m.index }));
}

/** From the start of the method holding `at` to it. */
const before = (text: string, at: number) => {
    const starts = [...text.slice(0, at).matchAll(/^ {4}(?:async )?_?\w+\([^\n]*\{$/gm)];
    return text.slice(starts.length ? starts[starts.length - 1].index : 0, at);
};

function unallowed(file: string, text: string): string[] {
    const out: string[] = [];
    for (const w of wrapsIn(text)) {
        const ok = (twins.forwarderWraps as Wrap[]).find((a) => a.member === w.member && a.file === file);
        const line = file + ":" + text.slice(0, w.at).split("\n").length + " ZoteroPane." + w.member;
        if (!ok) out.push(line + ": wrap the library view's own (wvLibraryViews), or give the reason in upstream-twins.json");
        else if (ok.behind && !before(text, w.at).includes(ok.behind)) out.push(line + ": allowed only behind " + ok.behind);
    }
    return out;
}

describe("upstream twins: no wrap on a ZoteroPane forwarder", () => {
    it("finds a wrap by hand and a layer, not a call nor a give-back", () => {
        expect(wrapsIn("zp.onCollectionSelected = () => {};").map((w) => w.member)).to.deep.equal(["onCollectionSelected"]);
        expect(wrapsIn("win.ZoteroPane.search = async function () {};").map((w) => w.member)).to.deep.equal(["search"]);
        expect(wrapsIn("wvWrap(ZP, \"toggleTagSelector\", \"x\", tag, f)").map((w) => w.member)).to.deep.equal(["toggleTagSelector"]);
        for (const t of ["zp.onCollectionSelected = orig;", "zp.onCollectionSelected();", "if (ZP.search === f) x();", "view.search = f;", "zp.viewItems = f;"]) expect(wrapsIn(t), t).to.deep.equal([]);
    });

    it("a wrap needs its reason, and what it must stand behind", () => {
        expect(unallowed("tabs.ts", "ZP.search = f;")).to.have.length(1);
        const quiet = "    _wvX(win: any) {\n        KEEP\n        zp.onCollectionSelected = () => {};\n";
        expect(unallowed("pane.ts", quiet)).to.have.length(1);
        expect(unallowed("pane.ts", quiet.replace("KEEP", "if (wvTreeKeepsSelection(cv)) return;"))).to.deep.equal([]);
        expect(unallowed("pane.ts", "    _wvA() {\n        wvTreeKeepsSelection(cv);\n    }\n" + quiet), "in another method").to.have.length(1);
    });

    it("the source has none but those", () => {
        const bad: string[] = [];
        for (const f of readdirSync(SRC) as string[]) if (f.endsWith(".ts")) bad.push(...unallowed(f, readFileSync(SRC + "/" + f, "utf8")));
        expect(bad).to.deep.equal([]);
    });

    it("every allowed one gives its reason", () => {
        for (const a of twins.forwarderWraps as Wrap[]) {
            expect(twins.forwarders, a.member).to.include(a.member);
            expect(a.why.length, a.member).to.be.above(20);
        }
    });
});
