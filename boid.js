// Everything the sliders can change lives here.
// Distances and speeds are written for a screen whose short side is REFERENCE_SIZE px,
// and scale up or down with the screen from there.
const settings = {
  population: 200,
  radius: 60,
  separationRadiusMult: 3,
  separationWeight: 2.5,
  cohesionWeight: 0.005,
  alignmentWeight: 0.05,
  minSpeed: 1.5,
  maxSpeed: 3.5,
  trailLength: 80
};
 
// label, range and step for each slider
const controls = [
  { key: "population", label: "Population", min: 1, max: 400, step: 1 },
  { key: "radius", label: "Perception radius", min: 10, max: 200, step: 1 },
  { key: "separationRadiusMult", label: "Separation radius", min: 1, max: 6, step: 0.1 },
  { key: "separationWeight", label: "Separation", min: 0, max: 5, step: 0.05 },
  { key: "cohesionWeight", label: "Cohesion", min: 0, max: 0.1, step: 0.001 },
  { key: "alignmentWeight", label: "Alignment", min: 0, max: 0.3, step: 0.005 },
  { key: "minSpeed", label: "Min speed", min: 0.5, max: 5, step: 0.1 },
  { key: "maxSpeed", label: "Max speed", min: 1, max: 8, step: 0.1 },
  { key: "trailLength", label: "Trail length", min: 0, max: 80, step: 1 }
];
 
const canvas = document.getElementById("boidCanvas");
const ctx = canvas.getContext("2d");
 
// The circle in the top left sets the main color for everything
const colorPicker = document.getElementById("colorPicker");
let mainColor = colorPicker.value;
 
let dpr = window.devicePixelRatio || 1;
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  dpr = window.devicePixelRatio || 1;
 
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
 
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
 
function getVmin(vminValue) {
  return (Math.min(window.innerWidth, window.innerHeight) / 100) * vminValue;
}
 
const REFERENCE_SIZE = 1000;
function getScale() {
  return getVmin(100) / REFERENCE_SIZE;
}
 
const boids = [];
function createBoid(x, y, angle = Math.random() * Math.PI * 2, speed = 2 * getScale()) {
  return {
    x,
    y,
    size: getVmin(1),
    speed,
    velocity: [Math.cos(angle) * speed, Math.sin(angle) * speed],
    angle,
    color: mainColor, // always a 6-digit hex, the trail fade adds alpha to it
    trail: []
  };
}
 
// Shortest distance along one axis when the screen wraps around
function wrapDelta(d, span) {
  if (d > span / 2) return d - span;
  if (d < -span / 2) return d + span;
  return d;
}
 
function getFlockingForce(boid, width, height, scale) {
  const radius = settings.radius * scale;
  const separationRadius = boid.size * settings.separationRadiusMult;
 
  let sepX = 0, sepY = 0;
  let cohX = 0, cohY = 0;
  let aliVx = 0, aliVy = 0;
  let count = 0;
 
  for (const other of boids) {
    if (other === boid) continue;
 
    const dx = wrapDelta(other.x - boid.x, width);
    const dy = wrapDelta(other.y - boid.y, height);
    const dist = Math.hypot(dx, dy);
 
    if (dist <= 0 || dist > radius) continue;
 
    // 1. Separation: push away from very close neighbors (stronger when closer)
    if (dist < separationRadius) {
      const pushStrength = (separationRadius - dist) / separationRadius;
      sepX -= (dx / dist) * pushStrength;
      sepY -= (dy / dist) * pushStrength;
    }
 
    // 2. Cohesion: accumulate offsets to neighbors (average = direction to the local center)
    cohX += dx;
    cohY += dy;
 
    // 3. Alignment: accumulate neighbor velocities for average heading
    aliVx += other.velocity[0];
    aliVy += other.velocity[1];
    count++;
  }
 
  let steerX = sepX * settings.separationWeight * scale;
  let steerY = sepY * settings.separationWeight * scale;
 
  if (count > 0) {
    steerX += (cohX / count) * settings.cohesionWeight;
    steerY += (cohY / count) * settings.cohesionWeight;
    steerX += (aliVx / count - boid.velocity[0]) * settings.alignmentWeight;
    steerY += (aliVy / count - boid.velocity[1]) * settings.alignmentWeight;
  }
 
  return [steerX, steerY];
}
 
function spawnBoid(x, y) {
  boids.push(createBoid(x, y));
}
 
function setPopulation(n) {
  const rect = canvas.getBoundingClientRect();
  while (boids.length < n) {
    spawnBoid(Math.random() * rect.width, Math.random() * rect.height);
  }
  boids.length = n;
}
 
// When the window changes size, everything moves and scales with it
let lastWidth = canvas.getBoundingClientRect().width || 1;
let lastHeight = canvas.getBoundingClientRect().height || 1;
let lastScale = getScale();
 
function onResize() {
  resizeCanvas();
 
  const { width, height } = canvas.getBoundingClientRect();
  const scaleX = width / lastWidth;
  const scaleY = height / lastHeight;
  const speedScale = getScale() / lastScale;
 
  for (const boid of boids) {
    boid.x *= scaleX;
    boid.y *= scaleY;
    boid.velocity[0] *= speedScale;
    boid.velocity[1] *= speedScale;
    boid.size = getVmin(1);
    for (const point of boid.trail) {
      point[0] *= scaleX;
      point[1] *= scaleY;
    }
  }
 
  lastWidth = width || 1;
  lastHeight = height || 1;
  lastScale = getScale();
}
window.addEventListener("resize", onResize);
 
