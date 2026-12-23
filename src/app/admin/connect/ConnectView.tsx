"use client";

import { useState } from "react";
import { useLocale } from "@/contexts/LocaleContext";
import { LoginForm } from "../LoginForm";

const CARD = "admin-login-card card max-w-md mx-auto space-y-6";

export function ConnectInvalid() {
  const { t } = useLocale();
  return (
    <div className={CARD}>
      <h1 className="text-2xl font-semibold text-fg">{t("connect.invalidTitle")}</h1>
      <p className="text-muted">{t("connect.invalidBody")}</p>
    </div>
  );
}

export function ConnectView({
  clientName,
  redirectHost,
  query,
  initialIsAdmin,
}: {
  clientName: string;
  redirectHost: string;
  query: string;
  initialIsAdmin: boolean;
}) {
  const { t } = useLocale();
  const [isAdmin, setIsAdmin] = useState(initialIsAdmin);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const decide = async (approve: boolean) => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/oauth/authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, approve }),
      });
      if (res.ok) {
        const { redirectTo } = (await res.json()) as { redirectTo: string };
        window.location.assign(redirectTo);
        return;
      }
      if (res.status === 401) setIsAdmin(false);
      else setError(t("connect.failed"));
    } catch {
      setError(t("common.errorNetwork"));
    }
    setBusy(false);
  };

  return (
    <div className={CARD}>
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold text-fg break-words">
          {t("connect.title", { name: clientName })}
        </h1>
        <p className="text-muted">{t("connect.permissions")}</p>
        <p className="text-fg">
          {t("connect.returnTo")} <strong className="break-all">{redirectHost}</strong>
        </p>
        <p className="type-caption">{t("connect.warning")}</p>
      </div>
      {isAdmin ? (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            className="button-primary px-5 py-2.5 text-base font-medium disabled:opacity-50"
            onClick={() => void decide(true)}
          >
            {t("connect.allow")}
          </button>
          <button type="button" disabled={busy} className="button-secondary" onClick={() => void decide(false)}>
            {t("connect.deny")}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-fg">{t("connect.loginFirst")}</p>
          <LoginForm onSuccess={() => setIsAdmin(true)} />
        </div>
      )}
      {error && <p className="text-base danger-text">{error}</p>}
    </div>
  );
}
