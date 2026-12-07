import crypto from 'node:crypto';
import express from 'express';
import prisma from '../lib/prisma.js';
import { createAuthSession, setAuthCookie } from '../utils/authSession.js';

export const SANDBOX_COOKIE_NAME = 'hipeeps_sandbox_persona';

export const SANDBOX_PERSONAS = Object.freeze([
  {
    key: 'primary',
    email: 'sandbox@hipeeps.local',
    nickname: 'hipeeps_dev',
    name: 'HiPeeps Sandbox User',
    dob: new Date('2003-05-14T00:00:00.000Z'),
    gender: 'OTHER',
    phone: '+6281200000001',
    role: 'USER',
    domicile: 'Jakarta Selatan',
    domicileLat: -6.2615,
    domicileLng: 106.8106,
    allowLiveLocation: true,
    bio: 'Sandbox account active while HiPeeps AuthPage is under construction.',
  },
  {
    key: 'nadia',
    email: 'nadia@hipeeps.local',
    nickname: 'nadia_peeps',
    name: 'Nadia Pratama',
    dob: new Date('2002-09-20T00:00:00.000Z'),
    gender: 'FEMALE',
    phone: '+6281200000002',
    role: 'USER',
    domicile: 'Bandung',
    domicileLat: -6.9175,
    domicileLng: 107.6191,
    allowLiveLocation: true,
    bio: 'Coffee meetups and late-night map radar explorer.',
  },
  {
    key: 'bima',
    email: 'bima@hipeeps.local',
    nickname: 'bima_peeps',
    name: 'Bima Kusuma',
    dob: new Date('2001-11-08T00:00:00.000Z'),
    gender: 'MALE',
    phone: '+6281200000003',
    role: 'USER',
    domicile: 'Yogyakarta',
    domicileLat: -7.7956,
    domicileLng: 110.3695,
    allowLiveLocation: true,
    bio: 'Weekend convoy organizer on HiPeeps.',
  },
]);

export function isAuthSandboxEnabled(env = process.env) {
  return String(env.AUTH_SANDBOX_MODE ?? '').trim().toLowerCase() === 'true';
}

export function getPersonaTemplate(personaKey = 'primary') {
  const clean = String(personaKey || 'primary').trim().toLowerCase();
  return (
    SANDBOX_PERSONAS.find((p) => p.key === clean || p.email === clean) ||
    SANDBOX_PERSONAS[0]
  );
}

const ensuredUsersCache = new Map();

export async function ensureSandboxUser(personaKey = 'primary', db = prisma) {
  const tpl = getPersonaTemplate(personaKey);
  if (ensuredUsersCache.has(tpl.email)) {
    return ensuredUsersCache.get(tpl.email);
  }

  const placeholderHash = `sandbox:${crypto.createHash('sha256').update(tpl.email).digest('hex')}`;
  const user = await db.user.upsert({
    where: { email: tpl.email },
    update: {
      allowLiveLocation: true,
      isEmailVerified: true,
    },
    create: {
      email: tpl.email,
      nickname: tpl.nickname,
      name: tpl.name,
      dob: tpl.dob,
      gender: tpl.gender,
      phone: tpl.phone,
      passwordHash: placeholderHash,
      role: tpl.role,
      domicileLat: tpl.domicileLat,
      domicileLng: tpl.domicileLng,
      allowLiveLocation: tpl.allowLiveLocation,
      bio: tpl.bio,
      isEmailVerified: true,
    },
  });

  ensuredUsersCache.set(tpl.email, user);
  return user;
}

export async function ensureAllSandboxPersonas(db = prisma) {
  const users = [];
  for (const persona of SANDBOX_PERSONAS) {
    users.push(await ensureSandboxUser(persona.key, db));
  }
  return users;
}

export function resetSandboxCache() {
  ensuredUsersCache.clear();
}

export async function resolveSandboxIdentity(req, db = prisma) {
  const personaKey =
    req?.get?.('x-sandbox-persona') ||
    req?.headers?.['x-sandbox-persona'] ||
    req?.cookies?.[SANDBOX_COOKIE_NAME] ||
    'primary';
  const user = await ensureSandboxUser(personaKey, db);
  return {
    userId: user.id,
    email: user.email,
    role: user.role,
    sandbox: true,
    personaKey: getPersonaTemplate(personaKey).key,
  };
}

export function createSandboxAuthRouter({
  db = prisma,
  issueSession = createAuthSession,
  attachCookie = setAuthCookie,
  enabledCheck = isAuthSandboxEnabled,
} = {}) {
  const router = express.Router();

  router.get('/personas', (_req, res) => {
    if (!enabledCheck()) {
      return res.status(404).json({ error: 'Auth sandbox is disabled.' });
    }
    return res.json({
      sandbox: true,
      personas: SANDBOX_PERSONAS.map(({ key, email, nickname, name, domicile }) => ({
        key,
        email,
        nickname,
        name,
        domicile,
      })),
    });
  });

  router.get('/session', async (req, res, next) => {
    if (!enabledCheck()) {
      return res.status(404).json({ error: 'Auth sandbox is disabled.' });
    }
    try {
      const personaKey =
        req.query?.persona ||
        req.get?.('x-sandbox-persona') ||
        req.cookies?.[SANDBOX_COOKIE_NAME] ||
        'primary';
      const user = await ensureSandboxUser(personaKey, db);
      const token = await issueSession(user);
      attachCookie(res, token);
      if (typeof res.cookie === 'function') {
        res.cookie(SANDBOX_COOKIE_NAME, getPersonaTemplate(personaKey).key, {
          httpOnly: false,
          sameSite: 'lax',
          path: '/',
          maxAge: 24 * 60 * 60 * 1000,
        });
      }
      const { passwordHash: _ignored, ...safeUser } = user;
      return res.json({
        sandbox: true,
        personaKey: getPersonaTemplate(personaKey).key,
        user: safeUser,
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/switch', async (req, res, next) => {
    if (!enabledCheck()) {
      return res.status(404).json({ error: 'Auth sandbox is disabled.' });
    }
    try {
      const personaKey = req.body?.persona || 'primary';
      const user = await ensureSandboxUser(personaKey, db);
      const token = await issueSession(user);
      attachCookie(res, token);
      if (typeof res.cookie === 'function') {
        res.cookie(SANDBOX_COOKIE_NAME, getPersonaTemplate(personaKey).key, {
          httpOnly: false,
          sameSite: 'lax',
          path: '/',
          maxAge: 24 * 60 * 60 * 1000,
        });
      }
      const { passwordHash: _ignored, ...safeUser } = user;
      return res.json({
        sandbox: true,
        personaKey: getPersonaTemplate(personaKey).key,
        user: safeUser,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
