"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
  /** Set false untuk dialog yang mengubah/menghapus data agar ketuk di luar tidak menutup paksa */
  closeOnBackdropClick?: boolean;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Dialog terpusat bersama untuk seluruh ukuran layar (mobile & desktop).
 * - Selalu tampil di tengah layar (`flex items-center justify-center`).
 * - Lebar `min(calc(100vw - 32px), 420px)` di HP dan hingga `max-w-lg` di desktop, radius 24px.
 * - `max-height: calc(100dvh - 32px)` dengan gulir internal (`overflow-y-auto overscroll-contain`).
 * - Mengunci gulir halaman di belakang, memerangkap fokus (focus trap), Esc menutup, dan memulihkan fokus.
 * - Menggulir kolom yang fokus ke dalam tampilan saat papan ketik virtual HP muncul.
 */
export function Dialog({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  className,
  closeOnBackdropClick = true,
}: DialogProps) {
  const titleId = React.useId();
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Fokuskan ke kartu modal atau elemen interaktif pertama
    const raf = requestAnimationFrame(() => {
      const card = cardRef.current;
      if (!card) return;
      const firstFocusable = card.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      if (firstFocusable) {
        firstFocusable.focus();
      } else {
        card.focus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab" && cardRef.current) {
        const focusables = Array.from(
          cardRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === "function") {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  // Pastikan input/kolom yang fokus tetap terlihat saat keyboard virtual muncul di HP
  const handleFocusIn = (e: React.FocusEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const tag = target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      setTimeout(() => {
        target.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }, 150);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      style={{
        paddingTop: "max(16px, env(safe-area-inset-top))",
        paddingBottom: "max(16px, env(safe-area-inset-bottom))",
        paddingLeft: "max(16px, env(safe-area-inset-left))",
        paddingRight: "max(16px, env(safe-area-inset-right))",
      }}
      className="fixed inset-0 z-50 flex items-center justify-center"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-ink/45 backdrop-blur-sm anim-modal-backdrop"
        onClick={closeOnBackdropClick ? onClose : undefined}
        aria-hidden="true"
      />

      {/* Kartu Modal Tengah */}
      <div
        ref={cardRef}
        tabIndex={-1}
        onFocus={handleFocusIn}
        className={cn(
          "relative z-10 w-[min(calc(100vw-32px),420px)] sm:w-full sm:max-w-lg",
          "bg-surface rounded-[24px] shadow-2xl border border-line/60",
          "max-h-[calc(100dvh-32px)] overflow-y-auto overscroll-contain",
          "p-5 sm:p-6 outline-none anim-modal-card",
          className
        )}
      >
        {/* Header Modal */}
        <div className="flex items-start justify-between gap-3 pb-4 mb-4 border-b border-line/60">
          <div className="min-w-0 flex-1">
            <h3
              id={titleId}
              className="text-[18px] font-semibold text-ink leading-snug [overflow-wrap:anywhere]"
            >
              {title}
            </h3>
            {subtitle && (
              <p className="text-[13px] text-muted mt-0.5 leading-normal [overflow-wrap:anywhere]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-full bg-surface-muted hover:bg-line text-muted hover:text-ink flex items-center justify-center transition active:scale-95 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Body */}
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
