/** Bounded JSON parsing. Enforces byte limits even when Content-Length is absent. */
export type JsonBodyResult<T> = { ok: true; data: T } | { ok: false; status: 400 | 413; error: string };

export async function readJsonBody<T = unknown>(request: Request, maxBytes: number): Promise<JsonBodyResult<T>> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new Error("JSON body limit must be a positive safe integer.");
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength)) return { ok: false, status: 400, error: "Invalid Content-Length header." };
    if (Number(declaredLength) > maxBytes) return { ok: false, status: 413, error: `Request body exceeds the ${maxBytes} byte limit.` };
  }
  if (!request.body) return { ok: false, status: 400, error: "A JSON request body is required." };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413, error: `Request body exceeds the ${maxBytes} byte limit.` };
      }
      chunks.push(value);
    }
  } catch { return { ok: false, status: 400, error: "Could not read request body." }; }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try {
    const data: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, status: 400, error: "A JSON object is required." };
    return { ok: true, data: data as T };
  } catch { return { ok: false, status: 400, error: "Invalid JSON request body." }; }
}

/** Bounded raw-body reader for signed webhooks. Returns exact UTF-8 text for HMAC verification. */
export async function readRawBody(request: Request, maxBytes: number): Promise<{ ok: true; text: string } | { ok: false; status: 400 | 413; error: string }> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new Error("Raw body limit must be a positive safe integer.");
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength)) return { ok: false, status: 400, error: "Invalid Content-Length header." };
    if (Number(declaredLength) > maxBytes) return { ok: false, status: 413, error: `Request body exceeds the ${maxBytes} byte limit.` };
  }
  if (!request.body) return { ok: false, status: 400, error: "A request body is required." };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413, error: `Request body exceeds the ${maxBytes} byte limit.` };
      }
      chunks.push(value);
    }
  } catch { return { ok: false, status: 400, error: "Could not read request body." }; }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return { ok: true, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) }; }
  catch { return { ok: false, status: 400, error: "Request body must be valid UTF-8." }; }
}