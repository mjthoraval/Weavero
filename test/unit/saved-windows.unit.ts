// The saved windows' rules that need no Zotero (src/lib/saved-windows.ts).
import { expect } from "chai";
import { wvSavedWindowShownIn } from "../../src/lib/saved-windows";

describe("saved-windows", () => {
    describe("which session's box shows a saved window", () => {
        const listed = ["a", "b"];
        it("its own, current or not", () => {
            expect(wvSavedWindowShownIn("a", "a", listed)).to.equal("a");
            expect(wvSavedWindowShownIn("b", "a", listed)).to.equal("b");
        });
        it("the current one's when it has none, or one that is not in the list", () => {
            for (const own of [null, undefined, "", "gone"]) expect(wvSavedWindowShownIn(own, "a", listed), String(own)).to.equal("a");
            expect(wvSavedWindowShownIn("b", "a", []), "sessions turned off").to.equal("a");
        });
        it("no session current: with the open windows (null), or in its own", () => {
            expect(wvSavedWindowShownIn("gone", null, listed)).to.equal(null);
            expect(wvSavedWindowShownIn(null, undefined, listed)).to.equal(null);
            expect(wvSavedWindowShownIn("b", null, listed)).to.equal("b");
        });
    });
});
