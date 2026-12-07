import { http, HttpResponse } from 'msw';

export const DEFAULT_SANDBOX_USER = Object.freeze({
  id: 'hipeeps-sandbox-primary',
  email: 'sandbox@hipeeps.local',
  username: 'hipeeps_dev',
  name: 'HiPeeps Sandbox User',
  role: 'USER',
  domicile: 'Jakarta Selatan',
  domicileLat: -6.2615,
  domicileLng: 106.8106,
  allowLiveLocation: true,
  emailVerified: true,
  bio: 'Sandbox account active while HiPeeps AuthPage is under construction.',
  profilePicture: '/logo-avatar.png',
});

export function createMswAuthHandlers(initialUser = DEFAULT_SANDBOX_USER) {
  let activeUser = { ...initialUser };

  return [
    http.get('*/api/sandbox/auth/session', () => {
      return HttpResponse.json({
        sandbox: true,
        personaKey: 'primary',
        user: activeUser,
      });
    }),

    http.post('*/api/sandbox/auth/switch', async ({ request }) => {
      const body = await request.json().catch(() => ({}));
      const persona = String(body?.persona || 'primary');
      activeUser = {
        ...activeUser,
        id: `hipeeps-sandbox-${persona}`,
        username: `${persona}_peeps`,
        name: `HiPeeps ${persona}`,
      };
      return HttpResponse.json({
        sandbox: true,
        personaKey: persona,
        user: activeUser,
      });
    }),

    http.get('*/api/users/me', () => {
      return HttpResponse.json(activeUser);
    }),

    http.put('*/api/users/me', async ({ request }) => {
      const patch = await request.json().catch(() => ({}));
      activeUser = { ...activeUser, ...patch };
      return HttpResponse.json(activeUser);
    }),

    http.post('*/api/auth/logout', () => {
      return HttpResponse.json({ ok: true, sandbox: true });
    }),
  ];
}
