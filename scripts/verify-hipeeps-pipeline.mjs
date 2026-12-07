import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../backend/.env') });

import prisma from '../backend/lib/prisma.js';
import { redis } from '../backend/lib/redis.js';
import { ensureAllSandboxPersonas } from '../backend/sandbox/authSandbox.js';

async function main() {
  const pingRows = await prisma.$queryRaw`SELECT current_database() AS db, version() AS ver`;
  assert.equal(pingRows[0].db, 'hipeeps', 'Expected dedicated hipeeps Neon database');

  const personas = await ensureAllSandboxPersonas(prisma);
  assert.ok(personas.length >= 3, 'Expected at least 3 sandbox personas in Neon');

  const miniCount = await prisma.miniEvent.count();
  const broadcastCount = await prisma.userBroadcast.count();
  assert.ok(miniCount >= 1, 'Expected seeded miniEvent in Neon');
  assert.ok(broadcastCount >= 1, 'Expected seeded userBroadcast in Neon');

  const pong = await redis.ping();
  assert.equal(pong, 'PONG');
  const probeKey = `hipeeps:verify:${Date.now()}`;
  await redis.set(probeKey, 'ok', 'EX', 30);
  const probeVal = await redis.get(probeKey);
  assert.equal(probeVal, 'ok');
  await redis.del(probeKey);

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        neonDatabase: pingRows[0].db,
        postgresVersion: String(pingRows[0].ver).split(' ').slice(0, 2).join(' '),
        sandboxPersonas: personas.length,
        miniEvents: miniCount,
        broadcasts: broadcastCount,
        redisPing: pong,
        redisMode: redis.isQuotaExceeded ? 'memory-fallback' : 'connected',
      },
      null,
      2,
    ),
  );

  await prisma.$disconnect();
  redis.disconnect();
}

main().catch(async (err) => {
  console.error('[verify-hipeeps-pipeline] FAILED:', err);
  await prisma.$disconnect();
  redis.disconnect();
  process.exit(1);
});
