import { describe, expect, it } from "vitest";
import { parseMonolithicNote } from "@notebooks/monolithic-notes-parser";
import { readFile } from "node:fs/promises";
import path from "node:path";

const FIXTURE_PATH = path.join(__dirname, "fixtures", "monolithic-note-sample.md");

async function loadFixture(): Promise<string> {
  return readFile(FIXTURE_PATH, "utf8");
}

describe("shared monolithic-notes parser (consumed via @notebooks/monolithic-notes-parser)", () => {
  it("parses the fixture note identically to NoteBooks-Local", async () => {
    const source = await loadFixture();
    const parsed = parseMonolithicNote(source);

    expect(parsed.mode).toEqual("v2");
    expect(parsed.flags).toEqual({
      mathjax: true,
      mermaid: true,
      summary: true,
      glossary: true,
      tikz: true,
      desmos: true,
    });
    expect(parsed.summaries).toEqual([
      {
        headingId: "1-section",
        level: 2,
        text: "A concise summary with Term and $x^2.",
      },
    ]);
    expect(parsed.glossary).toEqual([
      { term: "Term", aliases: ["Alias"], definition: "A short definition." },
    ]);
    expect(parsed.cleanMarkdown).toContain("The original body remains visible.");
    expect(parsed.cleanMarkdown).not.toContain("<H!");
    expect(parsed.cleanMarkdown).not.toContain("<S!");
    expect(parsed.cleanMarkdown).not.toContain("<G!");
    expect(parsed.warnings).toEqual([]);
  });
});
