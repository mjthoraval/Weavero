// Whose a note or an annotation is, for "my notes and annotations" in the Connections window (MJT 2026-12-26 15:01).

/** `group`: it is in a group library; `by`, `me`: the users who made it and who is signed in (0: not known); `embedded`: it came inside
 *  the PDF file; `author`: the name Zotero writes on one copied from someone else's. */
export interface WvConnOwn { group: boolean; by: number; me: number; embedded: boolean; author: string }

/** Known not to be the user's. Of one in a group whose maker is not known nothing is said: Zotero lets the user edit it as theirs. */
export function wvConnTheirs(a: WvConnOwn): boolean { return a.embedded || !!a.author || (a.group && !!a.by && !!a.me && a.by !== a.me); }
