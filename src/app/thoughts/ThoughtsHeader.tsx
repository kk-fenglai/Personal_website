"use client";

import { useLocale } from "@/contexts/LocaleContext";

export function ThoughtsHeader() {
  const { t } = useLocale();
  return (
    <header className="mb-16 md:mb-24">
      <p className="section-label mb-4 tracking-widest">{t("thoughts.streamLabel")}</p>
      <h1 className="type-display-lg text-fg">{t("thoughts.subtitle")}</h1>
      <p className="type-body-lg text-muted mt-6 reading">{t("thoughts.cardDesc")}</p>
      <div className="stitch-gold-line mt-8" />
    </header>
  );
}

export function ThoughtsLoading() {
  const { t } = useLocale();
  return <div className="py-20 section-label text-muted">{t("thoughts.loading")}</div>;
}
