import test from "node:test";
import assert from "node:assert/strict";
import {
  GROUP_ROLE_MAKER,
  GROUP_ROLE_COLLABORATOR,
  GROUP_ROLE_MEMBER,
  canActorManageMember,
  formatGroupLastMessage,
} from "../components/map/groupChat/groupChatHelpers.js";

test("Maker is 100% immune to kick or demote by anyone (including Collaborators)", () => {
  assert.deepEqual(
    canActorManageMember(GROUP_ROLE_COLLABORATOR, GROUP_ROLE_MAKER, "collab1", "maker1"),
    { canPromote: false, canDemote: false, canKick: false }
  );
  assert.deepEqual(
    canActorManageMember(GROUP_ROLE_MEMBER, GROUP_ROLE_MAKER, "mem1", "maker1"),
    { canPromote: false, canDemote: false, canKick: false }
  );
  assert.deepEqual(
    canActorManageMember(GROUP_ROLE_MAKER, GROUP_ROLE_MAKER, "maker1", "maker1"),
    { canPromote: false, canDemote: false, canKick: false }
  );
});

test("Maker and Collaborator can promote Members and kick non-Maker members", () => {
  assert.deepEqual(
    canActorManageMember(GROUP_ROLE_MAKER, GROUP_ROLE_MEMBER, "maker1", "mem1"),
    { canPromote: true, canDemote: false, canKick: true }
  );
  assert.deepEqual(
    canActorManageMember(GROUP_ROLE_MAKER, GROUP_ROLE_COLLABORATOR, "maker1", "collab1"),
    { canPromote: false, canDemote: true, canKick: true }
  );
  assert.deepEqual(
    canActorManageMember(GROUP_ROLE_COLLABORATOR, GROUP_ROLE_MEMBER, "collab1", "mem1"),
    { canPromote: true, canDemote: false, canKick: true }
  );
  assert.deepEqual(
    canActorManageMember(GROUP_ROLE_MEMBER, GROUP_ROLE_MEMBER, "mem1", "mem2"),
    { canPromote: false, canDemote: false, canKick: false }
  );
});

test("formatGroupLastMessage formats text, photo, video, call, reply, and empty states cleanly", () => {
  assert.equal(formatGroupLastMessage(null, 3), "Group meeting · 3 members");
  assert.equal(
    formatGroupLastMessage({ senderName: "Reinathan E", type: "photo" }, 3),
    "Reinathan: Photo"
  );
  assert.equal(
    formatGroupLastMessage({ senderName: "Varsi", type: "call", callMode: "video" }, 2),
    "Video call ended"
  );
  assert.equal(
    formatGroupLastMessage({ senderName: "Varsi", type: "text", text: "On my way!", replyTo: { id: "1" } }, 2),
    "Varsi: Replied: On my way!"
  );
});

