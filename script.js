const DEFAULT_PARAMS = {
  layers: 8,
  inset: 20,
  thickness: 12,
  size: 620,
  aspect: 'square',
  flow: 'inward',
  theme: 'paper',
  speed: 1.2,
  progress: 0,
  phase: 0,
  multiLayer: false,
  invert: false,
};

const ASPECTS = new Set(['square', 'screen', 'wide', 'tall']);
const FLOWS = new Set(['inward', 'outward', 'bidirectional', 'static']);
const THEMES = {
  paper: { field: '#f8f8f2', dark: '#050505', light: '#f8f8f2' },
  inverse: { field: '#050505', dark: '#f8f8f2', light: '#050505' },
  warm: { field: '#f3ead6', dark: '#11100d', light: '#f3ead6' },
  red: { field: '#080202', dark: '#f33b32', light: '#080202' },
  blue: { field: '#07121f', dark: '#0a1726', light: '#e9f4ff' },
};

const PRESETS = {
  classic: {
    layers: 8,
    inset: 20,
    thickness: 12,
    speed: 1.2,
    multiLayer: true,
    invert: false,
    flow: 'inward',
    theme: 'paper',
  },
  dense: {
    layers: 18,
    inset: 10,
    thickness: 7,
    speed: 0.9,
    multiLayer: true,
    invert: false,
    flow: 'inward',
    theme: 'paper',
  },
  tunnel: {
    layers: 12,
    inset: 16,
    thickness: 18,
    speed: 1.8,
    multiLayer: true,
    invert: true,
    flow: 'inward',
    theme: 'inverse',
  },
  deepwell: {
    layers: 28,
    inset: 8,
    thickness: 6,
    speed: 0.65,
    multiLayer: true,
    invert: false,
    flow: 'inward',
    theme: 'paper',
  },
  breath: {
    layers: 9,
    inset: 28,
    thickness: 28,
    speed: 0.35,
    multiLayer: true,
    invert: false,
    flow: 'bidirectional',
    theme: 'warm',
  },
  scan: {
    layers: 14,
    inset: 18,
    thickness: 10,
    speed: 1.4,
    aspect: 'wide',
    multiLayer: true,
    invert: false,
    flow: 'inward',
    theme: 'blue',
  },
  mobile: {
    layers: 12,
    inset: 16,
    thickness: 12,
    speed: 0.9,
    aspect: 'tall',
    multiLayer: true,
    invert: false,
    flow: 'inward',
    theme: 'paper',
  },
};

function clamp(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(Math.max(number, min), max);
}

function resolveCanvasSize(raw = {}) {
  const size = Math.round(clamp(raw.size ?? DEFAULT_PARAMS.size, 240, 900));
  const aspect = ASPECTS.has(raw.aspect) ? raw.aspect : DEFAULT_PARAMS.aspect;

  if (aspect === 'screen') {
    return {
      aspect,
      size,
      width: Math.round(clamp(raw.viewportWidth ?? raw.width ?? size, 240, 1600)),
      height: Math.round(clamp(raw.viewportHeight ?? raw.height ?? size, 240, 1200)),
    };
  }

  if (aspect === 'wide') {
    return {
      aspect,
      size,
      width: Math.round(size * 1.35),
      height: Math.round(size * 0.76),
    };
  }

  if (aspect === 'tall') {
    return {
      aspect,
      size,
      width: Math.round(size * 0.72),
      height: Math.round(size * 1.22),
    };
  }

  return { aspect, size, width: size, height: size };
}

function normalizeParams(raw = {}) {
  const canvas = resolveCanvasSize(raw);

  return {
    layers: Math.round(clamp(raw.layers ?? DEFAULT_PARAMS.layers, 1, 40)),
    inset: clamp(raw.inset ?? DEFAULT_PARAMS.inset, 2, 80),
    thickness: clamp(raw.thickness ?? DEFAULT_PARAMS.thickness, 2, 80),
    size: canvas.size,
    width: canvas.width,
    height: canvas.height,
    aspect: canvas.aspect,
    flow: FLOWS.has(raw.flow) ? raw.flow : DEFAULT_PARAMS.flow,
    theme: THEMES[raw.theme] ? raw.theme : DEFAULT_PARAMS.theme,
    speed: clamp(raw.speed ?? DEFAULT_PARAMS.speed, 0, 6),
    progress: clamp(raw.progress ?? DEFAULT_PARAMS.progress, 0, 1),
    phase: Math.max(0, Number(raw.phase ?? raw.progress ?? DEFAULT_PARAMS.phase) || 0),
    multiLayer: Boolean(raw.multiLayer),
    invert: Boolean(raw.invert),
  };
}

