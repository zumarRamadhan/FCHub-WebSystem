"use client";

import * as React from "react";
import Image from "next/image";
import { Download, Loader2, X, ShieldCheck, AlertCircle, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah, formatDateId, formatTarifPerPcs } from "@/lib/format";
import { getWageSignatureSignedUrlAction } from "@/app/owner/rekap/actions";
import { WageReceiptStatus, WageRecipientType } from "@/lib/types/database";
import { buildReceiptPdfFilename, generateReceiptPdfBlob } from "@/lib/pdf-receipt";

export interface ReceiptSlipData {
  nomor_referensi: string;
  nama_penjahit: string;
  periode_mulai: string;
  periode_selesai: string;
  total_pcs: number;
  jumlah: number;
  rincian: Array<{
    nama_proyek: string;
    tarif_snapshot: number;
    total_pcs: number;
    subtotal: number;
  }>;
  status_penerimaan: WageReceiptStatus;
  diterima_pada?: string | null;
  penerima_jenis?: WageRecipientType | null;
  penerima_nama?: string | null;
  penerima_hubungan?: string | null;
  tanda_tangan_path?: string | null;
  alasan_tanpa_ttd?: string | null;
  bukti_sha256?: string | null;
  dibayar_oleh_nama?: string | null;
}

interface ReceiptSlipModalProps {
  data: ReceiptSlipData | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ReceiptSlipModal({ data, isOpen, onClose }: ReceiptSlipModalProps) {
  const [signatureUrl, setSignatureUrl] = React.useState<string | null>(null);
  const [isLoadingSig, setIsLoadingSig] = React.useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = React.useState(false);
  const [pdfError, setPdfError] = React.useState<string | null>(null);

  // Ambil data dalam format standar
  const slip = React.useMemo(() => {
    if (!data) return null;
    return {
      nomor_referensi: data.nomor_referensi || "-",
      nama_penjahit: data.nama_penjahit || "Penjahit",
      periode_mulai: data.periode_mulai,
      periode_selesai: data.periode_selesai,
      total_pcs: data.total_pcs,
      jumlah: data.jumlah,
      rincian: Array.isArray(data.rincian) ? data.rincian : [],
      status_penerimaan: data.status_penerimaan || "tanpa_tanda_tangan",
      diterima_pada: data.diterima_pada || null,
      penerima_jenis: data.penerima_jenis || "sendiri",
      penerima_nama: data.penerima_nama || null,
      penerima_hubungan: data.penerima_hubungan || null,
      tanda_tangan_path: data.tanda_tangan_path || null,
      alasan_tanpa_ttd: data.alasan_tanpa_ttd || null,
      bukti_sha256: data.bukti_sha256 || null,
      dibayar_oleh_nama: data.dibayar_oleh_nama || "Owner",
    };
  }, [data]);

  // Muat signed URL tanda tangan berumur pendek bila ada berkas tanda tangan
  React.useEffect(() => {
    let isMounted = true;
    if (isOpen && slip?.tanda_tangan_path) {
      setIsLoadingSig(true);
      getWageSignatureSignedUrlAction(slip.tanda_tangan_path).then((res) => {
        if (isMounted) {
          setIsLoadingSig(false);
          if (res.success && res.signedUrl) {
            setSignatureUrl(res.signedUrl);
          }
        }
      });
    } else {
      setSignatureUrl(null);
    }
    return () => {
      isMounted = false;
    };
  }, [isOpen, slip?.tanda_tangan_path]);

  // Reset error PDF saat modal dibuka/ditutup
  React.useEffect(() => {
    if (isOpen) {
      setPdfError(null);
      setIsDownloadingPdf(false);
    }
  }, [isOpen, data?.nomor_referensi]);

  if (!isOpen || !slip) return null;

  const handleDownloadPdf = async () => {
    if (isDownloadingPdf) return;
    setPdfError(null);
    setIsDownloadingPdf(true);

    try {
      const pdfBlob = await generateReceiptPdfBlob(slip, {
        logoUrl: "/brand/logo-fc.png",
        signatureUrl,
      });

      const filename = buildReceiptPdfFilename(slip.nama_penjahit, slip.nomor_referensi);
      const blobUrl = URL.createObjectURL(pdfBlob);

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal membuat file PDF slip upah. Silakan coba lagi.";
      setPdfError(msg);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const shortHash = slip.bukti_sha256 ? slip.bukti_sha256.substring(0, 8).toUpperCase() : "-";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-ink/60 backdrop-blur-sm">
      <div className="relative w-full max-w-xl bg-white rounded-[20px] shadow-2xl border border-line flex flex-col max-h-[92vh]">
        {/* Header Modal */}
        <div className="flex items-center justify-between gap-3 p-4 border-b border-line">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-5 h-5 text-forest-900 shrink-0" />
            <h3 className="text-[15px] sm:text-[16px] font-semibold text-ink truncate">
              Bukti Penerimaan Upah Tunai
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleDownloadPdf}
              disabled={isDownloadingPdf || isLoadingSig}
              className="min-h-[44px] px-4 text-[13px] bg-forest-900 text-white hover:bg-forest-800"
            >
              {isDownloadingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin shrink-0" />
                  <span>Mengunduh...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 mr-1.5 shrink-0" />
                  <span>Unduh File PDF</span>
                </>
              )}
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-full hover:bg-surface-muted text-ink/70 hover:text-ink transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
              aria-label="Tutup modal bukti upah"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Pesan Error Pembuatan PDF */}
        {pdfError && (
          <div
            role="alert"
            className="mx-4 mt-3 p-3 rounded-[12px] bg-negative/10 border border-negative/25 text-negative text-[12.5px] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{pdfError}</span>
          </div>
        )}

