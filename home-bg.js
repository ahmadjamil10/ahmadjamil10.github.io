
// ================== KNOBS ==================
const PARTICLES    = 1500;      // base count at the reference viewport
const CELL_ASPECT  = 0.55;      // aspect ratio of each convection roll
const FLOW_SPEED   = 0.27;      // calm, viscous fluid circulation speed
const DRIFT_SPEED  = 0.00018;   // slow horizontal phase wander of the rolls
const NOISE_WOBBLE = 0.0045;    // boundary-layer turbulence scale
const FADE         = 0.14;      // motion trail persistence
const MAX_ALPHA    = 0.55;      // peak opacity in open margins
const CENTER_DIM   = 0.4;       // dims tracers behind central text column
const REFERENCE_WIDTH = 1440;
const REFERENCE_HEIGHT = 900;
const ROLLS_ACROSS = 2;
const MAX_PARTICLES = 3000;
const FIELD_CELL_SIZE = 15;
const FIELD_DECAY = 0.92;
const FIELD_DEPOSIT = 0.015;
const FIELD_ALPHA_SCALE = 0.35;
const FIELD_MAX_ALPHA = 0.12;
// ==========================================


const canvas = document.getElementById('home-bg');
const ctx = canvas.getContext('2d');
const colorFieldCanvas = document.createElement('canvas');
const colorFieldCtx = colorFieldCanvas.getContext('2d');
const FLOW_BACKGROUND = '#eef2f5'; //Default #EEF2F5

function hex2rgb(h){
  h = h.replace('#','');
  return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
}

// Temperature gradient: amber through petrol navy to beige
const TEMP_PALETTE = [
  '#9AADB9', // Steel blue
  '#C2CDD3', // Darker paper
  '#C28F45'  // Muted amber
].map(hex2rgb);

function colorByTemp(temp){
  const t = Math.max(0, Math.min(0.9999, temp)) * (TEMP_PALETTE.length - 1);
  const i = Math.floor(t), f = t - i;
  const c0 = TEMP_PALETTE[i], c1 = TEMP_PALETTE[i + 1];
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * f),
    Math.round(c0[1] + (c1[1] - c0[1]) * f),
    Math.round(c0[2] + (c1[2] - c0[2]) * f)
  ];
}

// ---- Lightweight 3D Perlin Noise for natural thermal plume wavering ----
const perm = (function(){
  const p = []; for (let i=0;i<256;i++) p[i]=i;
  for (let i=255;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const t=p[i]; p[i]=p[j]; p[j]=t; }
  const q = new Uint8Array(512); for (let i=0;i<512;i++) q[i]=p[i&255]; return q;
})();
const fade = t => t*t*t*(t*(t*6-15)+10);
const lerp = (a,b,t) => a+t*(b-a);
function grad(h,x,y,z){ const u=h<8?x:y; const v=h<4?y:(h===12||h===14?x:z); return ((h&1)?-u:u)+((h&2)?-v:v); }
function perlin(x,y,z){
  const X=Math.floor(x)&255, Y=Math.floor(y)&255, Z=Math.floor(z)&255;
  x-=Math.floor(x); y-=Math.floor(y); z-=Math.floor(z);
  const u=fade(x), v=fade(y), w=fade(z);
  const A=perm[X]+Y, AA=perm[A]+Z, AB=perm[A+1]+Z, B=perm[X+1]+Y, BA=perm[B]+Z, BB=perm[B+1]+Z;
  return lerp(
    lerp(lerp(grad(perm[AA],x,y,z),   grad(perm[BA],x-1,y,z),   u),
         lerp(grad(perm[AB],x,y-1,z), grad(perm[BB],x-1,y-1,z), u), v),
    lerp(lerp(grad(perm[AA+1],x,y,z-1),   grad(perm[BA+1],x-1,y,z-1),   u),
         lerp(grad(perm[AB+1],x,y-1,z-1), grad(perm[BB+1],x-1,y-1,z-1), u), v),
    w);
}

// Analytical Rayleigh-Bénard Stream Function:
// psi(x, y) = sin(kx * x) * sin(pi * y / H)
// Velocity is incompressible: vx = d(psi)/dy, vy = -d(psi)/dx
const velocityResult = { vx: 0, vy: 0 };
function convectionVelocity(x, y, phase, z, cellWidth, flowScale){
  const kx = Math.PI / cellWidth;
  const ky = Math.PI / H;

  // Keep the turbulence texture proportional to the convection rolls
  const noiseScale = NOISE_WOBBLE / flowScale;
  const warp = perlin(x * noiseScale, y * noiseScale, z) * 60 * flowScale;
  const xEff = x + warp + phase;
  const yClamped = Math.max(4, Math.min(H - 4, y));

  let vx =  Math.sin(kx * xEff) * Math.cos(ky * yClamped);
  let vy = -Math.cos(kx * xEff) * Math.sin(ky * yClamped);

  // Normalize slightly while preserving slow stagnation at cell centers
  const mag = Math.hypot(vx, vy);
  if (mag > 0.001) {
    const scale = Math.pow(mag, 0.45) / mag;
    vx *= scale;
    vy *= scale;
  }

  velocityResult.vx = vx;
  velocityResult.vy = vy;
  return velocityResult;
}

