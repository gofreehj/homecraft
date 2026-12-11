// Streamlined dynamic GPU visuals for Christmas Mode (0 per-frame allocations):
// 1. Warm Candlelight Fairy Lights + Floating Tree Star Toppers + Portal Winter Stars (1 InstancedMesh)
// 2. Northern Aurora Borealis Sky Curtain (1 Mesh, visible only at dusk/night while active)
// 3. Shared Dynamic Pool (1 InstancedMesh, hidden when idle): Snowballs, Snow Footprints,
//    Outdoor Cold Breath Mist, Sparkle/Snow-Poof Bursts, and optional attached site stars.
import * as THREE from 'three';

const BULB_VERTEX = /* glsl */`
  attribute float aPhase;
  attribute float aHeight;
  attribute float aKind;
  uniform float uTime;
  uniform float uNight;
  uniform float uReduced;
  varying vec3 vColor;
  varying float vGlow;

  void main() {
    vec3 pos = position;
    float bob = 0.0;
    if (aKind > 0.5 && aKind < 1.5 && uReduced < 0.5) {
      float a = uTime * 0.85 + aPhase * 6.2831;
      float ca = cos(a), sa = sin(a);
      pos.xz = mat2(ca, -sa, sa, ca) * pos.xz;
      bob = sin(uTime * 2.0 + aPhase * 6.2831) * 0.055;
    }

    vec3 col;
    float twinkle;
    if (aKind > 1.5) {
      // Portal winter stars: shimmering ice-cyan & warm gold
      col = mix(vec3(0.74, 0.93, 1.0), vec3(1.0, 0.90, 0.65), step(0.5, fract(aPhase * 5.0)));
      twinkle = uReduced > 0.5 ? 0.9 : 0.65 + 0.42 * sin(uTime * 3.0 + aPhase * 18.0);
    } else if (aKind > 0.5) {
      // Tree star topper: radiant warm gold
      col = vec3(1.0, 0.92, 0.62);
      twinkle = uReduced > 0.5 ? 1.15 : 1.08 + 0.22 * sin(uTime * 2.4 + aPhase * 6.0);
    } else {
      // Refined warm candlelight breathing glow
      col = mix(vec3(1.0, 0.81, 0.46), vec3(1.0, 0.94, 0.74), fract(aPhase * 3.7));
      twinkle = uReduced > 0.5 ? 0.95 : 0.74 + 0.34 * sin(uTime * 2.0 + aPhase * 12.56);
    }

    vec4 worldPos = instanceMatrix * vec4(pos, 1.0);
    worldPos.y += bob;
    if (aKind > 1.5 && uReduced < 0.5) {
      worldPos.y += sin(uTime * 1.8 + aPhase * 12.56) * 0.14;
    }
    gl_Position = projectionMatrix * viewMatrix * worldPos;
    vColor = col;
    vGlow = twinkle * mix(0.98, 1.42, uNight);
  }
`;

const BULB_FRAGMENT = /* glsl */`
  varying vec3 vColor;
  varying float vGlow;
  void main() {
    gl_FragColor = vec4(vColor * vGlow, 1.0);
    #include <colorspace_fragment>
  }
`;

const AURORA_VERTEX = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURORA_FRAGMENT = /* glsl */`
  uniform float uTime;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    float x = vUv.x;
    float y = vUv.y;
    float wave1 = sin(x * 11.0 + uTime * 0.35 + sin(x * 4.5 - uTime * 0.2) * 1.4);
    float wave2 = sin(x * 23.0 - uTime * 0.48 + cos(x * 7.0 + uTime * 0.18) * 1.1);
    float curtain = smoothstep(-0.35, 0.9, wave1 * 0.65 + wave2 * 0.35);
    float vertical = smoothstep(0.0, 0.22, y) * (1.0 - smoothstep(0.38, 1.0, y));
    float edgeFade = smoothstep(0.0, 0.16, x) * (1.0 - smoothstep(0.84, 1.0, x));
    float shimmer = 0.78 + 0.22 * sin(x * 38.0 + y * 5.0 - uTime * 0.9);

    vec3 green = vec3(0.24, 0.92, 0.66);
    vec3 cyan = vec3(0.28, 0.76, 0.96);
    vec3 violet = vec3(0.62, 0.42, 0.95);
    vec3 col = mix(green, cyan, smoothstep(0.15, 0.55, y));
    col = mix(col, violet, smoothstep(0.45, 0.92, y));

    float alpha = curtain * vertical * edgeFade * shimmer * uStrength * 0.68;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col * alpha, alpha);
    #include <colorspace_fragment>
  }
`;