function buildFrame(raw = {}) {
  const params = normalizeParams(raw);
  const colors = getColors(params);
  const minimumSide = Math.max(params.thickness * 2, params.inset * 3);
  const travel = Math.max(0, (Math.min(params.width, params.height) - minimumSide) / 2);
  const offset = travel * params.progress;
  const width = params.width - offset * 2;
  const height = params.height - offset * 2;

  return {
    x: offset,
    y: offset,
    width,
    height,
    color: colors.dark,
    holeColor: colors.light,
    strokeWidth: Math.min(params.thickness, width / 2, height / 2),
  };
}

function getColors(params) {
  const theme = THEMES[params.theme] || THEMES.paper;
  if (params.invert && params.theme === 'paper') {
    return THEMES.inverse;
  }
  return theme;
}

function buildFramePath(frame) {
  const outerLeft = frame.x;
  const outerTop = frame.y;
  const outerRight = frame.x + frame.width;
  const outerBottom = frame.y + frame.height;
  const innerLeft = frame.x + frame.strokeWidth;
  const innerTop = frame.y + frame.strokeWidth;
  const innerRight = frame.x + frame.width - frame.strokeWidth;
  const innerBottom = frame.y + frame.height - frame.strokeWidth;

  return [
    `M ${outerLeft} ${outerTop} H ${outerRight} V ${outerBottom} H ${outerLeft} Z`,
    `M ${innerLeft} ${innerTop} V ${innerBottom} H ${innerRight} V ${innerTop} Z`,
  ].join(' ');
}

function buildNestedRects(raw = {}) {
  const params = normalizeParams(raw);
  const colors = getColors(params);
  const rects = [];
  const phase = params.flow === 'static' ? 0 : params.phase;
  const phaseStep = Math.floor(phase);
  const phaseFraction = phase - phaseStep;
  const direction = params.flow === 'outward' ? -1 : 1;

  for (let index = -1; index < params.layers; index += 1) {
    const offset = (index + direction * phaseFraction) * params.inset;
    const width = params.width - offset * 2;
    const height = params.height - offset * 2;
    if (width <= 0 || height <= 0) break;
    const darkLayer = (index + phaseStep) % 2 === 0;

    rects.push({
      x: offset,
      y: offset,
      width,
      height,
      color: darkLayer ? colors.dark : colors.light,
    });
  }

  return rects;
}

function motionPhase(elapsedSeconds, speed) {
  return elapsedSeconds * Math.max(speed, 0) * 0.2;
}

function applyPreset(current, name) {
  return normalizeParams({
    ...current,
    ...(PRESETS[name] || {}),
  });
}

function renderHuiSvg(raw = {}) {
  const params = normalizeParams(raw);
  const colors = getColors(params);
  const fieldColor = colors.field;
  let artwork = '';

  if (params.multiLayer) {
    const rects = buildNestedRects(params);
    const mirrored = params.flow === 'bidirectional'
      ? buildNestedRects({ ...params, flow: 'outward', phase: params.phase + 0.5 }).map((rect) => ({ ...rect, opacity: 0.34 }))
      : [];
    artwork = [...rects, ...mirrored]
      .map((rect) => `<rect class="hui-layer" x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" fill="${rect.color}"${rect.opacity ? ` opacity="${rect.opacity}"` : ''} />`)
      .join('');
  } else {
    const frame = buildFrame(params);
    artwork = `<path d="${buildFramePath(frame)}" fill="${frame.color}" fill-rule="evenodd" />`;
  }

  return `<svg class="hui-svg" data-mode="${params.multiLayer ? 'multi' : 'single'}" data-aspect="${params.aspect}" data-flow="${params.flow}" data-theme="${params.theme}" viewBox="0 0 ${params.width} ${params.height}" width="${params.width}" height="${params.height}" role="img" aria-label="Black and white rectangles shrinking inward"><rect class="hui-field" x="0" y="0" width="${params.width}" height="${params.height}" fill="${fieldColor}" />${artwork}</svg>`;
}

