import "server-only";

type DesmosApiKind = "graphing" | "3d";

const UNAVAILABLE_SCRIPT = `
(function () {
  window.Desmos = window.Desmos || {};
  window.Desmos.__notebooksUnavailable = true;
  console.warn('Desmos API key is not configured. Desmos blocks will not initialize.');
}());
`;

function scriptResponse(script: string, maxAge: number): Response {
  return new Response(script, {
    headers: {
      "Cache-Control": `public, max-age=${maxAge}`,
      "Content-Type": "application/javascript; charset=utf-8",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

interface DesmosScriptDocument {
  kind: string;
  apiVersion: string;
  scriptSha256: string;
  script: string;
}

function desmosPath(kind: DesmosApiKind): string {
  return kind === "graphing" ? "/desmos/2d" : "/desmos/3d";
}

export async function getDesmosApiScript(kind: DesmosApiKind): Promise<Response> {
  const baseUrl = process.env.NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL?.replace(/\/$/, "");
  if (!baseUrl) return scriptResponse(UNAVAILABLE_SCRIPT, 60);

  try {
    const response = await fetch(`${baseUrl}${desmosPath(kind)}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      console.warn(`[api/desmos:${kind}] backend returned HTTP ${response.status}`);
      return scriptResponse(UNAVAILABLE_SCRIPT, 60);
    }
    const document = (await response.json()) as DesmosScriptDocument;
    if (!document?.script) {
      console.warn(`[api/desmos:${kind}] backend response missing script`);
      return scriptResponse(UNAVAILABLE_SCRIPT, 60);
    }
    return scriptResponse(document.script, 300);
  } catch (error) {
    console.warn(
      `[api/desmos:${kind}] backend unavailable`,
      error instanceof Error ? error.message : String(error),
    );
    return scriptResponse(UNAVAILABLE_SCRIPT, 60);
  }
}
