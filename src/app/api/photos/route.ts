import { NextRequest, NextResponse } from "next/server";
import { isAdmin, isApprovedVisitor } from "@/lib/auth";
import { fetchPhotoList } from "@/lib/photoListStore";

export async function GET(request: NextRequest) {
  const admin = await isAdmin();
  const viewer = admin || (await isApprovedVisitor());
  return NextResponse.json(await fetchPhotoList(request.nextUrl.searchParams, { admin, viewer }));
}
