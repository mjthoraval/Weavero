// Module: the papers apart in the Connections window (connections-window.ts): those whose references are not known, in the band at the map's edge.
// Its legend's row "Edge" chooses them as a tile does its color: these only (their group, connections-topic.ts), or without them (MJT 2026-12-27,
// of the word that stood on the map: "the top left button is a filter actually? I thought it was only a legend"). Pressed again, it is let go.

import { wvStr } from "../lib/l10n";
import { wvTriHides } from "../lib/tri-state";
import { WV_CONN_EDGE, wvConnTopicOff } from "./connections-topic";
import type { WvConnMap } from "./connections-round";
import type { WvConnRound } from "./connections-papers";

export { WV_CONN_EDGE };
/** What of the window is read here. `apartOff`: they are hidden. */
interface Edged { apartOff: boolean; topic: string; sel: string; map: WvConnMap | null; round: WvConnRound | null; shown: number[]; pass: { apart: number[] }; choice: { view: string | null; pos: string } }
export type WvConnEdgeState = "only" | "hidden" | "off";
/** In the legend; `here` false: not in this view, its line stays free; `none`: a filter leaves none of them. */
export interface WvConnEdge { here: boolean; none: boolean; state: WvConnEdgeState; tip: string }

/** Null: this paper's map has none. By the years they have a row of their own on the map, which says its name; "What I Am Missing" is of the
 *  works in no library. */
export function wvConnEdgeOf(c: Edged): WvConnEdge | null {
    const R = c.round;
    if (!R || !R.apart.size) return null;
    const state = c.apartOff ? "hidden" : c.topic === WV_CONN_EDGE ? "only" : "off", count = c.apartOff ? R.apart.size : c.pass.apart.length, shown = c.shown.filter((i) => R.apart.has(i)).length;
    return { here: c.choice.pos !== "time" && c.choice.view !== "missing", none: !count, state, tip: [wvStr("weavero-conn-edge-tip", { part: c.apartOff ? "hidden" : shown < count ? "some" : "all", count, shown }, null), wvStr("weavero-conn-apart-tip", { count: 0 }, null), wvStr("weavero-scope-toggle-hint", { state })].join("\n") };
}

/** A press on it; `alt`: they are hidden. Hidden, either press shows them again, and does not choose them (lib/tri-state.ts). */
export function wvConnEdgePress(c: Edged, alt: boolean, draw: () => void, select: (key: string) => void): void {
    if (wvTriHides(c.apartOff, alt)) {
        c.apartOff = !c.apartOff;
        if (c.apartOff && c.topic === WV_CONN_EDGE) wvConnTopicOff(c);
        draw();
        return;
    }
    // One press lets go of it, also with one of its papers selected, which stays so.
    if (c.topic === WV_CONN_EDGE) { wvConnTopicOff(c); draw(); }
    else select(WV_CONN_EDGE);
}
