import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import sinon from 'sinon';
import { createAuthMiddleware } from '../middleware/auth.js';
import {
  SANDBOX_PERSONAS,
  getPersonaTemplate,
  ensureSandboxUser,
  resetSandboxCache,
} from '../sandbox/authSandbox.js';

describe('HiPeeps Backend Auth Sandbox (Sinon Mockito-style verification)', () => {
  let sandbox;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    resetSandboxCache();
  });

  afterEach(() => {
    sandbox.restore();
    resetSandboxCache();
  });

  it('injects sandbox persona when AUTH_SANDBOX_MODE=true and no JWT cookie exists', async () => {
    const resolveStub = sandbox.stub().resolves({
      userId: 'usr-sandbox-1',
      email: 'sandbox@hipeeps.local',
      role: 'USER',
      sandbox: true,
      personaKey: 'primary',
    });
    const nextSpy = sandbox.spy();
    const { requireAuth } = createAuthMiddleware({
      getToken: () => null,
      verifySession: sandbox.stub(),
      sandboxEnabled: () => true,
      resolveSandbox: resolveStub,
    });

    const req = { cookies: {}, headers: {} };
    const res = { status: sandbox.stub().returnsThis(), json: sandbox.spy() };
    await requireAuth(req, res, nextSpy);

    sinon.assert.calledOnce(resolveStub);
    sinon.assert.calledOnce(nextSpy);
    sinon.assert.notCalled(res.status);
    assert.equal(req.user.email, 'sandbox@hipeeps.local');
    assert.equal(req.user.sandbox, true);
  });

  it('prefers real verified JWT session over sandbox even when sandbox mode is enabled', async () => {
    const verifyStub = sandbox.stub().resolves({
      userId: 'usr-real-99',
      email: 'real@hipeeps.local',
      role: 'USER',
    });
    const resolveStub = sandbox.stub();
    const nextSpy = sandbox.spy();
    const { requireAuth } = createAuthMiddleware({
      getToken: () => 'real.jwt.token',
      verifySession: verifyStub,
      sandboxEnabled: () => true,
      resolveSandbox: resolveStub,
    });

    const req = { cookies: { token: 'real.jwt.token' }, headers: {} };
    const res = { status: sandbox.stub().returnsThis(), json: sandbox.spy() };
    await requireAuth(req, res, nextSpy);

    sinon.assert.calledOnceWithExactly(verifyStub, 'real.jwt.token');
    sinon.assert.notCalled(resolveStub);
    sinon.assert.calledOnce(nextSpy);
    assert.equal(req.user.userId, 'usr-real-99');
  });

  it('returns canonical 401 when AUTH_SANDBOX_MODE=false and unauthenticated', async () => {
    const nextSpy = sandbox.spy();
    const { requireAuth } = createAuthMiddleware({
      getToken: () => null,
      verifySession: sandbox.stub(),
      sandboxEnabled: () => false,
      resolveSandbox: sandbox.stub(),
    });

    const req = { cookies: {}, headers: {} };
    const res = { status: sandbox.stub().returnsThis(), json: sandbox.spy() };
    await requireAuth(req, res, nextSpy);

    sinon.assert.calledOnceWithExactly(res.status, 401);
    sinon.assert.notCalled(nextSpy);
  });

  it('upserts deterministic persona into Prisma DB stub via ensureSandboxUser', async () => {
    const tpl = getPersonaTemplate('nadia');
    const upsertStub = sandbox.stub().resolves({
      id: 'usr-nadia',
      email: tpl.email,
      username: tpl.username,
      role: 'USER',
    });
    const mockDb = { user: { upsert: upsertStub } };

    const user = await ensureSandboxUser('nadia', mockDb);
    sinon.assert.calledOnce(upsertStub);
    assert.equal(user.email, 'nadia@hipeeps.local');
    assert.ok(SANDBOX_PERSONAS.length >= 3);
  });
});
