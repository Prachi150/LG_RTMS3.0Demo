import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

// Centred dialog over the dashboard, always the same size (whatever it lists) so switching views or tabs
// never makes it jump; its content stretches to fill it. Closes on Escape, the × or a click on the
// backdrop; the page behind does not scroll while it is open. `paused` hands Escape to a dialog opened on top (the plan detail drawer).
export default function Modal({
  title,
  subtitle,
  onClose,
  paused = false,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  paused?: boolean;
  children: React.ReactNode;
}) {
  const id = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);

  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, paused]);

  // while a plan opened from this list is showing (paused), this window steps aside so only one window is on screen
  return createPortal(
    <div
      data-rtms-modal=""
      className={`fixed inset-0 z-30 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px] ${paused ? "invisible" : ""}`}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className="flex h-[min(100%,52rem)] w-full max-w-[84rem] flex-col overflow-hidden rounded-2xl bg-[var(--background)] shadow-[0_24px_64px_rgba(15,23,42,0.35)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
          <div className="min-w-0">
            <h2 id={id} className="text-lg font-bold text-slate-900">
              {title}
            </h2>
            {subtitle && <p className="text-[0.875rem] text-slate-500">{subtitle}</p>}
          </div>
          <button
            ref={closeRef}
            onClick={onClose}
            aria-label="Close"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 [&>*]:flex-1">{children}</div>
      </div>
    </div>,
    document.body
  );
}
