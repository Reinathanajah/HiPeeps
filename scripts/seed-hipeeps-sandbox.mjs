import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../backend/.env') });

import prisma from '../backend/lib/prisma.js';
import { ensureAllSandboxPersonas } from '../backend/sandbox/authSandbox.js';

async function main() {
  const users = await ensureAllSandboxPersonas(prisma);
  const primary = users[0];

  await prisma.userBroadcast.upsert({
    where: { userId: primary.id },
    update: {
      message: 'HiPeeps sandbox radar online in Jakarta Selatan',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
    create: {
      userId: primary.id,
      message: 'HiPeeps sandbox radar online in Jakarta Selatan',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const existingMini = await prisma.miniEvent.findFirst({
    where: { creatorId: primary.id, title: 'HiPeeps Coffee & Radar Check' },
  });
  if (!existingMini) {
    await prisma.miniEvent.create({
      data: {
        creatorId: primary.id,
        title: 'HiPeeps Coffee & Radar Check',
        description: '[CAT:cafe] Initial sandbox mini-event seeded on dedicated HiPeeps Neon database.',
        lat: -6.2607,
        lng: 106.8136,
        isActive: true,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
  }

  console.log(
    JSON.stringify({
      ok: true,
      seededPersonas: users.map((u) => ({ id: u.id, email: u.email, nickname: u.nickname })),
    }),
  );
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error('[seed-hipeeps-sandbox] FAILED:', err);
  await prisma.$disconnect();
  process.exit(1);
});
