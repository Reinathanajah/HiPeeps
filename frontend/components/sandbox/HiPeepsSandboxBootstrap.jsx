"use client";

import { useEffect, useState } from "react";
import { establishSession, hasUserSession } from "@/lib/session";
import { DEFAULT_SANDBOX_USER } from "@/sandbox/mswAuthHandlers";

const SANDBOX_ENABLED =
  String(process.env.NEXT_PUBLIC_AUTH_SANDBOX ?? "true")
    .trim()
    .toLowerCase() !== "false";

export function HiPeepsSandboxBootstrap({ children }) {
  const [ready, setReady] = useState(() => !SANDBOX_ENABLED || hasUserSession());

  useEffect(() => {
    if (!SANDBOX_ENABLED) return undefined;

    let cancelled = false;
    const apiBase = (
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api"
    ).replace(/\/+$/, "");

    fetch(`${apiBase}/sandbox/auth/session`, {
      method: "GET",
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const user = data?.user || DEFAULT_SANDBOX_USER;
        establishSession(user);
        setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        establishSession(DEFAULT_SANDBOX_USER);
        setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <main
        aria-busy="true"
        className="min-h-screen w-full bg-[#050a14]"
      />
    );
  }

  return children;
}
