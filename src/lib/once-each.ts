// Something read once for each key, however many ask: one right-click on many selected items (modules/pane.ts).

/** `read`, asked at most once per key for as long as the returned function is kept. */
export function wvOnceEach<K, V>(read: (key: K) => V): (key: K) => V {
    const seen = new Map<K, V>();
    return (key) => {
        if (!seen.has(key)) seen.set(key, read(key));
        return seen.get(key) as V;
    };
}
