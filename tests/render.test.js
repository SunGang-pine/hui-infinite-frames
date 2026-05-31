const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeParams,
  buildFrame,
  buildNestedRects,
  motionPhase,
  applyPreset,
  renderHuiSvg,
} = require('../script.js');

test('normalizeParams clamps controls to usable ranges', () => {
  const params = normalizeParams({
    layers: 200,
    inset: -4,
    thickness: 80,
    size: 99,
    rotation: 540,
    speed: 10,
    progress: 2,
    flow: 'sideways',
    theme: 'unknown',
    multiLayer: true,
    invert: false,
  });

  assert.equal(params.layers, 40);
  assert.equal(params.inset, 2);
  assert.equal(params.thickness, 80);
  assert.equal(params.size, 240);
  assert.equal(params.width, 240);
  assert.equal(params.height, 240);
  assert.equal(params.aspect, 'square');
  assert.equal(params.flow, 'inward');
  assert.equal(params.theme, 'paper');
  assert.equal(params.speed, 6);
  assert.equal(params.progress, 1);
  assert.equal(params.multiLayer, true);
  assert.equal(params.invert, false);
});

test('normalizeParams accepts motion modes and color themes', () => {
  const params = normalizeParams({
    flow: 'outward',
    theme: 'red',
  });

  assert.equal(params.flow, 'outward');
  assert.equal(params.theme, 'red');
});

test('normalizeParams supports rectangular screen-sized canvases', () => {
  const params = normalizeParams({
    aspect: 'screen',
    viewportWidth: 800,
    viewportHeight: 450,
  });

  assert.equal(params.width, 800);
  assert.equal(params.height, 450);
  assert.equal(params.aspect, 'screen');
});

test('buildFrame moves a single black frame inward as progress increases', () => {
  const outer = buildFrame({
    inset: 20,
    thickness: 12,
    size: 300,
    progress: 0,
    invert: false,
  });
  const inner = buildFrame({
    inset: 20,
    thickness: 12,
    size: 300,
    progress: 1,
    invert: false,
  });

  assert.deepEqual([outer.x, outer.y, outer.width, outer.height, outer.color], [0, 0, 300, 300, '#050505']);
  assert.deepEqual([inner.x, inner.y, inner.width, inner.height, inner.color], [120, 120, 60, 60, '#050505']);
});

test('buildNestedRects creates alternating black and white rectangles that move inward', () => {
  const rects = buildNestedRects({
    layers: 4,
    inset: 20,
    thickness: 12,
    size: 300,
    progress: 0.5,
    multiLayer: true,
    invert: false,
  });

  assert.equal(rects.length, 5);
  assert.deepEqual(
    rects.map((rect) => [rect.x, rect.y, rect.width, rect.height, rect.color]),
    [
      [-10, -10, 320, 320, '#f8f8f2'],
      [10, 10, 280, 280, '#050505'],
      [30, 30, 240, 240, '#f8f8f2'],
      [50, 50, 200, 200, '#050505'],
      [70, 70, 160, 160, '#f8f8f2'],
    ],
  );
});

test('buildNestedRects can move outward from the center directionally', () => {
  const before = buildNestedRects({
    layers: 2,
    inset: 20,
    size: 300,
    phase: 0.1,
    flow: 'outward',
    multiLayer: true,
  });
  const after = buildNestedRects({
    layers: 2,
    inset: 20,
    size: 300,
    phase: 0.6,
    flow: 'outward',
    multiLayer: true,
  });

  assert.ok(after[1].x < before[1].x);
});

test('buildNestedRects can render a static optical pattern', () => {
  const moving = buildNestedRects({
    layers: 2,
    inset: 20,
    size: 300,
    phase: 0.6,
    flow: 'inward',
    multiLayer: true,
  });
  const still = buildNestedRects({
    layers: 2,
    inset: 20,
    size: 300,
    phase: 0.6,
    flow: 'static',
    multiLayer: true,
  });

  assert.notEqual(moving[0].x, still[0].x);
  assert.equal(still[1].x, 0);
});

test('buildNestedRects preserves rectangular canvas proportions', () => {
  const rects = buildNestedRects({
    aspect: 'screen',
    viewportWidth: 400,
    viewportHeight: 240,
    layers: 2,
    inset: 20,
    progress: 0.5,
    multiLayer: true,
  });

  assert.deepEqual(
    rects.map((rect) => [rect.x, rect.y, rect.width, rect.height]),
    [
      [-10, -10, 420, 260],
      [10, 10, 380, 220],
      [30, 30, 340, 180],
    ],
  );
});

