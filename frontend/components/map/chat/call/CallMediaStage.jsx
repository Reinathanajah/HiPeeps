"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import ContentImage from "@/components/ui/ContentImage";
import { getMapSurfaceAccentStyle } from "@/lib/mapSurfaceAccents";
import { formatCallDuration } from "../hooks/usePersonalCallState";

export function CallMediaStage({
  targetUser,
  currentUser,
  mode,
  status,
  seconds,
  isMapDark,
  avatarUrl,
  isMicMuted,
  isSpeakerOn,
  isCamOff,
  isRemoteCamOff = false,
  hasLocalStream,
  hasRemoteStream = false,
  isBadConnection = false,
  localVideoRef,
  localStreamRef,
  remoteVideoRef,
  remoteAudioRef,
  remoteStreamRef,
}) {
  const [isLocalLandscape, setIsLocalLandscape] = useState(false);
  const [isRemotePortrait, setIsRemotePortrait] = useState(false);

  // Portrait peer frames fill the stage; landscape peer frames stay fully visible (letterboxed).
  const syncRemoteOrientation = useCallback((e) => {
    const vw = e.currentTarget?.videoWidth || 0;
    const vh = e.currentTarget?.videoHeight || 0;
    if (vw > 0 && vh > 0) {
      setIsRemotePortrait(vh > vw);
    }
  }, []);

  const attachRemoteAudioRef = useCallback(
    (el) => {
      if (remoteAudioRef) remoteAudioRef.current = el;
      if (el && remoteStreamRef?.current) {
        if (el.srcObject !== remoteStreamRef.current) {
          el.srcObject = remoteStreamRef.current;
        }
        el.muted = !isSpeakerOn;
        el.play?.().catch(() => {});
      }
    },
    [remoteAudioRef, remoteStreamRef, isSpeakerOn]
  );

  const attachRemoteVideoRef = useCallback(
    (el) => {
      if (remoteVideoRef) remoteVideoRef.current = el;
      if (el && remoteStreamRef?.current) {
        if (el.srcObject !== remoteStreamRef.current) {
          el.srcObject = remoteStreamRef.current;
        }
        if (!isRemoteCamOff) {
          el.play?.().catch(() => {});
        }
      }
    },
    [remoteVideoRef, remoteStreamRef, isRemoteCamOff]
  );

  const attachLocalVideoRef = useCallback(
    (el) => {
      if (localVideoRef) localVideoRef.current = el;
      if (el && localStreamRef?.current && !isCamOff) {
        if (el.srcObject !== localStreamRef.current) {
          el.srcObject = localStreamRef.current;
          el.play?.().catch(() => {});
        }
      }
    },
    [localVideoRef, localStreamRef, isCamOff]
  );

  const displayName =
    targetUser?.displayName || targetUser?.name || targetUser?.nickname || "Kalcerian";
  const showRemoteLiveVideo = status === "connected" && hasRemoteStream && !isRemoteCamOff;

  return (
    <>
      {/* Hidden WebRTC Remote Audio Receiver for Voice and Video Calls */}
      <audio
        ref={attachRemoteAudioRef}
        autoPlay
        playsInline
        muted={!isSpeakerOn}
        className="hidden"
      />

      {/* Background Layer: Live Video Feed (or Greyish-Black Blurred Stage when Peer Camera is Off) for Video Call, or Pure Opaque Base for Voice Call */}
      {mode === "video" ? (
        <div
          className={`absolute inset-0 z-0 overflow-hidden flex items-center justify-center transition-colors duration-300 ${
            showRemoteLiveVideo
              ? "bg-black"
              : isMapDark
              ? "bg-[#12151b]"
              : "bg-[#262a33]"
          }`}
        >
          {/* Live Peer WebRTC Video Feed (Muted because remoteAudioRef plays the audio stream cleanly, object-contain preserves full sensor FoV) */}
          <video
            ref={attachRemoteVideoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={syncRemoteOrientation}
            onResize={syncRemoteOrientation}
            className={`w-full h-full ${
              isRemotePortrait ? "object-cover" : "object-contain"
            } bg-black transition-opacity duration-300 ${
              showRemoteLiveVideo ? "opacity-100" : "opacity-0 pointer-events-none"
            } ${isBadConnection ? "filter blur-[12px] scale-105" : ""}`}
          />

          {/* Target User Camera-Off / Connecting Stage: Abu Black Greyish Blur adapted to Light/Dark Mode + Centered Avatar */}
          {!showRemoteLiveVideo && (
            <>
              <div
                className={`absolute inset-0 z-1 pointer-events-none transition-colors duration-300 ${
                  isMapDark
                    ? "bg-gradient-to-b from-[#252932]/85 via-[#161920]/92 to-[#0b0d12]/96 backdrop-blur-2xl"
                    : "bg-gradient-to-b from-[#424754]/85 via-[#2e323c]/90 to-[#1e2128]/95 backdrop-blur-2xl"
                }`}
              />
              <div
                className={`absolute w-64 h-64 rounded-full blur-3xl pointer-events-none z-1 ${
                  isMapDark ? "bg-white/[0.06]" : "bg-white/[0.12]"
                }`}
              />
              <div className="absolute inset-0 z-2 flex flex-col items-center justify-center pointer-events-none">
                <div
                  className={`relative w-28 h-28 rounded-full overflow-hidden border-2 shadow-2xl ${
                    isMapDark
                      ? "border-white/75 bg-[#161b22]"
                      : "border-white/85 bg-[#2d313a]"
                  }`}
                >
                  <ContentImage
                    src={avatarUrl(targetUser)}
                    alt={displayName}
                    width={120}
                    height={120}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </>
          )}

          {/* Contrast Gradient Overlay when Live Video is Active */}
          {showRemoteLiveVideo && (
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-black/55 via-transparent to-black/70" />
          )}
        </div>
      ) : (
        /* Voice Call ONLY: Clean Subtle Dark/Light Accent Surface (Video Call background remains untouched) */
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 pointer-events-none transition-colors duration-300"
          style={getMapSurfaceAccentStyle("voiceCall", isMapDark)}
        />
      )}

      {/* TOP BAR: Clean Seamless Header over V5.3 Voice Call Background & Transparent Overlay for Video Call */}
      <div
        className="relative z-10 w-full pt-5 pb-3.5 px-4 flex flex-col items-center text-center transition-colors duration-200"
      >
        <h3
          className={`font-sans font-bold text-base sm:text-lg tracking-tight truncate max-w-[260px] ${
            mode === "video"
              ? "text-white drop-shadow"
              : isMapDark
              ? "text-white"
              : "text-black"
          }`}
        >
          {displayName}
        </h3>

        {/* Live Call Timer & Status: Arial bold, tiny size matching chat timestamp */}
        <p
          style={{ fontFamily: "Arial, sans-serif" }}
          className={`font-bold text-[9.5px] sm:text-[10px] tracking-tight mt-1 ${
            mode === "video"
              ? "text-white/90 drop-shadow"
              : isMapDark
              ? "text-white/85"
              : "text-black/80"
          }`}
        >
          {status === "ended"
            ? "Call Ended"
            : status === "in_another_call"
            ? "In Another Call"
            : status === "calling"
            ? "Calling..."
            : status === "ringing"
            ? "Ringing..."
            : formatCallDuration(seconds)}
        </p>
      </div>

      {/* CENTER: Avatar + Audio Pulse Rings for Voice Call */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4">
        {mode === "voice" && (
          <motion.div
            animate={{
              scale: status === "connected" ? 1.25 : 0.95,
              y: status === "connected" ? 0 : -20,
            }}
            transition={{
              type: "spring",
              stiffness: 220,
              damping: 24,
            }}
            className="relative flex items-center justify-center"
          >
            <motion.div
              animate={{
                scale: status === "connected" ? [1, 1.24, 1] : [1, 1.15, 1],
                opacity: status === "connected" ? [0.35, 0.08, 0.35] : [0.25, 0.05, 0.25],
              }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              className={`absolute w-28 h-28 rounded-full border-2 ${
                isMapDark ? "border-white/55" : "border-black/60"
              }`}
            />
            <motion.div
              animate={{
                scale: status === "connected" ? [1, 1.42, 1] : [1, 1.28, 1],
                opacity: status === "connected" ? [0.22, 0.03, 0.22] : [0.15, 0.02, 0.15],
              }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.35 }}
              className={`absolute w-28 h-28 rounded-full border ${
                isMapDark ? "border-white/35" : "border-black/40"
              }`}
            />

            {/* Avatar or Graceful Warning Sign on Bad Connection */}
            {isBadConnection ? (
              <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center animate-pulse">
                <svg viewBox="0 0 24 24" className="w-20 h-20 sm:w-24 sm:h-24 drop-shadow-xl" fill="none">
                  <mask id="warn-mask-voice">
                    <rect width="24" height="24" fill="white" />
                    <rect x="11" y="9" width="2" height="5" rx="1" fill="black" />
                    <circle cx="12" cy="17" r="1.1" fill="black" />
                  </mask>
                  <path
                    d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
                    fill="#ffd60a"
                    mask="url(#warn-mask-voice)"
                  />
                </svg>
              </div>
            ) : (
              <div
                className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 shadow-xl ${
                  isMapDark
                    ? "border-white bg-[#161b22]"
                    : "border-black bg-white"
                }`}
              >
                <ContentImage
                  src={avatarUrl(targetUser)}
                  alt={displayName}
                  width={120}
                  height={120}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </motion.div>
        )}

        {/* Video Call Center Graceful Warning Sign when Connection is Bad */}
        {mode === "video" && isBadConnection && status === "connected" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none animate-pulse">
            <svg viewBox="0 0 24 24" className="w-20 h-20 sm:w-24 sm:h-24 drop-shadow-2xl" fill="none">
              <mask id="warn-mask-video">
                <rect width="24" height="24" fill="white" />
                <rect x="11" y="9" width="2" height="5" rx="1" fill="black" />
                <circle cx="12" cy="17" r="1.1" fill="black" />
              </mask>
              <path
                d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
                fill="#ffd60a"
                mask="url(#warn-mask-video)"
              />
            </svg>
            <p
              style={{ fontFamily: "Arial, sans-serif" }}
              className="text-[11px] font-bold text-white drop-shadow mt-2 tracking-tight"
            >
              Koneksi Buruk
            </p>
          </div>
        )}

        {/* Voice Call Live Waveform Bars when Connected */}
        {mode === "voice" && status === "connected" && (
          <div className="mt-8 flex items-center gap-1 h-6">
            {[0.4, 0.85, 0.6, 1, 0.5, 0.9, 0.7, 0.45, 0.8].map((peak, idx) => (
              <motion.span
                key={idx}
                animate={{
                  height: isMicMuted ? ["4px", "4px"] : ["5px", `${Math.round(peak * 20)}px`, "5px"],
                }}
                transition={{
                  duration: 0.7 + (idx % 3) * 0.18,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className={`w-1 rounded-full ${isMapDark ? "bg-white" : "bg-black"}`}
              />
            ))}
          </div>
        )}

        {/* Picture-in-Picture (PiP) Self Camera Preview for Video Call — adapts to landscape/portrait full sensor capture */}
        {mode === "video" && (
          <div
            className={`absolute bottom-3 right-3 rounded-xl overflow-hidden shadow-2xl flex items-center justify-center transition-all duration-250 border ${
              hasLocalStream && !isCamOff && isLocalLandscape
                ? "w-[116px] h-[72px]"
                : "w-[84px] h-[116px]"
            } ${
              hasLocalStream && !isCamOff
                ? "bg-black border-white/25"
                : isMapDark
                ? "bg-[#0b0d11] border-white/20"
                : "bg-[#2a2e36] border-white/35"
            }`}
          >
            {hasLocalStream && !isCamOff ? (
              <video
                ref={attachLocalVideoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={(e) => {
                  const vw = e.currentTarget?.videoWidth || 0;
                  const vh = e.currentTarget?.videoHeight || 0;
                  if (vw > 0 && vh > 0) {
                    setIsLocalLandscape(vw > vh);
                  }
                }}
                onResize={(e) => {
                  const vw = e.currentTarget?.videoWidth || 0;
                  const vh = e.currentTarget?.videoHeight || 0;
                  if (vw > 0 && vh > 0) {
                    setIsLocalLandscape(vw > vh);
                  }
                }}
                className="w-full h-full object-cover scale-x-[-1]"
              />
            ) : (
              <div className="flex items-center justify-center p-2 text-center">
                <div
                  className={`w-12 h-12 rounded-full overflow-hidden border shadow-md ${
                    isMapDark ? "border-white/30 bg-[#161b22]" : "border-white/50 bg-[#363b45]"
                  }`}
                >
                  <ContentImage
                    src={avatarUrl(currentUser || { name: "Me" })}
                    alt="Self"
                    width={48}
                    height={48}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