function createFairyLights({ stage, meta }) {
  const items = [];
  for (const b of meta.bulbs || []) items.push({ ...b, kind: 0 });
  for (const st of meta.stars || []) {
    const s = st.scale || 1;
    items.push({ x: st.x, y: st.y, z: st.z, sx: 0.34 * s, sy: 0.34 * s, sz: 0.34 * s, phase: 0.1, heightNorm: 1.0, kind: 1, rx: 0, ry: 0, rz: 0 });
    items.push({ x: st.x, y: st.y, z: st.z, sx: 0.54 * s, sy: 0.14 * s, sz: 0.14 * s, phase: 0.1, heightNorm: 1.0, kind: 1, rx: 0, ry: 0, rz: Math.PI / 4 });
    items.push({ x: st.x, y: st.y, z: st.z, sx: 0.14 * s, sy: 0.54 * s, sz: 0.14 * s, phase: 0.1, heightNorm: 1.0, kind: 1, rx: 0, ry: 0, rz: Math.PI / 4 });
  }
  if (meta.portal) {
    const p = meta.portal;
    const cos = Math.cos(p.yaw || 0), sin = Math.sin(p.yaw || 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const lx = Math.cos(a) * 1.18;
      const ly = 1.45 + Math.sin(a) * 1.48;
      items.push({ x: p.x + lx * cos, y: ly, z: p.z - lx * sin, size: 0.085, phase: i / 12, heightNorm: 0.5, kind: 2 });
    }
  }

  const count = Math.max(1, items.length);
  const geom = new THREE.BoxGeometry(1, 1, 1);
  const phases = new Float32Array(count);
  const heights = new Float32Array(count);
  const kinds = new Float32Array(count);

  const uniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uReduced: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    name: 'xmas-lights',
    uniforms,
    vertexShader: BULB_VERTEX,
    fragmentShader: BULB_FRAGMENT,
  });

  const mesh = new THREE.InstancedMesh(geom, mat, count);
  mesh.name = 'xmas-lights';
  mesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  items.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    dummy.scale.set(it.sx || it.size, it.sy || it.size, it.sz || it.size);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    phases[i] = it.phase || 0;
    heights[i] = it.heightNorm ?? 0.5;
    kinds[i] = it.kind || 0;
  });
  mesh.geometry = geom.clone();
  geom.dispose();
  mesh.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  mesh.geometry.setAttribute('aHeight', new THREE.InstancedBufferAttribute(heights, 1));
  mesh.geometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(kinds, 1));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.visible = false;
  stage.scene.add(mesh);

  return {
    mesh,
    uniforms,
    dispose() {
      stage.scene.remove(mesh);
      mesh.geometry.dispose();
      mat.dispose();
    },
  };
}

function createAurora({ stage, island }) {
  const geom = new THREE.PlaneGeometry(240, 44, 48, 4);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = x / 120;
    pos.setZ(i, t * t * 34 + Math.sin(t * 3.1) * 7);
    pos.setY(i, y + Math.cos(t * 1.4) * 5);
  }
  geom.computeVertexNormals();

  const uniforms = { uTime: { value: 0 }, uStrength: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    name: 'xmas-aurora',
    uniforms,
    vertexShader: AURORA_VERTEX,
    fragmentShader: AURORA_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = 'xmas-aurora';
  const cx = ((island?.x0 ?? -36) + (island?.x1 ?? 38)) * 0.5;
  mesh.position.set(cx, 38, (island?.z0 ?? -26) - 66);
  mesh.renderOrder = 1;
  mesh.visible = false;
  stage.scene.add(mesh);

  return {
    mesh,
    uniforms,
    dispose() {
      stage.scene.remove(mesh);
      geom.dispose();
      mat.dispose();
    },
  };
}

const POOL_CAPACITY = 180;
const C_SNOW = new THREE.Color(0xf6faff);
const C_FOOT = new THREE.Color(0xc4d8ea);
const C_BREATH = new THREE.Color(0xeef6fc);
const C_GOLD = new THREE.Color(0xffd76a);
const C_RED = new THREE.Color(0xd62d34);
const C_GREEN = new THREE.Color(0x31995d);
const C_ICE = new THREE.Color(0x9be2ff);

