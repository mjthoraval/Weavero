// Small parts of the settings' Backups block (prefs/index.ts bindBackups). Guard: test/backups.spec.js.

const XHTML = "http://www.w3.org/1999/xhtml";

/** A backup's name, `2026-12-29_175400…`, as its date; another name as it is. */
export function wvBkNameDate(p: { _wvBkDateText(at: number): string }, name: string | null | undefined): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})/.exec(name || "");
    return m ? p._wvBkDateText(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime()) : name || "";
}

/** The list of what a restore would change. */
export function wvBkDrawLines(list: Element, lines: string[]): void {
    list.textContent = "";
    for (const t of lines) {
        const li = list.ownerDocument.createElementNS(XHTML, "li");
        li.textContent = t;
        list.appendChild(li);
    }
}

/** C8 (station check 2026-12-13): Escape closes the open panel as its Cancel does.
 *  Zotero's dialogs take Escape as Cancel (<dialog>, preferences/librariesToSync.xhtml);
 *  this panel is inline in Settings, so only a key coming from the Backups block is
 *  taken -- elsewhere (the Settings search box clears itself on Escape) it is left alone.
 *  `opener`: the button that opened the panel, which has the focus back. */
export function wvBkEscapeCloses(block: HTMLElement, panel: HTMLElement, close: () => void, opener: () => HTMLElement | null, dbg: (line: string) => void): void {
    block.addEventListener("keydown", (e: KeyboardEvent) => {
        try {
            if (e.key !== "Escape" || e.defaultPrevented || panel.hidden) return;
            if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
            e.preventDefault(); e.stopPropagation();
            const inPanel = panel.contains(block.ownerDocument.activeElement);
            close();
            if (inPanel) opener()?.focus();
        }
        catch (err) { dbg("backups escape err: " + (err instanceof Error ? err.message : typeof err)); }
    });
}
