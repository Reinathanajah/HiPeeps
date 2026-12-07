import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import sinon from 'sinon';
import { setupServer } from 'msw/node';
import { createMswAuthHandlers, DEFAULT_SANDBOX_USER } from '../sandbox/mswAuthHandlers.js';
import { createAuthServiceSandbox } from '../sandbox/authSandboxStub.js';

const server = setupServer(...createMswAuthHandlers(DEFAULT_SANDBOX_USER));

describe('HiPeeps Frontend Auth Sandbox (MSW + Sinon)', () => {
  before(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  after(() => server.close());

  it('intercepts /api/sandbox/auth/session and /api/users/me cleanly via MSW', async () => {
    const sessRes = await fetch('http://localhost:4000/api/sandbox/auth/session');
    assert.equal(sessRes.status, 200);
    const sessJson = await sessRes.json();
    assert.equal(sessJson.sandbox, true);
    assert.equal(sessJson.user.email, DEFAULT_SANDBOX_USER.email);

    const meRes = await fetch('http://localhost:4000/api/users/me');
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.username, 'hipeeps_dev');
  });

  it('persists profile edits and persona switches inside the MSW auth sandbox', async () => {
    const putRes = await fetch('http://localhost:4000/api/users/me', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bio: 'Updated from HiPeeps MapPage drawer' }),
    });
    const updated = await putRes.json();
    assert.equal(updated.bio, 'Updated from HiPeeps MapPage drawer');

    const switchRes = await fetch('http://localhost:4000/api/sandbox/auth/switch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ persona: 'bima' }),
    });
    const switched = await switchRes.json();
    assert.equal(switched.personaKey, 'bima');
    assert.equal(switched.user.username, 'bima_peeps');
  });

  it('supports Mockito-style Sinon stubbing and call verification via createAuthServiceSandbox', async () => {
    const { authService } = createAuthServiceSandbox(sinon);
    try {
      const s = await authService.fetchSandboxSession();
      assert.equal(s.sandbox, true);
      const u = await authService.updateProfile({ domicile: 'Surabaya' });
      assert.equal(u.domicile, 'Surabaya');

      sinon.assert.calledOnce(authService.fetchSandboxSession);
      sinon.assert.calledOnceWithExactly(authService.updateProfile, { domicile: 'Surabaya' });
    } finally {
      authService.restore();
    }
  });
});
