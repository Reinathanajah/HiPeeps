import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { Resend } from 'resend';
import { redis } from '../lib/redis.js';
import prisma from '../lib/prisma.js';
import jwt from 'jsonwebtoken';
import {
  registerEvent,
  getEventRegistrationForManage,
  confirmEventRegistration,
  deleteOwnEventRegistration,
  purgeExpiredUnconfirmedEventRegistrations,
  buildEventRegistrationWaMessage,
  listPublicEvents,
  getPublicEvent,
} from '../controllers/eventRegistrationController.js';
import {
  checkEventRegistrationDefense,
  setEventRegistrationCooldown,
  clearEventRegistrationCooldown,
  clearMemStoreForTesting,
  getMem,
} from '../middleware/ingressDefense.js';
import {
  buildEventRegistrationEmailHtml,
  buildEventPaymentConfirmedEmailHtml,
} from '../lib/mailer.js';

// ── Strict Invariant: Conserve Resend Tokens (Never dispatch real emails in tests) ──
try {
  const dummyResend = new Resend('re_mock_test_key_for_safety');
  const emailsProto = Object.getPrototypeOf(dummyResend.emails);
  emailsProto.send = async () => ({ data: { id: 'mock-resend-event-id' }, error: null });
} catch {}

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(key, val) {
      headers[key.toLowerCase()] = String(val);
      return this;
    },
    getHeader(key) {
      return headers[key.toLowerCase()];
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
}

