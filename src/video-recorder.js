import * as THREE from 'three';

// ======================================================
// 360° Auto Video Recorder (MediaRecorder + captureStream)
// + visibilitychange Pause/Resume
// ======================================================
// 100% client-side, zero backend, zero paid API.

const _orbitOffset = new THREE.Vector3();

function pickSupportedMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return { mimeType: '', ext: 'webm' };
  }
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' }
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    } catch (_) {}
  }
  return { mimeType: '', ext: 'webm' };
}

export function createAuto360Recorder({ canvas, camera, controls, onStateChange, onNotice }) {
  let mediaRecorder = null;
  let stream = null;
  let chunks = [];
  let active = false;
  let paused = false;
  let elapsed = 0;
  let durationSec = 10.0;
  let startOffset = new THREE.Vector3();
  let fileLabel = 'life3d';
  let chosenExt = 'webm';

  function cleanupStream() {
    if (stream) {
      try { stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      stream = null;
    }
  }

  function triggerDownload(blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    a.href = url;
    a.download = `${fileLabel}_360_${stamp}.${chosenExt}`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1500);
  }

  async function start(label = 'student_01', duration = 10.0) {
    if (active) {
      stop();
      return false;
    }
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      onNotice?.('เบราว์เซอร์นี้ไม่รองรับการอัดวิดีโออัตโนมัติ', 'warn');
      return false;
    }

    const { mimeType, ext } = pickSupportedMimeType();
    chosenExt = ext;
    fileLabel = label || 'life3d';
    durationSec = Math.max(4, duration);
    elapsed = 0;
    paused = false;
    chunks = [];

    try {
      stream = canvas.captureStream(30);
      const opts = mimeType ? { mimeType, videoBitsPerSecond: 4_500_000 } : { videoBitsPerSecond: 4_500_000 };
      mediaRecorder = new MediaRecorder(stream, opts);
    } catch (err) {
      cleanupStream();
      onNotice?.('เริ่มอัดวิดีโอไม่สำเร็จ กรุณาลองใหม่', 'warn');
      return false;
    }

    mediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    mediaRecorder.onstop = () => {
      const blobType = mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: blobType });
      chunks = [];
      cleanupStream();
      active = false;
      paused = false;
      onStateChange?.({ active: false, paused: false, progress: 0 });
      if (blob.size > 0) {
        triggerDownload(blob);
        onNotice?.(`✅ บันทึกวิดีโอ 360° สำเร็จ (.${chosenExt})`, 'ok');
      }
    };

    startOffset.copy(camera.position).sub(controls.target);
    active = true;

    try {
      mediaRecorder.start(250);
    } catch (_) {
      active = false;
      cleanupStream();
      onNotice?.('ไม่สามารถเริ่ม MediaRecorder ได้', 'warn');
      return false;
    }

    onNotice?.('🔴 เริ่มอัดวิดีโอหมุน 360° (1 รอบ)', 'ok');
    onStateChange?.({ active: true, paused: false, progress: 0 });
    return true;
  }

  function stop() {
    if (!active) return;
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      try { mediaRecorder.stop(); } catch (_) {}
    } else {
      active = false;
      paused = false;
      cleanupStream();
      onStateChange?.({ active: false, paused: false, progress: 0 });
    }
  }

  function pauseForHiddenTab() {
    if (!active || paused) return;
    paused = true;
    if (mediaRecorder && mediaRecorder.state === 'recording' && typeof mediaRecorder.pause === 'function') {
      try { mediaRecorder.pause(); } catch (_) {}
    }
    onStateChange?.({ active: true, paused: true, progress: Math.round((elapsed / durationSec) * 100) });
    onNotice?.('⏸️ พักการอัดวิดีโอชั่วคราว (สลับแท็บ/พักจอ)', 'warn');
  }

  function resumeFromVisibleTab() {
    if (!active || !paused) return;
    paused = false;
    if (mediaRecorder && mediaRecorder.state === 'paused' && typeof mediaRecorder.resume === 'function') {
      try { mediaRecorder.resume(); } catch (_) {}
    }
    onStateChange?.({ active: true, paused: false, progress: Math.round((elapsed / durationSec) * 100) });
    onNotice?.('▶️ อัดวิดีโอ 360° ต่อแล้ว', 'ok');
  }

  function update(dt) {
    if (!active || paused) return;
    elapsed += dt;
    const ratio = Math.min(1, elapsed / durationSec);
    const angle = ratio * Math.PI * 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    _orbitOffset.set(
      startOffset.x * cosA + startOffset.z * sinA,
      startOffset.y,
      -startOffset.x * sinA + startOffset.z * cosA
    );
    camera.position.copy(controls.target).add(_orbitOffset);
    camera.lookAt(controls.target);

    onStateChange?.({ active: true, paused: false, progress: Math.round(ratio * 100) });

    if (ratio >= 1) {
      stop();
    }
  }

  return {
    start,
    stop,
    update,
    pauseForHiddenTab,
    resumeFromVisibleTab,
    isActive: () => active,
    isPaused: () => paused
  };
}

