// The words for how far a researcher's list was read. A file of its own: the chart of works, the pane and the page say it, and
// none of them needs the reading itself (modules/people-rest.ts), which needs them.

import { wvStr } from "./l10n";
import type { WvPpCut } from "./people-rest";

/** What was read of OpenAlex's list, for a tooltip or a screen reader. */
export const wvPpCutSay = (cut: WvPpCut): string => cut.total ? wvStr("weavero-people-scope-listed", { total: cut.total, read: cut.read, year: String(cut.from) }, null) : wvStr("weavero-people-read-open", { kind: cut.lack ? "lack" : "works", read: cut.read }, null);
