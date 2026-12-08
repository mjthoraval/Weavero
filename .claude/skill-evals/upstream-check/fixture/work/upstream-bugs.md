# Upstream bugs register (eval fixture)

| Id | Upstream defect | Weavero workaround | Retire when |
|---|---|---|---|
| UB-1 | Items tree loses its scroll position after a collection switch | `_wvKeepScroll` in pane.ts | The fix (zotero/zotero commit 0a1b2c3, on main since 2026-11-02) ships in a released Zotero version |
| UB-2 | Reader sidebar width resets on tab switch | `_wvSidebarWidth` in reader.ts | Zotero 11.0-beta.9 or later carries zotero/reader commit 4d5e6f7 |
