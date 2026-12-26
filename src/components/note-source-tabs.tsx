"use client";

import { useCallback, type ReactNode } from "react";

type NoteSource = "local" | "remote";

interface NoteSourceTabsProps {
  activeSource: NoteSource;
  onChange: (source: NoteSource) => void;
}

const LOCAL_ICON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 14v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6" />
    <path d="M3 10h18" />
    <rect width="4" height="4" x="16" y="14" rx="1" ry="1" />
    <rect width="4" height="4" x="4" y="14" rx="1" ry="1" />
  </svg>
);

const REMOTE_ICON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 10h-4l-4-4h3a2 2 0 0 1 2 2v2z" />
    <path d="M21 12a9 9 0 0 1-9 9 9 9 0 0 1-9-9" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const SOURCES: { id: NoteSource; label: string; icon: ReactNode }[] = [
  { id: "local", label: "Local", icon: LOCAL_ICON },
  { id: "remote", label: "Remote", icon: REMOTE_ICON },
];

export function NoteSourceTabs({ activeSource, onChange }: NoteSourceTabsProps) {
  const handleSelect = useCallback(
    (id: NoteSource) => {
      onChange(id);
    },
    [onChange],
  );

  return (
    <div className="local-source-tabs" role="tablist" aria-label="Note source">
      <div className="local-source-tabs-list" style={{ display: "flex", gap: 0 }}>
        {SOURCES.map((source) => {
          const isActive = activeSource === source.id;
          return (
            <button
              key={source.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`notebooks-source-${source.id}`}
              className={`local-source-tab ${isActive ? "is-active" : ""}`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 12px",
                border: "0",
                borderBottom: "2px solid transparent",
                background: "transparent",
                color: isActive ? "var(--accent)" : "var(--muted)",
                fontSize: "13px",
                fontWeight: "600",
                fontFamily: "var(--font-dm-sans), sans-serif",
                cursor: "pointer",
                minHeight: 36,
                borderRadius: "0",
              }}
              onClick={() => void handleSelect(source.id)}
            >
              <span
                className="local-source-tab-icon"
                style={{ width: 16, height: 16, flexShrink: 0 }}
              >
                {source.icon}
              </span>
              <span>{source.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
