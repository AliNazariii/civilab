/*
 * The relief is a fixed geographic basemap. Its buildings, commute routes,
 * settlement sizes, accessible descriptions and layer values use world state.
 */
const WIDTH = 1000;
const HEIGHT = 460;
const GRID = 3;
const COLUMNS = Math.ceil(WIDTH / GRID) + 1;
const ROWS = Math.ceil(HEIGHT / GRID) + 1;
const NS = "http://www.w3.org/2000/svg";
const INK = "#264b55";
const sectorInk = {food: "#62794a", materials: "#956f4e", goods: "#985f4c", services: "#536e82"};
const short = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

/* Elliptical ridges form the underlying shelf. Neighbouring ridges can
   overlap; the warped relief field supplies the coast, contour and vegetation. */
const ridges = [
  [204, 157, 125, 68, -.42], [126, 181, 75, 43, .14],
  [259, 126, 90, 55, -.56], [229, 198, 71, 44, -.78], [302, 151, 53, 27, -.30],
  [624, 106, 156, 66, -.14], [562, 127, 72, 54, -.38],
  [690, 125, 72, 48, .54], [729, 88, 59, 43, -.57], [521, 73, 52, 33, -.55],
  [468, 308, 148, 88, -.26], [393, 341, 91, 61, -.59],
  [527, 283, 89, 49, .24], [463, 369, 61, 43, -.57],
  [840, 292, 108, 72, .49], [788, 283, 69, 48, -.36],
  [883, 341, 83, 47, .24], [884, 251, 45, 28, -.66],
  [87, 264, 31, 16, -.56], [47, 284, 13, 9, -.32], [370, 106, 32, 13, -.81],
  [390, 86, 10, 7, -.70], [445, 161, 17, 9, -.49], [693, 361, 25, 16, -.45],
  [663, 377, 11, 6, -.63], [913, 81, 32, 20, .58], [934, 98, 12, 9, .40],
  [194, 371, 27, 15, -.62], [165, 391, 8, 6, -.62],
].map(([x, y, rx, ry, angle]) => ({ x, y, rx, ry, c: Math.cos(angle), s: Math.sin(angle) }));

