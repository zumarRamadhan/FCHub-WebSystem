"use client";

import * as React from "react";
import { X, AlertTriangle, FileSignature } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import { SignaturePad, SignaturePadRef } from "@/components/wage/SignaturePad";
import { completeWageSignatureAction } from "@/app/owner/rekap/actions";

export interface CompleteSignaturePaymentData {
  id: string;
  nama_penjahit: string;
  nomor_referensi: string;
  jumlah: number;
  alasan_tanpa_ttd?: string | null;
}

interface CompleteSignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  payment: CompleteSignaturePaymentData | null;
}

export function CompleteSignatureModal({
  isOpen,
  onClose,
  onSuccess,
  payment,
}: CompleteSignatureModalProps) {
  const [isSigValid, setIsSigValid] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const sigPadRef = React.useRef<SignaturePadRef | null>(null);

  React.useEffect(() => {
    setIsSigValid(false);
    setErrorMsg(null);
    if (sigPadRef.current) {
      sigPadRef.current.clear();
    }
  }, [payment?.id, isOpen]);

  if (!isOpen || !payment) return null;

  const handleSubmit = async () => {
    if (!sigPadRef.current || !isSigValid) {
      setErrorMsg("Silakan bubuhkan tanda tangan yang sah.");
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const sigData = await sigPadRef.current.getSignatureData();
      if (!sigData) {
        setErrorMsg("Gagal memproses tanda tangan. Coba ulangi.");
        setIsSubmitting(false);
        return;
      }

      const formData = new FormData();
      formData.append("paymentId", payment.id);
      formData.append("signature", sigData.blob, "signature.png");
      formData.append("signatureSha256", sigData.sha256);

      const res = await completeWageSignatureAction(formData);

      setIsSubmitting(false);
      if (res.success) {
        onSuccess();
        onClose();
      } else {
        setErrorMsg(res.error || "Gagal melengkapi tanda tangan.");
      }
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
      <div className="relative w-full max-w-lg bg-white rounded-[20px] shadow-2xl border border-line p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            <FileSignature className="w-5 h-5 text-forest-900" />
            <h3 className="text-[16px] font-bold text-ink">Lengkapi Tanda Tangan</h3>
          </div>
          <button
            onClick={onClose}
            className="text-muted hover:text-ink p-1 rounded-full"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 bg-surface-muted rounded-[14px] border border-line text-[13px] space-y-1">
          <div className="flex justify-between">
            <span className="text-muted">Penjahit:</span>
            <strong className="text-ink">{payment.nama_penjahit}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">No. Referensi:</span>
            <span className="font-mono font-medium text-ink">{payment.nomor_referensi}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Total Upah:</span>
            <strong className="font-mono text-forest-900 font-bold">
              {formatRupiah(payment.jumlah)}
            </strong>
          </div>
          {payment.alasan_tanpa_ttd && (
            <div className="pt-1 text-[11px] text-amber-800">
              Alasan sebelumnya: &ldquo;{payment.alasan_tanpa_ttd}&rdquo;
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="block text-[12px] font-semibold text-muted uppercase tracking-wider">
            Bubuhkan Tanda Tangan Penerima Sekarang:
          </label>
          <SignaturePad
            ref={sigPadRef}
            onValidityChange={setIsSigValid}
            disabled={isSubmitting}
          />
        </div>

        {errorMsg && (
          <div className="p-3 bg-negative/10 border border-negative/20 text-negative rounded-[10px] text-[13px] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-1/2 h-11 min-h-[44px] text-[13px]"
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleSubmit}
            disabled={isSubmitting || !isSigValid}
            className="w-1/2 h-11 min-h-[44px] text-[13px] font-bold"
          >
            {isSubmitting ? "Menyimpan..." : "Simpan Tanda Tangan"}
          </Button>
        </div>
      </div>
    </div>
  );
}
