import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST as estimatePost } from "@/app/api/estimate/route";
import { POST as comparePost } from "@/app/api/scenarios/compare/route";
import {
  DELETE as deleteScenarioRoute,
  GET as getScenarioRoute,
  PATCH as patchScenarioRoute,
  PUT as putScenarioRoute,
} from "@/app/api/scenarios/[id]/route";
import { POST as shareCreateRoute } from "@/app/api/scenarios/[id]/share/route";
import { POST as createScenarioRoute } from "@/app/api/scenarios/route";
import * as shareApiModule from "@/app/api/share/[token]/route";
import {
  MAX_COMPARE_BODY_BYTES,
  MAX_ESTIMATE_BODY_BYTES,
  MAX_SCENARIO_BODY_BYTES,
  readJsonWithLimit,
} from "@/lib/http";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import { scenarioIdSchema, shareTokenSchema } from "@/lib/validation";

const VALID_UUID = "11111111-2222-4333-8444-555555555555";
const INVALID_IDS = [
  "not-a-uuid",
  "12345",
  "../../etc/passwd",
  "1; DROP TABLE scenarios;--",
  "a".repeat(80),
];

describe("Security Hardening & Input Guardrails", () => {
  describe("Scenario ID & Share Token Schemas", () => {
    it("accepts standard UUIDs and built-in sample IDs", () => {
      expect(scenarioIdSchema.safeParse(VALID_UUID).success).toBe(true);
      expect(scenarioIdSchema.safeParse("sample-college_erp").success).toBe(true);
      expect(scenarioIdSchema.safeParse("sample-food_delivery").success).toBe(true);
      expect(scenarioIdSchema.safeParse("sample-general_saas").success).toBe(true);
    });

    it("rejects malformed or injection-like scenario IDs", () => {
      for (const badId of INVALID_IDS) {
        expect(scenarioIdSchema.safeParse(badId).success).toBe(false);
      }
    });

    it("preserves existing share-token format (base64url 8..64 chars)", () => {
      expect(shareTokenSchema.safeParse("s7XCKwkQ5bgLPvAm").success).toBe(true);
      expect(shareTokenSchema.safeParse("AbCd1234_-").success).toBe(true);
      expect(shareTokenSchema.safeParse("short").success).toBe(false);
      expect(shareTokenSchema.safeParse("bad token!@#").success).toBe(false);
      expect(shareTokenSchema.safeParse("a".repeat(65)).success).toBe(false);
    });
  });

  describe("Request Size Limits (413 Payload Too Large)", () => {
    it("rejects oversized POST /api/estimate payloads (>64 KB) by body and UTF-8 bytes", async () => {
      const bigBody = JSON.stringify({
        workload: {
          ...WORKLOAD_PRESETS[0].workload,
          description: "x".repeat(MAX_ESTIMATE_BODY_BYTES + 100),
        },
      });
      const req = new NextRequest("http://localhost:3000/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: bigBody,
      });
      const res = await estimatePost(req);
      expect(res.status).toBe(413);
    });

    it("rejects multibyte UTF-8 payloads exceeding 64 KB byte limit even if char length < 64 KB", async () => {
      // '₹' is 3 bytes in UTF-8: 25,000 chars = ~75 KB bytes
      const multibyte = "₹".repeat(25_000);
      expect(multibyte.length).toBeLessThan(MAX_ESTIMATE_BODY_BYTES);
      expect(Buffer.byteLength(multibyte, "utf8")).toBeGreaterThan(MAX_ESTIMATE_BODY_BYTES);

      const req = new NextRequest("http://localhost:3000/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: multibyte }),
      });
      const res = await estimatePost(req);
      expect(res.status).toBe(413);
    });

    it("rejects oversized POST /api/scenarios payloads (>64 KB)", async () => {
      const req = new NextRequest("http://localhost:3000/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ padding: "a".repeat(MAX_SCENARIO_BODY_BYTES + 64) }),
      });
      const res = await createScenarioRoute(req);
      expect(res.status).toBe(413);
    });

    it("rejects oversized PATCH /api/scenarios/[id] payloads (>64 KB)", async () => {
      const req = new NextRequest(`http://localhost:3000/api/scenarios/${VALID_UUID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "a".repeat(MAX_SCENARIO_BODY_BYTES + 64) }),
      });
      const res = await patchScenarioRoute(req, {
        params: Promise.resolve({ id: VALID_UUID }),
      });
      expect(res.status).toBe(413);
    });

    it("rejects oversized POST /api/scenarios/compare payloads (>8 KB)", async () => {
      const req = new NextRequest("http://localhost:3000/api/scenarios/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ padding: "z".repeat(MAX_COMPARE_BODY_BYTES + 64) }),
      });
      const res = await comparePost(req);
      expect(res.status).toBe(413);
    });

    it("rejects requests whose Content-Length header exceeds the limit", async () => {
      const req = new NextRequest("http://localhost:3000/api/scenarios", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": String(MAX_SCENARIO_BODY_BYTES + 1),
        },
        body: "{}",
      });
      const res = await createScenarioRoute(req);
      expect(res.status).toBe(413);
    });
  });

  describe("Malformed & Empty JSON Handling (400)", () => {
    it("returns 400 on malformed or empty JSON across scenario write endpoints", async () => {
      for (const badBody of ["", "   ", "{bad json", "null", "[]"]) {
        const createReq = new NextRequest("http://localhost:3000/api/scenarios", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: badBody,
        });
        expect((await createScenarioRoute(createReq)).status).toBe(400);

        const patchReq = new NextRequest(`http://localhost:3000/api/scenarios/${VALID_UUID}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: badBody,
        });
        const patchRes = await patchScenarioRoute(patchReq, {
          params: Promise.resolve({ id: VALID_UUID }),
        });
        expect(patchRes.status).toBe(400);

        const compareReq = new NextRequest("http://localhost:3000/api/scenarios/compare", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: badBody,
        });
        expect((await comparePost(compareReq)).status).toBe(400);
      }
    });
  });

  describe("Controlled 400 Responses for Invalid Scenario IDs", () => {
    it("returns 400 on GET, PATCH, PUT, DELETE, and share POST for invalid scenario IDs", async () => {
      for (const badId of INVALID_IDS) {
        const params = Promise.resolve({ id: badId });

        const getRes = await getScenarioRoute(
          new NextRequest(`http://localhost:3000/api/scenarios/${encodeURIComponent(badId)}`),
          { params }
        );
        expect(getRes.status).toBe(400);

        const patchRes = await patchScenarioRoute(
          new NextRequest(`http://localhost:3000/api/scenarios/${encodeURIComponent(badId)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Valid Name" }),
          }),
          { params }
        );
        expect(patchRes.status).toBe(400);

        const putRes = await putScenarioRoute(
          new NextRequest(`http://localhost:3000/api/scenarios/${encodeURIComponent(badId)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Valid Name" }),
          }),
          { params }
        );
        expect(putRes.status).toBe(400);

        const delRes = await deleteScenarioRoute(
          new NextRequest(`http://localhost:3000/api/scenarios/${encodeURIComponent(badId)}`, {
            method: "DELETE",
          }),
          { params }
        );
        expect(delRes.status).toBe(400);

        const shareRes = await shareCreateRoute(
          new NextRequest(
            `http://localhost:3000/api/scenarios/${encodeURIComponent(badId)}/share`,
            { method: "POST" }
          ),
          { params }
        );
        expect(shareRes.status).toBe(400);
      }
    });

    it("rejects invalid scenario IDs in POST /api/scenarios/compare", async () => {
      const req = new NextRequest("http://localhost:3000/api/scenarios/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: ["not-a-valid-id", "also;bad"] }),
      });
      const res = await comparePost(req);
      expect(res.status).toBe(400);
    });
  });

  describe("Read-Only Public Share API Guarantees", () => {
    it("exports only GET on /api/share/[token] (no mutating handlers)", () => {
      const exported = shareApiModule as Record<string, unknown>;
      expect(typeof exported.GET).toBe("function");
      expect(exported.POST).toBeUndefined();
      expect(exported.PUT).toBeUndefined();
      expect(exported.PATCH).toBeUndefined();
      expect(exported.DELETE).toBeUndefined();
    });

    it("returns controlled 400 on malformed share tokens and 404 on unknown valid tokens", async () => {
      const badRes = await shareApiModule.GET(
        new NextRequest("http://localhost:3000/api/share/bad!"),
        { params: Promise.resolve({ token: "bad!" }) }
      );
      expect(badRes.status).toBe(400);

      const missingRes = await shareApiModule.GET(
        new NextRequest("http://localhost:3000/api/share/AAAAAAAAAAAAAAAA"),
        { params: Promise.resolve({ token: "AAAAAAAAAAAAAAAA" }) }
      );
      expect(missingRes.status).toBe(404);
    });
  });

  describe("Bounded Streaming Request Reader (readJsonWithLimit)", () => {
    function makeStream(chunks: Uint8Array[], onCancel?: () => void) {
      let idx = 0;
      return new ReadableStream<Uint8Array>({
        pull(controller) {
          if (idx >= chunks.length) {
            controller.close();
            return;
          }
          controller.enqueue(chunks[idx++]);
        },
        cancel() {
          onCancel?.();
        },
      });
    }

    function makeStreamRequest(
      url: string,
      body: ReadableStream<Uint8Array>,
      extraHeaders: Record<string, string> = {}
    ) {
      const init = {
        method: "POST",
        headers: { "Content-Type": "application/json", ...extraHeaders },
        body,
        duplex: "half" as const,
      };
      return new NextRequest(url, init as unknown as ConstructorParameters<typeof NextRequest>[1]);
    }

    it("rejects oversized streamed body with no Content-Length and stops reading immediately", async () => {
      let pulled = 0;
      let cancelled = false;
      const chunk = new Uint8Array(40).fill(97); // 'a' x 40
      const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
          pulled += 1;
          if (pulled > 10) {
            controller.close();
            return;
          }
          controller.enqueue(chunk);
        },
        cancel() {
          cancelled = true;
        },
      });

      const req = makeStreamRequest("http://localhost:3000/api/estimate", stream);

      const result = await readJsonWithLimit(req, 100);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.response.status).toBe(413);
        expect(await result.response.json()).toEqual({ error: "Payload too large", maxBytes: 100 });
      }
      expect(cancelled).toBe(true);
      expect(pulled).toBeLessThan(10);
    });

    it("rejects oversized streamed body with a misleading smaller Content-Length header", async () => {
      let cancelled = false;
      const payload = new TextEncoder().encode(JSON.stringify({ data: "x".repeat(200) }));
      const stream = makeStream(
        [payload.slice(0, 60), payload.slice(60, 140), payload.slice(140)],
        () => {
          cancelled = true;
        }
      );

      const req = makeStreamRequest("http://localhost:3000/api/scenarios", stream, {
        "Content-Length": "10",
      });

      const result = await readJsonWithLimit(req, 100);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.response.status).toBe(413);
      }
      expect(cancelled).toBe(true);
    });

    it("accepts a valid JSON body whose byte length is exactly at the configured limit", async () => {
      const prefix = '{"k":"';
      const suffix = '"}';
      const limit = 64;
      const valueLen = limit - Buffer.byteLength(prefix + suffix, "utf8");
      const exactBody = `${prefix}${"a".repeat(valueLen)}${suffix}`;
      const encoded = new TextEncoder().encode(exactBody);
      expect(encoded.byteLength).toBe(limit);

      const req = makeStreamRequest(
        "http://localhost:3000/api/scenarios",
        makeStream([encoded.slice(0, 32), encoded.slice(32)])
      );

      const result = await readJsonWithLimit(req, limit);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toEqual({ k: "a".repeat(valueLen) });
      }
    });

    it("measures multibyte UTF-8 by actual bytes and decodes split characters cleanly", async () => {
      const validMulti = new TextEncoder().encode('{"currency":"₹","note":"ok"}');
      expect(validMulti.byteLength).toBeGreaterThan('{"currency":"₹","note":"ok"}'.length);

      // Split right inside the 3-byte UTF-8 sequence for '₹'
      const splitIndex = validMulti.indexOf(0xe2) + 1;
      const okReq = makeStreamRequest(
        "http://localhost:3000/api/estimate",
        makeStream([validMulti.slice(0, splitIndex), validMulti.slice(splitIndex)])
      );

      const okRes = await readJsonWithLimit(okReq, validMulti.byteLength);
      expect(okRes.ok).toBe(true);
      if (okRes.ok) {
        expect(okRes.data).toEqual({ currency: "₹", note: "ok" });
      }

      // One byte below actual byte length must return 413
      const overReq = makeStreamRequest(
        "http://localhost:3000/api/estimate",
        makeStream([validMulti])
      );

      const overRes = await readJsonWithLimit(overReq, validMulti.byteLength - 1);
      expect(overRes.ok).toBe(false);
      if (!overRes.ok) {
        expect(overRes.response.status).toBe(413);
      }
    });

    it("returns 400 on null, empty, whitespace-only, and malformed streamed JSON", async () => {
      const nullReq = new NextRequest("http://localhost:3000/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const nullRes = await readJsonWithLimit(nullReq, 1024);
      expect(nullRes.ok).toBe(false);
      if (!nullRes.ok) {
        expect(nullRes.response.status).toBe(400);
      }

      for (const raw of ["", "   \n\t  ", "{invalid"]) {
        const req = makeStreamRequest(
          "http://localhost:3000/api/scenarios",
          makeStream([new TextEncoder().encode(raw)])
        );
        const res = await readJsonWithLimit(req, 1024);
        expect(res.ok).toBe(false);
        if (!res.ok) {
          expect(res.response.status).toBe(400);
        }
      }
    });

    it("returns controlled 400 on invalid UTF-8 bytes without exposing decoder errors", async () => {
      // 0x80 and 0xff are invalid standalone UTF-8 bytes
      const invalidUtf8 = new Uint8Array([0x7b, 0x22, 0x6b, 0x22, 0x3a, 0x22, 0xff, 0xfe, 0x22, 0x7d]);
      const req = makeStreamRequest(
        "http://localhost:3000/api/estimate",
        makeStream([invalidUtf8])
      );

      const res = await readJsonWithLimit(req, 1024);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.response.status).toBe(400);
        expect(await res.response.json()).toEqual({ error: "Invalid JSON body" });
      }
    });

    it("returns controlled 400 when stream reading throws an error", async () => {
      const failingStream = new ReadableStream<Uint8Array>({
        pull() {
          throw new Error("Simulated socket reset");
        },
      });
      const req = makeStreamRequest("http://localhost:3000/api/estimate", failingStream);

      const res = await readJsonWithLimit(req, 1024);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.response.status).toBe(400);
        expect(await res.response.json()).toEqual({ error: "Unable to read request body" });
      }
    });
  });
});
