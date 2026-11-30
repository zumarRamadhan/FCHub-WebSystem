"use client";

import * as React from "react";
import { RotateCcw, PenTool } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface SignatureData {
  blob: Blob;
  sha256: string;
}

export interface SignaturePadRef {
  clear: () => void;
  isEmpty: () => boolean;
  isValid: () => boolean;
  getSignatureData: () => Promise<SignatureData | null>;
}

interface Point {
  x: number;
  y: number;
  pressure: number;
}

interface Stroke {
  points: Point[];
}

interface SignaturePadProps {
  onValidityChange?: (isValid: boolean) => void;
  className?: string;
  disabled?: boolean;
}

const MIN_STROKE_DISTANCE = 100; // Akumulasi jarak piksel minimal goresan
const MIN_BBOX_WIDTH = 40; // Lebar minimal bounding box coretan
const MIN_BBOX_HEIGHT = 20; // Tinggi minimal bounding box coretan
const BASE_LINE_WIDTH = 3.0; // Ketebalan garis dasar

export const SignaturePad = React.forwardRef<SignaturePadRef, SignaturePadProps>(
  ({ onValidityChange, className = "", disabled = false }, ref) => {
    const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
    const containerRef = React.useRef<HTMLDivElement | null>(null);

    // State coretan dan status
    const [hasStarted, setHasStarted] = React.useState(false);
    const [isValidState, setIsValidState] = React.useState(false);

    // Data goresan internal
    const strokesRef = React.useRef<Stroke[]>([]);
    const currentStrokeRef = React.useRef<Point[]>([]);
    const isDrawingRef = React.useRef(false);

    // Gambar ulang seluruh coretan
    const redrawCanvas = React.useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Bersihkan canvas transparan
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const allStrokes = [...strokesRef.current];
      if (currentStrokeRef.current.length > 0) {
        allStrokes.push({ points: currentStrokeRef.current });
      }

      ctx.fillStyle = "#111827"; // Ink 900
      ctx.strokeStyle = "#111827";

      for (const stroke of allStrokes) {
        const pts = stroke.points;
        if (pts.length === 0) continue;

        if (pts.length === 1) {
          ctx.beginPath();
          ctx.arc(pts[0].x, pts[0].y, (BASE_LINE_WIDTH * (pts[0].pressure || 1)) / 2, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);

        for (let i = 1; i < pts.length - 1; i++) {
          const xc = (pts[i].x + pts[i + 1].x) / 2;
          const yc = (pts[i].y + pts[i + 1].y) / 2;
          const pressure = pts[i].pressure > 0 ? pts[i].pressure : 1;
          ctx.lineWidth = BASE_LINE_WIDTH * Math.max(0.7, Math.min(1.8, pressure));
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
        }

        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
    }, []);

    // Inisialisasi & resize canvas dengan devicePixelRatio
    const setupCanvas = React.useCallback(() => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;

      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        redrawCanvas();
      }
    }, [redrawCanvas]);

    // Validasi tanda tangan
    const evaluateValidity = React.useCallback((): boolean => {
      let totalDistance = 0;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const stroke of strokesRef.current) {
        const pts = stroke.points;
        for (let i = 0; i < pts.length; i++) {
          const pt = pts[i];
          if (pt.x < minX) minX = pt.x;
          if (pt.y < minY) minY = pt.y;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.y > maxY) maxY = pt.y;

          if (i > 0) {
            const dx = pt.x - pts[i - 1].x;
            const dy = pt.y - pts[i - 1].y;
            totalDistance += Math.hypot(dx, dy);
          }
        }
      }

      const bboxWidth = maxX >= minX ? maxX - minX : 0;
      const bboxHeight = maxY >= minY ? maxY - minY : 0;

      const valid =
        totalDistance >= MIN_STROKE_DISTANCE &&
        bboxWidth >= MIN_BBOX_WIDTH &&
        bboxHeight >= MIN_BBOX_HEIGHT;

      return valid;
    }, []);

    // Event Handler: Pointer Down
    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.setPointerCapture(e.pointerId);
      isDrawingRef.current = true;
      setHasStarted(true);

      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const pressure = e.pressure > 0 ? e.pressure : 1;

      currentStrokeRef.current = [{ x, y, pressure }];
      redrawCanvas();
    };

    // Event Handler: Pointer Move
    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current || disabled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const pressure = e.pressure > 0 ? e.pressure : 1;

      currentStrokeRef.current.push({ x, y, pressure });
      redrawCanvas();
    };

    // Event Handler: Pointer Up & Cancel
    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current) return;
      isDrawingRef.current = false;
      const canvas = canvasRef.current;
      if (canvas && canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }

      if (currentStrokeRef.current.length > 0) {
        strokesRef.current.push({ points: currentStrokeRef.current });
        currentStrokeRef.current = [];
      }

      const valid = evaluateValidity();
      setIsValidState(valid);
      if (onValidityChange) {
        onValidityChange(valid);
      }
    };

    // Bersihkan canvas
    const clear = React.useCallback(() => {
      strokesRef.current = [];
      currentStrokeRef.current = [];
      isDrawingRef.current = false;
      setHasStarted(false);
      setIsValidState(false);
      if (onValidityChange) {
        onValidityChange(false);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }
    }, [onValidityChange]);

    // Ekspor PNG transparan ter-crop dan hitung SHA-256
    const getSignatureData = React.useCallback(async (): Promise<SignatureData | null> => {
      if (!evaluateValidity()) return null;

      // Cari bounding box
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const stroke of strokesRef.current) {
        for (const pt of stroke.points) {
          if (pt.x < minX) minX = pt.x;
          if (pt.y < minY) minY = pt.y;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.y > maxY) maxY = pt.y;
        }
      }

      const padding = 16;
      const cropX = Math.max(0, minX - padding);
      const cropY = Math.max(0, minY - padding);
      const cropWidth = maxX - minX + padding * 2;
      const cropHeight = maxY - minY + padding * 2;

      // Batasi lebar maksimal ~600 px untuk menjaga ukuran file <= 60 KB
      const targetWidth = Math.min(600, Math.round(cropWidth));
      const scale = targetWidth / cropWidth;
      const targetHeight = Math.round(cropHeight * scale);

      const offscreenCanvas = document.createElement("canvas");
      offscreenCanvas.width = targetWidth;
      offscreenCanvas.height = targetHeight;
      const offCtx = offscreenCanvas.getContext("2d");
      if (!offCtx) return null;

      // Gambar coretan yang digeser ke titik (0, 0)
      offCtx.scale(scale, scale);
      offCtx.translate(-cropX, -cropY);
      offCtx.lineCap = "round";
      offCtx.lineJoin = "round";
      offCtx.fillStyle = "#000000";
      offCtx.strokeStyle = "#000000";

      for (const stroke of strokesRef.current) {
        const pts = stroke.points;
        if (pts.length === 0) continue;
        if (pts.length === 1) {
          offCtx.beginPath();
          offCtx.arc(pts[0].x, pts[0].y, (BASE_LINE_WIDTH * (pts[0].pressure || 1)) / 2, 0, Math.PI * 2);
          offCtx.fill();
          continue;
        }

        offCtx.beginPath();
        offCtx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const xc = (pts[i].x + pts[i + 1].x) / 2;
          const yc = (pts[i].y + pts[i + 1].y) / 2;
          const pressure = pts[i].pressure > 0 ? pts[i].pressure : 1;
          offCtx.lineWidth = BASE_LINE_WIDTH * Math.max(0.7, Math.min(1.8, pressure));
          offCtx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
        }
        const last = pts[pts.length - 1];
        offCtx.lineTo(last.x, last.y);
        offCtx.stroke();
      }

      // Konversi ke Blob PNG
      const blob = await new Promise<Blob | null>((resolve) => {
        offscreenCanvas.toBlob((b) => resolve(b), "image/png");
      });

      if (!blob) return null;

      // Hitung SHA-256 di browser via Web Crypto API
      const arrayBuffer = await blob.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const sha256 = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

      return { blob, sha256 };
    }, [evaluateValidity]);

    // Ekspos method ke ref
    React.useImperativeHandle(
      ref,
      () => ({
        clear,
        isEmpty: () => strokesRef.current.length === 0,
        isValid: () => evaluateValidity(),
        getSignatureData,
      }),
      [clear, evaluateValidity, getSignatureData]
    );

    // Setup listener resize
    React.useEffect(() => {
      setupCanvas();
      const handleResize = () => setupCanvas();
      window.addEventListener("resize", handleResize);
      return () => {
        window.removeEventListener("resize", handleResize);
      };
    }, [setupCanvas]);

    return (
      <div className={`space-y-2 ${className}`}>
        {/* Kontainer Canvas dengan touch-action: none */}
        <div
          ref={containerRef}
          className={`relative w-full h-[220px] sm:h-[240px] md:h-[260px] bg-white rounded-[16px] border-2 transition-colors select-none overflow-hidden ${
            isValidState
              ? "border-emerald-500/80 shadow-sm"
              : hasStarted
              ? "border-amber-400"
              : "border-line/80 hover:border-line"
          } ${disabled ? "opacity-60 pointer-events-none" : ""}`}
          style={{ touchAction: "none" }}
        >
          {/* Garis Dasar Penunjuk Tanda Tangan */}
          <div className="absolute inset-x-8 bottom-12 border-b border-dashed border-gray-300 pointer-events-none" />

          {/* Label Petunjuk Tengah (Memudar saat mulai menggambar) */}
          {!hasStarted && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-muted transition-opacity duration-300 select-none">
              <PenTool className="w-6 h-6 stroke-[1.8] text-gray-400 mb-1.5" />
              <p className="text-[14px] font-medium text-gray-400">
                Tanda tangan di dalam kotak ini
              </p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Gunakan jari, stylus pen tablet, atau mouse
              </p>
            </div>
          )}

          {/* Indikator Validasi Pojok Kiri Atas */}
          {hasStarted && (
            <div className="absolute top-2.5 left-3 pointer-events-none">
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-pill ${
                  isValidState
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : "bg-amber-100 text-amber-800 border border-amber-300"
                }`}
              >
                {isValidState ? "Tanda Tangan Siap" : "Goreskan tanda tangan lebih lengkap"}
              </span>
            </div>
          )}

          {/* Elemen Canvas Utama */}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-full cursor-crosshair block"
            style={{ touchAction: "none" }}
          />
        </div>

        {/* Baris Tombol Aksi Bawah */}
        <div className="flex items-center justify-between text-[12px] text-muted px-1">
          <span>
            {hasStarted
              ? isValidState
                ? "Tanda tangan memenuhi syarat."
                : "Tanda tangan terlalu pendek/kurang."
              : "Menunggu tanda tangan..."}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={clear}
            disabled={disabled || !hasStarted}
            className="h-8 px-3 text-[12px] min-h-[36px]"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5 stroke-[2]" />
            Ulangi
          </Button>
        </div>
      </div>
    );
  }
);

SignaturePad.displayName = "SignaturePad";
