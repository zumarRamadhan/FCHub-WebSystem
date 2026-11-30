"use server";

import { revalidatePath } from "next/cache";
import crypto from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { requireOwnerSession } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";
import { getTodayJakarta } from "@/lib/dates";
import { formatInternalEmail } from "@/lib/auth";

function revalidateWagePaths() {
  revalidatePath("/owner/rekap");
  revalidatePath("/owner/dashboard");
  revalidatePath("/owner/approval");
  revalidatePath("/owner/penjahit");
  revalidatePath("/penjahit/beranda");
  revalidatePath("/penjahit/riwayat");
}

// In-Memory Rate Limiter untuk Verifikasi PIN Owner (Keluar Kiosk Tablet)
// Batas: Maksimal 5 percobaan gagal per 15 menit per user owner.
interface RateLimitEntry {
  count: number;
  lockedUntil: number;
}
const pinAttemptMap = new Map<string, RateLimitEntry>();

// PNG Magic Bytes Signature (8 bytes)
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * 1. Serah Terima Upah Tunai dengan Tanda Tangan (Tablet Owner)
 * Aturan Bisnis #22: Atomik bersama tanda terima, validasi PNG, SHA-256, dan pembersihan berkas yatim bila gagal.
 */
export async function submitWageSignatureAction(formData: FormData) {
  let uploadedFilePath: string | null = null;
  let supabaseClient: ReturnType<typeof createClient> | null = null;

  try {
    await requireOwnerSession();
    supabaseClient = createClient();

    const signatureFile = formData.get("signature") as File | null;
    const clientSha256 = (formData.get("signatureSha256") as string | null)?.trim() || "";
    const userId = (formData.get("userId") as string | null)?.trim() || "";
    const weekStartDate = (formData.get("weekStartDate") as string | null)?.trim() || "";
    const catatan = (formData.get("catatan") as string | null)?.trim() || null;
    const penerimaJenis = ((formData.get("penerimaJenis") as string | null) || "sendiri") as
      | "sendiri"
      | "diwakilkan";
    const penerimaNama = (formData.get("penerimaNama") as string | null)?.trim() || null;
    const penerimaHubungan = (formData.get("penerimaHubungan") as string | null)?.trim() || null;

    if (!signatureFile || signatureFile.size === 0) {
      return { success: false, error: "Berkas tanda tangan wajib disertakan." };
    }

    if (!userId || !weekStartDate) {
      return { success: false, error: "Identitas penjahit dan periode kerja wajib diisi." };
    }

    if (penerimaJenis === "diwakilkan") {
      if (!penerimaNama || penerimaNama.length === 0) {
        return { success: false, error: "Nama perwakilan penerima upah wajib diisi." };
      }
      if (!penerimaHubungan || penerimaHubungan.length === 0) {
        return { success: false, error: "Hubungan keluarga/kerabat perwakilan wajib diisi." };
      }
    }

    // 1. Validasi Berkas PNG & Ukuran (maksimal 1 MB)
    if (signatureFile.size > 1048576) {
      return { success: false, error: "Ukuran berkas tanda tangan melebihi batas maksimal 1 MB." };
    }

    const fileBuffer = Buffer.from(await signatureFile.arrayBuffer());
    if (fileBuffer.length < 8 || !fileBuffer.subarray(0, 8).equals(PNG_MAGIC)) {
      return { success: false, error: "Format berkas tidak valid. Harus gambar PNG asli." };
    }

    // 2. Verifikasi Hash SHA-256 Server-side
    const serverSha256 = crypto.createHash("sha256").update(fileBuffer).digest("hex");
    if (clientSha256 && clientSha256.toLowerCase() !== serverSha256.toLowerCase()) {
      return { success: false, error: "Integritas berkas tidak valid (SHA-256 tidak cocok)." };
    }

    // 3. Simpan ke Bucket wage-signatures dengan Nama Acak (UUID)
    const randomFileName = `${crypto.randomUUID()}.png`;
    uploadedFilePath = randomFileName;

    const { error: uploadError } = await supabaseClient.storage
      .from("wage-signatures")
      .upload(randomFileName, fileBuffer, {
        contentType: "image/png",
        upsert: false,
      });

    if (uploadError) {
      return {
        success: false,
        error: `Gagal menyimpan tanda tangan ke sistem penyimpanan: ${uploadError.message}`,
      };
    }

    // 4. Panggil Fungsi Atomik Database
    const { data, error: rpcError } = await supabaseClient.rpc("pay_wage_with_signature", {
      p_user_id: userId,
      p_periode_mulai: weekStartDate,
      p_tanda_tangan_path: randomFileName,
      p_tanda_tangan_sha256: serverSha256,
      p_catatan: catatan,
      p_penerima_jenis: penerimaJenis,
      p_penerima_nama: penerimaNama,
      p_penerima_hubungan: penerimaHubungan,
    });

    if (rpcError) {
      // Pembersihan Berkas Yatim bila transaksi database gagal
      if (uploadedFilePath && supabaseClient) {
        await supabaseClient.storage.from("wage-signatures").remove([uploadedFilePath]);
      }
      return { success: false, error: rpcError.message };
    }

    revalidateWagePaths();
    return {
      success: true,
      data,
      refNumber: (data as { nomor_referensi?: string })?.nomor_referensi,
    };
  } catch (err: unknown) {
    // Pembersihan berkas yatim jika exception terjadi
    if (uploadedFilePath && supabaseClient) {
      try {
        await supabaseClient.storage.from("wage-signatures").remove([uploadedFilePath]);
      } catch {
        // Abaikan error cleanup
      }
    }
    const message = err instanceof Error ? err.message : "Gagal memproses serah terima upah.";
    return { success: false, error: message };
  }
}

