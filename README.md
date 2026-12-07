<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/hipeeps_stack_banner_dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="assets/hipeeps_stack_banner_light.png" />
    <img src="assets/hipeeps_stack_banner_light.png" width="860" alt="HiPeeps and Technology Stack" />
  </picture>

  # HiPeeps

  Real-Time Spatial Social Radar, Live Map, Messaging, Reels, Convoy Blends, and Voice Navigation
</div>

HiPeeps is a standalone real-time spatial social platform extracted from the IntroMap through MapPage pipeline. It runs directly from the animated HiPeeps startup sequence into the live interactive map, supporting community broadcasts, ephemeral mini-events with collaborator workflows, friends and peer radar, E2EE personal chat, event group chats, LiveKit audio/video calls, media reels, profile archives, convoy location blends, and voice navigation.

> HiPeeps is actively under development. Because the standalone AuthPage is still planned, account actions run through a standardized **Sinon.JS + MSW Auth Sandbox** backed by dedicated sandbox personas in the new Neon PostgreSQL database while keeping every account, profile, and session feature intact.

## Technical Stack

### Frontend Layer

- Framework: Next.js 16, React 19, Tailwind CSS 4, Framer Motion
- Mapping and Spatial Engine: Leaflet, Leaflet MarkerCluster, OpenStreetMap tiles with eager tile prewarming, and OSRM convoy routing
- Client State and Media: Zustand (`frontend/stores/useAuthStore.js`), E2EE chat crypto, IndexedDB media store, and Cloudflare R2 / Blob upload routes
- Auth Sandbox and Mocking: Mock Service Worker (`msw`) and Sinon.JS (`sinon`) in `frontend/sandbox/`

### Backend and Persistence Layer

- API Server: Node.js 24, Express, CSRF protection, rate limiting, and ingress payload defense
- Database: Dedicated Neon PostgreSQL 17 (`hipeeps`) via Prisma ORM (`backend/prisma/schema.prisma`)
- Cache and Real-Time State: Redis (`ioredis`) for live location presence, chat buffers, and session micro-caching
- Geocoding, Realtime, and Delivery: Worldwide and Indonesian city geocoder (`backend/utils/cityResolver/`), OSRM/TomTom routing, LiveKit WebRTC tokens, Cloudflare R2 media gateway, and Resend email adapters

## Local Development Setup

```bash
npm install
npx prisma db push --schema backend/prisma/schema.prisma
npm run seed:sandbox
```

To provision a dedicated cloud Upstash Redis instance using your `REDIS_API_KEY` from `.env`:

```bash
UPSTASH_EMAIL=you@example.com npm run provision:upstash
```

### Running Services and Verification

```bash
# Start backend (:4000) and frontend (:3000)
npm run dev

# Verify live Neon DB + Redis pipeline
node scripts/verify-hipeeps-pipeline.mjs

# Run Sinon + MSW Auth Sandbox tests
npm run test:sandbox

# Run backend syntax check and frontend production build
npm run build:backend
npm run build:frontend
```
