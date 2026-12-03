import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fontRoot = join(projectRoot, "public", "fonts", "notebooks-ui");

describe("locally bundled UI fonts", () => {
  it("uses pinned local font files and includes their OFL notices", async () => {
    const layout = await readFile(join(projectRoot, "src", "app", "layout.tsx"), "utf8");
    const provenance = JSON.parse(
      await readFile(join(fontRoot, "provenance.json"), "utf8"),
    ) as {
      repository: string;
      commit: string;
      fonts: Array<{
        family: string;
        files: Array<{ path: string }>;
        licenseFile: string;
      }>;
    };

    expect(layout).toContain('from "next/font/local"');
    expect(layout).not.toContain("next/font/google");
    expect(layout).toContain(
      '{ path: "../../public/fonts/notebooks-ui/DMMono-Regular.ttf", weight: "400" }',
    );
    expect(layout).toContain(
      '{ path: "../../public/fonts/notebooks-ui/DMMono-Medium.ttf", weight: "500" }',
    );
    expect(layout).toContain('weight: "100 1000"');
    expect(layout).toContain('weight: "200 800"');
    expect(layout.match(/display: "swap"/g)).toHaveLength(3);
    expect(provenance.repository).toBe("google/fonts");
    expect(provenance.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(
      provenance.fonts.map(({ family, files }) => ({
        family,
        files: files.map(({ path }) => path),
      })),
    ).toEqual([
      { family: "DM Mono", files: ["DMMono-Regular.ttf", "DMMono-Medium.ttf"] },
      { family: "DM Sans", files: ["DMSans-Variable.ttf"] },
      { family: "Manrope", files: ["Manrope-Variable.ttf"] },
    ]);

    for (const font of provenance.fonts) {
      for (const file of font.files) {
        expect((await readFile(join(fontRoot, file.path))).byteLength).toBeGreaterThan(0);
      }

      expect(await readFile(join(fontRoot, font.licenseFile), "utf8"))
        .toContain("SIL OPEN FONT LICENSE Version 1.1");
    }
  });

  it("uses a pinned commit SHA as the static export build ID", async () => {
    const generateBuildId = nextConfig.generateBuildId;
    if (!generateBuildId) throw new Error("Next config must define generateBuildId.");

    const previousBuildId = process.env.NOTEBOOKS_BUILD_ID;
    try {
      delete process.env.NOTEBOOKS_BUILD_ID;
      const sourceCommit = execFileSync("git", ["rev-parse", "HEAD"], {
        cwd: projectRoot,
        encoding: "utf8",
      }).trim();
      await expect(generateBuildId()).resolves.toBe(sourceCommit);

      process.env.NOTEBOOKS_BUILD_ID = "a".repeat(40);
      await expect(generateBuildId()).resolves.toBe("a".repeat(40));

      process.env.NOTEBOOKS_BUILD_ID = "not-a-commit";
      await expect(generateBuildId()).rejects.toThrow(
        "NOTEBOOKS_BUILD_ID must be a full Git commit SHA.",
      );
    } finally {
      if (previousBuildId === undefined) delete process.env.NOTEBOOKS_BUILD_ID;
      else process.env.NOTEBOOKS_BUILD_ID = previousBuildId;
    }
  });
});
