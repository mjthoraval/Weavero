// The keyboard's way to the filter button beside the quick search. Zotero moves the focus along the items toolbar with maps
// that name each of its own buttons (zoteroPane.js moveFocusForActionsMap; libraryView.js on Zotero 11), so a button between
// two of them is never reached: the filter could be opened with the mouse alone. Here it is one stop between Advanced Search
// and the item pane's button. One listener per window, on the document: the filter button moves between the library tabs.
// With Advanced Search open Zotero names no stop there but its close button, and the focus moves by itself, the filter
// included; but for Shift+Tab from the items list with the search folded, which Zotero sends to that close button.
// Guard: test/filter-keys.spec.js.

import { wvListen, wvUnlisten } from "../lib/listen";

const KEY = "filterKeys:toolbar", BTN = "wv-filter-tb-button";
const BEFORE = "zotero-tb-search-advanced-button", AFTER = "zotero-tb-toggle-item-pane-stacked";

type Btn = HTMLElement & { open: boolean; disabled?: boolean };
type Panel = HTMLElement & { state: string };

/** Zotero's button `name`, whatever the library tab: a further tab's ids end with the tab's own. */
const isOne = (el: Element, name: string) => el.id === name || el.id.startsWith(name + "-") || el.classList.contains(name);
const oneIn = (bar: Element, name: string) => bar.querySelector<Btn>(`[id="${name}"], [id^="${name}-"], .${name}`);
const usable = (el: Btn) => !el.disabled && !el.hidden && el.getClientRects().length > 0;

/** Is Advanced Search in the quick search's place (open, or folded)? */
const advanced = (bar: Element) => !!bar.querySelector("quick-search-textbox[advanced-search-open]");

/** Shift+Tab on the items list of `btn`'s library view, Advanced Search folded above it. */
function fromList(at: Element, btn: Btn): boolean {
    const list = at.closest('[id^="zotero-items-tree"]'), view = btn.closest("library-view") || btn.ownerDocument;
    const deck = view.querySelector<Panel>('[id^="zotero-advanced-search-pane-deck"]');
    return !!list && view.contains(list) && at.classList.contains("virtualized-table") && !!deck && deck.state === "collapsed";
}

/** The focus on Zotero's button `el`; where it is not shown, the key goes on from it, as Zotero's own move does. */
function goOn(el: Btn, e: KeyboardEvent, win: Window & typeof globalThis) {
    if (usable(el)) el.focus();
    else el.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Tab", shiftKey: e.shiftKey, bubbles: true, cancelable: true }));
}

/** Opens the panel; closed again with the focus in it, the focus comes back to the button. */
function openWithKey(btn: Btn, panel: Panel | null) {
    const doc = btn.ownerDocument;
    if (panel) {
        const hidden = (ev: Event) => {
            if (ev.target !== panel) return;   // a menu of the panel's own
            panel.removeEventListener("popuphidden", hidden);
            const at = doc.activeElement;
            if (!at || at === doc.documentElement || at === doc.body || panel.contains(at)) btn.focus();
        };
        panel.addEventListener("popuphidden", hidden);
    }
    btn.open = true;
}

function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const at = e.target as Element | null, doc = at && at.ownerDocument, win = doc && doc.defaultView;
    const btn = doc ? doc.getElementById(BTN) as Btn | null : null, bar = btn && btn.parentElement;
    if (!at || !win || !btn || !bar) return;
    const took = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.key === "Tab" && e.shiftKey && advanced(bar) && usable(btn) && fromList(at, btn)) { took(); btn.focus(); return; }
    if (!bar.contains(at)) return;
    if (at === btn) {
        const panel = btn.querySelector<Panel>(":scope > panel"), up = !!panel && (panel.state === "open" || panel.state === "showing");
        if (e.key === "Tab") {
            // The panel open: into it first.
            const field = up && !e.shiftKey && panel ? panel.querySelector<HTMLElement>("input.wv-filter-search-input") : null;
            if (!field && advanced(bar)) return;
            const next = field ? null : oneIn(bar, e.shiftKey ? BEFORE : AFTER);
            if (!field && !next) return;
            took();
            if (field) field.focus();
            else if (next) goOn(next, e, win);
        }
        else if (!e.shiftKey && ["Enter", " ", "ArrowDown", "ArrowUp"].includes(e.key)) {
            took();
            if (e.repeat && (e.key === "Enter" || e.key === " ")) return;   // held down: it would close and open the panel in turn
            if (!up) openWithKey(btn, panel);
            else if (e.key === "Enter" || e.key === " ") btn.open = false;
        }
        return;
    }
    // Zotero's up and down arrows go along the toolbar as Shift+Tab and Tab do. A button of its own that is not shown gets
    // the key all the same (it sends it on from there), so this holds with the item pane's button away.
    const on = e.key === "Tab" ? !e.shiftKey : e.key === "ArrowDown" && !e.shiftKey;
    const back = e.key === "Tab" ? e.shiftKey : e.key === "ArrowUp" && !e.shiftKey;
    if (!(on && isOne(at, BEFORE)) && !(back && isOne(at, AFTER))) return;
    if (!usable(btn)) return;
    took();
    btn.focus();
}

/** The filter button of `doc`'s window in the Tab order; `tag`: the plugin's (lib/listen.ts), which takes it off at its end. */
export function wvFilterKeysOn(doc: Document, tag: string) {
    wvUnlisten(doc, KEY);
    wvListen(doc, KEY, "keydown", onKey, true, tag);
}

export function wvFilterKeysOff(doc: Document) { wvUnlisten(doc, KEY); }
