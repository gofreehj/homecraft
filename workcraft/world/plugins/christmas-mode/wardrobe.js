// Character, pet, & snowman festive voxels in ONE single InstancedMesh (1 draw call):
// - Avatar (and portal visitors): snugly seated Santa hat wrapping the brow + spring-bobbing pom-pom + red knit scarf
// - Island Cat: cozy mini Santa hat nestled between the ears
// - Island Dog: Rudolph reindeer antlers + glowing red nose
// - Interactive Snowman: animated wiggle & tipping top hat
// Always worn automatically while Christmas Mode is active; hides cleanly when inactive.
import * as THREE from 'three';

const PX = 1.8 / 32;
const MAX_INSTANCES = 68;

const RED = new THREE.Color(0xc6242b);
const RED_DARK = new THREE.Color(0x9e1b22);
const WHITE = new THREE.Color(0xf8faff);
const GOLD = new THREE.Color(0xe8c45e);
const ANTLER = new THREE.Color(0x7d5536);
const ANTLER_TIP = new THREE.Color(0x9a6d49);
const RUDOLPH_NOSE = new THREE.Color(0xff3338);
const BAND = new THREE.Color(0xb82229);
const COAL = new THREE.Color(0x1e2226);
const CARROT = new THREE.Color(0xe87b2a);
const TWIG = new THREE.Color(0x7c5437);

