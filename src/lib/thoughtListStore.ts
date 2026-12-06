import { prisma } from "@/lib/db";
import { scheduleThoughtTranslationBackfill } from "@/lib/ensureThoughtTranslations";
import { parsePage } from "@/lib/paging";
import { thoughtListWhere } from "@/lib/thoughtListQuery";
import { parseListLocale, toListView } from "@/lib/thoughtListView";

/** 随想列表的唯一查询入口：接口和服务端渲染的页面都走这里 */
export async function fetchThoughtList(params: URLSearchParams, viewer: { admin: boolean }) {
  const where = thoughtListWhere(params, viewer);
  const page = parsePage(params);
  const [thoughts, total] = await Promise.all([
    prisma.thought.findMany({
      where,
      orderBy: [
        { isPinned: "desc" },
        { pinnedOrder: "asc" },
        { createdAt: "desc" },
        { id: "asc" },
      ],
      include: {
        category: true,
        comments: { orderBy: { createdAt: "asc" } },
      },
      ...(page ?? {}),
    }),
    page ? prisma.thought.count({ where }) : null,
  ]);
  scheduleThoughtTranslationBackfill(thoughts);

  const locale = parseListLocale(params.get("locale"));
  const excerpt = params.get("excerpt") === "1";
  const items = locale
    ? thoughts.map((thought) => toListView(thought, locale, { excerpt }))
    : thoughts;
  if (!page || total === null) return items;
  return { items, total, hasMore: page.skip + thoughts.length < total };
}
