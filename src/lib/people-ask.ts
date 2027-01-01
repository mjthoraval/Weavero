// The form that asks for the address of a researcher's profile, open in a window: people.ts draws it, page-tabs.ts takes it to another
// window, people-kept.ts keeps it when the page is left. A file of its own: people-kept.ts, which the list (people-table.ts) imports, took it
// from people.ts, which imports the list -- a circle, that broke whatever loaded people-table.ts first. Guard: test/unit/people-imports.unit.ts.
import type { WvPpScholarCheck } from "./people-gscheck";

/** The form that asks for the address of a researcher's profile elsewhere, open in a window (ids140): whose, where ("gs":
 *  on its line of the Identifiers and Profiles, their Google Scholar profile; "ids": under the Identifiers, one of any site of
 *  lib/people-profiles.ts), what is typed, what is said under it. */
/** `busy`: the Google Scholar page typed is being read; `check`: what that gave, not sure: asked before it is saved. */
export interface WvPpAsk { id: string; at: "gs" | "ids"; text: string; say: "" | "bad" | "pasted"; focus: boolean; busy?: boolean; check?: WvPpScholarCheck }
export const profAsk = new WeakMap<Window, WvPpAsk>();
