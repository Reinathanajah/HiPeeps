"use client";

/**
 * [TEMPORARY FEATURE FLAG] Direct `/map` Route Whitelist Access Gate
 *
 * Mounted in `frontend/app/map/page.jsx` AROUND `<MapPageClient />` so Tier A
 * `MapPageClient.jsx` remains 100% untouched (0 Hook Delta) and zero Leaflet /
 * GPS / WebRTC / Map polling logic ever executes for non-whitelisted or logged-out visitors.
 *
 * When a visitor is not logged in (e.g. after hard refresh / hard deploy / expired session)
 * or uses a non-whitelisted account, they are redirected straight back to the Landing Page
 * (`/?skip_intro=true`) where they must sign in with a whitelisted account.
 */

import { useEffect, useState } from "react";
import { fetchMe } from "@/lib/api";
import { clearSession, establishSession, hasUserSession } from "@/lib/session";
import {
  TEMP_MAP_WHITELIST_ENABLED,
  extractUserEmail,
  isEmailWhitelistedForMap,
} from "./mapWhitelistConfig";

function redirectToLandingPage() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem("introPlayed", "true");
    sessionStorage.setItem("landingSeen", "true");
    sessionStorage.removeItem("playMapIntro");
    sessionStorage.removeItem("landingScrollTarget");
  } catch {}
  window.location.replace("/?skip_intro=true");
}

export function TempMapAccessGate({ children }) {
  const [allowed, setAllowed] = useState(() => !TEMP_MAP_WHITELIST_ENABLED);

  useEffect(() => {
    if (!TEMP_MAP_WHITELIST_ENABLED) return undefined;

    let cancelled = false;
    const localSession = hasUserSession();

    // Always verify live session identity against `/api/users/me` so neither
    // stale localStorage nor client tampering can bypass the temporary flag.
    fetchMe()
      .then((user) => {
        if (cancelled) return;
        const email = extractUserEmail(user);
        if (user) {
          establishSession(user);
        }
        if (isEmailWhitelistedForMap(email)) {
          setAllowed(true);
        } else {
          redirectToLandingPage();
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const status = err?.response?.status;
        if (status === 401 || status === 403 || !localSession) {
          clearSession();
        }
        redirectToLandingPage();
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (allowed) {
    return children;
  }

  return (
    <main
      aria-busy="true"
      className="min-h-screen w-full bg-[#050a14]"
    />
  );
}
