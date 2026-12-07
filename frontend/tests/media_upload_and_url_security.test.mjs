import test from "node:test";
import assert from "node:assert/strict";

import {
  splitMediaUrlListClient,
  validateAndNormalizeMediaUrlClient,
} from "../lib/urlSecurity.js";

import { splitMediaUrlList } from "../../backend/utils/urlSecurity.js";

import {
  buildMediaItemsPayload,
  buildMiniEventPayload,
} from "../components/map/mapPage/miniEventPayload.js";

test("Wave 2: Media Upload Pipeline & URL Security Verification", async (t) => {
  await t.test("1. splitMediaUrlListClient splits comma-separated URLs cleanly", () => {
    const input = "https://kalceria.id/clip1.mp4, https://kalceria.id/clip2.mp4";
    const result = splitMediaUrlListClient(input);
    assert.deepEqual(result, [
      "https://kalceria.id/clip1.mp4",
      "https://kalceria.id/clip2.mp4",
    ]);
  });

  await t.test("2. splitMediaUrlListClient does NOT split base64 data URLs on comma or slashes", () => {
    // A standard base64 JPEG starts with /9j/ and has slashes and commas
    const dataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARC=";
    const result = splitMediaUrlListClient(dataUrl);
    assert.equal(result.length, 1);
    assert.equal(result[0], dataUrl);
  });

  await t.test("3. splitMediaUrlListClient correctly splits mixed data URL and secondary server URL", () => {
    const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const serverUrl = "https://kalceria.id/events/photo.png";
    const combined = `${dataUrl}, ${serverUrl}`;
    const result = splitMediaUrlListClient(combined);
    assert.equal(result.length, 2);
    assert.equal(result[0], dataUrl);
    assert.equal(result[1], serverUrl);
  });

  await t.test("4. backend splitMediaUrlList behaves identically to client splitMediaUrlListClient", () => {
    const dataUrl = "data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAAIZnJlZQ=";
    const blobUrl = "blob:https://www.kalceria.id/7b5088fb-f360-4983-b1d1-732f56baa279";
    const combined = `${blobUrl}, ${dataUrl}`;

    const clientRes = splitMediaUrlListClient(combined);
    const backendRes = splitMediaUrlList(combined);

    assert.deepEqual(clientRes, backendRes);
    assert.equal(backendRes.length, 2);
    assert.equal(backendRes[0], blobUrl);
    assert.equal(backendRes[1], dataUrl);
  });

  await t.test("5. validateAndNormalizeMediaUrlClient allows base64 data URLs under 8MB without total length failure", () => {
    // Generate a ~40KB base64 string (larger than former 32KB ceiling)
    const padding = "A".repeat(40000);
    const validDataUrl = `data:image/jpeg;base64,${padding}`;
    const check = validateAndNormalizeMediaUrlClient(validDataUrl);
    assert.equal(check.valid, true);
    assert.equal(check.normalized, validDataUrl);
  });

  await t.test("6. validateAndNormalizeMediaUrlClient rejects malicious schemes and traversal", () => {
    assert.equal(validateAndNormalizeMediaUrlClient("javascript:alert(1)").valid, false);
    assert.equal(validateAndNormalizeMediaUrlClient("https://kalceria.id/../etc/passwd").valid, false);
    assert.equal(validateAndNormalizeMediaUrlClient("file:///etc/hosts").valid, false);
  });

  await t.test("7. buildMiniEventPayload formats multi-clip event metadata without duplicate tag nesting", () => {
    const eventForm = {
      title: "Kopi Darat Kalceria",
      description: "[CAT:cafe] [LOC:Depok] Diskusi santai bareng komunitas",
      category: "cafe",
      mediaUrl: "https://kalceria.id/clip1.mp4, https://kalceria.id/clip2.mp4",
      mediaMetadataByUrl: {
        "https://kalceria.id/clip1.mp4": { width: 1080, height: 1920, duration: 15 },
        "https://kalceria.id/clip2.mp4": { width: 720, height: 1280, duration: 10 },
      },
    };

    const payload = buildMiniEventPayload(
      { eventForm, currentLat: -6.2, currentLng: 106.8, locationName: "Kopi Nako Depok" },
      { splitMediaUrlListClientFn: splitMediaUrlListClient }
    );

    assert.equal(payload.title, "Kopi Darat Kalceria");
    assert.equal(payload.category, "cafe");
    assert.equal(payload.location, "Kopi Nako Depok");
    assert.equal(payload.mediaItems.length, 2);
    assert.equal(payload.mediaItems[0].width, 1080);
    assert.equal(payload.mediaItems[0].duration, 15);

    // Description must have tags cleanly prefixed without duplicates
    assert.ok(payload.description.includes("[LOC:Kopi Nako Depok]"));
    assert.ok(payload.description.includes("[CAT:cafe]"));
    assert.ok(payload.description.includes("[MEDIA:https://kalceria.id/clip1.mp4, https://kalceria.id/clip2.mp4]"));
    assert.ok(!payload.description.includes("[CAT:cafe] [CAT:cafe]"));
  });

  await t.test("8. Filename sanitization strips UUIDs, timestamps, and hash suffixes cleanly", () => {
    const cleanFilename = (rawName) => {
      if (!rawName) return "media-file";
      if (rawName.startsWith("data:") || rawName.includes(";base64")) return "uploaded-media";
      let decoded = rawName;
      try { decoded = decodeURIComponent(rawName); } catch {}
      decoded = decoded.replace(
        /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}[-_]/i,
        ""
      );
      decoded = decoded.replace(/^\d{9,}[-_]/, "");
      decoded = decoded.replace(/-[a-zA-Z0-9_-]{16,40}(?=\.[a-zA-Z0-9]+$)/, "");
      return decoded || "media-file";
    };

    assert.equal(
      cleanFilename("7b5088fb-f360-4983-b1d1-732f56baa279-Video_Saya.mp4"),
      "Video_Saya.mp4"
    );
    assert.equal(
      cleanFilename("1731174928123-Video_Saya.mp4"),
      "Video_Saya.mp4"
    );
    assert.equal(
      cleanFilename("Video_Saya-xgFrwk6LKlT00nvx20bHRZ5v9QPR3W.mp4"),
      "Video_Saya.mp4"
    );
    assert.equal(
      cleanFilename("Gemini_Generated_Image_5fp8zo5fp8zo5fp8.jpg"),
      "Gemini_Generated_Image_5fp8zo5fp8zo5fp8.jpg"
    );
    assert.equal(
      cleanFilename("data:image/jpeg;base64,/9j/4AAQ="),
      "uploaded-media"
    );
  });
});
