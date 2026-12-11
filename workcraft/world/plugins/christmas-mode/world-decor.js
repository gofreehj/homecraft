// Static voxel architecture & deep-winter snow decor built via Homecraft's BoxBatch.
// Kept in dedicated `christmas` / `christmasRoof` groups so Christmas Mode toggles
// cleanly on and off with zero residual geometry.
import * as THREE from 'three';
import * as L from '@world/layout.js';
import { BoxBatch } from '@engine/world/blocks.js';

const paint = tint => ({ tex: 'paint', tint });
const wood = { tex: 'log', top: 'log_top', tint: 0x8b6748 };
const snowBright = paint(0xffffff);
const snowShade = paint(0xeaf3fc);

const PINE = [0x245e3d, 0x2d6f48, 0x1f5235, 0x367d52];

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function insideRect(r, x, z, pad = 0) {
  return r && x >= r.x0 - pad && x < r.x1 + pad && z >= r.z0 - pad && z < r.z1 + pad;
}

function hasSolidGround(grid, x, z, y = 0) {
  const bx = Math.floor(x), bz = Math.floor(z), by = Math.floor(y);
  if (!grid.type(bx, by - 1, bz)) return false;
  for (let h = 0; h < 4; h++) {
    if (grid.type(bx, by + h, bz)) return false;
  }
  return true;
}

function isSpotClear(x, z, radius, { grid, built, taken }) {
  const island = L.ISLAND || { x0: -36, x1: 38, z0: -26, z1: 31 };
  if (x < island.x0 + 4.5 || x > island.x1 - 4.5 || z < island.z0 + 4.5 || z > island.z1 - 4.5) return false;
  if (insideRect(L.POOL, x, z, radius + 1.5)) return false;
  if (L.SPAWN && Math.hypot(x - L.SPAWN.x, z - L.SPAWN.z) < radius + 2.4) return false;
  if (L.MAILBOX && Math.hypot(x - L.MAILBOX.x, z - L.MAILBOX.z) < radius + 2.0) return false;
  if (L.PORTAL) {
    if (Math.hypot(x - L.PORTAL.x, z - L.PORTAL.z) < radius + 3.6) return false;
    const fx = L.PORTAL.x + Math.sin(L.PORTAL.yaw || 0) * 2.5;
    const fz = L.PORTAL.z + Math.cos(L.PORTAL.yaw || 0) * 2.5;
    if (Math.hypot(x - fx, z - fz) < radius + 2.2) return false;
  }
  for (const t of taken) {
    if (Math.hypot(x - t.x, z - t.z) < radius + t.r) return false;
  }
  for (const ob of built.obstacles || []) {
    if ((ob.level || 0) !== 0) continue;
    if (x >= ob.x0 - radius && x <= ob.x1 + radius && z >= ob.z0 - radius && z <= ob.z1 + radius) return false;
  }
  for (const [dx, dz] of [[0, 0], [radius * 0.7, 0], [-radius * 0.7, 0], [0, radius * 0.7], [0, -radius * 0.7]]) {
    if (!hasSolidGround(grid, x + dx, z + dz, 0)) return false;
  }
  return true;
}

function autoPlaceTree(ctx, taken) {
  const spawn = L.SPAWN || { x: 0.5, z: 10, heading: Math.PI };
  const house = L.HOUSE || null;
  const candidates = [];

  if (house) {
    const frontZ = house.z1 + 5.5;
    for (const dx of [10, -10, 14, -14, 6, -6, 18, -18]) {
      for (const dz of [0, 2.5, -2.0, 5.0]) {
        candidates.push([dx, frontZ + dz]);
      }
    }
  } else {
    const dirX = Math.sin(spawn.heading ?? Math.PI);
    const dirZ = Math.cos(spawn.heading ?? Math.PI);
    for (const dist of [8.5, 7, 10.5, 12.5, 6]) {
      candidates.push([spawn.x + dirX * dist, spawn.z + dirZ * dist]);
      for (const side of [-3.5, 3.5, -6, 6]) {
        candidates.push([spawn.x + dirX * dist - dirZ * side, spawn.z + dirZ * dist + dirX * side]);
      }
    }
  }

  for (const [x, z] of candidates) {
    if (!insideRect(house, x, z, 2.2) && isSpotClear(x, z, 2.3, { ...ctx, taken })) {
      return { x: +x.toFixed(2), z: +z.toFixed(2), y: 0, scale: 1.15, outdoor: true };
    }
  }
  return { x: spawn.x + 4, z: spawn.z - 6, y: 0, scale: 1.0, outdoor: !insideRect(house, spawn.x + 4, spawn.z - 6) };
}

