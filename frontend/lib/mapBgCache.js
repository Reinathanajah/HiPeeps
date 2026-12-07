// Persistent in-memory Blob URL + pre-decoded bitmap cache for Map UI assets.
// Decorative background artwork for map modals, popups, panels, voice calls, and chatboxes
// has been replaced by zero-image CSS accent surfaces (`frontend/lib/mapSurfaceAccents.js`).
// Only active non-background UI icons (DefaultGroupAvatar) remain cached here.

export const MAP_BG_CDN_BASE = "https://cdn.kalceria.id/media/ui-bg/v62";
export const REELS_BG_CDN_BASE = "https://cdn.kalceria.id/media/ui-bg/v63";

export const DEFAULT_GROUP_AVATAR = `${MAP_BG_CDN_BASE}/DefaultGroupAvatar.webp`;

export const MAP_BG_WEBP_ASSETS = [
  DEFAULT_GROUP_AVATAR,
];

export function resolveLocalMapBgFallback(assetPath) {
  if (!assetPath || typeof assetPath !== "string") return "";
  for (const base of [MAP_BG_CDN_BASE, REELS_BG_CDN_BASE]) {
    if (assetPath.startsWith(`${base}/`)) {
      const filename = assetPath.slice(base.length + 1).split("?")[0];
      if (filename && !filename.includes("/")) {
        return `/BG_IMPROVE_FOR_MAP/${filename}`;
      }
    }
  }
  return assetPath;
}

const BLOB_URL_MAP = new Map();
const IN_FLIGHT_MAP = new Map();
const DECODED_IMAGE_REFS = [];
let hasScheduledStaggeredWarm = false;

function decodeIntoMemory(url, isHighPriority = false) {
  if (typeof window === "undefined") return Promise.resolve();
  const img = new window.Image();
  img.decoding = "async";
  if ("fetchPriority" in img) {
    img.fetchPriority = isHighPriority ? "high" : "low";
  }
  img.src = url;
  DECODED_IMAGE_REFS.push(img);
  if (typeof img.decode === "function") {
    return img.decode().then(() => img).catch(() => img);
  }
  return Promise.resolve(img);
}

function warmSingleMapBg(assetPath, isHighPriority = false) {
  if (typeof window === "undefined") return Promise.resolve(assetPath);
  if (BLOB_URL_MAP.has(assetPath)) {
    return Promise.resolve(BLOB_URL_MAP.get(assetPath));
  }
  if (IN_FLIGHT_MAP.has(assetPath)) {
    return IN_FLIGHT_MAP.get(assetPath);
  }

  const fetchAsBlob = (url) =>
    fetch(url, {
      mode: "cors",
      cache: "force-cache",
      priority: isHighPriority ? "high" : "low",
    }).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.blob();
    });

  const localFallback = resolveLocalMapBgFallback(assetPath);

  const task = fetchAsBlob(assetPath)
    .catch(() =>
      localFallback && localFallback !== assetPath
        ? fetchAsBlob(localFallback)
        : Promise.reject(new Error("CDN fetch failed"))
    )
    .then(async (blob) => {
      if (!blob || blob.size === 0) throw new Error("Empty blob");
      const blobUrl = URL.createObjectURL(blob);
      await decodeIntoMemory(blobUrl, isHighPriority);
      BLOB_URL_MAP.set(assetPath, blobUrl);
      return blobUrl;
    })
    .catch(async () => {
      const safeFallbackUrl = localFallback || assetPath;
      await decodeIntoMemory(safeFallbackUrl, isHighPriority);
      return safeFallbackUrl;
    })
    .finally(() => {
      IN_FLIGHT_MAP.delete(assetPath);
    });

  IN_FLIGHT_MAP.set(assetPath, task);
  return task;
}

export function preloadAllMapBackgrounds() {
  if (typeof window === "undefined") return;
  if (hasScheduledStaggeredWarm) return;
  hasScheduledStaggeredWarm = true;

  const scheduleIdle =
    typeof window.requestIdleCallback === "function"
      ? (cb) => window.requestIdleCallback(cb, { timeout: 600 })
      : (cb) => setTimeout(cb, 250);

  MAP_BG_WEBP_ASSETS.forEach((assetPath, idx) => {
    setTimeout(() => {
      scheduleIdle(() => {
        warmSingleMapBg(assetPath, false);
      });
    }, 800 + idx * 200);
  });
}

export function getInstantMapBgUrl(assetPath) {
  if (!assetPath) return "";
  return BLOB_URL_MAP.get(assetPath) || assetPath;
}