describe('PIRAMIDA PENGUJIAN VERTIKAL: SEE EVENT FORM (EVENT REGISTRATION)', () => {
  beforeEach(() => {
    clearMemStoreForTesting();
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // FASE 1: UNIT & BOUNDARY VALIDATION FOUNDATION (FONDASI VALIDASI MURNI)
  // ═════════════════════════════════════════════════════════════════════════════
  describe('Fase 1: Unit & Boundary Validation Foundation (Fondasi Validasi Murni)', () => {
    describe('1.1. Candidate Buffer & Identity Resolution', () => {
      it('rejects guest registration with missing or invalid email address with 400 Bad Request', async () => {
        const badEmails = ['', 'invalid-email', 'user@', '@kalceria.com', 'client@domain'];
        for (const badEmail of badEmails) {
          const req = {
            params: { eventId: 'event-uuid-1' },
            body: {
              name: 'Reinathan',
              email: badEmail,
              contact: '+628117998790',
              selectedSession: 'Morning Session',
            },
            ip: '127.0.0.1',
          };
          const res = createMockRes();
          await registerEvent(req, res, () => {});

          assert.equal(res.statusCode, 400);
          assert.match(res.body.error, /guest/i);
        }
      });

      it('rejects guest registration with short or gibberish WhatsApp contact (< 5 chars) with 400 Bad Request', async () => {
        const badContacts = ['', '123', 'wa', 'none'];
        for (const badContact of badContacts) {
          const req = {
            params: { eventId: 'event-uuid-1' },
            body: {
              name: 'Reinathan',
              email: 'guest@kalceria.id',
              contact: badContact,
              selectedSession: 'Morning Session',
            },
            ip: '127.0.0.1',
          };
          const res = createMockRes();
          await registerEvent(req, res, () => {});

          assert.equal(res.statusCode, 400);
          assert.match(res.body.error, /guest/i);
        }
      });

      it('rejects registration with missing identity (no auth session, no guest details, no account identifier) with 401 Unauthorized', async () => {
        const req = {
          params: { eventId: 'event-uuid-1' },
          body: {
            selectedSession: 'Morning Session',
          },
          ip: '127.0.0.1',
        };
        const res = createMockRes();
        await registerEvent(req, res, () => {});

        assert.equal(res.statusCode, 401);
        assert.match(res.body.error, /account email\/username or guest details/i);
      });

      it('rejects "By Account" mode registration when unauthenticated with 401 Login First.', async () => {
        const req = {
          params: { eventId: 'event-uuid-1' },
          body: {
            mode: 'account',
            selectedSession: 'Morning Session',
          },
          ip: '127.0.0.1',
        };
        const res = createMockRes();
        await registerEvent(req, res, () => {});

        assert.equal(res.statusCode, 401);
        assert.equal(res.body.error, 'Login First.');
      });

      it('resolves account user by identifier (nickname or email) without creating duplicate accounts', async () => {
        const originalFindUnique = prisma.user.findUnique;
        const originalTransaction = prisma.$transaction;

        prisma.user.findUnique = async ({ where }) => {
          if (where.email === 'registered.member@kalceria.id') {
            return { id: 'user-member-999', name: 'Member Kalceria', email: 'registered.member@kalceria.id' };
          }
          return null;
        };

        const mockEvent = {
          id: 'event-active-1',
          title: 'Track Day Sentul',
          status: 'OPEN',
          quota: 50,
          regStartTime: new Date(Date.now() - 10000),
          regEndTime: new Date(Date.now() + 86400000),
          sessionOptions: ['Morning Session', 'Afternoon Session'],
        };

        prisma.$transaction = async (fn) => {
          const fakeTx = {
            $queryRaw: async () => [{ id: 'event-active-1' }],
            event: { findUnique: async () => mockEvent },
            eventRegistration: {
              deleteMany: async () => ({ count: 0 }),
              findUnique: async () => null,
              count: async () => 10,
              create: async ({ data }) => ({
                id: 'reg-new-uuid-1',
                ...data,
                createdAt: new Date(),
                user: { name: 'Member Kalceria', email: 'registered.member@kalceria.id', phone: '+628117998790' },
                event: mockEvent,
              }),
            },
          };
          return fn(fakeTx);
        };

        try {
          const req = {
            params: { eventId: 'event-active-1' },
            body: {
              identifier: 'registered.member@kalceria.id',
              selectedSession: 'Morning Session',
            },
            ip: '127.0.0.1',
          };
          const res = createMockRes();
          await registerEvent(req, res, () => {});

          assert.equal(res.statusCode, 201);
          assert.equal(res.body.registration.id, 'reg-new-uuid-1');
          assert.ok(res.body.whatsappUrl);
          assert.ok(res.body.cancelToken);
        } finally {
          prisma.user.findUnique = originalFindUnique;
          prisma.$transaction = originalTransaction;
        }
      });
    });

    describe('1.2. Session Selection & Quota Boundaries', () => {
      it('rejects registration when selectedSession is invalid or not in event.sessionOptions with 400 Bad Request', async () => {
        const originalFindUnique = prisma.user.findUnique;
        const originalTransaction = prisma.$transaction;

        prisma.user.findUnique = async () => ({
          id: 'mock-user-1',
          name: 'Reinathan',
          email: 'reinathan@kalceria.id',
        });

        const mockEvent = {
          id: 'event-session-test',
          title: 'Car Meet Depok',
          status: 'OPEN',
          quota: 20,
          regStartTime: new Date(Date.now() - 10000),
          regEndTime: new Date(Date.now() + 86400000),
          sessionOptions: ['Session A: 09:00 - 12:00', 'Session B: 13:00 - 16:00'],
        };

        prisma.$transaction = async (fn) => {
          const fakeTx = {
            $queryRaw: async () => [{ id: 'event-session-test' }],
            event: { findUnique: async () => mockEvent },
          };
          return fn(fakeTx);
        };

        try {
          const req = {
            params: { eventId: 'event-session-test' },
            body: {
              name: 'Reinathan',
              email: 'reinathan@kalceria.id',
              contact: '+628117998790',
              selectedSession: 'Invalid Phantom Session',
            },
            ip: '127.0.0.1',
          };
          const res = createMockRes();
          await registerEvent(req, res, () => {});

          assert.equal(res.statusCode, 400);
          assert.match(res.body.error, /session/i);
        } finally {
          prisma.user.findUnique = originalFindUnique;
          prisma.$transaction = originalTransaction;
        }
      });

      it('rejects registration when event is closed or registration window is expired with 400 Bad Request', async () => {
        const originalFindUnique = prisma.user.findUnique;
        const originalTransaction = prisma.$transaction;

        prisma.user.findUnique = async () => ({
          id: 'mock-user-1',
          name: 'Reinathan',
          email: 'reinathan@kalceria.id',
        });

        const closedEvent = {
          id: 'event-closed-test',
          title: 'Night Run BSD',
          status: 'CLOSED', // Event closed!
          quota: 30,
          regStartTime: new Date(Date.now() - 50000),
          regEndTime: new Date(Date.now() - 10000),
          sessionOptions: ['Night Session'],
        };

        prisma.$transaction = async (fn) => {
          const fakeTx = {
            $queryRaw: async () => [{ id: 'event-closed-test' }],
            event: { findUnique: async () => closedEvent },
          };
          return fn(fakeTx);
        };

        try {
          const req = {
            params: { eventId: 'event-closed-test' },
            body: {
              name: 'Reinathan',
              email: 'reinathan@kalceria.id',
              contact: '+628117998790',
              selectedSession: 'Night Session',
            },
            ip: '127.0.0.1',
          };
          const res = createMockRes();
          await registerEvent(req, res, () => {});

          assert.equal(res.statusCode, 400);
          assert.match(res.body.error, /closed/i);
        } finally {
          prisma.user.findUnique = originalFindUnique;
          prisma.$transaction = originalTransaction;
        }
      });

      it('rejects registration when quota is completely full (count >= quota) with 400 Bad Request', async () => {
        const originalFindUnique = prisma.user.findUnique;
        const originalTransaction = prisma.$transaction;

        prisma.user.findUnique = async () => ({
          id: 'mock-user-1',
          name: 'Reinathan',
          email: 'reinathan@kalceria.id',
        });

        const fullEvent = {
          id: 'event-full-test',
          title: 'Exclusive Dyno Session',
          status: 'OPEN',
          quota: 5, // Quota of 5
          regStartTime: new Date(Date.now() - 10000),
          regEndTime: new Date(Date.now() + 86400000),
          sessionOptions: ['Dyno Slot 1'],
        };

        prisma.$transaction = async (fn) => {
          const fakeTx = {
            $queryRaw: async () => [{ id: 'event-full-test' }],
            event: { findUnique: async () => fullEvent },
            eventRegistration: {
              deleteMany: async () => ({ count: 0 }),
              findUnique: async () => null,
              count: async () => 5, // Already 5 registered!
            },
          };
          return fn(fakeTx);
        };

        try {
          const req = {
            params: { eventId: 'event-full-test' },
            body: {
              name: 'Reinathan',
              email: 'reinathan@kalceria.id',
              contact: '+628117998790',
              selectedSession: 'Dyno Slot 1',
            },
            ip: '127.0.0.1',
          };
          const res = createMockRes();
          await registerEvent(req, res, () => {});

          assert.equal(res.statusCode, 400);
          assert.match(res.body.error, /full/i);
        } finally {
          prisma.user.findUnique = originalFindUnique;
          prisma.$transaction = originalTransaction;
        }
      });
    });

    describe('1.3. Deduplication & Resend Quota Conservation', () => {
      it('rejects duplicate registration when email is already registered on same event with 409 Conflict', async () => {
        const originalFindUnique = prisma.user.findUnique;
        const originalTransaction = prisma.$transaction;

        prisma.user.findUnique = async () => ({
          id: 'mock-user-reuse',
          name: 'Varsha',
          email: 'varsikurniawan@gmail.com',
        });

        const mockEvent = {
          id: 'event-reuse-test',
          title: 'Track Day Sentul',
          status: 'OPEN',
          quota: 50,
          regStartTime: new Date(Date.now() - 10000),
          regEndTime: new Date(Date.now() + 86400000),
          sessionOptions: ['Morning Session'],
        };

        const existingPendingReg = {
          id: 'reg-existing-pending-123',
          userId: 'mock-user-reuse',
          eventId: 'event-reuse-test',
          selectedSession: 'Morning Session',
          paymentStatus: 'PENDING',
          createdAt: new Date(),
          user: { name: 'Varsha', email: 'varsikurniawan@gmail.com', phone: '+628117998790' },
          event: mockEvent,
        };

        prisma.$transaction = async (fn) => {
          const fakeTx = {
            $queryRaw: async () => [{ id: 'event-reuse-test' }],
            event: { findUnique: async () => mockEvent },
            eventRegistration: {
              deleteMany: async () => ({ count: 0 }),
              findFirst: async () => existingPendingReg,
              findUnique: async () => existingPendingReg,
            },
          };
          return fn(fakeTx);
        };

        try {
          const req = {
            params: { eventId: 'event-reuse-test' },
            body: {
              name: 'Varsha',
              email: 'varsikurniawan@gmail.com',
              contact: '+628117998790',
              selectedSession: 'Morning Session',
            },
            ip: '127.0.0.1',
          };
          const res = createMockRes();
          await registerEvent(req, res, () => {});

          assert.equal(res.statusCode, 409);
          assert.equal(res.body.error, 'Email sudah terdaftar untuk event ini.');
        } finally {
          prisma.user.findUnique = originalFindUnique;
          prisma.$transaction = originalTransaction;
        }
      });

      it('rejects registration when user is already CONFIRMED with 409 Conflict', async () => {
        const originalFindUnique = prisma.user.findUnique;
        const originalTransaction = prisma.$transaction;

        prisma.user.findUnique = async () => ({
          id: 'mock-user-confirmed',
          name: 'Varsha',
          email: 'varsikurniawan@gmail.com',
        });

        const mockEvent = {
          id: 'event-confirmed-test',
          title: 'Track Day Sentul',
          status: 'OPEN',
          quota: 50,
          regStartTime: new Date(Date.now() - 10000),
          regEndTime: new Date(Date.now() + 86400000),
          sessionOptions: ['Morning Session'],
        };

        const existingConfirmedReg = {
          id: 'reg-already-confirmed-456',
          userId: 'mock-user-confirmed',
          eventId: 'event-confirmed-test',
          selectedSession: 'Morning Session',
          paymentStatus: 'CONFIRMED', // Already confirmed!
          user: { name: 'Varsha', email: 'varsikurniawan@gmail.com', phone: '+628117998790' },
          event: mockEvent,
        };

        prisma.$transaction = async (fn) => {
          const fakeTx = {
            $queryRaw: async () => [{ id: 'event-confirmed-test' }],
            event: { findUnique: async () => mockEvent },
            eventRegistration: {
              deleteMany: async () => ({ count: 0 }),
              findFirst: async () => existingConfirmedReg,
              findUnique: async () => existingConfirmedReg,
            },
          };
          return fn(fakeTx);
        };

        try {
          const req = {
            params: { eventId: 'event-confirmed-test' },
            body: {
              name: 'Varsha',
              email: 'varsikurniawan@gmail.com',
              contact: '+628117998790',
              selectedSession: 'Morning Session',
            },
            ip: '127.0.0.1',
          };
          const res = createMockRes();
          await registerEvent(req, res, () => {});

          assert.equal(res.statusCode, 409);
          assert.equal(res.body.isConfirmed, true);
          assert.match(res.body.error, /terdaftar|terkonfirmasi/i);
        } finally {
          prisma.user.findUnique = originalFindUnique;
          prisma.$transaction = originalTransaction;
        }
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // FASE 2: COMPOUND SECURITY & INGRESS DEFENSE GATE
  // ═════════════════════════════════════════════════════════════════════════════
  describe('Fase 2: Compound Security & Ingress Defense Gate', () => {
    describe('2.1. Layer 7 Botnet Mitigation', () => {
      it('blocks automated attack tools and scanners (sqlmap, nikto, loic, hoic, masscan) with 403 Forbidden', async () => {
        const maliciousUAs = [
          'Mozilla/5.0 LOIC/1.0.8',
          'sqlmap/1.6.12#stable',
          'Nikto/2.1.6',
          'masscan/1.3',
        ];

        for (const ua of maliciousUAs) {
          const req = {
            headers: { 'user-agent': ua },
            ip: '198.51.100.44',
          };
          const res = createMockRes();
          let passed = false;
          await checkEventRegistrationDefense(req, res, () => { passed = true; });

          assert.equal(passed, false);
          assert.equal(res.statusCode, 403);
          assert.match(res.body.error, /security policy/i);
        }
      });
    });

    describe('2.2. Burst Rate Limiting', () => {
      it('allows up to 5 fast attempts and blocks 6th with 429 and Retry-After: 20', async () => {
        const ip = '198.51.100.77';
        const req = {
          headers: { 'user-agent': 'KalceriaEventClient/1.0' },
          ip,
        };

        try { await redis.del(`event-reg:burst:${ip}`); } catch {}

        for (let i = 1; i <= 5; i++) {
          const res = createMockRes();
          let passed = false;
          await checkEventRegistrationDefense(req, res, () => { passed = true; });
          assert.equal(passed, true, `Event registration attempt ${i} should pass burst filter`);
        }

        const burstRes = createMockRes();
        let passed = false;
        await checkEventRegistrationDefense(req, burstRes, () => { passed = true; });

        assert.equal(passed, false);
        assert.equal(burstRes.statusCode, 429);
        assert.match(burstRes.body.error, /velocity/i);
        assert.equal(burstRes.getHeader('retry-after'), '20');
      });
    });

    describe('2.3. Hourly Rate Limiting (Token Flooding Shield)', () => {
      it('enforces maximum 15 registrations per hour per network and blocks 16th with 429 and Retry-After: 3600', async () => {
        const ip = '198.51.100.88';
        const hourlyKey = `event-reg:hourly:${ip}`;

        // Reset test key
        try { await redis.del(hourlyKey); } catch {}

        // Mock 15 registrations within the hour
        for (let i = 1; i <= 15; i++) {
          const req = {
            headers: { 'user-agent': 'KalceriaEventClient/1.0' },
            ip,
          };
          const res = createMockRes();
          let passed = false;
          // Clear burst key so burst filter doesn't trip while testing hourly ceiling
          try { await redis.del(`event-reg:burst:${ip}`); } catch {}
          await checkEventRegistrationDefense(req, res, () => { passed = true; });
          assert.equal(passed, true, `Attempt ${i} within hourly quota should pass`);
        }

        // 16th registration trips the hourly shield
        const req16 = {
          headers: { 'user-agent': 'KalceriaEventClient/1.0' },
          ip,
        };
        try { await redis.del(`event-reg:burst:${ip}`); } catch {}
        const res16 = createMockRes();
        let passed = false;
        await checkEventRegistrationDefense(req16, res16, () => { passed = true; });

        assert.equal(passed, false);
        assert.equal(res16.statusCode, 429);
        assert.match(res16.body.error, /per jam telah tercapai/i);
        assert.equal(res16.getHeader('retry-after'), '3600');
      });
    });

    describe('2.4. Multi-Dimensional 24-Hour Cooldown & Release Protocol', () => {
      it('blocks subsequent registration attempt with same email address with 429', async () => {
        const testEmail = 'cooldown.user@kalceria.id';
        const eventId = 'event-cooldown-test-99';
        const req1 = {
          headers: { 'user-agent': 'Chrome/124.0' },
          params: { eventId },
          body: { email: testEmail },
          ip: '203.0.113.190',
        };

        // 1. First attempt passes
        const res1 = createMockRes();
        let passed1 = false;
        await checkEventRegistrationDefense(req1, res1, () => { passed1 = true; });
        assert.equal(passed1, true);

        // 2. Set cooldown
        await setEventRegistrationCooldown(req1, eventId, null, testEmail);

        // 3. Second attempt from different IP but same email is blocked with 429
        const req2 = {
          headers: { 'user-agent': 'Chrome/124.0' },
          params: { eventId },
          body: { email: testEmail },
          ip: '203.0.113.199', // Different IP!
        };
        const res2 = createMockRes();
        let passed2 = false;
        await checkEventRegistrationDefense(req2, res2, () => { passed2 = true; });

        assert.equal(passed2, false);
        assert.equal(res2.statusCode, 429);
        assert.match(res2.body.error, /cooldown active/i);
        assert.ok(res2.getHeader('retry-after'));
      });

      it('clears registration cooldown cleanly upon legitimate cancellation', async () => {
        const testEmail = 'cancel.user@kalceria.id';
        const eventId = 'event-cancel-test-11';
        const req = {
          headers: { 'user-agent': 'Chrome/124.0' },
          params: { eventId },
          body: { email: testEmail },
          ip: '203.0.113.191',
        };

        // Set cooldown
        await setEventRegistrationCooldown(req, eventId, 'user-cancel-1', testEmail);

        // Clear cooldown upon cancellation
        await clearEventRegistrationCooldown(req, eventId, 'user-cancel-1', testEmail);

        // Subsequent registration passes
        const resAllowed = createMockRes();
        let passed = false;
        await checkEventRegistrationDefense(req, resAllowed, () => { passed = true; });
        assert.equal(passed, true, 'Registration after cancellation must pass defense cleanly');
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // FASE 3: DOUBLE COMPOUND - STATE LIFECYCLE, 3-MINUTE WINDOW & POSTER PERSISTENCE
  // ═════════════════════════════════════════════════════════════════════════════
  describe('Fase 3: Double Compound - State Lifecycle, 3-Minute Window & Poster Persistence', () => {
    describe('3.1. WhatsApp Message Formatting (Admin Target + Zero Emojis)', () => {
      it('buildEventRegistrationWaMessage formats coherent event metadata with target +62 8117998790 and zero emojis', () => {
        const mockEvent = {
          title: 'Morning Rolling Shot Sentul',
          location: 'Sentul International Circuit, Bogor',
          price: 150000,
        };
        const mockRegistration = {
          id: 'reg-abcdef-987654',
          selectedSession: 'Batch 1: 08:00 - 10:00 WIB',
          paymentStatus: 'PENDING',
          createdAt: new Date('2026-11-20T08:30:00Z'),
        };
        const mockUser = {
          name: 'Reinathan',
          email: 'reinathan@kalceria.id',
          phone: '+628117998790',
        };

        const msg = buildEventRegistrationWaMessage({
          event: mockEvent,
          registration: mockRegistration,
          user: mockUser,
          paymentCheckoutUrl: 'https://checkout.kalceria.id/pay/reg-abcdef-987654',
        });

        assert.match(msg, /^PENDAFTARAN EVENT - SEE EVENT/);
        assert.match(msg, /Booking ID: #987654/);
        assert.match(msg, /Event: Morning Rolling Shot Sentul/);
        assert.match(msg, /Sesi: Batch 1: 08:00 - 10:00 WIB/);
        assert.match(msg, /Nama Pendaftar: Reinathan/);
        assert.match(msg, /Email Pendaftar: reinathan@kalceria\.id/);
        assert.match(msg, /WhatsApp Pendaftar: \+628117998790/);
        assert.match(msg, /Lokasi Event: Sentul International Circuit/);
        assert.match(msg, /Total Tagihan: Rp 150\.000/);
        assert.match(msg, /Link Pembayaran Online: https:\/\/checkout\.kalceria\.id/);
        assert.match(msg, /3 menit/);

        // Strict zero-emoji check
        const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
        assert.equal(emojiRegex.test(msg), false, 'See Event WhatsApp message must not contain any emojis');
      });

      it('buildEventRegistrationWaMessage formats free entry price Rp 0 (Gratis / Free Entry)', () => {
        const mockEvent = {
          title: 'Car Meetup Depok',
          location: 'Margonda Raya, Depok',
          price: 0, // Free event
        };
        const mockRegistration = {
          id: 'reg-free-001',
          selectedSession: 'General Admission',
          paymentStatus: 'PENDING',
          createdAt: new Date(),
        };
        const mockUser = {
          name: 'Varsha',
          email: 'varsikurniawan@gmail.com',
          phone: '+628117998790',
        };

        const msg = buildEventRegistrationWaMessage({
          event: mockEvent,
          registration: mockRegistration,
          user: mockUser,
        });

        assert.match(msg, /Total Tagihan: Rp 0 \(Gratis \/ Free Entry\)/);
      });
    });

    describe('3.2. 3-Minute Window Lifecycle (Inspect vs Expire)', () => {
      it('getEventRegistrationForManage allows access within 3 minutes and returns dynamic remainingSeconds', async () => {
        const originalFindUnique = prisma.eventRegistration.findUnique;
        const now = new Date();
        const createdAt = new Date(now.getTime() - 40 * 1000); // 40s ago (within 180s)

        prisma.eventRegistration.findUnique = async () => ({
          id: 'reg-manage-test-1',
          userId: 'user-auth-123',
          eventId: 'event-uuid-1',
          selectedSession: 'Morning Session',
          paymentStatus: 'PENDING',
          createdAt,
          event: { id: 'event-uuid-1', title: 'Kalceria Track Meet' },
          user: { id: 'user-auth-123', name: 'Reinathan', email: 'reinathan@kalceria.id', phone: '+628117998790' },
        });

        try {
          const cancelSecret = process.env.JWT_SECRET || 'kalceria-service-cancel-fallback-secret';
          const validToken = jwt.sign(
            { registrationId: 'reg-manage-test-1', userId: 'user-auth-123' },
            cancelSecret,
            { expiresIn: '3m', issuer: 'kalceria-api' }
          );

          const req = {
            params: { id: 'reg-manage-test-1' },
            query: { token: validToken },
            get: (h) => (h === 'x-manage-token' ? validToken : ''),
          };
          const res = createMockRes();
          await getEventRegistrationForManage(req, res, () => {});

          assert.equal(res.statusCode, 200);
          assert.equal(res.body.isConfirmed, false);
          assert.ok(res.body.remainingSeconds <= 142 && res.body.remainingSeconds >= 120);
        } finally {
          prisma.eventRegistration.findUnique = originalFindUnique;
        }
      });

      it('getEventRegistrationForManage and deleteOwnEventRegistration reject with 403 when 3-minute window has expired', async () => {
        const originalFindUnique = prisma.eventRegistration.findUnique;
        const originalDelete = prisma.eventRegistration.delete;
        const now = new Date();
        const createdAt = new Date(now.getTime() - 195 * 1000); // 195s ago (> 180s / 3m)

        prisma.eventRegistration.findUnique = async () => ({
          id: 'reg-expired-test-1',
          userId: 'user-auth-123',
          eventId: 'event-uuid-1',
          selectedSession: 'Morning Session',
          paymentStatus: 'PENDING',
          createdAt,
          event: { id: 'event-uuid-1', title: 'Kalceria Track Meet' },
          user: { id: 'user-auth-123', name: 'Reinathan', email: 'reinathan@kalceria.id' },
        });
        prisma.eventRegistration.delete = async () => ({ id: 'reg-expired-test-1' });

        try {
          const cancelSecret = process.env.JWT_SECRET || 'kalceria-service-cancel-fallback-secret';
          const validToken = jwt.sign(
            { registrationId: 'reg-expired-test-1', userId: 'user-auth-123' },
            cancelSecret,
            { expiresIn: '10m', issuer: 'kalceria-api' } // JWT valid, but DB createdAt expired!
          );

          // 1. Manage inspect is rejected
          const reqManage = {
            params: { id: 'reg-expired-test-1' },
            query: { token: validToken },
            get: (h) => (h === 'x-manage-token' ? validToken : ''),
          };
          const resManage = createMockRes();
          await getEventRegistrationForManage(reqManage, resManage, () => {});
          assert.equal(resManage.statusCode, 403);
          assert.match(resManage.body.error, /3 menit/i);

          // 2. Cancellation is rejected
          const reqDelete = {
            params: { id: 'reg-expired-test-1' },
            query: { token: validToken },
            get: (h) => (h === 'x-cancel-token' ? validToken : ''),
          };
          const resDelete = createMockRes();
          await deleteOwnEventRegistration(reqDelete, resDelete, () => {});
          assert.equal(resDelete.statusCode, 403);
          assert.match(resDelete.body.error, /3 menit/i);
        } finally {
          prisma.eventRegistration.findUnique = originalFindUnique;
          prisma.eventRegistration.delete = originalDelete;
        }
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // FASE 4: PIRAMIDA VERTICAL SLICE UTUH (END-TO-END VERTICAL SLICE)
  // ═════════════════════════════════════════════════════════════════════════════
  describe('Fase 4: Pyramidal Vertical Slice Utuh (End-to-End Vertical Slice)', () => {
    describe('4.1. Three-Step Email Lifecycle Protocol (Registration vs Confirmed Receipts)', () => {
      const mockEvent = {
        title: 'Morning Rolling Shot Sentul',
        displayPhotoUrl: 'https://images.kalceria.id/events/rolling-shot-sentul-poster.jpg',
        location: 'Sentul International Circuit',
        price: 150000,
      };
      const mockRegistration = {
        id: 'reg-email-lifecycle-123',
        selectedSession: 'Batch 1: 08:00 - 10:00 WIB',
        user: { name: 'Varsha Kurniawan', email: 'varsikurniawan@gmail.com', phone: '+628117998790' },
      };

      it('Email #1 (Registration) renders Event Poster photo, order parameters, 3-minute policy, and CONFIRM / CANCEL buttons', () => {
        const html = buildEventRegistrationEmailHtml({
          event: mockEvent,
          registration: mockRegistration,
          cancelToken: 'sample-event-token-1',
          paymentCheckoutUrl: 'https://checkout.kalceria.id/pay/reg-email-lifecycle-123',
        });

        // 1. Poster photo included
        assert.match(html, /rolling-shot-sentul-poster\.jpg/);
        // 2. Metadata present
        assert.match(html, /Morning Rolling Shot Sentul/);
        assert.match(html, /Batch 1: 08:00 - 10:00 WIB/);
        assert.match(html, /Varsha Kurniawan/);
        assert.match(html, /varsikurniawan@gmail\.com/);
        assert.match(html, /150\.000/);
        // 3. 3-Minute policy present
        assert.match(html, /3 Menit/);
        assert.match(html, /Mandatory Confirmation/);
        // 4. Magic Link buttons
        assert.match(html, /CONFIRM/);
        assert.match(html, /CANCEL/);
        assert.match(html, /Bayar Online Sekarang/);
      });

      it('Email #2 (Confirmed Receipt) renders Event Poster photo, confirmed badge, and STRICTLY ZERO ACTION BUTTONS', () => {
        const html = buildEventPaymentConfirmedEmailHtml({
          event: mockEvent,
          registration: mockRegistration,
        });

        // 1. Poster photo included
        assert.match(html, /rolling-shot-sentul-poster\.jpg/);
        // 2. Confirmed status & summary
        assert.match(html, /terkonfirmasi/i);
        assert.match(html, /Order Confirmed/i);
        assert.match(html, /CONFIRMED/);
        // 3. Strict invariant: Zero action buttons once confirmed
        assert.doesNotMatch(html, />CONFIRM</);
        assert.doesNotMatch(html, />CANCEL</);
        assert.doesNotMatch(html, />EDIT</);
      });
    });

    describe('4.2. Confirm Action & Super-Variable Lock (Idempotency & Operation Locking)', () => {
      it('confirmEventRegistration persists registration to CONFIRMED and locks subsequent cancellation', async () => {
        const originalFindUnique = prisma.eventRegistration.findUnique;
        const originalTransaction = prisma.$transaction;

        let regStatus = 'PENDING';
        prisma.eventRegistration.findUnique = async () => ({
          id: 'reg-lock-test-999',
          userId: 'user-auth-123',
          eventId: 'event-uuid-1',
          paymentStatus: regStatus,
          createdAt: new Date(),
          event: { id: 'event-uuid-1', title: 'Morning Rolling Shot Sentul', price: 150000 },
          user: { id: 'user-auth-123', name: 'Varsha', email: 'varsikurniawan@gmail.com', phone: '+628117998790' },
        });

        prisma.$transaction = async (cb) => {
          const mockTx = {
            eventRegistration: {
              update: async ({ data }) => {
                regStatus = data.paymentStatus;
                return {
                  id: 'reg-lock-test-999',
                  userId: 'user-auth-123',
                  eventId: 'event-uuid-1',
                  paymentStatus: data.paymentStatus,
                  createdAt: new Date(),
                  event: { id: 'event-uuid-1', title: 'Morning Rolling Shot Sentul', price: 150000 },
                  user: { id: 'user-auth-123', name: 'Varsha', email: 'varsikurniawan@gmail.com', phone: '+628117998790' },
                };
              },
            },
            event: {
              updateMany: async () => ({ count: 1 }),
            },
          };
          return cb(mockTx);
        };

        try {
          const cancelSecret = process.env.JWT_SECRET || 'kalceria-service-cancel-fallback-secret';
          const validToken = jwt.sign(
            { registrationId: 'reg-lock-test-999', userId: 'user-auth-123' },
            cancelSecret,
            { expiresIn: '3m', issuer: 'kalceria-api' }
          );

          // 1. Confirm registration -> status becomes CONFIRMED
          const reqConfirm = {
            params: { id: 'reg-lock-test-999' },
            query: { token: validToken },
            get: (h) => (h === 'x-manage-token' || h === 'x-cancel-token' ? validToken : ''),
          };
          const resConfirm = createMockRes();
          await confirmEventRegistration(reqConfirm, resConfirm, () => {});

          assert.equal(resConfirm.statusCode, 200);
          assert.equal(resConfirm.body.isConfirmed, true);
          assert.equal(regStatus, 'CONFIRMED');

          // 2. Idempotency: re-confirming already CONFIRMED registration succeeds cleanly
          const resReconfirm = createMockRes();
          await confirmEventRegistration(reqConfirm, resReconfirm, () => {});
          assert.equal(resReconfirm.statusCode, 200);
          assert.equal(resReconfirm.body.isConfirmed, true);

          // 3. Super-Variable Lock: Subsequent cancellation is rejected with 403 Forbidden
          const reqCancel = {
            params: { id: 'reg-lock-test-999' },
            query: { token: validToken },
            get: (h) => (h === 'x-cancel-token' ? validToken : ''),
          };
          const resCancel = createMockRes();
          await deleteOwnEventRegistration(reqCancel, resCancel, () => {});

          assert.equal(resCancel.statusCode, 403);
          assert.equal(resCancel.body.isConfirmed, true);
          assert.match(resCancel.body.error, /sudah dikonfirmasi dan terkunci/i);
        } finally {
          prisma.eventRegistration.findUnique = originalFindUnique;
          prisma.$transaction = originalTransaction;
        }
      });
    });

    describe('4.3. Lazy Expiration Purge Protocol', () => {
      it('purgeExpiredUnconfirmedEventRegistrations deletes unconfirmed registrations older than 3 minutes without touching CONFIRMED', async () => {
        const originalDeleteMany = prisma.eventRegistration.deleteMany;
        let deleteFilter = null;

        prisma.eventRegistration.deleteMany = async ({ where }) => {
          deleteFilter = where;
          return { count: 5 };
        };

        try {
          const count = await purgeExpiredUnconfirmedEventRegistrations();
          assert.equal(count, 5);
          assert.equal(deleteFilter.paymentStatus, 'PENDING');
          assert.ok(deleteFilter.createdAt.lt instanceof Date);
        } finally {
          prisma.eventRegistration.deleteMany = originalDeleteMany;
        }
      });

      it('listPublicEvents triggers lazy purge of expired registrations and returns public catalog with pagination', async () => {
        const originalDeleteMany = prisma.eventRegistration.deleteMany;
        const originalFindMany = prisma.event.findMany;

        let purgeCalled = false;
        prisma.eventRegistration.deleteMany = async () => {
          purgeCalled = true;
          return { count: 2 };
        };

        const mockEvents = [
          {
            id: 'event-public-1',
            title: 'Track Day Sentul',
            description: 'Rolling shot and time attack',
            displayPhotoUrl: 'https://images.kalceria.id/event1.jpg',
            location: 'Sentul Circuit',
            regStartTime: new Date(),
            regEndTime: new Date(Date.now() + 86400000),
            sessionOptions: ['Morning', 'Afternoon'],
            price: 100000,
            quota: 40,
            status: 'OPEN',
            _count: { registrations: 12 },
          },
        ];

        prisma.event.findMany = async () => mockEvents;

        try {
          const req = {
            query: { limit: '10' },
          };
          const res = createMockRes();
          await listPublicEvents(req, res, () => {});

          assert.equal(res.statusCode, 200);
          assert.equal(res.body.events.length, 1);
          assert.equal(res.body.events[0].title, 'Track Day Sentul');
          assert.equal(purgeCalled, true, 'listPublicEvents should trigger lazy unconfirmed registration purge');
        } finally {
          prisma.eventRegistration.deleteMany = originalDeleteMany;
          prisma.event.findMany = originalFindMany;
        }
      });
    });
  });

  after(async () => {
    try {
      if (redis?.disconnect) redis.disconnect();
    } catch {}
  });
});

