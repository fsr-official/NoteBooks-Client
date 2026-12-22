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

interface TreeNode {
  kind: "root" | "folder" | "file";
  name: string;
  path: string;
  target?: string;
  note?: DesktopLocalNote;
  children: TreeNode[];
}

function buildTree(
  notes: DesktopLocalNote[],
  roots: Array<{ name: string; target: string }>,
): TreeNode[] {
  const rootMap = new Map<string, TreeNode>();
  for (const root of roots) {
    rootMap.set(root.name, {
      kind: "root",
      name: root.name,
      path: root.name,
      target: root.target,
      children: [],
    });
  }
  for (const note of notes) {
    const parts = note.path.split("/");
    const rootName = parts[0];
    const root = rootMap.get(rootName);
    if (!root) continue;
    let node: TreeNode = root;
    for (let i = 1; i < parts.length - 1; i += 1) {
      const segment = parts[i];
      const folderPath = `${node.path}/${segment}`;
      let child = node.children.find(
        (c) => c.kind === "folder" && c.path === folderPath,
      );
      if (!child) {
        child = { kind: "folder", name: segment, path: folderPath, children: [] };
        node.children.push(child);
      }
      node = child;
    }
    node.children.push({
      kind: "file",
      name: parts[parts.length - 1],
      path: note.path,
      note,
      children: [],
    });
  }
  const sort = (nodes: TreeNode[]) => {
    nodes.sort((left, right) => {
      if (left.kind !== right.kind) return left.kind === "folder" ? -1 : 1;
      return left.name.localeCompare(right.name);
    });
    for (const node of nodes) {
      if (node.children.length) sort(node.children);
    }
  };
  sort(Array.from(rootMap.values()));
  return Array.from(rootMap.values());
}

export function LocalNotesClient() {
  const [notes, setNotes] = useState<DesktopLocalNote[]>([]);
  const [roots, setRoots] = useState<Array<{ name: string; target: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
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

  const toggleFolder = useCallback((path: string) => {
    setExpandedFolders((previous) => {
      const next = new Set(previous);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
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

  const tree = buildTree(notes, roots);
  const editingNote = editingId ? notes.find((note) => note.id === editingId) : null;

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

  const renderFile = (note: DesktopLocalNote) => (
    <li key={note.path} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
      <Link
        href={readHref(note)}
        style={{ color: "inherit", textDecoration: "none", flex: 1, minWidth: 0 }}
      >
        <span style={{ color: "var(--accent)", fontSize: 12, marginRight: 6 }}>✦</span>
        <span
          style={{
            font: "500 13px var(--font-manrope), sans-serif",
            color: "var(--text)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {note.title || note.path.split("/").at(-1) || note.path}
        </span>
        <span style={{ color: "var(--muted)", fontSize: 11, marginLeft: 6 }}>{note.path}</span>
      </Link>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          startEdit(note);
        }}
        disabled={saving || editingId !== null}
        style={{ padding: "2px 8px", fontSize: 11 }}
      >
        Edit
      </button>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          removeFile(note.path);
        }}
        disabled={saving || removingPath === note.path}
        style={{ padding: "2px 8px", fontSize: 11 }}
      >
        Remove
      </button>
    </li>
  );

  const renderFolder = (node: TreeNode, depth: number) => {
    const expanded = expandedFolders.has(node.path);
    const indent = depth * 20;
    return (
      <li key={node.path} style={{ marginBottom: 6 }}>
        <button
          type="button"
          onClick={() => toggleFolder(node.path)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            marginBottom: 4,
            paddingLeft: indent,
            background: "none",
            border: 0,
            color: "inherit",
            cursor: "pointer",
            font: "inherit",
          }}
        >
          <span style={{ color: "var(--accent)", fontSize: 12 }}>{expanded ? "▾" : "▸"}</span>
          <span
            style={{
              font: "600 13px var(--font-manrope), sans-serif",
              color: "var(--text)",
            }}
          >
            {node.name}
          </span>
          <span style={{ color: "var(--muted)", fontSize: 11, marginLeft: 6 }}>
            {node.children.filter((c) => c.kind === "file").length} notes
          </span>
        </button>
        {expanded && (
          <ul style={{ paddingLeft: indent + 18, margin: 0, listStyle: "none" }}>
            {node.children.map((child) =>
              child.kind === "folder" ? renderFolder(child, depth + 1) : renderFile(child.note!),
            )}
          </ul>
        )}
      </li>
    );
  };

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
              placeholder="e.g. My folder/Note.md"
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
      ) : notes.length > 0 ? (
        <div style={{ marginTop: 10 }}>
          <p
            style={{
              font: "600 13px var(--font-manrope), sans-serif",
              margin: "0 0 8px 0",
              color: "var(--text)",
            }}
          >
            Notes
          </p>
          <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
            {tree.map((root) => (
              <li key={root.path} style={{ marginBottom: 14 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 6,
                  }}
                >
                  <span style={{ color: "var(--accent)", fontWeight: 600 }}>{root.name}</span>
                  <span style={{ color: "var(--muted)", fontSize: 11 }}>{root.target}</span>
                </div>
                <ul style={{ paddingLeft: 18, margin: 0, listStyle: "none" }}>
                  {root.children.map((child) =>
                    child.kind === "folder"
                      ? renderFolder(child, 0)
                      : renderFile(child.note!),
                  )}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      ) : !error ? (
        <p className="library-message">
          No local notes yet. Add a folder containing Markdown or MDX files to get started.
        </p>
      ) : null}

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
