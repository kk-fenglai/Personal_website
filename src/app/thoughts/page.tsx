import { Suspense } from "react";
import { isAdmin, isApprovedVisitor } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fetchThoughtList } from "@/lib/thoughtListStore";
import { THOUGHT_PAGE_SIZE } from "@/lib/paging";
import { thoughtListWhere } from "@/lib/thoughtListQuery";
import { ThoughtList, type ThoughtListSeed } from "./ThoughtList";
import { ThoughtsHeader, ThoughtsLoading } from "./ThoughtsHeader";

/** 界面语言存在浏览器里，服务器只能按默认的中文准备首屏 */
const SEED_LOCALE = "zh";

async function loadSeed(category: string): Promise<ThoughtListSeed | null> {
  const admin = await isAdmin();
  if (!admin && !(await isApprovedVisitor())) return null;
  const params = new URLSearchParams({
    locale: SEED_LOCALE,
    excerpt: "1",
    limit: String(THOUGHT_PAGE_SIZE),
    offset: "0",
    category,
  });
  const [list, categories, uncategorizedCount] = await Promise.all([
    fetchThoughtList(params, { admin }),
    prisma.thoughtCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.thought.count({
      where: thoughtListWhere(new URLSearchParams({ category: "uncategorized" }), { admin }),
    }),
  ]);
  if (Array.isArray(list)) return null;
  // 经过一次 JSON，日期变成字符串，和接口返回的形状一致
  return JSON.parse(
    JSON.stringify({
      locale: SEED_LOCALE,
      category,
      items: list.items,
      hasMore: list.hasMore,
      categories,
      uncategorizedCount,
    })
  );
}

export default async function ThoughtsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const raw = (await searchParams).category;
  const category = (Array.isArray(raw) ? raw[0] : raw) || "all";
  const seed = await loadSeed(category);

  return (
    <div className="site-container mx-auto stitch-narrow pb-20">
      <ThoughtsHeader />
      <Suspense fallback={<ThoughtsLoading />}>
        <ThoughtList seed={seed} />
      </Suspense>
    </div>
  );
}
