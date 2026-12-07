import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

import {
  RATE_PER_HOUR,
  THREE_MINUTES_MS,
  timeToMinutes,
  calcHours,
  buildWaUrl,
} from '../controllers/serviceBooking/serviceBookingConstants.js';
import { verifyServiceBookingAuthorization } from '../controllers/serviceBooking/serviceBookingAuth.js';
import * as serviceControllerFacade from '../controllers/serviceController.js';

test('ServiceBookingConstants: pure helpers calculate time and cost deterministically', () => {
  assert.equal(RATE_PER_HOUR, 120000);
  assert.equal(THREE_MINUTES_MS, 180000);

  assert.equal(timeToMinutes('00:00'), 0);
  assert.equal(timeToMinutes('09:00'), 540);
  assert.equal(timeToMinutes('12:30'), 750);
  assert.equal(timeToMinutes('23:59'), 1439);

  assert.equal(calcHours('09:00', '12:00'), 3);
  assert.equal(calcHours('14:00', '18:30'), 4.5);
  assert.equal(calcHours('22:00', '00:00'), 2); // Midnight wraps to 24h

  const mockBooking = {
    bookingDate: '2026-11-20T00:00:00.000Z',
    startTime: '10:00',
    endTime: '12:00',
    totalAmount: 240000,
  };
  const mockUser = {
    name: 'Driver Budi',
    email: 'budi@example.com',
  };
  const waUrl = buildWaUrl(mockBooking, mockUser);
  assert.match(waUrl, /^https:\/\/wa\.me\//);
  assert.match(decodeURIComponent(waUrl), /Driver Budi/);
  assert.match(decodeURIComponent(waUrl), /240\.000/);
});

test('ServiceBookingAuth: verifyServiceBookingAuthorization checks user, token, and recent guest rules', () => {
  const cancelSecret = process.env.JWT_SECRET || 'kalceria-service-cancel-fallback-secret';
  const validToken = jwt.sign(
    { bookingId: 'booking_123' },
    cancelSecret,
    { algorithm: 'HS256', issuer: 'kalceria-api', expiresIn: '3m' }
  );

  const mockBooking = {
    id: 'booking_123',
    requestorId: 'user_456',
    createdAt: new Date(),
    requestor: { email: 'client@kalceria.id' },
  };

  // 1. Authorized by matching user session
  assert.equal(
    verifyServiceBookingAuthorization(mockBooking, {
      user: { userId: 'user_456' },
      get: () => null,
      query: {},
    }),
    true
  );

  // 2. Rejected when user session does not match
  assert.equal(
    verifyServiceBookingAuthorization(mockBooking, {
      user: { userId: 'user_attacker' },
      get: () => null,
      query: {},
    }),
    false
  );

  // 3. Authorized by valid token in header (x-manage-token or x-cancel-token)
  assert.equal(
    verifyServiceBookingAuthorization(mockBooking, {
      user: null,
      get: (header) => (header === 'x-manage-token' ? validToken : null),
      query: {},
    }),
    true
  );

  // 4. Authorized by valid token in query parameter
  assert.equal(
    verifyServiceBookingAuthorization(mockBooking, {
      user: null,
      get: () => null,
      query: { token: validToken },
    }),
    true
  );

  // 5. Authorized as recent guest within 3 minutes
  const recentGuestBooking = {
    id: 'booking_guest_1',
    requestorId: 'guest_user_1',
    createdAt: new Date(),
    requestor: { email: 'guest-svc-123@guest.kalceria.local' },
  };
  assert.equal(
    verifyServiceBookingAuthorization(recentGuestBooking, {
      user: null,
      get: () => null,
      query: {},
    }),
    true
  );

  // 6. Rejected when guest booking is expired (> 3 minutes)
  const expiredGuestBooking = {
    id: 'booking_guest_2',
    requestorId: 'guest_user_2',
    createdAt: new Date(Date.now() - 4 * 60 * 1000),
    requestor: { email: 'guest-svc-456@guest.kalceria.local' },
  };
  assert.equal(
    verifyServiceBookingAuthorization(expiredGuestBooking, {
      user: null,
      get: () => null,
      query: {},
    }),
    false
  );
});

test('ServiceControllerFacade: re-exports all required functions identically (IL-9)', () => {
  assert.equal(typeof serviceControllerFacade.buildServiceRequestWaMessage, 'function');
  assert.equal(typeof serviceControllerFacade.createBooking, 'function');
  assert.equal(typeof serviceControllerFacade.createServiceRequest, 'function');
  assert.equal(typeof serviceControllerFacade.listPublicServiceBookings, 'function');
  assert.equal(typeof serviceControllerFacade.getServiceRequestForEdit, 'function');
  assert.equal(typeof serviceControllerFacade.updateServiceRequest, 'function');
  assert.equal(typeof serviceControllerFacade.deleteOwnServiceRequest, 'function');
  assert.equal(typeof serviceControllerFacade.confirmServiceRequest, 'function');
  assert.equal(typeof serviceControllerFacade.purgeExpiredUnconfirmedServiceBookings, 'function');
});

test.after(() => {
  setTimeout(() => process.exit(0), 50);
});
