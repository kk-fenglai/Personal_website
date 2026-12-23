"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/contexts/LocaleContext";

type Connection = { id: string; name: string; createdAt: string; lastUsedAt: string | null };

export function McpConnectionsAdmin() {
  const { t, dateLocale } = useLocale();
  const [connections, setConnections] = useState<Connection[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/mcp-connections")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: unknown) => setConnections(Array.isArray(data) ? (data as Connection[]) : []))
      .catch(() => setConnections([]));
  }, []);

  const disconnect = async (connection: Connection) => {
    if (!window.confirm(t("admin.mcpConnections.disconnectConfirm", { name: connection.name }))) return;
    setError("");
    const res = await fetch(`/api/mcp-connections/${connection.id}`, { method: "DELETE" }).catch(() => null);
    if (!res || (!res.ok && res.status !== 404)) {
      setError(t("common.errorNetwork"));
      return;
    }
    setConnections((current) => (current ?? []).filter((c) => c.id !== connection.id));
  };

  return (
    <div className="card p-5 sm:p-6 space-y-4">
      <h3 className="font-semibold text-fg">{t("admin.mcpConnections.heading")}</h3>
      {error && <p className="text-base danger-text">{error}</p>}
      {connections === null ? (
        <p className="text-muted">{t("thoughts.loading")}</p>
      ) : connections.length === 0 ? (
        <p className="text-muted">{t("admin.mcpConnections.empty")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {connections.map((connection) => (
            <li key={connection.id} className="py-4 flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[200px] space-y-1">
                <p className="font-medium text-fg break-words">{connection.name}</p>
                <p className="type-caption">
                  {t("admin.mcpConnections.connectedAt", {
                    time: new Date(connection.createdAt).toLocaleString(dateLocale),
                  })}
                  {" · "}
                  {connection.lastUsedAt
                    ? t("admin.mcpKeys.lastUsed", {
                        time: new Date(connection.lastUsedAt).toLocaleString(dateLocale),
                      })
                    : t("admin.mcpKeys.neverUsed")}
                </p>
              </div>
              <button
                type="button"
                className="button-secondary danger-text"
                onClick={() => void disconnect(connection)}
              >
                {t("admin.mcpConnections.disconnect")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
