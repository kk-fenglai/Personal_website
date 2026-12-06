import { isAdmin, isApprovedVisitor } from "@/lib/auth";
import { PHOTO_PAGE_SIZE } from "@/lib/paging";
import { fetchPhotoList } from "@/lib/photoListStore";
import { GalleryHeader } from "./GalleryHeader";
import { GalleryView, type GallerySeed } from "./GalleryView";

async function loadSeed(): Promise<GallerySeed | null> {
  const admin = await isAdmin();
  if (!admin && !(await isApprovedVisitor())) return null;
  const params = new URLSearchParams({ limit: String(PHOTO_PAGE_SIZE), offset: "0" });
  const list = await fetchPhotoList(params, { admin, viewer: true });
  if (Array.isArray(list)) return null;
  // 经过一次 JSON，日期变成字符串，和接口返回的形状一致
  return JSON.parse(JSON.stringify({ items: list.items, hasMore: list.hasMore }));
}

export default async function GalleryPage() {
  const seed = await loadSeed();
  return (
    <div className="pb-24 md:pb-32">
      <GalleryHeader />
      <GalleryView seed={seed} />
    </div>
  );
}
