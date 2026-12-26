import { beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({
  params: new URLSearchParams(),
  states: [] as unknown[],
  hookIndex: 0,
  effectDeps: [] as Array<unknown[] | undefined>,
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: <T,>(initial: T | (() => T)): [T, (next: T | ((current: T) => T)) => void] => {
      const index = harness.hookIndex++;
      if (!(index in harness.states)) {
        harness.states[index] = typeof initial === "function"
          ? (initial as () => T)()
          : initial;
      }
      return [
        harness.states[index] as T,
        (next) => {
          harness.states[index] = typeof next === "function"
            ? (next as (current: T) => T)(harness.states[index] as T)
            : next;
        },
      ];
    },
    useMemo: <T,>(factory: () => T): T => {
      harness.hookIndex++;
      return factory();
    },
    useEffect: (effect: () => void | (() => void), deps?: unknown[]) => {
      const index = harness.hookIndex++;
      const previous = harness.effectDeps[index];
      if (!previous || !deps || deps.some((value, i) => value !== previous[i])) {
        harness.effectDeps[index] = deps;
        effect();
      }
    },
  };
});

vi.mock("next/navigation", () => ({
  useSearchParams: () => harness.params,
}));

import { ReaderClient } from "../src/components/reader-client";

function renderReader(query: string) {
  harness.params = new URLSearchParams(query);
  harness.hookIndex = 0;
  return ReaderClient({ readerFontClassName: "reader-font-test" });
}

function collectText(node: unknown): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(collectText).join("");
  if (!node || typeof node !== "object" || !("props" in node)) return "";
  const props = node.props as { children?: unknown; dangerouslySetInnerHTML?: { __html?: string } };
  return `${props.dangerouslySetInnerHTML?.__html ?? ""}${collectText(props.children)}`;
}

async function settleReader() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("ReaderClient local source bridge", () => {
  beforeEach(() => {
    harness.states = [];
    harness.effectDeps = [];
    harness.hookIndex = 0;
    vi.unstubAllGlobals();
  });

  it("reads and renders local Markdown without making a server API request, preserving encoded hash paths", async () => {
    const note = {
      id: "local-note-1",
      path: "notes/hash#name.md",
      title: "Offline note",
      content: "# On device\n\nOnly stored locally.",
    };
    const readLocalNote = vi.fn().mockResolvedValue(note);
    vi.stubGlobal("window", {
      notebooksDesktop: {
        chooseLocalNotes: vi.fn(),
        listLocalNotes: vi.fn(),
        listLocalRoots: vi.fn().mockResolvedValue([]),
        removeLocalRoot: vi.fn().mockResolvedValue(undefined),
        listRemoteNotes: vi.fn().mockResolvedValue([]),
        readLocalNote,
        writeLocalNote: vi.fn().mockResolvedValue(note),
        createLocalNote: vi.fn().mockResolvedValue(note),
        removeLocalNote: vi.fn().mockResolvedValue(undefined),
        createLocalFolder: vi.fn().mockResolvedValue("notes/folder"),
        renameLocalPath: vi.fn().mockResolvedValue({ from: "notes/a.md", to: "notes/b.md" }),
        removeLocalPath: vi.fn().mockResolvedValue(undefined),
        listLocalFolders: vi.fn().mockResolvedValue([]),
      },
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const query = new URLSearchParams({
      source: "local",
      id: note.id,
      path: note.path,
      returnTo: "/local",
    }).toString();

    renderReader(query);
    await settleReader();
    const output = renderReader(query);

    expect(readLocalNote).toHaveBeenCalledOnce();
    expect(readLocalNote).toHaveBeenCalledWith(note.id);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(output).toMatchObject({
      props: {
        path: "notes/hash#name.md",
        rendered: {
          html: expect.stringContaining("<h1 id=\"on-device\""),
        },
      },
    });
    expect(output.props.rendered.html).toContain("Only stored locally.");
  });

  it("reports a missing desktop bridge without falling back to server content", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("window", {});
    vi.stubGlobal("fetch", fetchMock);
    const query = new URLSearchParams({
      source: "local",
      id: "local-note",
      path: "notes/offline.md",
    }).toString();

    renderReader(query);
    await settleReader();
    const output = renderReader(query);

    expect(collectText(output)).toContain("available only when this page is opened in the NoteBooks desktop app");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["malformed content", { id: "local-note", path: "notes/offline.md", content: 42 }],
    ["mismatched id", { id: "another-note", path: "notes/offline.md", content: "# Wrong note" }],
    ["mismatched path", { id: "local-note", path: "notes/other.md", content: "# Wrong path" }],
  ])("rejects %s from the desktop bridge without server fallback", async (_label, response) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("window", {
      notebooksDesktop: {
        chooseLocalNotes: vi.fn(),
        listLocalNotes: vi.fn(),
        listLocalRoots: vi.fn().mockResolvedValue([]),
        removeLocalRoot: vi.fn().mockResolvedValue(undefined),
        listRemoteNotes: vi.fn().mockResolvedValue([]),
        readLocalNote: vi.fn().mockResolvedValue(response),
        writeLocalNote: vi.fn().mockResolvedValue(response),
        createLocalNote: vi.fn().mockResolvedValue(response),
        removeLocalNote: vi.fn().mockResolvedValue(undefined),
        createLocalFolder: vi.fn().mockResolvedValue("notes/folder"),
        renameLocalPath: vi.fn().mockResolvedValue({ from: "notes/a.md", to: "notes/b.md" }),
        removeLocalPath: vi.fn().mockResolvedValue(undefined),
        listLocalFolders: vi.fn().mockResolvedValue([]),
      },
    });
    vi.stubGlobal("fetch", fetchMock);
    const query = new URLSearchParams({
      source: "local",
      id: "local-note",
      path: "notes/offline.md",
    }).toString();

    renderReader(query);
    await settleReader();
    const output = renderReader(query);

    expect(collectText(output)).toContain("does not match this link");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("continues loading ordinary server-backed Markdown through the API client", async () => {
    vi.stubGlobal("window", { location: { origin: "https://notebooks.example" } });
    const fetchMock = vi.fn().mockResolvedValue(new Response("# Server note\n\nWeb content.", {
      status: 200,
      headers: {
        "Content-Type": "text/markdown",
        "X-Repository-Branch": "main",
        "X-File-SHA": "a".repeat(40),
        "X-Content-SHA256": "b".repeat(64),
      },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const query = new URLSearchParams({
      owner: "owner",
      repo: "repo",
      path: "notes/server.md",
    }).toString();

    renderReader(query);
    await settleReader();
    const output = renderReader(query);

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("public-content?owner=owner");
    expect(output.props.html).toContain("Server note");
    expect(output.props.html).toContain("Web content.");
  });
});
