export function formatRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

export function formatNumber(val: number): string {
  return new Intl.NumberFormat('id-ID').format(Number.isFinite(val) ? val : 0);
}

export function formatDateTime(isoString: string): string {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateOnly(isoOrYmd: string): string {
  if (!isoOrYmd) return '-';
  const date = new Date(isoOrYmd);
  if (Number.isNaN(date.getTime())) return isoOrYmd;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatShortDate(isoOrYmd: string): string {
  if (!isoOrYmd) return '-';
  const date = new Date(isoOrYmd);
  if (Number.isNaN(date.getTime())) return isoOrYmd;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function toYmdDate(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toDateTimeLocalInput(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  const time = Date.now().toString(36).toUpperCase().slice(-4);
  return `${prefix}-${time}${rand}`;
}

export function generateSkuCode(existingCodes: string[]): string {
  let maxNum = 100;
  for (const code of existingCodes) {
    const match = code.match(/RYN-(\d+)/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `RYN-${String(maxNum + 1).padStart(4, '0')}`;
}

const SKU_CATEGORY_MAP: Record<string, string> = {
  VEST: 'VST',
  ROMPI: 'VST',
  DRESS: 'DRS',
  GAUN: 'DRS',
  GAMIS: 'GMS',
  BLOUSE: 'BLS',
  BLUS: 'BLS',
  SKIRT: 'SKR',
  ROK: 'ROK',
  PANTS: 'PNT',
  TROUSERS: 'PNT',
  CELANA: 'CLN',
  CULOTTES: 'CLT',
  KULOT: 'KLT',
  CARDIGAN: 'CRD',
  KAFTAN: 'KFT',
  TUNIK: 'TNK',
  TUNIC: 'TNK',
  ABAYA: 'ABY',
  SET: 'SET',
  SETELAN: 'SET',
  OUTER: 'OTR',
  OUTERWEAR: 'OTR',
  KIMONO: 'KMN',
  CAPE: 'CPE',
  BLAZER: 'BLZ',
  JACKET: 'JKT',
  JAKET: 'JKT',
  COAT: 'COT',
  SHIRT: 'SHT',
  KEMEJA: 'KMJ',
  TOP: 'TOP',
  ATASAN: 'ATS',
  JUMPSUIT: 'JMP',
  KEBAYA: 'KBY',
  SCARF: 'SCF',
  HIJAB: 'HJB',
  PASHMINA: 'PSM',
  SHAWL: 'SHW',
};

const SKU_COLOR_VARIANT_MAP: Record<string, string> = {
  PINK: 'PNK',
  ROSE: 'RSE',
  BLUSH: 'BLS',
  FUCHSIA: 'FCS',
  MAGENTA: 'MGT',
  DUSTY: 'DST',
  BLACK: 'BLK',
  HITAM: 'BLK',
  NOIR: 'NOR',
  CHARCOAL: 'CHR',
  WHITE: 'WHT',
  PUTIH: 'WHT',
  IVORY: 'IVR',
  CREAM: 'CRM',
  KRIM: 'CRM',
  BEIGE: 'BGE',
  NUDE: 'NDE',
  OAT: 'OAT',
  SAND: 'SND',
  CHAMPAGNE: 'CHP',
  GOLD: 'GLD',
  EMAS: 'GLD',
  BRONZE: 'BRZ',
  SILVER: 'SLV',
  NAVY: 'NVY',
  BLUE: 'BLU',
  BIRU: 'BLU',
  DENIM: 'DNM',
  SKY: 'SKY',
  SAGE: 'SGE',
  GREEN: 'GRN',
  HIJAU: 'GRN',
  OLIVE: 'OLV',
  EMERALD: 'EMR',
  MINT: 'MNT',
  MAROON: 'MRN',
  RED: 'RED',
  MERAH: 'RED',
  BURGUNDY: 'BRG',
  WINE: 'WNE',
  TERRACOTTA: 'TRC',
  BROWN: 'BRN',
  COKLAT: 'BRN',
  COKELAT: 'BRN',
  MOCHA: 'MCH',
  CARAMEL: 'CRL',
  TAUPE: 'TPE',
  ESPRESSO: 'ESP',
  KHAKI: 'KHK',
  GREY: 'GRY',
  GRAY: 'GRY',
  ABU: 'GRY',
  PURPLE: 'PRP',
  UNGU: 'PRP',
  LILAC: 'LLC',
  LAVENDER: 'LVD',
  MAUVE: 'MVE',
  YELLOW: 'YLW',
  KUNING: 'YLW',
  MUSTARD: 'MST',
  PEACH: 'PCH',
  CORAL: 'CRL',
  ORANGE: 'ORG',
};

function abbreviateToken(word: string, length = 3): string {
  const clean = word.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  if (clean.length <= length) return clean;
  const first = clean[0];
  const restConsonants = clean
    .slice(1)
    .split('')
    .filter((ch) => !'AEIOU'.includes(ch));
  const picked = [first, ...restConsonants].slice(0, length);
  if (picked.length < length) {
    for (let i = 1; i < clean.length && picked.length < length; i++) {
      const ch = clean[i];
      if ('AEIOU'.includes(ch)) picked.push(ch);
    }
  }
  return picked.join('').slice(0, length);
}

function normalizeSizeForSku(size: string): string {
  const clean = size.trim().toUpperCase();
  if (!clean) return 'ALL';
  if (clean === 'ALL SIZE' || clean === 'ALLSIZE' || clean === 'FREE SIZE') return 'ALL';
  const compact = clean.replace(/[^A-Z0-9]/g, '');
  return compact.slice(0, 4) || 'ALL';
}

export function generateStructuredSkuCode(params: {
  namaItem: string;
  varian: string;
  size: string;
  existingCodes?: string[];
  ignoreCode?: string;
}): string {
  const nameTokens = params.namaItem
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const variantTrimmed = params.varian.trim();
  const hasExplicitVariant = Boolean(variantTrimmed && variantTrimmed !== '-');
  const variantTokens = hasExplicitVariant
    ? variantTrimmed
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
    : [];

  let catCode = '';
  const remainingNameTokens: string[] = [];
  for (const tok of nameTokens) {
    if (!catCode && SKU_CATEGORY_MAP[tok]) {
      catCode = SKU_CATEGORY_MAP[tok];
    } else {
      remainingNameTokens.push(tok);
    }
  }

  let varCode = '';
  if (variantTokens.length > 0) {
    const mappedColor = variantTokens.find((t) => SKU_COLOR_VARIANT_MAP[t]);
    if (mappedColor) {
      varCode = SKU_COLOR_VARIANT_MAP[mappedColor];
    } else if (variantTokens.length === 1) {
      varCode = abbreviateToken(variantTokens[0], 3);
    } else {
      const initials = variantTokens.map((t) => t[0]).join('');
      varCode = (initials.length >= 3 ? initials.slice(0, 3) : abbreviateToken(variantTokens[0], 3));
    }
  }

  const coreNameTokens: string[] = [];
  for (const tok of remainingNameTokens) {
    if (!varCode && SKU_COLOR_VARIANT_MAP[tok]) {
      varCode = SKU_COLOR_VARIANT_MAP[tok];
    } else {
      coreNameTokens.push(tok);
    }
  }

  let nameCode = '';
  if (coreNameTokens.length > 0) {
    nameCode = abbreviateToken(coreNameTokens[0], 3);
  } else if (remainingNameTokens.length > 0) {
    nameCode = abbreviateToken(remainingNameTokens[0], 3);
  } else if (nameTokens.length > 0) {
    nameCode = abbreviateToken(nameTokens[0], 3);
  }

  if (!catCode && coreNameTokens.length > 1) {
    catCode = abbreviateToken(coreNameTokens[1], 3);
  }

  const sizeCode = normalizeSizeForSku(params.size);

  const parts = [catCode, nameCode, varCode, sizeCode].filter(Boolean);
  if (parts.length <= 1) {
    return generateSkuCode(params.existingCodes || []);
  }

  const baseCode = parts.join('-');
  const existingSet = new Set(
    (params.existingCodes || [])
      .map((c) => c.trim().toUpperCase())
      .filter((c) => c && c !== (params.ignoreCode || '').trim().toUpperCase())
  );

  if (!existingSet.has(baseCode)) {
    return baseCode;
  }

  let suffix = 2;
  while (existingSet.has(`${baseCode}-${suffix}`)) {
    suffix += 1;
  }
  return `${baseCode}-${suffix}`;
}

export function generateInvoiceNumber(
  existingTransactionsCount: number,
  prefix: 'INV-RYN' | 'RTR-RYN' = 'INV-RYN',
  dateRef: Date = new Date()
): string {
  const ref = Number.isNaN(dateRef.getTime()) ? new Date() : dateRef;
  const yy = String(ref.getFullYear()).slice(-2);
  const mm = String(ref.getMonth() + 1).padStart(2, '0');
  const dd = String(ref.getDate()).padStart(2, '0');
  const seq = String(existingTransactionsCount + 1).padStart(4, '0');
  const rand = Math.random().toString(36).substring(2, 4).toUpperCase();
  return `${prefix}/${yy}${mm}${dd}/${seq}-${rand}`;
}

export function isIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isIpadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isIos || isIpadOs;
}

export function preparePrintMode(mode: 'thermal-58' | 'thermal-80' | 'a4'): void {
  const styleId = 'ryani-dynamic-page-style';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }

  if (mode === 'thermal-58') {
    styleEl.textContent = '@page { size: 58mm auto; margin: 2mm; }';
  } else if (mode === 'thermal-80') {
    styleEl.textContent = '@page { size: 80mm auto; margin: 3mm; }';
  } else {
    styleEl.textContent = '@page { size: A4 portrait; margin: 14mm; }';
  }

  document.body.setAttribute('data-print-mode', mode);
}

export interface PrintExecutionResult {
  invoked: boolean;
  instantReturn: boolean;
  error?: string;
}

/**
 * Memicu window.print() secara sinkron di dalam event klik user tanpa setTimeout,
 * agar token gestur pengguna tetap valid pada Safari/Chrome di iPhone (iOS).
 */
export function triggerPrintWithMode(
  mode: 'thermal-58' | 'thermal-80' | 'a4'
): PrintExecutionResult {
  try {
    preparePrintMode(mode);

    if (typeof window === 'undefined' || typeof window.print !== 'function') {
      return {
        invoked: false,
        instantReturn: true,
        error: 'Fungsi cetak bawaan browser tidak tersedia pada perangkat ini.',
      };
    }

    const startTime = Date.now();
    window.print();
    const elapsed = Date.now() - startTime;

    return {
      invoked: true,
      instantReturn: elapsed < 120,
    };
  } catch (err) {
    return {
      invoked: false,
      instantReturn: true,
      error:
        err instanceof Error
          ? err.message
          : 'Terjadi kendala saat membuka dialog cetak perangkat.',
    };
  }
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Menghasilkan dokumen HTML cetak mandiri (untuk dibuka via tautan <a target="_blank">)
 * agar di iPhone Safari/Chrome dialog window.print() dan menu Share → Print berjalan
 * di tab penuh di luar iframe tanpa bergantung pada window.open().
 */
export function buildStandalonePrintHtml(
  printableInnerHtml: string,
  title: string,
  mode: 'thermal-58' | 'thermal-80' | 'a4'
): string {
  const headStyles: string[] = [];

  if (typeof document !== 'undefined') {
    document.querySelectorAll('link[rel="stylesheet"]').forEach((node) => {
      const link = node as HTMLLinkElement;
      if (link.href) {
        headStyles.push(`<link rel="stylesheet" href="${escapeHtmlText(link.href)}" />`);
      }
    });
    document.querySelectorAll('style').forEach((node) => {
      if (node.id === 'ryani-dynamic-page-style') return;
      if (node.textContent) {
        headStyles.push(`<style>${node.textContent}</style>`);
      }
    });
  }

  const pageCss =
    mode === 'thermal-58'
      ? '@page { size: 58mm auto; margin: 2mm; }'
      : mode === 'thermal-80'
      ? '@page { size: 80mm auto; margin: 3mm; }'
      : '@page { size: A4 portrait; margin: 14mm; }';

  const paperWrapperStyle =
    mode === 'a4'
      ? 'max-width: 860px; margin: 16px auto; background: #ffffff; border: 1px solid #E6E0D6; padding: 20px; position: relative; overflow: hidden;'
      : 'max-width: 360px; margin: 16px auto; background: #ffffff; border: 1px solid #E6E0D6; padding: 14px; position: relative; overflow: hidden;';

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlText(title)}</title>
  ${headStyles.join('\n  ')}
  <style id="ryani-standalone-print-rules">
    ${pageCss}
    body {
      background: #FAF8F5;
      color: #1C1917;
      margin: 0;
      padding: 0;
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .standalone-toolbar {
      position: sticky;
      top: 0;
      z-index: 40;
      background: #ffffff;
      border-bottom: 1px solid #E6E0D6;
      padding: 10px 14px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .standalone-tip {
      font-size: 12px;
      color: #6B6560;
      line-height: 1.4;
      margin: 0;
      flex: 1 1 220px;
    }
    .standalone-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .standalone-btn-print {
      background: #1C1917;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      padding: 9px 16px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .standalone-paper-shell {
      padding: 10px;
      overflow-x: auto;
    }
    .standalone-paper {
      ${paperWrapperStyle}
    }
    @media print {
      body {
        background: #ffffff !important;
      }
      .standalone-toolbar,
      .no-print {
        display: none !important;
      }
      .standalone-paper-shell {
        padding: 0 !important;
        overflow: visible !important;
      }
      .standalone-paper {
        max-width: none !important;
        width: 100% !important;
        margin: 0 !important;
        border: none !important;
        padding: 0 !important;
        box-shadow: none !important;
      }
      .overflow-x-auto {
        overflow: visible !important;
      }
      .print-watermark-a4 {
        position: fixed !important;
        inset: 0 !important;
      }
    }
  </style>
</head>
<body data-print-mode="${mode}">
  <div class="standalone-toolbar no-print">
    <p class="standalone-tip">
      <strong>Siap Cetak / Simpan PDF:</strong> Ketuk tombol di kanan, atau pilih menu <strong>Bagikan (Share) → Cetak (Print) → Simpan ke File</strong> di iPhone.
    </p>
    <div class="standalone-actions">
      <button type="button" class="standalone-btn-print" onclick="window.print()">
        Cetak / Simpan PDF
      </button>
    </div>
  </div>
  <div class="standalone-paper-shell">
    <div class="standalone-paper">
      ${printableInnerHtml}
    </div>
  </div>
</body>
</html>`;
}

