// Module: bm-layout-stub -- the place-holder of a bookmarks layout not built yet (bm-layouts.ts).
//
// A stub is registered with `built: false`: the registry shows its `fallback` ("tabs") in its
// place and writes one log line. Its parts mount nothing; they answer only a direct call. The
// layout's agent replaces the stub's file with the layout (plan section D, step 1).

import type { WvBmLayout, WvBmLayoutId } from "./bm-layouts";

export function wvBmLayoutStub(id: WvBmLayoutId, fallback: WvBmLayoutId = "tabs"): WvBmLayout {
    return {
        id,
        built: false,
        fallback,
        rowsIn: "host",
        dropdownButton: "popup",
        mount: () => null,
        apply: () => {},
        unmount: () => {},
        toolsBox: () => null,
        row2Box: () => null,
    };
}
