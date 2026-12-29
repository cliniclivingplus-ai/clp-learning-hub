"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { WarningCircle, X } from "@phosphor-icons/react";
import DrawCheck from "@/components/motion/DrawCheck";

type ToastTone = "success" | "error";
type Toast = { id: number; tone: ToastTone; text: string };
type ConfirmOptions = { title: string; body?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type ConfirmRequest = ConfirmOptions & { resolve: (ok: boolean) => void };

// Plain functions rather than a hook, so any event handler can call them. The
// one <Feedback /> in the root layout listens.
let pushToast: ((t: Omit<Toast, "id">) => void) | null = null;
let openConfirm: ((r: ConfirmRequest) => void) | null = null;

export const toast = {
  success: (text: string) => pushToast?.({ tone: "success", text }),
  error: (text: string) => pushToast?.({ tone: "error", text }),
};

/** Asks before something that cannot be undone. Resolves to true on yes. */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    if (openConfirm) openConfirm({ ...options, resolve });
    else resolve(window.confirm([options.title, options.body].filter(Boolean).join("\n\n")));
  });
}

const LIFETIME = 5000;

export default function Feedback() {
  const reduce = useReducedMotion();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    pushToast = (t) => setToasts((list) => [{ ...t, id: nextId.current++ }, ...list].slice(0, 4));
    openConfirm = (r) => setRequest(r);
    return () => { pushToast = null; openConfirm = null; };
  }, []);

  // The oldest leaves first. Pointing at the stack holds it still.
  useEffect(() => {
    if (expanded || toasts.length === 0) return;
    const timer = setTimeout(() => setToasts((list) => list.slice(0, -1)), LIFETIME / Math.max(1, toasts.length));
    return () => clearTimeout(timer);
  }, [toasts, expanded]);

  useEffect(() => { if (request) dialogRef.current?.showModal(); }, [request]);

  const answer = (ok: boolean) => {
    request?.resolve(ok);
    dialogRef.current?.close();
    setRequest(null);
  };

  return (
    <>
      <div
        className="print-hidden fixed z-[70] inset-x-4 bottom-28 md:bottom-6 md:left-auto md:right-6 md:w-[22rem] pointer-events-none"
        role="status" aria-live="polite"
        onMouseEnter={() => setExpanded(true)} onMouseLeave={() => setExpanded(false)}
      >
        <AnimatePresence>
          {toasts.map((t, i) => (
            <motion.div
              key={t.id}
              className="card popover absolute bottom-0 inset-x-0 flex items-center gap-3 pl-3 pr-2 h-16 pointer-events-auto"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 60, scale: 0.94 }}
              animate={{ opacity: i > 2 ? 0 : 1, y: expanded ? i * -72 : i * -11, scale: expanded ? 1 : 1 - i * 0.05 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: 80 }}
              transition={reduce ? { duration: 0.1 } : { type: "spring", stiffness: 320, damping: 30 }}
              style={{ zIndex: 10 - i, borderRadius: 20 }}
            >
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${t.tone === "success" ? "success-pill" : "danger-pill"}`}
              >
                {t.tone === "success" ? <DrawCheck size={20} /> : <WarningCircle size={20} weight="fill" />}
              </span>
              <span className="text-sm font-semibold leading-snug line-clamp-2 flex-1">{t.text}</span>
              <button
                type="button" aria-label="Dismiss" className="p-2 rounded-full flex-shrink-0" style={{ color: "var(--foreground-muted)" }}
                onClick={() => setToasts((list) => list.filter((x) => x.id !== t.id))}
              >
                <X size={14} weight="bold" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="confirm-title"
        onCancel={(e) => { e.preventDefault(); answer(false); }}
        onClick={(e) => { if (e.target === e.currentTarget) answer(false); }}
        className="card popover rise m-auto w-[calc(100%-2rem)] max-w-md backdrop:bg-black/50 backdrop:backdrop-blur-[4px]"
        style={{ color: "var(--foreground)" }}
      >
        {request && (
          <div className="p-7">
            <h2 id="confirm-title" className="text-xl">{request.title}</h2>
            {request.body && <p className="mt-2 text-[15px] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>{request.body}</p>}
            <div className="mt-7 flex justify-end gap-2.5">
              <button
                type="button" autoFocus onClick={() => answer(false)}
                className="px-4 py-2.5 rounded-xl text-[15px] font-semibold border" style={{ borderColor: "var(--border)" }}
              >
                {request.cancelLabel ?? "Cancel"}
              </button>
              <button
                type="button" onClick={() => answer(true)}
                className={`px-5 py-2.5 rounded-xl text-[15px] font-semibold ${request.danger === false ? "primary-gradient" : "text-white"}`}
                style={request.danger === false ? undefined : { background: "var(--deep-rose)" }}
              >
                {request.confirmLabel ?? "Delete"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
