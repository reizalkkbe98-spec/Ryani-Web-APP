export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * ============================================================================
 * RYANI BOUTIQUE — GOOGLE APPS SCRIPT WEB APP BACKEND (Code.gs)
 * ============================================================================
 * Mendukung:
 * - Auto-create sheet & auto-append kolom baru tanpa menghapus data lama.
 * - Master_Mitra (mitra dinamis), Stok_Mitra, Inventory_Ryani, Event_List,
 *   Stok_Event, Transaksi_Penjualan (tanggal custom POS, edit tanggal, & retur),
 *   Riwayat_Mutasi, Master_Kasir, dan Pengaturan_Butik (termasuk Slogan Kustom).
 * - Validasi kata sandi aksi database opsional di sisi server.
 * ============================================================================
 */

// Ubah ke true jika ingin mewajibkan verifikasi sandi di sisi server Apps Script juga.
const ENABLE_STRICT_SERVER_PASSWORD = false;

const DEFAULT_SERVER_ACTION_PASSWORDS = {
  pushAll: 'RYANIKIRIM2026',
  syncAll: 'RYANITARIK2026',
  testConnection: 'RYANITES2026'
};

const SHEET_SCHEMAS = {
  Inventory_Ryani: [
    'id', 'kodeItem', 'namaItem', 'varian', 'size', 'qty', 'hargaJual', 'minStok', 'updatedAt'
  ],
  Master_Mitra: [
    'id', 'kodeMitra', 'namaMitra', 'kontak', 'catatan', 'aktif', 'createdAt'
  ],
  Stok_Mitra: [
    'id', 'partnerId', 'mitra', 'inventoryId', 'kodeItem', 'namaItem', 'varian', 'size', 'qty', 'hargaJual', 'updatedAt'
  ],
  Event_List: [
    'id', 'namaEvent', 'lokasi', 'tanggalMulai', 'tanggalSelesai', 'status', 'createdAt', 'closedAt'
  ],
  Stok_Event: [
    'id', 'eventId', 'inventoryId', 'kodeItem', 'namaItem', 'varian', 'size', 'stokAwal', 'qty', 'terjual', 'dikembalikan', 'hargaJual', 'updatedAt'
  ],
  Transaksi_Penjualan: [
    'id', 'noTransaksi', 'tanggal', 'jenisTransaksi', 'referensiTransaksiAsal', 'alasanRetur', 'statusRetur',
    'lokasiTipe', 'lokasiId', 'lokasiNama', 'kasirId', 'namaKasir',
    'itemsJson', 'subtotal', 'diskon', 'totalBayar', 'metodePembayaran', 'uangDiterima', 'kembalian', 'referensiPembayaran'
  ],
  Riwayat_Mutasi: [
    'id', 'tanggal', 'jenis', 'dariLokasi', 'keLokasi', 'kodeItem', 'namaItem', 'varian', 'size', 'qty', 'keterangan'
  ],
  Master_Kasir: [
    'id', 'kodeKasir', 'namaKasir', 'aktif'
  ],
  Pengaturan_Butik: [
    'key', 'value', 'updatedAt'
  ]
};

function toSafeInt(val) {
  var n = Math.round(Number(val) || 0);
  return n < 0 ? 0 : n;
}

/**
 * Memastikan seluruh sheet & kolom tersedia secara otomatis.
 * Jika sheet sudah ada dengan data lama, hanya kolom baru yang ditambahkan
 * di ujung header baris ke-1 tanpa menghapus data lama.
 */
function ensureAllSheetsExist() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const createdSheets = [];
  const addedColumns = [];

  Object.keys(SHEET_SCHEMAS).forEach(function(sheetName) {
    let sheet = ss.getSheetByName(sheetName);
    const expectedHeaders = SHEET_SCHEMAS[sheetName];

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      createdSheets.push(sheetName);
    }

    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
      sheet.getRange(1, 1, 1, expectedHeaders.length)
        .setFontWeight('bold')
        .setBackground('#1C1917')
        .setFontColor('#FAF8F5');
      sheet.setFrozenRows(1);
    } else {
      const lastCol = Math.max(1, sheet.getLastColumn());
      const currentHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) {
        return String(h || '').trim();
      });
      expectedHeaders.forEach(function(colName) {
        if (currentHeaders.indexOf(colName) === -1) {
          const nextColIndex = currentHeaders.length + 1;
          sheet.getRange(1, nextColIndex)
            .setValue(colName)
            .setFontWeight('bold')
            .setBackground('#1C1917')
            .setFontColor('#FAF8F5');
          currentHeaders.push(colName);
          addedColumns.push(sheetName + '.' + colName);
        }
      });
    }
  });

  return { createdSheets: createdSheets, addedColumns: addedColumns };
}