function readControls(root, viewport = {}) {
  return normalizeParams({
    layers: root.querySelector('[name="layers"]').value,
    inset: root.querySelector('[name="inset"]').value,
    thickness: root.querySelector('[name="thickness"]').value,
    size: root.querySelector('[name="size"]').value,
    aspect: root.querySelector('[name="aspect"]').value,
    flow: root.querySelector('[name="flow"]').value,
    theme: root.querySelector('[name="theme"]').value,
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    speed: root.querySelector('[name="speed"]').value,
    progress: Number(root.querySelector('[name="phase"]').value) / 100,
    multiLayer: root.querySelector('[name="multiLayer"]').checked,
    invert: root.querySelector('[name="invert"]').checked,
  });
}

function updateOutputs(root, params, autoMotion, progress) {
  const values = {
    layers: params.layers,
    inset: params.inset,
    thickness: params.thickness,
    size: params.size,
    flow: params.flow,
    theme: params.theme,
    canvas: `${params.width}x${params.height}`,
    progress: `${Math.round(progress * 100)}%`,
    phase: Math.round(progress * 100),
    speed: params.speed.toFixed(1),
  };

  Object.entries(values).forEach(([name, value]) => {
    const output = root.querySelector(`[data-output="${name}"]`);
    if (output) output.textContent = value;
  });

  const motionOutput = root.querySelector('[data-output="motion"]');
  if (motionOutput) motionOutput.textContent = autoMotion ? 'ON' : 'OFF';

  const phaseInput = root.querySelector('[name="phase"]');
  if (phaseInput && autoMotion) phaseInput.value = String(Math.round(progress * 100));
}

function writeControls(root, params) {
  Object.entries({
    layers: params.layers,
    inset: params.inset,
    thickness: params.thickness,
    size: params.size,
    speed: params.speed,
    phase: Math.round(params.progress * 100),
  }).forEach(([name, value]) => {
    const input = root.querySelector(`[name="${name}"]`);
    if (input) input.value = String(value);
  });

  const aspect = root.querySelector('[name="aspect"]');
  if (aspect) aspect.value = params.aspect;

  const flow = root.querySelector('[name="flow"]');
  if (flow) flow.value = params.flow;

  const theme = root.querySelector('[name="theme"]');
  if (theme) theme.value = params.theme;

  const multiLayer = root.querySelector('[name="multiLayer"]');
  if (multiLayer) multiLayer.checked = params.multiLayer;

  const invert = root.querySelector('[name="invert"]');
  if (invert) invert.checked = params.invert;
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function svgToImageUrl(svgText) {
  const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  return URL.createObjectURL(blob);
}

function drawSvgToCanvas(svgText, width, height) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    const image = new Image();
    const url = svgToImageUrl(svgText);

    image.onload = () => {
      context.drawImage(image, 0, 0, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unable to render SVG export'));
    };
    image.src = url;
  });
}

async function downloadPng(filename, svgText, width, height) {
  const canvas = await drawSvgToCanvas(svgText, width, height);
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
}

function setButtonBusy(button, label) {
  if (!button) return () => {};
  const original = button.textContent;
  button.disabled = true;
  button.textContent = label;
  return () => {
    button.disabled = false;
    button.textContent = original;
  };
}

