// A note or an annotation known not to be the user's (src/lib/conn-own.ts).

import { expect } from "chai";
import { wvConnTheirs } from "../../src/lib/conn-own";

describe("conn-own: whose a note or an annotation is", () => {
    const own = { group: false, by: 0, me: 7, embedded: false, author: "" };

    it("in one's own library: one's own, but those inside the PDF file and those copied from someone else's", () => {
        expect(wvConnTheirs(own)).to.equal(false);
        expect(wvConnTheirs({ ...own, embedded: true })).to.equal(true);
        expect(wvConnTheirs({ ...own, author: "Mette-Jane Thoranel" })).to.equal(true);
    });
    it("in a group: by who made it; not known is not someone else's, as Zotero has it", () => {
        expect(wvConnTheirs({ ...own, group: true, by: 7 })).to.equal(false);
        expect(wvConnTheirs({ ...own, group: true, by: 8 })).to.equal(true);
        expect(wvConnTheirs({ ...own, group: true })).to.equal(false);
        expect(wvConnTheirs({ ...own, group: true, by: 8, me: 0 })).to.equal(false);
    });
});
