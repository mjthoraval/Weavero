// Module: Zotero's progress window -- Find Full Text, Retrieve Metadata -- with real
// minimize and maximize buttons (MJT 2026-11-26: "Weavero should add buttons to minimize
// or maximize that Find Full Text window"; intake: both windows, the window's own
// title-bar buttons, on by default with a switch; plan approved with "Minimize to
// taskbar" for Zotero's own Minimize button).
//
// Zotero opens that window from the main window most recently focused:
// `Services.wm.getMostRecentWindow("navigator:browser").openDialog(
// "chrome://zotero/content/progressQueueDialog.xhtml", "",
// "chrome,close=yes,resizable=yes,dependent,dialog,centerscreen", io)`
// (xpcom/progressQueueDialog.js open(), identical in 10.0.6 and 11.0-beta.6; the
// features are a literal inside a closure, so the call is the only place to change them).
// Measured in the runner on 11.0-beta.6, Windows (title-bar style and owner through user32,
// 2026-11-26): Zotero's `dependent,dialog` -> no minimize / maximize box, an OWNED window;
// `dependent,dialog=no` -> both boxes, still owned -- an owned window has no taskbar button
// of its own and minimizes to a stub above the taskbar; `dialog=no` without `dependent` ->
// both boxes, no owner. `minimizable` changes nothing there (the flag only; it is what
// macOS / GTK read). And `focus()` alone restores a minimized one, whatever the features.
// Its own "Minimize" button closes the window while the work goes on (open() reopens it).
//
// With the setting on, one layer on each main window's `openDialog` opens THAT window as a
// normal one (`dialog=no`, no `dependent`, `minimizable=yes` -- the Settings window's own
// features in index.ts openPreferences say the same); every other call passes through
// untouched. Zotero's Minimize button then minimizes the window (a capture listener on the
// window, ahead of Zotero's own on the button). Setting off: Zotero's call, flags and button
// exactly; a window opened before stays as it was opened. The no-main-window fallback
// (`Services.ww.openWindow(null, ...)`) keeps Zotero's dialog.
//
// COMING BACK IS WEAVERO'S TO DO, since minimizing is: Zotero's reuse path, when Find Full
// Text runs again, is `_progressWindow.focus()` and nothing else (progressQueueDialog.js
// open()), and whether a focus() un-minimizes is each widget's own business -- Windows'
// nsWindow::SetFocus restores an iconic window and macOS's deminiaturizes (nsCocoaWindow::
// SetFocus), GTK's asks the window manager to present the window, and Gecko's headless
// widget only raises (HeadlessWidget::SetFocus -> RaiseWindow, the size mode untouched, and
// no activation event for a window already the active one). Until 1.3.0-dev.118 the feature
// relied on that side effect: measured on Windows, never seen on any Linux (GitHub's xvfb
// cannot minimize; the first headless gate, 2026-12-02, showed the window staying
// minimized, Zotero 11 and 10). So the adopted
// window's own `focus` carries one layer: minimized, the window is first asked back into the
// size mode it had BEFORE it was minimized, then Zotero's focus runs. The layer is given back
// with the two listeners (`_wvPwUnwire`) and goes with the window.
//
// THE MODE IT HAD, NOT "NORMAL". `window.restore()` is not "un-minimize": it asks the widget
// for its NORMAL size mode (nsGlobalWindowInner::Restore -> SetSizeMode(nsSizeMode_Normal)),
// and on two platforms that takes a maximized window out of its maximized state, which
// Zotero's focus() alone never did (review of green118, 2026-12-02):
//  - macOS: the "Windowed" transition deminiaturizes, then un-zooms a zoomed window
//    (nsCocoaWindow::ProcessTransitions, `else if (mWindow.zoomed) [mWindow zoom:nil]`);
//  - GTK: after a minimize that did not come through SetSizeMode -- the title-bar button this
//    feature adds -- "normal" also runs gtk_window_unmaximize (nsWindow::SetSizeMode: every
//    mode "might be" on while mSizeMode differs from the last mode ASKED, and only
//    SetSizeMode writes that one).
// So the window's last size mode that is not "minimized" is noted at every `sizemodechange`
// (the event follows the change: the mode before it is the one noted last) and in the
// Minimize handler; a window that was maximized is asked `maximize()` INSTEAD of restore():
// Cocoa's "Zoom" transition deminiaturizes first and leaves a zoomed window zoomed, Windows
// shows it maximized (SW_MAXIMIZE), the headless widget takes the maximized mode, and GTK
// gets gtk_window_maximize with no unmaximize. On GTK nothing in that call deiconifies:
// there the window comes back through Zotero's focus that follows (nsWindow::SetFocus ->
// gtk_window_present_with_time) -- READ, NOT SEEN: no desktop Linux run has shown it yet
// (owed: the headed Ubuntu run; if the window stays in the taskbar there, restore() goes
// before maximize() on that platform). Any other mode: restore(), as before -- SW_RESTORE on
// Windows, the call SetFocus makes itself; deiconify + present on GTK.
// Firefox source read on main f8af3e04 and esr140 (2026-12-02): widget/cocoa/nsCocoaWindow.mm,
// widget/gtk/nsWindow.cpp, widget/windows/nsWindow.cpp, widget/headless/HeadlessWidget.cpp,
// dom/base/nsGlobalWindowInner.cpp (Maximize, Restore), xpfe/appshell/AppWindow.cpp
// (SizeModeChanged: the event).
// Guard: test/progress-window.spec.js.

