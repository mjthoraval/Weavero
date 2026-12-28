// connections-card.ts -- the reference card over the Connections window: a click on a dot opens it, as a click on a dot in References does
// (MJT 2026-12-26: "Why 2 different popups? I would show the main Weavero one directly on click"). A press outside closes it and is a press
// all the same: the next dot takes one click. What one click brought goes with one Escape, or one press on the empty map: the card, and the
// paper that click selected (MJT 2026-12-27, "So escape should discard both at once also").

/** The references' menu (refs.ts), whose first part is the card. */
const CARD_ID = "wv-refs-menu";

type Popup = Element & { getOuterScreenRect(): DOMRect; state: string };

export class WvConnCardUp {
    /** When a card or a menu closed, and the last press; the paper whose card was opened last. */
    private shut = 0;
    private press = 0;
    private key = "";
    /** The paper whose card is up, and its popup. */
    private on = "";
    private pop: Popup | null = null;
    /** The paper the last click on the map selected, "" when it was selected already; that of the card that is up; that of the card or the
     *  menu that closed last. */
    picked = "";
    private brought = "";
    private left = "";
    /** When Escape was pressed with a card up. */
    private esc = 0;

    /** `menu` opens the card at a point of the screen; `was` is told its size once it is up, `of` whose it is, and "" once it is gone;
     *  `drop`: Escape closed the card of `key`, which its click had selected. */
    constructor(private w: Window, private menu: (key: string, at: [number, number], el: Element) => void, private was: (w: number, h: number) => void, private of: (key: string) => void, private drop: (key: string) => void) {
        w.addEventListener("mousedown", () => { this.press = Date.now(); }, true);
        w.addEventListener("popuphiding", (e) => {
            const t = e.target as Element;
            if (t.localName !== "menupopup") return;
            this.shut = Date.now();
            if (t === this.pop) this.left = this.brought;
            // A menu of the card's own took the key; another menu brought no paper.
            else { this.esc = 0; if (!this.pop || !this.pop.contains(t)) this.left = ""; }
        }, true);
        // Heard before the popup takes it. What it closes, the card or a menu in it, is seen when that goes.
        w.addEventListener("keydown", (e) => { this.esc = e.key === "Escape" && this.pop ? Date.now() : 0; }, true);
        // The window's: what is put on the menu itself goes as it closes, before it is told (refs.ts refsMenuIdle).
        w.addEventListener("popuphidden", (e) => {
            if (!this.pop || e.target !== this.pop) return;
            this.pop.removeAttribute("consumeoutsideclicks");
            this.pop = null;
            if (this.on) this.of(this.on = "");
            const key = this.brought, esc = Date.now() - this.esc < 1000;
            this.brought = "";
            this.esc = 0;
            // Closed by the key, not by a press: the next press on the same paper opens it again, however soon.
            if (esc) this.shut = 0;
            if (key && esc) this.drop(key);
        }, true);
    }

    private ups(): Element[] { return Array.from(this.w.document.querySelectorAll("menupopup")).filter((p) => ["open", "showing"].includes((p as Popup).state)); }
    /** Is a card or a menu open? */
    up(): boolean { return this.ups().length > 0; }
    /** Where the card lies over `box`, open and with no menu of its own; null: there is none, or a menu is open. */
    over(box: Element): { x: number; y: number; w: number; h: number } | null {
        const p = this.pop, ups = this.ups();
        if (!p || p.state !== "open" || ups.length !== 1 || ups[0] !== p) return null;
        const r = p.getOuterScreenRect(), b = box.getBoundingClientRect(), w = this.w as Window & { mozInnerScreenX: number; mozInnerScreenY: number };
        return { x: r.x - w.mozInnerScreenX - b.x, y: r.y - w.mozInnerScreenY - b.y, w: r.width, h: r.height };
    }

    /** Did the last press close a card or a menu? It closes at the press, whose click is a little later. */
    shutNow(): boolean { return this.shut >= this.press - 100 && Date.now() - this.press < 2000; }
    /** The same, and that is all this press does: no paper came with it. */
    shutAlone(): boolean { return this.shutNow() && !this.left; }

    /** `mine`: by a click on the map, which may have selected the paper. */
    open(key: string, at: [number, number], el: Element, mine = false): void {
        // The press on the paper whose card was up closed it: it stays closed, as a dot's in References.
        if (this.key === key && this.shutNow()) { this.key = ""; return; }
        this.menu(key, at, el);
        const pop = this.w.document.getElementById(CARD_ID) as unknown as Popup | null;
        if (!pop) return;
        this.key = key;
        this.pop = pop;
        this.brought = mine && this.picked === key ? key : "";
        pop.setAttribute("consumeoutsideclicks", "false");
        pop.addEventListener("popupshown", (e) => { if (e.target !== pop) return; this.pop = pop; const b = pop.getOuterScreenRect(); this.was(b.width, b.height); this.of(this.on = key); }, { once: true });
    }
}
