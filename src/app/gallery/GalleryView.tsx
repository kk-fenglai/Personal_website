"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { PhotoImage } from "@/components/PhotoImage";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useLocale } from "@/contexts/LocaleContext";
import { PHOTO_PAGE_SIZE } from "@/lib/paging";
import { useHydrated } from "@/lib/useHydrated";
import { sizesForColumns } from "@/lib/photoUrl";
import { GALLERY_LAYOUT_CYCLE, type GalleryLayoutSpec } from "@/lib/stitchPlaceholders";
import { LikeButton } from "@/components/LikeButton";

export type Photo = {
  id: string;
  filename: string;
  caption: string | null;
  isPublic: boolean;
  createdAt: string;
};

/** 首屏这几张不等脚本：直接淡入，图片优先下载 */
const IMMEDIATE_COUNT = 2;

/** 服务器随页面一起送来的第一页 */
export type GallerySeed = { items: Photo[]; hasMore: boolean };

function layoutForIndex(i: number): GalleryLayoutSpec {
  return GALLERY_LAYOUT_CYCLE[i % GALLERY_LAYOUT_CYCLE.length];
}

export function GalleryView({ seed }: { seed: GallerySeed | null }) {
  const { t, dateLocale } = useLocale();
  const timeZone = useHydrated() ? undefined : "UTC";
  const [photos, setPhotos] = useState<Photo[]>(seed?.items ?? []);
  const [hasMore, setHasMore] = useState(seed?.hasMore ?? false);
  const [loading, setLoading] = useState(!seed);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const sentinel = useRef<HTMLDivElement | null>(null);

  const loadLikes = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const query = new URLSearchParams({ targetType: "photo", ids: ids.join(",") });
    const data = await fetch(`/api/likes?${query}`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    setLikeCounts((prev) => {
      const next = { ...prev };
      for (const id of ids) next[id] = data?.counts?.[id] ?? 0;
      return next;
    });
    if (Array.isArray(data?.liked)) {
      setLikedIds((prev) => new Set([...prev, ...data.liked]));
    }
  }, []);

  const loadPage = useCallback(
    async (offset: number) => {
      const data = await fetch(`/api/photos?limit=${PHOTO_PAGE_SIZE}&offset=${offset}`)
        .then((res) => res.json())
        .catch(() => null);
      const items: Photo[] = Array.isArray(data?.items) ? data.items : [];
      setPhotos((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...items.filter((p) => !seen.has(p.id))];
      });
      setHasMore(data?.hasMore === true);
      void loadLikes(items.map((p) => p.id));
    },
    [loadLikes]
  );

  useEffect(() => {
    if (seed) {
      void loadLikes(seed.items.map((p) => p.id));
      return;
    }
    void loadPage(0).finally(() => setLoading(false));
  }, [seed, loadPage, loadLikes]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      await loadPage(photos.length);
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, loadPage, photos.length]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { rootMargin: "1200px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMore, loading]);

  const openLightbox = useCallback((index: number) => setLightboxIndex(index), []);
  const closeLightbox = useCallback(() => setLightboxIndex(null), []);

  const goPrev = useCallback(() => {
    if (lightboxIndex === null) return;
    setLightboxIndex(lightboxIndex === 0 ? photos.length - 1 : lightboxIndex - 1);
  }, [lightboxIndex, photos.length]);

  const goNext = useCallback(() => {
    if (lightboxIndex === null) return;
    setLightboxIndex(lightboxIndex === photos.length - 1 ? 0 : lightboxIndex + 1);
  }, [lightboxIndex, photos.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex, closeLightbox, goPrev, goNext]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [lightboxIndex]);

  if (loading) {
    return (
      <div className="site-container mx-auto py-20 flex flex-col items-center gap-4 text-muted">
        <div className="w-10 h-10 border-2 border-current border-t-transparent animate-spin" />
        <span className="tabular-nums">{t("gallery.loading")}</span>
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <div className="site-container mx-auto py-20 text-center">
        <p className="text-muted text-lg mb-2">{t("gallery.empty")}</p>
        <p className="text-muted/80 text-base">{t("gallery.emptyHint")}</p>
      </div>
    );
  }

  const current = lightboxIndex !== null ? photos[lightboxIndex] : null;

  return (
    <>
      <section className="site-container mx-auto asymmetric-grid">
        {photos.map((p, i) => {
          const layout = layoutForIndex(i);
          const dateLabel = new Date(p.createdAt).toLocaleDateString(dateLocale, {
            year: "numeric",
            month: "short",
            timeZone,
          });

          return (
            <ScrollReveal
              key={p.id}
              immediate={i < IMMEDIATE_COUNT}
              delayMs={(i % 5) * 60}
              className={`${layout.cols} mb-12 md:mb-16 relative group cursor-pointer ${
                layout.offset ? "md:mt-[var(--asymmetric-offset)]" : ""
              }`}
            >
              <button
                type="button"
                onClick={() => openLightbox(i)}
                className="w-full text-left"
              >
                <div
                  className={`overflow-hidden bg-surface relative image-hover-zoom ${layout.aspect} ${
                    layout.bordered ? "border border-border p-2" : ""
                  }`}
                >
                  <PhotoImage
                    src={p.filename}
                    alt={p.caption || t("gallery.photoAlt")}
                    fill
                    className="object-cover transition-transform duration-700"
                    sizes={sizesForColumns(layout.cols)}
                    priority={i < IMMEDIATE_COUNT}
                  />
                  {layout.overlay && (
                    <div className="gallery-item-overlay text-white">
                      <div>
                        <p className="section-label !text-white/90 mb-2">{dateLabel}</p>
                        {p.caption && (
                          <h3 className="type-headline-sm !text-white">{p.caption}</h3>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {layout.captionBelow && (
                  <div className="mt-4">
                    <p className="section-label">{dateLabel}</p>
                    {p.caption && (
                      <h3 className="type-headline-sm text-fg mt-1">{p.caption}</h3>
                    )}
                  </div>
                )}
              </button>
              <div
                className="mt-4"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <LikeButton
                  targetType="photo"
                  targetId={p.id}
                  initialCount={likeCounts[p.id]}
                  initialLiked={likedIds.has(p.id)}
                  skipFetch
                />
              </div>
            </ScrollReveal>
          );
        })}
      </section>
      <div ref={sentinel} aria-hidden />
      {loadingMore && (
        <div className="site-container mx-auto py-12 text-center text-muted tabular-nums">
          {t("gallery.loading")}
        </div>
      )}

      {current &&
        lightboxIndex !== null &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("gallery.viewFullScreen")}
            className="fixed inset-0 z-[9999] flex flex-col bg-black"
            onClick={(e) => e.target === e.currentTarget && closeLightbox()}
          >
            <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
              <a
                href={current.filename}
                download={current.filename.split("/").pop() || "photo.jpg"}
                className="w-10 h-10 bg-white/10 text-white hover:bg-white/20 flex items-center justify-center text-lg transition-colors"
                aria-label={t("gallery.download")}
              >
                ↓
              </a>
              <button
                type="button"
                onClick={closeLightbox}
                className="w-10 h-10 bg-white/10 text-white hover:bg-white/20 flex items-center justify-center text-xl transition-colors"
                aria-label={t("gallery.close")}
              >
                ×
              </button>
            </div>

            <div className="flex-1 flex items-center justify-center p-4 min-h-0">
              <div
                className="relative w-full h-full max-w-5xl max-h-[85vh]"
                onClick={(e) => e.stopPropagation()}
              >
                <PhotoImage
                  src={current.filename}
                  alt={current.caption || t("gallery.photoAlt")}
                  fill
                  className="object-contain"
                  sizes="100vw"
                  priority
                />
              </div>
            </div>

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 bg-white/10 text-white hover:bg-white/20 text-2xl"
                  aria-label={t("gallery.prev")}
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 bg-white/10 text-white hover:bg-white/20 text-2xl"
                  aria-label={t("gallery.next")}
                >
                  ›
                </button>
              </>
            )}

            <div className="p-4 text-center text-white/90 shrink-0 space-y-4">
              {current.caption && (
                <p className="text-base sm:text-lg mb-1 max-w-2xl mx-auto">{current.caption}</p>
              )}
              <div className="flex justify-center" onClick={(e) => e.stopPropagation()}>
                <LikeButton
                  key={current.id}
                  targetType="photo"
                  targetId={current.id}
                  initialCount={likeCounts[current.id]}
                  initialLiked={likedIds.has(current.id)}
                  skipFetch
                  variant="onDark"
                />
              </div>
              <p className="text-sm text-white/60">
                {t("gallery.photoCount")
                  .replace("{current}", String(lightboxIndex + 1))
                  .replace("{total}", String(photos.length))}
              </p>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
