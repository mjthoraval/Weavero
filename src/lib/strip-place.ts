// The order of a tab strip after a drop of several tabs (reader.ts _wvWTPlaceLanded).

/** `tabs` with those of `ids` together, in the order of `ids`, where `leadId` stands. The list as it is without a lead. */
export function wvPlaceTogether<T extends { id: string }>(tabs: readonly T[], ids: readonly string[], leadId: string): T[] {
    const at = tabs.findIndex((t) => t.id === leadId);
    if (at < 0 || !ids.includes(leadId)) return [...tabs];
    const landed = ids.map((id) => tabs.find((t) => t.id === id)).filter((t): t is T => !!t);
    const stays = (t: T) => !landed.includes(t);
    return [...tabs.slice(0, at).filter(stays), ...landed, ...tabs.slice(at).filter(stays)];
}