function autoPlaceSnowman(ctx, primaryTree, taken) {
  const house = L.HOUSE || null;
  const sx = L.SPAWN?.x ?? 0;
  const sz = L.SPAWN?.z ?? 20;
  const toSpawn = Math.atan2(sx - primaryTree.x, sz - primaryTree.z);
  const angles = [toSpawn - 0.85, toSpawn + 0.85, toSpawn - 1.35, toSpawn + 1.35, -2.2, 2.2, 0, Math.PI];
  for (const dist of [4.1, 5.2, 6.4]) {
    for (const a of angles) {
      const x = primaryTree.x + Math.sin(a) * dist;
      const z = primaryTree.z + Math.cos(a) * dist;
      if (!insideRect(house, x, z, 1.2) && isSpotClear(x, z, 1.05, { ...ctx, taken })) {
        const yaw = Math.atan2(sx - x, sz - z);
        return { x: +x.toFixed(2), z: +z.toFixed(2), y: 0, yaw };
      }
    }
  }
  return null;
}

function buildTree(B, tree, index, { bulbs, stars, obstacles, addCollisions }) {
  const { x, z, y = 0, scale = 1, outdoor = true } = tree;
  const r = seeded(7103 + index * 97);
  const s = scale;
  const totalH = 4.9 * s;
  const baseR = 1.48 * s;

  // Woven crimson-gold tree skirt indoors; clean planter directly on crisp snow outdoors
  if (!outdoor) {
    B.box(x, y, z, baseR * 1.38, 0.036, baseR * 1.38, paint(0x8e2429));
    B.box(x, y + 0.018, z, baseR * 1.26, 0.036, baseR * 1.26, paint(0x9e2a30), { ry: Math.PI / 4 });
    B.box(x, y + 0.054, z, baseR * 1.06, 0.022, baseR * 1.06, paint(0xdcb963), { ry: Math.PI / 8 });
  }

  // Timber trunk + planter collar
  B.box(x, y, z, 0.42 * s, 0.92 * s, 0.42 * s, wood);
  B.box(x, y, z, 0.66 * s, 0.28 * s, 0.66 * s, paint(0x3a2a21));

  // 7 overlapping rotated pine tiers with frosted snow tips & muted gold/crimson ornaments
  const tiers = [
    { y0: 0.72, h: 0.66, w: 2.75 },
    { y0: 1.28, h: 0.64, w: 2.38 },
    { y0: 1.82, h: 0.60, w: 2.00 },
    { y0: 2.32, h: 0.56, w: 1.62 },
    { y0: 2.80, h: 0.52, w: 1.25 },
    { y0: 3.24, h: 0.48, w: 0.88 },
    { y0: 3.66, h: 0.46, w: 0.52 },
  ];

  tiers.forEach((tier, ti) => {
    const ty = y + tier.y0 * s;
    const th = tier.h * s;
    const tw = tier.w * s;
    const rot = ti * 0.42;
    const cMain = PINE[ti % PINE.length];
    const cSub = PINE[(ti + 1) % PINE.length];

    B.box(x, ty, z, tw, th, tw * 0.92, paint(cMain), { ry: rot });
    B.box(x, ty + th * 0.14, z, tw * 0.92, th * 0.84, tw, paint(cSub), { ry: rot + Math.PI / 4 });

    if (outdoor || ti >= 4) {
      const snowH = (outdoor ? 0.095 : 0.05) * s;
      B.box(x, ty + th * 0.94, z, tw * 0.88, snowH, tw * 0.82, snowBright, { ry: rot });
      B.box(x, ty + th * 0.90, z, tw * 0.80, snowH * 0.85, tw * 0.88, snowShade, { ry: rot + Math.PI / 4 });
    }

    const ornamentCount = Math.max(5, Math.round(11 - ti * 1.1));
    const ornamentR = tw * 0.58;
    for (let k = 0; k < ornamentCount; k++) {
      const a = rot + (k / ornamentCount) * Math.PI * 2 + (r() - 0.5) * 0.22;
      const ox = x + Math.cos(a) * ornamentR;
      const oz = z + Math.sin(a) * ornamentR;
      const oy = ty + th * (0.20 + r() * 0.48);
      const isGold = (k + ti) % 2 === 0;
      const bs = (0.14 + r() * 0.04) * s;
      B.box(ox, oy, oz, bs, bs, bs, paint(isGold ? 0xefc256 : 0xc42c33));
    }

    // Warm spiral fairy lights
    const bulbCount = Math.max(8, Math.round(20 - ti * 2.0));
    for (let k = 0; k < bulbCount; k++) {
      const f = k / bulbCount;
      const a = ti * 1.15 + f * Math.PI * 2;
      const rad = tw * (0.61 - f * 0.05);
      const bx = x + Math.cos(a) * rad;
      const bz = z + Math.sin(a) * rad;
      const by = ty + th * (0.16 + f * 0.72);
      bulbs.push({
        x: bx, y: by, z: bz,
        size: (0.095 + (k % 3 === 0 ? 0.024 : 0)) * s,
        phase: (ti * 0.47 + f * 2.1 + index * 0.3) % 1,
        heightNorm: Math.min(1, (by - y) / totalH),
      });
    }
  });

  // Spire tip & floating star metadata
  B.box(x, y + 4.08 * s, z, 0.26 * s, 0.44 * s, 0.26 * s, paint(PINE[0]));
  const starY = y + 4.68 * s;
  stars.push({
    treeIndex: index,
    x, y: starY, z,
    baseY: y,
    height: totalH,
    radius: baseR,
    scale: s,
    outdoor,
    treeBox: new THREE.Box3(
      new THREE.Vector3(x - baseR, y, z - baseR),
      new THREE.Vector3(x + baseR, starY + 0.6 * s, z + baseR),
    ),
  });

  if (addCollisions) {
    const colR = Math.max(0.85, baseR * 0.68);
    obstacles.push({ x0: x - colR, x1: x + colR, z0: z - colR, z1: z + colR, level: y >= 3 ? 1 : 0 });
  }
}

