import * as THREE from 'three';

// ======================================================
// 360° Auto Video Recorder (MediaRecorder + captureStream)
// + Screen Wake Lock API + visibilitychange Pause/Resume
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

export function createWakeLockManager(onStatus) {
  let sentinel = null;
  let userEnabled = false;
  let recordingActive = false;

  const isSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator && typeof navigator.wakeLock?.request === 'function';

  async function requestLock(silent = false) {
    if (!isSupported) {
      if (!silent) onStatus?.('เบราว์เซอร์ไม่รองรับกันพักจอ', 'warn');
      return false;
    }
    if (document.hidden) return false;
    if (sentinel && !sentinel.released) return true;
    try {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        sentinel = null;
        onStatus?.(null, 'sync');
      });
      if (!silent) onStatus?.('☀️ เปิดกันพักจอแล้ว', 'ok');
      else onStatus?.(null, 'sync');
      return true;
    } catch (err) {
      sentinel = null;
      if (!silent) onStatus?.('ขอสิทธิ์กันพักจอไม่สำเร็จ', 'warn');
      else onStatus?.(null, 'sync');
      return false;
    }
  }

  async function releaseLock(silent = false) {
    if (sentinel) {
      try { await sentinel.release(); } catch (_) {}
      sentinel = null;
    }
    if (!silent) onStatus?.('🌙 ปิดกันพักจอแล้ว', 'info');
    else onStatus?.(null, 'sync');
  }

  async function toggleUserLock() {
    if (!isSupported) {
      onStatus?.('เบราว์เซอร์ไม่รองรับกันพักจอ', 'warn');
      return false;
    }
    userEnabled = !userEnabled;
    if (userEnabled) {
      const ok = await requestLock(false);
      if (!ok) userEnabled = false;
      return ok;
    } else if (!recordingActive) {
      await releaseLock(false);
      return false;
    } else {
      onStatus?.('กำลังอัด 360° (เปิดกันพักจออัตโนมัติ)', 'info');
      return true;
    }
  }

  async function setRecordingLock(active) {
    recordingActive = !!active;
    if (recordingActive) {
      await requestLock(true);
    } else if (!userEnabled) {
      await releaseLock(true);
    }
  }

  async function handleVisibilityVisible() {
    if (userEnabled || recordingActive) {
      await requestLock(true);
    }
  }

  return {
    isSupported,
    isActive: () => !!(sentinel && !sentinel.released),
    isUserEnabled: () => userEnabled,
    toggleUserLock,
    setRecordingLock,
    handleVisibilityVisible
  };
}

export function createAuto360Recorder({ canvas, camera, controls, wakeLock, onStateChange, onNotice }) {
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
      wakeLock?.setRecordingLock(false);
      onStateChange?.({ active: false, paused: false, progress: 0 });
      if (blob.size > 0) {
        triggerDownload(blob);
        onNotice?.(`✅ บันทึกวิดีโอ 360° สำเร็จ (.${chosenExt})`, 'ok');
      }
    };

    startOffset.copy(camera.position).sub(controls.target);
    active = true;
    await wakeLock?.setRecordingLock(true);

    try {
      mediaRecorder.start(250);
    } catch (_) {
      active = false;
      cleanupStream();
      await wakeLock?.setRecordingLock(false);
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
      wakeLock?.setRecordingLock(false);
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