function initHuiApp(documentRef = document) {
  const root = documentRef.querySelector('[data-hui-app]');
  if (!root) return;

  const stage = root.querySelector('[data-stage]');
  const form = root.querySelector('[data-controls]');
  const motion = root.querySelector('[name="motion"]');
  const workbench = root.querySelector('.workbench');
  let animationFrame = 0;
  let startTime = 0;
  let manualProgress = 0;
  let touchStart = null;
  let lastTap = 0;

  function getStageSize() {
    const rect = stage.getBoundingClientRect();
    return {
      width: Math.max(240, Math.round(rect.width)),
      height: Math.max(240, Math.round(rect.height)),
    };
  }

  function render(time = 0) {
    const params = readControls(form, getStageSize());
    const autoMotion = motion.checked;

    if (autoMotion) {
      if (!startTime) startTime = time;
      const elapsed = (time - startTime) / 1000;
      params.phase = motionPhase(elapsed, params.speed);
      params.progress = params.phase % 1;
      manualProgress = params.progress;
    } else {
      startTime = 0;
      manualProgress = params.progress;
      params.phase = params.progress;
    }

    stage.innerHTML = renderHuiSvg(params);
    updateOutputs(root, params, autoMotion, params.progress);

    if (autoMotion) {
      animationFrame = requestAnimationFrame(render);
    }
  }

  function requestRender() {
    cancelAnimationFrame(animationFrame);
    render(0);
    if (motion.checked) {
      animationFrame = requestAnimationFrame(render);
    }
  }

  form.addEventListener('input', requestRender);
  form.addEventListener('change', requestRender);
  root.querySelectorAll('[data-preset]').forEach((button) => {
    button.addEventListener('click', () => {
      const params = applyPreset(readControls(form), button.dataset.preset);
      writeControls(form, params);
      requestRender();
    });
  });
  root.querySelector('[data-export-svg]')?.addEventListener('click', () => {
    downloadText('hui.svg', stage.innerHTML);
  });
  root.querySelector('[data-export-png]')?.addEventListener('click', async () => {
    const params = readControls(form, getStageSize());
    await downloadPng('hui.png', stage.innerHTML, params.width, params.height);
  });
  root.querySelector('[data-record-webm]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const restore = setButtonBusy(button, '录制中');
    const params = readControls(form, getStageSize());
    const canvas = await drawSvgToCanvas(stage.innerHTML, params.width, params.height);
    const context = canvas.getContext('2d');
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = [];
    let frame = 0;

    recorder.ondataavailable = (recordEvent) => {
      if (recordEvent.data.size) chunks.push(recordEvent.data);
    };
    recorder.onstop = () => {
      const url = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'hui-loop.webm';
      link.click();
      URL.revokeObjectURL(url);
      restore();
    };

    recorder.start();
    const interval = window.setInterval(async () => {
      const next = normalizeParams({ ...readControls(form, getStageSize()), phase: frame / 30 });
      const nextCanvas = await drawSvgToCanvas(renderHuiSvg(next), next.width, next.height);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(nextCanvas, 0, 0);
      frame += 1;
      if (frame >= 150) {
        window.clearInterval(interval);
        recorder.stop();
      }
    }, 1000 / 30);
  });
  root.querySelector('[data-immersive]')?.addEventListener('click', () => {
    root.classList.toggle('is-immersive');
    requestAnimationFrame(requestRender);
  });
  root.querySelector('[data-fullscreen]')?.addEventListener('click', async () => {
    if (!document.fullscreenElement) {
      await workbench.requestFullscreen?.();
    } else {
      await document.exitFullscreen?.();
    }
    requestAnimationFrame(requestRender);
  });
  workbench.addEventListener('click', () => {
    if (root.classList.contains('is-immersive')) {
      root.classList.remove('is-immersive');
      requestAnimationFrame(requestRender);
    }
  });
  workbench.addEventListener('touchstart', (event) => {
    const touch = event.changedTouches[0];
    touchStart = { x: touch.clientX, y: touch.clientY, time: Date.now() };
  }, { passive: true });
  workbench.addEventListener('touchend', (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.x;
    const dy = touch.clientY - touchStart.y;
    const now = Date.now();

    if (now - lastTap < 320 && Math.abs(dx) < 18 && Math.abs(dy) < 18) {
      root.classList.toggle('is-immersive');
      requestAnimationFrame(requestRender);
    } else if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 24) {
      motion.checked = false;
      const phase = form.querySelector('[name="phase"]');
      phase.value = String(Math.round(clamp(Number(phase.value) + dx / 4, 0, 100)));
      requestRender();
    } else if (Math.abs(dy) > 24) {
      const speed = form.querySelector('[name="speed"]');
      speed.value = String(clamp(Number(speed.value) - dy / 120, 0, 6).toFixed(1));
      requestRender();
    }

    lastTap = now;
    touchStart = null;
  }, { passive: true });
  document.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() === 'i') {
      root.classList.toggle('is-immersive');
      requestAnimationFrame(requestRender);
    }
    if (event.key === 'Escape' && root.classList.contains('is-immersive')) {
      root.classList.remove('is-immersive');
      requestAnimationFrame(requestRender);
    }
  });
  document.addEventListener('fullscreenchange', () => {
    requestAnimationFrame(requestRender);
  });
  window.addEventListener('resize', requestRender);
  requestRender();
}

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => initHuiApp(document));
}

if (typeof module !== 'undefined') {
  module.exports = {
    DEFAULT_PARAMS,
    normalizeParams,
    resolveCanvasSize,
    buildFrame,
    buildNestedRects,
    motionPhase,
    applyPreset,
    renderHuiSvg,
  };
}
