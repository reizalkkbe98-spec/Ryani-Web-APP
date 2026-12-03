// Pure Web Audio API sound effects for RYANI Boutique (zero external audio files)

let audioCtx: AudioContext | null = null;
let soundEnabled = true;
let soundVolume = 0.6;
let lastErrorPlayedAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function setSoundPreferences(enabled: boolean, volume: number): void {
  soundEnabled = Boolean(enabled);
  soundVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.6));
}

function playTone(
  ctx: AudioContext,
  options: {
    freq: number;
    endFreq?: number;
    startOffset: number;
    duration: number;
    type?: OscillatorType;
    gainPeak: number;
  }
): void {
  const start = ctx.currentTime + options.startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options.type || 'sine';
  osc.frequency.setValueAtTime(options.freq, start);
  if (options.endFreq) {
    osc.frequency.exponentialRampToValueAtTime(options.endFreq, start + options.duration);
  }

  const scaledPeak = Math.max(0.001, options.gainPeak * soundVolume);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(scaledPeak, start + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + options.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + options.duration + 0.02);
}

/**
 * 1. Tambah barang baru / restok di Gudang Ryani: soft ascending 2-note chime
 */
export function playInventoryAddSound(): void {
  if (!soundEnabled || soundVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  playTone(ctx, { freq: 659.25, startOffset: 0, duration: 0.16, type: 'triangle', gainPeak: 0.14 });
  playTone(ctx, {
    freq: 880,
    startOffset: 0.09,
    duration: 0.24,
    type: 'sine',
    gainPeak: 0.16,
  });
}

/**
 * 2. Kirim stok ke Mitra / Alokasi stok ke Event: soft 2-beat boutique bell
 */
export function playTransferBellSound(): void {
  if (!soundEnabled || soundVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  playTone(ctx, { freq: 587.33, startOffset: 0, duration: 0.22, type: 'sine', gainPeak: 0.13 });
  playTone(ctx, {
    freq: 1174.66,
    startOffset: 0,
    duration: 0.18,
    type: 'sine',
    gainPeak: 0.04,
  });
  playTone(ctx, {
    freq: 880,
    startOffset: 0.13,
    duration: 0.3,
    type: 'sine',
    gainPeak: 0.14,
  });
}

/**
 * 3. Transaksi Kasir (POS) selesai: suara mesin kasir klasik ("ka-ching")
 */
export function playPosCashRegisterSound(): void {
  if (!soundEnabled || soundVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // "Ka-" mechanical drawer latch (short filtered noise burst + soft metallic tap)
  try {
    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.Q.setValueAtTime(2.2, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(Math.max(0.001, 0.14 * soundVolume), now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
  } catch {
    // Fallback tap if noise buffer unavailable
  }

  playTone(ctx, {
    freq: 340,
    endFreq: 510,
    startOffset: 0,
    duration: 0.055,
    type: 'triangle',
    gainPeak: 0.12,
  });

  // "-Ching!" bright classic cash register bell
  playTone(ctx, {
    freq: 1318.51,
    startOffset: 0.065,
    duration: 0.42,
    type: 'sine',
    gainPeak: 0.2,
  });
  playTone(ctx, {
    freq: 1975.53,
    startOffset: 0.07,
    duration: 0.38,
    type: 'sine',
    gainPeak: 0.14,
  });
  playTone(ctx, {
    freq: 2637.02,
    startOffset: 0.075,
    duration: 0.3,
    type: 'sine',
    gainPeak: 0.07,
  });
}

/**
 * 4. Edit transaksi, retur penjualan, atau sinkronisasi Google Sheets berhasil: nada konfirmasi menenangkan
 */
export function playConfirmSyncSound(): void {
  if (!soundEnabled || soundVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  playTone(ctx, { freq: 523.25, startOffset: 0, duration: 0.2, type: 'sine', gainPeak: 0.11 });
  playTone(ctx, {
    freq: 783.99,
    startOffset: 0.07,
    duration: 0.26,
    type: 'sine',
    gainPeak: 0.11,
  });
}

/**
 * 5. Kata sandi salah, validasi gagal, atau error koneksi: nada peringatan lembut 2 ketukan rendah
 */
export function playErrorAlertSound(): void {
  if (!soundEnabled || soundVolume <= 0) return;
  const nowMs = Date.now();
  if (nowMs - lastErrorPlayedAt < 180) return;
  lastErrorPlayedAt = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return;

  playTone(ctx, {
    freq: 246.94,
    endFreq: 220,
    startOffset: 0,
    duration: 0.14,
    type: 'triangle',
    gainPeak: 0.14,
  });
  playTone(ctx, {
    freq: 196,
    endFreq: 174.61,
    startOffset: 0.15,
    duration: 0.2,
    type: 'triangle',
    gainPeak: 0.15,
  });
}