import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvLivePlugin } from "../lib/live";
import { wvMainWins } from "../lib/windows";

declare const Zotero: any;
declare const Services: any;

export const WV_PROGRESS_WINDOW_URL = "chrome://zotero/content/progressQueueDialog.xhtml";
const LAYER = "progressWindow";
const PREF = "progressWindowButtons";

/** Zotero's window features for the progress window, as a normal window: `dialog`,
 *  `dependent` and any `minimizable` taken out, `dialog=no,minimizable=yes` said
 *  explicitly (openDialog defaults to a dialog); everything else kept in order. */
export function wvProgressWindowFeatures(features: any): string {
    const parts = String(features == null ? "" : features).split(",")
        .map((s) => s.trim())
        .filter((s) => {
            if (!s) return false;
            const k = s.split("=")[0].trim().toLowerCase();
            return k !== "dialog" && k !== "dependent" && k !== "minimizable";
        });
    parts.push("dialog=no", "minimizable=yes");
    return parts.join(",");
}

/** The open progress windows (any queue), for the teardown: by their document, and any
 *  window that carries the adoption's give-back -- one adopted a moment ago still shows its
 *  initial about:blank, and its `focus` layer must not outlive the instance. */
function progressWindows(): any[] {
    const out: any[] = [];
    try {
        const en = Services.wm.getEnumerator(null);
        while (en.hasMoreElements()) {
            const w = en.getNext();
            try { if (w && !w.closed && (typeof w._wvPwUnwire === "function" || String(w.location.href) === WV_PROGRESS_WINDOW_URL)) out.push(w); } catch (e) {}
        }
    } catch (e) {}
    return out;
}

/** The receiver a layer on a window's own WebIDL method hands the native: `self` when it is a
 *  window, else the window the layer sits on. A detached call (`const f = win.openDialog; f()`)
 *  reaches the layer with WEAVERO'S OWN GLOBAL as `this`, not undefined: the bundle is not strict
 *  code, so lib/wrap.ts's slot stub takes the missing receiver as its own global, and the native
 *  refused it -- "'openDialog' called on an object that does not implement interface Window"
 *  (issue #76, 2026-12-10: Actions & Tags' dialog helper, `getGlobal("openDialog")(...)`, broken
 *  by 1.3.0 and 1.3.1, the setting on or off). A null check is not enough. Zotero's native takes a
 *  missing receiver as its window. Guard: test/progress-window.spec.js "a detached call ...". */
function wvWindowReceiver(self: unknown, win: { Window?: { isInstance?: (o: unknown) => boolean } }): unknown {
    if (self == null || self === win) return win;
    try {
        const W = win.Window;
        if (W && typeof W.isInstance === "function" && W.isInstance(self)) return self;
    }
    catch (e) {}
    return win;
}

class _ProgressWindowMixin {
    [k: string]: any;

