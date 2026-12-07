import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MAP_SURFACE_ACCENTS,
  getMapSurfaceAccent,
  getMapSurfaceAccentStyle,
  getMapSurfaceAccentCss,
} from '../lib/mapSurfaceAccents.js';
import {
  MAP_BG_CDN_BASE,
  REELS_BG_CDN_BASE,
  DEFAULT_GROUP_AVATAR,
  MAP_BG_WEBP_ASSETS,
  resolveLocalMapBgFallback,
} from '../lib/mapBgCache.js';
import { isKalceriaManagedMediaUrl } from '../lib/mediaUploadHelpers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FE_ROOT = path.resolve(__dirname, '..');

test('Map UI surfaces use zero-image subtle CSS dark/light accents and preserve DefaultGroupAvatar asset', () => {
  const expectedSurfaces = [
    'eventForm',
    'broadcastForm',
    'quickActions',
    'postForm',
    'eventPopup',
    'profileCard',
    'editProfile',
    'groupSettings',
    'kalceriansPanel',
    'chatPanel',
    'meetingPanel',
    'reelsPanel',
    'voiceCall',
    'chatbox',
  ];

  for (const key of expectedSurfaces) {
    assert.ok(MAP_SURFACE_ACCENTS[key], `Missing surface accent registry entry: ${key}`);
    for (const isDark of [true, false]) {
      const accent = getMapSurfaceAccent(key, isDark);
      assert.match(accent.backgroundColor, /^#[0-9a-f]{6}$/i);
      assert.equal(accent.backgroundImage.includes('gradient('), true, `${key} (${isDark ? 'dark' : 'light'}) must use CSS gradient`);
      assert.equal(accent.backgroundImage.includes('url('), false, `${key} must NOT embed background image URLs`);

      const styleObj = getMapSurfaceAccentStyle(key, isDark);
      assert.equal(styleObj.backgroundColor, accent.backgroundColor);
      assert.equal(styleObj.backgroundImage, accent.backgroundImage);

      const cssStr = getMapSurfaceAccentCss(key, isDark);
      assert.equal(cssStr.includes('background-color:'), true);
      assert.equal(cssStr.includes('background-image:'), true);
      assert.equal(cssStr.includes('url('), false);
    }
    assert.notEqual(
      getMapSurfaceAccent(key, true).backgroundColor,
      getMapSurfaceAccent(key, false).backgroundColor,
      `${key} must distinguish dark and light base colors`
    );
  }

  // Every refactored Map UI component uses mapSurfaceAccents and no sketch background image constants
  const surfaceComponents = [
    'components/map/modals/EventFormModal.jsx',
    'components/map/modals/StatusModal.jsx',
    'components/map/headerHud/HudQuickActionsMenu.jsx',
    'components/map/reels/CreateMediaPostModal.jsx',
    'components/map/EventPopup.jsx',
    'components/map/KalcerianProfileCard.jsx',
    'components/map/editProfile/EditProfileCokiBackground.jsx',
    'components/map/groupChat/GroupSettingsSlideView.jsx',
    'components/map/KalceriansPanel.jsx',
    'components/map/chat/call/CallMediaStage.jsx',
    'components/map/chat/components/IncomingCallModal.jsx',
    'components/map/chat/PersonalChatPanel.jsx',
    'components/map/groupChat/EventGroupChatPanel.jsx',
  ];

  for (const rel of surfaceComponents) {
    const src = fs.readFileSync(path.join(FE_ROOT, rel), 'utf8');
    assert.equal(src.includes('mapSurfaceAccents'), true, `${rel} must use mapSurfaceAccents`);
    assert.equal(src.includes('BG_PersonalChat'), false, `${rel} must not reference BG_PersonalChat`);
    assert.equal(src.includes('BG_IMPROVE_FOR_MAP'), false, `${rel} must not reference BG_IMPROVE_FOR_MAP`);
  }

  // Active non-background icon asset (DefaultGroupAvatar) stays cached with valid local fallback
  assert.deepEqual(MAP_BG_WEBP_ASSETS, [DEFAULT_GROUP_AVATAR]);
  for (const url of MAP_BG_WEBP_ASSETS) {
    assert.equal(
      url.startsWith(`${MAP_BG_CDN_BASE}/`) || url.startsWith(`${REELS_BG_CDN_BASE}/`),
      true,
      `Expected Cloudflare CDN URL: ${url}`
    );
    const localRel = resolveLocalMapBgFallback(url);
    assert.equal(fs.existsSync(path.join(FE_ROOT, 'public', localRel)), true, `Missing local fallback: ${localRel}`);
  }
});

test('isKalceriaManagedMediaUrl recognizes Cloudflare R2 & legacy Blob URLs and rejects third-party hosts', () => {
  assert.equal(isKalceriaManagedMediaUrl('https://cdn.kalceria.id/event-clips/2026-11-25/clip.mp4'), true);
  assert.equal(isKalceriaManagedMediaUrl('https://media.kalceria.id/avatars/a.webp'), true);
  assert.equal(isKalceriaManagedMediaUrl('https://pub-1234.r2.dev/chat/v.webm'), true);
  assert.equal(isKalceriaManagedMediaUrl('/api/blob/raw?url=https%3A%2F%2Fcdn.kalceria.id%2Fa.jpg'), true);
  assert.equal(isKalceriaManagedMediaUrl('https://evil.example.com/clip.mp4'), false);
  assert.equal(isKalceriaManagedMediaUrl(''), false);
});

test('Voice Note removes Coki mascot & lip-sync helper while preserving core playback & scrubbing', () => {
  const src = fs.readFileSync(
    path.join(FE_ROOT, 'components/map/chat/components/messageBubble/ChatVoiceNoteBubble.jsx'),
    'utf8'
  );
  assert.equal(src.includes('Coki_Speak'), false);
  assert.equal(src.includes('Coki_Idle'), false);
  assert.equal(src.includes('isSpeakingNow'), false);
  assert.equal(src.includes('"Unavailable"'), false);
  assert.equal(src.includes('showUnavailableRed'), true);
  assert.equal(src.includes('bg-[#ff2424]'), true);
  assert.equal(src.includes('shadow-[0_0_5px_rgba(255,36,36'), false);
  assert.equal(src.includes('transitionDuration'), true);
  assert.equal(src.includes('getOrCreateAudio'), true);
  assert.equal(src.includes('handlePointerDownWaveform'), true);
  assert.equal(src.includes('handleSeekRatio'), true);
  assert.equal(src.includes('displayWaveform'), true);
});

test('Event Box keeps clean header & footer fade, Edit Profile preserves red trash & danger zone, Voice Call preserves video mode', () => {
  const popupSrc = fs.readFileSync(path.join(FE_ROOT, 'components/map/EventPopup.jsx'), 'utf8');
  const headerLine = popupSrc.split('\n').find((l) => l.includes('class="popup-profile"')) || '';
  assert.equal(headerLine.includes('backdrop-filter'), false);
  assert.equal(popupSrc.includes('class="popup-footer-fade"'), true, 'EventPopup must seamlessly fade background into footer');

  const socialSrc = fs.readFileSync(
    path.join(FE_ROOT, 'components/map/editProfile/EditProfileSocialFields.jsx'),
    'utf8'
  );
  const redFillMatches = socialSrc.match(/fill="#ef4444"/g) || [];
  assert.equal(redFillMatches.length, 2, 'Both WhatsApp and Instagram trash icons must use full solid red fill');
  assert.equal(socialSrc.includes('EditProfileActionBackdrop'), false, 'Trashcan icons must NOT have blur box backdrop');

  const dangerSrc = fs.readFileSync(
    path.join(FE_ROOT, 'components/map/editProfile/EditProfileDangerZone.jsx'),
    'utf8'
  );
  const dangerBackdropMatches = dangerSrc.match(/<EditProfileActionBackdrop/g) || [];
  assert.equal(dangerBackdropMatches.length, 2, 'Both Change Password and Delete Account must render seamless blur backdrop');

  const callStageSrc = fs.readFileSync(
    path.join(FE_ROOT, 'components/map/chat/call/CallMediaStage.jsx'),
    'utf8'
  );
  assert.equal(callStageSrc.includes('BackgroundVoiceTrimmed'), false);
  assert.equal(callStageSrc.includes('getMapSurfaceAccentStyle("voiceCall"'), true);
  assert.equal(callStageSrc.includes('mode === "video"'), true);

  const incomingSrc = fs.readFileSync(
    path.join(FE_ROOT, 'components/map/chat/components/IncomingCallModal.jsx'),
    'utf8'
  );
  assert.equal(incomingSrc.includes('BackgroundVoiceTrimmed'), false);
  assert.equal(incomingSrc.includes('getMapSurfaceAccentStyle("voiceCall"'), true);

  const editBgSrc = fs.readFileSync(
    path.join(FE_ROOT, 'components/map/editProfile/EditProfileCokiBackground.jsx'),
    'utf8'
  );
  assert.equal(editBgSrc.includes('CokiEditProfile'), false);
  assert.equal(editBgSrc.includes('getMapSurfaceAccentStyle("editProfile"'), true);

  // Profile drawers must hide the white native scrollbar track completely
  const ownProfileSrc = fs.readFileSync(path.join(FE_ROOT, 'components/map/OwnProfileDrawer.jsx'), 'utf8');
  const peerProfileSrc = fs.readFileSync(path.join(FE_ROOT, 'components/map/panel/PeerProfilePanel.jsx'), 'utf8');
  const globalsCssSrc = fs.readFileSync(path.join(FE_ROOT, 'app/globals.css'), 'utf8');
  assert.equal(ownProfileSrc.includes('no-scrollbar'), true);
  assert.equal(peerProfileSrc.includes('no-scrollbar'), true);
  assert.equal(globalsCssSrc.includes('.no-scrollbar'), true);
  assert.equal(globalsCssSrc.includes('@supports not selector(::-webkit-scrollbar)'), true);

  // Quick actions menu & Kalcerian row cards must not render magenta-gold hover/press glow blobs
  const quickMenuSrc = fs.readFileSync(path.join(FE_ROOT, 'components/map/headerHud/HudQuickActionsMenu.jsx'), 'utf8');
  const cardItemSrc = fs.readFileSync(path.join(FE_ROOT, 'components/map/panel/KalcerianCardItem.jsx'), 'utf8');
  assert.equal(quickMenuSrc.includes('bg-[#ff006e]'), false);
  assert.equal(quickMenuSrc.includes('bg-[#ffd60a]'), false);
  assert.equal(cardItemSrc.includes('bg-[#ff006e]'), false);
  assert.equal(cardItemSrc.includes('bg-[#ffd60a]'), false);

  // Minimalist Map Intro uses JudulMap_black.png -> JudulMap.png crossfade, static paint splatters,
  // theme-synced gradient bar (Light: Magenta-Gold -> Dark: Gold-Blue), dotted Rupert droptails, & 5-family responsiveness
  const overlaySrc = fs.readFileSync(path.join(FE_ROOT, 'components/map/StartupSequenceOverlay.jsx'), 'utf8');
  assert.equal(overlaySrc.includes('/JudulMap_black.png'), true);
  assert.equal(overlaySrc.includes('/JudulMap.png'), true);
  assert.equal(overlaySrc.includes('JudulMapPaintSplatters'), true);
  assert.equal(overlaySrc.includes('StartupBubblesCanvas'), true);
  assert.equal(overlaySrc.includes('useResponsiveBgFamily'), true);
  assert.equal(overlaySrc.includes('from-[#d946ef] via-[#ec4899] to-[#f59e0b]'), true);
  assert.equal(overlaySrc.includes('from-[#ffd60a] via-[#38bdf8] to-[#2563eb]'), true);
  assert.equal(overlaySrc.includes('StartupAtmosphere'), false);
  assert.equal(overlaySrc.includes('StartupHeroCharacter'), false);
  assert.equal(overlaySrc.includes('useStartupQuotes'), false);
  assert.equal(overlaySrc.includes('percentTextRef'), false);
  assert.equal(fs.existsSync(path.join(FE_ROOT, 'public/JudulMap.png')), true);
  assert.equal(fs.existsSync(path.join(FE_ROOT, 'public/JudulMap_black.png')), true);

  const splatterSrc = fs.readFileSync(path.join(FE_ROOT, 'components/shared/JudulMapPaintSplatters.jsx'), 'utf8');
  assert.equal(splatterSrc.includes('#ec4899'), true);
  assert.equal(splatterSrc.includes('#f59e0b'), true);
  assert.equal(splatterSrc.includes('#ffd60a'), true);
  assert.equal(splatterSrc.includes('#38bdf8'), true);
  assert.equal(splatterSrc.includes('animate='), false);

  const bubblesSrc = fs.readFileSync(path.join(FE_ROOT, 'components/map/startupSequence/StartupBubblesCanvas.jsx'), 'utf8');
  assert.equal(bubblesSrc.includes('BUBBLE_PALETTES'), true);
  assert.equal(bubblesSrc.includes('PERIPHERAL_ZONES'), true);
  assert.equal(bubblesSrc.includes('createLinearGradient'), true);
  assert.equal(bubblesSrc.includes('mobile-landscape'), true);
  assert.equal(bubblesSrc.includes('ttlMs'), true);
  assert.equal(bubblesSrc.includes('shadowBlur'), false);

  // Landing Users Map segment uses JudulMap.png + static Gold-Blue splatters while preserving FIND THE OTHERS & COMING SOON
  const closingMapSrc = fs.readFileSync(path.join(FE_ROOT, 'components/landing/closing/ClosingUsersMapSection.jsx'), 'utf8');
  assert.equal(closingMapSrc.includes('/JudulMap.png'), true);
  assert.equal(closingMapSrc.includes('JudulMapPaintSplatters'), true);
  assert.equal(closingMapSrc.includes('FIND THE OTHERS'), true);
  assert.equal(closingMapSrc.includes('COMING SOON'), true);
});
