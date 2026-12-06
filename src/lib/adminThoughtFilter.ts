export const ALL_THOUGHTS = "";
export const UNCATEGORIZED = "uncategorized";

export type VisibilityFilter = "all" | "public" | "private";

export type ThoughtFilter = {
  /** ALL_THOUGHTS, UNCATEGORIZED, or a category id */
  category: string;
  visibility: VisibilityFilter;
  query: string;
};

type Filterable = {
  title: string;
  content: string;
  categoryId: string | null;
  isPublic: boolean;
};

export function filterThoughts<T extends Filterable>(items: T[], filter: ThoughtFilter): T[] {
  const words = filter.query.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (filter.category === UNCATEGORIZED && item.categoryId !== null) return false;
    if (
      filter.category !== ALL_THOUGHTS &&
      filter.category !== UNCATEGORIZED &&
      item.categoryId !== filter.category
    ) {
      return false;
    }
    if (filter.visibility === "public" && !item.isPublic) return false;
    if (filter.visibility === "private" && item.isPublic) return false;
    if (words.length === 0) return true;
    const text = `${item.title}\n${item.content}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export function countByCategory(items: { categoryId: string | null }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = item.categoryId ?? UNCATEGORIZED;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export type MergeTarget = { ok: true; targetId: string } | { ok: false; error: string };

export function parseMergeTarget(sourceId: string, body: unknown): MergeTarget {
  const raw = (body as { targetId?: unknown } | null)?.targetId;
  const targetId = typeof raw === "string" ? raw.trim() : "";
  if (!targetId) return { ok: false, error: "缺少目标分类" };
  if (targetId === sourceId) return { ok: false, error: "不能合并到自己" };
  return { ok: true, targetId };
}
