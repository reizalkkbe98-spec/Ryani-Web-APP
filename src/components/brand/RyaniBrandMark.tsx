import React from 'react';

export type RyaniBrandVariant = 'editorial' | 'thermal' | 'watermark';

interface RyaniBrandMarkProps {
  variant?: RyaniBrandVariant;
  className?: string;
  title?: string;
}

/**
 * Komponen emblem vektor bawaan RYaNi (tanpa ketergantungan gambar eksternal/unggah).
 * Mengacu pada karakter visual ilustrasi garis profil wajah berhijab di sisi kiri
 * dan tipografi serif tinggi "RYaNi" dengan lekukan khas di sisi kanan.
 */
export const RyaniBrandMark: React.FC<RyaniBrandMarkProps> = ({
  variant = 'editorial',
  className = 'h-12 w-auto',
  title = 'Logo RYaNi',
}) => {
  const isThermal = variant === 'thermal';
  const isWatermark = variant === 'watermark';

  // Warna terkalibrasi untuk kertas terang (hemat tinta, tanpa blok hitam penuh)
  const strokeMain = isThermal ? '#141210' : isWatermark ? '#937343' : '#A6822A';
  const strokeAccent = isThermal ? '#292524' : isWatermark ? '#937343' : '#8A691E';
  const letterFill = isThermal ? '#141210' : isWatermark ? 'none' : '#B89128';

  const illustrationStrokeWidth = isThermal ? 2.4 : isWatermark ? 1.7 : 2.1;
  const fineStrokeWidth = isThermal ? 1.85 : isWatermark ? 1.35 : 1.6;

  return (
    <svg
      viewBox="0 0 385 218"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={title}
      style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
    >
      {/* Sisi Kiri: Ilustrasi Garis Profil Wajah Berhijab Menghadap Kiri */}
      <g
        stroke={strokeMain}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {/* Siluet Mahkota & Lengkungan Luar Hijab */}
        <path
          d="M 52 40 C 74 12, 118 12, 136 52 C 146 74, 151 98, 141 112 C 135 121, 128 128, 126 136"
          strokeWidth={illustrationStrokeWidth}
        />

        {/* Garis Bingkai Hijab Bagian Depan (Pelipis ke Bawah Dagu) */}
        <path
          d="M 48 48 C 65 62, 73 80, 68 100 C 64 114, 55 123, 49 127"
          strokeWidth={illustrationStrokeWidth}
        />

        {/* Lipatan Halus Pelipis & Bawah Dagu */}
        <path
          d="M 72 64 C 74 77, 71 89, 66 98"
          strokeWidth={fineStrokeWidth}
        />
        <path
          d="M 52 127 C 64 124, 76 118, 86 110"
          strokeWidth={fineStrokeWidth}
        />

        {/* Profil Wajah Halus Menghadap Kiri: Dahi, Bulu Mata, Hidung, Bibir, Dagu */}
        <path
          d="M 46 49 C 43 61, 42 69, 41 74"
          strokeWidth={fineStrokeWidth}
        />
        <path
          d="M 41 74 C 37 74, 34 72, 32 69"
          strokeWidth={fineStrokeWidth * 0.9}
        />
        <path
          d="M 36 74 C 39 75, 42 75, 45 74"
          strokeWidth={fineStrokeWidth * 0.9}
        />
        <path
          d="M 41 76 C 38 83, 31 88, 31 91 C 31 94, 37 95, 39 96"
          strokeWidth={fineStrokeWidth}
        />
        <path
          d="M 39 96 C 37 98, 35 100, 37 102 C 39 103, 37 105, 36 107 C 38 109, 40 110, 40 114 C 39 120, 42 126, 49 127"
          strokeWidth={fineStrokeWidth}
        />

        {/* Aliran Drapery Hijab Mengalir ke Bawah & Kanan */}
        <path
          d="M 57 132 C 59 154, 51 175, 38 189"
          strokeWidth={illustrationStrokeWidth * 0.95}
        />
        <path
          d="M 59 131 C 67 161, 72 193, 108 204 C 120 207, 129 207, 136 205"
          strokeWidth={illustrationStrokeWidth * 0.9}
        />
        <path
          d="M 58 129 C 75 155, 95 183, 141 190 C 158 192, 172 191, 183 188"
          strokeWidth={illustrationStrokeWidth}
        />
        <path
          d="M 61 128 C 82 146, 106 164, 139 162 C 151 161, 161 158, 168 153"
          strokeWidth={illustrationStrokeWidth * 0.9}
        />
      </g>

      {/* Sisi Kanan: Tipografi Khas "RYaNi" (Serif Tinggi dengan Lekukan Spiral pada R) */}
      <g
        stroke={strokeAccent}
        strokeWidth={isWatermark ? 1.8 : isThermal ? 1.3 : 1.35}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Huruf R: Batang tinggi ramping, lengkung atas lebar, dan kaki melengkung spiral */}
        <path
          d="M 164 34 L 164 118"
          strokeWidth={isWatermark ? 2.2 : isThermal ? 4.2 : 4.2}
          stroke={isWatermark ? strokeMain : letterFill}
        />
        <path
          d="M 164 35 L 181 35 C 202 35, 211 45, 211 56 C 211 68, 201 77, 181 77 L 164 77"
          fill="none"
          strokeWidth={isWatermark ? 1.8 : isThermal ? 2.3 : 2.3}
          stroke={strokeAccent}
        />
        <path
          d="M 181 77 C 190 89, 198 114, 210 131 C 219 144, 235 146, 240 136 C 243 129, 237 121, 230 123"
          fill="none"
          strokeWidth={isWatermark ? 2.1 : isThermal ? 3.4 : 3.6}
          stroke={isWatermark ? strokeMain : letterFill}
        />

        {/* Huruf Y: Lengan V ramping tinggi & batang tengah tegas */}
        <path
          d="M 218 35 L 231 79"
          fill="none"
          strokeWidth={isWatermark ? 2.1 : isThermal ? 4.0 : 4.2}
          stroke={isWatermark ? strokeMain : letterFill}
        />
        <path
          d="M 244 35 L 231 79"
          fill="none"
          strokeWidth={isWatermark ? 1.7 : isThermal ? 2.1 : 2.1}
          stroke={strokeAccent}
        />
        <path
          d="M 231 79 L 231 118"
          fill="none"
          strokeWidth={isWatermark ? 2.1 : isThermal ? 4.2 : 4.4}
          stroke={isWatermark ? strokeMain : letterFill}
        />

        {/* Huruf a: Lengkungan geometris membulat & tangkai kanan tegak */}
        <path
          d="M 294 94 C 294 80, 284 70, 271 70 C 258 70, 249 81, 249 94 C 249 107, 258 118, 271 118 C 284 118, 294 108, 294 94 Z"
          fill="none"
          strokeWidth={isWatermark ? 1.8 : isThermal ? 3.2 : 3.2}
          stroke={isWatermark ? strokeMain : letterFill}
        />
        <path
          d="M 294 74 L 294 118"
          fill="none"
          strokeWidth={isWatermark ? 1.8 : isThermal ? 2.4 : 2.4}
          stroke={strokeAccent}
        />

        {/* Huruf N: Garis luar ramping dengan puncak atas & sudut bawah runcing */}
        <path
          d="M 304 118 L 304 33"
          fill="none"
          strokeWidth={isWatermark ? 1.7 : isThermal ? 2.2 : 2.2}
          stroke={strokeAccent}
        />
        <path
          d="M 304 33 L 336 118"
          fill="none"
          strokeWidth={isWatermark ? 2.2 : isThermal ? 4.0 : 4.2}
          stroke={isWatermark ? strokeMain : letterFill}
        />
        <path
          d="M 336 118 L 336 35"
          fill="none"
          strokeWidth={isWatermark ? 1.7 : isThermal ? 2.2 : 2.2}
          stroke={strokeAccent}
        />

        {/* Huruf i: Batang x-height & titik bulat proporsional */}
        <path
          d="M 349 69 L 349 118"
          fill="none"
          strokeWidth={isWatermark ? 2.1 : isThermal ? 4.0 : 4.2}
          stroke={isWatermark ? strokeMain : letterFill}
        />
        <circle
          cx="349"
          cy="54"
          r={isWatermark ? 2.7 : 3.3}
          fill={isWatermark ? 'none' : letterFill}
          stroke={strokeAccent}
          strokeWidth={isWatermark ? 1.6 : 0.8}
        />
      </g>
    </svg>
  );
};

