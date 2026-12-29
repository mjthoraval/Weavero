// lib/open-how.ts: what a double-click on a paper's row opens, for its tooltip.
import { expect } from "chai";
import { wvOpenHow } from "../../src/lib/open-how";

type G = { Zotero?: unknown };

describe("lib/open-how — wvOpenHow() names a file as Zotero's reader opens it", () => {
    const had = (globalThis as G).Zotero;
    after(() => { (globalThis as G).Zotero = had; });
    const how = (file: object) => {
        const att = { isRegularItem: () => false, isAttachment: () => true, attachmentLinkMode: 0, getField: () => "", getAttachments: () => [],
            isPDFAttachment: () => false, isEPUBAttachment: () => false, isSnapshotAttachment: () => false, ...file };
        const item = { isRegularItem: () => true, isAttachment: () => false, getField: () => "", getAttachments: () => [2] };
        (globalThis as G).Zotero = { Items: { get: (id: number) => (id === 2 ? att : item) }, Attachments: { LINK_MODE_LINKED_URL: 3 }, Utilities: { cleanDOI: () => null } };
        return wvOpenHow({ ids: [1], url: "" });
    };
    it("an HTML file added from the disk is a snapshot, as one saved from the web; a Word file is a file", () => {
        expect(how({ attachmentReaderType: "snapshot" }), "from the disk").to.equal("snapshot");
        expect(how({ attachmentReaderType: "snapshot", isSnapshotAttachment: () => true }), "from the web").to.equal("snapshot");
        expect(how({ attachmentReaderType: "pdf", isPDFAttachment: () => true })).to.equal("pdf");
        expect(how({ attachmentReaderType: undefined })).to.equal("file");
    });
});
