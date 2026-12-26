import { NextRequest, NextResponse } from "next/server";

export const MAX_ESTIMATE_BODY_BYTES = 64 * 1024; // 64 KB
export const MAX_SCENARIO_BODY_BYTES = 64 * 1024; // 64 KB
export const MAX_COMPARE_BODY_BYTES = 8 * 1024; // 8 KB

export type JsonReadResult =
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse };

function payloadTooLarge(maxBytes: number): NextResponse {
  return NextResponse.json({ error: "Payload too large", maxBytes }, { status: 413 });
}

function invalidJson(): NextResponse {
  return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
}

/**
 * Incrementally reads and parses a JSON request body with bounded memory usage.
 * Stops reading immediately when cumulative UTF-8 bytes exceed maxBytes.
 * Returns HTTP 413 when oversized and HTTP 400 for empty, malformed, or unreadable bodies.
 */
export async function readJsonWithLimit(
  req: NextRequest,
  maxBytes: number
): Promise<JsonReadResult> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, response: payloadTooLarge(maxBytes) };
    }
  }

  if (!req.body) {
    return { ok: false, response: invalidJson() };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (!value || value.byteLength === 0) {
        continue;
      }

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, response: payloadTooLarge(maxBytes) };
      }

      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    return {
      ok: false,
      response: NextResponse.json({ error: "Unable to read request body" }, { status: 400 }),
    };
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Lock may already be released after cancellation or error
    }
  }

  if (totalBytes === 0) {
    return { ok: false, response: invalidJson() };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let rawText: string;
  try {
    rawText = new TextDecoder("utf-8", { fatal: true }).decode(combined);
  } catch {
    return { ok: false, response: invalidJson() };
  }

  if (rawText.trim().length === 0) {
    return { ok: false, response: invalidJson() };
  }

  try {
    const data: unknown = JSON.parse(rawText);
    return { ok: true, data };
  } catch {
    return { ok: false, response: invalidJson() };
  }
}
