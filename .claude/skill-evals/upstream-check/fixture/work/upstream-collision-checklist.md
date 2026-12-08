# Upstream collision checklist (eval fixture)

Zotero members Weavero wraps or patches; check each against a new Zotero version.

- `ItemTree.prototype._expandRow` -- wrapped by the items-list filter
- `Zotero_Tabs.select` -- wrapped by the tab groups
- `ReaderInstance._setAnnotations` -- read by the annotation filter