// Softly attenuates dots over the central reading column
function readabilityMask(x, y){
  const dx = (x - W * 0.5) / Math.max(220, W * 0.24);
  const dy = (y - H * 0.48) / Math.max(260, H * 0.36);
  const d2 = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, (d2 - 0.25) / 1.15));
  const smooth = t * t * (3 - 2 * t);
  return CENTER_DIM + (1 - CENTER_DIM) * smooth;
}

let W, H, dpr, parts = [], zoff = Math.random() * 50;
let fieldCols = 0, fieldRows = 0;
let fieldMass = new Float32Array(0);
let fieldTempMass = new Float32Array(0);
let nextFieldMass = new Float32Array(0);
let nextFieldTempMass = new Float32Array(0);
let fieldImage = null;

function resizeColorField(){
  fieldCols = W > 0 ? Math.ceil(W / FIELD_CELL_SIZE) : 0;
  fieldRows = H > 0 ? Math.ceil(H / FIELD_CELL_SIZE) : 0;
  colorFieldCanvas.width = fieldCols;
  colorFieldCanvas.height = fieldRows;

  const fieldSize = fieldCols * fieldRows;
  fieldMass = new Float32Array(fieldSize);
  fieldTempMass = new Float32Array(fieldSize);
  nextFieldMass = new Float32Array(fieldSize);
  nextFieldTempMass = new Float32Array(fieldSize);
  fieldImage = fieldSize ? colorFieldCtx.createImageData(fieldCols, fieldRows) : null;
}

function sampleField(values, x, y){
  const rawX = x / FIELD_CELL_SIZE - 0.5;
  const rawY = y / FIELD_CELL_SIZE - 0.5;
  const gridX = ((rawX % fieldCols) + fieldCols) % fieldCols;
  const gridY = ((rawY % fieldRows) + fieldRows) % fieldRows;
  const x0 = Math.floor(gridX), y0 = Math.floor(gridY);
  const x1 = (x0 + 1) % fieldCols, y1 = (y0 + 1) % fieldRows;
  const fx = gridX - x0, fy = gridY - y0;
  const top = values[y0 * fieldCols + x0] * (1 - fx) + values[y0 * fieldCols + x1] * fx;
  const bottom = values[y1 * fieldCols + x0] * (1 - fx) + values[y1 * fieldCols + x1] * fx;
  return top * (1 - fy) + bottom * fy;
}

function advectColorField(cellWidth, flowScale, cellPhase){
  if (!fieldImage) return;

  for (let row = 0; row < fieldRows; row++){
    const y = (row + 0.5) * FIELD_CELL_SIZE;
    for (let column = 0; column < fieldCols; column++){
      const x = (column + 0.5) * FIELD_CELL_SIZE;
      const velocity = convectionVelocity(x, y, cellPhase, zoff, cellWidth, flowScale);
      const backX = x - velocity.vx * FLOW_SPEED * flowScale;
      const backY = y - velocity.vy * FLOW_SPEED * flowScale;
      const index = row * fieldCols + column;
      nextFieldMass[index] = sampleField(fieldMass, backX, backY) * FIELD_DECAY;
      nextFieldTempMass[index] = sampleField(fieldTempMass, backX, backY) * FIELD_DECAY;
    }
  }

  const previousMass = fieldMass;
  fieldMass = nextFieldMass;
  nextFieldMass = previousMass;
  const previousTempMass = fieldTempMass;
  fieldTempMass = nextFieldTempMass;
  nextFieldTempMass = previousTempMass;
}

function depositParticleColor(x, y, temp, strength){
  if (!fieldImage || strength <= 0) return;

  const gridX = Math.max(0, Math.min(fieldCols - 1, x / FIELD_CELL_SIZE - 0.5));
  const gridY = Math.max(0, Math.min(fieldRows - 1, y / FIELD_CELL_SIZE - 0.5));
  const x0 = Math.floor(gridX), y0 = Math.floor(gridY);
  const x1 = Math.min(x0 + 1, fieldCols - 1), y1 = Math.min(y0 + 1, fieldRows - 1);
  const fx = gridX - x0, fy = gridY - y0;
  const amount = FIELD_DEPOSIT * strength;
  let index = y0 * fieldCols + x0;
  let contribution = amount * (1 - fx) * (1 - fy);
  fieldMass[index] += contribution;
  fieldTempMass[index] += temp * contribution;

  index = y0 * fieldCols + x1;
  contribution = amount * fx * (1 - fy);
  fieldMass[index] += contribution;
  fieldTempMass[index] += temp * contribution;

  index = y1 * fieldCols + x0;
  contribution = amount * (1 - fx) * fy;
  fieldMass[index] += contribution;
  fieldTempMass[index] += temp * contribution;

  index = y1 * fieldCols + x1;
  contribution = amount * fx * fy;
  fieldMass[index] += contribution;
  fieldTempMass[index] += temp * contribution;
}

