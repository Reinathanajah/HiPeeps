"use client";

import { getMapSurfaceAccentStyle } from "@/lib/mapSurfaceAccents";

export function EditProfileCokiBackground({ isModalDark }) {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden transition-colors duration-300"
      style={getMapSurfaceAccentStyle("editProfile", isModalDark)}
    />
  );
}
