// The left-pane tabs' order (plan work/left-tabs-lock-plan-2026-12-06.md, step 2; MJT approved
// 2026-12-06): one order for every window (`weavero.leftTabs.order`, the names comma-separated;
// empty = the default), as Zotero's side navigation keeps its buttons' order in one pref
// (itemPaneSidenav.js persistOrder, `sidenav.order`). The stored order always names every tab:
// a tab that is off keeps its slot, so turning it on again puts it back where it was, and a move
// or a drop reorders only the tabs that are on (the strip's), each into the slots they held.
// Pure: no Zotero, no DOM.
// Guard: test/unit/left-tab-order.unit.ts.

export type WvLtOrderTab = "collections" | "bookmarks" | "feeds";

export const WV_LT_ORDER_DEFAULT: WvLtOrderTab[] = ["collections", "bookmarks", "feeds"];

function isTab(s: string): s is WvLtOrderTab {
	return (WV_LT_ORDER_DEFAULT as string[]).includes(s);
}

/** The stored order: known names, each once, in the pref's order, then the missing ones in the
 *  default order. Anything that is not a string reads as the default. */
export function wvLtOrderParse(raw: unknown): WvLtOrderTab[] {
	let out: WvLtOrderTab[] = [];
	if (typeof raw === "string") {
		for (let part of raw.split(",")) {
			let s = part.trim();
			if (isTab(s) && !out.includes(s)) out.push(s);
		}
	}
	for (let t of WV_LT_ORDER_DEFAULT) if (!out.includes(t)) out.push(t);
	return out;
}

/** The views that are on, in the stored order. */
export function wvLtOrderApply<T extends string>(full: readonly string[], views: readonly T[]): T[] {
	let rank = (v: string) => { let i = full.indexOf(v); return i < 0 ? full.length : i; };
	return views.map((v, i) => ({ v, i })).sort((a, b) => (rank(a.v) - rank(b.v)) || (a.i - b.i)).map((x) => x.v);
}

/** `full` with the views that are on set to `seq`, each into the slots those views held. */
function merge(full: readonly string[], seq: readonly string[]): WvLtOrderTab[] {
	let out = wvLtOrderParse(full.join(","));
	let k = 0;
	for (let i = 0; i < out.length; i++) {
		if (seq.includes(out[i])) out[i] = seq[k++] as WvLtOrderTab;
	}
	return out;
}

/** `tab` one step along the strip (`delta` -1: towards its start, 1: towards its end), or null
 *  when it cannot move (an end, a tab that is off). */
export function wvLtOrderMove(full: readonly string[], views: readonly string[], tab: string, delta: -1 | 1): WvLtOrderTab[] | null {
	let seq = wvLtOrderApply(full, views);
	let i = seq.indexOf(tab);
	let j = i + delta;
	if (i < 0 || j < 0 || j >= seq.length) return null;
	seq[i] = seq[j];
	seq[j] = tab;
	return merge(full, seq);
}

/** `tab` dropped before the strip's `index`-th tab (`index` = the count: at the end), or null
 *  when that is its own place or it is off. */
export function wvLtOrderPlace(full: readonly string[], views: readonly string[], tab: string, index: number): WvLtOrderTab[] | null {
	let seq = wvLtOrderApply(full, views);
	let i = seq.indexOf(tab);
	if (i < 0 || !Number.isFinite(index) || index === i || index === i + 1) return null;
	let n = Math.max(0, Math.min(seq.length, Math.round(index)));
	seq.splice(i, 1);
	seq.splice(n > i ? n - 1 : n, 0, tab);
	return merge(full, seq);
}

export function wvLtOrderIsDefault(full: readonly string[]): boolean {
	let p = wvLtOrderParse(full.join(","));
	return p.every((t, i) => t === WV_LT_ORDER_DEFAULT[i]);
}

/** The pref's value: "" for the default order. */
export function wvLtOrderString(full: readonly string[]): string {
	return wvLtOrderIsDefault(full) ? "" : wvLtOrderParse(full.join(",")).join(",");
}
