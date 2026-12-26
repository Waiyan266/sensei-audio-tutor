/* ==========================================================
   Sensei Audio Tutor — Audio Encoder (WAV + MP3) & Waveform
   ========================================================== */

window.SenseiAudio = (() => {
  function pcmToWavBlob(pcmBytes, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const dataSize = pcmBytes.length;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    new Uint8Array(buffer, 44).set(pcmBytes);
    return new Blob([buffer], { type: 'audio/wav' });
  }

  function pcmToMp3Blob(pcmBytes, sampleRate = 24000, kbps = 64) {
    if (!window.lamejs || !window.lamejs.Mp3Encoder) {
      return null;
    }
    try {
      // Ensure even byte length for Int16Array
      const byteLen = pcmBytes.length - (pcmBytes.length % 2);
      const samples = new Int16Array(pcmBytes.buffer, pcmBytes.byteOffset, byteLen / 2);
      const encoder = new lamejs.Mp3Encoder(1, sampleRate, kbps);
      const blockSize = 1152;
      const chunks = [];

      for (let i = 0; i < samples.length; i += blockSize) {
        const slice = samples.subarray(i, i + blockSize);
        const buf = encoder.encodeBuffer(slice);
        if (buf.length > 0) chunks.push(buf);
      }
      const end = encoder.flush();
      if (end.length > 0) chunks.push(end);
      return new Blob(chunks, { type: 'audio/mpeg' });
    } catch (err) {
      console.warn('MP3 encoding failed:', err);
      return null;
    }
  }

  function extractPeaksFromPcm(pcmBytes, barCount = 96) {
    const byteLen = pcmBytes.length - (pcmBytes.length % 2);
    const sampleCount = byteLen / 2;
    if (sampleCount <= 0) return new Array(barCount).fill(0.18);

    const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, byteLen);
    const step = Math.max(1, Math.floor(sampleCount / barCount));
    const raw = [];
    let maxPeak = 0.001;

    for (let b = 0; b < barCount; b++) {
      const start = b * step;
      const end = Math.min(sampleCount, start + step);
      let peak = 0;
      const stride = Math.max(1, Math.floor((end - start) / 64));
      for (let i = start; i < end; i += stride) {
        const val = Math.abs(view.getInt16(i * 2, true)) / 32768;
        if (val > peak) peak = val;
      }
      raw.push(peak);
      if (peak > maxPeak) maxPeak = peak;
    }

    return raw.map((p) => Math.max(0.1, Math.min(1, p / maxPeak)));
  }

  async function extractPeaksFromBlob(blob, barCount = 96) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return createIdlePeaks(barCount);
      const ctx = new AudioCtx();
      const ab = await blob.arrayBuffer();
      const decoded = await ctx.decodeAudioData(ab);
      const channel = decoded.getChannelData(0);
      const step = Math.max(1, Math.floor(channel.length / barCount));
      const raw = [];
      let maxPeak = 0.001;

      for (let b = 0; b < barCount; b++) {
        const start = b * step;
        const end = Math.min(channel.length, start + step);
        let peak = 0;
        const stride = Math.max(1, Math.floor((end - start) / 64));
        for (let i = start; i < end; i += stride) {
          const val = Math.abs(channel[i]);
          if (val > peak) peak = val;
        }
        raw.push(peak);
        if (peak > maxPeak) maxPeak = peak;
      }
      try { await ctx.close(); } catch {}
      return raw.map((p) => Math.max(0.1, Math.min(1, p / maxPeak)));
    } catch {
      return createIdlePeaks(barCount);
    }
  }

  function createIdlePeaks(barCount = 96) {
    const arr = [];
    for (let i = 0; i < barCount; i++) {
      const wave = 0.25 + 0.16 * Math.abs(Math.sin(i * 0.28)) + 0.08 * Math.cos(i * 0.71);
      arr.push(Math.min(0.65, Math.max(0.12, wave)));
    }
    return arr;
  }

  function drawWaveform(canvas, peaks, progress = 0, hoverRatio = null) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const styles = getComputedStyle(document.documentElement);
    const playedColor = styles.getPropertyValue('--accent-indigo').trim() || '#2B4C7E';
    const unplayedColor = styles.getPropertyValue('--border-strong').trim() || '#D2C9BC';
    const hoverColor = styles.getPropertyValue('--accent-vermilion').trim() || '#C84B31';

    const count = peaks.length || 1;
    const gap = Math.max(2, Math.min(4, width / count * 0.34));
    const barW = Math.max(2, (width - gap * (count - 1)) / count);
    const totalW = count * barW + (count - 1) * gap;
    const startX = Math.max(0, (width - totalW) / 2);

    const midY = height / 2;
    const maxBarH = height * 0.84;
    const clampedProg = Math.max(0, Math.min(1, progress));

    for (let i = 0; i < count; i++) {
      const ratio = (i + 0.5) / count;
      const amp = Math.max(0.1, Math.min(1, peaks[i] || 0.15));
      const bh = Math.max(4, amp * maxBarH);
      const x = startX + i * (barW + gap);
      const y = midY - bh / 2;
      const r = Math.min(barW / 2, 3);

      let color = ratio <= clampedProg ? playedColor : unplayedColor;
      if (hoverRatio !== null && Math.abs(ratio - hoverRatio) < (1 / count) * 0.9) {
        color = hoverColor;
      }

      ctx.fillStyle = color;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, barW, bh, r);
      } else {
        ctx.rect(x, y, barW, bh);
      }
      ctx.fill();
    }

    // Playhead cursor line
    if (clampedProg > 0 && clampedProg < 1) {
      const px = startX + clampedProg * totalW;
      ctx.fillStyle = hoverColor;
      ctx.fillRect(px - 1, 2, 2, height - 4);
    }
  }

  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function triggerDownload(blob, filename) {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function sanitizeFilename(name) {
    return String(name || 'sensei_lesson')
      .replace(/[\\/:*?"<>|\s]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'sensei_lesson';
  }

  return {
    pcmToWavBlob,
    pcmToMp3Blob,
    extractPeaksFromPcm,
    extractPeaksFromBlob,
    createIdlePeaks,
    drawWaveform,
    formatTime,
    triggerDownload,
    sanitizeFilename
  };
})();