export function createWardrobe({ stage, avatar, snowman = null }) {
  const geom = new THREE.BoxGeometry(1, 1, 1);
  const glowUniform = { value: new THREE.Color(0.32, 0.35, 0.40) };
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uWardrobeGlow = glowUniform;
    shader.fragmentShader = 'uniform vec3 uWardrobeGlow;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uWardrobeGlow;',
    );
  };
  mat.customProgramCacheKey = () => 'xmas-wardrobe-snow';
  const mesh = new THREE.InstancedMesh(geom, mat, MAX_INSTANCES);
  mesh.name = 'xmas-wardrobe';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const mParent = new THREE.Matrix4();
  const mHat = new THREE.Matrix4();
  const mLocal = new THREE.Matrix4();
  const mOut = new THREE.Matrix4();
  const mInst = new THREE.Matrix4();
  const vPos = new THREE.Vector3();
  const vScale = new THREE.Vector3();
  const vOne = new THREE.Vector3(1, 1, 1);
  const qRot = new THREE.Quaternion();
  const eRot = new THREE.Euler();
  const vPrevHead = new THREE.Vector3();
  const vCurHead = new THREE.Vector3();
  let hasPrev = false;

  let pomX = 0, pomZ = 0, pomVx = 0, pomVz = 0;
  let scarfSwing = 0;
  let catMesh = null;
  let dogMesh = null;
  let petScanClock = 0;

  function findPets() {
    if (!catMesh) catMesh = stage.scene.getObjectByName('ginger-white-cat') || null;
    if (!dogMesh) dogMesh = stage.scene.getObjectByName('doberman') || null;
  }

  for (let i = 0; i < MAX_INSTANCES; i++) {
    mesh.setMatrixAt(i, zero);
    mesh.setColorAt(i, WHITE);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.visible = false;
  stage.scene.add(mesh);

  let cursor = 0;
  function emit(parentMat, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
    if (cursor >= MAX_INSTANCES) return;
    eRot.set(rx, ry, rz, 'YXZ');
    qRot.setFromEuler(eRot);
    vPos.set(x, y, z);
    vScale.set(w, h, d);
    mLocal.compose(vPos, qRot, vScale);
    mOut.multiplyMatrices(parentMat, mLocal);
    mesh.setMatrixAt(cursor, mOut);
    mesh.setColorAt(cursor, color);
    cursor++;
  }

  function extractPetPart(petMesh, instanceIndex, outMat) {
    if (!petMesh?.isInstancedMesh || instanceIndex >= petMesh.count) return false;
    petMesh.updateMatrixWorld(true);
    petMesh.getMatrixAt(instanceIndex, mInst);
    mInst.decompose(vPos, qRot, vScale);
    if (vScale.x < 1e-3 || vScale.y < 1e-3) return false;
    outMat.compose(vPos, qRot, vOne);
    outMat.premultiply(petMesh.matrixWorld);
    return true;
  }

  function update(dt, elapsed, { active = true, reducedMotion = false, isNight = false, snowOn = true } = {}) {
    if (!active) {
      mesh.visible = false;
      mesh.count = 0;
      return;
    }
    mesh.visible = true;
    cursor = 0;

    if (!snowOn) glowUniform.value.setRGB(0, 0, 0);
    else if (isNight) glowUniform.value.setRGB(0.14, 0.19, 0.27);
    else glowUniform.value.setRGB(0.38, 0.42, 0.47);

    if (!catMesh || !dogMesh) {
      petScanClock -= dt;
      if (petScanClock <= 0) {
        petScanClock = 1.0;
        findPets();
      }
    }

    // 1. Player Santa Hat (pulled snugly down onto the brow!) + Cozy Scarf
    const showPlayer = Boolean(avatar?.root?.visible);
    if (showPlayer) {
      avatar.root.updateMatrixWorld(true);

      if (avatar.head) {
        avatar.head.getWorldPosition(vCurHead);
        if (hasPrev && dt > 0 && !reducedMotion) {
          const vx = THREE.MathUtils.clamp((vCurHead.x - vPrevHead.x) / dt, -8, 8);
          const vz = THREE.MathUtils.clamp((vCurHead.z - vPrevHead.z) / dt, -8, 8);
          const targetX = -vx * 0.014 + Math.sin(elapsed * 2.2) * 0.010;
          const targetZ = -vz * 0.014 - 0.04;
          pomVx += ((targetX - pomX) * 42 - pomVx * 7.5) * dt;
          pomVz += ((targetZ - pomZ) * 42 - pomVz * 7.5) * dt;
          pomX = THREE.MathUtils.clamp(pomX + pomVx * dt, -0.14, 0.14);
          pomZ = THREE.MathUtils.clamp(pomZ + pomVz * dt, -0.16, 0.12);
          scarfSwing += (Math.min(0.45, Math.hypot(vx, vz) * 0.08) - scarfSwing) * Math.min(1, dt * 8);
        } else {
          pomX = 0;
          pomZ = -0.04;
          scarfSwing = 0;
        }
        vPrevHead.copy(vCurHead);
        hasPrev = true;

        const hm = avatar.head.matrixWorld;
        // Plush white fur brim pulled low around the upper forehead/temples (head top is 8*PX, hair cap 8.5*PX)
        emit(hm, 0, 6.5 * PX, 0, 0.565, 0.135, 0.565, WHITE);
        // Crimson crown hugging the top of the head and curving cozily back-right
        emit(hm, 0, 8.2 * PX, -0.01, 0.495, 0.14, 0.495, RED, -0.10, 0, -0.05);
        emit(hm, 0.03 + pomX * 0.35, 9.8 * PX, -0.06 + pomZ * 0.25, 0.35, 0.135, 0.35, RED, -0.28, 0, -0.13);
        emit(hm, 0.07 + pomX * 0.65, 11.0 * PX, -0.15 + pomZ * 0.5, 0.22, 0.125, 0.22, RED_DARK, -0.56, 0, -0.24);
        emit(hm, 0.10 + pomX * 0.9, 11.3 * PX, -0.26 + pomZ * 0.75, 0.14, 0.11, 0.14, RED, -0.94, 0, -0.32);
        // Spring-bobbing white pom-pom hanging past the bent tip
        emit(hm, 0.12 + pomX, 10.4 * PX, -0.34 + pomZ, 0.135, 0.135, 0.135, WHITE);
      }

      if (avatar.body) {
        const bm = avatar.body.matrixWorld;
        emit(bm, 0, 23.4 * PX, 0, 0.50, 0.105, 0.30, RED);
        emit(bm, 0, 23.4 * PX, 0.145, 0.46, 0.035, 0.03, GOLD);
        emit(bm, -0.12, 20.6 * PX, 0.155 + scarfSwing * 0.08, 0.125, 0.27, 0.055, RED_DARK, -scarfSwing * 0.6);
        emit(bm, -0.12, 18.7 * PX, 0.158 + scarfSwing * 0.14, 0.125, 0.065, 0.058, GOLD, -scarfSwing * 0.7);
      }
    }

    // 2. Island Cat Mini Santa Hat (seated snugly between ears)
    if (catMesh?.visible && extractPetPart(catMesh, 4, mParent)) {
      emit(mParent, 0.012, 0.128, -0.01, 0.21, 0.055, 0.21, WHITE, 0, 0, -0.12);
      emit(mParent, 0.022, 0.185, -0.02, 0.15, 0.082, 0.15, RED, -0.16, 0, -0.16);
      emit(mParent, 0.038, 0.245, -0.05, 0.09, 0.072, 0.09, RED_DARK, -0.38, 0, -0.20);
      emit(mParent, 0.052, 0.258, -0.11, 0.068, 0.068, 0.068, WHITE);
    }

    // 3. Island Dog ("Rudolph Doberman"): Reindeer Antlers + Glowing Red Nose
    if (dogMesh?.visible) {
      if (extractPetPart(dogMesh, 4, mParent)) {
        emit(mParent, 0, 0.135, -0.01, 0.29, 0.045, 0.075, BAND);
        for (const s of [-1, 1]) {
          emit(mParent, s * 0.12, 0.26, -0.01, 0.048, 0.24, 0.048, ANTLER, -0.08, 0, -s * 0.34);
          emit(mParent, s * 0.20, 0.41, -0.03, 0.042, 0.18, 0.042, ANTLER, -0.12, 0, -s * 0.52);
          emit(mParent, s * 0.13, 0.35, 0.05, 0.035, 0.12, 0.035, ANTLER_TIP, 0.45, 0, -s * 0.12);
          if (s === 1) emit(mParent, 0, 0.155, 0.03, 0.055, 0.055, 0.055, GOLD);
        }
      }
      if (extractPetPart(dogMesh, 7, mParent)) {
        const pulse = reducedMotion ? 1 : 1 + Math.sin(elapsed * 4.2) * 0.08;
        emit(mParent, 0, 0.01, 0.042, 0.088 * pulse, 0.082 * pulse, 0.072 * pulse, RUDOLPH_NOSE);
      }
    }

    // 4. Interactive Snowman (0 extra draw calls)
    if (snowman) {
      if (snowman.wiggle > 0) snowman.wiggle = Math.max(0, snowman.wiggle - dt * 1.4);
      const w = snowman.wiggle;
      const tilt = w > 0 ? Math.sin(w * 20) * 0.14 * w : 0;
      eRot.set(0, snowman.pos.yaw || 0, tilt, 'YXZ');
      qRot.setFromEuler(eRot);
      vPos.set(snowman.pos.x, snowman.pos.y || 0, snowman.pos.z);
      mParent.compose(vPos, qRot, vOne);

      emit(mParent, 0, 0.38, 0, 0.88, 0.72, 0.88, WHITE);
      emit(mParent, 0, 1.00, 0, 0.64, 0.56, 0.64, WHITE);
      emit(mParent, 0, 1.48, 0, 0.46, 0.44, 0.46, WHITE);
      emit(mParent, 0, 1.245, 0, 0.52, 0.11, 0.52, RED);
      emit(mParent, 0.18, 1.06, 0.27, 0.11, 0.32, 0.07, RED);
      emit(mParent, 0.18, 0.91, 0.275, 0.11, 0.06, 0.075, GOLD);
      emit(mParent, 0, 0.88, 0.33, 0.07, 0.07, 0.04, COAL);
      emit(mParent, 0, 1.04, 0.33, 0.07, 0.07, 0.04, COAL);
      emit(mParent, 0, 1.15, 0.33, 0.07, 0.07, 0.04, COAL);
      emit(mParent, -0.1, 1.52, 0.235, 0.06, 0.06, 0.04, COAL);
      emit(mParent, 0.1, 1.52, 0.235, 0.06, 0.06, 0.04, COAL);
      emit(mParent, 0, 1.44, 0.30, 0.07, 0.07, 0.20, CARROT);
      emit(mParent, -0.46, 1.01, 0, 0.46, 0.055, 0.055, TWIG, 0, 0, 0.35);
      emit(mParent, 0.46, 1.01, 0, 0.46, 0.055, 0.055, TWIG, 0, 0, -0.35);

      const hatLift = w > 0 ? Math.sin(Math.min(1, w * 1.4) * Math.PI) * 0.28 : 0;
      const hatTilt = w > 0 ? -Math.sin(Math.min(1, w * 1.4) * Math.PI) * 0.35 : 0;
      eRot.set(0, 0, hatTilt, 'YXZ');
      qRot.setFromEuler(eRot);
      vPos.set(0, 1.70 + hatLift, 0);
      mLocal.compose(vPos, qRot, vOne);
      mHat.multiplyMatrices(mParent, mLocal);
      emit(mHat, 0, 0.03, 0, 0.62, 0.06, 0.62, COAL);
      emit(mHat, 0, 0.22, 0, 0.42, 0.32, 0.42, COAL);
      emit(mHat, 0, 0.115, 0, 0.435, 0.07, 0.435, RED);
      emit(mHat, 0, 0.405, 0, 0.38, 0.055, 0.38, WHITE);
    }

    for (let i = cursor; i < MAX_INSTANCES; i++) mesh.setMatrixAt(i, zero);
    mesh.count = cursor;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  function warmup(on) {
    if (on) {
      mesh.count = MAX_INSTANCES;
      mesh.visible = true;
    } else {
      mesh.visible = false;
      mesh.count = 0;
    }
  }

  function dispose() {
    stage.scene.remove(mesh);
    geom.dispose();
    mat.dispose();
  }

  return { mesh, update, warmup, dispose };
}