/**
 * 2. Pembayaran Upah Tunai Tanpa Tanda Tangan (Dengan Alasan Wajib)
 * Aturan Bisnis #22c: Wajib alasan minimal 10 karakter.
 */
export async function payWageWithoutSignatureAction(params: {
  userId: string;
  weekStartDate: string;
  alasan: string;
  catatan?: string;
  penerimaJenis?: "sendiri" | "diwakilkan";
  penerimaNama?: string;
  penerimaHubungan?: string;
}) {
  try {
    await requireOwnerSession();
    const cleanAlasan = (params.alasan || "").trim();

    if (cleanAlasan.length < 10) {
      return {
        success: false,
        error: "Alasan pembayaran tanpa tanda tangan wajib diisi minimal 10 karakter.",
      };
    }

    if (params.penerimaJenis === "diwakilkan") {
      if (!params.penerimaNama || params.penerimaNama.trim().length === 0) {
        return { success: false, error: "Nama perwakilan penerima wajib diisi." };
      }
      if (!params.penerimaHubungan || params.penerimaHubungan.trim().length === 0) {
        return { success: false, error: "Hubungan keluarga/kerabat perwakilan wajib diisi." };
      }
    }

    const supabase = createClient();
    const { data, error } = await supabase.rpc("pay_wage_without_signature", {
      p_user_id: params.userId,
      p_periode_mulai: params.weekStartDate,
      p_alasan: cleanAlasan,
      p_catatan: params.catatan ? params.catatan.trim() : null,
      p_penerima_jenis: params.penerimaJenis || "sendiri",
      p_penerima_nama: params.penerimaNama ? params.penerimaNama.trim() : null,
      p_penerima_hubungan: params.penerimaHubungan ? params.penerimaHubungan.trim() : null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidateWagePaths();
    return {
      success: true,
      data,
      refNumber: (data as { nomor_referensi?: string })?.nomor_referensi,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Gagal mencatat pembayaran tanpa tanda tangan.";
    return { success: false, error: message };
  }
}

/**
 * 3. Melengkapi Tanda Tangan pada Pembayaran yang Sudah Ada
 * Aturan Bisnis #22c: Melengkapi tanda tangan untuk pembayaran berstatus 'tanpa_tanda_tangan'.
 */
export async function completeWageSignatureAction(formData: FormData) {
  let uploadedFilePath: string | null = null;
  let supabaseClient: ReturnType<typeof createClient> | null = null;

  try {
    await requireOwnerSession();
    supabaseClient = createClient();

    const paymentId = (formData.get("paymentId") as string | null)?.trim() || "";
    const signatureFile = formData.get("signature") as File | null;
    const clientSha256 = (formData.get("signatureSha256") as string | null)?.trim() || "";

    if (!paymentId) {
      return { success: false, error: "ID pembayaran wajib disertakan." };
    }

    if (!signatureFile || signatureFile.size === 0) {
      return { success: false, error: "Berkas tanda tangan wajib disertakan." };
    }

    if (signatureFile.size > 1048576) {
      return { success: false, error: "Ukuran berkas tanda tangan melebihi batas 1 MB." };
    }

    const fileBuffer = Buffer.from(await signatureFile.arrayBuffer());
    if (fileBuffer.length < 8 || !fileBuffer.subarray(0, 8).equals(PNG_MAGIC)) {
      return { success: false, error: "Format berkas tidak valid. Harus gambar PNG asli." };
    }

    const serverSha256 = crypto.createHash("sha256").update(fileBuffer).digest("hex");
    if (clientSha256 && clientSha256.toLowerCase() !== serverSha256.toLowerCase()) {
      return { success: false, error: "Integritas berkas tidak valid." };
    }

    const randomFileName = `${crypto.randomUUID()}.png`;
    uploadedFilePath = randomFileName;

    const { error: uploadError } = await supabaseClient.storage
      .from("wage-signatures")
      .upload(randomFileName, fileBuffer, {
        contentType: "image/png",
        upsert: false,
      });

    if (uploadError) {
      return { success: false, error: `Gagal mengunggah tanda tangan: ${uploadError.message}` };
    }

    const { data, error: rpcError } = await supabaseClient.rpc("complete_wage_signature", {
      p_payment_id: paymentId,
      p_tanda_tangan_path: randomFileName,
      p_tanda_tangan_sha256: serverSha256,
    });

    if (rpcError) {
      if (uploadedFilePath && supabaseClient) {
        await supabaseClient.storage.from("wage-signatures").remove([uploadedFilePath]);
      }
      return { success: false, error: rpcError.message };
    }

    revalidateWagePaths();
    return { success: true, data };
  } catch (err: unknown) {
    if (uploadedFilePath && supabaseClient) {
      try {
        await supabaseClient.storage.from("wage-signatures").remove([uploadedFilePath]);
      } catch {
        // Abaikan error cleanup
      }
    }
    const message = err instanceof Error ? err.message : "Gagal melengkapi tanda tangan.";
    return { success: false, error: message };
  }
}

/**
 * 4. Mencatat Keberatan / Perselisihan Upah (Tanpa Membayar)
 * Aturan Bisnis #22h: Mencatat event audit 'dipersoalkan'.
 */
export async function recordWageDisputeAction(params: {
  userId: string;
  weekStartDate: string;
  catatan: string;
}) {
  try {
    await requireOwnerSession();
    const cleanCatatan = (params.catatan || "").trim();

    if (cleanCatatan.length === 0) {
      return { success: false, error: "Catatan keberatan penjahit wajib diisi." };
    }

    const supabase = createClient();
    const { error } = await supabase.rpc("record_wage_dispute", {
      p_user_id: params.userId,
      p_periode_mulai: params.weekStartDate,
      p_catatan: cleanCatatan,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidateWagePaths();
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Gagal mencatat perselisihan upah.";
    return { success: false, error: message };
  }
}

/**
 * 5. Verifikasi PIN Owner untuk Keluar dari Layar Serah Terima Kiosk
 * Menggunakan klien Supabase terpisah (tanpa menyimpan sesi) dengan batas 5 percobaan per 15 menit.
 */
export async function verifyOwnerPinAction(pin: string) {
  try {
    const owner = await requireOwnerSession();
    const cleanPin = pin.trim();

    if (!cleanPin || cleanPin.length !== 6 || !/^\d{6}$/.test(cleanPin)) {
      return { success: false, error: "PIN harus 6 digit angka." };
    }

    const now = Date.now();
    const rateLimit = pinAttemptMap.get(owner.id);

    if (rateLimit) {
      if (rateLimit.lockedUntil > now) {
        const remainingMinutes = Math.ceil((rateLimit.lockedUntil - now) / 60000);
        return {
          success: false,
          error: `Terlalu banyak percobaan PIN salah. Silakan coba lagi dalam ${remainingMinutes} menit.`,
        };
      }
      if (rateLimit.lockedUntil <= now && rateLimit.count >= 5) {
        // Reset bila waktu kunci sudah lewat
        pinAttemptMap.delete(owner.id);
      }
    }

    // Klien standalone tanpa mengotori cookie / sesi saat ini
    const standaloneClient = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const email = formatInternalEmail(owner.username);
    const { error } = await standaloneClient.auth.signInWithPassword({
      email,
      password: cleanPin,
    });

    if (error) {
      const currentEntry = pinAttemptMap.get(owner.id) || { count: 0, lockedUntil: 0 };
      const newCount = currentEntry.count + 1;
      const lockedUntil = newCount >= 5 ? now + 15 * 60 * 1000 : 0;
      pinAttemptMap.set(owner.id, { count: newCount, lockedUntil });

      const sisa = Math.max(0, 5 - newCount);
      const sisaInfo = sisa > 0 ? ` (Sisa percobaan: ${sisa})` : " (Terkunci 15 menit)";
      return { success: false, error: `PIN owner salah.${sisaInfo}` };
    }

    // Reset percobaan bila berhasil
    pinAttemptMap.delete(owner.id);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Gagal memverifikasi PIN.";
    return { success: false, error: message };
  }
}

/**
 * 6. Mengambil Signed URL Tanda Tangan Berumur Pendek (60 Detik)
 * Khusus owner untuk keperluan cetak atau pratinjau bukti tanda terima.
 */
export async function getWageSignatureSignedUrlAction(path: string) {
  try {
    await requireOwnerSession();
    const cleanPath = (path || "").trim();

    if (!cleanPath) {
      return { success: false, error: "Path tanda tangan tidak valid." };
    }

    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from("wage-signatures")
      .createSignedUrl(cleanPath, 60);

    if (error || !data?.signedUrl) {
      return { success: false, error: error?.message || "Gagal membuat URL tanda tangan." };
    }

    return { success: true, signedUrl: data.signedUrl };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Gagal mengambil berkas tanda tangan.";
    return { success: false, error: message };
  }
}

/**
 * 7. Membatalkan Catatan Pembayaran Upah (Hanya Tanpa Tanda Tangan)
 * Aturan Bisnis #22e: Pembayaran bertanda tangan sah ditolak oleh database.
 */
export async function cancelWagePaymentAction(params: {
  paymentId: string;
  alasan: string;
}) {
  try {
    await requireOwnerSession();
    const cleanAlasan = params.alasan ? params.alasan.trim() : "";

    if (cleanAlasan.length === 0) {
      return { success: false, error: "Alasan pembatalan pembayaran wajib diisi." };
    }

    const supabase = createClient();
    const { data, error } = await supabase.rpc("cancel_wage_payment", {
      p_payment_id: params.paymentId,
      p_alasan: cleanAlasan,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidateWagePaths();
    return { success: true, data };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Gagal membatalkan catatan pembayaran.";
    return { success: false, error: message };
  }
}

/**
 * 8. Mendapatkan Rentang Tanggal Data Upah yang Tersedia
 */
export async function getWagePeriodOptionsAction() {
  try {
    await requireOwnerSession();
    const supabase = createClient();

    const { data, error } = await supabase.rpc("get_wage_period_options");
    if (!error && data && data.length > 0) {
      return {
        success: true,
        data: {
          minDate: data[0].min_date as string,
          maxDate: data[0].max_date as string,
        },
      };
    }

    const { data: entries } = await supabase
      .from("production_entries")
      .select("tanggal_kerja")
      .eq("status", "disetujui")
      .order("tanggal_kerja", { ascending: true })
      .limit(1);

    const { data: entriesDesc } = await supabase
      .from("production_entries")
      .select("tanggal_kerja")
      .eq("status", "disetujui")
      .order("tanggal_kerja", { ascending: false })
      .limit(1);

    const today = getTodayJakarta();
    return {
      success: true,
      data: {
        minDate: entries?.[0]?.tanggal_kerja || today,
        maxDate: entriesDesc?.[0]?.tanggal_kerja || today,
      },
    };
  } catch {
    const today = getTodayJakarta();
    return {
      success: true,
      data: { minDate: today, maxDate: today },
    };
  }
}

/**
 * 9. Mendapatkan Laporan Pengeluaran Upah Periode Bebas (Bulan s.d. Tahun)
 */
export async function getWageReportAction(params: {
  mulai: string;
  selesai: string;
  projectId?: string;
}) {
  try {
    await requireOwnerSession();
    const supabase = createClient();

    const cleanProject =
      params.projectId && params.projectId !== "all" ? params.projectId : null;

    const { data, error } = await supabase.rpc("get_wage_report", {
      p_mulai: params.mulai,
      p_selesai: params.selesai,
      p_project: cleanProject,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Gagal memuat laporan pengeluaran upah.";
    return { success: false, error: message };
  }
}

/**
 * 10. Mengambil Batas Awal (Senin) dan Akhir (Minggu) dari Database Postgres
 */
export async function getWeekRangeFromDbAction(targetDate: string): Promise<{
  success: boolean;
  startDate: string;
  endDate: string;
}> {
  try {
    await requireOwnerSession();
    const supabase = createClient();
    const [{ data: startDate }, { data: endDate }] = await Promise.all([
      supabase.rpc("get_week_start", { p_date: targetDate }),
      supabase.rpc("get_week_end", { p_date: targetDate }),
    ]);

    if (!startDate || !endDate) {
      return { success: false, startDate: targetDate, endDate: targetDate };
    }

    return {
      success: true,
      startDate: String(startDate),
      endDate: String(endDate),
    };
  } catch {
    return { success: false, startDate: targetDate, endDate: targetDate };
  }
}
