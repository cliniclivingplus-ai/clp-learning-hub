"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  ArrowLeft, ArrowRight, CheckCircle, FilePdf,
  Rewind, FastForward, ArrowCounterClockwise, X,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import Comet from "@/components/ui/Comet";
import ProgressRing from "@/components/ui/ProgressRing";
import Odometer from "@/components/motion/Odometer";
import DrawCheck from "@/components/motion/DrawCheck";
import CourseCompleteDialog from "@/components/motion/CourseCompleteDialog";

const QuizBlock = dynamic(() => import("@/components/QuizBlock"), { ssr: false });
const AssignmentBlock = dynamic(() => import("@/components/AssignmentBlock"), { ssr: false });

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2];

function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

interface LessonPlayerProps {
  lessonId: string;
  enrollmentId: string;
  patientId: string;
  youtubeVideoId: string | null;
  /** When set, the video comes from Drive through our own route and wins over YouTube. */
  driveFileId: string | null;
  /** An audio-only recording, served the same way. Shown only when there is no video. */
  audioFileId: string | null;
  /** Signed Bunny Stream HLS embed URL. When set, wins over Google Drive & YouTube. */
  bunnyEmbedUrl?: string | null;
  notes: string | null;
  resources: { id: string; url: string; name: string }[];
  isCompleted: boolean;
  initialPositionSeconds?: number;
  prevLesson: { slug: string; title: string } | null;
  nextLesson: { slug: string; title: string } | null;
  courseSlug: string;
  totalLessons: number;
  currentIndex: number;
  quiz: { id: string; title: string; questions: any[]; attempts?: any[] } | null;
  assignment: { id: string; title: string; prompt: string } | null;
  existingSubmission: any | null;
  /** The course is already finished; this is a re-read, not a first pass. */
  isReviewing?: boolean;
  title: string;
  moduleName: string;
  /** The lesson discussion, shown as the last tab. */
  children?: React.ReactNode;
}

declare global {
  interface Window { YT: any; onYouTubeIframeAPIReady: () => void; }
}

