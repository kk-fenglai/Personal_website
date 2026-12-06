export const UNCATEGORIZED_TAB = "uncategorized";

export type CategoryTab = { id: string; label: string };

/** 「无分类」只在确实有未分类的随想、或读者正停在它上面时出现 */
export function categoryTabs(
  categories: { id: string; name: string }[],
  state: { uncategorizedCount: number | null; selectedId: string },
  labels: { all: string; uncategorized: string }
): CategoryTab[] {
  const showUncategorized =
    (state.uncategorizedCount ?? 0) > 0 || state.selectedId === UNCATEGORIZED_TAB;
  return [
    { id: "all", label: labels.all },
    ...(showUncategorized ? [{ id: UNCATEGORIZED_TAB, label: labels.uncategorized }] : []),
    ...categories.map((c) => ({ id: c.id, label: c.name })),
  ];
}
