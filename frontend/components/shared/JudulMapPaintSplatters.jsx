"use client";

const SPLATTER_PALETTES = {
  light: {
    // Magenta-Gold palette for Light background + Black HI PEEPS
    primaryA: "#ec4899",
    primaryADeep: "#db2777",
    primaryASoft: "#d946ef",
    primaryB: "#f59e0b",
    primaryBDeep: "#eab308",
    primaryBSoft: "#fbbf24",
  },
  dark: {
    // Gold-Blue palette for Dark background + White HI PEEPS
    primaryA: "#ffd60a",
    primaryADeep: "#f59e0b",
    primaryASoft: "#fbbf24",
    primaryB: "#38bdf8",
    primaryBDeep: "#2563eb",
    primaryBSoft: "#3b82f6",
  },
};

/**
 * Creative, static organic vector paint splatters ("spot bercak") positioned
 * around the HI PEEPS title. Zero animation, zero glow, pure crisp SVG.
 */
export function JudulMapPaintSplatters({
  variant = "dark",
  className = "",
  style,
}) {
  const palette = SPLATTER_PALETTES[variant] || SPLATTER_PALETTES.dark;

  return (
    <svg
      viewBox="0 0 1200 720"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-visible ${className}`}
      style={style}
    >
      {/* CLUSTER A — Upper-Left Organic Paint Splash (left of HI, above PE) */}
      <g>
        <path
          d="M362 178 C374 146 392 128 398 154 C403 173 416 172 434 156 C449 143 458 156 443 176 C428 196 436 208 462 204 C480 201 482 218 456 226 C432 233 426 245 446 262 C462 276 446 292 426 278 C408 265 398 271 398 296 C398 318 378 320 374 294 C370 268 356 266 336 286 C318 304 301 290 317 268 C331 249 322 238 294 244 C268 249 262 230 288 220 C313 211 314 198 286 184 C264 173 274 156 300 170 C324 183 335 174 328 144 C322 119 344 114 352 146 C356 164 358 176 362 178 Z"
          fill={palette.primaryA}
          fillOpacity="0.92"
        />
        {/* Secondary overlapping lobe for organic ink depth */}
        <path
          d="M322 202 C338 188 362 192 368 212 C374 231 356 254 334 252 C311 250 305 217 322 202 Z"
          fill={palette.primaryADeep}
          fillOpacity="0.45"
        />
        {/* Radiating paint streaks & teardrops spraying up-left */}
        <path
          d="M272 158 C254 140 242 128 248 122 C255 116 268 131 280 148 C286 157 278 164 272 158 Z"
          fill={palette.primaryA}
          fillOpacity="0.9"
        />
        <path
          d="M312 124 C306 102 302 88 310 86 C318 84 322 100 323 118 C324 126 314 130 312 124 Z"
          fill={palette.primaryADeep}
          fillOpacity="0.88"
        />
        <path
          d="M254 218 C230 218 214 214 216 206 C218 198 236 203 255 208 C262 210 261 218 254 218 Z"
          fill={palette.primaryA}
          fillOpacity="0.86"
        />
        <ellipse cx="222" cy="148" rx="9" ry="7" transform="rotate(-28 222 148)" fill={palette.primaryA} fillOpacity="0.85" />
        <circle cx="192" cy="176" r="5.5" fill={palette.primaryASoft} fillOpacity="0.8" />
        <circle cx="242" cy="106" r="4.5" fill={palette.primaryA} fillOpacity="0.78" />
        <circle cx="282" cy="96" r="6" fill={palette.primaryADeep} fillOpacity="0.82" />
        <circle cx="378" cy="108" r="5" fill={palette.primaryA} fillOpacity="0.8" />
        <ellipse cx="424" cy="126" rx="7" ry="4.5" transform="rotate(32 424 126)" fill={palette.primaryASoft} fillOpacity="0.84" />
        <circle cx="268" cy="272" r="7.5" fill={palette.primaryA} fillOpacity="0.82" />
        <circle cx="238" cy="252" r="4" fill={palette.primaryADeep} fillOpacity="0.75" />
        {/* Contrasting micro flecks near Cluster A */}
        <circle cx="446" cy="138" r="4.5" fill={palette.primaryB} fillOpacity="0.85" />
        <circle cx="298" cy="306" r="4" fill={palette.primaryBSoft} fillOpacity="0.82" />
      </g>

      {/* CLUSTER B — Upper-Right Organic Paint Splash (right of HI, above PS) */}
      <g>
        <path
          d="M840 166 C854 134 876 128 874 158 C873 179 888 184 912 166 C931 151 942 168 922 188 C903 207 912 219 942 220 C964 221 962 240 934 242 C907 244 899 258 918 279 C934 297 916 310 896 290 C879 273 866 277 862 304 C858 326 838 324 838 296 C838 270 824 265 801 282 C780 297 766 280 786 261 C804 244 798 230 769 230 C744 230 742 210 770 205 C796 200 801 186 778 166 C759 150 774 135 796 155 C816 173 829 166 828 134 C827 108 848 106 848 138 C848 154 844 162 840 166 Z"
          fill={palette.primaryB}
          fillOpacity="0.92"
        />
        <path
          d="M846 196 C868 192 886 208 884 228 C882 249 858 260 838 250 C819 240 824 200 846 196 Z"
          fill={palette.primaryBDeep}
          fillOpacity="0.4"
        />
        {/* Radiating paint streaks & teardrops spraying up-right */}
        <path
          d="M930 152 C950 134 964 122 970 129 C975 136 958 148 941 161 C933 167 924 158 930 152 Z"
          fill={palette.primaryB}
          fillOpacity="0.9"
        />
        <path
          d="M892 122 C902 98 908 86 916 90 C923 94 914 111 904 128 C900 135 889 129 892 122 Z"
          fill={palette.primaryBDeep}
          fillOpacity="0.86"
        />
        <path
          d="M956 232 C980 232 996 236 994 244 C992 252 974 246 955 242 C948 240 949 232 956 232 Z"
          fill={palette.primaryB}
          fillOpacity="0.86"
        />
        <ellipse cx="984" cy="166" rx="8.5" ry="6" transform="rotate(24 984 166)" fill={palette.primaryB} fillOpacity="0.84" />
        <circle cx="1014" cy="198" r="5" fill={palette.primaryBSoft} fillOpacity="0.8" />
        <circle cx="954" cy="102" r="5" fill={palette.primaryB} fillOpacity="0.78" />
        <circle cx="808" cy="112" r="5.5" fill={palette.primaryBDeep} fillOpacity="0.8" />
        <ellipse cx="758" cy="142" rx="6.5" ry="4.5" transform="rotate(-30 758 142)" fill={palette.primaryBSoft} fillOpacity="0.82" />
        <circle cx="946" cy="284" r="7" fill={palette.primaryB} fillOpacity="0.82" />
        <circle cx="978" cy="268" r="4" fill={palette.primaryBDeep} fillOpacity="0.76" />
        {/* Contrasting micro flecks near Cluster B */}
        <circle cx="766" cy="122" r="4.5" fill={palette.primaryA} fillOpacity="0.86" />
        <circle cx="904" cy="316" r="4" fill={palette.primaryASoft} fillOpacity="0.82" />
      </g>

      {/* CLUSTER C — Lower-Left Corner Paint Splash (peeking behind bottom-left of P) */}
      <g>
        <path
          d="M196 516 C210 494 228 498 224 522 C221 539 235 544 252 536 C267 529 272 544 254 556 C236 568 238 580 258 594 C273 605 262 620 242 608 C224 597 212 602 208 624 C204 644 186 642 186 618 C186 594 174 592 152 608 C134 621 122 606 140 589 C156 574 150 562 124 562 C102 562 102 544 128 540 C152 536 156 524 138 506 C124 492 138 480 156 496 C173 511 184 510 186 484 C188 466 204 468 202 494 C201 506 198 512 196 516 Z"
          fill={palette.primaryB}
          fillOpacity="0.9"
        />
        <path
          d="M120 608 C104 622 92 630 88 624 C84 618 98 608 112 599 C119 595 126 603 120 608 Z"
          fill={palette.primaryBDeep}
          fillOpacity="0.86"
        />
        <ellipse cx="96" cy="524" rx="8" ry="5.5" transform="rotate(-18 96 524)" fill={palette.primaryB} fillOpacity="0.84" />
        <circle cx="144" cy="642" r="6" fill={palette.primaryBSoft} fillOpacity="0.82" />
        <circle cx="80" cy="578" r="5" fill={palette.primaryB} fillOpacity="0.78" />
        <circle cx="228" cy="644" r="4.5" fill={palette.primaryA} fillOpacity="0.82" />
      </g>

      {/* CLUSTER D — Lower-Right Corner Paint Splash (peeking behind bottom-right of S) */}
      <g>
        <path
          d="M1004 516 C1018 492 1036 498 1030 524 C1026 540 1038 546 1058 538 C1074 532 1078 548 1058 559 C1039 569 1042 582 1062 597 C1076 608 1064 623 1044 610 C1026 598 1014 603 1010 626 C1006 646 988 644 988 620 C988 596 976 592 954 608 C936 620 924 605 942 588 C958 573 952 560 928 560 C906 560 906 542 932 538 C956 534 960 522 942 504 C928 490 942 478 960 494 C977 509 988 508 990 484 C992 466 1008 468 1006 494 C1005 506 1004 512 1004 516 Z"
          fill={palette.primaryA}
          fillOpacity="0.9"
        />
        <path
          d="M1076 610 C1092 624 1104 632 1108 626 C1112 620 1098 610 1084 601 C1077 597 1070 605 1076 610 Z"
          fill={palette.primaryADeep}
          fillOpacity="0.86"
        />
        <ellipse cx="1102" cy="528" rx="8" ry="5.5" transform="rotate(20 1102 528)" fill={palette.primaryA} fillOpacity="0.84" />
        <circle cx="1054" cy="644" r="6" fill={palette.primaryASoft} fillOpacity="0.82" />
        <circle cx="1116" cy="582" r="5" fill={palette.primaryA} fillOpacity="0.78" />
        <circle cx="968" cy="644" r="4.5" fill={palette.primaryB} fillOpacity="0.82" />
      </g>

      {/* CLUSTER E — Subtle Unifying Stray Droplets (top crown & lower bridge) */}
      <g>
        <circle cx="546" cy="96" r="5" fill={palette.primaryA} fillOpacity="0.78" />
        <circle cx="658" cy="92" r="4.5" fill={palette.primaryB} fillOpacity="0.78" />
        <ellipse cx="602" cy="80" rx="5.5" ry="3.5" transform="rotate(-12 602 80)" fill={palette.primaryBSoft} fillOpacity="0.72" />
        <circle cx="524" cy="628" r="4.5" fill={palette.primaryB} fillOpacity="0.76" />
        <circle cx="678" cy="632" r="5" fill={palette.primaryA} fillOpacity="0.76" />
        <circle cx="606" cy="640" r="3.5" fill={palette.primaryASoft} fillOpacity="0.72" />
      </g>
    </svg>
  );
}