        {/* Isi Dokumen Slip Tanda Terima */}
        <div id="printable-receipt" className="p-5 sm:p-8 space-y-5 overflow-y-auto text-ink">
          {/* Header Surat Bukti dengan Logo Firdaus Collection */}
          <div className="pb-4 border-b-2 border-forest-900">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 text-center sm:text-left">
              <Image
                src="/brand/logo-fc.png"
                alt="Logo Firdaus Collection"
                width={589}
                height={500}
                priority
                className="h-14 w-auto object-contain shrink-0"
              />
              <div>
                <h2 className="text-[19px] sm:text-[21px] font-black uppercase tracking-wider text-forest-900 leading-tight">
                  FIRDAUS COLLECTION
                </h2>
                <p className="text-[12px] text-[#4B554E] tracking-wide mt-0.5">
                  Konveksi Tas Kain &amp; Produksi Borongan
                </p>
              </div>
            </div>
            <div className="text-center mt-3">
              <h3 className="text-[13.5px] sm:text-[14px] font-bold text-ink uppercase tracking-wide">
                Tanda Terima Pembayaran Upah Tunai
              </h3>
              <span className="inline-block mt-1.5 font-mono text-[12px] font-bold px-2.5 py-0.5 rounded bg-surface-muted border border-line text-ink tabular-nums">
                No. Ref: {slip.nomor_referensi}
              </span>
            </div>
          </div>

