// Node-tier unit tests for src/lib/best-attachment.ts: the automatic default
// attachment (the in-Zotero guard is test/default-attachment-pane.spec.js).
import { expect } from "chai";
import { wvBestAttachmentOrder, wvBestAttachmentPick } from "../../src/lib/best-attachment";

const c = (id: number, isPDF: number, urlMatch: number, dateAdded: string) => ({ id, isPDF, urlMatch, dateAdded });

describe("lib/best-attachment — wvBestAttachmentPick()", () => {
    it("a PDF before any other file", () => {
        expect(wvBestAttachmentPick([c(1, 0, 1, "2020-01-01 00:00:00"), c(2, 1, 0, "2026-01-01 00:00:00")])!.id).to.equal(2);
    });
    it("then the one whose URL is the parent's", () => {
        expect(wvBestAttachmentPick([c(1, 1, 0, "2020-01-01 00:00:00"), c(2, 1, 1, "2026-01-01 00:00:00")])!.id).to.equal(2);
    });
    it("then the oldest", () => {
        expect(wvBestAttachmentPick([c(2, 1, 0, "2026-01-01 00:00:00"), c(1, 1, 0, "2020-01-01 00:00:00")])!.id).to.equal(1);
    });
    it("none, null", () => {
        expect(wvBestAttachmentPick([])).to.equal(null);
    });
    // Date Added counts whole seconds: two files added in the same second tied,
    // and the winner was whichever came first in the list handed in -- the
    // getAttachments hoist puts the default first, so the default became the
    // automatic choice too, and the item pane lost its ▷ (gate m119f123,
    // default-attachment-pane.spec.js, 2026-12-05).
    it("a tie in all three: the lower item id, whatever the order handed in", () => {
        const a = c(13, 1, 0, "2026-12-05 10:00:00"), b = c(14, 1, 0, "2026-12-05 10:00:00");
        expect(wvBestAttachmentPick([a, b])!.id).to.equal(13);
        expect(wvBestAttachmentPick([b, a])!.id).to.equal(13);
        expect(wvBestAttachmentOrder(a, b)).to.be.below(0);
        expect(wvBestAttachmentOrder(b, a)).to.be.above(0);
    });
});
