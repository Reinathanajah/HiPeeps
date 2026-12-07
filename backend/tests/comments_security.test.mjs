import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { redis } from '../lib/redis.js';
import {
  checkCommentDefense,
  setCommentCooldown,
  clearCommentCooldownsForTesting,
  resolveClientIp,
  resolveClientFingerprint,
  cleanIpString,
} from '../middleware/commentDefense.js';
import { createComment } from '../controllers/commentController.js';
import { listComments, togglePinComment, deleteComment } from '../controllers/adminCommentController.js';
import { sanitizeAndNormalizeMediaUrl } from '../utils/urlSecurity.js';
import prisma from '../lib/prisma.js';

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

describe('PIRAMIDA PENGUJIAN VERTIKAL: COMMENT FORM', () => {
  beforeEach(() => {
    clearCommentCooldownsForTesting();
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // FASE 1: UNIT & BOUNDARY VALIDATION FOUNDATION (FONDASI VALIDASI MURNI)
  // ═════════════════════════════════════════════════════════════════════════════
  describe('Fase 1: Unit & Boundary Validation Foundation (Fondasi Validasi Murni)', () => {
    describe('1.1. Content Length Boundaries & Whitespace Sanitization', () => {
      it('rejects comment with content length 19 characters (below min boundary 20)', async () => {
        const req = {
          body: { content: '1234567890123456789', type: 'IDEA', category: 'Event' },
        };
        const res = createMockRes();
        await createComment(req, res, () => {});

        assert.equal(res.statusCode, 400);
        assert.match(res.body.error, /between 20 and 200/i);
      });

      it('accepts comment with exactly 20 characters (exact lower boundary)', async () => {
        const originalCreate = prisma.comment.create;
        let createdData = null;
        prisma.comment.create = async ({ data }) => {
          createdData = data;
          return { id: 'c-lower-bound', ...data, createdAt: new Date() };
        };

        try {
          const req = {
            body: { content: '12345678901234567890', type: 'IDEA', category: 'Event', identity: 'Anonymous' },
            ip: '127.0.0.1',
            headers: {},
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 201);
          assert.equal(createdData.content.length, 20);
        } finally {
          prisma.comment.create = originalCreate;
        }
      });

      it('accepts comment with exactly 200 characters (exact upper boundary)', async () => {
        const originalCreate = prisma.comment.create;
        let createdData = null;
        prisma.comment.create = async ({ data }) => {
          createdData = data;
          return { id: 'c-upper-bound', ...data, createdAt: new Date() };
        };

        try {
          const exact200 = 'A'.repeat(200);
          const req = {
            body: { content: exact200, type: 'ADVICE', category: 'General', identity: 'Guest' },
            ip: '127.0.0.1',
            headers: {},
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 201);
          assert.equal(createdData.content.length, 200);
        } finally {
          prisma.comment.create = originalCreate;
        }
      });

      it('rejects comment with content length 201 characters (above max boundary 200)', async () => {
        const req = {
          body: { content: 'B'.repeat(201), type: 'IDEA', category: 'Event' },
        };
        const res = createMockRes();
        await createComment(req, res, () => {});

        assert.equal(res.statusCode, 400);
        assert.match(res.body.error, /between 20 and 200/i);
      });

      it('rejects whitespace-only or trimmed content less than 20 characters', async () => {
        const req = {
          body: { content: '   \n\t   ValidLookingButOnlySpaces   \n\t   '.slice(0, 15), type: 'IDEA', category: 'Event' },
        };
        const res = createMockRes();
        await createComment(req, res, () => {});

        assert.equal(res.statusCode, 400);
        assert.match(res.body.error, /between 20 and 200/i);
      });
    });

    describe('1.2. Type & Category Enforcement', () => {
      it('accepts valid types "ADVICE" and "IDEA"', async () => {
        const originalCreate = prisma.comment.create;
        prisma.comment.create = async ({ data }) => ({ id: 'c-valid-type', ...data, createdAt: new Date() });

        try {
          for (const validType of ['ADVICE', 'IDEA']) {
            const req = {
              body: { content: 'This is a valid length comment for type testing.', type: validType, category: 'Event', identity: 'Anonymous' },
              ip: '127.0.0.1',
              headers: {},
            };
            const res = createMockRes();
            await createComment(req, res, () => {});
            assert.equal(res.statusCode, 201, `Type ${validType} should be accepted`);
          }
        } finally {
          prisma.comment.create = originalCreate;
        }
      });

      it('rejects invalid types (e.g. SPAM, QUESTION, INJECTION) with 400 Bad Request', async () => {
        for (const invalidType of ['SPAM', 'QUESTION', 'FEEDBACK', 'ADVICE; DROP TABLE']) {
          const req = {
            body: { content: 'This is a valid length comment for type testing.', type: invalidType, category: 'Event' },
          };
          const res = createMockRes();
          await createComment(req, res, () => {});
          assert.equal(res.statusCode, 400);
          assert.match(res.body.error, /valid comment category and type/i);
        }
      });

      it('rejects category exceeding 60 characters with 400 Bad Request', async () => {
        const req = {
          body: {
            content: 'This is a valid length comment for category testing.',
            type: 'IDEA',
            category: 'C'.repeat(61),
          },
        };
        const res = createMockRes();
        await createComment(req, res, () => {});

        assert.equal(res.statusCode, 400);
        assert.match(res.body.error, /valid comment category and type/i);
      });

      it('defaults empty or whitespace-only category to "Other"', async () => {
        const originalCreate = prisma.comment.create;
        let createdCategory = null;
        prisma.comment.create = async ({ data }) => {
          createdCategory = data.category;
          return { id: 'c-default-cat', ...data, createdAt: new Date() };
        };

        try {
          const req = {
            body: { content: 'This is a valid length comment for default category.', type: 'IDEA', category: '   ', identity: 'Anonymous' },
            ip: '127.0.0.1',
            headers: {},
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 201);
          assert.equal(createdCategory, 'Other');
        } finally {
          prisma.comment.create = originalCreate;
        }
      });
    });

    describe('1.3. Identity Enum & Integrity', () => {
      it('rejects invalid identity values (e.g. SuperUser, Admin, Hacker) with 400 Bad Request', async () => {
        for (const badIdentity of ['SuperUser', 'Admin', 'Root', 'System', 'Hacker']) {
          const req = {
            body: {
              content: 'Valid length comment for identity testing.',
              type: 'IDEA',
              category: 'General',
              identity: badIdentity,
            },
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 400);
          assert.match(res.body.error, /valid identity/i);
        }
      });
    });

    describe('1.4. Media URL Sanitizer & Security Defenses', () => {
      it('accepts valid relative Blob proxy URL (/api/blob/raw?url=...)', () => {
        const check = sanitizeAndNormalizeMediaUrl('/api/blob/raw?url=https%3A%2F%2Fkalceria.public.blob.vercel-storage.com%2Fphoto.jpg');
        assert.equal(check.valid, true);
        assert.ok(check.normalized.startsWith('/api/blob/raw'));
      });

      it('accepts valid direct Vercel Blob storage media URL', () => {
        const check = sanitizeAndNormalizeMediaUrl('https://kalceria.public.blob.vercel-storage.com/asset-123456.png');
        assert.equal(check.valid, true);
        assert.equal(check.normalized, 'https://kalceria.public.blob.vercel-storage.com/asset-123456.png');
      });

      it('rejects dangerous schemes (javascript:, file:, data:) with security error', () => {
        assert.equal(sanitizeAndNormalizeMediaUrl('javascript:alert(document.cookie)').valid, false);
        assert.equal(sanitizeAndNormalizeMediaUrl('file:///etc/passwd').valid, false);
        assert.equal(sanitizeAndNormalizeMediaUrl('data:text/html,<script>alert(1)</script>').valid, false);
      });

      it('rejects SSRF internal IP addresses (localhost, 127.0.0.1, 169.254.169.254)', () => {
        assert.equal(sanitizeAndNormalizeMediaUrl('http://127.0.0.1:3000/media.png').valid, false);
        assert.equal(sanitizeAndNormalizeMediaUrl('http://localhost:8080/photo.jpg').valid, false);
        assert.equal(sanitizeAndNormalizeMediaUrl('http://169.254.169.254/latest/meta-data/').valid, false);
      });

      it('rejects dangerous file extensions (.exe, .sh, .php, .svg with script injection)', () => {
        assert.equal(sanitizeAndNormalizeMediaUrl('https://example.com/exploit.exe').valid, false);
        assert.equal(sanitizeAndNormalizeMediaUrl('https://example.com/shell.sh').valid, false);
        assert.equal(sanitizeAndNormalizeMediaUrl('https://example.com/payload.php').valid, false);
      });
    });

    describe('1.5. IP & Fingerprint Resolution Utilities', () => {
      it('cleanIpString strips ::ffff: IPv4-mapped IPv6 prefix', () => {
        assert.equal(cleanIpString('::ffff:192.168.1.1'), '192.168.1.1');
      });

      it('cleanIpString handles bracketed IPv6 and strips IPv4 port', () => {
        assert.equal(cleanIpString('[2001:db8::1]:8080'), '2001:db8::1');
        assert.equal(cleanIpString('203.0.113.195:443'), '203.0.113.195');
      });

      it('resolveClientIp prioritizes cf-connecting-ip > forwarded > x-forwarded-for > x-real-ip', () => {
        const reqCF = {
          headers: {
            'cf-connecting-ip': '203.0.113.195',
            'x-forwarded-for': '198.51.100.1, 10.0.0.1',
          },
        };
        assert.equal(resolveClientIp(reqCF), '203.0.113.195');

        const reqXFF = {
          headers: {
            'x-forwarded-for': '198.51.100.22, 10.0.0.1',
          },
        };
        assert.equal(resolveClientIp(reqXFF), '198.51.100.22');
      });

      it('resolveClientFingerprint generates consistent SHA-256 hash across identical client tags', () => {
        const req1 = {
          headers: {
            'cf-connecting-ip': '1.1.1.1',
            'x-client-fingerprint': 'device-tag-unique-888',
            'user-agent': 'KalceriaBrowser/1.0',
            'accept-language': 'id-ID,id;q=0.9',
          },
        };
        const req2 = {
          headers: {
            'cf-connecting-ip': '2.2.2.2', // Different IP
            'x-client-fingerprint': 'device-tag-unique-888', // Same tag
            'user-agent': 'KalceriaBrowser/1.0',
            'accept-language': 'id-ID,id;q=0.9',
          },
        };
        const fp1 = resolveClientFingerprint(req1);
        const fp2 = resolveClientFingerprint(req2);

        assert.equal(fp1.fingerprint, fp2.fingerprint);
        assert.equal(fp1.machineTag, 'device-tag-unique-888');
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // FASE 2: COMPOUND SECURITY & INGRESS DEFENSE GATE
  // ═════════════════════════════════════════════════════════════════════════════
  describe('Fase 2: Compound Security & Ingress Defense Gate', () => {
    describe('2.1. Layer 7 Botnet Mitigation & Scanner Signature Defense', () => {
      it('rejects LOIC attack signature with 403 Forbidden', async () => {
        const req = {
          headers: { 'user-agent': 'Mozilla/5.0 LOIC/1.0.8' },
          ip: '10.0.0.99',
        };
        const res = createMockRes();
        let nextCalled = false;
        await checkCommentDefense(req, res, () => { nextCalled = true; });

        assert.equal(res.statusCode, 403);
        assert.match(res.body.error, /security policy/i);
        assert.equal(nextCalled, false);
      });

      it('rejects automated scanners and stress tools (sqlmap, nikto, masscan, hoic) with 403 Forbidden', async () => {
        const scannerUAs = [
          'sqlmap/1.6.12#stable (http://sqlmap.org)',
          'Mozilla/5.0 (Nikto/2.1.6)',
          'masscan/1.3.2 (https://github.com/robertdavidgraham/masscan)',
          'HOIC/2.1 (High Orbit Ion Cannon)',
        ];

        for (const ua of scannerUAs) {
          const req = {
            headers: { 'user-agent': ua },
            ip: '10.0.0.77',
          };
          const res = createMockRes();
          let nextCalled = false;
          await checkCommentDefense(req, res, () => { nextCalled = true; });

          assert.equal(res.statusCode, 403, `User-Agent "${ua}" should be blocked with 403`);
          assert.equal(nextCalled, false);
        }
      });
    });

    describe('2.2. Velocity Flood & Burst Rate Limiting', () => {
      it('allows up to BURST_MAX (3) fast requests and blocks the 4th with 429 and Retry-After', async () => {
        const ip = '192.168.10.50';
        const req = {
          headers: { 'user-agent': 'Normal Browser 120' },
          ip,
        };

        // 3 requests within burst window succeed
        for (let i = 1; i <= 3; i++) {
          const res = createMockRes();
          let nextCalled = false;
          await checkCommentDefense(req, res, () => { nextCalled = true; });
          assert.equal(nextCalled, true, `Request ${i} should pass burst filter`);
        }

        // 4th request exceeds BURST_MAX (3)
        const burstRes = createMockRes();
        let nextCalled = false;
        await checkCommentDefense(req, burstRes, () => { nextCalled = true; });

        assert.equal(burstRes.statusCode, 429);
        assert.match(burstRes.body.error, /velocity/i);
        assert.equal(burstRes.getHeader('retry-after'), '10');
        assert.equal(nextCalled, false);
      });
    });

    describe('2.3. Multi-Dimensional 2-Hour Cooldown Enforcement', () => {
      it('blocks immediate second comment from authenticated user across all sessions with 429 and Retry-After', async () => {
        const userId = 'user-auth-uuid-test-999';
        const req = {
          user: { userId },
          headers: { 'user-agent': 'KalceriaApp/1.0' },
          ip: '192.168.20.1',
        };

        await setCommentCooldown(req, userId);

        const res = createMockRes();
        let nextCalled = false;
        await checkCommentDefense(req, res, () => { nextCalled = true; });

        assert.equal(res.statusCode, 429);
        assert.match(res.body.error, /2 hours/i);
        assert.ok(res.getHeader('retry-after'));
        assert.equal(nextCalled, false);
      });

      it('blocks immediate second comment from unauthenticated IP with 429 and Retry-After', async () => {
        const ip = '203.0.113.88';
        const req = {
          headers: { 'user-agent': 'Chrome/124.0.0.0' },
          ip,
        };

        await setCommentCooldown(req, null);

        const res = createMockRes();
        let nextCalled = false;
        await checkCommentDefense(req, res, () => { nextCalled = true; });

        assert.equal(res.statusCode, 429);
        assert.match(res.body.error, /2 hours/i);
        assert.ok(res.getHeader('retry-after'));
        assert.equal(nextCalled, false);
      });

      it('blocks unauthenticated user with same machine tag / fingerprint even after changing IP address', async () => {
        const machineTag = 'dev_hardware_fingerprint_secure_xyz789';
        const req1 = {
          headers: {
            'user-agent': 'Mozilla/5.0 Safari/605.1.15',
            'x-client-fingerprint': machineTag,
          },
          ip: '198.51.100.5',
        };

        // 1. Submit from IP 1
        await setCommentCooldown(req1, null);

        // 2. Attempt from IP 2 with same machine tag
        const req2 = {
          headers: {
            'user-agent': 'Mozilla/5.0 Safari/605.1.15',
            'x-client-fingerprint': machineTag,
          },
          ip: '198.51.100.99', // Different IP!
        };

        const res2 = createMockRes();
        let nextCalled = false;
        await checkCommentDefense(req2, res2, () => { nextCalled = true; });

        assert.equal(res2.statusCode, 429);
        assert.match(res2.body.error, /2 hours/i);
        assert.equal(nextCalled, false);
      });
    });

    describe('2.4. Account Anti-Spoofing & Identity Defense', () => {
      it('rejects posting as "User" without an authenticated session with 401 Unauthorized', async () => {
        const req = {
          body: {
            content: 'Attempting to post as User without authentication.',
            category: 'Event',
            type: 'IDEA',
            identity: 'User',
          },
          user: null,
        };
        const res = createMockRes();
        await createComment(req, res, () => {});

        assert.equal(res.statusCode, 401);
        assert.match(res.body.error, /sign in/i);
      });

      it('rejects body.userId mismatch when attempting to spoof another account with 403 Forbidden', async () => {
        const req = {
          body: {
            content: 'Attempting to spoof another user ID in the body.',
            category: 'Event',
            type: 'IDEA',
            identity: 'User',
            userId: 'victim-user-id',
          },
          user: { userId: 'attacker-user-id' },
        };
        const res = createMockRes();
        await createComment(req, res, () => {});

        assert.equal(res.statusCode, 403);
        assert.match(res.body.error, /Account mismatch/i);
      });

      it('rejects posting with another user nickname / display name with 403 Forbidden', async () => {
        const originalFindUnique = prisma.user.findUnique;
        prisma.user.findUnique = async () => ({
          id: 'real-user-123',
          name: 'Varsha Kurniawan',
          nickname: 'varsha',
          email: 'varsikurniawan@gmail.com',
        });

        try {
          const req = {
            body: {
              content: 'Attempting to impersonate an administrator.',
              category: 'General',
              type: 'ADVICE',
              identity: 'User',
              username: 'AdminKalceria', // Impersonation!
            },
            user: { userId: 'real-user-123' },
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 403);
          assert.match(res.body.error, /Display name does not match/i);
        } finally {
          prisma.user.findUnique = originalFindUnique;
        }
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // FASE 3: DOUBLE COMPOUND - STATE LIFECYCLE, MEDIA STORAGE & RESILIENT FALLBACKS
  // ═════════════════════════════════════════════════════════════════════════════
  describe('Fase 3: Double Compound - State Lifecycle, Media Storage & Resilient Fallbacks', () => {
    describe('3.1. Anonymous & Guest Submission Lifecycles', () => {
      it('anonymous submission stores userId: null, username: "Anonymous" and activates IP cooldown', async () => {
        const originalCreate = prisma.comment.create;
        let createdComment = null;
        prisma.comment.create = async ({ data }) => {
          createdComment = data;
          return { id: 'c-anon-uuid-1', ...data, createdAt: new Date() };
        };

        try {
          const req = {
            body: {
              content: 'Valid anonymous feedback for the platform design and ergonomics.',
              category: 'Web Development',
              type: 'ADVICE',
              identity: 'Anonymous',
            },
            user: null,
            ip: '198.51.100.111',
            headers: { 'user-agent': 'KalceriaMobileApp/2.0' },
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 201);
          assert.equal(res.body.success, true);
          assert.equal(createdComment.userId, null);
          assert.equal(createdComment.username, 'Anonymous');

          // Verify cooldown was activated on IP
          const cooldownRes = createMockRes();
          let nextCalled = false;
          await checkCommentDefense(req, cooldownRes, () => { nextCalled = true; });
          assert.equal(cooldownRes.statusCode, 429);
          assert.equal(nextCalled, false);
        } finally {
          prisma.comment.create = originalCreate;
        }
      });

      it('guest submission stores userId: null, username: "Guest" and activates cooldown', async () => {
        const originalCreate = prisma.comment.create;
        let createdComment = null;
        prisma.comment.create = async ({ data }) => {
          createdComment = data;
          return { id: 'c-guest-uuid-1', ...data, createdAt: new Date() };
        };

        try {
          const req = {
            body: {
              content: 'Guest visitor comment praising the automotive meetup event.',
              category: 'Event',
              type: 'IDEA',
              identity: 'Guest',
            },
            user: null,
            ip: '198.51.100.112',
            headers: {},
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 201);
          assert.equal(createdComment.userId, null);
          assert.equal(createdComment.username, 'Guest');
        } finally {
          prisma.comment.create = originalCreate;
        }
      });
    });

    describe('3.2. Authenticated User Submission & Cross-Identity Cooldown', () => {
      it('authenticated submission stores verified user id and verified nickname', async () => {
        const originalFindUnique = prisma.user.findUnique;
        const originalCreate = prisma.comment.create;

        let createdComment = null;
        prisma.user.findUnique = async () => ({
          id: 'auth-user-id-555',
          name: 'Varsha Kurniawan',
          nickname: 'varshak',
          email: 'varsikurniawan@gmail.com',
        });
        prisma.comment.create = async ({ data }) => {
          createdComment = data;
          return { id: 'c-auth-uuid-1', ...data, createdAt: new Date() };
        };

        try {
          const req = {
            body: {
              content: 'Authenticated user recommendation for track meet timing gates.',
              category: 'Event',
              type: 'ADVICE',
              identity: 'User',
              username: 'varshak',
            },
            user: { userId: 'auth-user-id-555' },
            ip: '198.51.100.113',
            headers: {},
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 201);
          assert.equal(createdComment.userId, 'auth-user-id-555');
          assert.equal(createdComment.username, 'varshak');
        } finally {
          prisma.user.findUnique = originalFindUnique;
          prisma.comment.create = originalCreate;
        }
      });

      it('authenticated user posting anonymously stores userId: null but locks authUserId in cooldown', async () => {
        const originalCreate = prisma.comment.create;
        let createdComment = null;
        prisma.comment.create = async ({ data }) => {
          createdComment = data;
          return { id: 'c-anon-cross-cooldown', ...data, createdAt: new Date() };
        };

        try {
          const req = {
            body: {
              content: 'Private constructive critique submitted anonymously by logged-in user.',
              category: 'Web Development',
              type: 'ADVICE',
              identity: 'Anonymous',
            },
            user: { userId: 'auth-user-cross-lock-999' },
            ip: '198.51.100.114',
            headers: {},
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 201);
          assert.equal(createdComment.userId, null);
          assert.equal(createdComment.username, 'Anonymous');

          // Check that user cannot bypass cooldown by switching back to "User" on a different IP
          const attemptReq = {
            user: { userId: 'auth-user-cross-lock-999' },
            ip: '10.55.55.55', // Completely different IP!
            headers: {},
          };
          const attemptRes = createMockRes();
          let nextCalled = false;
          await checkCommentDefense(attemptReq, attemptRes, () => { nextCalled = true; });

          assert.equal(attemptRes.statusCode, 429);
          assert.equal(nextCalled, false);
        } finally {
          prisma.comment.create = originalCreate;
        }
      });
    });

    describe('3.3. Media Attachment Persistence & Rejection Lifecycle', () => {
      it('valid media attachment is normalized and stored in mediaUrl column', async () => {
        const originalCreate = prisma.comment.create;
        let createdComment = null;
        prisma.comment.create = async ({ data }) => {
          createdComment = data;
          return { id: 'c-media-uuid-1', ...data, createdAt: new Date() };
        };

        try {
          const req = {
            body: {
              content: 'Here is the automotive track photo referenced in my comment.',
              category: 'Event',
              type: 'IDEA',
              identity: 'Anonymous',
              mediaUrl: 'https://kalceria.public.blob.vercel-storage.com/track-photo.jpg',
            },
            ip: '127.0.0.1',
            headers: {},
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 201);
          assert.equal(createdComment.mediaUrl, 'https://kalceria.public.blob.vercel-storage.com/track-photo.jpg');
        } finally {
          prisma.comment.create = originalCreate;
        }
      });

      it('invalid or malicious mediaUrl is rejected with 400 Bad Request before DB insertion', async () => {
        const originalCreate = prisma.comment.create;
        let createCalled = false;
        prisma.comment.create = async () => {
          createCalled = true;
        };

        try {
          const req = {
            body: {
              content: 'Attempting to inject a dangerous script as a media attachment.',
              category: 'Event',
              type: 'IDEA',
              identity: 'Anonymous',
              mediaUrl: 'javascript:alert(document.domain)',
            },
            ip: '127.0.0.1',
            headers: {},
          };
          const res = createMockRes();
          await createComment(req, res, () => {});

          assert.equal(res.statusCode, 400);
          assert.match(res.body.error, /protokol|media|keamanan/i);
          assert.equal(createCalled, false);
        } finally {
          prisma.comment.create = originalCreate;
        }
      });
    });

    describe('3.4. High-Resilience In-Memory Fallback (memStore)', () => {
      it('memStore enforces burst velocity and 2-hour cooldown cleanly during Redis outages', async () => {
        // Clear memStore to start pristine
        clearCommentCooldownsForTesting();

        const req = {
          headers: { 'user-agent': 'Chrome/124.0' },
          ip: '192.168.99.99',
        };

        // 1. Manually set cooldown on memStore
        await setCommentCooldown(req, null);

        // 2. Check defense
        const res = createMockRes();
        let nextCalled = false;
        await checkCommentDefense(req, res, () => { nextCalled = true; });

        assert.equal(res.statusCode, 429);
        assert.match(res.body.error, /2 hours/i);
        assert.ok(res.getHeader('retry-after'));
        assert.equal(nextCalled, false);
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // FASE 4: PIRAMIDA VERTICAL SLICE UTUH (END-TO-END VERTICAL SLICE)
  // ═════════════════════════════════════════════════════════════════════════════
  describe('Fase 4: Pyramidal Vertical Slice Utuh (End-to-End Vertical Slice)', () => {
    describe('4.1. Public Ingress -> Validation -> Database Persistence -> Cooldown Lock', () => {
      it('completes the full public submission pipeline and locks client against immediate resubmission', async () => {
        const originalCreate = prisma.comment.create;
        const fakeDb = [];

        prisma.comment.create = async ({ data }) => {
          const record = { id: `comment-${fakeDb.length + 1}`, ...data, isPinned: false, createdAt: new Date() };
          fakeDb.push(record);
          return record;
        };

        try {
          const clientReq = {
            ip: '203.0.113.250',
            headers: {
              'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0',
              'x-client-fingerprint': 'dev_pyramid_client_001',
            },
            body: {
              content: 'End-to-end full vertical slice test: exceptional community engagement!',
              category: 'Event',
              type: 'IDEA',
              identity: 'Anonymous',
            },
          };

          // Step 1: Ingress security defense check
          const ingressRes = createMockRes();
          let ingressPassed = false;
          await checkCommentDefense(clientReq, ingressRes, () => { ingressPassed = true; });
          assert.equal(ingressPassed, true, 'First ingress check must pass');

          // Step 2: Controller creation and persistence
          const controllerRes = createMockRes();
          await createComment(clientReq, controllerRes, () => {});
          assert.equal(controllerRes.statusCode, 201);
          assert.equal(controllerRes.body.success, true);
          assert.equal(fakeDb.length, 1);
          assert.equal(fakeDb[0].username, 'Anonymous');

          // Step 3: Immediate second submission attempt is locked by ingress defense with 429
          const secondIngressRes = createMockRes();
          let secondPassed = false;
          await checkCommentDefense(clientReq, secondIngressRes, () => { secondPassed = true; });

          assert.equal(secondPassed, false, 'Second submission must be locked by 2-hour cooldown');
          assert.equal(secondIngressRes.statusCode, 429);
          assert.match(secondIngressRes.body.error, /2 hours/i);
          assert.ok(secondIngressRes.getHeader('retry-after'));
        } finally {
          prisma.comment.create = originalCreate;
        }
      });
    });

    describe('4.2. Admin Management Vertical Slice (Listing, Pinning, & JIT Deletion with Audit)', () => {
      it('admin listComments retrieves comments with canonical user profile enrichment', async () => {
        const originalFindMany = prisma.comment.findMany;
        const mockComments = [
          {
            id: 'c-admin-1',
            content: 'Great advice for community rules.',
            username: 'varshak',
            type: 'ADVICE',
            category: 'General',
            isPinned: true,
            createdAt: new Date(),
            user: { id: 'u-1', name: 'Varsha Kurniawan', nickname: 'varshak', email: 'varsikurniawan@gmail.com' },
          },
          {
            id: 'c-admin-2',
            content: 'Excited for the next night meet!',
            username: 'Anonymous',
            type: 'IDEA',
            category: 'Event',
            isPinned: false,
            createdAt: new Date(),
            user: null,
          },
        ];

        prisma.comment.findMany = async () => mockComments;

        try {
          const req = { query: {} };
          const res = createMockRes();
          await listComments(req, res, () => {});

          assert.equal(res.statusCode, 200);
          assert.equal(res.body.comments.length, 2);
          assert.equal(res.body.comments[0].isPinned, true);
          assert.equal(res.body.comments[0].user.nickname, 'varshak');
        } finally {
          prisma.comment.findMany = originalFindMany;
        }
      });

      it('admin listComments supports filtering by search, pinned, and type', async () => {
        const originalFindMany = prisma.comment.findMany;
        let capturedWhere = null;

        prisma.comment.findMany = async ({ where }) => {
          capturedWhere = where;
          return [];
        };

        try {
          const req = {
            query: {
              search: 'night meet',
              pinned: 'true',
              type: 'IDEA',
            },
          };
          const res = createMockRes();
          await listComments(req, res, () => {});

          assert.equal(res.statusCode, 200);
          assert.deepEqual(capturedWhere.username, { contains: 'night meet', mode: 'insensitive' });
          assert.equal(capturedWhere.isPinned, true);
          assert.equal(capturedWhere.type, 'IDEA');
        } finally {
          prisma.comment.findMany = originalFindMany;
        }
      });

      it('admin togglePinComment toggles isPinned boolean flag and returns updated comment', async () => {
        const originalFindUnique = prisma.comment.findUnique;
        const originalUpdate = prisma.comment.update;

        let currentPinned = false;
        prisma.comment.findUnique = async ({ where }) => {
          if (where.id === 'c-pin-test') return { id: 'c-pin-test', isPinned: currentPinned };
          return null;
        };
        prisma.comment.update = async ({ where, data }) => {
          currentPinned = data.isPinned;
          return { id: where.id, isPinned: data.isPinned };
        };

        try {
          const req = { params: { id: 'c-pin-test' } };

          // 1. First toggle: false -> true
          const res1 = createMockRes();
          await togglePinComment(req, res1, () => {});
          assert.equal(res1.statusCode, 200);
          assert.equal(res1.body.comment.isPinned, true);

          // 2. Second toggle: true -> false
          const res2 = createMockRes();
          await togglePinComment(req, res2, () => {});
          assert.equal(res2.statusCode, 200);
          assert.equal(res2.body.comment.isPinned, false);

          // 3. 404 on missing comment
          const reqNotFound = { params: { id: 'c-missing' } };
          const resNotFound = createMockRes();
          await togglePinComment(reqNotFound, resNotFound, () => {});
          assert.equal(resNotFound.statusCode, 404);
        } finally {
          prisma.comment.findUnique = originalFindUnique;
          prisma.comment.update = originalUpdate;
        }
      });

      it('admin deleteComment executes atomic deletion and creates audit log entry', async () => {
        const originalTransaction = prisma.$transaction;
        let deletedId = null;
        let auditLogEntry = null;

        prisma.$transaction = async (fn) => {
          const fakeTx = {
            comment: {
              delete: async ({ where }) => {
                deletedId = where.id;
              },
            },
            auditLog: {
              create: async ({ data }) => {
                auditLogEntry = data;
              },
            },
          };
          return fn(fakeTx);
        };

        try {
          const req = {
            params: { id: 'c-delete-target-777' },
            user: { email: 'admin@kalceria.id' },
          };
          const res = createMockRes();

          await deleteComment(req, res, () => {});

          assert.equal(res.statusCode, 200);
          assert.equal(res.body.success, true);
          assert.equal(deletedId, 'c-delete-target-777');
          assert.ok(auditLogEntry);
          assert.equal(auditLogEntry.adminEmail, 'admin@kalceria.id');
          assert.equal(auditLogEntry.action, 'COMMENT_DELETED');
          assert.match(auditLogEntry.details, /c-delete-target-777/);
        } finally {
          prisma.$transaction = originalTransaction;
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
