import { prisma } from "@/lib/db";
import { translateAndSaveThought } from "@/lib/thoughtTranslateAndSave";

export type NewThought = {
  title: string;
  content: string;
  isPublic: boolean;
  categoryId?: string | null;
};

/** 新建随想并生成英法译文；分类不存在时返回 null */
export async function createThought(input: NewThought) {
  const { title, content, isPublic, categoryId } = input;
  if (categoryId) {
    const category = await prisma.thoughtCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    if (!category) return null;
  }
  const thought = await prisma.thought.create({
    data: { title, content, isPublic, ...(categoryId ? { categoryId } : {}) },
  });
  await translateAndSaveThought(thought.id, thought.title, thought.content);
  const fresh = await prisma.thought.findUnique({
    where: { id: thought.id },
    include: { category: true, comments: { orderBy: { createdAt: "asc" } } },
  });
  return fresh ?? thought;
}