function validateServerActionPassword(action, payload) {
  if (!ENABLE_STRICT_SERVER_PASSWORD) return true;
  if (!DEFAULT_SERVER_ACTION_PASSWORDS[action]) return true;

  var expected = DEFAULT_SERVER_ACTION_PASSWORDS[action];
  var settingsRows = readSheetObjects('Pengaturan_Butik');
  var passwordKey =
    action === 'pushAll' ? 'password_push' :
    action === 'syncAll' ? 'password_pull' : 'password_test';

  for (var i = 0; i < settingsRows.length; i++) {
    if (String(settingsRows[i].key) === passwordKey && String(settingsRows[i].value || '').trim()) {
      expected = String(settingsRows[i].value).trim();
      break;
    }
  }

  var provided = String((payload && payload.actionPassword) || '').trim();
  return provided !== '' && provided === expected;
}

/**
 * Endpoint GET: Cek status koneksi atau tarik seluruh data.
 */
function doGet(e) {
  try {
    ensureAllSheetsExist();
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'ping';

    if (action === 'syncAll') {
      if (ENABLE_STRICT_SERVER_PASSWORD && !validateServerActionPassword('syncAll', e.parameter)) {
        return createJsonResponse({
          success: false,
          message: 'Kata sandi Tarik Data dari Sheet tidak valid.'
        });
      }
      const data = readAllData();
      return createJsonResponse({
        success: true,
        message: 'Data berhasil diambil dari Google Sheets.',
        data: data,
        timestamp: new Date().toISOString()
      });
    }

    return createJsonResponse({
      success: true,
      message: 'Koneksi API Google Sheets RYANI aktif dan siap digunakan.',
      sheets: Object.keys(SHEET_SCHEMAS),
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return createJsonResponse({
      success: false,
      message: 'Terjadi kesalahan server: ' + err.toString()
    });
  }
}

/**
 * Endpoint POST: Menerima payload JSON (dikirim sebagai text/plain agar bebas CORS preflight).
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const schemaInfo = ensureAllSheetsExist();
    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(rawBody);
    const action = payload.action || 'ping';

    if (!validateServerActionPassword(action, payload)) {
      return createJsonResponse({
        success: false,
        message: 'Kata sandi aksi database ditolak oleh server. Data tidak diubah.'
      });
    }

    if (action === 'testConnection') {
      return createJsonResponse({
        success: true,
        message: 'Koneksi berhasil. Seluruh sheet dan kolom database RYANI telah terverifikasi.',
        createdSheets: schemaInfo.createdSheets,
        addedColumns: schemaInfo.addedColumns,
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'syncAll') {
      const data = readAllData();
      return createJsonResponse({
        success: true,
        message: 'Sinkronisasi data dari Google Sheets berhasil.',
        data: data,
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'updateTransactionDate') {
      const txId = String(payload.id || '');
      const newTanggal = String(payload.tanggal || '');
      if (!txId || !newTanggal) {
        return createJsonResponse({ success: false, message: 'ID transaksi dan tanggal baru wajib diisi.' });
      }
      const updated = updateRowFieldById('Transaksi_Penjualan', txId, 'tanggal', newTanggal);
      return createJsonResponse({
        success: updated,
        message: updated ? 'Tanggal transaksi berhasil diperbarui di Google Sheets.' : 'Transaksi tidak ditemukan di sheet.',
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'editTransaction') {
      const tx = payload.transaction || {};
      const txId = String(tx.id || '');
      if (!txId) {
        return createJsonResponse({ success: false, message: 'ID transaksi wajib diisi.' });
      }
      const updatedFields = {
        tanggal: String(tx.tanggal || ''),
        kasirId: String(tx.kasirId || ''),
        namaKasir: String(tx.namaKasir || ''),
        itemsJson: JSON.stringify(tx.items || []),
        subtotal: Number(tx.subtotal || 0),
        diskon: Number(tx.diskon || 0),
        totalBayar: Number(tx.totalBayar || 0),
        metodePembayaran: String(tx.metodePembayaran || 'Tunai'),
        uangDiterima: Number(tx.uangDiterima || 0),
        kembalian: Number(tx.kembalian || 0),
        referensiPembayaran: String(tx.referensiPembayaran || ''),
        statusRetur: String(tx.statusRetur || 'Normal')
      };
      var ok = false;
      Object.keys(updatedFields).forEach(function(key) {
        if (updateRowFieldById('Transaksi_Penjualan', txId, key, updatedFields[key])) {
          ok = true;
        }
      });
      return createJsonResponse({
        success: ok,
        message: ok ? 'Transaksi berhasil diperbarui di Google Sheets.' : 'Transaksi tidak ditemukan di sheet.',
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'pushAll') {
      const state = payload.data || {};
      const sanitizedInventory = (state.inventory || []).map(function(it) {
        return Object.assign({}, it, {
          qty: toSafeInt(it.qty),
          hargaJual: toSafeInt(it.hargaJual),
          minStok: toSafeInt(it.minStok)
        });
      });
      writeSheetRows('Inventory_Ryani', sanitizedInventory);

      if (state.partners) {
        writeSheetRows('Master_Mitra', state.partners || []);
      }

      const sanitizedPartnerStocks = (state.partnerStocks || []).map(function(ps) {
        return Object.assign({}, ps, {
          qty: toSafeInt(ps.qty),
          hargaJual: toSafeInt(ps.hargaJual)
        });
      });
      writeSheetRows('Stok_Mitra', sanitizedPartnerStocks);

      writeSheetRows('Event_List', state.events || []);

      const sanitizedEventStocks = (state.eventStocks || []).map(function(es) {
        return Object.assign({}, es, {
          stokAwal: toSafeInt(es.stokAwal),
          qty: toSafeInt(es.qty),
          terjual: toSafeInt(es.terjual),
          dikembalikan: toSafeInt(es.dikembalikan),
          hargaJual: toSafeInt(es.hargaJual)
        });
      });
      writeSheetRows('Stok_Event', sanitizedEventStocks);

      const formattedTransactions = (state.transactions || []).map(function(tx) {
        return {
          id: tx.id,
          noTransaksi: tx.noTransaksi,
          tanggal: tx.tanggal,
          jenisTransaksi: tx.jenisTransaksi || 'Penjualan',
          referensiTransaksiAsal: tx.referensiTransaksiAsal || '',
          alasanRetur: tx.alasanRetur || '',
          statusRetur: tx.statusRetur || 'Normal',
          lokasiTipe: tx.lokasiTipe,
          lokasiId: tx.lokasiId,
          lokasiNama: tx.lokasiNama,
          kasirId: tx.kasirId,
          namaKasir: tx.namaKasir,
          itemsJson: JSON.stringify(tx.items || []),
          subtotal: tx.subtotal,
          diskon: tx.diskon,
          totalBayar: tx.totalBayar,
          metodePembayaran: tx.metodePembayaran,
          uangDiterima: tx.uangDiterima,
          kembalian: tx.kembalian,
          referensiPembayaran: tx.referensiPembayaran || ''
        };
      });

      writeSheetRows('Transaksi_Penjualan', formattedTransactions);
      writeSheetRows('Riwayat_Mutasi', state.mutations || []);
      writeSheetRows('Master_Kasir', state.cashiers || []);

      if (state.settings) {
        var nowIso = new Date().toISOString();
        var settingEntries = [
          { key: 'boutiqueAddress', value: String(state.settings.boutiqueAddress || ''), updatedAt: nowIso },
          { key: 'boutiquePhone', value: String(state.settings.boutiquePhone || ''), updatedAt: nowIso },
          { key: 'boutiqueSlogan', value: String(state.settings.boutiqueSlogan || ''), updatedAt: nowIso },
          { key: 'showBoutiqueSlogan', value: String(Boolean(state.settings.showBoutiqueSlogan)), updatedAt: nowIso },
          { key: 'showLogoOnReceipt', value: String(state.settings.showLogoOnReceipt !== false), updatedAt: nowIso },
          { key: 'showLogoOnReport', value: String(state.settings.showLogoOnReport !== false), updatedAt: nowIso },
          { key: 'showWatermarkOnReceipt', value: String(state.settings.showWatermarkOnReceipt !== false), updatedAt: nowIso },
          { key: 'showWatermarkOnReport', value: String(state.settings.showWatermarkOnReport !== false), updatedAt: nowIso },
          { key: 'printWatermarkOpacity', value: String(Number(state.settings.printWatermarkOpacity || 0.08)), updatedAt: nowIso },
          { key: 'lowStockThreshold', value: String(toSafeInt(state.settings.lowStockThreshold)), updatedAt: nowIso },
          { key: 'partnerLowStockThreshold', value: String(toSafeInt(state.settings.partnerLowStockThreshold)), updatedAt: nowIso },
          { key: 'paymentMethodConfigsJson', value: JSON.stringify(state.settings.paymentMethodConfigs || []), updatedAt: nowIso }
        ];
        writeSheetRows('Pengaturan_Butik', settingEntries);
      }

      return createJsonResponse({
        success: true,
        message: 'Seluruh data RYANI berhasil disimpan ke Google Sheets.',
        timestamp: new Date().toISOString()
      });
    }

    return createJsonResponse({
      success: false,
      message: 'Aksi tidak dikenali: ' + action
    });
  } catch (err) {
    return createJsonResponse({
      success: false,
      message: 'Gagal memproses permintaan: ' + err.toString()
    });
  } finally {
    lock.releaseLock();
  }
}

function readAllData() {
  const rawTransactions = readSheetObjects('Transaksi_Penjualan');
  const transactions = rawTransactions.map(function(row) {
    let parsedItems = [];
    try {
      parsedItems = row.itemsJson ? JSON.parse(row.itemsJson) : [];
    } catch (err) {
      parsedItems = [];
    }
    return {
      id: String(row.id || ''),
      noTransaksi: String(row.noTransaksi || ''),
      tanggal: String(row.tanggal || ''),
      jenisTransaksi: String(row.jenisTransaksi || 'Penjualan'),
      referensiTransaksiAsal: row.referensiTransaksiAsal ? String(row.referensiTransaksiAsal) : undefined,
      alasanRetur: row.alasanRetur ? String(row.alasanRetur) : undefined,
      statusRetur: String(row.statusRetur || 'Normal'),
      lokasiTipe: String(row.lokasiTipe || 'Gudang Ryani'),
      lokasiId: String(row.lokasiId || 'ryani'),
      lokasiNama: String(row.lokasiNama || 'Gudang Ryani'),
      kasirId: String(row.kasirId || ''),
      namaKasir: String(row.namaKasir || ''),
      items: parsedItems,
      subtotal: Number(row.subtotal || 0),
      diskon: Number(row.diskon || 0),
      totalBayar: Number(row.totalBayar || 0),
      metodePembayaran: String(row.metodePembayaran || 'Tunai'),
      uangDiterima: Number(row.uangDiterima || 0),
      kembalian: Number(row.kembalian || 0),
      referensiPembayaran: String(row.referensiPembayaran || '')
    };
  });

  const inventory = readSheetObjects('Inventory_Ryani').map(function(row) {
    return {
      id: String(row.id || ''),
      kodeItem: String(row.kodeItem || ''),
      namaItem: String(row.namaItem || ''),
      varian: String(row.varian || ''),
      size: String(row.size || ''),
      qty: toSafeInt(row.qty),
      hargaJual: toSafeInt(row.hargaJual),
      minStok: toSafeInt(row.minStok !== '' && row.minStok !== undefined ? row.minStok : 5),
      updatedAt: String(row.updatedAt || '')
    };
  });

  const partners = readSheetObjects('Master_Mitra').map(function(row) {
    return {
      id: String(row.id || ''),
      kodeMitra: String(row.kodeMitra || ''),
      namaMitra: String(row.namaMitra || ''),
      kontak: String(row.kontak || ''),
      catatan: String(row.catatan || ''),
      aktif: row.aktif === true || String(row.aktif).toLowerCase() === 'true',
      createdAt: String(row.createdAt || '')
    };
  });

  const partnerStocks = readSheetObjects('Stok_Mitra').map(function(row) {
    return {
      id: String(row.id || ''),
      partnerId: row.partnerId ? String(row.partnerId) : undefined,
      mitra: String(row.mitra || 'Lina Kartika'),
      inventoryId: String(row.inventoryId || ''),
      kodeItem: String(row.kodeItem || ''),
      namaItem: String(row.namaItem || ''),
      varian: String(row.varian || ''),
      size: String(row.size || ''),
      qty: toSafeInt(row.qty),
      hargaJual: toSafeInt(row.hargaJual),
      updatedAt: String(row.updatedAt || '')
    };
  });

  const events = readSheetObjects('Event_List').map(function(row) {
    return {
      id: String(row.id || ''),
      namaEvent: String(row.namaEvent || ''),
      lokasi: String(row.lokasi || ''),
      tanggalMulai: String(row.tanggalMulai || ''),
      tanggalSelesai: String(row.tanggalSelesai || ''),
      status: String(row.status || 'Aktif'),
      createdAt: String(row.createdAt || ''),
      closedAt: row.closedAt ? String(row.closedAt) : undefined
    };
  });

  const eventStocks = readSheetObjects('Stok_Event').map(function(row) {
    return {
      id: String(row.id || ''),
      eventId: String(row.eventId || ''),
      inventoryId: String(row.inventoryId || ''),
      kodeItem: String(row.kodeItem || ''),
      namaItem: String(row.namaItem || ''),
      varian: String(row.varian || ''),
      size: String(row.size || ''),
      stokAwal: toSafeInt(row.stokAwal),
      qty: toSafeInt(row.qty),
      terjual: toSafeInt(row.terjual),
      dikembalikan: toSafeInt(row.dikembalikan),
      hargaJual: toSafeInt(row.hargaJual),
      updatedAt: String(row.updatedAt || '')
    };
  });

  const mutations = readSheetObjects('Riwayat_Mutasi').map(function(row) {
    return {
      id: String(row.id || ''),
      tanggal: String(row.tanggal || ''),
      jenis: String(row.jenis || ''),
      dariLokasi: String(row.dariLokasi || ''),
      keLokasi: String(row.keLokasi || ''),
      kodeItem: String(row.kodeItem || ''),
      namaItem: String(row.namaItem || ''),
      varian: String(row.varian || ''),
      size: String(row.size || ''),
      qty: toSafeInt(row.qty),
      keterangan: String(row.keterangan || '')
    };
  });

  const cashiers = readSheetObjects('Master_Kasir').map(function(row) {
    return {
      id: String(row.id || ''),
      kodeKasir: String(row.kodeKasir || ''),
      namaKasir: String(row.namaKasir || ''),
      aktif: row.aktif === true || String(row.aktif).toLowerCase() === 'true'
    };
  });

  const settingRows = readSheetObjects('Pengaturan_Butik');
  const remoteSettings = {};
  settingRows.forEach(function(row) {
    var k = String(row.key || '').trim();
    var v = row.value;
    if (k === 'boutiqueAddress' || k === 'boutiquePhone' || k === 'boutiqueSlogan') {
      remoteSettings[k] = String(v || '');
    } else if (k === 'showBoutiqueSlogan' || k === 'showLogoOnReceipt' || k === 'showLogoOnReport' || k === 'showWatermarkOnReceipt' || k === 'showWatermarkOnReport') {
      remoteSettings[k] = v === true || String(v).toLowerCase() === 'true';
    } else if (k === 'printWatermarkOpacity') {
      var op = Number(v);
      remoteSettings[k] = isFinite(op) ? Math.max(0.02, Math.min(0.28, op)) : 0.08;
    } else if (k === 'lowStockThreshold' || k === 'partnerLowStockThreshold') {
      remoteSettings[k] = toSafeInt(v);
    } else if (k === 'paymentMethodConfigsJson' && v) {
      try {
        var parsedPm = JSON.parse(String(v));
        if (Array.isArray(parsedPm) && parsedPm.length > 0) {
          remoteSettings.paymentMethodConfigs = parsedPm;
        }
      } catch (err) {}
    }
  });

  return {
    inventory: inventory,
    partners: partners,
    partnerStocks: partnerStocks,
    events: events,
    eventStocks: eventStocks,
    transactions: transactions,
    mutations: mutations,
    cashiers: cashiers,
    settings: remoteSettings
  };
}

function readSheetObjects(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];

  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const rows = [];

  for (var i = 1; i < values.length; i++) {
    var rowObj = {};
    var hasValue = false;
    for (var j = 0; j < headers.length; j++) {
      var val = values[i][j];
      if (val !== '' && val !== null && val !== undefined) hasValue = true;
      rowObj[headers[j]] = val;
    }
    if (hasValue) rows.push(rowObj);
  }
  return rows;
}

/**
 * Menulis data berdasarkan urutan header aktual yang ada di baris ke-1
 * sehingga kolom tambahan atau urutan kolom lama tetap kompatibel.
 */
function writeSheetRows(sheetName, items) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return;

  const lastCol = Math.max(1, sheet.getLastColumn());
  const actualHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) {
    return String(h || '').trim();
  });

  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, actualHeaders.length).clearContent();
  }

  if (!items || items.length === 0) return;

  const matrix = items.map(function(item) {
    return actualHeaders.map(function(key) {
      var val = item[key];
      return val === undefined || val === null ? '' : val;
    });
  });

  sheet.getRange(2, 1, matrix.length, actualHeaders.length).setValues(matrix);
}

function updateRowFieldById(sheetName, rowId, fieldName, newValue) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return false;

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(function(h) { return String(h || '').trim(); });
  const idCol = headers.indexOf('id');
  const targetCol = headers.indexOf(fieldName);
  if (idCol === -1 || targetCol === -1) return false;

  for (var i = 1; i < values.length; i++) {
    if (String(values[i][idCol]) === rowId) {
      sheet.getRange(i + 1, targetCol + 1).setValue(newValue);
      return true;
    }
  }
  return false;
}

function createJsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
