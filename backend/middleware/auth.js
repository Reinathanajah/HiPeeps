import { getRequestToken, verifyAuthSession } from '../utils/authSession.js';
import { isAuthSandboxEnabled, resolveSandboxIdentity } from '../sandbox/authSandbox.js';

export function createAuthMiddleware({
  getToken = getRequestToken,
  verifySession = verifyAuthSession,
  sandboxEnabled = isAuthSandboxEnabled,
  resolveSandbox = resolveSandboxIdentity,
} = {}) {
  async function requireAuth(req, res, next) {
    const token = getToken(req);
    if (token) {
      const payload = await verifySession(token);
      if (payload) {
        req.user = payload;
        return next();
      }
      if (!sandboxEnabled()) {
        return res.status(401).json({ error: 'Session invalid or expired.' });
      }
    }

    if (sandboxEnabled()) {
      try {
        req.user = await resolveSandbox(req);
        return next();
      } catch (err) {
        return next(err);
      }
    }

    return res.status(401).json({ error: 'Authentication required.' });
  }

  async function optionalAuth(req, res, next) {
    const token = getToken(req);
    if (token) {
      const payload = await verifySession(token);
      if (payload) {
        req.user = payload;
        return next();
      }
    }

    if (sandboxEnabled()) {
      try {
        req.user = await resolveSandbox(req);
      } catch {
        req.user = undefined;
      }
    }
    return next();
  }

  return { requireAuth, optionalAuth };
}

const defaultMiddleware = createAuthMiddleware();
export const requireAuth = defaultMiddleware.requireAuth;
export const optionalAuth = defaultMiddleware.optionalAuth;
