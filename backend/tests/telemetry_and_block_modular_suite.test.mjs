import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISTRICT_OFFSET,
  parseCoordinate,
  approximateCoordinate,
  resolveDeterministicUserCoords,
  isValidTargetId,
} from '../controllers/telemetry/telemetryUtils.js';

import * as telemetryFacade from '../controllers/telemetryController.js';
import * as telemetryIndex from '../controllers/telemetry/index.js';
import { cleanIpString, resolveClientIp, resolveClientFingerprint } from '../middleware/commentDefense.js';

test('Wave 4 Modular Suite: Telemetry Utils', async (t) => {
  await t.test('DISTRICT_OFFSET is 0.012', () => {
    assert.equal(DISTRICT_OFFSET, 0.012);
  });

  await t.test('parseCoordinate handles valid, invalid, and boundary numbers', () => {
    assert.equal(parseCoordinate(-6.2088), -6.2088);
    assert.equal(parseCoordinate('106.8456'), 106.8456);
    assert.equal(parseCoordinate(0), 0);
    assert.equal(parseCoordinate('invalid'), null);
    assert.equal(parseCoordinate(null), null);
    assert.equal(parseCoordinate(undefined), null);
    assert.equal(parseCoordinate(NaN), null);
    assert.equal(parseCoordinate(Infinity), null);
  });

  await t.test('approximateCoordinate rounds to DISTRICT_OFFSET grid', () => {
    const approx = approximateCoordinate(-6.2088, 106.8456);
    assert.ok(typeof approx.lat === 'number');
    assert.ok(typeof approx.lng === 'number');
    assert.equal(approx.lat % DISTRICT_OFFSET < 1e-6 || Math.abs(approx.lat % DISTRICT_OFFSET - DISTRICT_OFFSET) < 1e-6, true);
  });

  await t.test('resolveDeterministicUserCoords generates reproducible coordinates', () => {
    const user = { id: 'user_123', name: 'Kalcerian One', domicileLat: -6.2, domicileLng: 106.8 };
    const coords1 = resolveDeterministicUserCoords(user, -6.2, 106.8, 0);
    const coords2 = resolveDeterministicUserCoords(user, -6.2, 106.8, 0);
    assert.deepEqual(coords1, coords2);
    assert.ok(Number.isFinite(coords1.lat));
    assert.ok(Number.isFinite(coords1.lng));
  });

  await t.test('isValidTargetId validates user IDs and rejects current user or invalid strings', () => {
    assert.equal(isValidTargetId('user_abc123', 'user_different'), true);
    assert.equal(isValidTargetId('admin@example.com', 'user_different'), true);
    assert.equal(isValidTargetId('user_same', 'user_same'), false); // Cannot target self
    assert.equal(isValidTargetId('', 'user_different'), false);
    assert.equal(isValidTargetId(null, 'user_different'), false);
    assert.equal(isValidTargetId(12345, 'user_different'), false);
    assert.equal(isValidTargetId('user<script>', 'user_different'), false);
  });
});

test('Wave 4 Modular Suite: Telemetry Controller Barrel Facade Preserves 100% Contract (IL-9)', async (t) => {
  const expectedExports = [
    'saveTelemetry',
    'getMapUsers',
    'getAllKalcerians',
    'getBlockedUsers',
    'blockUser',
    'unblockUser',
    'getFavouriteUsers',
    'favouriteUser',
    'unfavouriteUser',
    'getMutedUsers',
    'muteUser',
    'unmuteUser',
    'parseCoordinate',
    'approximateCoordinate',
    'resolveDeterministicUserCoords',
    'isValidTargetId',
  ];

  for (const exp of expectedExports) {
    await t.test(`Facade exports function "${exp}"`, () => {
      assert.ok(typeof telemetryFacade[exp] === 'function', `telemetryFacade.${exp} should be a function`);
      assert.ok(typeof telemetryIndex[exp] === 'function', `telemetryIndex.${exp} should be a function`);
      assert.equal(telemetryFacade[exp], telemetryIndex[exp], `telemetryFacade.${exp} must match telemetryIndex.${exp}`);
    });
  }
});

test('Wave 4 Modular Suite: Comment Defense Client Ingress Resolution & Fingerprint', async (t) => {
  await t.test('cleanIpString strips IPv6 prefix, brackets, and IPv4 ports', () => {
    assert.equal(cleanIpString('::ffff:192.168.1.1'), '192.168.1.1');
    assert.equal(cleanIpString('[2001:db8::1]:8080'), '2001:db8::1');
    assert.equal(cleanIpString('127.0.0.1:3000'), '127.0.0.1');
    assert.equal(cleanIpString('103.21.244.2'), '103.21.244.2');
  });

  await t.test('resolveClientIp handles Cloudflare, X-Forwarded-For, and direct IP', () => {
    const mockReqCf = { headers: { 'cf-connecting-ip': '203.0.113.195' } };
    assert.equal(resolveClientIp(mockReqCf), '203.0.113.195');

    const mockReqXff = { headers: { 'x-forwarded-for': '198.51.100.22, 10.0.0.1' } };
    assert.equal(resolveClientIp(mockReqXff), '198.51.100.22');

    const mockReqDirect = { ip: '172.16.0.5' };
    assert.equal(resolveClientIp(mockReqDirect), '172.16.0.5');

    assert.equal(resolveClientIp(null), '127.0.0.1');
  });

  await t.test('resolveClientFingerprint generates sha256 fingerprint hash', () => {
    const mockReq = {
      headers: {
        'cf-connecting-ip': '203.0.113.1',
        'user-agent': 'Mozilla/5.0 Test Browser',
        'accept-language': 'en-US,en;q=0.9',
        'x-client-fingerprint': 'fp-machine-token-abc',
      },
    };
    const res = resolveClientFingerprint(mockReq);
    assert.equal(res.ip, '203.0.113.1');
    assert.ok(typeof res.fingerprint === 'string');
    assert.equal(res.fingerprint.length, 64); // sha256 hex length
    assert.ok(typeof res.machineTagHash === 'string');
    assert.equal(res.machineTagHash.length, 64);
  });
});