function depositParticleTrail(x, y, vx, vy, temp, strength){
  const speed = Math.hypot(vx, vy);
  if (speed < 0.001){
    depositParticleColor(x, y, temp, strength);
    return;
  }

  const trailLength = FIELD_CELL_SIZE * 6;
  const trailSamples = 8;
  const totalWeight = trailSamples * (trailSamples + 1) / 2;
  for (let i = 0; i < trailSamples; i++){
    const progress = i / (trailSamples - 1);
    const weight = (trailSamples - i) / totalWeight;
    depositParticleColor(
      x - (vx / speed) * trailLength * progress,
      y - (vy / speed) * trailLength * progress,
      temp,
      strength * weight
    );
  }
}

function drawColorField(){
  if (!fieldImage) return;

  const pixels = fieldImage.data;
  for (let i = 0; i < fieldMass.length; i++){
    const mass = fieldMass[i];
    const offset = i * 4;
    if (mass < 0.003) {
      pixels[offset + 3] = 0;
      continue;
    }

    const color = colorByTemp(fieldTempMass[i] / mass);
    pixels[offset] = color[0];
    pixels[offset + 1] = color[1];
    pixels[offset + 2] = color[2];
    pixels[offset + 3] = Math.round(Math.min(FIELD_MAX_ALPHA, mass * FIELD_ALPHA_SCALE) * 255);
  }

  colorFieldCtx.putImageData(fieldImage, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(colorFieldCanvas, 0, 0, W, H);
  ctx.restore();
}

function getCellWidth(){
  return W / ROLLS_ACROSS;
}

function getParticleCount(){
  if (!W || !H) return 0;
  const areaRatio = (W * H) / (REFERENCE_WIDTH * REFERENCE_HEIGHT);
  return Math.min(MAX_PARTICLES, Math.max(1, Math.round(PARTICLES * areaRatio)));
}

function resize(){
  const previousW = W;
  const previousH = H;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  resizeColorField();
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = FLOW_BACKGROUND;
  ctx.fillRect(0, 0, W, H);

  if (previousW && previousH) {
    if (W && H) {
      parts.forEach(p => {
        p.x *= W / previousW;
        p.y *= H / previousH;
      });
    }
    const targetCount = getParticleCount();
    parts.length = Math.min(parts.length, targetCount);
    while (parts.length < targetCount) parts.push(spawnTracer(true));
  } else {
    seed();
  }
}

function spawnTracer(initial = false){
  const y = Math.random() * H;
  return {
    x: Math.random() * W,
    y: y,
    // Temperature (0 = cold top, 1 = warm bottom)
    temp: y / H,
    size: 0.9 + Math.pow(Math.random(), 2.4) * 1.1,
    speedMult: 0.85 + Math.random() * 0.3,
    age: initial ? Math.random() * 500 : 0,
    maxAge: 420 + Math.random() * 520
  };
}

function seed(){
  parts = [];
  for (let i = 0; i < getParticleCount(); i++) parts.push(spawnTracer(true));
}

function frame(){
  ctx.fillStyle = FLOW_BACKGROUND;
  ctx.globalAlpha = FADE;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;

  const now = performance.now();
  const cellWidth = getCellWidth();
  const flowScale = cellWidth / (REFERENCE_HEIGHT * CELL_ASPECT);
  const cellPhase = now * DRIFT_SPEED * REFERENCE_WIDTH * 0.1 * flowScale;
  advectColorField(cellWidth, flowScale, cellPhase);
  drawColorField();

  for (let i = 0; i < parts.length; i++){
    const p = parts[i];
    const vel = convectionVelocity(p.x, p.y, cellPhase, zoff, cellWidth, flowScale);

    p.x += vel.vx * FLOW_SPEED * flowScale * p.speedMult;
    p.y += vel.vy * FLOW_SPEED * flowScale * p.speedMult;
    p.age++;

    // Thermal conduction at top/bottom plates + vertical advection
    const heightRatio = Math.max(0, Math.min(1, p.y / H));
    // Smooth thermal lag: rising fluid stays warm higher up; sinking fluid stays cool lower down
    const targetTemp = heightRatio;
    const transferRate = (p.y > H * 0.85 || p.y < H * 0.15) ? 0.025 : 0.0045;
    p.temp += (targetTemp - p.temp) * transferRate;

    // Wrap at every edge so particles re-enter instead of vanishing
    if (p.x < -10) p.x += W + 20;
    if (p.x > W + 10) p.x -= W + 20;
    if (p.y < -10) p.y += H + 20;
    if (p.y > H + 10) p.y -= H + 20;

    if (p.age >= p.maxAge) p.age = 0;
    const lifeRatio = p.age / p.maxAge;
    const lifeFade = Math.sin(Math.min(1, lifeRatio) * Math.PI);

    const c = colorByTemp(p.temp);
    const mask = readabilityMask(p.x, p.y);
    const alpha = MAX_ALPHA * lifeFade * mask;
    depositParticleTrail(p.x, p.y, vel.vx, vel.vy, p.temp, lifeFade * mask);

    if (alpha < 0.01) continue;

    ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  zoff += 0.0003;
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
