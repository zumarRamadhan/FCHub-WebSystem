"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, History, Plus, X } from "lucide-react";
import { Mascot } from "./Mascot";
import { MascotPose } from "@/lib/mascot";
import { Button } from "@/components/ui/button";

export interface SubmissionCelebrationData {
  isFullCelebration: boolean;
  pose: MascotPose;
  headline: string;
  pesan: string;
}

export interface SubmissionCelebrationModalProps {
  data: SubmissionCelebrationData | null;
  isOpen: boolean;
  onClose: () => void;
  onInputAgain: () => void;
}

export function SubmissionCelebrationModal({
  data,
  isOpen,
  onClose,
  onInputAgain,
}: SubmissionCelebrationModalProps) {
  // Timer auto dismiss (~3.5 detik untuk full, ~2.5 detik untuk compact)
  React.useEffect(() => {
    if (!isOpen || !data) return;

    const duration = data.isFullCelebration ? 3500 : 2500;
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [isOpen, data, onClose]);

  // Kunci gulir belakang & Esc menutup untuk perayaan penuh
  React.useEffect(() => {
    if (!isOpen || !data?.isFullCelebration) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, data?.isFullCelebration, onClose]);

  if (!isOpen || !data) return null;

  // VARIAN 1: PERAYAAN PENUH (Modal Tengah Layar di semua ukuran layar)
  if (data.isFullCelebration) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebration-title"
        style={{
          paddingTop: "max(16px, env(safe-area-inset-top))",
          paddingBottom: "max(16px, env(safe-area-inset-bottom))",
          paddingLeft: "max(16px, env(safe-area-inset-left))",
          paddingRight: "max(16px, env(safe-area-inset-right))",
        }}
        className="fixed inset-0 z-50 flex items-center justify-center"
        onClick={onClose}
      >
        <div
          className="fixed inset-0 bg-ink/45 backdrop-blur-sm anim-modal-backdrop"
          aria-hidden="true"
        />

        <div
          className="relative z-10 w-[min(calc(100vw-32px),420px)] bg-surface rounded-[24px] border border-line shadow-2xl p-6 sm:p-7 max-h-[calc(100dvh-32px)] overflow-y-auto overscroll-contain anim-modal-card"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Tombol Tutup Silang Pojok Kanan */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup perayaan"
            className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-full bg-surface-muted hover:bg-line/70 flex items-center justify-center text-muted hover:text-ink transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex flex-col items-center text-center min-w-0">
            {/* Maskot Fiko Pose Sesuai Pencapaian (170px) */}
            <div className="my-2">
              <Mascot pose={data.pose} size={170} animate={true} priority={true} />
            </div>

            {/* Headline Perayaan */}
            <h3
              id="celebration-title"
              className="text-[19px] sm:text-[21px] font-bold text-ink mt-2 leading-tight [overflow-wrap:anywhere]"
            >
              {data.headline}
            </h3>

            {/* Pesan Hangat */}
            <p className="text-[13.5px] sm:text-[14px] text-ink/80 mt-1.5 leading-relaxed max-w-sm [overflow-wrap:anywhere]">
              {data.pesan}
            </p>

            {/* Catatan Status Menunggu Owner (Tanpa Nominal Upah) */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-surface-muted border border-line/80 text-[11.5px] font-semibold text-muted mt-3 max-w-full">
              <CheckCircle2 className="w-3.5 h-3.5 text-positive shrink-0" />
              <span>Menunggu persetujuan owner</span>
            </div>

            {/* Tombol Aksi */}
            <div className="grid grid-cols-2 gap-2.5 w-full mt-6">
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  onInputAgain();
                  onClose();
                }}
                className="min-h-[44px] text-[13px] font-semibold"
              >
                <Plus className="w-4 h-4 mr-1.5 shrink-0" />
                <span>Input Lagi</span>
              </Button>
              <Link href="/penjahit/riwayat" className="w-full">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full min-h-[44px] text-[13px] font-semibold"
                  onClick={onClose}
                >
                  <History className="w-4 h-4 mr-1.5 shrink-0" />
                  <span>Riwayat</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // VARIAN 2: PERAYAAN KOMPAK (Toast Melayang di atas bottom nav)
  return (
    <div
      className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-50 bg-forest-900 text-white p-3.5 rounded-control shadow-2xl border border-forest-900/40 flex items-center gap-3 anim-modal-card cursor-pointer"
      role="status"
      aria-live="polite"
      onClick={onClose}
    >
      <div className="shrink-0">
        <Mascot pose={data.pose} size={54} animate={true} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[12.5px] font-bold text-lime-400 truncate leading-tight">
          {data.headline}
        </p>
        <p className="text-[11.5px] text-white/90 leading-snug mt-0.5 line-clamp-2">
          {data.pesan}
        </p>
        <span className="text-[10px] text-white/60 block mt-0.5">
          Menunggu persetujuan owner
        </span>
      </div>
    </div>
  );
}
