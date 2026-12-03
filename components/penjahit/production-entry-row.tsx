import * as React from "react";
import { StatusBadge, EntryStatus } from "@/components/ui/status-badge";
import { formatDateId, formatNumber, formatWageCalculation } from "@/lib/format";

export interface ProductionEntryRowItem {
  id: string;
  tanggal_kerja: string;
  nama_proyek: string;
  qty: number;
  qty_disetujui: number | null;
  tarif_snapshot: number;
  status: EntryStatus;
}

interface ProductionEntryRowProps {
  item: ProductionEntryRowItem;
  className?: string;
}

/**
 * Baris riwayat produksi bersama (dipakai di Beranda Penjahit & Halaman Riwayat).
 * Menggunakan grid 2 kolom `minmax(0, 1fr) auto`:
 * - Baris 1: Tanggal (kiri) + StatusBadge (kanan, tidak menyusut)
 * - Baris 2: Nama proyek ellipsis (kiri, min-w-0) + Jumlah pcs besar (kanan)
 * - Baris 3: Rumus upah dengan font utama tabular-nums (boleh membungkus)
 */
export function ProductionEntryRow({ item, className = "" }: ProductionEntryRowProps) {
  const isApproved = item.status === "disetujui";
  const isRejected = item.status === "ditolak";
  const isCorrected =
    isApproved && item.qty_disetujui !== null && item.qty_disetujui !== item.qty;

  const displayQty = isApproved ? item.qty_disetujui || 0 : item.qty;
  const displayTotal = displayQty * item.tarif_snapshot;

  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-1 items-center min-w-0 ${className}`}
    >
      {/* Baris 1: Tanggal tebal di kiri + Badge status di kanan */}
      <span className="text-[13px] font-semibold text-ink leading-snug min-w-0 truncate">
        {formatDateId(item.tanggal_kerja)}
      </span>
      <StatusBadge status={item.status} className="justify-self-end" />

      {/* Baris 2: Nama proyek ellipsis di kiri + Jumlah pcs besar di kanan */}
      <span className="text-[13px] font-medium text-muted leading-snug min-w-0 truncate">
        {item.nama_proyek}
      </span>
      <div className="text-right shrink-0 whitespace-nowrap flex items-baseline gap-1.5 justify-end">
        {isCorrected && (
          <span className="text-[11px] text-muted line-through tabular-nums">
            {formatNumber(item.qty)}
          </span>
        )}
        <span
          className={`text-[15px] font-bold tabular-nums leading-tight ${
            isApproved
              ? "text-positive"
              : isRejected
              ? "text-negative line-through"
              : "text-ink"
          }`}
        >
          {formatNumber(displayQty)} pcs
        </span>
      </div>

      {/* Baris 3: Rumus upah memakai font utama + tabular-nums, boleh membungkus */}
      <div
        className={`col-span-2 min-w-0 text-[12px] font-medium tabular-nums [overflow-wrap:anywhere] leading-snug ${
          isApproved
            ? "text-forest-900"
            : isRejected
            ? "text-muted line-through"
            : "text-muted"
        }`}
      >
        {formatWageCalculation(displayQty, item.tarif_snapshot, displayTotal)}
      </div>
    </div>
  );
}
