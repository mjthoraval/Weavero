// What the filters of few values share (lib/libover-types.ts WvLoSmall: with a PDF, the item type, annotated, what is missing), in the legend of the
// Library Overview's years (libover-legend.ts), in its item types (libover-kinds.ts) and on the chips of its bar: a value's name, what a click on it
// does, and what there is of each with nothing chosen.

import { wvStr } from "../lib/l10n";
import { wvLo } from "../lib/libover-count";
import { WV_LO_ANY, WV_LO_REVIEW } from "../lib/libover-types";
import { wvScopeOn } from "../lib/scope-chip";
import type { WvLoBase, WvLoCtx, WvLoGot, WvLoSmall, WvLoState } from "../lib/libover-types";

const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);

export function wvLoSmallName(g: WvLoSmall, key: string): string {
    if (g === "type") return key === WV_LO_REVIEW ? say("reviews") : String(Zotero.ItemTypes.getLocalizedString(key as Parameters<typeof Zotero.ItemTypes.getLocalizedString>[0]) || key);
    return g === "pdf" ? say("pdf-" + key) : g === "ann" ? say("ann") : key === WV_LO_ANY ? say("fact-lacking") : key === "pdf" ? say("pdf-no") : say("todo-" + key);
}
/** Of which papers it is said that this is missing (lib/libover-lacks.ts). */
export const wvLoLackHint = (key: string): string => (key === WV_LO_ANY ? "" : say(key === "pdf" ? "todo-files" : key === "doi" || key === "journal" ? "todo-articles" : "todo-dated"));
/** Beside others chosen a click adds, or lets go of this one alone: asked of the click itself. */
export function wvLoClickHint(st: WvLoState, g: WvLoSmall, key: string, state: number): string {
    const several = state > 0 ? st.of[g].inc.length > 1 : !state && wvLo.click(st, g, key, false).of[g].inc.length > 1;
    return several ? say("hint", { what: state ? "with" : "add" }) : wvStr("weavero-scope-toggle-hint", { state: state > 0 ? "only" : state < 0 ? "hidden" : "off" }, null);
}

const wholes: WeakMap<WvLoBase, WvLoGot> = new WeakMap();
/** The scope counted with nothing chosen, once. */
export function wvLoWhole(c: WvLoCtx): WvLoGot {
    let w = wholes.get(c.base);
    if (!w) wholes.set(c.base, w = wvLo.picks(c.st).length || wvScopeOn(c.st.pos) ? wvLo.count(c.ix, c.base, wvLo.state()) : c.got);
    return w;
}
