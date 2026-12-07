import { DEFAULT_SANDBOX_USER } from './mswAuthHandlers.js';

export function createAuthServiceSandbox(sinonLib, initialUser = DEFAULT_SANDBOX_USER) {
  const sandbox = sinonLib.createSandbox();
  let state = { ...initialUser };

  const authService = {
    fetchSandboxSession: sandbox.stub().callsFake(async () => ({
      sandbox: true,
      user: { ...state },
    })),
    fetchMe: sandbox.stub().callsFake(async () => ({ ...state })),
    updateProfile: sandbox.stub().callsFake(async (patch) => {
      state = { ...state, ...patch };
      return { ...state };
    }),
    switchPersona: sandbox.stub().callsFake(async (persona) => {
      state = {
        ...state,
        id: `hipeeps-sandbox-${persona}`,
        username: `${persona}_peeps`,
      };
      return { sandbox: true, personaKey: persona, user: { ...state } };
    }),
    logout: sandbox.stub().resolves({ ok: true, sandbox: true }),
    restore: () => sandbox.restore(),
  };

  return { sandbox, authService };
}
