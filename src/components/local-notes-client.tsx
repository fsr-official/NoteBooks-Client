"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  const bridge = getDesktopBridge();
  const bridgeUnavailable = !bridge;

  const [notes, setNotes] = useState<DesktopLocalNote[]>([]);
  const [roots, setRoots] = useState<Array<{ name: string; target: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentDirectory, setCurrentDirectory] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [sideWidth, setSideWidth] = useState(280);
  const [collapsed, setCollapsed] = useState(false);

  const [creating, setCreating] = useState(false);
  const [creatingPath, setCreatingPath] = useState("");
  const [creatingContent, setCreatingContent] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [creatingFolderName, setCreatingFolderName] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [originalContent, setOriginalContent] = useState("");
  const [saving, setSaving] = useState(false);

  const [removingPath, setRemovingPath] = useState<string | null>(null);

  const splitterRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [notesResult, rootsResult] = await Promise.all([
        fetchLocalNotes(),
        fetchLocalRoots(),
      ]);
      setNotes(notesResult);
      setRoots(rootsResult);
    } catch (loadError) {
      setNotes([]);
      setRoots([]);
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => refresh());
  }, [refresh]);

  // --- directory browsing ---

  const directoryNotes = useCallback((): DesktopLocalNote[] => {
    const prefix = currentDirectory ? currentDirectory + "/" : "";
    return notes.filter((note) => {
      if (!note.path.startsWith(prefix)) return false;
      const rest = note.path.slice(prefix.length);
      return rest.indexOf("/") === -1;
    });
  }, [notes, currentDirectory]);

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

  const notesInFolder = useCallback(
    (folderPath: string): number => {
      const prefix = folderPath + "/";
      return notes.filter((note) => {
        if (!note.path.startsWith(prefix)) return false;
        const rest = note.path.slice(prefix.length);
        return rest.indexOf("/") === -1;
      }).length;
    },
    [notes]
  );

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

  const currentDirectoryLabel = useMemo(() => {
    if (!currentDirectory) return "All notes";
    return currentDirectory.split("/").at(-1) ?? "";
  }, [currentDirectory]);

  const editingNote = editingId ? notes.find((note) => note.id === editingId) : null;
  const isDirty = useMemo(
    () => !!editingNote && editContent !== originalContent,
    [editingNote, editContent, originalContent]
  );

  // --- actions ---

  const addNotesFolder = useCallback(async () => {
    if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
    await bridge!.chooseLocalNotes();
    await refresh();
  }, [bridge, bridgeUnavailable, refresh]);

  const removeRoot = useCallback(
    async (name: string) => {
      if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
      if (
        !window.confirm(`Stop tracking “${name}”? Its notes will no longer appear here.`)
      ) {
        return;
      }
      await bridge!.removeLocalRoot(name);
      await refresh();
    },
    [bridge, bridgeUnavailable, refresh]
  );

  const goToDirectory = useCallback((directory: string) => {
    setCurrentDirectory(directory);
    setSelectedNoteId(null);
    setEditingId(null);
  }, []);

  const goToRoot = useCallback(() => {
    setCurrentDirectory("");
    setSelectedNoteId(null);
    setEditingId(null);
  }, []);

  const startEdit = useCallback((note: DesktopLocalNote) => {
    setSelectedNoteId(note.id);
    setEditingId(note.id);
    setEditContent("");
    setOriginalContent("");
    void bridge!.readLocalNote(note.id).then((loaded) => {
      setEditContent(loaded.content);
      setOriginalContent(loaded.content);
    });
  }, [bridge]);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setSelectedNoteId(null);
    setEditContent("");
    setOriginalContent("");
  }, []);

  const saveEdit = useCallback(async () => {
    if (!editingId) return;
    if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
    setSaving(true);
    try {
      await bridge!.writeLocalNote(editingId, editContent);
      setEditingId(null);
      setSelectedNoteId(null);
      setEditContent("");
      setOriginalContent("");
      await refresh();
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }, [bridge, bridgeUnavailable, editingId, editContent, refresh]);

  const createFile = useCallback(async () => {
    const fullPath = currentDirectory
      ? `${currentDirectory}/${creatingPath}`
      : creatingPath;
    if (!isValidLocalNotePath(fullPath)) {
      setError("Enter a valid Markdown path, e.g. Notes/Note.md");
      return;
    }
    if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
    setSaving(true);
    try {
      await bridge!.createLocalNote(fullPath, creatingContent);
      setCreating(false);
      setCreatingPath("");
      setCreatingContent("");
      await refresh();
    } catch (createError) {
      setError(errorMessage(createError));
    } finally {
      setSaving(false);
    }
  }, [bridge, bridgeUnavailable, currentDirectory, creatingPath, creatingContent, refresh]);

  const createFolder = useCallback(async () => {
    const fullPath = currentDirectory
      ? `${currentDirectory}/${creatingFolderName}`
      : creatingFolderName;
    const trimmed = fullPath.trim();
    if (!trimmed || /[\\]/.test(fullPath) || /(^|[/])\.\.?([/]|$)/.test(fullPath)) {
      setError("Enter a valid folder name.");
      return;
    }
    if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
    setSaving(true);
    try {
      await bridge!.createLocalFolder(fullPath);
      setCreatingFolder(false);
      setCreatingFolderName("");
      await refresh();
    } catch (createError) {
      setError(errorMessage(createError));
    } finally {
      setSaving(false);
    }
  }, [bridge, bridgeUnavailable, currentDirectory, creatingFolderName, refresh]);

  const removeFile = useCallback(
    async (path: string) => {
      if (!window.confirm(`Remove “${path.split("/").at(-1)}”?`)) return;
      if (bridgeUnavailable) throw new Error(BRIDGE_UNAVAILABLE);
      setRemovingPath(path);
      setError("");
      try {
        await bridge!.removeLocalNote(path);
        if (
          selectedNoteId &&
          notes.find((note) => note.path === path)?.id === selectedNoteId
        ) {
          setSelectedNoteId(null);
          setEditingId(null);
        }
        await refresh();
      } catch (removeError) {
        setError(errorMessage(removeError));
      } finally {
        setRemovingPath(null);
      }
    },
    [bridge, bridgeUnavailable, notes, selectedNoteId, refresh]
  );

  // --- splitter drag ---

  useEffect(() => {
    const el = splitterRef.current;
    if (!el) return undefined;
    let startX = 0;
    let startWidth = 0;
    const onDown = (event: MouseEvent) => {
      startX = event.clientX;
      startWidth = sideWidth;
      el.classList.add("local-splitter--dragging");
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    };
    const onMove = (event: MouseEvent) => {
      const next = Math.max(collapsed ? 56 : 180, Math.min(520, startWidth + event.clientX - startX));
      setSideWidth(next);
    };
    const onUp = () => {
      el.classList.remove("local-splitter--dragging");
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    el.addEventListener("mousedown", onDown);
    return () => {
      el.classList.remove("local-splitter--dragging");
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      el.removeEventListener("mousedown", onDown);
    };
  }, [collapsed, sideWidth]);

  return (
    <section
      className={`local-client${collapsed ? " is-collapsed" : ""}`}
      aria-labelledby="local-notes-heading"
    >
      {error && (
        <div className="local-banner" role="alert">
          <span className="local-banner-message local-banner-message--error">{error}</span>
          <button
            className="local-banner-dismiss"
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {loading ? (
        <p className="local-empty" role="status">Loading local notes…</p>
      ) : (
        <div
          className="local-split-pane"
          style={{ "--local-side-width": `${sideWidth}px` } as unknown as React.CSSProperties}>
          <aside className="local-pane-side" aria-label="Local library">
            <div className="local-side-header">
              <h2 id="local-notes-heading" style={{ margin: 0 }}>
                Local notes
              </h2>
              <button
                className="local-pane-toggle"
                type="button"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!collapsed}
                onClick={() => {
                  setCollapsed((previous) => {
                    const next = !previous;
                    setSideWidth(next ? 56 : 280);
                    return next;
                  });
                }}
              >
                {collapsed ? "▶" : "◀"}
              </button>
            </div>

            <div className="local-toolbar">
              <button
                className="local-btn local-btn--accent"
                type="button"
                onClick={() => void addNotesFolder()}
                disabled={creating || saving || bridgeUnavailable}
              >
                {creating ? "Creating…" : "Add notes folder"}
              </button>
              <button
                className="local-btn"
                type="button"
                onClick={() => void setCreating(true)}
                disabled={creating || saving || bridgeUnavailable}
              >
                New note
              </button>
              <button
                className="local-btn"
                type="button"
                onClick={() => void setCreatingFolder(true)}
                disabled={creating || saving || bridgeUnavailable}
              >
                New folder
              </button>
              <button
                className="local-btn"
                type="button"
                onClick={() => void refresh()}
                disabled={loading || creating || saving}
              >
                Refresh
              </button>
            </div>

            <div className="local-roots" aria-labelledby="local-roots-heading">
              <h3 id="local-roots-heading" style={{ margin: "0 0 8px 0" }}>
                Tracked folders
              </h3>
              <ul className="local-tree">
                {roots.length === 0 ? (
                  <li className="local-tree-empty">
                    No tracked folders yet. Add a folder to surface its Markdown notes.
                  </li>
                ) : (
                  roots.map((root) => (
                    <li key={root.name} className="local-tree-item">
                      <button
                        className="local-root-row"
                        type="button"
                        onClick={() => void goToDirectory(root.name)}
                      >
                        <span className="local-root-row-icon" aria-hidden="true">
                          📂
                        </span>
                        <span className="local-root-row-name">{root.name}</span>
                        <span className="local-root-row-target">{root.target}</span>
                      </button>
                      <div className="local-root-row-actions">
                        <button
                          className="local-root-row-btn local-root-row-btn--danger"
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void removeRoot(root.name);
                          }}
                          disabled={saving || bridgeUnavailable}
                          title="Stop tracking this folder"
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </aside>

          <div
            className="local-splitter"
            ref={splitterRef}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
          />

          <div className="local-content">
            <nav className="local-breadcrumb" aria-label="Folder path">
              <button
                className="local-breadcrumb-link"
                type="button"
                onClick={goToRoot}
              >
                All notes
              </button>
              {breadcrumbs().map((crumb, index, segments) => (
                <span key={crumb.path}>
                  <span className="local-breadcrumb-separator" aria-hidden="true">
                    /
                  </span>
                  {index === segments.length - 1 ? (
                    <span className="local-breadcrumb-current">{crumb.label}</span>
                  ) : (
                    <button
                      className="local-breadcrumb-link"
                      type="button"
                      onClick={() => {
                        const parent = segments
                          .slice(0, index)
                          .map((segment) => segment.path)
                          .join("/") || "";
                        goToDirectory(parent);
                      }}
                    >
                      {crumb.label}
                    </button>
                  )}
                </span>
              ))}
            </nav>

            <h2 style={{ fontSize: "12px", color: "var(--muted)", margin: "0 0 10px 0" }}>
              {currentDirectoryLabel}
              <span
                className="local-tree-note-count"
                style={{ marginLeft: 6 }}
              >
                {directoryFolders().length + directoryNotes().length} items
              </span>
            </h2>

            {creating ? (
              <div className="local-create-form">
                <label
                  className="local-create-bar-label"
                  style={{ display: "block", marginBottom: 4 }}
                >
                  New note path
                </label>
                <input
                  className="local-create-row"
                  type="text"
                  value={creatingPath}
                  onChange={(event) => setCreatingPath(event.target.value)}
                  placeholder={`e.g.${
                    currentDirectory ? ` ${currentDirectory}/` : ""
                  }Note.md`}
                  aria-label="New note path"
                  autoFocus
                />
                <label
                  className="local-create-bar-label"
                  style={{ display: "block", margin: "8px 0 4px 0" }}
                >
                  Content
                </label>
                <textarea
                  className="local-editor-textarea"
                  style={{ minHeight: 140 }}
                  value={creatingContent}
                  onChange={(event) => setCreatingContent(event.target.value)}
                  placeholder="Start writing…"
                  aria-label="Note content"
                />
                <div className="local-create-bar-actions" style={{ marginTop: 6 }}>
                  <button
                    className="local-btn local-btn--accent"
                    type="button"
                    onClick={createFile}
                    disabled={saving || !creatingPath.trim()}
                  >
                    {saving ? "Creating…" : "Create note"}
                  </button>
                  <button
                    className="local-btn"
                    type="button"
                    onClick={() => setCreating(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : creatingFolder ? (
              <div className="local-create-form">
                <label
                  className="local-create-bar-label"
                  style={{ display: "block", marginBottom: 4 }}
                >
                  New folder name
                </label>
                <input
                  className="local-create-row"
                  type="text"
                  value={creatingFolderName}
                  onChange={(event) => setCreatingFolderName(event.target.value)}
                  placeholder={`e.g.${
                    currentDirectory ? ` ${currentDirectory}/` : ""
                  }Projects`}
                  aria-label="New folder name"
                  autoFocus
                />
                <div className="local-create-bar-actions" style={{ marginTop: 8 }}>
                  <button
                    className="local-btn local-btn--accent"
                    type="button"
                    onClick={createFolder}
                    disabled={saving || !creatingFolderName.trim()}
                  >
                    {saving ? "Creating…" : "Create folder"}
                  </button>
                  <button
                    className="local-btn"
                    type="button"
                    onClick={() => setCreatingFolder(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : editingNote ? (
              <div className="local-editor-card">
                <div className="local-editor-header">
                  <div>
                    <div className="local-editor-path" title={editingNote.path}>
                      {editingNote.path}
                    </div>
                    {isDirty && (
                      <span className="local-dirty" aria-label="Unsaved changes">
                        unsaved
                      </span>
                    )}
                  </div>
                  <div className="local-editor-actions">
                    <button
                      className="local-btn"
                      type="button"
                      onClick={cancelEdit}
                      disabled={saving}
                    >
                      Cancel
                    </button>
                    <button
                      className="local-btn local-btn--accent"
                      type="button"
                      onClick={saveEdit}
                      disabled={saving || !isDirty || !editingId}
                    >
                      {saving ? "Saving…" : "Save changes"}
                    </button>
                  </div>
                </div>
                <textarea
                  className="local-editor-textarea"
                  value={editContent}
                  onChange={(event) => setEditContent(event.target.value)}
                  aria-label="Edit note content"
                  spellCheck={false}
                />
                <p className="local-editor-hint">
                  Changes are saved to this device when you save.
                </p>
              </div>
            ) : (
              <ul className="local-tree">
                {directoryFolders().map((folder) => {
                  const folderPath = directoryPath(currentDirectory, folder);
                  return (
                    <li key={folderPath} className="local-tree-item">
                      <button
                        className="local-tree-row"
                        type="button"
                        onClick={() => void goToDirectory(folderPath)}
                      >
                        <span className="local-tree-icon folder" aria-hidden="true">
                          📁
                        </span>
                        <span className="local-tree-name">{folder}</span>
                        <span className="local-tree-note-count">
                          {notesInFolder(folderPath)}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {directoryNotes().map((note) => (
                  <li key={note.path} className="local-tree-item">
                    <button
                      className={`local-tree-row ${
                        selectedNoteId === note.id ? "is-active" : ""
                      }`}
                      type="button"
                      title="Open note"
                      onClick={(event) => {
                        event.stopPropagation();
                        startEdit(note);
                      }}
                    >
                      <span className="local-tree-icon note" aria-hidden="true">
                        📄
                      </span>
                      <span className="local-tree-name">
                        {note.title || note.path.split("/").at(-1) || note.path}
                      </span>
                    </button>
                    <div className="local-tree-actions">
                      <button
                        className="local-tree-btn"
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void removeFile(note.path);
                        }}
                        disabled={removingPath === note.path || saving || bridgeUnavailable}
                        title="Remove note"
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
                {directoryFolders().length === 0 && directoryNotes().length === 0 && (
                  <li className="local-tree-empty">
                    {currentDirectory ? "This folder is empty." : "No notes yet."}
                    {currentDirectory ? (
                      <button
                        className="local-btn"
                        type="button"
                        onClick={() => void setCreating(true)}
                        style={{ marginTop: 8 }}
                      >
                        Add a note
                      </button>
                    ) : null}
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
