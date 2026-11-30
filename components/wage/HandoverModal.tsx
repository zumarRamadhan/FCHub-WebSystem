"use client";

import * as React from "react";
import {
  CheckCircle2,
  Lock,
  AlertTriangle,
  UserCheck,
  Users,
  X,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah, formatDateId, formatTarifPerPcs } from "@/lib/format";
import { SignaturePad, SignaturePadRef } from "@/components/wage/SignaturePad";
import {
  submitWageSignatureAction,
  payWageWithoutSignatureAction,
  recordWageDisputeAction,
  verifyOwnerPinAction,
} from "@/app/owner/rekap/actions";

export interface HandoverTailorItem {
  user_id: string;
  nama_penjahit: string;
  username_penjahit: string;
  week_start: string;
  week_end: string;
  sisa: number;
  total_pcs_saat_ini: number;
  upah_saat_ini: number;
  rincian?: Array<{
    nama_proyek: string;
    tarif_snapshot: number;
    total_pcs: number;
    subtotal: number;
  }>;
}

interface HandoverModalProps {
  isOpen: boolean;
  tailorQueue: HandoverTailorItem[];
  currentIndex: number;
  onClose: () => void;
  onSuccess: (updatedTailorId: string, refNumber?: string) => void;
  onNavigateNext: () => void;
}

