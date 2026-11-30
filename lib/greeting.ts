/**
 * lib/greeting.ts
 * Satu sumber logika sapaan berdasarkan waktu Asia/Jakarta (dapat dipakai owner dan penjahit).
 */

export type GreetingPeriod = "pagi" | "siang" | "sore" | "malam";

export interface GreetingResult {
  period: GreetingPeriod;
  periodLabel: string;
  greeting: string;
  title: string;
  subtitle: string;
}

const GREETING_MAP: Record<
  GreetingPeriod,
  { greeting: string; periodLabel: string; subtitle: string }
> = {
  pagi: {
    greeting: "Selamat Pagi",
    periodLabel: "Pagi Hari",
    subtitle: "Yuk cek progres produksi harian",
  },
  siang: {
    greeting: "Selamat Siang",
    periodLabel: "Siang Hari",
    subtitle: "Yuk cek progres produksi harian",
  },
  sore: {
    greeting: "Selamat Sore",
    periodLabel: "Sore Hari",
    subtitle: "Yuk periksa approval sebelum hari berakhir",
  },
  malam: {
    greeting: "Selamat Malam",
    periodLabel: "Malam Hari",
    subtitle: "Yuk tutup hari dengan melihat ringkasan produksi",
  },
};

/**
 * Mengambil jam saat ini (0-23) pada zona waktu Asia/Jakarta.
 */
function getJakartaHour(date: Date = new Date()): number {
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    hour: "numeric",
    hour12: false,
  }).format(date);
  const parsed = Number.parseInt(formatted, 10);
  return Number.isNaN(parsed) ? 8 : parsed % 24;
}

/**
 * Menentukan periode sapaan dari jam Asia/Jakarta:
 * - 04.00 - 09.59: pagi
 * - 10.00 - 14.59: siang
 * - 15.00 - 17.59: sore
 * - 18.00 - 03.59: malam
 */
export function resolveGreetingPeriod(hour: number): GreetingPeriod {
  if (hour >= 4 && hour < 10) return "pagi";
  if (hour >= 10 && hour < 15) return "siang";
  if (hour >= 15 && hour < 18) return "sore";
  return "malam";
}

function isValidGreetingPeriod(val?: string | null): val is GreetingPeriod {
  return val === "pagi" || val === "siang" || val === "sore" || val === "malam";
}

/**
 * Menghasilkan judul dan subjudul sapaan deterministik menurut waktu Asia/Jakarta.
 * Override `?sapaan=pagi|siang|sore|malam` hanya aktif di luar produksi untuk pengujian.
 */
export function getGreetingByTime(options?: {
  name?: string | null;
  override?: string | null;
  now?: Date;
}): GreetingResult {
  const cleanName = options?.name?.trim() || "Owner";
  const allowOverride = process.env.NODE_ENV !== "production";
  const normalizedOverride = options?.override?.trim().toLowerCase();

  const period: GreetingPeriod =
    allowOverride && isValidGreetingPeriod(normalizedOverride)
      ? normalizedOverride
      : resolveGreetingPeriod(getJakartaHour(options?.now));

  const { greeting, periodLabel, subtitle } = GREETING_MAP[period];

  return {
    period,
    periodLabel,
    greeting,
    title: `${greeting}, ${cleanName}!`,
    subtitle,
  };
}
