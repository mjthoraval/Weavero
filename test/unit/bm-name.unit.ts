// lib/bm-name.ts -- a bookmark renamed before a rename left its mark (0.14.6, 25 June 2026) keeps the user's name. Plain Node.
import { assert } from "chai";
import { wvBmNameUnsure } from "../../src/lib/bm-name";

describe("lib/bm-name -- the name a collection's bookmark shows", () => {
    const OLD = "2026-06-20T10:00:00.000Z", NEW = "2026-12-20T10:00:00.000Z";
    it("made before a rename was marked, and without any mark: the stored name stays", () => {
        assert.isTrue(wvBmNameUnsure({ label: "My drops", created: OLD }));
    });
    it("made since, or with a mark: what the mark says", () => {
        assert.isFalse(wvBmNameUnsure({ label: "Drops", created: NEW }));
        assert.isFalse(wvBmNameUnsure({ label: "Drops", created: OLD, renamed: false }), "put back to the original name");
        assert.isFalse(wvBmNameUnsure({ label: "Mine", created: OLD, renamed: true }));
        assert.isFalse(wvBmNameUnsure({ label: "Drops", created: OLD, originalLabel: "Drops" }));
        assert.isFalse(wvBmNameUnsure({ label: "Drops" }), "no date: as before");
    });
});
