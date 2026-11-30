import * as React from "react";
import Image from "next/image";
import { SewingOrnaments } from "@/components/brand/SewingOrnaments";

export interface HeroBannerProps {
  judul: string;
  subjudul: string;
  logo?: string;
  ornamen?: boolean;
}

/**
 * Banner sapaan bermerek Firdaus Collection (Server Component).
 * - Latar lime-500, radius 24px, tinggi ~160px di tablet/desktop.
 * - Area kiri: judul & subjudul dengan kontras tinggi (forest-900).
 * - Area kanan: logo Firdaus Collection dengan dimensi tetap (priority).
 */
export function HeroBanner({
  judul,
  subjudul,
  logo = "/brand/logo-fc.png",
  ornamen = true,
}: HeroBannerProps) {
  return (
    <section
      aria-label="Sapaan"
      className="
        relative overflow-hidden rounded-[24px] bg-lime-500 text-forest-900
        px-6 py-5 sm:px-8 sm:py-6 md:min-h-[160px]
        flex items-center justify-between gap-4 sm:gap-6
        shadow-card
      "
    >
      {/* Layer Ornamen Jahit (z-0, pointer-events-none, aria-hidden) */}
      {ornamen && <SewingOrnaments />}

      {/* Area Teks Kiri (z-10, tidak terpotong di 360px, nama panjang ellipsis) */}
      <div className="relative z-10 min-w-0 flex-1 max-w-[68%] sm:max-w-[60%]">
        <h2 className="flex items-center gap-2 text-[22px] sm:text-[28px] lg:text-[32px] font-bold tracking-tight leading-tight text-forest-900">
          <span className="truncate">{judul}</span>
          <span
            aria-hidden="true"
            className="inline-block shrink-0 origin-[70%_70%] anim-hero-wave"
          >
            👋
          </span>
        </h2>
        <p className="mt-1.5 text-[14px] sm:text-[16px] lg:text-[18px] font-medium text-forest-900/90 leading-snug">
          {subjudul}
        </p>
      </div>

      {/* Area Logo Kanan (z-10, statis, dimensi tetap tanpa layout shift) */}
      {logo && (
        <div className="relative z-10 shrink-0 flex items-center justify-center">
          <Image
            src={logo}
            alt="Firdaus Collection Tas Souvenir"
            width={589}
            height={500}
            priority
            className="h-[76px] sm:h-[116px] md:h-[128px] w-auto object-contain"
          />
        </div>
      )}
    </section>
  );
}
