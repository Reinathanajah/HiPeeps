/**
 * Pure Unified Two-Tone Accent Surface Registry for Kalceria Map UI.
 * Zero React/DOM/@/ dependencies so it executes natively in both Next.js and `node --test`.
 *
 * Signature Theme Pairing (uniform across all 14 Map UI surfaces):
 * - Dark Mode  : Blue + Gold
 * - Light Mode : Magenta + Gold
 */

const DARK_BLUE = "rgba(56, 189, 248, 0.20)";
const DARK_BLUE_SOFT = "rgba(59, 130, 246, 0.17)";
const DARK_GOLD = "rgba(255, 214, 10, 0.165)";

const LIGHT_MAGENTA = "rgba(236, 72, 153, 0.145)";
const LIGHT_MAGENTA_SOFT = "rgba(217, 70, 239, 0.125)";
const LIGHT_GOLD = "rgba(245, 158, 11, 0.145)";

function makeSurface({
  darkBase = "#0b0e15",
  lightBase = "#fcfcfd",
  primaryPos = "10% 18%",
  secondaryPos = "94% 94%",
  darkPrimary = DARK_BLUE,
  darkSecondary = DARK_GOLD,
  lightPrimary = LIGHT_MAGENTA,
  lightSecondary = LIGHT_GOLD,
  topSheenDark = "linear-gradient(165deg, rgba(255, 255, 255, 0.028) 0%, rgba(255, 255, 255, 0) 45%)",
  topSheenLight = "linear-gradient(165deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0) 52%)",
} = {}) {
  return Object.freeze({
    dark: Object.freeze({
      backgroundColor: darkBase,
      backgroundImage:
        `radial-gradient(ellipse 90% 58% at ${primaryPos}, ${darkPrimary} 0%, transparent 66%), ` +
        `radial-gradient(ellipse 88% 58% at ${secondaryPos}, ${darkSecondary} 0%, transparent 65%), ` +
        topSheenDark,
    }),
    light: Object.freeze({
      backgroundColor: lightBase,
      backgroundImage:
        `radial-gradient(ellipse 90% 58% at ${primaryPos}, ${lightPrimary} 0%, transparent 66%), ` +
        `radial-gradient(ellipse 88% 58% at ${secondaryPos}, ${lightSecondary} 0%, transparent 65%), ` +
        topSheenLight,
    }),
  });
}

export const MAP_SURFACE_ACCENTS = Object.freeze({
  eventForm: makeSurface({
    darkBase: "#090b10",
    lightBase: "#ffffff",
    primaryPos: "8% 18%",
    secondaryPos: "96% 96%",
  }),

  broadcastForm: makeSurface({
    darkBase: "#090b10",
    lightBase: "#ffffff",
    primaryPos: "94% 18%",
    secondaryPos: "6% 96%",
  }),

  quickActions: makeSurface({
    darkBase: "#0d0f15",
    lightBase: "#ffffff",
    primaryPos: "6% 94%",
    secondaryPos: "96% 6%",
  }),

  postForm: makeSurface({
    darkBase: "#0b0e16",
    lightBase: "#ffffff",
    primaryPos: "94% 16%",
    secondaryPos: "6% 96%",
  }),

  eventPopup: makeSurface({
    darkBase: "#090b12",
    lightBase: "#fcfcfd",
    primaryPos: "4% 56%",
    secondaryPos: "96% 10%",
  }),

  profileCard: makeSurface({
    darkBase: "#0b0e15",
    lightBase: "#fcfcfd",
    primaryPos: "12% 10%",
    secondaryPos: "94% 94%",
  }),

  editProfile: makeSurface({
    darkBase: "#0c1017",
    lightBase: "#ffffff",
    primaryPos: "94% 18%",
    secondaryPos: "6% 94%",
  }),

  groupSettings: makeSurface({
    darkBase: "#0c0f16",
    lightBase: "#fcfcfd",
    primaryPos: "94% 18%",
    secondaryPos: "6% 96%",
  }),

  kalceriansPanel: makeSurface({
    darkBase: "#0d0f15",
    lightBase: "#fcfcfd",
    primaryPos: "94% 20%",
    secondaryPos: "6% 96%",
  }),

  chatPanel: makeSurface({
    darkBase: "#0d0f15",
    lightBase: "#fcfcfd",
    primaryPos: "8% 22%",
    secondaryPos: "94% 95%",
  }),

  meetingPanel: makeSurface({
    darkBase: "#0d0f15",
    lightBase: "#fcfcfd",
    primaryPos: "94% 20%",
    secondaryPos: "6% 95%",
  }),

  reelsPanel: makeSurface({
    darkBase: "#0d0f15",
    lightBase: "#fcfcfd",
    primaryPos: "94% 20%",
    secondaryPos: "6% 95%",
  }),

  voiceCall: Object.freeze({
    dark: Object.freeze({
      backgroundColor: "#080b12",
      backgroundImage:
        `radial-gradient(circle 250px at 50% 38%, rgba(56, 189, 248, 0.24) 0%, ${DARK_BLUE_SOFT} 46%, transparent 78%), ` +
        `radial-gradient(ellipse 90% 60% at 50% 100%, rgba(255, 214, 10, 0.19) 0%, transparent 68%), ` +
        "linear-gradient(180deg, rgba(255, 255, 255, 0.03) 0%, transparent 35%)",
    }),
    light: Object.freeze({
      backgroundColor: "#fafbfc",
      backgroundImage:
        `radial-gradient(circle 250px at 50% 38%, rgba(236, 72, 153, 0.18) 0%, ${LIGHT_MAGENTA_SOFT} 46%, transparent 78%), ` +
        `radial-gradient(ellipse 90% 60% at 50% 100%, rgba(245, 158, 11, 0.16) 0%, transparent 68%), ` +
        "linear-gradient(180deg, rgba(255, 255, 255, 0.9) 0%, transparent 40%)",
    }),
  }),

  chatbox: makeSurface({
    darkBase: "#0a0d14",
    lightBase: "#f9fafb",
    primaryPos: "94% 12%",
    secondaryPos: "6% 92%",
    topSheenDark:
      "linear-gradient(180deg, rgba(255, 255, 255, 0.025) 0%, rgba(10, 13, 20, 0) 35%, rgba(0, 0, 0, 0.16) 100%)",
    topSheenLight:
      "linear-gradient(180deg, rgba(255, 255, 255, 0.85) 0%, rgba(249, 250, 251, 0) 40%, rgba(241, 245, 249, 0.45) 100%)",
  }),
});

export function getMapSurfaceAccent(surfaceKey, isDark = false) {
  const entry = MAP_SURFACE_ACCENTS[surfaceKey] || MAP_SURFACE_ACCENTS.chatbox;
  return isDark ? entry.dark : entry.light;
}

export function getMapSurfaceAccentStyle(surfaceKey, isDark = false) {
  const { backgroundColor, backgroundImage } = getMapSurfaceAccent(surfaceKey, isDark);
  return { backgroundColor, backgroundImage };
}

export function getMapSurfaceAccentCss(surfaceKey, isDark = false) {
  const { backgroundColor, backgroundImage } = getMapSurfaceAccent(surfaceKey, isDark);
  return `background-color: ${backgroundColor}; background-image: ${backgroundImage};`;
}
