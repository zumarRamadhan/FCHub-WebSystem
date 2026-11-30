/**
 * lib/pdf-receipt.ts
 * Utilitas klien untuk membuat berkas PDF (PDF 1.4) Slip Bukti Penerimaan Upah Tunai
 * secara langsung di browser tanpa dependency eksternal tambahan.
 *
 * Menggunakan HTML5 Canvas beresolusi tinggi (2x/A5-A4) untuk merender tipografi
 * tajam, logo Firdaus Collection, tabel rincian upah, dan gambar tanda tangan,
 * lalu membungkusnya ke dalam kontainer PDF 1.4 (/DCTDecode) untuk diunduh langsung.
 */

import { formatDateId, formatRupiah, formatTarifPerPcs } from "@/lib/format";
import type { ReceiptSlipData } from "@/components/wage/ReceiptSlipModal";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuat gambar: ${src}`));
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines.length > 0 ? lines : [text];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Mengonversi buffer gambar JPEG menjadi dokumen PDF 1.4 satu halaman (ukuran A4 portrait 595 x 842 pt).
 */
function buildPdfFromJpeg(
  jpegBytes: Uint8Array,
  imgWidth: number,
  imgHeight: number
): Blob {
  const pageWidthPt = 595.28; // A4 width in pt
  const pageHeightPt = 841.89; // A4 height in pt
  const marginPt = 28;
  const maxDrawW = pageWidthPt - marginPt * 2;
  const drawHeightPt = (imgHeight / imgWidth) * maxDrawW;
  const yPosPt = pageHeightPt - marginPt - drawHeightPt;

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let totalLen = 0;

  const pushStr = (s: string) => {
    const bytes = enc.encode(s);
    chunks.push(bytes);
    totalLen += bytes.length;
  };

  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    totalLen += b.length;
  };

  const startObj = (id: number) => {
    offsets[id] = totalLen;
    pushStr(`${id} 0 obj\n`);
  };

  pushStr("%PDF-1.4\n");

  // 1: Catalog
  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // 2: Pages
  startObj(2);
  pushStr("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // 3: Page
  startObj(3);
  pushStr(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt.toFixed(2)} ${pageHeightPt.toFixed(
      2
    )}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: Image XObject (JPEG /DCTDecode)
  startObj(4);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  // 5: Page Content Stream
  const contentStream = `q\n${maxDrawW.toFixed(2)} 0 0 ${drawHeightPt.toFixed(
    2
  )} ${marginPt.toFixed(2)} ${yPosPt.toFixed(2)} cm\n/Im0 Do\nQ\n`;
  startObj(5);
  pushStr(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  // Cross-reference table
  const xrefOffset = totalLen;
  pushStr("xref\n0 6\n0000000000 65535 f \n");
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const merged = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of chunks) {
    merged.set(chunk, pos);
    pos += chunk.length;
  }

  return new Blob([merged], { type: "application/pdf" });
}

export function buildReceiptPdfFilename(namaPenjahit: string, nomorRef: string): string {
  const safeName = (namaPenjahit || "Penjahit")
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .replace(/\s+/g, "-");
  const safeRef = (nomorRef || "UPH")
    .trim()
    .replace(/[^a-zA-Z0-9-]/g, "");
  return `Slip-Upah-${safeName || "Penjahit"}-${safeRef || "UPH"}.pdf`;
}

/**
 * Merender Slip Bukti Penerimaan Upah ke Canvas resolusi tinggi lalu menghasilkan Blob PDF.
 */
export async function generateReceiptPdfBlob(
  slip: ReceiptSlipData,
  options?: { logoUrl?: string; signatureUrl?: string | null }
): Promise<Blob> {
  const width = 1240;
  const padding = 64;
  const innerW = width - padding * 2;

  // Muat logo dan gambar tanda tangan (jika ada) secara paralel
  const logoSrc = options?.logoUrl || "/brand/logo-fc.png";
  const [logoImg, sigImg] = await Promise.all([
    loadImage(logoSrc).catch(() => null),
    options?.signatureUrl ? loadImage(options.signatureUrl).catch(() => null) : Promise.resolve(null),
  ]);

  // Hitung tinggi dinamis sesuai jumlah baris rincian proyek
  const rows = slip.rincian && slip.rincian.length > 0 ? slip.rincian : [];
  const rowCount = Math.max(1, rows.length);
  const tableHeight = 52 + rowCount * 48 + 58;
  const sigSectionHeight = slip.status_penerimaan === "tanpa_tanda_tangan" ? 130 : 210;
  const height = 160 + 210 + tableHeight + sigSectionHeight + 170;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung pembuatan PDF melalui kanvas.");
  }

  // Latar putih bersih
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  let y = padding;

  // ---------------------------------------------------------------------------
  // 1. HEADER SURAT BUKTI (Logo + Judul Firdaus Collection)
  // ---------------------------------------------------------------------------
  if (logoImg) {
    const logoH = 88;
    const logoW = Math.round((logoImg.width / logoImg.height) * logoH);
    ctx.drawImage(logoImg, padding, y, logoW, logoH);
  }

  const textStartX = logoImg ? padding + Math.round((logoImg.width / logoImg.height) * 88) + 24 : padding;

  ctx.fillStyle = "#12331C"; // forest-900
  ctx.font = "800 32px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("FIRDAUS COLLECTION", textStartX, y + 36);

  ctx.fillStyle = "#4B554E";
  ctx.font = "500 19px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Konveksi Tas Kain & Produksi Borongan", textStartX, y + 66);

  // Badge No Referensi di kanan atas header
  const refLabel = `No. Ref: ${slip.nomor_referensi || "-"}`;
  ctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, monospace";
  const refW = ctx.measureText(refLabel).width + 28;
  drawRoundedRect(ctx, width - padding - refW, y + 12, refW, 40, 10);
  ctx.fillStyle = "#F6F8F3";
  ctx.fill();
  ctx.strokeStyle = "#D5DDD0";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#0F1A12";
  ctx.fillText(refLabel, width - padding - refW + 14, y + 38);

  y += 110;

  // Garis pemisah header hijau tua tebal
  ctx.strokeStyle = "#12331C";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(padding, y);
  ctx.lineTo(width - padding, y);
  ctx.stroke();

  y += 32;

  ctx.fillStyle = "#0F1A12";
  ctx.font = "700 22px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("TANDA TERIMA PEMBAYARAN UPAH TUNAI", padding, y);

  y += 28;

  // ---------------------------------------------------------------------------
  // 2. KOTAK INFORMASI PENJAHIT & PERIODE
  // ---------------------------------------------------------------------------
  drawRoundedRect(ctx, padding, y, innerW, 152, 16);
  ctx.fillStyle = "#F6F8F3";
  ctx.fill();
  ctx.strokeStyle = "#E6EAE3";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const col2X = padding + innerW / 2 + 12;
  const infoPadX = padding + 24;

  // Baris 1 Info
  ctx.fillStyle = "#5A655D";
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillText("NAMA PENJAHIT", infoPadX, y + 32);
  ctx.fillText("PERIODE KERJA", col2X, y + 32);

  ctx.fillStyle = "#0F1A12";
  ctx.font = "700 21px system-ui, sans-serif";
  ctx.fillText(slip.nama_penjahit || "Penjahit", infoPadX, y + 60);
  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillText(
    `${formatDateId(slip.periode_mulai)} s.d. ${formatDateId(slip.periode_selesai)}`,
    col2X,
    y + 60
  );

  // Baris 2 Info
  ctx.fillStyle = "#5A655D";
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillText("WAKTU SERAH TERIMA", infoPadX, y + 102);
  ctx.fillText("STATUS PENERIMA", col2X, y + 102);

  ctx.fillStyle = "#0F1A12";
  ctx.font = "500 18px system-ui, sans-serif";
  const waktuStr = slip.diterima_pada
    ? new Date(slip.diterima_pada).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "-";
  ctx.fillText(waktuStr, infoPadX, y + 130);

  const penerimaText =
    slip.penerima_jenis === "diwakilkan"
      ? `Diwakilkan: ${slip.penerima_nama || "-"} (${slip.penerima_hubungan || "-"})`
      : "Diterima Langsung oleh Penjahit";
  const penerimaLines = wrapText(ctx, penerimaText, innerW / 2 - 36);
  ctx.fillText(penerimaLines[0], col2X, y + 130);

  y += 180;

  // ---------------------------------------------------------------------------
  // 3. TABEL RINCIAN UPAH PER PROYEK
  // ---------------------------------------------------------------------------
  drawRoundedRect(ctx, padding, y, innerW, tableHeight, 16);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#D5DDD0";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header Tabel
  ctx.fillStyle = "#F6F8F3";
  ctx.fillRect(padding + 1, y + 1, innerW - 2, 50);
  ctx.strokeStyle = "#E6EAE3";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padding, y + 52);
  ctx.lineTo(width - padding, y + 52);
  ctx.stroke();

  ctx.fillStyle = "#5A655D";
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillText("PROYEK", padding + 22, y + 32);

  ctx.textAlign = "right";
  ctx.fillText("HASIL KERJA", padding + innerW * 0.62, y + 32);
  ctx.fillText("TARIF", padding + innerW * 0.79, y + 32);
  ctx.fillText("SUBTOTAL", width - padding - 22, y + 32);
  ctx.textAlign = "left";

  let rowY = y + 52;
  if (rows.length === 0) {
    ctx.fillStyle = "#5A655D";
    ctx.font = "500 18px system-ui, sans-serif";
    ctx.fillText(`Total ${slip.total_pcs} pcs disetujui`, padding + 22, rowY + 31);
    rowY += 48;
  } else {
    rows.forEach((item, idx) => {
      if (idx > 0) {
        ctx.strokeStyle = "#EEF2EC";
        ctx.beginPath();
        ctx.moveTo(padding + 16, rowY);
        ctx.lineTo(width - padding - 16, rowY);
        ctx.stroke();
      }

      ctx.fillStyle = "#0F1A12";
      ctx.font = "600 18px system-ui, sans-serif";
      const projLines = wrapText(ctx, item.nama_proyek, innerW * 0.43);
      ctx.fillText(projLines[0], padding + 22, rowY + 31);

      ctx.textAlign = "right";
      ctx.font = "500 18px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(`${item.total_pcs} pcs`, padding + innerW * 0.62, rowY + 31);

      ctx.fillStyle = "#5A655D";
      ctx.fillText(formatTarifPerPcs(item.tarif_snapshot), padding + innerW * 0.79, rowY + 31);

      ctx.fillStyle = "#0F1A12";
      ctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(formatRupiah(item.subtotal), width - padding - 22, rowY + 31);
      ctx.textAlign = "left";

      rowY += 48;
    });
  }

  // Footer Total Tabel
  ctx.strokeStyle = "#12331C";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padding, rowY);
  ctx.lineTo(width - padding, rowY);
  ctx.stroke();

  ctx.fillStyle = "#F6F8F3";
  ctx.fillRect(padding + 1, rowY + 2, innerW - 2, 54);

  ctx.textAlign = "right";
  ctx.fillStyle = "#0F1A12";
  ctx.font = "700 19px system-ui, sans-serif";
  ctx.fillText("Total Upah Tunai Diterima:", padding + innerW * 0.76, rowY + 36);

  ctx.fillStyle = "#12331C";
  ctx.font = "800 24px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(formatRupiah(slip.jumlah), width - padding - 22, rowY + 37);
  ctx.textAlign = "left";

  y += tableHeight + 36;

  // ---------------------------------------------------------------------------
  // 4. BAGIAN TANDA TANGAN SAH / TANPA TANDA TANGAN
  // ---------------------------------------------------------------------------
  if (slip.status_penerimaan === "tanpa_tanda_tangan") {
    drawRoundedRect(ctx, padding, y, innerW, 108, 16);
    ctx.fillStyle = "#FFFBEB";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#92400E";
    ctx.font = "700 20px system-ui, sans-serif";
    ctx.fillText("TANDA TERIMA TANPA TANDA TANGAN", padding + 24, y + 40);

    ctx.fillStyle = "#78350F";
    ctx.font = "500 18px system-ui, sans-serif";
    const alasan = slip.alasan_tanpa_ttd || "Dibayar sebelum fitur tanda terima";
    const alasanLines = wrapText(ctx, `Alasan: "${alasan}"`, innerW - 48);
    ctx.fillText(alasanLines[0], padding + 24, y + 74);

    y += 130;
  } else {
    const leftCenter = padding + innerW * 0.25;
    const rightCenter = padding + innerW * 0.75;

    ctx.textAlign = "center";
    ctx.fillStyle = "#5A655D";
    ctx.font = "500 18px system-ui, sans-serif";
    ctx.fillText("Diserahkan oleh,", leftCenter, y + 24);
    ctx.fillText("Diterima oleh,", rightCenter, y + 24);

    // Gambar tanda tangan di kolom kanan
    if (sigImg) {
      const maxSigW = 240;
      const maxSigH = 92;
      const ratio = Math.min(maxSigW / sigImg.width, maxSigH / sigImg.height, 1);
      const drawW = sigImg.width * ratio;
      const drawH = sigImg.height * ratio;
      ctx.drawImage(sigImg, rightCenter - drawW / 2, y + 38 + (maxSigH - drawH) / 2, drawW, drawH);
    }

    // Garis & nama penandatangan
    ctx.strokeStyle = "#9CA3AF";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(leftCenter - 120, y + 148);
    ctx.lineTo(leftCenter + 120, y + 148);
    ctx.moveTo(rightCenter - 120, y + 148);
    ctx.lineTo(rightCenter + 120, y + 148);
    ctx.stroke();

    ctx.fillStyle = "#0F1A12";
    ctx.font = "700 19px system-ui, sans-serif";
    ctx.fillText(slip.dibayar_oleh_nama || "Owner", leftCenter, y + 140);

    const penerimaLabel =
      slip.penerima_jenis === "diwakilkan"
        ? slip.penerima_nama || "Perwakilan"
        : slip.nama_penjahit || "Penjahit";
    ctx.fillText(penerimaLabel, rightCenter, y + 140);

    ctx.fillStyle = "#5A655D";
    ctx.font = "500 16px system-ui, sans-serif";
    ctx.fillText("Owner / Kasir Konveksi", leftCenter, y + 174);
    ctx.fillText(
      slip.penerima_jenis === "diwakilkan"
        ? `Perwakilan (${slip.penerima_hubungan || "-"})`
        : "Penjahit",
      rightCenter,
      y + 174
    );
    ctx.textAlign = "left";

    y += 210;
  }

  // ---------------------------------------------------------------------------
  // 5. FOOTER VERIFIKASI TAMPER-PROOF SHA-256
  // ---------------------------------------------------------------------------
  ctx.strokeStyle = "#D5DDD0";
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(padding, y);
  ctx.lineTo(width - padding, y);
  ctx.stroke();
  ctx.setLineDash([]);

  const shortHash = slip.bukti_sha256 ? slip.bukti_sha256.substring(0, 8).toUpperCase() : "-";
  ctx.fillStyle = "#5A655D";
  ctx.font = "600 15px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`Verifikasi SHA-256: [${shortHash}]`, padding, y + 34);

  ctx.textAlign = "right";
  ctx.fillText("FCHub Konveksi — Firdaus Collection", width - padding, y + 34);
  ctx.textAlign = "left";

  // Ekspor ke JPEG lalu bungkus ke PDF
  const jpegBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Gagal mengonversi slip menjadi berkas PDF."));
      },
      "image/jpeg",
      0.95
    );
  });

  const jpegBuffer = new Uint8Array(await jpegBlob.arrayBuffer());
  return buildPdfFromJpeg(jpegBuffer, width, height);
}
