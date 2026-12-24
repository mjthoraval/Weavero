// lib/pane-side.ts wvPaneSide: where a side pane's filter popup opens -- outside the pane, 6 px past its end
// edge; under the button without room (MJT 2026-12-16 22:04, "so that it does not overlap with the pane
// itself"). The specs coll-funnel, bookmarks-pane and reader-toolbar-look check it on screen.
import { assert } from "chai";
import { wvPaneSide } from "../../src/lib/pane-side";

describe("lib/pane-side — wvPaneSide(): beside the pane", () => {
    type E = { left: number; right: number };
    const rows: Array<[string, E, E, number, boolean, number, string, number]> = [
        // The measured case: 192 + 14 = 206 = 200 + 6.
        ["the funnel 8 px inside the pane", { left: 164, right: 192 }, { left: 0, right: 200 }, 1000, false, 340, "end_before", 14],
        ["exactly the width past the gap", { left: 620, right: 648 }, { left: 0, right: 654 }, 1000, false, 340, "end_before", 12],
        // The room is counted from the PANE's edge: from the funnel's end edge this one has 351 px.
        ["1 px short", { left: 621, right: 649 }, { left: 0, right: 655 }, 1000, false, 340, "after_end", 0],
        ["right to left", { left: 808, right: 836 }, { left: 800, right: 1000 }, 1000, true, 340, "end_before", 14],
        ["right to left: exactly the width", { left: 350, right: 378 }, { left: 346, right: 1000 }, 1000, true, 340, "end_before", 10],
        ["right to left: 1 px short", { left: 350, right: 378 }, { left: 345, right: 1000 }, 1000, true, 340, "after_end", 0],
    ];
    for (const [name, btn, pane, inner, rtl, width, position, shift] of rows) {
        it(name, () => assert.deepEqual(wvPaneSide(btn, pane, inner, rtl, width), { position, shift } as any));
    }
});
