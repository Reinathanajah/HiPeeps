import { createPageMetadata } from "@/lib/seo";
import MapPageClient from "@/components/map/MapPageClient";
import { HiPeepsSandboxBootstrap } from "@/components/sandbox/HiPeepsSandboxBootstrap";

export const metadata = createPageMetadata({
  title: "HiPeeps Live Map",
  description:
    "HiPeeps real-time spatial social map, live radar, mini-events, messaging, reels, convoy blends, and voice navigation.",
  path: "/map",
  ogImage: "/JudulMap_black.png",
});

export default function MapPage() {
  return (
    <HiPeepsSandboxBootstrap>
      <MapPageClient />
    </HiPeepsSandboxBootstrap>
  );
}
