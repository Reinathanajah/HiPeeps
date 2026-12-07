import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../lib/prisma.js';
import { redis } from '../lib/redis.js';
import {
  calculateVoucherWinnersCount,
  shuffleArray,
  selectVoucherWinners,
} from '../controllers/minigame/minigameVoucherService.js';
import {
  getActiveMinigameTargetEvent,
  getMinigameTargetInfo,
  getUserTargetStats,
  SEVEN_DAYS_SECONDS,
} from '../controllers/minigame/minigameTargetService.js';

after(async () => {
  try {
    await redis.quit();
  } catch {}
  try {
    await prisma.$disconnect();
  } catch {}
});

test('1. Voucher Math: calculateVoucherWinnersCount matches ceiling of 50 slots * 2', () => {
  // Test case from user: 130 slots -> ceil(130/50)*2 = 3*2 = 6 winners
  assert.equal(calculateVoucherWinnersCount(130), 6);
  // Boundary cases
  assert.equal(calculateVoucherWinnersCount(0), 0);
  assert.equal(calculateVoucherWinnersCount(1), 2);
  assert.equal(calculateVoucherWinnersCount(49), 2);
  assert.equal(calculateVoucherWinnersCount(50), 2);
  assert.equal(calculateVoucherWinnersCount(51), 4);
  assert.equal(calculateVoucherWinnersCount(99), 4);
  assert.equal(calculateVoucherWinnersCount(100), 4);
  assert.equal(calculateVoucherWinnersCount(101), 6);
  assert.equal(calculateVoucherWinnersCount(199), 8);
  assert.equal(calculateVoucherWinnersCount(200), 8);
});

test('2. Candidate Selection & Tie-breaking (Kondisi Khusus)', () => {
  // Simulation of user condition:
  // "Misal score : 1 1 2 2 3 3 3 4 4 4 4 4 4 5 5 6 6 6 6 6"
  // If 6 winners needed:
  // scores 1 (2), 2 (2) = 4 guaranteed
  // score 3 (3 users) = tied at cutoff score 3
  // 2 must be randomly selected from the 3 tied users
  const candidatesList = [
    { userId: 'u1', bestScoreMs: 1000 },
    { userId: 'u2', bestScoreMs: 1000 },
    { userId: 'u3', bestScoreMs: 2000 },
    { userId: 'u4', bestScoreMs: 2000 },
    { userId: 'u5', bestScoreMs: 3000 },
    { userId: 'u6', bestScoreMs: 3000 },
    { userId: 'u7', bestScoreMs: 3000 },
    { userId: 'u8', bestScoreMs: 4000 },
    { userId: 'u9', bestScoreMs: 4000 },
  ];

  const result = selectVoucherWinners(candidatesList, 6);
  assert.equal(result.winners.length, 6);
  assert.equal(result.cutoffScoreMs, 3000);
  // All 7 candidates with score <= 3000 were in the candidate pool
  assert.equal(result.candidates.length, 7);

  // Guaranteed winners (score < 3000): u1, u2, u3, u4
  const winnerIds = new Set(result.winners.map(w => w.userId));
  assert.ok(winnerIds.has('u1'));
  assert.ok(winnerIds.has('u2'));
  assert.ok(winnerIds.has('u3'));
  assert.ok(winnerIds.has('u4'));

  // Exactly 2 of u5, u6, u7 won
  const tiedWinners = ['u5', 'u6', 'u7'].filter(id => winnerIds.has(id));
  assert.equal(tiedWinners.length, 2);
});

test('3. Candidate Selection when eligible users <= voucherCount', () => {
  const fewUsers = [
    { userId: 'u1', bestScoreMs: 1200 },
    { userId: 'u2', bestScoreMs: 1500 },
  ];
  const result = selectVoucherWinners(fewUsers, 6);
  assert.equal(result.winners.length, 2);
  assert.equal(result.candidates.length, 2);
});

test('4. Candidate Selection when zero eligible users', () => {
  const result = selectVoucherWinners([], 6);
  assert.equal(result.winners.length, 0);
  assert.equal(result.candidates.length, 0);
  assert.equal(result.cutoffScoreMs, null);
});

test('5. Real Database Event Verification: Target Event & Expired Event', async () => {
  const targetEvent = await prisma.event.findUnique({
    where: { id: 'evt-midnight-mechanics' },
  });
  assert.ok(targetEvent, 'Target event evt-midnight-mechanics must exist in DB');
  assert.equal(targetEvent.isMinigameTarget, true, 'evt-midnight-mechanics must be minigame target');
  
  // Verify regEndTime is 2026-11-13 09:00 WIB (02:00 UTC)
  const targetEnd = new Date(targetEvent.regEndTime);
  assert.equal(targetEnd.toISOString(), '2026-11-13T02:00:00.000Z');

  const activeTarget = await getActiveMinigameTargetEvent(prisma);
  assert.ok(activeTarget, 'Active target should be resolved');
  assert.equal(activeTarget.id, 'evt-midnight-mechanics');
  assert.equal(activeTarget.isWithin7Days, true, 'Tomorrow 09:00 WIB is within 7 days');

  const targetInfo = await getMinigameTargetInfo(prisma);
  assert.equal(targetInfo.hasTarget, true);
  assert.equal(targetInfo.id, 'evt-midnight-mechanics');
  assert.equal(targetInfo.dueStatus, 'COUNTDOWN');
  assert.equal(targetInfo.isWithin7Days, true);

  // Expired Event B: evt-neon-horizon-2026
  const expiredEvent = await prisma.event.findUnique({
    where: { id: 'evt-neon-horizon-2026' },
  });
  assert.ok(expiredEvent, 'Expired event evt-neon-horizon-2026 must exist in DB');
  assert.equal(expiredEvent.isMinigameTarget, false);
  const expiredEnd = new Date(expiredEvent.regEndTime);
  assert.equal(expiredEnd.toISOString(), '2026-11-12T03:15:00.000Z');
  // Past deadline check
  assert.ok(expiredEnd.getTime() < Date.now(), 'evt-neon-horizon-2026 registration deadline must be in the past');
});

test('6. User Score Reset on Target Invalidation', async () => {
  // If target is null or expired, getUserTargetStats returns default (null) best score
  const nullStats = await getUserTargetStats('test-user-id', 'test@example.com', null, '2026-11-12', prisma);
  assert.equal(nullStats.bestScoreMs, null);
  assert.equal(nullStats.todayScoreMs, null);
  assert.equal(nullStats.totalPlays, 0);
});
