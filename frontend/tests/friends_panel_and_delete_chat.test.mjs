import test from "node:test";
import assert from "node:assert/strict";
import {
  GLOBAL_CARDS_LIMIT,
  resolveFriendshipStatus,
  buildScopedKalcerians,
  computeScopeNotifications,
} from "../components/map/panel/kalceriansFriendsPure.js";

test("Global scope caps non-friend cards at 8 and prioritizes incoming requests first", () => {
  const users = Array.from({ length: 12 }, (_, i) => ({
    id: `u${i + 1}`,
    name: `User ${i + 1}`,
    friendshipStatus: i === 0 ? "friend" : i === 10 ? "incoming_pending" : i === 9 ? "outgoing_pending" : "none",
  }));

  const friendsState = {
    loaded: true,
    friendIds: ["u1"],
    outgoingRequestIds: ["u10"],
    incomingRequestIds: ["u11"],
    friendSet: new Set(["u1"]),
    outgoingSet: new Set(["u10"]),
    incomingSet: new Set(["u11"]),
  };

  const globalList = buildScopedKalcerians(users, "global", "me", friendsState);
  assert.equal(globalList.length, GLOBAL_CARDS_LIMIT);
  assert.equal(globalList.length, 8);
  assert.equal(globalList[0].id, "u11", "incoming friend request must appear first");
  assert.equal(globalList[1].id, "u10", "outgoing pending request appears next");
  assert.ok(globalList.every((u) => u.id !== "u1"), "friends must be excluded from Global");

  const friendsList = buildScopedKalcerians(users, "friends", "me", friendsState);
  assert.deepEqual(friendsList.map((u) => u.id), ["u1"]);
});

test("resolveFriendshipStatus respects loaded server relations and self identity", () => {
  const state = {
    loaded: true,
    friendSet: new Set(["f1"]),
    incomingSet: new Set(["in1"]),
    outgoingSet: new Set(["out1"]),
  };
  assert.equal(resolveFriendshipStatus({ id: "me" }, "me", state), "self");
  assert.equal(resolveFriendshipStatus({ id: "f1" }, "me", state), "friend");
  assert.equal(resolveFriendshipStatus({ id: "in1" }, "me", state), "incoming_pending");
  assert.equal(resolveFriendshipStatus({ id: "out1" }, "me", state), "outgoing_pending");
  assert.equal(resolveFriendshipStatus({ id: "stranger" }, "me", state), "none");
});

test("computeScopeNotifications absorbs red dots independently for Friends and Global tabs", () => {
  const users = [
    { id: "friend1", friendshipStatus: "friend" },
    { id: "stranger1", friendshipStatus: "none" },
  ];
  const friendsState = {
    loaded: true,
    friendIds: ["friend1"],
    outgoingRequestIds: [],
    incomingRequestIds: [],
    friendSet: new Set(["friend1"]),
    outgoingSet: new Set(),
    incomingSet: new Set(),
  };

  const n1 = computeScopeNotifications({
    sidebarKalcerians: users,
    currentUserId: "me",
    friendsState,
    personalChatMap: { stranger1: { unreadCount: 2 } },
    events: [],
  });
  assert.equal(n1.hasGlobalNotif, true);
  assert.equal(n1.hasFriendsNotif, false);

  const n2 = computeScopeNotifications({
    sidebarKalcerians: users,
    currentUserId: "me",
    friendsState,
    personalChatMap: { friend1: { unreadCount: 1 } },
    events: [],
  });
  assert.equal(n2.hasGlobalNotif, false);
  assert.equal(n2.hasFriendsNotif, true);

  const n3 = computeScopeNotifications({
    sidebarKalcerians: users,
    currentUserId: "me",
    friendsState: { ...friendsState, incomingRequestIds: ["stranger1"], incomingSet: new Set(["stranger1"]) },
    personalChatMap: {},
    events: [],
  });
  assert.equal(n3.hasGlobalNotif, true);
});