function hash(x, y, seed = 0) {
  let n = Math.imul(x + 1049, 0x1f1f1f1f) ^ Math.imul(y + 821, 0x5f356495) ^ seed;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

function noise(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const x0 = x - xi, y0 = y - yi;
  const u = x0 * x0 * (3 - 2 * x0), v = y0 * y0 * (3 - 2 * y0);
  const north = hash(xi, yi, seed) * (1 - u) + hash(xi + 1, yi, seed) * u;
  const south = hash(xi, yi + 1, seed) * (1 - u) + hash(xi + 1, yi + 1, seed) * u;
  return north * (1 - v) + south * v;
}

function relief(x, y) {
  const xx = x + 24 * (noise(x / 68, y / 68, 31) - .5) + 10 * (noise(x / 19, y / 19, 911) - .5);
  const yy = y + 24 * (noise(x / 63, y / 63, 72) - .5) + 8 * (noise(x / 16, y / 16, 217) - .5);
  let nearest = 5;
  for (const ridge of ridges) {
    const dx = xx - ridge.x, dy = yy - ridge.y;
    const a = (dx * ridge.c + dy * ridge.s) / ridge.rx;
    const b = (-dx * ridge.s + dy * ridge.c) / ridge.ry;
    nearest = Math.min(nearest, a * a + b * b);
  }
  return 1 - Math.sqrt(nearest) + .21 * (noise(x / 51, y / 51, 14) - .5)
    + .13 * (noise(x / 20, y / 20, 84) - .5) + .055 * (noise(x / 7, y / 7, 106) - .5);
}

let field;
function elevation(x, y) {
  const gx = Math.max(0, Math.min(COLUMNS - 1.001, x / GRID));
  const gy = Math.max(0, Math.min(ROWS - 1.001, y / GRID));
  const a = Math.floor(gx), b = Math.floor(gy), u = gx - a, v = gy - b, i = b * COLUMNS + a;
  return (field[i] * (1 - u) + field[i + 1] * u) * (1 - v)
    + (field[i + COLUMNS] * (1 - u) + field[i + COLUMNS + 1] * u) * v;
}

// Corner order is NW, NE, SE, SW. Each crossed cell edge has two endpoints.
const contourSegments = [
  [], [3,0], [0,1], [3,1], [1,2], [3,0,1,2], [0,2], [3,2],
  [2,3], [0,2], [0,1,2,3], [1,2], [3,1], [0,1], [3,0], [],
];
const cornerX = [0,1,1,0], cornerY = [0,0,1,1];
function drawContour(ctx, level, stroke, weight) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = weight;
  ctx.beginPath();
  const values = new Float32Array(4);
  for (let y = 0; y < ROWS - 1; y++) {
    for (let x = 0; x < COLUMNS - 1; x++) {
      const i = y * COLUMNS + x;
      values[0] = field[i]; values[1] = field[i + 1];
      values[2] = field[i + COLUMNS + 1]; values[3] = field[i + COLUMNS];
      const code = (values[0] >= level) + 2 * (values[1] >= level)
        + 4 * (values[2] >= level) + 8 * (values[3] >= level);
      const segments = contourSegments[code];
      for (let k = 0; k < segments.length; k++) {
        const a = segments[k], b = (a + 1) & 3;
        const t = (level - values[a]) / (values[b] - values[a]);
        const xx = (x + cornerX[a] + (cornerX[b] - cornerX[a]) * t) * GRID;
        const yy = (y + cornerY[a] + (cornerY[b] - cornerY[a]) * t) * GRID;
        if (k % 2 === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      }
    }
  }
  ctx.stroke();
}

const sea = [
  [-2, [193, 214, 218]], [-.90, [188, 213, 216]], [-.50, [179, 209, 207]],
  [-.23, [171, 209, 201]], [-.08, [190, 218, 204]], [0, [216, 225, 202]],
];
const land = [
  [0, [232, 224, 177]], [.09, [218, 214, 162]], [.24, [198, 201, 145]],
  [.44, [164, 186, 139]], [.66, [144, 173, 135]], [.88, [181, 188, 146]],
  [1.2, [219, 211, 171]],
];
function tint(bands, height, output) {
  let i = 0;
  while (i < bands.length - 2 && bands[i + 1][0] < height) i++;
  const [a, ca] = bands[i], [b, cb] = bands[i + 1];
  const t = Math.max(0, Math.min(1, (height - a) / (b - a)));
  for (let k = 0; k < 3; k++) output[k] = ca[k] + t * (cb[k] - ca[k]);
}

function drawVegetation(ctx) {
  for (let y = 4; y < HEIGHT; y += 5) {
    for (let x = 4; x < WIDTH; x += 5) {
      const xx = x + hash(x,y) * 4, yy = y + hash(x,y,15) * 4;
      const strength = noise(x / 32, y / 32, 218);
      if (elevation(xx, yy) < .20 || strength < .38 || hash(x,y,170) > strength * .57) continue;
      const h = 2.4 + hash(x,y,31) * 2.8;
      ctx.fillStyle = strength > .61 ? "rgba(57,102,79,.62)" : "rgba(87,119,84,.58)";
      ctx.beginPath();
      ctx.moveTo(xx, yy - h);
      ctx.lineTo(xx + h * .49, yy - .2);
      ctx.lineTo(xx + .2, yy - .7);
      ctx.lineTo(xx - h * .50, yy);
      ctx.fill();
      ctx.fillRect(xx - .23, yy - .8, .65, 1.65);
    }
  }
  // Patchwork reflects arable lowlands in the base geography.
  for (let y = 10; y < HEIGHT - 7; y += 9) {
    for (let x = 10; x < WIDTH - 10; x += 13) {
      const e = elevation(x, y);
      if (e < .10 || e > .46 || noise(x / 54, y / 54, 18) < .62) continue;
      ctx.save();
      ctx.translate(x + hash(x,y) * 2, y + hash(x,y,233));
      ctx.rotate(-.25 + .16 * noise(x / 60,y / 60));
      const w = 5.5 + hash(x,y,1) * 4.5, h = 3 + hash(x,y,9) * 3;
      ctx.fillStyle = hash(x,y,48) < .52 ? "rgba(188,151,82,.61)" : "rgba(215,187,115,.78)";
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = "rgba(123,120,72,.48)";
      ctx.lineWidth = .40;
      ctx.beginPath();
      for (let n = -w / 2 + 1; n < w / 2; n += 2.1) { ctx.moveTo(n,-h/2); ctx.lineTo(n,h/2); }
      ctx.stroke();
      ctx.restore();
    }
  }
}

let baseMap;
function cartography() {
  if (baseMap) return baseMap;
  const canvas = document.createElement("canvas");
  const scale = 1.4;
  canvas.width = WIDTH * scale;
  canvas.height = HEIGHT * scale;
  const ctx = canvas.getContext("2d", { alpha: false });
  field = new Float32Array(ROWS * COLUMNS);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) field[y * COLUMNS + x] = relief(x * GRID, y * GRID);
  }
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  const tintValues = new Float32Array(3);
  for (let iy = 0; iy < canvas.height; iy++) {
    for (let ix = 0; ix < canvas.width; ix++) {
      const x = ix / scale, y = iy / scale, z = elevation(x, y);
      tint(z > 0 ? land : sea, z, tintValues);
      const paper = (hash(ix, iy, 3200) - .5) * 10;
      const reliefShade = z > 0 ? Math.max(-13, Math.min(13, (elevation(x-1,y-1) - z) * 165)) : 0;
      const grain = paper + reliefShade + (noise(x / 48, y / 48, 77) - .5) * 6;
      const i = (iy * canvas.width + ix) * 4;
      for (let k = 0; k < 3; k++) pixels.data[i + k] = tintValues[k] + grain;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.scale(scale, scale);
  for (const l of [-.85,-.68,-.54,-.42,-.32,-.24,-.17,-.11,-.06]) {
    drawContour(ctx, l, l > -.17 ? "rgba(89,152,145,.48)" : "rgba(100,155,158,.38)", .7);
  }
  for (const l of [.06,.12,.19,.27,.35,.43,.51,.59,.67,.75,.83,.91]) {
    drawContour(ctx, l, "rgba(104,126,87,.43)", .67);
  }
  drawVegetation(ctx);
  drawContour(ctx, 0, "rgba(239,231,188,.95)", 2.8);
  drawContour(ctx, -.014, "rgba(74,123,111,.90)", .95);
  ctx.strokeStyle = "rgba(79,116,124,.17)";
  ctx.lineWidth = .65;
  ctx.setLineDash([2,4]);
  ctx.beginPath();
  for (let x = 40; x < WIDTH; x += 100) { ctx.moveTo(x,0); ctx.lineTo(x,HEIGHT); }
  for (let y = 37; y < HEIGHT; y += 90) { ctx.moveTo(0,y); ctx.lineTo(WIDTH,y); }
  ctx.stroke();
  ctx.setLineDash([]);
  baseMap = canvas;
  return canvas;
}

function svg(tag, attributes = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  return el;
}

function regionStats(world) {
  const rows = new Map(world.regions.map(r => [r.id, { citizens: 0, employed: 0, cash: 0, firms: [], homes: 0, occupied: 0, routes: new Map() }]));
  const employers = new Map();
  for (const f of world.firms) {
    if (!f.active || !rows.has(f.region)) continue;
    rows.get(f.region).firms.push(f);
    employers.set(f.id, f.region);
  }
  for (const c of world.citizens) {
    const s = rows.get(c.region);
    if (!s) continue;
    s.citizens++;
    s.cash += world.accounts[c.id] ?? 0;
    if (c.employer === null) continue;
    s.employed++;
    const destination = employers.get(c.employer);
    if (destination !== undefined && destination !== c.region) s.routes.set(destination, (s.routes.get(destination) ?? 0) + 1);
  }
  for (const u of world.units) {
    const s = rows.get(u.region);
    if (!s || u.open === false) continue;
    s.homes++;
    if (u.tenant !== null) s.occupied++;
  }
  return rows;
}

function layerMetric(layer, r, s) {
  switch (layer) {
    case "Population": return [s.citizens, whole.format(s.citizens) + " residents"];
    case "Employment": {
      const rate = s.citizens ? s.employed / s.citizens : 0;
      return [rate, Math.round(100 * rate) + "% employed"];
    }
    case "Resources": return [r.resource, Number(r.resource).toFixed(2) + " resource index"];
    case "Wealth": return [s.cash, "¤" + short.format(s.cash / 100) + " resident cash"];
    case "Housing": return [s.occupied, s.occupied + " / " + s.homes + " homes occupied"];
    case "Firms": return [s.firms.length, s.firms.length + " active firms"];
    default: return [s.employed + s.firms.length, s.employed + " workers · " + s.firms.length + " firms"];
  }
}

function paintSettlements(ctx, world, stats, layer) {
  const sites = new Map(world.regions.map(r => [r.id, r]));
  // Each dotted arc represents an observed interregional commute pair.
  // Both directions use the same path and jointly determine its width.
  world.regions.forEach((origin, i) => {
    world.regions.slice(i + 1).forEach(destination => {
      const forward = stats.get(origin.id).routes.get(destination.id) ?? 0;
      const backward = stats.get(destination.id).routes.get(origin.id) ?? 0;
      const n = forward + backward;
      if (!n) return;
      const x = origin.x * WIDTH, y = origin.y * HEIGHT;
      const u = destination.x * WIDTH, v = destination.y * HEIGHT;
      const cx = (x + u) / 2 + (v - y) * .19, cy = (y + v) / 2 - (u - x) * .14;
      ctx.beginPath();
      ctx.moveTo(x,y); ctx.quadraticCurveTo(cx,cy,u,v);
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(250,248,219,.75)"; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.strokeStyle = "rgba(62,95,101,.85)"; ctx.lineWidth = .72 + Math.min(.95, n / 80);
      ctx.setLineDash([3.5,4]); ctx.stroke();
      ctx.setLineDash([]);
    });
  });
  const roofs = ["#85765c","#a67754","#957752","#6e7c68","#ae8f64"];
  for (const [regionId, s] of stats) {
    const r = sites.get(regionId), cx = r.x * WIDTH, cy = r.y * HEIGHT;
    // One small roof per four occupied units, up to 75 ink marks per town.
    const count = Math.min(75, Math.ceil(s.occupied / 4));
    for (let i = 0; i < count; i++) {
      const angle = 2.39996 * i, radius = 3.8 * Math.sqrt(i);
      const x = cx + radius * Math.cos(angle), y = cy + .60 * radius * Math.sin(angle);
      if (elevation(x,y) < .025) continue;
      ctx.save(); ctx.translate(x,y); ctx.rotate(-.37);
      ctx.fillStyle = "rgba(246,231,186,.8)"; ctx.fillRect(-2.8,-1.7,5.6,3.4);
      ctx.fillStyle = roofs[i % roofs.length]; ctx.fillRect(-1.9,-1,3.8,2.1); ctx.restore();
    }
    for (let i = 0; i < Math.min(s.firms.length, 70); i++) {
      const angle = i * 2.41 + .7, radius = 10 + Math.sqrt(i) * 4.0;
      const x = cx + radius * Math.cos(angle), y = cy + radius * Math.sin(angle) * .60;
      if (elevation(x,y) < .025) continue;
      const focus = layer === "Firms";
      const size = focus ? 5 : 3.2;
      ctx.fillStyle = sectorInk[s.firms[i].sector] ?? "#526956";
      ctx.fillRect(x - size / 2, y - size * .4, size, size * .8);
      if (focus) {
        ctx.lineWidth = .65; ctx.strokeStyle = "#f4edd0";
        ctx.strokeRect(x - size / 2, y - size * .4, size, size * .8);
      }
    }
  }
}

const mounted = new WeakMap();
const styles = `
.civilab-atlas{position:relative;isolation:isolate;width:100%;height:100%;min-height:inherit;overflow:hidden;background:#bed5d7;container-type:inline-size}
.civilab-atlas .atlas-surface{position:absolute;inset:0;pointer-events:none}
.civilab-atlas canvas{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none}
.civilab-atlas .atlas-place{position:absolute;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);padding:0;margin:0;width:38px;height:38px;border:0;background:transparent;overflow:visible;line-height:1;cursor:pointer;appearance:none;color:#243f40;z-index:2;box-shadow:none;border-radius:50%}
.civilab-atlas .atlas-place:focus-visible{outline:2px solid #244e54;outline-offset:3px}
.civilab-atlas .atlas-dot{box-sizing:border-box;display:grid;place-items:center;width:var(--size);height:var(--size);border-radius:50%;border:1px solid #355857;background:#fcf5d6;box-shadow:0 0 0 3px #f4edcd88,0 1px 3px #30464366;pointer-events:none}
.civilab-atlas .atlas-dot::after{content:"";width:48%;height:48%;background:#3c6663;border-radius:50%}
.civilab-atlas .atlas-place[aria-pressed=true] .atlas-dot,.civilab-atlas .atlas-place:hover .atlas-dot{border-color:#9c4e29;box-shadow:0 0 0 4px #f5e6bf99,0 0 0 5px #97543179}
.civilab-atlas .atlas-place[aria-pressed=true] .atlas-dot::after,.civilab-atlas .atlas-place:hover .atlas-dot::after{background:#a65834}
.civilab-atlas .atlas-label{position:absolute;left:50%;bottom:calc(50% + var(--size) / 2 + 4px);transform:translateX(-50%);white-space:nowrap;pointer-events:none;font:600 clamp(12px,1.9cqw,17px)/1.15 Georgia,'Times New Roman',serif;color:#254443;letter-spacing:.01em;text-shadow:-1px -1px 1px #f8efd3,1px 1px 1px #f8efd3,0 0 4px #fff3d4,0 0 6px #fff3d4}
.civilab-atlas .atlas-amount{display:block;width:max-content;max-width:145px;margin:2px auto 0;padding:2px 4px;border-radius:2px;background:#fbf5dded;color:#2d504e;font:600 clamp(10px,1.3cqw,12px)/1.2 system-ui,sans-serif;letter-spacing:0;text-shadow:none}
.civilab-atlas .atlas-place.south .atlas-label{top:calc(50% + var(--size) / 2 + 4px);bottom:auto}
.civilab-atlas .atlas-place.west .atlas-label{left:50%;transform:none}
.civilab-atlas .atlas-place.east .atlas-label{left:auto;right:50%;transform:none}
.civilab-atlas .atlas-place[aria-pressed=true]{z-index:3}
.civilab-atlas .atlas-place[aria-pressed=true] .atlas-label{color:#663c27}
.civilab-atlas .atlas-north{position:absolute;right:15px;top:13px;width:20px;height:40px;pointer-events:none;filter:drop-shadow(0 1px 1px #edf0d5)}
.civilab-atlas .atlas-water{position:absolute;pointer-events:none;transform:translate(-50%,-50%) rotate(-7deg);color:#557e89;opacity:.8;white-space:nowrap;font:italic clamp(11px,1.55cqw,16px)/1 Georgia,'Times New Roman',serif;letter-spacing:.16em}
@container(max-width:480px){.civilab-atlas .atlas-north{width:15px;height:31px;right:9px;top:9px}.civilab-atlas .atlas-label{font-size:12px}.civilab-atlas .atlas-water{font-size:10px;letter-spacing:.08em}}
`;

function initialize(container) {
  container.replaceChildren();
  const root = document.createElement("div");
  root.className = "civilab-atlas";
  root.setAttribute("role", "group");
  const style = document.createElement("style");
  style.textContent = styles;
  const plane = document.createElement("div");
  plane.className = "atlas-surface";
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * 1.4;
  canvas.height = HEIGHT * 1.4;
  canvas.setAttribute("aria-hidden", "true");
  plane.append(canvas);
  const compass = svg("svg", {class: "atlas-north", viewBox: "0 0 24 48", "aria-hidden": "true"});
  const n = svg("text", {x: 12, y: 10, "text-anchor":"middle", fill: INK, "font-family":"monospace", "font-size": 10, "font-weight": 700});
  n.textContent = "N";
  compass.append(n, svg("path",{d:"M12 14 L18 37 L12 33 Z",fill:"#eff0d6",stroke:INK,"stroke-width":1}),svg("path",{d:"M12 14 L6 37 L12 33 Z",fill:INK}),svg("path",{d:"M12 32V44",stroke:INK,"stroke-width":1}));
  root.append(style, plane, compass);
  container.append(root);
  const view = { root, plane, canvas, buttons: new Map(), labels: new Map() };
  mounted.set(container, view);
  return view;
}

/**
 * Draw a spatial view from the current engine state. Region identifiers are
 * passed back unchanged and the four native buttons support keyboard selection.
 */
export function renderAtlas(container, world, {layer = "Activity", selected = null, zoom = 1, onSelect = () => {}} = {}) {
  const view = mounted.get(container);
  const ui = view && view.root.parentNode === container ? view : initialize(container);
  const stats = regionStats(world);
  const metrics = new Map(world.regions.map(r => [r.id, layerMetric(layer,r,stats.get(r.id))]));
  const max = Math.max(1, ...Array.from(metrics.values(), m => m[0]));
  const target = world.regions.find(r => r.id === selected);
  const magnification = Math.max(1, Math.min(3, Number(zoom) || 1));
  const focusX = Math.max(.5 / magnification, Math.min(1 - .5 / magnification, target?.x ?? .5));
  const focusY = Math.max(.5 / magnification, Math.min(1 - .5 / magnification, target?.y ?? .5));
  const projectX = x => .5 + (x - focusX) * magnification;
  const projectY = y => .5 + (y - focusY) * magnification;
  ui.root.setAttribute("aria-label", layer + " map. Select a settlement to inspect it.");
  const ctx = ui.canvas.getContext("2d");
  const ratio = ui.canvas.width / WIDTH;
  ctx.setTransform(ratio * magnification, 0, 0, ratio * magnification, projectX(0) * ui.canvas.width, projectY(0) * ui.canvas.height);
  ctx.drawImage(cartography(),0,0,WIDTH,HEIGHT);
  paintSettlements(ctx,world,stats,layer);
  for (const [name,x,y] of [["Alder Sound",.238,.637],["Eastmere Strait",.706,.497]]) {
    let label = ui.labels.get(name);
    if (!label) {
      label = document.createElement("span"); label.className = "atlas-water"; label.textContent = name;
      label.setAttribute("aria-hidden","true"); ui.labels.set(name,label); ui.plane.append(label);
    }
    label.style.left = projectX(x) * 100 + "%";
    label.style.top = projectY(y) * 100 + "%";
  }
  for (const [id, button] of ui.buttons) {
    if (!metrics.has(id)) { button.remove(); ui.buttons.delete(id); }
  }
  for (const r of world.regions) {
    let button = ui.buttons.get(r.id);
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      const dot = document.createElement("span"), label = document.createElement("span");
      dot.className = "atlas-dot"; label.className = "atlas-label";
      button.append(dot, label); ui.root.append(button); ui.buttons.set(r.id,button);
    }
    const [value, description] = metrics.get(r.id);
    const x = projectX(r.x), y = projectY(r.y);
    const below = y < .15 || (r.y > .55 && y < .84);
    button.className = "atlas-place" + (below ? " south" : "") + (x < .12 ? " west" : x > .88 ? " east" : "");
    button.style.left = x * 100 + "%"; button.style.top = y * 100 + "%";
    button.style.setProperty("--size",(7 + Math.sqrt(Math.max(0,value) / max) * 9).toFixed(1) + "px");
    button.hidden = x < -.02 || x > 1.02 || y < -.02 || y > 1.02;
    button.style.display = button.hidden ? "none" : "";
    button.setAttribute("aria-pressed", String(r.id === selected));
    button.setAttribute("aria-label", r.name + ", " + description);
    button.title = r.name + " · " + description;
    const label = button.lastElementChild;
    label.textContent = r.name;
    if (layer !== "Activity") {
      const amount = document.createElement("span");
      amount.className = "atlas-amount";
      amount.textContent = layer === "Housing" ? description.replace(" homes occupied", " homes") :
        layer === "Wealth" ? description.replace(" resident cash", " cash") : description;
      label.append(amount);
    }
    button.onclick = () => onSelect(r.id);
  }
}