function buildWreath(B, { x, y, z, yaw = 0, radius = 0.48 }, bulbs) {
  B.at(x, y, z, yaw, () => {
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const rx = Math.cos(a) * radius;
      const ry = Math.sin(a) * radius;
      B.box(rx, ry - 0.09, 0, 0.19, 0.19, 0.13, paint(PINE[i % PINE.length]), { rz: a });
      if (i % 3 === 0) B.box(rx * 0.95, ry - 0.04, 0.075, 0.08, 0.08, 0.05, paint(0xc42a30));
    }
    B.box(0, radius - 0.06, 0.08, 0.12, 0.12, 0.07, paint(0xb8242b));
    B.box(-0.14, radius - 0.03, 0.07, 0.18, 0.11, 0.06, paint(0xc92c34), { rz: 0.25 });
    B.box(0.14, radius - 0.03, 0.07, 0.18, 0.11, 0.06, paint(0xc92c34), { rz: -0.25 });
    B.box(-0.08, radius - 0.22, 0.07, 0.07, 0.22, 0.04, paint(0xa62027), { rz: -0.22 });
    B.box(0.08, radius - 0.22, 0.07, 0.07, 0.22, 0.04, paint(0xa62027), { rz: 0.22 });
  });

  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const lx = Math.cos(a) * radius;
    const ly = Math.sin(a) * radius;
    bulbs.push({
      x: x + lx * cos + 0.08 * sin,
      y: y + ly,
      z: z - lx * sin + 0.08 * cos,
      size: 0.055,
      phase: (i * 0.17) % 1,
      heightNorm: 0.65,
    });
  }
}