test('renderHuiSvg returns a white field with one black shrinking frame', () => {
  const svg = renderHuiSvg({
    inset: 16,
    thickness: 10,
    size: 320,
    speed: 0,
    progress: 0.5,
    invert: false,
  });

  assert.match(svg, /^<svg /);
  assert.equal(svg.match(/<rect /g).length, 1);
  assert.equal(svg.match(/<path /g).length, 1);
  assert.match(svg, /viewBox="0 0 320 320"/);
  assert.match(svg, /class="hui-field"/);
  assert.match(svg, /fill="#050505"/);
});

test('renderHuiSvg can render a rectangular screen-fit SVG', () => {
  const svg = renderHuiSvg({
    aspect: 'screen',
    viewportWidth: 800,
    viewportHeight: 450,
    layers: 4,
    multiLayer: true,
  });

  assert.match(svg, /viewBox="0 0 800 450"/);
  assert.match(svg, /width="800" height="450"/);
});

test('renderHuiSvg preserves width and height from normalized params', () => {
  const params = normalizeParams({
    aspect: 'screen',
    viewportWidth: 920,
    viewportHeight: 760,
    multiLayer: true,
  });
  const svg = renderHuiSvg(params);

  assert.match(svg, /viewBox="0 0 920 760"/);
});

test('renderHuiSvg can render multi-layer nested rectangles', () => {
  const svg = renderHuiSvg({
    layers: 5,
    inset: 18,
    thickness: 10,
    size: 360,
    speed: 0,
    progress: 0,
    multiLayer: true,
    invert: false,
  });

  assert.equal(svg.match(/class="hui-layer"/g).length, 6);
  assert.match(svg, /data-mode="multi"/);
});

test('renderHuiSvg includes flow and theme metadata', () => {
  const svg = renderHuiSvg({
    layers: 3,
    theme: 'blue',
    flow: 'bidirectional',
    multiLayer: true,
  });

  assert.match(svg, /data-flow="bidirectional"/);
  assert.match(svg, /data-theme="blue"/);
  assert.match(svg, /#e9f4ff/);
});

test('motionPhase grows forward instead of bouncing or resetting', () => {
  assert.equal(motionPhase(0, 1), 0);
  assert.equal(motionPhase(2.5, 1), 0.5);
  assert.equal(motionPhase(5, 1), 1);
  assert.ok(motionPhase(10, 1) > motionPhase(5, 1));
});

test('buildNestedRects is visually continuous across integer phase boundaries', () => {
  const beforeLoop = buildNestedRects({
    layers: 3,
    inset: 20,
    size: 300,
    phase: 0.99,
    multiLayer: true,
  });
  const afterLoop = buildNestedRects({
    layers: 3,
    inset: 20,
    size: 300,
    phase: 1,
    multiLayer: true,
  });

  assert.ok(Math.abs(beforeLoop[1].x - afterLoop[2].x) < 0.3);
  assert.equal(beforeLoop[1].color, afterLoop[2].color);
});

test('applyPreset returns tuned parameter sets without mutating current params', () => {
  const current = normalizeParams({
    layers: 8,
    inset: 20,
    thickness: 12,
    size: 620,
    speed: 1.2,
    multiLayer: true,
  });
  const dense = applyPreset(current, 'dense');

  assert.equal(current.layers, 8);
  assert.equal(dense.layers, 18);
  assert.equal(dense.inset, 10);
  assert.equal(dense.thickness, 7);
  assert.equal(dense.multiLayer, true);
});

test('new presets cover immersive viewing styles', () => {
  assert.equal(applyPreset({}, 'deepwell').layers, 28);
  assert.equal(applyPreset({}, 'breath').thickness, 28);
  assert.equal(applyPreset({}, 'scan').aspect, 'wide');
  assert.equal(applyPreset({}, 'mobile').aspect, 'tall');
});

test('applyPreset falls back to normalized current params for unknown presets', () => {
  const current = applyPreset({ layers: 9, inset: 24, multiLayer: true }, 'missing');

  assert.equal(current.layers, 9);
  assert.equal(current.inset, 24);
  assert.equal(current.multiLayer, true);
});