          {/* Informasi Penerima & Periode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[13px] bg-surface-muted/60 p-4 rounded-[12px] border border-line/60">
            <div>
              <span className="text-[11px] font-semibold uppercase text-muted block">Nama Penjahit</span>
              <strong className="text-[15px] text-ink">{slip.nama_penjahit}</strong>
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase text-muted block">Periode Kerja</span>
              <span className="font-medium text-ink">
                {formatDateId(slip.periode_mulai)} s.d. {formatDateId(slip.periode_selesai)}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase text-muted block">Waktu Serah Terima</span>
              <span className="text-ink">
                {slip.diterima_pada
                  ? new Date(slip.diterima_pada).toLocaleString("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })
                  : "-"}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase text-muted block">Status Penerima</span>
              <span className="font-medium text-ink">
                {slip.penerima_jenis === "diwakilkan"
                  ? `Diwakilkan: ${slip.penerima_nama} (${slip.penerima_hubungan})`
                  : "Diterima Langsung oleh Penjahit"}
              </span>
            </div>
          </div>

          {/* Tabel Rincian Upah per Proyek */}
          <div className="border border-line rounded-[12px] overflow-x-auto">
            <table className="w-full min-w-[340px] text-[13px] text-left">
              <thead className="bg-surface-muted text-[#5A655D] text-[11px] font-semibold uppercase border-b border-line">
                <tr>
                  <th className="py-2 px-3">Proyek</th>
                  <th className="py-2 px-3 text-right">Hasil Kerja</th>
                  <th className="py-2 px-3 text-right">Tarif</th>
                  <th className="py-2 px-3 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {slip.rincian.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-3 px-3 text-center text-[#5A655D] tabular-nums">
                      Total {slip.total_pcs} pcs
                    </td>
                  </tr>
                ) : (
                  slip.rincian.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 font-medium text-ink">{item.nama_proyek}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{item.total_pcs} pcs</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-[#5A655D]">
                        {formatTarifPerPcs(item.tarif_snapshot)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-ink">
                        {formatRupiah(item.subtotal)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-surface-muted/50 border-t-2 border-line font-bold">
                <tr>
                  <td colSpan={3} className="py-2.5 px-3 text-right text-[13px] text-ink">
                    Total Upah Tunai Diterima:
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[16px] text-forest-900">
                    {formatRupiah(slip.jumlah)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Bagian Tanda Tangan Sah & Verifikasi */}
          <div className="pt-2">
            {slip.status_penerimaan === "tanpa_tanda_tangan" ? (
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-[12px] text-[12px] text-amber-900 flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-semibold">Tanda Terima Tanpa Tanda Tangan</strong>
                  <p className="mt-0.5 text-amber-800">
                    Alasan: &ldquo;{slip.alasan_tanpa_ttd || "Dibayar sebelum fitur tanda terima"}&rdquo;
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-6 pt-4 border-t border-line">
                <div className="text-center">
                  <span className="text-[12px] text-muted block mb-1">Diserahkan oleh,</span>
                  <div className="h-20 flex items-end justify-center pb-2">
                    <strong className="text-[13px] border-b border-ink/40 px-4">
                      {slip.dibayar_oleh_nama}
                    </strong>
                  </div>
                  <span className="text-[11px] text-muted">Owner / Kasir Konveksi</span>
                </div>

                <div className="text-center">
                  <span className="text-[12px] text-muted block mb-1">Diterima oleh,</span>
                  <div className="h-20 flex items-center justify-center">
                    {isLoadingSig ? (
                      <span className="text-[11px] text-muted">Memuat tanda tangan...</span>
                    ) : signatureUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={signatureUrl}
                        alt="Tanda Tangan Penerima"
                        className="max-h-16 max-w-full object-contain filter contrast-125"
                      />
                    ) : (
                      <span className="text-[11px] text-muted italic">Tanda tangan tersimpan</span>
                    )}
                  </div>
                  <strong className="text-[13px] border-b border-ink/40 px-4 block mx-auto max-w-[180px] truncate">
                    {slip.penerima_jenis === "diwakilkan"
                      ? slip.penerima_nama
                      : slip.nama_penjahit}
                  </strong>
                  <span className="text-[11px] text-muted">
                    {slip.penerima_jenis === "diwakilkan"
                      ? `Perwakilan (${slip.penerima_hubungan})`
                      : "Penjahit"}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Footer Validasi Tamper-Proof */}
          <div className="pt-3 border-t border-dashed border-line flex items-center justify-between text-[10px] text-muted font-mono">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-forest-900" />
              <span>Verifikasi SHA-256: [{shortHash}]</span>
            </div>
            <span>FCHub Konveksi — Firdaus Collection</span>
          </div>
        </div>
      </div>
    </div>
  );
}