export function createChristmasEffects({ stage, meta, audio, options = {} }) {
  const auroraEnabled = options.aurora !== false;
  const fairy = createFairyLights({ stage, meta });
  const aurora = auroraEnabled ? createAurora({ stage, island: meta.island }) : null;

  const poolGeom = new THREE.BoxGeometry(1, 1, 1);
  const poolMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const poolMesh = new THREE.InstancedMesh(poolGeom, poolMat, POOL_CAPACITY);
  poolMesh.name = 'xmas-fx-pool';
  poolMesh.frustumCulled = false;
  poolMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  poolMesh.visible = false;

  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < POOL_CAPACITY; i++) {
    poolMesh.setMatrixAt(i, zero);
    poolMesh.setColorAt(i, C_SNOW);
  }
  poolMesh.instanceMatrix.needsUpdate = true;
  if (poolMesh.instanceColor) poolMesh.instanceColor.needsUpdate = true;
  stage.scene.add(poolMesh);

  const mTmp = new THREE.Matrix4();
  const vPos = new THREE.Vector3();
  const vScale = new THREE.Vector3();
  const qRot = new THREE.Quaternion();
  const eRot = new THREE.Euler();

  let nightAmount = 0;

  const MAX_PARTICLES = 100;
  const particles = Array.from({ length: MAX_PARTICLES }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    age: 0, life: 1, size: 0.1, gravity: 4, spin: 0, color: C_GOLD,
  }));
  let pHead = 0;

  const MAX_FOOTPRINTS = 24;
  const footprints = Array.from({ length: MAX_FOOTPRINTS }, () => ({
    alive: false, x: 0, y: 0.018, z: 0, yaw: 0, age: 0, life: 9,
  }));
  let fpHead = 0;
  let lastFootX = NaN, lastFootZ = NaN, footSide = 1;

  const MAX_BREATH = 10;
  const breaths = Array.from({ length: MAX_BREATH }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0.28, vz: 0, age: 0, life: 1.5,
  }));
  let breathHead = 0;
  let breathTimer = 2.0;

  const MAX_SNOWBALLS = 8;
  const snowballs = Array.from({ length: MAX_SNOWBALLS }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0,
  }));
  let sbHead = 0;

  const bonusTargets = [];
  const attachedStars = [];
  const vAttach = new THREE.Vector3();

  function spawnParticle(x, y, z, vx, vy, vz, { life = 1.0, size = 0.10, gravity = 4.5, spin = 4, color = C_GOLD } = {}) {
    const p = particles[pHead];
    pHead = (pHead + 1) % MAX_PARTICLES;
    p.alive = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0; p.life = life; p.size = size;
    p.gravity = gravity; p.spin = spin; p.color = color;
  }

  function burst(x, y, z, kind = 'snow', count = 20) {
    const palette = kind === 'snow' ? [C_SNOW, C_ICE, C_SNOW]
      : kind === 'star' ? [C_GOLD, C_SNOW, C_ICE]
        : [C_RED, C_GREEN, C_GOLD, C_SNOW, C_ICE];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (kind === 'snow' ? 1.4 : 2.1) + Math.random() * 2.2;
      const up = (kind === 'snow' ? 1.6 : 3.0) + Math.random() * 2.4;
      spawnParticle(
        x + (Math.random() - 0.5) * 0.22,
        y + (Math.random() - 0.5) * 0.22,
        z + (Math.random() - 0.5) * 0.22,
        Math.cos(a) * spd, up, Math.sin(a) * spd,
        {
          life: (kind === 'snow' ? 0.65 : 1.05) + Math.random() * 0.45,
          size: (kind === 'snow' ? 0.08 : 0.10) + Math.random() * 0.05,
          gravity: kind === 'star' ? 2.4 : 6.0,
          color: palette[i % palette.length],
        },
      );
    }
  }

  function throwSnowball(from, target) {
    const sb = snowballs[sbHead];
    sbHead = (sbHead + 1) % MAX_SNOWBALLS;
    const dx = target.x - from.x;
    const dy = target.y - from.y;
    const dz = target.z - from.z;
    const dist = Math.hypot(dx, dz);
    const flight = THREE.MathUtils.clamp(dist / 15.5, 0.28, 1.15);
    const g = 13.5;
    sb.alive = true;
    sb.x = from.x; sb.y = from.y; sb.z = from.z;
    sb.vx = dx / flight;
    sb.vy = (dy + 0.5 * g * flight * flight) / flight;
    sb.vz = dz / flight;
    sb.age = 0;
    audio?.playSnowballThrow();
  }

  let poolCursor = 0;
  function putBox(x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) {
    if (poolCursor >= POOL_CAPACITY) return;
    eRot.set(rx, ry, rz, 'YXZ');
    qRot.setFromEuler(eRot);
    vPos.set(x, y, z);
    vScale.set(sx, sy, sz);
    mTmp.compose(vPos, qRot, vScale);
    poolMesh.setMatrixAt(poolCursor, mTmp);
    poolMesh.setColorAt(poolCursor, color);
    poolCursor++;
  }

  function clearPool() {
    for (const p of particles) p.alive = false;
    for (const fp of footprints) fp.alive = false;
    for (const b of breaths) b.alive = false;
    for (const sb of snowballs) sb.alive = false;
    lastFootX = NaN;
    poolMesh.count = 0;
    poolMesh.visible = false;
  }

  function update(dt, elapsed, { active = true, player, avatar, world, isNight = false, mood = 'day', reducedMotion = false, snowOn = true }) {
    fairy.mesh.visible = active;
    if (!active) {
      if (aurora) aurora.mesh.visible = false;
      if (poolMesh.visible) clearPool();
      return;
    }

    poolCursor = 0;
    const targetNight = isNight ? 1 : mood === 'dusk' || mood === 'dawn' ? 0.55 : 0;
    nightAmount += (targetNight - nightAmount) * Math.min(1, dt * 3);

    fairy.uniforms.uTime.value = elapsed;
    fairy.uniforms.uNight.value = nightAmount;
    fairy.uniforms.uReduced.value = reducedMotion ? 1 : 0;

    if (aurora) {
      aurora.uniforms.uTime.value = elapsed;
      const strength = isNight ? 1.0 : mood === 'dusk' ? 0.42 : 0;
      aurora.uniforms.uStrength.value += (strength - aurora.uniforms.uStrength.value) * Math.min(1, dt * 1.8);
      aurora.mesh.visible = aurora.uniforms.uStrength.value > 0.015;
    }

    for (const s of attachedStars) {
      if (!s.object?.parent) continue;
      s.object.updateMatrixWorld(true);
      vAttach.set(s.x, s.y, s.z).applyMatrix4(s.object.matrixWorld);
      putBox(vAttach.x, vAttach.y, vAttach.z, s.size, s.size, s.size, C_GOLD, 0.6, elapsed * 1.4, 0.6);
    }

    // Outdoor snow footprints & cold breath mist
    const house = meta.house;
    const px = player?.pos?.x ?? 0;
    const py = player?.y ?? 0;
    const pz = player?.pos?.z ?? 0;
    const indoors = Boolean(house && px >= house.x0 && px < house.x1 && pz >= house.z0 && pz < house.z1 && py < house.height);
    const outdoorsOnGround = !indoors && !player?.flying && !player?.swimming && snowOn;

    if (outdoorsOnGround && !reducedMotion) {
      if (Number.isNaN(lastFootX)) { lastFootX = px; lastFootZ = pz; }
      if (Math.hypot(px - lastFootX, pz - lastFootZ) >= 0.56) {
        const heading = player.heading || 0;
        const sideX = Math.cos(heading) * 0.16 * footSide;
        const sideZ = -Math.sin(heading) * 0.16 * footSide;
        footSide *= -1;
        const fp = footprints[fpHead];
        fpHead = (fpHead + 1) % MAX_FOOTPRINTS;
        fp.alive = true;
        fp.x = px + sideX; fp.y = py + 0.018; fp.z = pz + sideZ;
        fp.yaw = heading; fp.age = 0;
        lastFootX = px; lastFootZ = pz;
        spawnParticle(fp.x, py + 0.08, fp.z, (Math.random() - 0.5) * 0.55, 0.65 + Math.random() * 0.45, (Math.random() - 0.5) * 0.55, {
          life: 0.42, size: 0.055, gravity: 3.5, color: C_SNOW,
        });
        audio?.playSnowStep();
      }
    } else {
      lastFootX = NaN;
    }

    for (let i = 0; i < MAX_FOOTPRINTS; i++) {
      const fp = footprints[i];
      if (!fp.alive) continue;
      fp.age += dt;
      if (fp.age >= fp.life) { fp.alive = false; continue; }
      const fade = 1 - fp.age / fp.life;
      putBox(fp.x, fp.y, fp.z, 0.19 * fade, 0.012, 0.30 * fade, C_FOOT, 0, fp.yaw, 0);
    }

    if (!indoors && !player?.swimming && snowOn && !reducedMotion && avatar?.root?.visible) {
      breathTimer -= dt;
      if (breathTimer <= 0) {
        breathTimer = 3.2 + Math.random() * 1.4;
        const h = player.heading || 0;
        const b = breaths[breathHead];
        breathHead = (breathHead + 1) % MAX_BREATH;
        b.alive = true;
        b.x = px + Math.sin(h) * 0.28; b.y = py + 1.52; b.z = pz + Math.cos(h) * 0.28;
        b.vx = Math.sin(h) * 0.42; b.vy = 0.22; b.vz = Math.cos(h) * 0.42;
        b.age = 0;
      }
    }
    for (let i = 0; i < MAX_BREATH; i++) {
      const b = breaths[i];
      if (!b.alive) continue;
      b.age += dt;
      if (b.age >= b.life) { b.alive = false; continue; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      b.vx *= 0.96; b.vz *= 0.96;
      const u = b.age / b.life;
      const s = Math.sin(u * Math.PI) * 0.13;
      if (s > 0.01) putBox(b.x, b.y, b.z, s, s * 0.85, s, C_BREATH, u * 1.5, u * 2, 0);
    }

    // Flying snowballs + target collisions
    for (let i = 0; i < MAX_SNOWBALLS; i++) {
      const sb = snowballs[i];
      if (!sb.alive) continue;
      sb.age += dt;
      sb.vy -= 13.5 * dt;
      sb.x += sb.vx * dt; sb.y += sb.vy * dt; sb.z += sb.vz * dt;
      putBox(sb.x, sb.y, sb.z, 0.21, 0.21, 0.21, C_SNOW, sb.age * 8, sb.age * 6, 0);

      vPos.set(sb.x, sb.y, sb.z);
      let hit = null;
      if (meta.snowman?.box.containsPoint(vPos)) {
        meta.snowman.wiggle = 1.0;
        burst(sb.x, sb.y, sb.z, 'snow', 18);
        hit = 'snowman';
      }
      if (!hit) {
        for (const st of meta.stars || []) {
          if (st.treeBox.containsPoint(vPos)) {
            burst(sb.x, sb.y, sb.z, 'star', 14);
            hit = 'tree';
            break;
          }
        }
      }
      if (!hit) {
        for (const bt of bonusTargets) {
          if (bt.box.containsPoint(vPos)) {
            burst(sb.x, sb.y, sb.z, 'confetti', 26);
            bt.onHit?.();
            hit = bt.kind || 'hoop';
            break;
          }
        }
      }
      if (!hit) {
        const blocked = sb.y <= 0.08 || (world?.grid && world.grid.type(Math.floor(sb.x), Math.floor(sb.y), Math.floor(sb.z)));
        if (blocked || sb.age > 3.2) {
          burst(sb.x, Math.max(0.15, sb.y), sb.z, 'snow', 14);
          hit = 'snow';
        }
      }
      if (hit) {
        sb.alive = false;
        audio?.playSnowballHit(hit);
      }
    }

    // Burst particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) { p.alive = false; continue; }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.04) { p.y = 0.04; p.vy *= -0.25; p.vx *= 0.6; p.vz *= 0.6; }
      const s = p.size * (1 - p.age / p.life);
      if (s > 0.008) putBox(p.x, p.y, p.z, s, s, s, p.color, p.age * p.spin, p.age * p.spin * 0.7, 0);
    }

    for (let i = poolCursor; i < POOL_CAPACITY; i++) poolMesh.setMatrixAt(i, zero);
    poolMesh.count = poolCursor;
    poolMesh.visible = poolCursor > 0;
    if (poolCursor > 0) {
      poolMesh.instanceMatrix.needsUpdate = true;
      if (poolMesh.instanceColor) poolMesh.instanceColor.needsUpdate = true;
    }
  }

  function warmup(on) {
    if (on) {
      fairy.mesh.visible = true;
      if (aurora) aurora.mesh.visible = true;
      poolMesh.count = 12;
      poolMesh.visible = true;
    } else {
      fairy.mesh.visible = false;
      if (aurora) aurora.mesh.visible = false;
      poolMesh.count = 0;
      poolMesh.visible = false;
    }
  }

  function dispose() {
    fairy.dispose();
    aurora?.dispose();
    stage.scene.remove(poolMesh);
    poolGeom.dispose();
    poolMat.dispose();
  }

  return {
    update,
    warmup,
    dispose,
    burst,
    throwSnowball,
    clearPool,
    addBonusTarget(target) { bonusTargets.push(target); },
    addAttachedStar(object, x, y, z, size = 0.22) { attachedStars.push({ object, x, y, z, size }); },
    get bonusTargets() { return bonusTargets; },
  };
}