// Returns true if the boid jumped to the other side of the screen
function wrapBoid(boid, width, height) {
  const pad = boid.size;
  let wrapped = false;
 
  if (boid.x < -pad) {
    boid.x = width + pad;
    wrapped = true;
  } else if (boid.x > width + pad) {
    boid.x = -pad;
    wrapped = true;
  }
 
  if (boid.y < -pad) {
    boid.y = height + pad;
    wrapped = true;
  } else if (boid.y > height + pad) {
    boid.y = -pad;
    wrapped = true;
  }
 
  return wrapped;
}
 
// dt is in 60fps frames, so speed looks the same on 60Hz and 144Hz screens
function update(dt) {
  const { width, height } = canvas.getBoundingClientRect();
  const scale = getScale();
 
  for (const boid of boids) {
    // Small random wander so flocks don't get stuck in a straight line
    const wanderX = (Math.random() - 0.5) * 0.1 * scale;
    const wanderY = (Math.random() - 0.5) * 0.1 * scale;
 
    const [flockX, flockY] = getFlockingForce(boid, width, height, scale);
 
    boid.velocity[0] += (flockX + wanderX) * dt;
    boid.velocity[1] += (flockY + wanderY) * dt;
 
    // Clamp speed between minSpeed and maxSpeed
    const currentSpeed = Math.hypot(boid.velocity[0], boid.velocity[1]) || 1;
    const clampedSpeed = Math.max(
      settings.minSpeed * scale,
      Math.min(settings.maxSpeed * scale, currentSpeed)
    );
 
    boid.speed = clampedSpeed;
    boid.velocity[0] = (boid.velocity[0] / currentSpeed) * clampedSpeed;
    boid.velocity[1] = (boid.velocity[1] / currentSpeed) * clampedSpeed;
 
    boid.angle = Math.atan2(boid.velocity[1], boid.velocity[0]);
 
    moveForward(boid, dt);
 
    // Start a fresh trail after wrapping so no line streaks across the screen
    if (wrapBoid(boid, width, height)) boid.trail.length = 0;
 
    boid.trail.push([boid.x, boid.y]);
    while (boid.trail.length > settings.trailLength) boid.trail.shift();
  }
}
 
function moveForward(boid, dt) {
  boid.x += boid.velocity[0] * dt;
  boid.y += boid.velocity[1] * dt;
}
 
function drawTrail(boid) {
  const t = boid.trail;
  if (t.length < 2) return;
 
  // Fade from transparent at the tail to mostly solid at the boid
  const gradient = ctx.createLinearGradient(t[0][0], t[0][1], boid.x, boid.y);
  gradient.addColorStop(0, boid.color + "00");
  gradient.addColorStop(1, boid.color + "aa");
 
  ctx.strokeStyle = gradient;
  ctx.lineWidth = boid.size * 0.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
 
  ctx.beginPath();
  ctx.moveTo(t[0][0], t[0][1]);
  for (let i = 1; i < t.length; i++) {
    ctx.lineTo(t[i][0], t[i][1]);
  }
  ctx.stroke();
}
 
function draw() {
  const rect = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);
 
  for (const boid of boids) {
    drawTrail(boid);
 
    ctx.save();
    ctx.translate(boid.x, boid.y);
    ctx.rotate(boid.angle);
 
    ctx.fillStyle = boid.color;
    const s = boid.size;
 
    ctx.beginPath();
    // Nose (+X), top-back, bottom-back around local origin (0, 0)
    ctx.moveTo(s, 0);
    ctx.lineTo(-s * 0.7, -s * 0.6);
    ctx.lineTo(-s * 0.7, s * 0.6);
    ctx.closePath();
    ctx.fill();
 
    ctx.restore();
  }
}
 
function setMainColor(color) {
  mainColor = color;
  document.documentElement.style.setProperty("--main", color);
  for (const boid of boids) boid.color = color;
}
colorPicker.addEventListener("input", () => setMainColor(colorPicker.value));
 
function buildControls() {
  const panel = document.getElementById("controls");
 
  for (const c of controls) {
    const label = document.createElement("label");
    const row = document.createElement("div");
    row.className = "row";
    const name = document.createElement("span");
    name.textContent = c.label;
    const value = document.createElement("span");
 
    const input = document.createElement("input");
    input.type = "range";
    input.min = c.min;
    input.max = c.max;
    input.step = c.step;
    input.value = settings[c.key];
 
    const decimals = (String(c.step).split(".")[1] || "").length;
    const showValue = () => {
      value.textContent = Number(settings[c.key]).toFixed(decimals);
      // the filled part of the slider track
      const fill = ((settings[c.key] - c.min) / (c.max - c.min)) * 100;
      input.style.setProperty("--fill", fill + "%");
    };
 
    input.addEventListener("input", () => {
      settings[c.key] = Number(input.value);
      showValue();
      if (c.key === "population") setPopulation(settings.population);
    });
 
    showValue();
    row.append(name, value);
    label.append(row, input);
    panel.append(label);
  }
}
 
function init() {
  setPopulation(settings.population);
  setMainColor(colorPicker.value);
  buildControls();
}
init();

// Main game loop (runs ~60 times per second)
let lastTime = performance.now();
function gameLoop(now) {
  const dt = Math.min((now - lastTime) / (1000 / 60), 3);
  lastTime = now;
 
  update(dt);
  draw();
  requestAnimationFrame(gameLoop);
}
 
requestAnimationFrame(gameLoop);
 