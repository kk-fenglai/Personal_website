"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/contexts/LocaleContext";
import { McpConnectionsAdmin } from "./McpConnectionsAdmin";

type KeySummary = {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};

type CopyTarget = "url" | "key";

export function McpKeysAdmin() {
  const { t, dateLocale } = useLocale();
  const [keys, setKeys] = useState<KeySummary[] | null>(null);
  const [name, setName] = useState("");
  const [created, setCreated] = useState<{ key: string; name: string } | null>(null);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [connectorUrl, setConnectorUrl] = useState("");

  useEffect(() => {
    setConnectorUrl(`${window.location.origin}/api/mcp`);
    void fetch("/api/mcp-keys")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: unknown) => setKeys(Array.isArray(data) ? (data as KeySummary[]) : []))
      .catch(() => setKeys([]));
  }, []);

  const copy = async (text: string, target: CopyTarget) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(target);
      setTimeout(() => setCopied((current) => (current === target ? null : current)), 2000);
    } catch {
      setError(t("admin.mcpKeys.copyFailed"));
    }
  };

  const create = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/mcp-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? t("common.errorNetwork"));
        return;
      }
      const { key, apiKey } = data as { key: string; apiKey: KeySummary };
      setCreated({ key, name: apiKey.name });
      setKeys((current) => [apiKey, ...(current ?? [])]);
      setName("");
    } catch {
      setError(t("common.errorNetwork"));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (key: KeySummary) => {
    if (!window.confirm(t("admin.mcpKeys.revokeConfirm", { name: key.name }))) return;
    setError("");
    const res = await fetch(`/api/mcp-keys/${key.id}`, { method: "DELETE" }).catch(() => null);
    if (!res || (!res.ok && res.status !== 404)) {
      setError(t("common.errorNetwork"));
      return;
    }
    setKeys((current) => (current ?? []).filter((k) => k.id !== key.id));
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="card p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-fg">{t("admin.mcpKeys.heading")}</h2>
          <p className="type-caption mt-1">{t("admin.mcpKeys.intro")}</p>
        </div>
        <div>
          <span className="block section-label mb-2">{t("admin.mcpKeys.connectorUrl")}</span>
          <div className="flex flex-wrap items-center gap-3">
            <code className="form-control w-auto flex-1 min-w-[220px] break-all">{connectorUrl}</code>
            <button
              type="button"
              className="button-secondary"
              disabled={!connectorUrl}
              onClick={() => void copy(connectorUrl, "url")}
            >
              {copied === "url" ? t("admin.mcpKeys.copied") : t("admin.mcpKeys.copy")}
            </button>
          </div>
        </div>
        <ul className="type-caption space-y-2">
          <li>{t("admin.mcpKeys.chatgptHint")}</li>
          <li>{t("admin.mcpKeys.museHint")}</li>
          <li>{t("admin.mcpKeys.claudeHint")}</li>
        </ul>
      </div>

      <McpConnectionsAdmin />

      {created && (
        <div
          role="alert"
          className="card p-5 sm:p-6 space-y-4 border-2 border-[var(--accent)] hover:border-[var(--accent)]"
        >
          <h3 className="font-semibold text-fg">
            {t("admin.mcpKeys.createdHeading", { name: created.name })}
          </h3>
          <p className="text-base font-medium danger-text">{t("admin.mcpKeys.onceWarning")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <code
              data-testid="mcp-key-plaintext"
              className="form-control w-auto flex-1 min-w-[220px] break-all select-all"
            >
              {created.key}
            </code>
            <button type="button" className="button-secondary" onClick={() => void copy(created.key, "key")}>
              {copied === "key" ? t("admin.mcpKeys.copied") : t("admin.mcpKeys.copy")}
            </button>
          </div>
          <button
            type="button"
            className="button-primary px-5 py-2.5 text-base font-medium"
            onClick={() => {
              setCreated(null);
              setCopied(null);
            }}
          >
            {t("admin.mcpKeys.dismiss")}
          </button>
        </div>
      )}

      <div className="card p-5 sm:p-6 space-y-4">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <div className="flex-1 min-w-[220px]">
            <label htmlFor="mcp-key-name" className="block section-label mb-2">
              {t("admin.mcpKeys.name")}
            </label>
            <input
              id="mcp-key-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="form-control"
              maxLength={64}
              placeholder={t("admin.mcpKeys.namePlaceholder")}
            />
          </div>
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="button-primary px-5 py-2.5 text-base font-medium disabled:opacity-50"
          >
            {busy ? t("admin.mcpKeys.creating") : t("admin.mcpKeys.create")}
          </button>
        </form>
        {error && <p className="text-base danger-text">{error}</p>}

        {keys === null ? (
          <p className="text-muted">{t("thoughts.loading")}</p>
        ) : keys.length === 0 ? (
          <p className="text-muted">{t("admin.mcpKeys.empty")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {keys.map((key) => (
              <li key={key.id} className="py-4 flex flex-wrap items-center gap-4">
                <div className="flex-1 min-w-[200px] space-y-1">
                  <p className="font-medium text-fg break-words">
                    {key.name}
                    <code className="ml-2 type-caption">{key.prefix}…</code>
                  </p>
                  <p className="type-caption">
                    {t("admin.mcpKeys.createdAt", {
                      time: new Date(key.createdAt).toLocaleString(dateLocale),
                    })}
                    {" · "}
                    {key.lastUsedAt
                      ? t("admin.mcpKeys.lastUsed", {
                          time: new Date(key.lastUsedAt).toLocaleString(dateLocale),
                        })
                      : t("admin.mcpKeys.neverUsed")}
                  </p>
                </div>
                <button type="button" className="button-secondary danger-text" onClick={() => void revoke(key)}>
                  {t("admin.mcpKeys.revoke")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
