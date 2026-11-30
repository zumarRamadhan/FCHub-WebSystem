import * as React from "react";

/**
 * Watermark logo Firdaus Collection statis di latar belakang halaman owner dan penjahit.
 * - Satu elemen fixed (z-index: 0, pointer-events: none, aria-hidden="true") di tengah viewport.
 * - Dikendalikan penuh oleh CSS `.brand-watermark` serta variabel `--watermark-opacity`,
 *   `--watermark-size`, dan `--watermark-position` di `app/globals.css`.
 * - Tidak dimuat di halaman login, tidak dicetak (@media print), dan tersembunyi pada forced-colors / prefers-contrast: more.
 */
export function BrandWatermark() {
  return <div aria-hidden="true" className="brand-watermark" />;
}
