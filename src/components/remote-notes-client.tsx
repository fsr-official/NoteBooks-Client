"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  getDesktopBridge,
} from "@/lib/desktop-bridge";

const BRIDGE_UNAVAILABLE =
  "Remote notes are available only when this page is opened in the NoteBooks desktop app.";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The desktop app could not access remote notes.";
}

interface RemoteNoteIdentity {
  owner: string;
  repo: string;
  path: string;
}

function isRemoteNoteIdentity(value: unknown): value is RemoteNoteIdentity {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.owner === "string"
    && record.owner.length > 0
    && typeof record.repo === "string"
    && record.repo.length > 0
    && typeof record.path === "string"
    && record.path.length > 0
    && !record.path.startsWith("/")
  );
}

async function fetchRemoteNotes(): Promise<RemoteNoteIdentity[]> {
  const bridge = getDesktopBridge();
  if (!bridge) throw new Error(BRIDGE_UNAVAILABLE);
  const result: unknown = await bridge.listRemoteNotes();
  if (!Array.isArray(result) || !result.every(isRemoteNoteIdentity)) {
    throw new Error("The desktop app returned an invalid remote notes list.");
  }
  return result;
}

export function RemoteNotesClient() {
  const [notes, setNotes] = useState<RemoteNoteIdentity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshNotes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setNotes(await fetchRemoteNotes());
    } catch (loadError) {
      setNotes([]);
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchRemoteNotes()
      .then((result) => {
        if (active) setNotes(result);
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [refreshNotes]);

  return (
    <section aria-labelledby="remote-notes-heading">
      <div className="library-toolbar">
        <h2 id="remote-notes-heading">Remote library</h2>
        <div className="library-controls">
          <button type="button" onClick={() => void refreshNotes()} disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      {error && <p className="library-message library-error" role="alert">{error}</p>}
      {loading ? (
        <p className="library-message" role="status">Loading remote notes…</p>
      ) : notes.length > 0 ? (
        <ul aria-label="Remote Markdown notes">
          {notes.map((note) => {
            const query = new URLSearchParams({
              owner: note.owner,
              repo: note.repo,
              path: note.path,
              returnTo: "/remote",
            });
            return (
              <li key={`${note.owner}/${note.repo}/${note.path}`}>
                <Link href={`/read?${query.toString()}`}>
                  {note.path.split("/").at(-1) || note.path}
                </Link>
                <span> — {note.owner}/{note.repo} › {note.path}</span>
              </li>
            );
          })}
        </ul>
      ) : !error ? (
        <p className="library-message">
          No remote notes yet. Connect a GitHub repository to surface its Markdown notes.
        </p>
      ) : null}
    </section>
  );
}
