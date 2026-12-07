import test from "node:test";
import assert from "node:assert/strict";
import {
  formatLastMessagePreview,
  truncatePreviewText,
} from "../components/map/panel/chatPreviewHelpers.js";

test("formatLastMessagePreview renders Reply, Photo, Video, Voice, Call Ended, and text cleanly", () => {
  assert.equal(
    formatLastMessagePreview(null, { type: "text", text: "See you at 8!", replyTo: { id: "m1" }, ts: 100 }),
    "Replied: See you at 8!"
  );
  assert.equal(
    formatLastMessagePreview(null, { type: "photo", ts: 100 }),
    "Photo"
  );
  assert.equal(
    formatLastMessagePreview(null, { type: "video", ts: 100 }),
    "Video"
  );
  assert.equal(
    formatLastMessagePreview(null, { type: "voice", ts: 100 }),
    "Voice message"
  );
  assert.equal(
    formatLastMessagePreview(null, { type: "call", callMode: "video", ts: 100 }),
    "Video call ended"
  );
  assert.equal(
    formatLastMessagePreview(null, { type: "call", callMode: "voice", ts: 100 }),
    "Voice call ended"
  );
  assert.equal(
    formatLastMessagePreview({ lastMessageText: "Panggilan suara", lastMessageAt: 200 }, null),
    "Call ended"
  );
  assert.equal(
    formatLastMessagePreview({ lastMessageText: "Goks parah vibes-nya!", lastMessageAt: 200 }, null),
    "Goks parah vibes-nya!"
  );
  assert.equal(formatLastMessagePreview(null, null), "Tap to start chatting");
});

test("truncatePreviewText adds clean ellipsis when exceeding maxLen", () => {
  assert.equal(truncatePreviewText("Reinathan Ezkhiel Kurniawan", 12), "Reinathan Ez...");
  assert.equal(truncatePreviewText("Short", 12), "Short");
});