/**
 * Fixed / Free-Camera Video Recorder (MediaRecorder + Dark Studio Backdrop Compositing)
 * Records the user's current camera angle without auto-orbiting; user remains free to orbit,
 * zoom, trigger mask transformations, or change expressions while recording.
 */
export function createFreeCameraRecorder({ canvas, onStateChange, onNotice }) {
  let mediaRecorder = null;
  let stream = null;
  let chunks = [];
  let active = false;
  let paused = false;
  let elapsed = 0;
  let maxDurationSec = 60.0;
  let fileLabel = 'life3d';
  let chosenExt = 'webm';
  let lastShownSec = -1;

  // Offscreen compositing canvas for dark studio gradient backdrop (matches real viewport)
  const compCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const compCtx = compCanvas ? compCanvas.getContext('2d') : null;

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function syncCompositeSize() {
    if (!compCanvas || !canvas) return;
    const srcW = Math.max(2, canvas.width || 720);
    const srcH = Math.max(2, canvas.height || 1280);
    const maxEdge = 1280;
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const targetW = Math.max(2, Math.round((srcW * scale) / 2) * 2);
    const targetH = Math.max(2, Math.round((srcH * scale) / 2) * 2);
    if (compCanvas.width !== targetW || compCanvas.height !== targetH) {
      compCanvas.width = targetW;
      compCanvas.height = targetH;
    }
  }

  function drawCompositeFrame() {
    if (!compCanvas || !compCtx || !canvas) return;
    const w = compCanvas.width;
    const h = compCanvas.height;
    const bgGrad = compCtx.createRadialGradient(
      w * 0.5, h * 0.48, Math.min(w, h) * 0.08,
      w * 0.5, h * 0.5, Math.max(w, h) * 0.72
    );
    bgGrad.addColorStop(0, '#252b36');
    bgGrad.addColorStop(1, '#0f1218');
    compCtx.fillStyle = bgGrad;
    compCtx.fillRect(0, 0, w, h);
    compCtx.drawImage(canvas, 0, 0, w, h);
  }

  function cleanupStream() {
    if (stream) {
      try { stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      stream = null;
    }
  }

  function triggerDownload(blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    a.href = url;
    a.download = `${fileLabel}_clip_${stamp}.${chosenExt}`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1500);
  }

  async function start(label = 'student_01', maxSec = 60.0) {
    if (active) {
      stop();
      return false;
    }
    const captureTarget = (compCanvas && compCtx && typeof compCanvas.captureStream === 'function')
      ? compCanvas
      : canvas;

    if (!captureTarget || typeof captureTarget.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      onNotice?.('เบราว์เซอร์นี้ไม่รองรับการอัดวิดีโอ', 'warn');
      return false;
    }

    const { mimeType, ext } = pickSupportedMimeType();
    chosenExt = ext;
    fileLabel = label || 'life3d';
    maxDurationSec = Math.max(10, maxSec);
    elapsed = 0;
    paused = false;
    lastShownSec = 0;
    chunks = [];

    syncCompositeSize();
    drawCompositeFrame();

    try {
      stream = captureTarget.captureStream(30);
      const opts = mimeType ? { mimeType, videoBitsPerSecond: 4_500_000 } : { videoBitsPerSecond: 4_500_000 };
      mediaRecorder = new MediaRecorder(stream, opts);
    } catch (err) {
      cleanupStream();
      onNotice?.('เริ่มอัดคลิปไม่สำเร็จ กรุณาลองใหม่', 'warn');
      return false;
    }

    mediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    mediaRecorder.onstop = () => {
      const blobType = mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: blobType });
      chunks = [];
      cleanupStream();
      active = false;
      paused = false;
      lastShownSec = -1;
      onStateChange?.({ active: false, paused: false, elapsedSec: 0, timeText: '00:00' });
      if (blob.size > 0) {
        triggerDownload(blob);
        onNotice?.(`✅ บันทึกคลิปวิดีโอสำเร็จ (.${chosenExt})`, 'ok');
      }
    };

    active = true;

    try {
      mediaRecorder.start(250);
    } catch (_) {
      active = false;
      cleanupStream();
      onNotice?.('ไม่สามารถเริ่ม MediaRecorder ได้', 'warn');
      return false;
    }

    onNotice?.('🔴 เริ่มอัดคลิปแล้ว (กดปุ่มเดิมอีกครั้งเพื่อหยุดและบันทึก)', 'ok');
    onStateChange?.({ active: true, paused: false, elapsedSec: 0, timeText: '00:00' });
    return true;
  }

  function stop() {
    if (!active) return;
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      try { mediaRecorder.stop(); } catch (_) {}
    } else {
      active = false;
      paused = false;
      lastShownSec = -1;
      cleanupStream();
      onStateChange?.({ active: false, paused: false, elapsedSec: 0, timeText: '00:00' });
    }
  }

  function pauseForHiddenTab() {
    if (!active || paused) return;
    paused = true;
    if (mediaRecorder && mediaRecorder.state === 'recording' && typeof mediaRecorder.pause === 'function') {
      try { mediaRecorder.pause(); } catch (_) {}
    }
    onStateChange?.({ active: true, paused: true, elapsedSec: elapsed, timeText: formatMMSS(elapsed) });
    onNotice?.('⏸️ พักการอัดคลิปชั่วคราว (สลับแท็บ/พักจอ)', 'warn');
  }

  function resumeFromVisibleTab() {
    if (!active || !paused) return;
    paused = false;
    if (mediaRecorder && mediaRecorder.state === 'paused' && typeof mediaRecorder.resume === 'function') {
      try { mediaRecorder.resume(); } catch (_) {}
    }
    onStateChange?.({ active: true, paused: false, elapsedSec: elapsed, timeText: formatMMSS(elapsed) });
    onNotice?.('▶️ อัดคลิปต่อแล้ว', 'ok');
  }

  function update(dt) {
    if (!active || paused) return;
    elapsed += dt;
    drawCompositeFrame();

    const sec = Math.floor(elapsed);
    if (sec !== lastShownSec) {
      lastShownSec = sec;
      onStateChange?.({ active: true, paused: false, elapsedSec: elapsed, timeText: formatMMSS(elapsed) });
    }

    if (elapsed >= maxDurationSec) {
      onNotice?.('⏱️ ครบเวลาสูงสุด 60 วินาที กำลังบันทึกไฟล์...', 'info');
      stop();
    }
  }

  return {
    start,
    stop,
    update,
    pauseForHiddenTab,
    resumeFromVisibleTab,
    isActive: () => active,
    isPaused: () => paused
  };
}