export function HandoverModal({
  isOpen,
  tailorQueue,
  currentIndex,
  onClose,
  onSuccess,
  onNavigateNext,
}: HandoverModalProps) {
  const currentTailor = tailorQueue[currentIndex] || null;

  // State Form Tanda Terima
  const [penerimaJenis, setPenerimaJenis] = React.useState<"sendiri" | "diwakilkan">("sendiri");
  const [penerimaNama, setPenerimaNama] = React.useState("");
  const [penerimaHubungan, setPenerimaHubungan] = React.useState("");
  const [catatan, setCatatan] = React.useState("");
  const [isSigValid, setIsSigValid] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // State Layar "Terima Kasih" Pasca Berhasil
  const [completedInfo, setCompletedInfo] = React.useState<{
    nama: string;
    jumlah: number;
    refNumber: string;
  } | null>(null);

  // State Dialog PIN Owner (Keluar Kiosk)
  const [isPinModalOpen, setIsPinModalOpen] = React.useState(false);
  const [ownerPin, setOwnerPin] = React.useState("");
  const [pinError, setPinError] = React.useState<string | null>(null);
  const [isVerifyingPin, setIsVerifyingPin] = React.useState(false);

  // State Dialog Bayar Tanpa Tanda Tangan
  const [isNoSigModalOpen, setIsNoSigModalOpen] = React.useState(false);
  const [noSigReason, setNoSigReason] = React.useState("");
  const [isSubmittingNoSig, setIsSubmittingNoSig] = React.useState(false);

  // State Dialog Keberatan Upah
  const [isDisputeModalOpen, setIsDisputeModalOpen] = React.useState(false);
  const [disputeNotes, setDisputeNotes] = React.useState("");
  const [isSubmittingDispute, setIsSubmittingDispute] = React.useState(false);

  const sigPadRef = React.useRef<SignaturePadRef | null>(null);

  // Reset form saat penjahit berganti
  React.useEffect(() => {
    setPenerimaJenis("sendiri");
    setPenerimaNama("");
    setPenerimaHubungan("");
    setCatatan("");
    setIsSigValid(false);
    setErrorMessage(null);
    setCompletedInfo(null);
    if (sigPadRef.current) {
      sigPadRef.current.clear();
    }
  }, [currentIndex, currentTailor?.user_id]);

  if (!isOpen || !currentTailor) return null;

  // Handle Simpan Serah Terima dengan Tanda Tangan
  const handleSubmitReceipt = async () => {
    if (!sigPadRef.current || !isSigValid) {
      setErrorMessage("Silakan bubuhkan tanda tangan yang sah di kotak tanda tangan.");
      return;
    }

    if (penerimaJenis === "diwakilkan") {
      if (!penerimaNama.trim()) {
        setErrorMessage("Nama perwakilan penerima wajib diisi.");
        return;
      }
      if (!penerimaHubungan.trim()) {
        setErrorMessage("Hubungan perwakilan wajib diisi (misal: Istri, Anak, Saudara).");
        return;
      }
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const sigData = await sigPadRef.current.getSignatureData();
      if (!sigData) {
        setErrorMessage("Gagal memproses gambar tanda tangan. Coba ulangi tanda tangan.");
        setIsSubmitting(false);
        return;
      }

      const formData = new FormData();
      formData.append("signature", sigData.blob, "signature.png");
      formData.append("signatureSha256", sigData.sha256);
      formData.append("userId", currentTailor.user_id);
      formData.append("weekStartDate", currentTailor.week_start);
      if (catatan.trim()) formData.append("catatan", catatan.trim());
      formData.append("penerimaJenis", penerimaJenis);
      if (penerimaJenis === "diwakilkan") {
        formData.append("penerimaNama", penerimaNama.trim());
        formData.append("penerimaHubungan", penerimaHubungan.trim());
      }

      const res = await submitWageSignatureAction(formData);

      if (!res.success) {
        setErrorMessage(res.error || "Gagal menyimpan serah terima upah.");
        setIsSubmitting(false);
        return;
      }

      // Tampilkan layar "Terima Kasih"
      const ref = res.refNumber || "UPH-BARU";
      setCompletedInfo({
        nama: currentTailor.nama_penjahit,
        jumlah: currentTailor.sisa,
        refNumber: ref,
      });

      setIsSubmitting(false);
      onSuccess(currentTailor.user_id, ref);
    } catch {
      setErrorMessage("Terjadi kesalahan jaringan saat menyimpan serah terima.");
      setIsSubmitting(false);
    }
  };

  // Handle Bayar Tanpa Tanda Tangan
  const handleConfirmNoSig = async () => {
    const cleanReason = noSigReason.trim();
    if (cleanReason.length < 10) {
      alert("Alasan wajib diisi minimal 10 karakter.");
      return;
    }

    setIsSubmittingNoSig(true);
    const res = await payWageWithoutSignatureAction({
      userId: currentTailor.user_id,
      weekStartDate: currentTailor.week_start,
      alasan: cleanReason,
      catatan: catatan.trim() || undefined,
      penerimaJenis,
      penerimaNama: penerimaJenis === "diwakilkan" ? penerimaNama.trim() : undefined,
      penerimaHubungan: penerimaJenis === "diwakilkan" ? penerimaHubungan.trim() : undefined,
    });

    setIsSubmittingNoSig(false);
    if (res.success) {
      setIsNoSigModalOpen(false);
      const ref = res.refNumber || "UPH-BARU";
      setCompletedInfo({
        nama: currentTailor.nama_penjahit,
        jumlah: currentTailor.sisa,
        refNumber: ref,
      });
      onSuccess(currentTailor.user_id, ref);
    } else {
      alert(res.error || "Gagal mencatat pembayaran tanpa tanda tangan.");
    }
  };

  // Handle Keberatan Upah (Record Dispute)
  const handleConfirmDispute = async () => {
    const cleanNotes = disputeNotes.trim();
    if (!cleanNotes) {
      alert("Catatan keberatan penjahit wajib diisi.");
      return;
    }

    setIsSubmittingDispute(true);
    const res = await recordWageDisputeAction({
      userId: currentTailor.user_id,
      weekStartDate: currentTailor.week_start,
      catatan: cleanNotes,
    });

    setIsSubmittingDispute(false);
    if (res.success) {
      alert(`Keberatan penjahit ${currentTailor.nama_penjahit} telah dicatat ke log audit.`);
      setIsDisputeModalOpen(false);
      // Pindah ke penjahit berikutnya bila ada
      if (currentIndex < tailorQueue.length - 1) {
        onNavigateNext();
      } else {
        onClose();
      }
    } else {
      alert(res.error || "Gagal mencatat keberatan upah.");
    }
  };

  // Handle Verifikasi PIN Owner untuk Keluar
  const handleVerifyPinToExit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setIsVerifyingPin(true);

    const res = await verifyOwnerPinAction(ownerPin);
    setIsVerifyingPin(false);

    if (res.success) {
      setIsPinModalOpen(false);
      setOwnerPin("");
      onClose();
    } else {
      setPinError(res.error || "PIN owner salah.");
    }
  };

  const hasNext = currentIndex < tailorQueue.length - 1;

  return (
    <div className="fixed inset-0 z-50 bg-surface flex flex-col overflow-y-auto select-none print:hidden">
      {/* 1. Header Kiosk Serah Terima */}
      <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md border-b border-line px-4 sm:px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-forest-900 text-lime-400 flex items-center justify-center font-bold text-[14px]">
            FC
          </div>
          <div>
            <h1 className="text-[16px] font-bold text-ink leading-tight">
              Serah Terima Upah Tunai
            </h1>
            <p className="text-[12px] text-muted">
              Antrean {currentIndex + 1} dari {tailorQueue.length} penjahit
            </p>
          </div>
        </div>

        {/* Tombol Keluar dengan Proteksi PIN Owner */}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setIsPinModalOpen(true)}
          className="h-10 min-h-[44px] px-3.5 text-[13px] border-line font-medium"
        >
          <Lock className="w-4 h-4 mr-1.5 text-muted" />
          Keluar ke Dashboard
        </Button>
      </header>

      {/* 2. Isi Layar: Tampilan Terima Kasih (Setelah Berhasil) ATAU Layar Penandatanganan */}
      {completedInfo ? (
        <main className="flex-1 max-w-lg w-full mx-auto p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="w-12 h-12 stroke-[2.2]" />
          </div>

          <div className="space-y-2">
            <span className="text-[12px] font-mono font-bold text-muted bg-surface-muted px-3 py-1 rounded-full border border-line">
              No. Ref: {completedInfo.refNumber}
            </span>
            <h2 className="text-[24px] font-extrabold text-ink">
              Terima Kasih, {completedInfo.nama}!
            </h2>
            <p className="text-[14px] text-muted max-w-sm mx-auto">
              Tanda terima penyerahan uang tunai sebesar{" "}
              <strong className="text-forest-900 font-bold">
                {formatRupiah(completedInfo.jumlah)}
              </strong>{" "}
              telah resmi tercatat ke dalam sistem.
            </p>
          </div>

          <div className="w-full pt-4 space-y-3">
            {hasNext ? (
              <Button
                type="button"
                variant="primary"
                onClick={onNavigateNext}
                className="w-full h-14 min-h-[48px] text-[15px] font-semibold shadow-md"
              >
                <span>Lanjut ke Penjahit Berikutnya</span>
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            ) : (
              <div className="p-4 bg-lime-50 rounded-card border border-lime-200 text-forest-900 text-[13px] font-medium">
                Seluruh antrean pembayaran penjahit untuk minggu ini telah selesai!
              </div>
            )}

            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsPinModalOpen(true)}
              className="w-full h-12 min-h-[44px] text-[13px]"
            >
              <Lock className="w-4 h-4 mr-1.5 text-muted" />
              Selesai & Keluar ke Dashboard
            </Button>
          </div>
        </main>
      ) : (
        <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 space-y-6">
          {/* Kartu Ringkasan Penjahit & Nominal Hak Upah */}
          <section className="bg-white rounded-[20px] p-5 sm:p-6 border border-line shadow-card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-line">
              <div>
                <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
                  Penjahit Penerima
                </span>
                <h2 className="text-[20px] font-extrabold text-ink">
                  {currentTailor.nama_penjahit}
                </h2>
                <span className="text-[12px] text-muted font-mono">
                  Periode: {formatDateId(currentTailor.week_start)} s.d.{" "}
                  {formatDateId(currentTailor.week_end)}
                </span>
              </div>

              <div className="sm:text-right bg-emerald-50 sm:bg-transparent p-3 sm:p-0 rounded-[12px] border sm:border-none border-emerald-200">
                <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
                  Total Upah Tunai
                </span>
                <span className="text-[26px] font-black text-forest-900 tracking-tight font-mono">
                  {formatRupiah(currentTailor.sisa)}
                </span>
              </div>
            </div>

            {/* Rincian Per Proyek */}
            {currentTailor.rincian && currentTailor.rincian.length > 0 && (
              <div className="text-[12px] space-y-1.5 pt-1">
                <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
                  Rincian Perhitungan Pcs & Tarif:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {currentTailor.rincian.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 bg-surface-muted rounded-[10px] border border-line/60 flex items-center justify-between"
                    >
                      <span className="font-medium text-ink truncate mr-2">
                        {item.nama_proyek}
                      </span>
                      <span className="font-mono text-muted text-[11px] shrink-0">
                        {item.total_pcs} pcs × {formatTarifPerPcs(item.tarif_snapshot)} ={" "}
                        <strong className="text-ink">{formatRupiah(item.subtotal)}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Pernyataan Sah & Pilihan Penerima */}
          <section className="bg-white rounded-[20px] p-5 sm:p-6 border border-line shadow-card space-y-5">
            <div className="p-3.5 bg-forest-900/5 rounded-[14px] border border-forest-900/10 text-forest-900 text-[13px] font-medium leading-relaxed">
              &ldquo;Saya menyatakan telah menerima uang tunai sebesar{" "}
              <strong>{formatRupiah(currentTailor.sisa)}</strong> untuk hasil kerja periode{" "}
              {formatDateId(currentTailor.week_start)} s.d.{" "}
              {formatDateId(currentTailor.week_end)}.&rdquo;
            </div>

            {/* Opsi Siapa yang Mengambil Uang */}
            <div className="space-y-3">
              <label className="block text-[12px] font-semibold text-muted uppercase tracking-wider">
                Penerima Uang Tunai:
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPenerimaJenis("sendiri")}
                  className={`h-12 min-h-[48px] rounded-[14px] border-2 font-medium text-[13px] flex items-center justify-center gap-2 transition-all ${
                    penerimaJenis === "sendiri"
                      ? "border-forest-900 bg-forest-900 text-white shadow-sm"
                      : "border-line bg-surface text-ink hover:bg-surface-muted"
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Penjahit Sendiri</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPenerimaJenis("diwakilkan")}
                  className={`h-12 min-h-[48px] rounded-[14px] border-2 font-medium text-[13px] flex items-center justify-center gap-2 transition-all ${
                    penerimaJenis === "diwakilkan"
                      ? "border-forest-900 bg-forest-900 text-white shadow-sm"
                      : "border-line bg-surface text-ink hover:bg-surface-muted"
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Diwakilkan Orang Lain</span>
                </button>
              </div>

              {/* Form Tambahan Bila Diwakilkan */}
              {penerimaJenis === "diwakilkan" && (
                <div className="p-4 bg-surface-muted rounded-[14px] border border-line space-y-3 animate-in fade-in duration-200">
                  <div>
                    <label className="block text-[11px] font-semibold text-muted mb-1">
                      Nama Lengkap Perwakilan <span className="text-negative">*</span>
                    </label>
                    <input
                      type="text"
                      value={penerimaNama}
                      onChange={(e) => setPenerimaNama(e.target.value)}
                      placeholder="Contoh: Siti Aminah"
                      className="w-full h-11 px-3.5 bg-white border border-line rounded-[10px] text-[13px] text-ink focus:outline-none focus:border-forest-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-muted mb-1">
                      Hubungan dengan Penjahit <span className="text-negative">*</span>
                    </label>
                    <input
                      type="text"
                      value={penerimaHubungan}
                      onChange={(e) => setPenerimaHubungan(e.target.value)}
                      placeholder="Contoh: Istri / Suami / Anak / Saudara"
                      className="w-full h-11 px-3.5 bg-white border border-line rounded-[10px] text-[13px] text-ink focus:outline-none focus:border-forest-900"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Kotak Tanda Tangan Digital */}
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-muted uppercase tracking-wider">
                Tanda Tangan Tanda Terima:
              </label>
              <SignaturePad
                ref={sigPadRef}
                onValidityChange={setIsSigValid}
                disabled={isSubmitting}
              />
            </div>

            {/* Catatan Opsional */}
            <div>
              <label className="block text-[11px] font-semibold text-muted mb-1 uppercase tracking-wider">
                Catatan Serah Terima (Opsional):
              </label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Catatan bila ada titipan atau keterangan lain..."
                className="w-full h-11 px-3.5 bg-surface-muted border border-line rounded-[12px] text-[13px] text-ink focus:outline-none focus:border-forest-900"
              />
            </div>

            {/* Pesan Kesalahan */}
            {errorMessage && (
              <div className="p-3 bg-negative/10 border border-negative/20 text-negative rounded-[12px] text-[13px] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Tombol Simpan Tanda Terima Utama */}
            <div className="pt-2">
              <Button
                type="button"
                variant="primary"
                onClick={handleSubmitReceipt}
                disabled={isSubmitting || !isSigValid}
                className="w-full h-14 min-h-[48px] text-[15px] font-bold shadow-md"
              >
                {isSubmitting ? "Menyimpan Tanda Terima..." : "Simpan Tanda Terima Upah"}
              </Button>
            </div>

            {/* Opsi Khusus (Tidak Menonjol) di Bagian Bawah */}
            <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <button
                type="button"
                onClick={() => setIsDisputeModalOpen(true)}
                className="text-amber-700 hover:text-amber-800 underline font-medium p-1"
              >
                Penjahit keberatan dengan jumlah upah?
              </button>

              <button
                type="button"
                onClick={() => setIsNoSigModalOpen(true)}
                className="text-muted hover:text-ink underline font-medium p-1"
              >
                Bayar tanpa tanda tangan
              </button>
            </div>
          </section>
        </main>
      )}

      {/* 3. MODAL VERIFIKASI PIN OWNER (UNTUK KELUAR KE DASHBOARD) */}
      {isPinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/70 backdrop-blur-sm">
          <div className="bg-white rounded-[20px] max-w-sm w-full p-6 shadow-2xl border border-line space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-forest-900" />
                <h3 className="text-[16px] font-bold text-ink">Verifikasi PIN Owner</h3>
              </div>
              <button
                onClick={() => {
                  setIsPinModalOpen(false);
                  setOwnerPin("");
                  setPinError(null);
                }}
                className="text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-[13px] text-muted leading-relaxed">
              Masukkan 6 digit PIN Owner untuk menutup layar serah terima dan kembali ke dashboard.
            </p>

            <form onSubmit={handleVerifyPinToExit} className="space-y-4">
              <input
                type="password"
                maxLength={6}
                inputMode="numeric"
                autoFocus
                value={ownerPin}
                onChange={(e) => setOwnerPin(e.target.value.replace(/\D/g, ""))}
                placeholder="••••••"
                className="w-full h-13 text-center tracking-[0.5em] text-[24px] font-mono font-bold bg-surface-muted border border-line rounded-[14px] focus:outline-none focus:border-forest-900"
              />

              {pinError && (
                <div className="p-2.5 bg-negative/10 border border-negative/20 text-negative text-[12px] rounded-[10px] text-center">
                  {pinError}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-1/2 h-11 min-h-[44px] text-[13px]"
                  onClick={() => {
                    setIsPinModalOpen(false);
                    setOwnerPin("");
                    setPinError(null);
                  }}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isVerifyingPin || ownerPin.length !== 6}
                  className="w-1/2 h-11 min-h-[44px] text-[13px]"
                >
                  {isVerifyingPin ? "Memeriksa..." : "Verifikasi"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. MODAL BAYAR TANPA TANDA TANGAN */}
      {isNoSigModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/70 backdrop-blur-sm">
          <div className="bg-white rounded-[20px] max-w-md w-full p-6 shadow-2xl border border-line space-y-4">
            <h3 className="text-[16px] font-bold text-ink">Bayar Tanpa Tanda Tangan</h3>
            <p className="text-[13px] text-muted leading-relaxed">
              Pembayaran tanpa tanda tangan wajib disertai alasan yang jelas (minimal 10 karakter).
              Tanda tangan dapat dilengkapi di kemudian hari.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-muted mb-1">
                  Alasan Tidak Bertanda Tangan <span className="text-negative">*</span>
                </label>
                <textarea
                  rows={3}
                  value={noSigReason}
                  onChange={(e) => setNoSigReason(e.target.value)}
                  placeholder="Contoh: Layar tablet basah / penjahit terburu-buru ada kendala darurat..."
                  className="w-full p-3 bg-surface-muted border border-line rounded-[12px] text-[13px] text-ink focus:outline-none focus:border-forest-900"
                />
                <span className="text-[11px] text-muted">
                  Minimal 10 karakter (saat ini: {noSigReason.trim().length} karakter)
                </span>
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-1/2 h-11 min-h-[44px] text-[13px]"
                  onClick={() => setIsNoSigModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={isSubmittingNoSig || noSigReason.trim().length < 10}
                  onClick={handleConfirmNoSig}
                  className="w-1/2 h-11 min-h-[44px] text-[13px]"
                >
                  {isSubmittingNoSig ? "Menyimpan..." : "Simpan Pembayaran"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL PENJAHIT KEBERATAN (RECORD DISPUTE) */}
      {isDisputeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/70 backdrop-blur-sm">
          <div className="bg-white rounded-[20px] max-w-md w-full p-6 shadow-2xl border border-line space-y-4">
            <h3 className="text-[16px] font-bold text-amber-900 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-700" />
              Catat Keberatan Upah Penjahit
            </h3>
            <p className="text-[13px] text-muted leading-relaxed">
              Bila penjahit merasa ada selisih pcs atau tarif, uang tunai{" "}
              <strong>tidak diserahkan</strong> dulu. Catatan keberatan akan direkam ke log audit
              untuk dicek ulang bersama.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-muted mb-1">
                  Rincian Keberatan Penjahit <span className="text-negative">*</span>
                </label>
                <textarea
                  rows={3}
                  value={disputeNotes}
                  onChange={(e) => setDisputeNotes(e.target.value)}
                  placeholder="Contoh: Penjahit merasa hari Kamis membuat 150 pcs tas tote bukan 100 pcs..."
                  className="w-full p-3 bg-surface-muted border border-line rounded-[12px] text-[13px] text-ink focus:outline-none focus:border-forest-900"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-1/2 h-11 min-h-[44px] text-[13px]"
                  onClick={() => setIsDisputeModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={isSubmittingDispute || !disputeNotes.trim()}
                  onClick={handleConfirmDispute}
                  className="w-1/2 h-11 min-h-[44px] text-[13px] bg-amber-700 hover:bg-amber-800 text-white"
                >
                  {isSubmittingDispute ? "Merekam..." : "Rekam Keberatan"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
