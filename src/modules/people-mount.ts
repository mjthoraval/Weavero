/*
 * People: one way to mount Zotero's VirtualizedTable in a box of ours that the page's redraws take out and put back
 * (the researchers' list, people-table.ts; the publications of one, people-wtable.ts).
 *
 * React 18 mounts a task after root.render(), and VirtualizedTable's componentDidMount looks for its own box in the
 * DOCUMENT (virtualized-table.jsx, `document.getElementById(this._jsWindowID)`). A redraw that has our box out of the page
 * at that moment makes it throw; an error nobody catches makes React take the whole tree away, for good: a list with no
 * column titles and no rows until the box itself was made again (wtblank140, 2026-12-22). So an error boundary stands
 * over the table: it tells us, and the table is mounted again -- at once when the box is back in the page, else at
 * the next drawing, which puts it back.
 */

export interface PmReact {
    createElement(type: unknown, props?: unknown, ...children: unknown[]): unknown;
    Component: new (props: unknown) => { props: { children?: unknown }; state: unknown };
}
export interface PmRoot { render(el: unknown): void; unmount(): void }
export interface PmReactDom { createRoot(el: Element): PmRoot }

/** What a table's state keeps for this (a part of its own state object). */
export interface PmState {
    host: Element;
    root: PmRoot | null;
    /** Its mount failed: to be mounted again. */
    lost?: boolean;
    /** Mounts that failed since the last drawing, the box in the page: not tried for ever. */
    fails?: number;
}
const FAILS_MAX = 3;

/** VirtualizedTable (`el`) mounted on `st.host`, a root of an earlier failed mount taken down first. When the mount
 *  fails, `st.lost` is set and `again` is called a task later if our box is in the page; `mine()` says whether `st` is
 *  still the table shown. The root is handed to `made` before the first render (the table's own ref reads it). */
export function wvPmMount(win: Window, React: PmReact, ReactDOM: PmReactDom, st: PmState, el: (root: PmRoot) => unknown, mine: () => boolean, again: () => void) {
    if (st.root) { const old = st.root; st.root = null; try { old.unmount(); } catch (e) {} }
    st.lost = false;
    const root = ReactDOM.createRoot(st.host);
    st.root = root;
    const lost = (e: unknown) => {
        if (!mine() || st.root !== root) return;
        st.lost = true;
        Zotero.debug("[Weavero] a people table's mount failed, to be mounted again: " + ((e && (e as Error).message) || "no message"));
        win.setTimeout(() => {
            if (!mine() || st.root !== root || !st.lost || !st.host.isConnected) return;
            st.fails = (st.fails || 0) + 1;
            if (st.fails <= FAILS_MAX) again();
        }, 0);
    };
    class Guard extends React.Component {
        constructor(props: unknown) { super(props); this.state = { failed: false }; }
        static getDerivedStateFromError() { return { failed: true }; }
        componentDidCatch(e: unknown) { lost(e); }
        render() { return (this.state as { failed: boolean }).failed ? null : this.props.children; }
    }
    root.render(React.createElement(Guard, null, el(root)));
}
