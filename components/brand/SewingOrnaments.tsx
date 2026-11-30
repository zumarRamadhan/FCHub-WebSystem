import * as React from "react";

/**
 * Ornamen SVG & CSS bertema jahit untuk HeroBanner.
 * - Hanya SVG inline & CSS (< 8 KB), tanpa gambar raster tambahan.
 * - aria-hidden="true" dan pointer-events-none di bawah layer teks & logo (z-0).
 * - Sekitar 55% area kiri dibiarkan bersih dari elemen jelas agar teks selalu terbaca.
 * - Hanya memakai token warna yang sudah ada: hijau tua (#12331C / forest-900),
 *   lime terang (#CFF993), dan putih transparan.
 */
export function SewingOrnaments() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0 rounded-[24px]"
    >
      {/* 1. Tekstur anyaman kain sangat tipis (opacity ~4.5%) */}
      <div className="hero-fabric-weave absolute inset-0" />

      {/* 2. Dua lingkaran lembut besar sebagian terpotong tepi kartu (kiri bawah & kanan atas) */}
      <div
        className="hidden sm:block absolute -left-12 -bottom-16 w-48 h-48 rounded-full bg-white/[0.16]"
      />
      <div
        className="absolute -right-10 -top-14 w-44 h-44 sm:w-56 sm:h-56 rounded-full bg-[#D9FA9E]/[0.35]"
      />

      {/* 3. Aura tipis di belakang area logo (kanan) */}
      <div
        className="
          absolute right-2 sm:right-6 top-1/2 -translate-y-1/2
          w-28 h-28 sm:w-44 sm:h-44 rounded-full
          bg-[radial-gradient(circle,rgba(255,255,255,0.42)_0%,rgba(217,250,158,0.18)_55%,transparent_75%)]
        "
      />

      {/* 4. SVG Ornamen Jahit (berada di ruang tengah-kanan, >= 55% kiri bebas ornamen jelas) */}
      <svg
        viewBox="0 0 800 180"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full"
      >
        {/* Benang jahitan melengkung putus-putus (tampil di semua ukuran layar) */}
        <path
          d="M 430 128 Q 525 68 625 104 T 698 90"
          stroke="#12331C"
          strokeOpacity="0.22"
          strokeWidth="1.75"
          strokeDasharray="6 10"
          strokeLinecap="round"
        />

        {/* Jarum kecil di ujung kanan garis benang (bergeser sangat halus) */}
        <g className="anim-hero-needle">
          <g transform="translate(698, 90) rotate(-18)">
            <path
              d="M -12 0 L 14 0 L 19 0"
              stroke="#12331C"
              strokeOpacity="0.32"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <ellipse
              cx="-13.5"
              cy="0"
              rx="2.6"
              ry="1.2"
              stroke="#12331C"
              strokeOpacity="0.32"
              strokeWidth="1.2"
            />
          </g>
        </g>

        {/* 3 Kancing kecil di sepanjang garis benang (sembunyi di HP) */}
        <g className="hidden sm:block" stroke="#12331C" strokeOpacity="0.13" strokeWidth="1.3">
          {/* Kancing 1 */}
          <g transform="translate(476, 101)">
            <circle cx="0" cy="0" r="8" />
            <circle cx="-2.2" cy="-2.2" r="0.9" fill="#12331C" fillOpacity="0.13" />
            <circle cx="2.2" cy="-2.2" r="0.9" fill="#12331C" fillOpacity="0.13" />
            <circle cx="-2.2" cy="2.2" r="0.9" fill="#12331C" fillOpacity="0.13" />
            <circle cx="2.2" cy="2.2" r="0.9" fill="#12331C" fillOpacity="0.13" />
          </g>

          {/* Kancing 2 */}
          <g transform="translate(558, 86)">
            <circle cx="0" cy="0" r="6.5" />
            <circle cx="-1.8" cy="0" r="0.8" fill="#12331C" fillOpacity="0.13" />
            <circle cx="1.8" cy="0" r="0.8" fill="#12331C" fillOpacity="0.13" />
          </g>

          {/* Kancing 3 */}
          <g transform="translate(638, 102)">
            <circle cx="0" cy="0" r="7.5" />
            <circle cx="-2" cy="-2" r="0.85" fill="#12331C" fillOpacity="0.13" />
            <circle cx="2" cy="-2" r="0.85" fill="#12331C" fillOpacity="0.13" />
            <circle cx="-2" cy="2" r="0.85" fill="#12331C" fillOpacity="0.13" />
            <circle cx="2" cy="2" r="0.85" fill="#12331C" fillOpacity="0.13" />
          </g>
        </g>

        {/* Tas kecil bergaya garis (outline tipis) di atas tengah */}
        {/* Tas 1: tampil di HP dan desktop */}
        <g
          transform="translate(518, 22) rotate(-10)"
          stroke="#12331C"
          strokeOpacity="0.13"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="0" y="7" width="20" height="22" rx="3" />
          <path d="M 5 7 C 5 1, 15 1, 15 7" />
        </g>

        {/* Tas 2 & 3: hanya di tablet & desktop */}
        <g
          className="hidden sm:block"
          stroke="#12331C"
          strokeOpacity="0.11"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <g transform="translate(464, 34) rotate(12) scale(0.82)">
            <rect x="0" y="7" width="20" height="22" rx="3" />
            <path d="M 5 7 C 5 1, 15 1, 15 7" />
          </g>
          <g transform="translate(585, 28) rotate(8) scale(0.9)">
            <rect x="0" y="7" width="20" height="22" rx="3" />
            <path d="M 5 7 C 5 1, 15 1, 15 7" />
          </g>
        </g>

        {/* 3 Kilau 4-sudut di sekitar area logo (sembunyi di HP) */}
        <g className="hidden sm:block" fill="#FFFFFF">
          <path
            d="M 656 26 L 658.5 32.5 L 665 35 L 658.5 37.5 L 656 44 L 653.5 37.5 L 647 35 L 653.5 32.5 Z"
            className="anim-hero-twinkle"
          />
          <path
            d="M 764 42 L 766 47 L 771 49 L 766 51 L 764 56 L 762 51 L 757 49 L 762 47 Z"
            className="anim-hero-twinkle-delay-1"
          />
          <path
            d="M 662 140 L 664 145 L 669 147 L 664 149 L 662 154 L 660 149 L 655 147 L 660 145 Z"
            className="anim-hero-twinkle-delay-2"
          />
        </g>
      </svg>
    </div>
  );
}