function buildDoorGarland(B, { x, y, z, width = 5.0 }, bulbs) {
  const segs = Math.max(8, Math.round(width / 0.38));
  for (let i = 0; i <= segs; i++) {
    const t = i / segs - 0.5;
    const gx = x + t * width;
    const sag = -Math.sin((i / segs) * Math.PI) * 0.16;
    B.box(gx, y + sag, z, 0.42, 0.22, 0.18, paint(PINE[i % PINE.length]), { rz: (i % 2 ? 0.12 : -0.12) });
    if (i % 2 === 0) {
      bulbs.push({
        x: gx, y: y + sag + 0.02, z: z + 0.11,
        size: 0.06,
        phase: (i * 0.19) % 1,
        heightNorm: 0.85,
      });
    }
  }
  buildWreath(B, { x, y: y - 0.06, z: z + 0.09, yaw: 0, radius: 0.44 }, bulbs);
}

function buildFireplaceStockings(B, fireplace, bulbs) {
  if (!fireplace?.position) return;
  const [fx, fy, fz] = fireplace.position;
  const rot = fireplace.rotation || 0;
  const width = fireplace.width || 2.0;
  const mantleY = fy + (fireplace.height || 0.44) + 0.18;
  const styles = [
    { sock: 0xb9272d, cuff: 0xf4f1ea, heel: 0xe6c15f },
    { sock: 0x225a3c, cuff: 0xf4f1ea, heel: 0xc92c34 },
    { sock: 0xb9272d, cuff: 0xf4f1ea, heel: 0x225a3c },
  ];
  B.at(fx, mantleY, fz, rot, () => {
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const lx = (i / steps - 0.5) * (width + 1.4);
      B.box(lx, 0.06, 0.31, 0.38, 0.1, 0.11, paint(PINE[i % PINE.length]), { ry: (i % 2 ? 0.1 : -0.1) });
    }
    const offsets = [-width * 0.84, -width * 0.60, width * 0.60, width * 0.84];
    offsets.forEach((lx, i) => {
      const st = styles[i % styles.length];
      B.box(lx, -0.02, 0.36, 0.16, 0.08, 0.09, paint(st.cuff));
      B.box(lx, -0.24, 0.355, 0.135, 0.23, 0.075, paint(st.sock));
      B.box(lx + 0.055, -0.32, 0.355, 0.205, 0.11, 0.075, paint(st.sock));
      B.box(lx + 0.12, -0.32, 0.355, 0.072, 0.11, 0.078, paint(st.heel));
    });
  });

  const cos = Math.cos(rot), sin = Math.sin(rot);
  for (let i = 0; i < 7; i++) {
    const lx = (i / 6 - 0.5) * (width + 1.2);
    const lz = 0.37;
    bulbs.push({
      x: fx + lx * cos + lz * sin,
      y: mantleY + 0.11,
      z: fz - lx * sin + lz * cos,
      size: 0.045,
      phase: i * 0.16,
      heightNorm: 0.4,
    });
  }
}

function buildCandyCane(B, x, y, z, yaw = 0, scale = 1) {
  const s = scale;
  B.at(x, y, z, yaw, () => {
    for (let i = 0; i < 7; i++) {
      B.box(0, i * 0.16 * s, 0, 0.11 * s, 0.165 * s, 0.11 * s, paint(i % 2 === 0 ? 0xf6f6f2 : 0xc6282e));
    }
    B.box(0.08 * s, 1.12 * s, 0, 0.17 * s, 0.11 * s, 0.11 * s, paint(0xc6282e));
    B.box(0.20 * s, 1.06 * s, 0, 0.11 * s, 0.15 * s, 0.11 * s, paint(0xf6f6f2));
    B.box(0.24 * s, 0.92 * s, 0, 0.10 * s, 0.15 * s, 0.10 * s, paint(0xc6282e));
  });
}