    /** The layer on `win.openDialog` (window-wiring.ts "progress-window"). */
    _wvWireProgressWindow(win: any) {
        try {
            if (!win || win.closed || typeof win.openDialog !== "function") return;
            wvWrap(win, "openDialog", LAYER, this._wvWireTag(), (orig: any) => function (this: any, ...args: any[]) {
                // A bare `openDialog(...)` in the window's own scripts, or another plugin's detached
                // call, comes with no window as `this`: the native method then needs its window.
                const self = wvWindowReceiver(this, win);
                let lp: any = null;
                try {
                    lp = wvLivePlugin();
                    if (!lp || String(args[0]) !== WV_PROGRESS_WINDOW_URL || !lp._wvPref(PREF)) lp = null;
                } catch (e) { lp = null; }
                if (!lp) return orig.apply(self, args);
                args[2] = wvProgressWindowFeatures(args[2]);
                const pw = orig.apply(self, args);
                try { lp._wvProgressWindowAdopt(pw); } catch (e) {}
                return pw;
            });
        } catch (e) { Zotero.debug("[Weavero] _wvWireProgressWindow err: " + e); }
    }

    /** A progress window this layer opened: Zotero's Minimize button minimizes it while the
     *  setting is on, and a `focus()` asked of it while it is minimized -- Zotero showing the
     *  queue again -- first asks it back into the size mode it had before (the header: only
     *  Windows un-minimizes by itself, and restore() un-maximizes on macOS and GTK). All of it
     *  goes on the window object right away, as Zotero's own `pageshow` listener does: the
     *  chrome document takes over the initial about:blank's inner window. Coming back asks no
     *  setting: a window opened as a normal one can be minimized from its title bar whatever
     *  the setting says later, and Zotero has no other way to show it. */
    _wvProgressWindowAdopt(pw: any) {
        if (!pw || pw._wvPwUnwire) return;
        // Was the window maximized in its last size mode that is not "minimized"? Kept here,
        // with the window: nothing of it on the plugin.
        let wasMaximized = false;
        const noteMode = () => {
            try {
                const s = pw.windowState;
                if (s === pw.STATE_MAXIMIZED) wasMaximized = true;
                else if (s !== pw.STATE_MINIMIZED) wasMaximized = false;
            } catch (e) {}
        };
        noteMode();
        try {
            wvWrap(pw, "focus", LAYER, this._wvWireTag(), (orig: (...a: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
                // A bare `focus()` in the window's own scripts, or a detached call, has no window as `this`.
                const self = wvWindowReceiver(this, pw);
                try {
                    if (pw.windowState === pw.STATE_MINIMIZED) {
                        // Never restore() for a window that was maximized: "normal" un-zooms it
                        // on macOS and un-maximizes it on GTK (the header).
                        if (wasMaximized) pw.maximize();
                        else pw.restore();
                    }
                } catch (e) {}
                return orig.apply(self, args);
            });
        } catch (e) { Zotero.debug("[Weavero] _wvProgressWindowAdopt: the focus layer did not go on"); }
        const onCommand = (e: any) => {
            try {
                const t = e && e.target;
                if (!t || t.id !== "minimize-button") return;
                const lp = wvLivePlugin();
                if (!lp || !lp._wvPref(PREF)) return;
                // Ahead of Zotero's listener on the button (target phase): it closes the window.
                e.stopPropagation();
                // The mode it leaves, read now: on GTK and macOS its `sizemodechange` comes later.
                noteMode();
                pw.minimize();
            } catch (err) {}
        };
        pw.addEventListener("command", onCommand, true);
        pw.addEventListener("sizemodechange", noteMode);
        pw._wvPwUnwire = () => {
            try { pw.removeEventListener("command", onCommand, true); } catch (e) {}
            try { pw.removeEventListener("sizemodechange", noteMode); } catch (e) {}
            try { wvUnwrap(pw, "focus", LAYER); } catch (e) {}
            try { delete pw._wvPwUnwire; } catch (e) {}
        };
    }

    /** destroy(): every main window's openDialog given back; open progress windows get
     *  Zotero's Minimize button and their own `focus` back, and lose the size-mode listener
     *  (their window type stays as opened). */
    _wvProgressWindowTeardown() {
        for (const w of wvMainWins() as any[]) {
            try { wvUnwrap(w, "openDialog", LAYER); } catch (e) {}
        }
        for (const pw of progressWindows()) {
            try { if (typeof pw._wvPwUnwire === "function") pw._wvPwUnwire(); } catch (e) {}
        }
    }
}

const _progressWindowDescriptors = Object.getOwnPropertyDescriptors(_ProgressWindowMixin.prototype);
delete (_progressWindowDescriptors as any).constructor;
export const progressWindowMethods = _progressWindowDescriptors;
