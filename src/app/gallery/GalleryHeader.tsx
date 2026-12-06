"use client";

import { useLocale } from "@/contexts/LocaleContext";

export function GalleryHeader() {
  const { t } = useLocale();
  return (
    <header className="site-container mx-auto mb-16 md:mb-24 max-w-4xl">
      <span className="section-label mb-6 block tracking-widest">{t("gallery.visualArchive")}</span>
      <h1 className="type-display-lg text-fg leading-tight mb-8">{t("gallery.heroSubtitle")}</h1>
      <div className="stitch-gold-line" />
    </header>
  );
}

export function GalleryLoading() {
  const { t } = useLocale();
  return (
    <div className="site-container mx-auto py-20 flex flex-col items-center gap-4 text-muted">
      <div className="w-10 h-10 border-2 border-current border-t-transparent animate-spin" />
      <span className="tabular-nums">{t("gallery.loading")}</span>
    </div>
  );
}
