import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { parseMergeTarget } from "@/lib/adminThoughtFilter";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const { id } = await params;
  const parsed = parseMergeTarget(id, await request.json().catch(() => null));
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const found = await prisma.thoughtCategory.findMany({
    where: { id: { in: [id, parsed.targetId] } },
    select: { id: true },
  });
  if (found.length !== 2) {
    return NextResponse.json({ error: "分类不存在" }, { status: 404 });
  }

  const [moved] = await prisma.$transaction([
    prisma.thought.updateMany({
      where: { categoryId: id },
      data: { categoryId: parsed.targetId },
    }),
    prisma.thoughtCategory.delete({ where: { id } }),
  ]);
  return NextResponse.json({ success: true, moved: moved.count });
}
