// What a service answers, before anything is made of it (online357; the review of beta.4's requests, 2026-12-27). Pure.

/** An answer that is not what the service is known to give: a sign-in page of the network, a part missing, a null in a list. */
export const WV_UNREADABLE = "unexpected answer";

/** `a` when it is an answer that can be read, else a failure as any other of its request. `read`: what will be made of it,
 *  tried here, so that one malformed answer costs its own source and not the whole look-up; false: not the answer asked for. */
export function wvReadable<T>(a: T, read?: (a: T) => unknown): T {
    let ok = !!a && typeof a === "object";
    if (ok && read) { try { ok = read(a) !== false; } catch (e) { ok = false; } }
    if (!ok) throw new Error(WV_UNREADABLE);
    return a;
}

/** OpenAlex's answer to a search: a list, empty or not. */
export const wvIsResults = (a: unknown): boolean => !!a && Array.isArray((a as { results?: unknown }).results);

/** The key each failed request was sent with ("" for none), beside the failure: its words are shown and logged. */
const sentWith = new WeakMap<object, string>();
/** `answer`, its failure remembering that it was sent with `key`. */
export function wvSentWith<T>(answer: Promise<T>, key: string): Promise<T> {
    return answer.catch((e: unknown) => { if (e && typeof e === "object") sentWith.set(e, key); throw e; });
}
/** Does the failure `e` say something of `key`, the one in Settings now? Not when another one, or none, was sent. */
export function wvSaysOfKey(e: unknown, key: string): boolean {
    const sent = e && typeof e === "object" ? sentWith.get(e) : undefined;
    return sent === undefined || sent === key;
}
