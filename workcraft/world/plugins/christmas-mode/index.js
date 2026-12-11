// Homecraft Christmas Mode Plugin (`christmas-mode`, PLUGIN_API = 1).
// Opens directly in crisp deep-winter snow mode (preserving automatic live day/night)
// with a top-right countdown toggle, warm-lit voxel trees, icicles, snowman, Santa hats
// & pet antlers, unified sound-button Christmas soundtrack, walk-friendly snowball throw,
// and an integrated Photo Studio Christmas-tree camera angle.
import * as THREE from 'three';
import { buildChristmasDecor } from './world-decor.js';
import { createChristmasAudio } from './audio.js';
import { createWardrobe } from './wardrobe.js';
import { createChristmasEffects } from './effects.js';
import { createChristmasUI } from './ui.js';

let builtMeta = null;

export default {
  build(ctx, options = {}) {
    const result = buildChristmasDecor(ctx, options);
    builtMeta = result.meta;
    return result.patch;
  },

  setup(host, options = {}) {
    const meta = builtMeta || { trees: [], bulbs: [], stars: [], snowman: null, fireplace: null, portal: null, house: null, island: null };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const snowballEnabled = options.snowball !== false;

    let active = false;
    let pendingAutoMusic = false;
    let unlockWired = false;
    let savedWeatherMode = host.getWeatherMode() || 'auto';
    let currentMood = host.getTimeMode() === 'night' ? 'night' : 'day';
    host.events.on('mood', m => { currentMood = m; });

    // Lift snow-covered open-sky surfaces into crisp powdery winter white
    const snowGlow = { value: new THREE.Color(0, 0, 0) };
    const snowGlowTarget = new THREE.Color(0, 0, 0);
    const patchedMats = [];
    for (const mat of [
      host.world?.materials?.voxel,
      host.world?.materials?.box,
      host.world?.materials?.voxelCutout,
      host.world?.materials?.boxCutout,
    ]) {
      if (!mat || typeof mat.onBeforeCompile !== 'function') continue;
      const origCompile = mat.onBeforeCompile;
      const origKey = mat.customProgramCacheKey;
      mat.onBeforeCompile = function (shader, renderer) {
        origCompile.call(this, shader, renderer);
        shader.uniforms.uChristmasSnowGlow = snowGlow;
        shader.fragmentShader = 'uniform vec3 uChristmasSnowGlow;\n' + shader.fragmentShader.replace(
          'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.96, 0.98), snowCover);',
          'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.99, 1.0), snowCover); totalEmissiveRadiance += snowCover * uChristmasSnowGlow;',
        );
      };
      mat.customProgramCacheKey = () => `${origKey ? origKey.call(mat) : ''}-xmas-snow`;
      mat.needsUpdate = true;
      patchedMats.push({ mat, origCompile, origKey });
    }
    host.onDispose(() => {
      for (const { mat, origCompile, origKey } of patchedMats) {
        mat.onBeforeCompile = origCompile;
        mat.customProgramCacheKey = origKey;
        mat.needsUpdate = true;
      }
    });

    // Keep ground snow instant (uSnow = 1.0, never patchy) whenever Christmas Mode & snow are active
    const prevBeforeRender = host.stage.scene.onBeforeRender;
    host.stage.scene.onBeforeRender = function (...args) {
      if (active && host.getWeatherMode() === 'snow' && host.world?.materials?.uniforms?.uSnow) {
        host.world.materials.uniforms.uSnow.value = 1.0;
      }
      if (typeof prevBeforeRender === 'function') prevBeforeRender.apply(this, args);
    };
    host.onDispose(() => {
      host.stage.scene.onBeforeRender = prevBeforeRender;
    });

    const audio = createChristmasAudio({ sound: host.sound, signal: host.signal, options });
    const wardrobe = createWardrobe({ stage: host.stage, avatar: host.avatar, snowman: meta.snowman });
    const effects = createChristmasEffects({ stage: host.stage, meta, audio, options });

    function syncGroupVisibility() {
      const groups = host.world?.groups;
      if (!groups) return;
      if (groups.christmas) groups.christmas.visible = active;
      if (groups.christmasRoof) {
        groups.christmasRoof.visible = active && !host.world.hidden?.has('roof');
      }
    }

    const soundBtn = document.getElementById('soundButton');
    let syncingSoundBtn = false;

    function ensureSiteSoundOn() {
      if (host.sound?.on) return;
      if (soundBtn) {
        syncingSoundBtn = true;
        try {
          soundBtn.click();
        } finally {
          syncingSoundBtn = false;
        }
      } else {
        host.sound?.setOn?.(true);
      }
    }

    function clearUnlockListeners() {
      if (!unlockWired) return;
      unlockWired = false;
      for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) {
        document.removeEventListener(ev, handleFirstGesture, true);
      }
    }

    function handleFirstGesture(e) {
      if (!pendingAutoMusic || !active || !host.sound?.on) {
        clearUnlockListeners();
        return;
      }
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(`#corner button[data-plugin="${host.id}"][data-plugin-control="toggle"], #soundButton`)) {
        pendingAutoMusic = false;
        clearUnlockListeners();
        return;
      }
      // Also wake engine WebAudio context for unified sound effects
      host.sound?.setOn?.(true);
      audio.tryAutoPlay(
        () => {
          pendingAutoMusic = false;
          clearUnlockListeners();
          ui?.syncUI();
        },
        () => {
          // Keep armed so subsequent touchend/click unlocks iOS Safari audio
        },
      );
    }

    function armAutoMusic() {
      if (!host.sound?.on) return;
      pendingAutoMusic = true;
      if (!unlockWired) {
        unlockWired = true;
        for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) {
          document.addEventListener(ev, handleFirstGesture, { capture: true, signal: host.signal });
        }
      }
      audio.tryAutoPlay(
        () => {
          pendingAutoMusic = false;
          clearUnlockListeners();
          ui?.syncUI();
        },
        () => {
          ui?.syncUI();
        },
      );
    }

    // Unify Christmas music directly with Homecraft's built-in `#soundButton`
    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        if (syncingSoundBtn || !active) return;
        pendingAutoMusic = false;
        clearUnlockListeners();
        if (host.sound?.on) {
          audio.setPlaying(true);
        } else {
          audio.setPlaying(false);
        }
      }, { signal: host.signal });
    }

    function setActive(next, { fromUser = false } = {}) {
      const want = Boolean(next);
      if (want === active && !fromUser) {
        syncGroupVisibility();
        return active;
      }
      active = want;
      if (active) {
        savedWeatherMode = host.getWeatherMode() || 'auto';
        // Activate instant deep-winter snow while keeping day/night completely automatic!
        host.setWeatherMode('snow');
        if (host.world?.materials?.uniforms?.uSnow) {
          host.world.materials.uniforms.uSnow.value = 1.0;
        }
        const isNight = Boolean(host.world?.isNight?.());
        snowGlow.value.setRGB(...(isNight ? [0.16, 0.21, 0.30] : [0.44, 0.48, 0.54]));
        // Christmas mode turns on the unified site sound & BGM by default.
        ensureSiteSoundOn();
        if (fromUser) {
          pendingAutoMusic = false;
          clearUnlockListeners();
          audio.setPlaying(true);
        } else {
          armAutoMusic();
        }
      } else {
        pendingAutoMusic = false;
        clearUnlockListeners();
        audio.setPlaying(false);
        effects.clearPool();
        snowGlow.value.setRGB(0, 0, 0);
        if (host.getWeatherMode() === 'snow') {
          host.setWeatherMode(savedWeatherMode === 'snow' ? 'auto' : savedWeatherMode);
        }
      }
      syncGroupVisibility();
      ui?.syncUI();
      return active;
    }

    function toggleActive() {
      return setActive(!active, { fromUser: true });
    }

    // Pre-allocated vectors/raycaster for zero-GC snowball throws
    const hitVec = new THREE.Vector3();
    const handPos = new THREE.Vector3();
    const aimVec = new THREE.Vector3();
    const centerVec = new THREE.Vector3();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const rightRaycaster = new THREE.Raycaster();
    const rightNdc = new THREE.Vector2();

    function throwAt(targetPoint) {
      if (!active || !snowballEnabled) return false;
      if (host.avatar?.hand) {
        host.avatar.root.updateMatrixWorld(true);
        host.avatar.hand.getWorldPosition(handPos);
      } else {
        handPos.set(host.player.pos.x, (host.player.y || 0) + 1.35, host.player.pos.z);
      }
      host.avatar?.reach?.('R');
      effects.throwSnowball(handPos, targetPoint);
      return true;
    }

    function throwForward() {
      if (!active || !snowballEnabled) return false;
      const px = host.player.pos.x;
      const py = host.player.y || 0;
      const pz = host.player.pos.z;
      const yaw = Number.isFinite(host.player.heading) ? host.player.heading : (host.avatar?.root?.rotation?.y || 0);
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);

      // Gentle auto-aim assist if facing a snowman, basketball hoop, or Christmas tree within 18m
      let bestDist = 18;
      let hasAim = false;
      const considerBox = box => {
        if (!box) return;
        box.getCenter(centerVec);
        const dx = centerVec.x - px;
        const dz = centerVec.z - pz;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.8 || dist > bestDist) return;
        const dot = (dx * fx + dz * fz) / dist;
        if (dot > 0.72) {
          bestDist = dist;
          aimVec.copy(centerVec);
          hasAim = true;
        }
      };

      if (meta.snowman?.box) considerBox(meta.snowman.box);
      for (const bt of effects.bonusTargets) considerBox(bt.box);
      for (const st of meta.stars) considerBox(st.treeBox);

      if (!hasAim) {
        aimVec.set(px + fx * 11, py + 0.35, pz + fz * 11);
      }
      return throwAt(aimVec);
    }

    // Integrated Photo Studio Christmas-tree framing (adapts to 16:9 / 9:16 / 1:1)
    function applyPhotoTreeAngle() {
      const tr = meta.trees?.[0];
      if (!tr) return;
      const s = tr.scale || 1;
      const ratio = document.getElementById('photoStudio')?.dataset?.ratio || '16:9';
      const isPortrait = ratio === '9:16' || (ratio === '1:1' && innerHeight > innerWidth);
      const px = tr.x - 2.05 * s;
      const pz = tr.z + 1.35 * s;
      const camX = tr.x - (isPortrait ? 0.75 : 1.15) * s;
      const camY = (tr.y || 0) + (isPortrait ? 2.75 : 2.35) * s;
      const camZ = tr.z + (isPortrait ? 10.6 : 9.4) * s;
      const lookX = tr.x - 0.65 * s;
      const lookY = (tr.y || 0) + (isPortrait ? 2.45 : 2.25) * s;
      const lookZ = tr.z + 0.15 * s;

      host.avatar?.poseSelfie?.(false);
      host.player.teleport(px, pz, { look: [camX, camZ] });
      host.avatar?.wave?.();
      host.rig.showcase([camX, camY, camZ], [lookX, lookY, lookZ]);
    }

    let ui = createChristmasUI({
      host,
      meta,
      options,
      actions: {
        isActive: () => active,
        toggleActive,
        throwForward,
        applyPhotoTreeAngle,
      },
    });

    // Default into Christmas Mode on load (click the toggle button once to exit cleanly).
    if (options.startActive !== false) {
      setActive(true, { fromUser: false });
    } else {
      syncGroupVisibility();
    }

    // Keyboard shortcut (`B` fires a snowball forward without locking walking)
    if (snowballEnabled) {
      host.input.onKey('b', () => {
        if (!active) return false;
        throwForward();
        return true;
      });
    }

    // 3D Raycasting Picker (Plan A):
    // - Tap ground -> normal walking (picker returns null, never blocks movement!)
    // - Tap snowman / Christmas tree / basketball hoop -> throws a snowball directly at it!
    host.addPicker(ray => {
      if (!active || !snowballEnabled) return null;

      let bestT = Infinity;
      let bestPoint = null;

      const testBox = box => {
        if (!box || !ray.intersectBox(box, hitVec)) return;
        const t = hitVec.distanceTo(ray.origin);
        if (t < bestT) {
          bestT = t;
          bestPoint = hitVec.clone();
        }
      };

      if (meta.snowman?.box) testBox(meta.snowman.box);
      for (const bt of effects.bonusTargets) testBox(bt.box);
      for (const st of meta.stars) testBox(st.treeBox);

      if (!bestPoint) return null;
      return {
        t: bestT,
        cursor: 'pointer',
        onTap: () => {
          throwAt(bestPoint);
        },
      };
    });

    // Desktop bonus: right-click anywhere on the canvas throws a snowball right at the cursor
    const canvas = host.stage?.renderer?.domElement;
    if (canvas && snowballEnabled) {
      canvas.addEventListener('pointerdown', e => {
        if (!active || e.button !== 2) return;
        if (document.body.classList.contains('reading') || document.body.classList.contains('phone-on') || document.body.classList.contains('photo-mode')) return;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        rightNdc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        rightRaycaster.setFromCamera(rightNdc, host.stage.camera);
        const ray = rightRaycaster.ray;

        let target = null;
        let bestT = Infinity;
        const testBox = box => {
          if (!box || !ray.intersectBox(box, hitVec)) return;
          const t = hitVec.distanceTo(ray.origin);
          if (t < bestT) {
            bestT = t;
            target = hitVec.clone();
          }
        };
        if (meta.snowman?.box) testBox(meta.snowman.box);
        for (const bt of effects.bonusTargets) testBox(bt.box);
        for (const st of meta.stars) testBox(st.treeBox);

        if (!target) {
          groundPlane.constant = -(host.player.y || 0);
          if (ray.intersectPlane(groundPlane, hitVec) && hitVec.distanceTo(ray.origin) < 55) {
            target = hitVec.clone();
            target.y += 0.2;
          } else {
            target = ray.origin.clone().addScaledVector(ray.direction, 18);
          }
        }
        throwAt(target);
      }, { signal: host.signal });
    }

    host.expose({
      meta,
      effects,
      wardrobe,
      audio,
      ui,
      isActive: () => active,
      setActive: on => setActive(on, { fromUser: false }),
      toggleActive,
      throwForward,
      throwAt,
      nextTrack: audio.nextTrack,
      addBonusTarget: effects.addBonusTarget,
      addAttachedStar: effects.addAttachedStar,
      toast: ui.toast,
    });

    let elapsedTotal = 0;
    let lastAudioPlaying = audio.playing;
    let lastTrackIndex = audio.trackIndex;

    return {
      update(dt) {
        const safeDt = Math.max(0, Number(dt) || 0);
        elapsedTotal += safeDt;
        syncGroupVisibility();

        const isNight = Boolean(host.world?.isNight?.());
        const snowOn = active && host.getWeatherMode() === 'snow';
        const isReduced = reduced.matches;

        if (!snowOn) snowGlowTarget.setRGB(0, 0, 0);
        else if (isNight) snowGlowTarget.setRGB(0.16, 0.21, 0.30);
        else if (currentMood === 'dusk' || currentMood === 'dawn') snowGlowTarget.setRGB(0.30, 0.32, 0.38);
        else snowGlowTarget.setRGB(0.44, 0.48, 0.54);
        snowGlow.value.lerp(snowGlowTarget, Math.min(1, safeDt * 4 + 0.05));

        audio.update(safeDt);
        if (audio.playing !== lastAudioPlaying || audio.trackIndex !== lastTrackIndex) {
          lastAudioPlaying = audio.playing;
          lastTrackIndex = audio.trackIndex;
          ui.syncUI();
        }
        wardrobe.update(safeDt, elapsedTotal, { active, reducedMotion: isReduced, isNight, snowOn });
        effects.update(safeDt, elapsedTotal, {
          active,
          player: host.player,
          avatar: host.avatar,
          world: host.world,
          isNight,
          mood: isNight ? 'night' : currentMood,
          reducedMotion: isReduced,
          snowOn,
        });
      },
      warmup(on) {
        wardrobe.warmup(on);
        effects.warmup(on);
        if (!on) syncGroupVisibility();
      },
      dispose() {
        audio.dispose();
        wardrobe.dispose();
        effects.dispose();
        builtMeta = null;
      },
    };
  },
};
