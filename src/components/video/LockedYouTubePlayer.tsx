"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Lock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Subtitles,
} from "lucide-react";
import { formatDuration } from "@/lib/youtube";

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        config: Record<string, unknown>
      ) => YTPlayerInstance;
      PlayerState: {
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
    __ytReadyCallbacks?: Array<() => void>;
  }
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  getPlaybackRate: () => number;
  setPlaybackRate: (rate: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (vol: number) => void;
  getVolume: () => number;
  loadModule?: (moduleName: string) => void;
  unloadModule?: (moduleName: string) => void;
  destroy: () => void;
}

function loadYouTubeIframeApi(): Promise<void> {
  return new Promise((resolve) => {
    if (window.YT && window.YT.Player) {
      resolve();
      return;
    }

    if (!window.__ytReadyCallbacks) {
      window.__ytReadyCallbacks = [];
    }
    window.__ytReadyCallbacks.push(resolve);

    if (!document.getElementById("youtube-iframe-api-script")) {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (prev) prev();
        window.__ytReadyCallbacks?.forEach((cb) => cb());
        window.__ytReadyCallbacks = [];
      };
      const script = document.createElement("script");
      script.id = "youtube-iframe-api-script";
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

interface LockedYouTubePlayerProps {
  assignmentId: string;
  youtubeVideoId: string;
  initialDurationSeconds: number;
  initialMaxWatchedSecond: number;
  initialVideoCompleted: boolean;
  pauseOnTabBlur: boolean;
  allowRewind: boolean;
  onVideoCompleted: () => void;
}

export function LockedYouTubePlayer({
  assignmentId,
  youtubeVideoId,
  initialDurationSeconds,
  initialMaxWatchedSecond,
  initialVideoCompleted,
  pauseOnTabBlur,
  allowRewind,
  onVideoCompleted,
}: LockedYouTubePlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);

  const [ready, setReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(85);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialMaxWatchedSecond);
  const [duration, setDuration] = useState(initialDurationSeconds);
  const [maxWatched, setMaxWatched] = useState(initialMaxWatchedSecond);
  const [videoCompleted, setVideoCompleted] = useState(initialVideoCompleted);
  const [notice, setNotice] = useState<string | null>(null);

  const maxWatchedRef = useRef(initialMaxWatchedSecond);
  const durationRef = useRef(initialDurationSeconds);
  const completedRef = useRef(initialVideoCompleted);
  const lastSyncRef = useRef<number>(Date.now());
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const allowRewindRef = useRef(allowRewind);
  const onVideoCompletedRef = useRef(onVideoCompleted);
  const initialVolumeRef = useRef(volume);
  const initialStartRef = useRef(
    initialVideoCompleted ? 0 : Math.floor(initialMaxWatchedSecond)
  );

  useEffect(() => {
    allowRewindRef.current = allowRewind;
  }, [allowRewind]);

  useEffect(() => {
    onVideoCompletedRef.current = onVideoCompleted;
  }, [onVideoCompleted]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), 3500);
  }, []);

  const sendHeartbeat = useCallback(
    async (sec: number, dur: number, ended = false) => {
      try {
        const res = await fetch(`/api/assignments/${assignmentId}/heartbeat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentSecond: sec,
            durationSeconds: dur > 0 ? dur : undefined,
            ended,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (typeof data.maxWatchedSecond === "number") {
          maxWatchedRef.current = Math.max(
            maxWatchedRef.current,
            data.maxWatchedSecond
          );
          setMaxWatched(maxWatchedRef.current);
        }
        if (typeof data.effectiveDuration === "number" && data.effectiveDuration > 0) {
          durationRef.current = data.effectiveDuration;
          setDuration(data.effectiveDuration);
        }
        if (data.videoCompleted && !completedRef.current) {
          completedRef.current = true;
          setVideoCompleted(true);
          onVideoCompletedRef.current();
        }
      } catch {
        // Silently retry on next heartbeat
      }
    },
    [assignmentId]
  );

  // Initialize YouTube IFrame Player once per videoId
  useEffect(() => {
    let mounted = true;
    let pollInterval: ReturnType<typeof setInterval> | null = null;

    loadYouTubeIframeApi().then(() => {
      if (!mounted || !containerRef.current || !window.YT) return;

      const mountTarget = document.createElement("div");
      containerRef.current.innerHTML = "";
      containerRef.current.appendChild(mountTarget);

      const player = new window.YT.Player(mountTarget, {
        videoId: youtubeVideoId,
        width: "100%",
        height: "100%",
        playerVars: {
          controls: 0, // Hide YouTube scrubber & native controls
          disablekb: 1, // Disable keyboard skipping
          rel: 0,
          modestbranding: 1,
          fs: 0,
          iv_load_policy: 3,
          playsinline: 1,
          cc_load_policy: 0,
          start: initialStartRef.current,
        },
        events: {
          onReady: (e: { target: YTPlayerInstance }) => {
            if (!mounted) return;
            playerRef.current = e.target;
            const ytDuration = Math.floor(e.target.getDuration() || 0);
            if (ytDuration > 0) {
              durationRef.current = ytDuration;
              setDuration(ytDuration);
            }
            e.target.setVolume(initialVolumeRef.current);
            setReady(true);
          },
          onPlaybackRateChange: (e: { target: YTPlayerInstance }) => {
            if (e.target.getPlaybackRate() !== 1) {
              e.target.setPlaybackRate(1);
              showNotice("Playback speed is locked to 1x for training compliance.");
            }
          },
          onStateChange: (e: { data: number; target: YTPlayerInstance }) => {
            if (!mounted || !window.YT) return;
            const state = e.data;
            const PS = window.YT.PlayerState;
            setIsPlaying(state === PS.PLAYING);

            if (state === PS.PLAYING) {
              const ytDur = Math.floor(e.target.getDuration() || 0);
              if (ytDur > 0) {
                durationRef.current = ytDur;
                setDuration(ytDur);
              }
              if (e.target.getPlaybackRate() !== 1) {
                e.target.setPlaybackRate(1);
              }
            }

            if (state === PS.ENDED) {
              const finalDur =
                Math.floor(e.target.getDuration() || 0) || durationRef.current;
              setCurrentTime(finalDur);
              maxWatchedRef.current = finalDur;
              setMaxWatched(finalDur);
              sendHeartbeat(finalDur, finalDur, true);
            }
          },
        },
      });

      playerRef.current = player;

      // Active anti-skip & progress polling (every 500ms)
      pollInterval = setInterval(() => {
        const p = playerRef.current;
        if (!p || !window.YT) return;

        try {
          const state = p.getPlayerState();
          if (state !== window.YT.PlayerState.PLAYING) return;

          const nowSec = p.getCurrentTime();
          const dur = Math.floor(p.getDuration() || 0) || durationRef.current;
          if (dur > 0 && dur !== durationRef.current) {
            durationRef.current = dur;
            setDuration(dur);
          }

          // Lock playback rate to 1x
          if (p.getPlaybackRate() !== 1) {
            p.setPlaybackRate(1);
          }

          // Block forward seeking beyond watched watermark
          if (!completedRef.current && nowSec > maxWatchedRef.current + 2.5) {
            p.seekTo(maxWatchedRef.current, true);
            showNotice("Fast-forwarding is disabled. Please watch the full video.");
            return;
          }

          // Block backward seeking too if strictly Play/Pause only
          if (
            !completedRef.current &&
            !allowRewindRef.current &&
            nowSec < maxWatchedRef.current - 3
          ) {
            p.seekTo(maxWatchedRef.current, true);
            return;
          }

          setCurrentTime(nowSec);
          if (nowSec > maxWatchedRef.current) {
            maxWatchedRef.current = nowSec;
            setMaxWatched(nowSec);
          }

          // Send server heartbeat every 8 seconds
          const nowMs = Date.now();
          if (nowMs - lastSyncRef.current >= 8000) {
            lastSyncRef.current = nowMs;
            sendHeartbeat(Math.floor(maxWatchedRef.current), dur, false);
          }
        } catch {
          // Player might not be fully initialized yet
        }
      }, 500);
    });

    return () => {
      mounted = false;
      if (pollInterval) clearInterval(pollInterval);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore cleanup errors
      }
      playerRef.current = null;
    };
  }, [youtubeVideoId, sendHeartbeat, showNotice]);

  // Auto-pause when switching browser tabs if enabled
  useEffect(() => {
    if (!pauseOnTabBlur) return;
    function handleVisibility() {
      if (document.hidden && playerRef.current && isPlaying) {
        playerRef.current.pauseVideo();
        showNotice("Video paused because you switched tabs. Click Play to continue.");
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [pauseOnTabBlur, isPlaying, showNotice]);

  function togglePlayPause() {
    const p = playerRef.current;
    if (!p || !ready) return;
    if (isPlaying) {
      p.pauseVideo();
      // Sync progress on pause
      sendHeartbeat(Math.floor(maxWatchedRef.current), durationRef.current, false);
    } else {
      p.playVideo();
    }
  }

  function handleRewind10() {
    if (!allowRewind && !videoCompleted) return;
    const p = playerRef.current;
    if (!p || !ready) return;
    const next = Math.max(0, p.getCurrentTime() - 10);
    p.seekTo(next, true);
    setCurrentTime(next);
  }

  function toggleMute() {
    const p = playerRef.current;
    if (!p || !ready) return;
    if (isMuted) {
      p.unMute();
      setIsMuted(false);
    } else {
      p.mute();
      setIsMuted(true);
    }
  }

  function handleVolumeChange(val: number) {
    setVolume(val);
    const p = playerRef.current;
    if (!p || !ready) return;
    p.setVolume(val);
    if (val === 0) {
      p.mute();
      setIsMuted(true);
    } else if (isMuted) {
      p.unMute();
      setIsMuted(false);
    }
  }

  function toggleCaptions() {
    const p = playerRef.current;
    if (!p || !ready) return;
    const next = !captionsOn;
    setCaptionsOn(next);
    try {
      if (next) {
        p.loadModule?.("captions");
      } else {
        p.unloadModule?.("captions");
      }
    } catch {
      // YouTube video may not have captions
    }
  }

  const watchedPercent =
    duration > 0
      ? Math.min(100, Math.round((maxWatched / duration) * 100))
      : 0;
  const currentPercent =
    duration > 0
      ? Math.min(100, Math.round((currentTime / duration) * 100))
      : 0;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-900/12 bg-[#0b0d14] shadow-xs">
      {/* Top compliance status strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#11141c] px-4 py-2.5 text-xs text-slate-300 border-b border-white/8">
        <div className="flex items-center gap-2">
          {videoCompleted ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Video completed · quiz unlocked</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
              <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Guided playback · fast-forward disabled</span>
            </span>
          )}
        </div>
        <div className="font-mono text-slate-400 tabular-nums">
          Verified:{" "}
          <strong className="font-medium text-white">
            {videoCompleted ? 100 : watchedPercent}%
          </strong>
        </div>
      </div>

      {/* Video viewport with transparent click shield */}
      <div className="relative aspect-video w-full bg-black select-none">
        <div ref={containerRef} className="h-full w-full" />

        {/* Pointer-events shield blocks YouTube scrubbing, double-click seek, and right-click */}
        <div
          onClick={togglePlayPause}
          onContextMenu={(e) => e.preventDefault()}
          title={isPlaying ? "Click to pause" : "Click to play"}
          className="absolute inset-0 z-10 cursor-pointer flex items-center justify-center bg-transparent"
        >
          {!isPlaying && ready && (
            <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-[#0369a1] text-white shadow-md hover:bg-[#075985]">
              <Play className="h-6 w-6 sm:h-7 sm:w-7 translate-x-0.5" strokeWidth={1.5} />
            </div>
          )}
        </div>

        {/* Notice Toast */}
        {notice && (
          <div className="absolute top-3 left-3 right-3 sm:left-1/2 sm:right-auto z-20 sm:-translate-x-1/2 flex items-center gap-2 rounded-lg bg-[#11141c]/95 border border-amber-500/35 px-3.5 py-2 text-xs font-medium text-amber-200 shadow-md">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" strokeWidth={1.5} />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {/* Custom Restricted Control Bar */}
      <div className="bg-[#11141c] px-4 py-3 text-white">
        {/* Non-interactive read-only progress bar */}
        <div
          className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15 cursor-not-allowed"
          title="Scrubbing forward is disabled"
        >
          <div
            className="h-full rounded-full bg-[#0284c7]"
            style={{ width: `${videoCompleted ? 100 : currentPercent}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!ready}
              onClick={togglePlayPause}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-50 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-4 w-4" strokeWidth={1.5} />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" strokeWidth={1.5} />
                  <span>{currentTime > 2 ? "Resume" : "Play"}</span>
                </>
              )}
            </button>

            {(allowRewind || videoCompleted) && (
              <button
                type="button"
                disabled={!ready}
                onClick={handleRewind10}
                className="inline-flex h-10 items-center gap-1 rounded-lg bg-white/10 px-3 text-xs font-medium text-slate-200 hover:bg-white/15 cursor-pointer"
                title="Rewind 10 seconds"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>-10s</span>
              </button>
            )}

            <span className="ml-1 font-mono text-xs text-slate-300 tabular-nums">
              {formatDuration(currentTime)} / {formatDuration(duration)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleCaptions}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer ${
                captionsOn
                  ? "bg-[#0369a1] text-white"
                  : "text-slate-300 hover:bg-white/10"
              }`}
              title="Toggle closed captions"
              aria-label="Toggle closed captions"
            >
              <Subtitles className="h-4 w-4" strokeWidth={1.5} />
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
                title={isMuted ? "Unmute" : "Mute"}
                aria-label={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Volume2 className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                className="hidden sm:block h-1.5 w-20 accent-[#0284c7] cursor-pointer"
                aria-label="Volume"
              />
            </div>

            <span className="hidden sm:inline-block rounded bg-white/8 px-2 py-1 font-mono text-[11px] text-slate-400">
              1x locked
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