export default function LessonPlayer({
  lessonId, enrollmentId, patientId, youtubeVideoId, driveFileId, audioFileId, bunnyEmbedUrl = null, notes, resources,
  isCompleted, initialPositionSeconds = 0,
  prevLesson, nextLesson, courseSlug, totalLessons, currentIndex,
  quiz, assignment, existingSubmission, isReviewing = false,
  title, moduleName, children,
}: LessonPlayerProps) {
  const router = useRouter();
  const playerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const lastSavedServerAtRef = useRef<number>(0);
  const lastSavedSecRef = useRef<number>(0);
  const resumedRef = useRef<boolean>(false);

  const [completed, setCompleted] = useState(isCompleted);
  const [marking, setMarking] = useState(false);
  const [courseDone, setCourseDone] = useState(false);
  const [certificateId, setCertificateId] = useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [resumedAt, setResumedAt] = useState<number | null>(null);
  const [autoNextSeconds, setAutoNextSeconds] = useState<number | null>(null);

  const tabs = [
    ...(notes ? [{ id: "notes", label: "Notes" }] : []),
    ...(resources.length > 0 ? [{ id: "resources", label: "Resources" }] : []),
    ...(quiz && quiz.questions.length > 0 ? [{ id: "quiz", label: "Quiz" }] : []),
    ...(assignment ? [{ id: "assignment", label: "Assignment" }] : []),
    { id: "discussion", label: "Discussion" },
  ];
  const [chosenTab, setChosenTab] = useState<string | null>(null);
  // Lessons differ in what they offer, so a tab picked on the last one may not exist here.
  const activeTab = tabs.some((t) => t.id === chosenTab) ? chosenTab : tabs[0].id;

  const storageKey = `clp-pos:${lessonId}`;
  const hasNativeMedia = Boolean(!bunnyEmbedUrl && (driveFileId || (!youtubeVideoId && audioFileId)));

  // Load persisted playback speed preference
  useEffect(() => {
    try {
      const savedSpeed = Number(localStorage.getItem("clp-playback-rate"));
      if (SPEED_OPTIONS.includes(savedSpeed)) setPlaybackRate(savedSpeed);
    } catch {}
  }, []);

  // Reset per-lesson UI state when navigating between lessons
  useEffect(() => {
    setCompleted(isCompleted);
    setResumedAt(null);
    setAutoNextSeconds(null);
    resumedRef.current = false;
    lastSavedSecRef.current = 0;
  }, [lessonId, isCompleted]);

  useEffect(() => { setChosenTab(null); }, [lessonId]);

  // Apply playbackRate to native <video>/<audio> or YouTube player
  useEffect(() => {
    if (mediaRef.current) {
      mediaRef.current.playbackRate = playbackRate;
    }
    if (playerRef.current?.setPlaybackRate) {
      try { playerRef.current.setPlaybackRate(playbackRate); } catch {}
    }
  }, [playbackRate, lessonId]);

  const getResumePosition = useCallback((): number => {
    let localPos = 0;
    try {
      localPos = Math.floor(Number(localStorage.getItem(storageKey)) || 0);
    } catch {}
    return Math.max(initialPositionSeconds || 0, localPos);
  }, [initialPositionSeconds, storageKey]);

  const persistPosition = useCallback((seconds: number, forceServer = false) => {
    const pos = Math.max(0, Math.floor(seconds));
    try {
      if (pos <= 3) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, String(pos));
    } catch {}

    const now = Date.now();
    if (!forceServer && (now - lastSavedServerAtRef.current < 12000 || Math.abs(pos - lastSavedSecRef.current) < 5)) {
      return;
    }
    lastSavedServerAtRef.current = now;
    lastSavedSecRef.current = pos;

    fetch("/api/progress", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentId, lessonId, positionSeconds: pos }),
      keepalive: true,
    }).catch(() => {});
  }, [enrollmentId, lessonId, storageKey]);

  const handleMarkComplete = useCallback(async () => {
    if (completed || marking) return;
    setMarking(true);
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentId, lessonId }),
    });
    const data = await res.json().catch(() => ({}));
    setCompleted(true);
    setMarking(false);

    // The API marks the enrollment complete and issues the certificate when the
    // last lesson lands, so this is the only moment we can announce it.
    if (!isReviewing && data?.totalLessons > 0 && data.totalCompleted >= data.totalLessons) {
      setCertificateId(data.certificateId ?? null);
      setCourseDone(true);
    }
    router.refresh();
  }, [completed, marking, enrollmentId, lessonId, isReviewing, router]);

  const handleMediaEnded = useCallback(() => {
    persistPosition(0, true);
    handleMarkComplete();
    if (nextLesson) {
      setAutoNextSeconds(5);
    }
  }, [persistPosition, handleMarkComplete, nextLesson]);

  // Auto-next 5-second countdown
  useEffect(() => {
    if (autoNextSeconds === null || !nextLesson) return;
    if (autoNextSeconds <= 0) {
      router.push(`/learn/${courseSlug}/${nextLesson.slug}`);
      return;
    }
    const timer = setTimeout(() => setAutoNextSeconds((s) => (s !== null ? s - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [autoNextSeconds, nextLesson, courseSlug, router]);

  // YouTube player setup with resume & speed
  useEffect(() => {
    if (bunnyEmbedUrl || driveFileId || !youtubeVideoId) return;
    const initPlayer = () => {
      if (!containerRef.current) return;
      const startAt = getResumePosition();
      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId: youtubeVideoId,
        playerVars: { rel: 0, modestbranding: 1, start: startAt > 5 ? startAt : undefined },
        events: {
          onReady: (event: any) => {
            try { event.target.setPlaybackRate(playbackRate); } catch {}
            if (startAt > 5) setResumedAt(startAt);
          },
          onStateChange: (event: any) => {
            if (event.data === window.YT.PlayerState.ENDED) handleMediaEnded();
            if (event.data === window.YT.PlayerState.PAUSED && playerRef.current?.getCurrentTime) {
              persistPosition(playerRef.current.getCurrentTime(), true);
            }
          },
        },
      });
    };
    if (window.YT && window.YT.Player) { initPlayer(); }
    else {
      window.onYouTubeIframeAPIReady = initPlayer;
      if (!document.getElementById("yt-api-script")) {
        const script = document.createElement("script");
        script.id = "yt-api-script"; script.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(script);
      }
    }
    return () => { if (playerRef.current?.destroy) playerRef.current.destroy(); };
  }, [youtubeVideoId, driveFileId, lessonId]);

  // Keyboard shortcuts for native video/audio player
  useEffect(() => {
    if (!hasNativeMedia) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      const el = mediaRef.current;
      if (!el) return;
      if (e.code === "Space" || e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (el.paused) el.play().catch(() => {});
        else el.pause();
      } else if (e.key === "ArrowLeft" || e.key.toLowerCase() === "j") {
        e.preventDefault();
        el.currentTime = Math.max(0, el.currentTime - 10);
      } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "l") {
        e.preventDefault();
        el.currentTime = Math.min(el.duration || el.currentTime + 10, el.currentTime + 10);
      } else if (e.key.toLowerCase() === "m") {
        el.muted = !el.muted;
      } else if (e.key.toLowerCase() === "f" && el instanceof HTMLVideoElement) {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else el.requestFullscreen?.().catch(() => {});
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasNativeMedia]);

  // Save current position when tab hides or unmounts
  useEffect(() => {
    const flush = () => {
      if (mediaRef.current && mediaRef.current.currentTime > 3) {
        persistPosition(mediaRef.current.currentTime, true);
      }
    };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      flush();
    };
  }, [persistPosition]);

  const handleSpeedChange = (speed: number) => {
    setPlaybackRate(speed);
    try { localStorage.setItem("clp-playback-rate", String(speed)); } catch {}
  };

  const handleSkip = (deltaSeconds: number) => {
    const el = mediaRef.current;
    if (el) {
      el.currentTime = Math.max(0, Math.min(el.duration || Infinity, el.currentTime + deltaSeconds));
      return;
    }
    if (playerRef.current?.getCurrentTime && playerRef.current?.seekTo) {
      const next = Math.max(0, playerRef.current.getCurrentTime() + deltaSeconds);
      playerRef.current.seekTo(next, true);
    }
  };

  const handleStartOver = () => {
    setResumedAt(null);
    persistPosition(0, true);
    if (mediaRef.current) {
      mediaRef.current.currentTime = 0;
      mediaRef.current.play().catch(() => {});
    } else if (playerRef.current?.seekTo) {
      playerRef.current.seekTo(0, true);
    }
  };

  const handleLoadedMetadata = () => {
    const el = mediaRef.current;
    if (!el) return;
    el.playbackRate = playbackRate;
    if (resumedRef.current) return;
    resumedRef.current = true;
    const saved = getResumePosition();
    if (saved > 5 && (!el.duration || saved < el.duration - 10)) {
      el.currentTime = saved;
      setResumedAt(saved);
    }
  };

  const handleTimeUpdate = () => {
    const el = mediaRef.current;
    if (!el || el.paused) return;
    if (el.currentTime > 3 && (!el.duration || el.currentTime < el.duration - 5)) {
      persistPosition(el.currentTime, false);
    }
  };

  const handlePause = () => {
    const el = mediaRef.current;
    if (el && el.currentTime > 3) persistPosition(el.currentTime, true);
  };

  const hasAnyMedia = Boolean(!bunnyEmbedUrl && (driveFileId || youtubeVideoId || audioFileId));

  return (
    <div>
      {isReviewing && (
        <div
          className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl mb-4 text-[15px]"
          style={{ background: "var(--success-light)", color: "var(--success)" }}
        >
          <CheckCircle size={16} weight="fill" className="flex-shrink-0" />
          <span>You have completed this course. Revisit any lesson as often as you like.</span>
        </div>
      )}

      {resumedAt !== null && (
        <div
          className="flex items-center justify-between gap-3 px-4 py-2 rounded-xl mb-3 text-[13px]"
          style={{ background: "var(--card-secondary)", border: "1px solid var(--border)", color: "var(--foreground-secondary)" }}
        >
          <span>Resumed where you left off at <strong className="font-mono" style={{ color: "var(--foreground)" }}>{formatTime(resumedAt)}</strong></span>
          <button
            type="button"
            onClick={handleStartOver}
            className="inline-flex items-center gap-1 font-bold hover:underline"
            style={{ color: "var(--primary)" }}
          >
            <ArrowCounterClockwise size={12} weight="bold" /> Start over
          </button>
        </div>
      )}

      {bunnyEmbedUrl ? (
        // Signed Bunny Stream adaptive HLS player (built-in speed, quality, captions, resume)
        <div className="rounded-[20px] overflow-hidden mb-5" style={{ aspectRatio: "16/9", background: "#000" }}>
          <iframe
            key={lessonId}
            src={bunnyEmbedUrl}
            loading="lazy"
            className="w-full h-full border-0"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
            allowFullScreen
          />
        </div>
      ) : driveFileId ? (
        // Served from our own route, which checks the enrollment on every
        // request. controlsList hides the browser's download button - a
        // courtesy, not a control; the route is the actual gate.
        <div className="rounded-[20px] overflow-hidden mb-3" style={{ aspectRatio: "16/9", background: "#000" }}>
          <video
            key={lessonId}
            ref={(el) => { mediaRef.current = el; }}
            src={`/api/lessons/${lessonId}/video`}
            controls
            controlsList="nodownload"
            onContextMenu={(e) => e.preventDefault()}
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={handleTimeUpdate}
            onPause={handlePause}
            onEnded={handleMediaEnded}
            className="w-full h-full"
          />
        </div>
      ) : youtubeVideoId ? (
        <div className="rounded-[20px] overflow-hidden mb-3" style={{ aspectRatio: "16/9", background: "#000" }}>
          <div ref={containerRef} className="w-full h-full" />
        </div>
      ) : audioFileId ? (
        // This lesson is an audio recording rather than a video - same private
        // Drive proxy, just an <audio> element instead of <video>.
        <div className="rounded-2xl mb-3 p-6 flex flex-col items-center justify-center gap-3"
          style={{ background: "var(--card-secondary)", border: "1px solid var(--border)" }}>
          <p className="text-[13px] font-bold uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>Audio Lesson</p>
          <audio
            key={lessonId}
            ref={(el) => { mediaRef.current = el; }}
            src={`/api/lessons/${lessonId}/audio`}
            controls
            controlsList="nodownload"
            onContextMenu={(e) => e.preventDefault()}
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={handleTimeUpdate}
            onPause={handlePause}
            onEnded={handleMediaEnded}
            className="w-full"
          />
        </div>
      ) : null}

      {/* Playback speed & quick-skip control bar */}
      {hasAnyMedia && (
        <div
          className="flex items-center justify-between gap-3 flex-wrap px-3.5 py-2.5 rounded-xl mb-5 text-[13px]"
          style={{ background: "var(--card)", border: "1px solid var(--border)" }}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSkip(-10)}
              className="px-2.5 py-1 rounded-lg border inline-flex items-center gap-1 font-semibold"
              style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}
              title="Rewind 10 seconds (Left Arrow)"
            >
              <Rewind size={12} weight="bold" /> 10s
            </button>
            <button
              type="button"
              onClick={() => handleSkip(10)}
              className="px-2.5 py-1 rounded-lg border inline-flex items-center gap-1 font-semibold"
              style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}
              title="Forward 10 seconds (Right Arrow)"
            >
              10s <FastForward size={12} weight="bold" />
            </button>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            <span className="mr-1" style={{ color: "var(--foreground-muted)" }}>Speed:</span>
            {SPEED_OPTIONS.map((s) => {
              const active = playbackRate === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSpeedChange(s)}
                  className="px-2 py-1 rounded-lg font-mono text-[13px] font-bold transition-colors"
                  style={{
                    background: active ? "var(--primary)" : "var(--card-secondary)",
                    color: active ? "var(--on-primary)" : "var(--foreground-secondary)",
                  }}
                >
                  {s}x
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Auto-next lesson countdown banner */}
      {autoNextSeconds !== null && nextLesson && (
        <div
          className="flex items-center justify-between gap-3 flex-wrap px-4 py-3 rounded-xl mb-5 text-[15px]"
          style={{ background: "var(--primary-light)", color: "var(--primary)" }}
        >
          <span className="flex items-center gap-3.5">
            <ProgressRing pct={(autoNextSeconds / 5) * 100} label={`Next lesson in ${autoNextSeconds} seconds`} size={44} stroke={4}>
              <span className="display text-base leading-none"><Odometer value={autoNextSeconds} /></span>
            </ProgressRing>
            <span>Up next: <strong>{nextLesson.title}</strong></span>
          </span>
          <div className="flex items-center gap-2">
            <Link
              href={`/learn/${courseSlug}/${nextLesson.slug}`}
              className="px-3.5 py-1.5 rounded-lg text-[13px] font-bold text-white primary-gradient"
            >
              Play now
            </Link>
            <button
              type="button"
              onClick={() => setAutoNextSeconds(null)}
              className="p-1.5 rounded-lg"
              aria-label="Cancel auto-advance"
              style={{ color: "var(--primary)" }}
            >
              <X size={14} weight="bold" />
            </button>
          </div>
        </div>
      )}

      <div className="flex items-start justify-between gap-x-8 gap-y-4 flex-wrap mb-5">
        <div className="min-w-0 flex-1 basis-72">
          <p className="text-sm font-medium mb-1" style={{ color: "var(--world-text, var(--primary))" }}>{moduleName}, lesson {currentIndex + 1} of {totalLessons}</p>
          <h1 className="text-3xl md:text-[2.25rem]" style={{ color: "var(--foreground)" }}>{title}</h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {prevLesson && (
            <Link href={`/learn/${courseSlug}/${prevLesson.slug}`} title={prevLesson.title}
              className="px-4 py-2.5 rounded-xl text-[15px] font-extrabold border inline-flex items-center gap-1.5"
              style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}>
              <ArrowLeft size={14} weight="bold" /> Previous
            </Link>
          )}
          {!completed && nextLesson && (
            <Link href={`/learn/${courseSlug}/${nextLesson.slug}`} title={nextLesson.title}
              className="px-4 py-2.5 rounded-xl text-[15px] font-extrabold border inline-flex items-center gap-1.5"
              style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}>
              Next <ArrowRight size={14} weight="bold" />
            </Link>
          )}
          {completed ? (
            <>
              <span className="pop-in inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-[15px] font-extrabold" style={{ background: "var(--success-light)", color: "var(--success)" }}>
                <DrawCheck size={20} /> Completed
              </span>
              <Link href={nextLesson ? `/learn/${courseSlug}/${nextLesson.slug}` : `/learn/${courseSlug}`}
                className="px-6 py-2.5 rounded-xl text-[15px] primary-gradient inline-flex items-center gap-1.5">
                {nextLesson ? "Next lesson" : "Back to course"} <ArrowRight size={14} weight="bold" />
              </Link>
            </>
          ) : (
            <button onClick={handleMarkComplete} disabled={marking}
              className="px-6 py-2.5 rounded-xl text-[15px] primary-gradient inline-flex items-center gap-2.5">
              {marking && <Comet size={17} />}
              {marking ? "Saving" : "Mark as complete"}
            </button>
          )}
        </div>
      </div>

      <div role="tablist" aria-label="Lesson content" className="segment mb-6 max-w-full overflow-x-auto">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-controls={`panel-${t.id}`}
            aria-selected={activeTab === t.id} data-active={activeTab === t.id}
            onClick={() => setChosenTab(t.id)}
            className="!text-sm !px-4 !py-2">
            {t.label}
          </button>
        ))}
      </div>

      {/* Panels are hidden, not unmounted, so half-finished quiz answers and
          drafted comments survive a look at another tab. */}
      {notes && (
        <div role="tabpanel" id="panel-notes" aria-labelledby="tab-notes" hidden={activeTab !== "notes"}>
          <div className="card prose-content text-base leading-relaxed px-6 py-5 sm:px-8 sm:py-7 [&>*]:max-w-[68ch]" style={{ color: "var(--foreground-secondary)" }}
            dangerouslySetInnerHTML={{ __html: notes }} />
        </div>
      )}

      {resources.length > 0 && (
        <div role="tabpanel" id="panel-resources" aria-labelledby="tab-resources" hidden={activeTab !== "resources"}>
          <div className="card-flat overflow-hidden">
            {resources.map((r, i) => (
              <a key={r.id} href={r.url} target="_blank" rel="noopener"
                className={`flex items-center gap-3 px-5 py-4 hover:bg-card-secondary ${i > 0 ? "border-t" : ""}`}
                style={{ borderColor: "var(--border)" }}>
                <FilePdf size={22} weight="fill" className="flex-shrink-0" style={{ color: "var(--primary)" }} />
                <span className="font-semibold">{r.name}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {quiz && quiz.questions.length > 0 && (
        <div role="tabpanel" id="panel-quiz" aria-labelledby="tab-quiz" hidden={activeTab !== "quiz"}>
          <QuizBlock
            quizId={quiz.id}
            title={quiz.title}
            questions={quiz.questions}
            patientId={patientId}
            initialAttempts={quiz.attempts || []}
          />
        </div>
      )}

      {assignment && (
        <div role="tabpanel" id="panel-assignment" aria-labelledby="tab-assignment" hidden={activeTab !== "assignment"}>
          <AssignmentBlock
            assignmentId={assignment.id}
            enrollmentId={enrollmentId}
            title={assignment.title}
            prompt={assignment.prompt}
            existingSubmission={existingSubmission}
          />
        </div>
      )}

      <div role="tabpanel" id="panel-discussion" aria-labelledby="tab-discussion" hidden={activeTab !== "discussion"}>
        {children}
      </div>

      <style>{`
        .prose-content h2 { font-size: 22px; font-weight: 700; margin: 16px 0 8px; color: var(--foreground); }
        .prose-content h3 { font-size: 18px; font-weight: 600; margin: 14px 0 6px; color: var(--foreground); }
        .prose-content p { margin: 6px 0; }
        .prose-content ul { padding-left: 20px; list-style-type: disc; margin: 8px 0; }
        .prose-content ol { padding-left: 20px; list-style-type: decimal; margin: 8px 0; }
        .prose-content li { margin: 4px 0; }
        .prose-content strong { font-weight: 700; color: var(--foreground); }
        .prose-content a { color: var(--accent-blue); text-decoration: underline; }
        .prose-content em { font-style: italic; }
        .prose-content hr { border: none; border-top: 1px solid var(--border); margin: 16px 0; }
      `}</style>
      <CourseCompleteDialog
        open={courseDone}
        certificateId={certificateId}
        courseSlug={courseSlug}
        onClose={() => setCourseDone(false)}
      />
    </div>
  );
}
