import { AppDatabaseState } from '../types';

export interface SheetsApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  createdSheets?: string[];
  addedColumns?: string[];
  timestamp?: string;
}

function isValidGasUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/i.test(trimmed) ||
    trimmed.startsWith('https://')
  );
}

export async function testGoogleSheetsConnection(
  url: string,
  actionPassword?: string
): Promise<SheetsApiResponse> {
  const trimmed = url.trim();
  if (!trimmed || !isValidGasUrl(trimmed)) {
    return {
      success: false,
      message: 'URL Web App Google Apps Script tidak valid. Pastikan diawali https://',
    };
  }

  try {
    const res = await fetch(trimmed, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'testConnection',
        actionPassword,
      }),
    });

    if (!res.ok) {
      return {
        success: false,
        message: `Server merespons dengan status HTTP ${res.status}. Pastikan deployment berizin "Anyone".`,
      };
    }

    const json = (await res.json()) as SheetsApiResponse;
    return json;
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? `Gagal menghubungi Google Apps Script: ${error.message}`
          : 'Gagal menghubungi server Google Sheets.',
    };
  }
}

export async function pullAllFromGoogleSheets(
  url: string,
  actionPassword?: string
): Promise<SheetsApiResponse<Partial<AppDatabaseState>>> {
  const trimmed = url.trim();
  if (!trimmed || !isValidGasUrl(trimmed)) {
    return {
      success: false,
      message: 'URL Web App Google Apps Script belum diisi atau tidak valid.',
    };
  }

  try {
    const res = await fetch(trimmed, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'syncAll',
        actionPassword,
      }),
    });

    if (!res.ok) {
      return {
        success: false,
        message: `Gagal menarik data (HTTP ${res.status}).`,
      };
    }

    const json = (await res.json()) as SheetsApiResponse<Partial<AppDatabaseState>>;
    return json;
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? `Koneksi sinkronisasi gagal: ${error.message}`
          : 'Terjadi kesalahan jaringan saat sinkronisasi.',
    };
  }
}

export async function pushAllToGoogleSheets(
  url: string,
  state: AppDatabaseState,
  actionPassword?: string
): Promise<SheetsApiResponse> {
  const trimmed = url.trim();
  if (!trimmed || !isValidGasUrl(trimmed)) {
    return {
      success: false,
      message: 'URL Web App Google Apps Script belum diisi atau tidak valid.',
    };
  }

  try {
    const res = await fetch(trimmed, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'pushAll',
        actionPassword,
        data: {
          inventory: state.inventory,
          partners: state.partners,
          partnerStocks: state.partnerStocks,
          events: state.events,
          eventStocks: state.eventStocks,
          transactions: state.transactions,
          mutations: state.mutations,
          cashiers: state.cashiers,
          settings: {
            boutiqueAddress: state.settings.boutiqueAddress,
            boutiquePhone: state.settings.boutiquePhone,
            boutiqueSlogan: state.settings.boutiqueSlogan,
            showBoutiqueSlogan: state.settings.showBoutiqueSlogan,
            showLogoOnReceipt: state.settings.showLogoOnReceipt,
            showLogoOnReport: state.settings.showLogoOnReport,
            showWatermarkOnReceipt: state.settings.showWatermarkOnReceipt,
            showWatermarkOnReport: state.settings.showWatermarkOnReport,
            printWatermarkOpacity: state.settings.printWatermarkOpacity,
            lowStockThreshold: state.settings.lowStockThreshold,
            partnerLowStockThreshold: state.settings.partnerLowStockThreshold,
            paymentMethodConfigs: state.settings.paymentMethodConfigs,
          },
        },
      }),
    });

    if (!res.ok) {
      return {
        success: false,
        message: `Gagal mengirim data ke Google Sheets (HTTP ${res.status}).`,
      };
    }

    const json = (await res.json()) as SheetsApiResponse;
    return json;
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? `Gagal menyimpan ke Google Sheets: ${error.message}`
          : 'Terjadi kesalahan saat menyimpan ke Google Sheets.',
    };
  }
}

export async function updateTransactionDateInGoogleSheets(
  url: string,
  id: string,
  tanggal: string
): Promise<SheetsApiResponse> {
  const trimmed = url.trim();
  if (!trimmed || !isValidGasUrl(trimmed)) {
    return { success: false, message: 'URL Web App Google Apps Script tidak valid.' };
  }

  try {
    const res = await fetch(trimmed, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'updateTransactionDate',
        id,
        tanggal,
      }),
    });

    if (!res.ok) {
      return {
        success: false,
        message: `Gagal memperbarui tanggal transaksi (HTTP ${res.status}).`,
      };
    }

    return (await res.json()) as SheetsApiResponse;
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? `Gagal memperbarui tanggal di Google Sheets: ${error.message}`
          : 'Terjadi kesalahan jaringan.',
    };
  }
}