function buildLantern(B, x, y, z, bulbs) {
  B.box(x, y, z, 0.34, 0.05, 0.34, paint(0x23272b));
  for (const dx of [-0.12, 0.12]) {
    for (const dz of [-0.12, 0.12]) {
      B.box(x + dx, y + 0.05, z + dz, 0.035, 0.42, 0.035, paint(0x23272b));
    }
  }
  B.box(x, y + 0.47, z, 0.38, 0.07, 0.38, paint(0x23272b));
  B.box(x, y + 0.54, z, 0.24, 0.08, 0.24, paint(0x23272b));
  B.box(x, y + 0.62, z, 0.26, 0.055, 0.26, snowBright);
  bulbs.push({ x, y: y + 0.24, z, size: 0.16, phase: 0.15, heightNorm: 0.2 });
}

function buildIcicles(roofBatch, house) {
  if (!house) return;
  const r = seeded(4049);
  const yTop = house.height - 0.92;
  const addRow = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.floor(len / 0.95);
    for (let i = 0; i <= count; i++) {
      if (r() < 0.20) continue;
      const t = count ? i / count : 0;
      const ix = x0 + (x1 - x0) * t;
      const iz = z0 + (z1 - z0) * t;
      const h = 0.34 + r() * 0.62;
      roofBatch.box(ix, yTop - h, iz, 0.085, h, 0.085, paint(0xdff2ff), { shadow: false });
      if (h > 0.56) {
        roofBatch.box(ix, yTop - h - 0.22, iz, 0.048, 0.22, 0.048, paint(0xf0f9ff), { shadow: false });
      }
    }
  };
  addRow(house.x0 - 0.8, house.z1 + 0.14, house.x1 + 0.8, house.z1 + 0.14);
  addRow(house.x0 - 0.14, house.z0, house.x0 - 0.14, house.z1);
  addRow(house.x1 + 0.14, house.z0, house.x1 + 0.14, house.z1);
}

function buildMailboxDecor(B, mailbox, bulbs) {
  if (!mailbox) return;
  const { x, z, yaw = 0 } = mailbox;
  B.at(x, 0, z, yaw, () => {
    B.box(0, 1.38, 0, 0.44, 0.1, 0.58, snowBright);
    B.box(0, 1.47, -0.02, 0.34, 0.06, 0.44, snowShade);
    B.box(0, 1.24, 0.29, 0.18, 0.1, 0.05, paint(0xc4282e));
    B.box(0, 1.17, 0.29, 0.06, 0.14, 0.04, paint(0xefc762));
  });
  bulbs.push({ x, y: 1.46, z, size: 0.055, phase: 0.4, heightNorm: 0.5 });
}

function createSnowmanData(pos) {
  return {
    pos,
    wiggle: 0,
    box: new THREE.Box3(
      new THREE.Vector3(pos.x - 0.58, pos.y || 0, pos.z - 0.58),
      new THREE.Vector3(pos.x + 0.58, (pos.y || 0) + 2.1, pos.z + 0.58),
    ),
  };
}

