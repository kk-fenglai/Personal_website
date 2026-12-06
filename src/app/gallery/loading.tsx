import { GalleryHeader, GalleryLoading } from "./GalleryHeader";

export default function Loading() {
  return (
    <div className="pb-24 md:pb-32">
      <GalleryHeader />
      <GalleryLoading />
    </div>
  );
}
