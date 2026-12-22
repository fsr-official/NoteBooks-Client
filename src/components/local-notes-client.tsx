"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  getDesktopBridge,
  isDesktopLocalNote,
  isLocalRootEntry,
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

async function fetchLocalRoots(): Promise<Array<{ name: string; target: string }>> {
  const bridge = getDesktopBridge();
  if (!bridge) throw new Error(BRIDGE_UNAVAILABLE);
  const result: unknown = await bridge.listLocalRoots();
  if (!Array.isArray(result) || !result.every(isLocalRootEntry)) {
    throw new Error("The desktop app returned an invalid local folders list.");
  }
  return result;
}

export function LocalNotesClient() {
  const [notes, setNotes] = useState<DesktopLocalNote[]>([]);
  const [roots, setRoots] = useState<Array<{ name: string; target: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [choosing, setChoosing] = useState(false);
  const [removing, setRemoving] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [notesResult, rootsResult] = await Promise.all([fetchLocalNotes(), fetchLocalRoots()]);
      if (notesResult) setNotes(notesResult);
      if (rootsResult) setRoots(rootsResult);
    } catch (loadError) {
      setNotes([]);
      setRoots([]);
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void refresh()
      .then(() => {
        if (active) setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [refresh]);

  const addNotesFolder = async () => {
    setChoosing(true);
    setError("");
    try {
      const bridge = getDesktopBridge();
      if (!bridge) throw new Error(BRIDGE_UNAVAILABLE);
      await bridge.chooseLocalNotes();
      await refresh();
    } catch (chooseError) {
      setError(errorMessage(chooseError));
    } finally {
      setChoosing(false);
    }
  };

  const removeRoot = async (name: string) => {
    setRemoving(name);
    setError("");
    try {
      const bridge = getDesktopBridge();
      if (!bridge) throw new Error(BRIDGE_UNAVAILABLE);
      await bridge.removeLocalRoot(name);
      await refresh();
    } catch (removeError) {
      setError(errorMessage(removeError));
    } finally {
      setRemoving("");
    }
  };

  return (
    <section aria-labelledby="local-notes-heading">
      <div className="library-toolbar">
        <h2 id="local-notes-heading">On this device</h2>
        <div className="library-controls">
          <button type="button" onClick={() => void addNotesFolder()} disabled={choosing || loading}>
            {choosing ? "Choosing…" : "Add notes folder"}
          </button>
          <button type="button" onClick={() => void refresh()} disabled={loading || choosing}>
            Refresh
          </button>
        </div>
      </div>

      {error && <p className="library-message library-error" role="alert">{error}</p>}

      <div className="library-roots">
        <h3 id="local-roots-heading">Tracked folders</h3>
        <p>NoteBooks keeps links to your selected folders here.</p>
        <ul aria-labelledby="local-roots-heading">
          {roots.length === 0 ? (
            <li>No folders tracked yet. Add a folder to surface its Markdown notes.</li>
          ) : (
            roots.map((root) => (
              <li key={root.name}>
                {root.name}
                <span className="library-root-target"> — {root.target}</span>
                <button
                  type="button"
                  onClick={() => void removeRoot(root.name)}
                  disabled={removing === root.name}
                >
                  {removing === root.name ? "Removing…" : "Remove"}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>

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
          No local notes yet. Add a folder containing Markdown or MDX files to get started.
        </p>
      ) : null}
    </section>
  );
}