interface RyaniPrintWatermarkProps {
  enabled: boolean;
  opacity?: number;
  mode: 'a4' | 'receipt';
  is58?: boolean;
}

/**
 * Watermark halus dan transparan "RYaNi" untuk area cetakan PDF A4 & Struk Thermal.
 * Berada pada layer belakang (z-0, pointer-events-none) agar tidak menghalangi teks,
 * tabel, harga, nominal diskon, maupun total pembayaran.
 */
export const RyaniPrintWatermark: React.FC<RyaniPrintWatermarkProps> = ({
  enabled,
  opacity = 0.08,
  mode,
  is58 = false,
}) => {
  if (!enabled) return null;

  const safeOpacity = Math.max(0.02, Math.min(0.28, Number(opacity) || 0.08));

  if (mode === 'receipt') {
    // Pada struk thermal (58mm/80mm), gunakan intensitas sangat halus agar hasil cetak thermal bersih & angka jelas
    const thermalOpacity = Math.max(0.03, Math.min(0.2, safeOpacity));
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center overflow-hidden select-none"
        style={{
          opacity: thermalOpacity,
          printColorAdjust: 'exact',
          WebkitPrintColorAdjust: 'exact',
        }}
      >
        <div className="-rotate-18 flex flex-col items-center justify-center gap-10">
          <RyaniBrandMark
            variant="watermark"
            className={is58 ? 'w-[140px] h-auto' : 'w-[190px] h-auto'}
            title=""
          />
          <RyaniBrandMark
            variant="watermark"
            className={is58 ? 'w-[140px] h-auto' : 'w-[190px] h-auto'}
            title=""
          />
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="print-watermark-a4 pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
      style={{
        opacity: safeOpacity,
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact',
      }}
    >
      <div className="-rotate-18 flex flex-col items-center justify-center gap-16">
        <RyaniBrandMark variant="watermark" className="w-[420px] h-auto" title="" />
      </div>
    </div>
  );
};
