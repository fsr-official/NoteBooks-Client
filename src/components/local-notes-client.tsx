"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  getDesktopBridge,
  isDesktopLocalNote,
  isLocalRootEntry,
  isValidLocalNotePath,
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

function directoryPath(rootName: string, ...segments: string[]): string {
  return [rootName, ...segments].filter(Boolean).join("/");
}

export function LocalNotesClient() {
  const [notes, setNotes] = useState<DesktopLocalNote[]>([]);
  const [roots, setRoots] = useState<Array<{ name: string; target: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentDirectory, setCurrentDirectory] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [creatingPath, setCreatingPath] = useState("");
  const [creatingContent, setCreatingContent] = useState("");
  const [removingPath, setRemovingPath] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [notesResult, rootsResult] = await Promise.all([
        fetchLocalNotes(),
        fetchLocalRoots(),
      ]);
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

  const bridge = getDesktopBridge();
  const bridgeUnavailable = !bridge;

  const addNotesFolder = useCallback(async () => {
    if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
    await bridge!.chooseLocalNotes();
    await refresh();
  }, [bridge, bridgeUnavailable, refresh]);

  const removeRoot = useCallback(
    async (name: string) => {
      if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
      await bridge!.removeLocalRoot(name);
      await refresh();
    },
    [bridge, bridgeUnavailable, refresh],
  );

  const goToDirectory = useCallback((directory: string) => {
    setCurrentDirectory(directory);
  }, []);

  const goToRoot = useCallback(() => {
    setCurrentDirectory("");
  }, []);

  const startEdit = useCallback((note: DesktopLocalNote) => {
    setEditingId(note.id);
    setEditContent("");
    void bridge!.readLocalNote(note.id).then((loaded) => {
      setEditContent(loaded.content);
    });
  }, [bridge]);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditContent("");
  }, []);

  const saveEdit = useCallback(async () => {
    if (!editingId) return;
    if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
    setSaving(true);
    try {
      await bridge!.writeLocalNote(editingId, editContent);
      setEditingId(null);
      setEditContent("");
      await refresh();
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }, [bridge, bridgeUnavailable, editingId, editContent, refresh]);

  const createFile = useCallback(async () => {
    if (!isValidLocalNotePath(creatingPath)) {
      setError("Enter a valid Markdown path, e.g. My folder/Note.md");
      return;
    }
    if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
    setSaving(true);
    try {
      await bridge!.createLocalNote(creatingPath, creatingContent);
      setCreating(false);
      setCreatingPath("");
      setCreatingContent("");
      await refresh();
    } catch (createError) {
      setError(errorMessage(createError));
    } finally {
      setSaving(false);
    }
  }, [bridge, bridgeUnavailable, creatingPath, creatingContent, refresh]);

  const removeFile = useCallback(
    async (path: string) => {
      if (!window.confirm(`Remove “${path.split("/").at(-1)}”?`)) return;
      if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
      setRemovingPath(path);
      setError("");
      try {
        await bridge!.removeLocalNote(path);
        await refresh();
      } catch (removeError) {
        setError(errorMessage(removeError));
      } finally {
        setRemovingPath(null);
      }
    },
    [bridge, bridgeUnavailable, refresh],
  );

  // --- directory browsing ---

  // Notes directly inside the current directory (not nested deeper).
  const directoryNotes = useCallback((): DesktopLocalNote[] => {
    const prefix = currentDirectory ? currentDirectory + "/" : "";
    return notes.filter((note) => {
      if (!note.path.startsWith(prefix)) return false;
      const rest = note.path.slice(prefix.length);
      return rest.indexOf("/") === -1;
    });
  }, [notes, currentDirectory]);

  // Immediate subfolder names inside the current directory.
  const directoryFolders = useCallback((): string[] => {
    const prefix = currentDirectory ? currentDirectory + "/" : "";
    const folders = new Set<string>();
    for (const note of notes) {
      if (!note.path.startsWith(prefix)) continue;
      const rest = note.path.slice(prefix.length);
      const slash = rest.indexOf("/");
      if (slash !== -1) folders.add(rest.slice(0, slash));
    }
    return Array.from(folders).sort();
  }, [notes, currentDirectory]);

  // Breadcrumb segments for the current directory.
  const breadcrumbs = useCallback((): Array<{ label: string; path: string }> => {
    if (!currentDirectory) return [];
    const segments = currentDirectory.split("/");
    const crumbs: Array<{ label: string; path: string }> = [];
    let acc = "";
    for (let i = 0; i < segments.length; i += 1) {
      acc = acc ? `${acc}/${segments[i]}` : segments[i];
      crumbs.push({ label: segments[i], path: acc });
    }
    return crumbs;
  }, [currentDirectory]);

  const currentDirectoryLabel = currentDirectory
    ? currentDirectory.split("/").at(-1) ?? ""
    : "";

  const readHref = useCallback(
    (note: DesktopLocalNote) => {
      const query = new URLSearchParams({
        source: "local",
        id: note.id,
        path: note.path,
        returnTo: "/local",
      });
      return `/read?${query.toString()}`;
    },
    [],
  );

  const editingNote = editingId ? notes.find((note) => note.id === editingId) : null;

  return (
    <section aria-labelledby="local-notes-heading">
      <div className="library-toolbar">
        <h2 id="local-notes-heading">On this device</h2>
        <div className="library-controls">
          <button
            type="button"
            onClick={() => void addNotesFolder()}
            disabled={loading || creating || saving || bridgeUnavailable}
          >
            {loading ? "Loading…" : "Add notes folder"}
          </button>
          <button
            type="button"
            onClick={() => void setCreating(true)}
            disabled={loading || creating || saving || bridgeUnavailable}
          >
            {creating ? "Creating…" : "Add new file"}
          </button>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading || creating || saving}
          >
            Refresh
          </button>
        </div>
      </div>

      {error && <p className="library-message library-error" role="alert">{error}</p>}

      {currentDirectory && (
        <nav className="explorer-breadcrumbs" aria-label="Folder path">
          <button type="button" onClick={goToRoot}>
            All folders
          </button>
          <span aria-hidden="true">/</span>
          {breadcrumbs().map((crumb, index, segments) => (
            <span className="breadcrumb-segment" key={crumb.path}>
              <span aria-hidden="true">/</span>
              <button
                type="button"
                aria-current={index === segments.length - 1 ? "location" : undefined}
                onClick={() => {
                  const parentSegments = segments.slice(0, index).map((s) => s.path);
                  setCurrentDirectory(parentSegments.join("/") || "");
                }}
              >
                {crumb.label}
              </button>
            </span>
          ))}
        </nav>
      )}

      <div className="library-roots">
        <h3 id="local-roots-heading">Tracked folders</h3>
        <p>NoteBooks keeps links to your selected folders here.</p>
        <ul aria-labelledby="local-roots-heading">
          {roots.length === 0 ? (
            <li>No folders tracked yet. Add a folder to surface its Markdown notes.</li>
          ) : (
            roots.map((root) => (
              <li key={root.name} style={{ marginBottom: 6 }}>
                <span className="library-root-target">{root.name}</span>
                <span style={{ color: "var(--muted)", fontSize: 12, marginLeft: 8 }}>{root.target}</span>
                <button
                  type="button"
                  onClick={() => void removeRoot(root.name)}
                  disabled={loading || saving || bridgeUnavailable}
                  style={{ marginLeft: 10 }}
                >
                  Remove
                </button>
              </li>
            ))
          )}
        </ul>
      </div>

      {loading ? (
        <p className="library-message" role="status">Loading local notes…</p>
      ) : (
        <div style={{ marginTop: 10 }}>
          <div className="repository-heading">
            <span className="repo-mark repository-bullet" aria-hidden="true">•</span>
            <span>
              <strong>
                {currentDirectoryLabel || currentDirectory ? currentDirectoryLabel : "Notes"}
              </strong>
            </span>
            <span className="repo-count">
              {directoryFolders().length + directoryNotes().length} items
            </span>
          </div>
          <div className="file-list">
            {directoryFolders().map((folder) => {
              const folderPath = directoryPath(currentDirectory, folder);
              return (
                <button
                  className="folder-row"
                  key={`directory:${folderPath}`}
                  type="button"
                  onClick={() => void goToDirectory(folderPath)}
                >
                  <span className="folder-icon" aria-hidden="true">▰</span>
                  <span className="folder-name">{folder}</span>
                  <span className="file-open">›</span>
                </button>
              );
            })}
            {directoryNotes().map((note) => (
              <button
                className={`file-row file-row-md ${editingId === note.id ? "file-selected" : ""}`}
                key={note.path}
                type="button"
                title="Click to preview · Double-click to read"
                onClick={(event) => {
                  event.stopPropagation();
                  startEdit(note);
                }}
              >
                <span className="file-type file-type-md" title="Markdown">MD</span>
                <span className="file-name">{note.title || note.path.split("/").at(-1) || note.path}</span>
                <span className="file-open">›</span>
              </button>
            ))}
            {directoryFolders().length === 0 && directoryNotes().length === 0 && (
              <p className="folder-empty">
                {currentDirectory ? "This folder is empty." : "No notes yet."}
              </p>
            )}
          </div>
        </div>
      )}

      {creating && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            alignItems: "start",
            maxWidth: 460,
            margin: "0 0 12px 0",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: 12,
            background: "var(--soft)",
          }}
        >
          <label
            style={{
              font: "11px var(--font-dm-mono), monospace",
              color: "var(--muted)",
              display: "flex",
              flexDirection: "column",
              gap: 4,
              textTransform: "uppercase",
              letterSpacing: ".08em",
            }}
          >
            New note path
            <input
              style={{
                width: "100%",
                padding: "6px 8px",
                border: "1px solid var(--border)",
                borderRadius: 6,
                background: "var(--surface)",
                color: "var(--text)",
                font: "13px var(--font-dm-sans), sans-serif",
              }}
              value={creatingPath}
              onChange={(event) => setCreatingPath(event.target.value)}
              placeholder={`e.g. ${currentDirectory ? currentDirectory + "/" : ""}Note.md`}
              aria-label="New note path"
              autoFocus
            />
          </label>
          <label
            style={{
              font: "11px var(--font-dm-mono), monospace",
              color: "var(--muted)",
              display: "flex",
              flexDirection: "column",
              gap: 4,
              marginTop: 6,
              textTransform: "uppercase",
              letterSpacing: ".08em",
            }}
          >
            Content
            <textarea
              style={{
                width: "100%",
                height: 120,
                padding: "6px 8px",
                border: "1px solid var(--border)",
                borderRadius: 6,
                background: "var(--surface)",
                color: "var(--text)",
                font: "13px var(--font-dm-sans), sans-serif",
                fontFamily: "var(--font-dm-mono), monospace",
              }}
              value={creatingContent}
              onChange={(event) => setCreatingContent(event.target.value)}
              placeholder="Start writing…"
              aria-label="Note content"
            />
          </label>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="button" onClick={createFile} disabled={saving || !creatingPath.trim()}>
              {saving ? "Creating…" : "Create file"}
            </button>
            <button type="button" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        </div>
      )}

      {editingNote && (
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: 12,
            marginTop: 10,
            display: "flex",
            flexDirection: "column",
            gap: 8,
            maxWidth: 740,
            background: "var(--soft)",
          }}
        >
          <div
            style={{
              font: "600 12px var(--font-dm-mono), monospace",
              color: "var(--muted)",
              textTransform: "uppercase",
              letterSpacing: ".08em",
            }}
          >
            {editingNote.path}
          </div>
          <textarea
            style={{
              width: "100%",
              height: 240,
              fontFamily: "var(--font-dm-mono), monospace",
              fontSize: 13,
              padding: 8,
              border: "1px solid var(--border)",
              borderRadius: 6,
              background: "var(--surface)",
              color: "var(--text)",
            }}
            value={editContent}
            onChange={(event) => setEditContent(event.target.value)}
            aria-label="Edit note content"
          />
          <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
            <button type="button" onClick={saveEdit} disabled={saving || !editingId}>
              {saving ? "Saving…" : "Save changes"}
            </button>
            <button type="button" onClick={cancelEdit}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
