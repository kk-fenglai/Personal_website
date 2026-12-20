import { NextRequest, NextResponse } from "next/server";
import { isAdmin, isApprovedVisitor } from "@/lib/auth";
import { fetchThoughtList } from "@/lib/thoughtListStore";
import { createThought } from "@/lib/thoughtStore";

export async function GET(request: NextRequest) {
  const admin = await isAdmin();
  if (!admin && !(await isApprovedVisitor())) {
    return NextResponse.json({ error: "需要访问许可" }, { status: 401 });
  }
  return NextResponse.json(await fetchThoughtList(request.nextUrl.searchParams, { admin }));
}

export async function POST(request: NextRequest) {
  const admin = await isAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }
  const body = await request.json();
  const { title, content, isPublic = true, categoryId } = body;
  if (!title || !content) {
    return NextResponse.json(
      { error: "标题和内容不能为空" },
      { status: 400 }
    );
  }
  const thought = await createThought({ title, content, isPublic: !!isPublic, categoryId });
  if (!thought) {
    return NextResponse.json({ error: "分类不存在" }, { status: 400 });
  }
  return NextResponse.json(thought);
}
