"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  getDesktopBridge,
  isDesktopLocalNote,
  type DesktopLocalNote,
} from "@/lib/desktop-bridge";

const BRIDGE_UNAVAILABLE =
  "Local notes are available only when this page is opened in the NoteBooks desktop app.";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The desktop app could not access local notes.";
}

async function fetchLocalNotes(): Promise<DesktopLocalNote[]> {
  const bridge = getDesktopBridge();
  if (!bridge) throw new Error(BRIDGE_UNAVAILABLE);
  const result: unknown = await bridge.listLocalNotes();
  if (!Array.isArray(result) || !result.every(isDesktopLocalNote)) {
    throw new Error("The desktop app returned an invalid local notes list.");
  }
  return result;
}

export function LocalNotesClient() {
  const [notes, setNotes] = useState<DesktopLocalNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState("");

  const refreshNotes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setNotes(await fetchLocalNotes());
    } catch (loadError) {
      setNotes([]);
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchLocalNotes()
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
  }, []);

  const chooseNotes = async () => {
    setChoosing(true);
    setError("");
    try {
      const bridge = getDesktopBridge();
      if (!bridge) throw new Error(BRIDGE_UNAVAILABLE);
      await bridge.chooseLocalNotes();
      await refreshNotes();
    } catch (chooseError) {
      setError(errorMessage(chooseError));
    } finally {
      setChoosing(false);
    }
  };

  return (
    <section aria-labelledby="local-notes-heading">
      <div className="library-toolbar">
        <h2 id="local-notes-heading">On this device</h2>
        <div className="library-controls">
          <button type="button" onClick={() => void chooseNotes()} disabled={choosing || loading}>
            {choosing ? "Choosing…" : "Choose notes folder"}
          </button>
          <button type="button" onClick={() => void refreshNotes()} disabled={loading || choosing}>
            Refresh
          </button>
        </div>
      </div>

      {error && <p className="library-message library-error" role="alert">{error}</p>}
      {loading ? (
        <p className="library-message" role="status">Loading local notes…</p>
      ) : notes.length > 0 ? (
        <ul aria-label="Local Markdown notes">
          {notes.map((note) => {
            const query = new URLSearchParams({
              source: "local",
              id: note.id,
              path: note.path,
              returnTo: "/local",
            });
            return (
              <li key={note.id}>
                <Link href={`/read?${query.toString()}`}>
                  {note.title?.trim() || note.path.split("/").at(-1) || note.path}
                </Link>
                <span> — {note.path}</span>
              </li>
            );
          })}
        </ul>
      ) : !error ? (
        <p className="library-message">
          No local notes yet. Choose a folder containing Markdown or MDX files to get started.
        </p>
      ) : null}
    </section>
  );
}
