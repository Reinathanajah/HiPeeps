import test from 'node:test';
import assert from 'node:assert/strict';
import { redis } from '../lib/redis.js';
import { incrementViewCounter, readViewCounter } from '../utils/viewCounter.js';

test('View Counter Integrity & Continuous Count Up Defense', async (t) => {
  await t.test('incrementViewCounter increments a new key from 0 to 1', async () => {
    const key = `test:view:unit_${Date.now()}_1`;
    await redis.del(key);

    const count1 = await incrementViewCounter(key);
    assert.equal(count1, 1, 'First increment should be 1');

    const read = await readViewCounter(key);
    assert.equal(read, 1, 'readViewCounter should reflect 1 without incrementing');

    await redis.del(key);
  });

  await t.test('incrementViewCounter increments continuously on repeated views by same user/client', async () => {
    const key = `test:view:unit_${Date.now()}_2`;
    await redis.del(key);

    const count1 = await incrementViewCounter(key);
    assert.equal(count1, 1);

    const count2 = await incrementViewCounter(key);
    assert.equal(count2, 2, 'Second view should increment to 2');

    const count3 = await incrementViewCounter(key);
    assert.equal(count3, 3, 'Third view should increment to 3');

    await redis.del(key);
  });

  await t.test('incrementViewCounter safely migrates legacy Redis SET to integer counter without WRONGTYPE error', async () => {
    const key = `test:view:legacy_set_${Date.now()}`;
    await redis.del(key);

    // Seed legacy Redis SET with 3 dummy members
    await redis.sadd(key, 'u:user1', 'u:user2', 'ip:127.0.0.1');

    // Verify it is treated as a SET initially
    const legacyCount = await readViewCounter(key);
    assert.equal(legacyCount, 3, 'readViewCounter should read set cardinality');

    // Calling incrementViewCounter must convert it to an integer and increment to 4
    const newCount = await incrementViewCounter(key);
    assert.equal(newCount, 4, 'Migrated counter should be 4');

    // Next increment should be 5
    const nextCount = await incrementViewCounter(key);
    assert.equal(nextCount, 5, 'Subsequent increment should be 5');

    await redis.del(key);
  });

  await t.test('author defense logic: creator cannot increment their own broadcast view', async () => {
    const broadcastId = `bcast_test_${Date.now()}`;
    const creatorId = 'creator_user_123';
    const otherUserId = 'viewer_user_456';
    const viewKey = `broadcast:views:${broadcastId}`;

    await redis.del(viewKey);

    // Helper simulating controller logic
    async function simulateView(broadcast, viewerUserId) {
      const isAuthor = Boolean(viewerUserId && String(broadcast.userId) === String(viewerUserId));
      if (!isAuthor) {
        return incrementViewCounter(viewKey);
      }
      return readViewCounter(viewKey);
    }

    const mockBroadcast = { id: broadcastId, userId: creatorId };

    // 1. Creator views their own broadcast: should remain 0
    const countCreator = await simulateView(mockBroadcast, creatorId);
    assert.equal(countCreator, 0, 'Creator view should not increment');

    // 2. Different user views the broadcast: should increment to 1
    const countOther1 = await simulateView(mockBroadcast, otherUserId);
    assert.equal(countOther1, 1, 'Other user view should increment to 1');

    // 3. Same other user views again: should increment to 2 (continuous realtime view)
    const countOther2 = await simulateView(mockBroadcast, otherUserId);
    assert.equal(countOther2, 2, 'Repeated view by other user should increment to 2');

    // 4. Creator views again: should read 2 without incrementing
    const countCreatorAgain = await simulateView(mockBroadcast, creatorId);
    assert.equal(countCreatorAgain, 2, 'Creator viewing again must not inflate count');

    // 5. Anonymous viewer (viewerUserId = null) views: should increment to 3
    const countAnon = await simulateView(mockBroadcast, null);
    assert.equal(countAnon, 3, 'Anonymous viewer should increment count');

    await redis.del(viewKey);
  });

  await t.test('author defense logic: clip poster cannot increment their own media clip view', async () => {
    const clipId = `clip_test_${Date.now()}`;
    const clipAuthorId = 'author_user_789';
    const guestViewerId = 'guest_user_999';
    const clipViewKey = `mini_event:media:views:${clipId}`;

    await redis.del(clipViewKey);

    // Helper simulating eventMediaStore.recordClipView author check
    async function simulateClipView(clip, viewerUserId) {
      const isAuthor = Boolean(viewerUserId && clip.authorId && String(clip.authorId) === String(viewerUserId));
      if (!isAuthor) {
        return incrementViewCounter(clipViewKey);
      }
      return readViewCounter(clipViewKey);
    }

    const mockClip = { id: clipId, authorId: clipAuthorId };

    // 1. Clip poster views their clip: should remain 0
    const c1 = await simulateClipView(mockClip, clipAuthorId);
    assert.equal(c1, 0, 'Clip author should not increment view');

    // 2. Different user views: should increment to 1
    const c2 = await simulateClipView(mockClip, guestViewerId);
    assert.equal(c2, 1, 'Guest user should increment view to 1');

    // 3. Different user views again: should increment to 2
    const c3 = await simulateClipView(mockClip, guestViewerId);
    assert.equal(c3, 2, 'Guest user repeated view should increment to 2');

    // 4. Author views again: should remain 2
    const c4 = await simulateClipView(mockClip, clipAuthorId);
    assert.equal(c4, 2, 'Author viewing must not increment view');

    await redis.del(clipViewKey);
  });
});