export function buildChristmasDecor(ctx, options = {}) {
  const { grid, layer, built } = ctx;
  // Keep dedicated toggleable groups so Christmas Mode switches cleanly on & off
  const B = new BoxBatch(layer);
  const roofB = new BoxBatch(layer);
  const obstacles = [];
  const bulbs = [];
  const stars = [];
  const taken = [];
  const addCollisions = options.startActive === true;

  // 1. Resolve trees (custom config or smart auto-placement)
  let treeSpecs = [];
  if (Array.isArray(options.trees) && options.trees.length) {
    treeSpecs = options.trees.map(t => ({
      x: Number(t.x) || 0,
      z: Number(t.z) || 0,
      y: Number(t.y) || 0,
      scale: Number(t.scale) || 1.0,
      outdoor: t.outdoor !== undefined ? Boolean(t.outdoor) : !insideRect(L.HOUSE, Number(t.x) || 0, Number(t.z) || 0),
    }));
  } else {
    treeSpecs = [autoPlaceTree(ctx, taken)];
  }

  treeSpecs.forEach((spec, idx) => {
    taken.push({ x: spec.x, z: spec.z, r: 2.3 * spec.scale });
    buildTree(B, spec, idx, { bulbs, stars, obstacles, addCollisions });
  });

  // 2. Outdoor lantern & candy cane beside primary tree
  const primary = treeSpecs[0];
  if (primary) {
    const rLantern = 2.05 * primary.scale;
    const lx = primary.x - rLantern;
    const lz = primary.z + rLantern * 0.72;
    if (isSpotClear(lx, lz, 0.5, { grid, built, taken })) {
      buildLantern(B, lx, primary.y, lz, bulbs);
    }
    const cx = primary.x + rLantern * 0.95;
    const cz = primary.z + rLantern * 0.62;
    if (isSpotClear(cx, cz, 0.45, { grid, built, taken })) {
      buildCandyCane(B, cx, primary.y, cz, -0.45, 1.05);
    }
  }

  // 3. Interactive Snowman
  let snowmanSpec = null;
  if (options.snowman !== false) {
    if (options.snowman && typeof options.snowman === 'object') {
      snowmanSpec = {
        x: Number(options.snowman.x) || 0,
        z: Number(options.snowman.z) || 0,
        y: Number(options.snowman.y) || 0,
        yaw: Number(options.snowman.yaw) || 0,
      };
    } else if (primary) {
      snowmanSpec = autoPlaceSnowman(ctx, primary, taken);
    }
  }
  let snowman = null;
  if (snowmanSpec) {
    snowman = createSnowmanData(snowmanSpec);
    if (addCollisions) {
      obstacles.push({
        x0: snowmanSpec.x - 0.55, x1: snowmanSpec.x + 0.55,
        z0: snowmanSpec.z - 0.55, z1: snowmanSpec.z + 0.55,
        level: 0,
      });
    }
  }

  // 4. Door garlands / wreaths
  if (Array.isArray(options.wreaths)) {
    for (const w of options.wreaths) {
      if (w.garland) buildDoorGarland(B, w, bulbs);
      else buildWreath(B, w, bulbs);
    }
  } else if (L.HOUSE && L.ENTRANCE) {
    const cx = (L.ENTRANCE.x0 + L.ENTRANCE.x1) / 2;
    const w = Math.max(3.0, L.ENTRANCE.x1 - L.ENTRANCE.x0);
    buildDoorGarland(B, { x: cx, y: 2.95, z: L.HOUSE.z1 + 0.28, width: w }, bulbs);
    for (const side of [-1, 1]) {
      const ccx = cx + side * (w * 0.5 + 0.55);
      const ccz = L.HOUSE.z1 + 1.35;
      buildCandyCane(B, ccx, 0, ccz, side > 0 ? Math.PI : 0, 1.0);
    }
  }

  // 5. Auto fireplace stockings
  if (options.stockings !== false && built?.surfaces?.fireplace) {
    buildFireplaceStockings(B, built.surfaces.fireplace, bulbs);
  }

  // 6. Auto mailbox snow cap & ribbon
  if (options.mailboxDecor !== false && L.MAILBOX) {
    buildMailboxDecor(B, L.MAILBOX, bulbs);
  }

  // 7. Eaves icicles
  if (options.icicles !== false && L.HOUSE) {
    buildIcicles(roofB, L.HOUSE);
  }

  const batches = { christmas: B };
  if (roofB.items.glass.length || roofB.items.opaque.length) {
    batches.christmasRoof = roofB;
  }

  return {
    patch: { batches, obstacles },
    meta: {
      trees: treeSpecs,
      bulbs,
      stars,
      snowman,
      fireplace: built?.surfaces?.fireplace || null,
      portal: L.PORTAL || null,
      house: L.HOUSE || null,
      island: L.ISLAND || { x0: -36, x1: 38, z0: -26, z1: 31 },
    },
  };
}
