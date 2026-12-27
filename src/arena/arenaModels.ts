import * as THREE from 'three';
import {
  DUEL_ARENA_CENTER,
  DUEL_ARENA_RADIUS,
  getArenaWeapon,
  type AfkZoneDef,
  type ArenaWeaponId,
  type ExploreNodeDef,
} from '../shared/arenaLogic';
import {
  applyFresnelRim,
  createVolumetricBeamMaterial,
  type FresnelUniformBundle,
} from './arenaShaders';
import type { ProceduralSurfaceMaps } from './arenaTextures';

export interface ExoVanguardRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponMount: THREE.Group;
  currentWeaponId: ArenaWeaponId;
  aimRecoil: number;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  coreMesh: THREE.Mesh;
  thrusterMat: THREE.MeshStandardMaterial;
  shieldMesh: THREE.Mesh;
  shieldMat: THREE.ShaderMaterial;
  beamMats: THREE.ShaderMaterial[];
  beamGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  gaitPhase: number;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.72)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedContactShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (!sharedContactShadowTex) {
    sharedContactShadowTex = createContactShadowTexture();
  }
  return sharedContactShadowTex;
}

export function createExoVanguardModel(options: {
  accentHex: number;
  isLocal: boolean;
  fresnelBundles: FresnelUniformBundle[];
}): { group: THREE.Group; rig: ExoVanguardRig } {
  const { accentHex, isLocal, fresnelBundles } = options;
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Materials
  const armorMat = new THREE.MeshPhysicalMaterial({
    color: isLocal ? 0x162033 : 0x1e1b2e,
    metalness: 0.72,
    roughness: 0.28,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
  });
  fresnelBundles.push(applyFresnelRim(armorMat, accentHex, 0.95, 2.7));

  const underSuitMat = new THREE.MeshStandardMaterial({
    color: 0x0b101b,
    metalness: 0.45,
    roughness: 0.62,
  });
  fresnelBundles.push(applyFresnelRim(underSuitMat, accentHex, 0.45, 3.2));

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x050b18,
    emissive: accentHex,
    emissiveIntensity: 0.42,
    metalness: 0.92,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.52,
  });

  const thrusterMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 2.4,
    roughness: 0.2,
    metalness: 0.1,
  });

  // Ground contact shadow disc
  const shadowGeo = new THREE.PlaneGeometry(1.7, 1.7);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Torso (beveled sculpted chestplate + spine reactor)
  const torso = new THREE.Group();
  torso.position.y = 1.18;
  bodyPivot.add(torso);

  const chestShape = new THREE.Shape();
  chestShape.moveTo(-0.31, -0.28);
  chestShape.quadraticCurveTo(-0.36, 0.08, -0.27, 0.34);
  chestShape.lineTo(0.27, 0.34);
  chestShape.quadraticCurveTo(0.36, 0.08, 0.31, -0.28);
  chestShape.quadraticCurveTo(0, -0.36, -0.31, -0.28);

  const chestGeo = new THREE.ExtrudeGeometry(chestShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 4,
    curveSegments: 14,
  });
  chestGeo.center();
  const chestMesh = new THREE.Mesh(chestGeo, armorMat);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  // Core arc reactor ring + glowing prism heart
  const coreRingGeo = new THREE.TorusGeometry(0.115, 0.024, 12, 28);
  const coreRing = new THREE.Mesh(coreRingGeo, armorMat);
  coreRing.position.set(0, 0.07, 0.19);
  torso.add(coreRing);

  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 2), thrusterMat);
  coreMesh.position.set(0, 0.07, 0.19);
  torso.add(coreMesh);

  // Aero dorsal fins on back
  for (const side of [-1, 1]) {
    const finCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.12, 0.2, -0.16),
      new THREE.Vector3(side * 0.24, 0.38, -0.28),
      new THREE.Vector3(side * 0.18, -0.05, -0.22),
    ]);
    const finMesh = new THREE.Mesh(
      new THREE.TubeGeometry(finCurve, 14, 0.032, 8, false),
      armorMat
    );
    finMesh.castShadow = true;
    torso.add(finMesh);

    const jetNozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.068, 0.14, 14),
      thrusterMat
    );
    jetNozzle.rotation.x = Math.PI * 0.22;
    jetNozzle.position.set(side * 0.15, -0.06, -0.22);
    torso.add(jetNozzle);
  }

  // Head + Aerospace Helmet (LatheGeometry + optical visor + volumetric optics)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.52, 0.02);
  torso.add(headGroup);

  const helmetPts = [
    new THREE.Vector2(0.0, -0.16),
    new THREE.Vector2(0.14, -0.15),
    new THREE.Vector2(0.21, -0.02),
    new THREE.Vector2(0.20, 0.14),
    new THREE.Vector2(0.13, 0.24),
    new THREE.Vector2(0.0, 0.26),
  ];
  const helmetMesh = new THREE.Mesh(new THREE.LatheGeometry(helmetPts, 24), armorMat);
  helmetMesh.castShadow = true;
  headGroup.add(helmetMesh);

  const visorGeo = new THREE.SphereGeometry(0.195, 22, 14, -Math.PI * 0.38, Math.PI * 0.76, 0.9, 0.9);
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorMesh.rotation.y = Math.PI * 0.5;
  visorMesh.position.set(0, 0.02, 0.03);
  headGroup.add(visorMesh);

  const crestHalo = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.015, 10, 28, Math.PI), thrusterMat);
  crestHalo.rotation.y = Math.PI / 2;
  crestHalo.position.set(0, 0.06, 0);
  headGroup.add(crestHalo);

  // Volumetric dual beam cones projected forward from suit shoulders/optics
  const beamGroup = new THREE.Group();
  torso.add(beamGroup);
  const beamMats: THREE.ShaderMaterial[] = [];
  for (const side of [-1, 1]) {
    const beamMat = createVolumetricBeamMaterial(accentHex, 0.16);
    beamMats.push(beamMat);
    const coneGeo = new THREE.ConeGeometry(0.95, 5.2, 18, 1, true);
    coneGeo.translate(0, -2.6, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const cone = new THREE.Mesh(coneGeo, beamMat);
    cone.position.set(side * 0.25, 0.24, 0.22);
    beamGroup.add(cone);
  }

  // Arms (sculpted pauldron + upper + glowing plasma gauntlet)
  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.42, 0.26, 0);

    const pauldronPts = [
      new THREE.Vector2(0.01, -0.1),
      new THREE.Vector2(0.14, -0.06),
      new THREE.Vector2(0.16, 0.06),
      new THREE.Vector2(0.08, 0.14),
      new THREE.Vector2(0.0, 0.15),
    ];
    const pauldron = new THREE.Mesh(new THREE.LatheGeometry(pauldronPts, 18), armorMat);
    pauldron.rotation.z = side * -0.35;
    pauldron.castShadow = true;
    arm.add(pauldron);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 6, 14), underSuitMat);
    upper.position.set(side * 0.04, -0.18, 0);
    upper.castShadow = true;
    arm.add(upper);

    const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.066, 0.28, 14), armorMat);
    gauntlet.position.set(side * 0.05, -0.42, 0.04);
    gauntlet.castShadow = true;
    arm.add(gauntlet);

    const emitterRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 8, 18), thrusterMat);
    emitterRing.rotation.x = Math.PI / 2;
    emitterRing.position.set(side * 0.05, -0.53, 0.04);
    arm.add(emitterRing);

    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.05, -0.52, 0.14);
  rightArm.add(weaponMount);

  // Legs (articulated thigh + knee + curved greave + grav boot)
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.85, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.26, 6, 14), underSuitMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    leg.add(thigh);

    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.076, 0.34, 16), armorMat);
    greave.position.y = -0.52;
    greave.castShadow = true;
    leg.add(greave);

    const bootBase = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.115, 0.12, 16), armorMat);
    bootBase.position.set(0, -0.74, 0.04);
    bootBase.castShadow = true;
    leg.add(bootBase);

    const soleGlow = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.016, 8, 20), thrusterMat);
    soleGlow.rotation.x = Math.PI / 2;
    soleGlow.position.set(0, -0.8, 0.04);
    leg.add(soleGlow);

    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Pelvis coupler
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.18, 18), underSuitMat);
  pelvis.position.set(0, 0.88, 0);
  bodyPivot.add(pelvis);

  // Hexagonal Kinetic Shield Dome (Fresnel shader)
  const shieldMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#38bdf8') },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormalV;
      varying vec3 vViewV;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec3 vNormalV;
      varying vec3 vViewV;
      varying vec3 vLocalPos;
      void main() {
        if (uOpacity <= 0.01) discard;
        float rim = pow(1.0 - abs(dot(normalize(vNormalV), normalize(vViewV))), 2.2);
        float scan = 0.72 + 0.28 * sin(vLocalPos.y * 14.0 - uTime * 8.0);
        float a = clamp((rim * 0.9 + 0.14) * scan * uOpacity, 0.0, 0.88);
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  const shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.42, 2), shieldMat);
  shieldMesh.position.y = 1.08;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const initialWeaponId: ArenaWeaponId = 'pulse-rifle';
  weaponMount.add(buildSciFiWeaponGroup(initialWeaponId));

  return {
    group: root,
    rig: {
      root,
      bodyPivot,
      torso,
      headGroup,
      leftArm,
      rightArm,
      weaponMount,
      currentWeaponId: initialWeaponId,
      aimRecoil: 0,
      leftLeg,
      rightLeg,
      coreMesh,
      thrusterMat,
      shieldMesh,
      shieldMat,
      beamMats,
      beamGroup,
      contactShadow,
      gaitPhase: Math.random() * Math.PI * 2,
    },
  };
}

function buildSciFiWeaponGroup(weaponId: ArenaWeaponId): THREE.Group {
  const def = getArenaWeapon(weaponId);
  const glowHex = new THREE.Color(def.color).getHex();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x162033,
    metalness: 0.84,
    roughness: 0.22,
    clearcoat: 0.6,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: 2.5,
    roughness: 0.15,
  });

  const g = new THREE.Group();
  // Orient weapon forward (+Z) from downward-hanging hand mount (tilt forward by default)
  g.rotation.x = Math.PI * 0.42;

  if (weaponId === 'pulse-rifle') {
    const barrelPts = [
      new THREE.Vector2(0.04, -0.22),
      new THREE.Vector2(0.075, -0.05),
      new THREE.Vector2(0.058, 0.36),
      new THREE.Vector2(0.036, 0.56),
      new THREE.Vector2(0, 0.58),
    ];
    const barrel = new THREE.Mesh(new THREE.LatheGeometry(barrelPts, 14), bodyMat);
    barrel.rotation.x = Math.PI / 2;
    g.add(barrel);

    for (const side of [-0.045, 0.045]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.58, 8), glowMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(side, 0.03, 0.22);
      g.add(rail);
    }
    const holo = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.009, 8, 18), glowMat);
    holo.position.set(0, 0.085, 0.08);
    g.add(holo);
  } else if (weaponId === 'scatter-blaster') {
    const hornPts = [
      new THREE.Vector2(0.05, -0.18),
      new THREE.Vector2(0.095, 0.06),
      new THREE.Vector2(0.085, 0.28),
      new THREE.Vector2(0.135, 0.44),
      new THREE.Vector2(0.05, 0.44),
    ];
    const shroud = new THREE.Mesh(new THREE.LatheGeometry(hornPts, 14), bodyMat);
    shroud.rotation.x = Math.PI / 2;
    g.add(shroud);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.018, 10, 22), glowMat);
    ring.position.set(0, 0, 0.34);
    g.add(ring);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 1), glowMat);
    core.position.set(0, 0.02, 0.2);
    g.add(core);
  } else if (weaponId === 'rail-lance') {
    const lancePts = [
      new THREE.Vector2(0.045, -0.26),
      new THREE.Vector2(0.085, 0.02),
      new THREE.Vector2(0.05, 0.52),
      new THREE.Vector2(0.022, 0.88),
      new THREE.Vector2(0, 0.96),
    ];
    const chassis = new THREE.Mesh(new THREE.LatheGeometry(lancePts, 14), bodyMat);
    chassis.rotation.x = Math.PI / 2;
    g.add(chassis);

    const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.82, 8), glowMat);
    beamCore.rotation.x = Math.PI / 2;
    beamCore.position.set(0, 0.035, 0.38);
    g.add(beamCore);

    for (const s of [-1, 1]) {
      const finCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.05, 0, 0.08),
        new THREE.Vector3(s * 0.12, 0.04, 0.42),
        new THREE.Vector3(s * 0.04, 0.01, 0.78),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(finCurve, 10, 0.014, 6, false), glowMat));
    }
  } else {
    // Vortex Orb Launcher
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.42, 14), bodyMat);
    base.rotation.x = Math.PI / 2;
    base.position.z = 0.08;
    g.add(base);

    const cage = new THREE.Mesh(new THREE.TorusKnotGeometry(0.085, 0.014, 36, 8, 2, 3), bodyMat);
    cage.position.set(0, 0.01, 0.38);
    g.add(cage);

    const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.068, 1), glowMat);
    sphere.position.set(0, 0.01, 0.38);
    g.add(sphere);
  }

  return g;
}

export function setRigWeapon(rig: ExoVanguardRig, weaponId: ArenaWeaponId): void {
  if (rig.currentWeaponId === weaponId) return;
  rig.currentWeaponId = weaponId;
  while (rig.weaponMount.children.length > 0) {
    const child = rig.weaponMount.children[0];
    child.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    rig.weaponMount.remove(child);
  }
  rig.weaponMount.add(buildSciFiWeaponGroup(weaponId));
}

export function animateExoVanguard(
  rig: ExoVanguardRig,
  dt: number,
  elapsed: number,
  speed: number,
  shieldActive: boolean,
  isDashing: boolean
): void {
  const moveNorm = Math.min(1, speed / 14);
  rig.gaitPhase += dt * (2.6 + moveNorm * 10.5);

  // Smooth hover + stride bobbing
  const hover = Math.sin(elapsed * 2.4) * 0.035 * (1 - moveNorm * 0.4);
  const strideBob = Math.abs(Math.sin(rig.gaitPhase)) * 0.065 * moveNorm;
  rig.bodyPivot.position.y = 0.04 + hover + strideBob;

  // Forward aerodynamic lean when sprinting/moving
  rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(
    rig.bodyPivot.rotation.x,
    moveNorm * (isDashing ? 0.28 : 0.14),
    Math.min(1, dt * 10)
  );

  // Limb gait articulation + weapon arm aim stance
  const swing = Math.sin(rig.gaitPhase) * 0.58 * moveNorm;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = -swing * 0.78 - moveNorm * 0.12;
  rig.aimRecoil = Math.max(0, rig.aimRecoil - dt * 4.5);
  rig.rightArm.rotation.x = -0.78 + swing * 0.24 - rig.aimRecoil * 0.32;
  rig.torso.rotation.y = Math.sin(rig.gaitPhase) * 0.08 * moveNorm;

  // Reactor core spin + intensity pulse
  rig.coreMesh.rotation.y += dt * (2.2 + moveNorm * 4);
  rig.coreMesh.rotation.x += dt * 1.1;
  rig.thrusterMat.emissiveIntensity = 1.9 + Math.sin(elapsed * 5.2) * 0.45 + (isDashing ? 1.8 : 0);

  for (const bm of rig.beamMats) {
    bm.uniforms.uTime.value = elapsed;
  }

  // Contact shadow subtly contracts on vertical bounce
  const shadowScale = 1 - strideBob * 1.1;
  rig.contactShadow.scale.set(shadowScale, shadowScale, 1);

  // Kinetic Fresnel shield visibility
  if (shieldActive) {
    rig.shieldMesh.visible = true;
    rig.shieldMesh.rotation.y += dt * 1.4;
    rig.shieldMat.uniforms.uTime.value = elapsed;
    rig.shieldMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      rig.shieldMat.uniforms.uOpacity.value,
      0.92,
      Math.min(1, dt * 14)
    );
  } else if (rig.shieldMat.uniforms.uOpacity.value > 0.02) {
    rig.shieldMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      rig.shieldMat.uniforms.uOpacity.value,
      0,
      Math.min(1, dt * 12)
    );
    if (rig.shieldMat.uniforms.uOpacity.value <= 0.02) {
      rig.shieldMesh.visible = false;
    }
  } else {
    rig.shieldMesh.visible = false;
  }
}

export function createQuantumSpire(
  fresnelBundles: FresnelUniformBundle[],
  concreteMaps: ProceduralSurfaceMaps
): { group: THREE.Group; update: (elapsed: number) => void } {
  const group = new THREE.Group();

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: concreteMaps.map,
    normalMap: concreteMaps.normalMap,
    roughnessMap: concreteMaps.roughnessMap,
    roughness: 0.72,
    metalness: 0.35,
  });
  fresnelBundles.push(applyFresnelRim(plinthMat, 0x38bdf8, 0.7, 3.0));

  const alloyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.65,
  });
  fresnelBundles.push(applyFresnelRim(alloyMat, 0x818cf8, 1.0, 2.5));

  const neonMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.3,
    roughness: 0.15,
  });

  // Sculpted LatheGeometry circular base plinth
  const plinthPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(8.5, 0),
    new THREE.Vector2(8.1, 0.45),
    new THREE.Vector2(6.6, 0.55),
    new THREE.Vector2(6.2, 1.05),
    new THREE.Vector2(4.2, 1.25),
    new THREE.Vector2(0, 1.25),
  ];
  const plinth = new THREE.Mesh(new THREE.LatheGeometry(plinthPts, 48), plinthMat);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // Glowing inlaid ring on plinth
  const floorRing = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.09, 12, 64), neonMat);
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.y = 1.08;
  group.add(floorRing);

  // 4 sweeping arch ribs converging at the floating core
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 5.6, 1.1, Math.sin(a) * 5.6),
      new THREE.Vector3(Math.cos(a) * 4.4, 5.4, Math.sin(a) * 4.4),
      new THREE.Vector3(Math.cos(a + 0.35) * 2.1, 10.5, Math.sin(a + 0.35) * 2.1),
      new THREE.Vector3(Math.cos(a + 0.7) * 0.5, 14.2, Math.sin(a + 0.7) * 0.5),
    ]);
    const rib = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 28, 0.24, 12, false), alloyMat);
    rib.castShadow = true;
    group.add(rib);
  }

  // 3 counter-rotating gyroscopic rings
  const rings: THREE.Mesh[] = [];
  const ringConfigs = [
    { r: 2.8, tube: 0.11, color: 0x38bdf8 },
    { r: 2.2, tube: 0.09, color: 0xa855f7 },
    { r: 1.6, tube: 0.075, color: 0xfbbf24 },
  ];
  ringConfigs.forEach((cfg, idx) => {
    const rMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      emissive: cfg.color,
      emissiveIntensity: 2.1,
      metalness: 0.5,
      roughness: 0.2,
    });
    const m = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, cfg.tube, 14, 48), rMat);
    m.position.y = 7.4;
    m.rotation.x = idx * 0.7;
    group.add(m);
    rings.push(m);
  });

  // Levitating crystalline prism core
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    metalness: 0.15,
    roughness: 0.05,
    clearcoat: 1.0,
    ior: 1.6,
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 1), crystalMat);
  crystal.position.y = 7.4;
  group.add(crystal);

  // Upward volumetric sky beacon
  const skyBeamMat = createVolumetricBeamMaterial(0x38bdf8, 0.22);
  const skyBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.45, 42, 24, 1, true), skyBeamMat);
  skyBeam.position.y = 22;
  group.add(skyBeam);

  const hubLight = new THREE.PointLight(0x38bdf8, 42, 34, 1.5);
  hubLight.position.y = 7.8;
  group.add(hubLight);

  return {
    group,
    update: (elapsed: number) => {
      crystal.rotation.y = elapsed * 0.85;
      crystal.rotation.z = Math.sin(elapsed * 1.1) * 0.22;
      crystal.position.y = 7.4 + Math.sin(elapsed * 1.9) * 0.35;
      rings[0].rotation.x = elapsed * 0.55;
      rings[0].rotation.y = elapsed * 0.32;
      rings[1].rotation.y = -elapsed * 0.78;
      rings[1].rotation.z = elapsed * 0.42;
      rings[2].rotation.x = -elapsed * 0.92;
      rings[2].rotation.z = -elapsed * 0.5;
      skyBeamMat.uniforms.uTime.value = elapsed;
    },
  };
}

export function createAfkSanctuary(
  def: AfkZoneDef,
  concreteMaps: ProceduralSurfaceMaps,
  fresnelBundles: FresnelUniformBundle[]
): { group: THREE.Group; update: (elapsed: number) => void } {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);

  const colorHex = new THREE.Color(def.accent).getHex();

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x1e2436,
    map: concreteMaps.map,
    normalMap: concreteMaps.normalMap,
    roughnessMap: concreteMaps.roughnessMap,
    roughness: 0.55,
    metalness: 0.28,
  });
  fresnelBundles.push(applyFresnelRim(deckMat, colorHex, 0.75, 2.8));

  const goldAlloyMat = new THREE.MeshPhysicalMaterial({
    color: 0x261d10,
    metalness: 0.86,
    roughness: 0.22,
    clearcoat: 0.6,
  });
  fresnelBundles.push(applyFresnelRim(goldAlloyMat, colorHex, 1.0, 2.4));

  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  // Stepped circular lounge pad
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(def.radius - 0.6, def.radius, 0.36, 48),
    deckMat
  );
  pad.position.y = 0.18;
  pad.receiveShadow = true;
  group.add(pad);

  const perimeterRing = new THREE.Mesh(
    new THREE.TorusGeometry(def.radius - 0.35, 0.12, 12, 64),
    amberGlowMat
  );
  perimeterRing.rotation.x = Math.PI / 2;
  perimeterRing.position.y = 0.38;
  group.add(perimeterRing);

  // 6 arched canopy ribs meeting at center fountain halo
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * (def.radius - 1.2), 0.3, Math.sin(a) * (def.radius - 1.2)),
      new THREE.Vector3(Math.cos(a) * (def.radius * 0.78), 4.6, Math.sin(a) * (def.radius * 0.78)),
      new THREE.Vector3(Math.cos(a) * 3.2, 7.8, Math.sin(a) * 3.2),
    ]);
    const arch = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.2, 10, false), goldAlloyMat);
    arch.castShadow = true;
    group.add(arch);
  }

  // Central floating golden lotus sculpture
  const lotus = new THREE.Mesh(new THREE.TorusKnotGeometry(1.15, 0.24, 96, 14, 2, 3), amberGlowMat);
  lotus.position.y = 4.5;
  group.add(lotus);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.11, 12, 48), amberGlowMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 7.85;
  group.add(halo);

  const curtainMat = createVolumetricBeamMaterial(colorHex, 0.16);
  const curtain = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, def.radius * 0.52, 8.2, 24, 1, true),
    curtainMat
  );
  curtain.position.y = 4.1;
  group.add(curtain);

  return {
    group,
    update: (elapsed: number) => {
      lotus.rotation.y = elapsed * 0.65;
      lotus.position.y = 4.5 + Math.sin(elapsed * 1.6) * 0.28;
      curtainMat.uniforms.uTime.value = elapsed;
    },
  };
}

export function createExploreLandmark(
  def: ExploreNodeDef,
  fresnelBundles: FresnelUniformBundle[]
): {
  group: THREE.Group;
  setReady: (ready: boolean) => void;
  update: (elapsed: number) => void;
} {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  const accentHex = new THREE.Color(def.accent).getHex();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x151e30,
    metalness: 0.8,
    roughness: 0.22,
    clearcoat: 0.6,
  });
  fresnelBundles.push(applyFresnelRim(bodyMat, accentHex, 0.9, 2.6));

  const ringMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 2.2,
    roughness: 0.18,
  });

  // Base pad + reactive ground halo ring
  const base = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.68, def.radius * 0.78, 0.28, 36), bodyMat);
  base.position.y = 0.14;
  base.receiveShadow = true;
  group.add(base);

  const groundRing = new THREE.Mesh(
    new THREE.TorusGeometry(def.radius - 0.5, 0.11, 10, 48),
    ringMat
  );
  groundRing.rotation.x = Math.PI / 2;
  groundRing.position.y = 0.22;
  group.add(groundRing);

  const movingParts: THREE.Object3D[] = [];

  if (def.kind === 'spire') {
    for (let s = 0; s < 2; s++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const a = t * Math.PI * 3.2 + s * Math.PI;
        const r = (1 - t * 0.65) * 2.4;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0.3 + t * 11, Math.sin(a) * r));
      }
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.16, 10, false), bodyMat));
    }
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 1), ringMat);
    beacon.position.y = 12.2;
    group.add(beacon);
    movingParts.push(beacon);
  } else if (def.kind === 'relay') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.5, 0.2, 0),
      new THREE.Vector3(-2.6, 6.8, 0),
      new THREE.Vector3(2.6, 6.8, 0),
      new THREE.Vector3(4.5, 0.2, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.34, 14, false), bodyMat));
    const dishRing = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.12, 12, 36), ringMat);
    dishRing.position.y = 5.4;
    group.add(dishRing);
    movingParts.push(dishRing);
  } else if (def.kind === 'cryo') {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(1.2, 0),
        new THREE.Vector2(1.35, 1.8),
        new THREE.Vector2(0.85, 4.4),
        new THREE.Vector2(0, 4.8),
      ];
      const pod = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), bodyMat);
      pod.position.set(Math.cos(a) * 2.4, 0.25, Math.sin(a) * 2.4);
      pod.castShadow = true;
      group.add(pod);
    }
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 2), ringMat);
    orb.position.y = 5.2;
    group.add(orb);
    movingParts.push(orb);
  } else if (def.kind === 'arch') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.2, 0.2, -1.2),
      new THREE.Vector3(-3.0, 8.6, 0),
      new THREE.Vector3(0, 10.2, 0),
      new THREE.Vector3(3.0, 8.6, 0),
      new THREE.Vector3(5.2, 0.2, 1.2),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.35, 14, false), bodyMat));
    const core = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.11, 12, 42), ringMat);
    core.position.y = 5.6;
    group.add(core);
    movingParts.push(core);
  } else if (def.kind === 'hangar') {
    // Sleek futuristic interceptor craft hovering over berth
    const craft = new THREE.Group();
    craft.position.y = 2.8;
    const fusePts = [
      new THREE.Vector2(0, -3.4),
      new THREE.Vector2(0.55, -2.4),
      new THREE.Vector2(0.82, 0),
      new THREE.Vector2(0.45, 2.8),
      new THREE.Vector2(0, 3.8),
    ];
    const fuse = new THREE.Mesh(new THREE.LatheGeometry(fusePts, 20), bodyMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.castShadow = true;
    craft.add(fuse);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, -1.5);
    wingShape.lineTo(4.2, -2.2);
    wingShape.lineTo(3.4, -0.4);
    wingShape.lineTo(0, 1.1);
    wingShape.lineTo(-3.4, -0.4);
    wingShape.lineTo(-4.2, -2.2);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    wingGeo.rotateX(Math.PI / 2);
    const wings = new THREE.Mesh(wingGeo, bodyMat);
    wings.castShadow = true;
    craft.add(wings);

    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0x050b18,
      emissive: accentHex,
      emissiveIntensity: 0.35,
      metalness: 0.9,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 12), canopyMat);
    canopy.scale.set(0.85, 0.55, 1.85);
    canopy.position.set(0, 0.48, 0.4);
    craft.add(canopy);

    for (const side of [-1, 1]) {
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 14), ringMat);
      glow.rotation.x = Math.PI / 2;
      glow.position.set(side * 0.95, 0, -2.2);
      craft.add(glow);
    }

    group.add(craft);
    movingParts.push(craft);
  } else {
    // Sculpted beveled obsidian-gold founder monolith
    const monoShape = new THREE.Shape();
    monoShape.moveTo(-1.3, 0);
    monoShape.lineTo(1.3, 0);
    monoShape.lineTo(0.85, 8.8);
    monoShape.lineTo(0, 9.8);
    monoShape.lineTo(-0.85, 8.8);
    monoShape.closePath();
    const monoGeo = new THREE.ExtrudeGeometry(monoShape, {
      depth: 0.7,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 3,
    });
    monoGeo.translate(0, 0, -0.35);
    const mono = new THREE.Mesh(monoGeo, bodyMat);
    mono.position.y = 0.28;
    mono.castShadow = true;
    group.add(mono);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.09, 10, 40), ringMat);
    halo.position.y = 5.4;
    group.add(halo);
    movingParts.push(halo);
  }

  let isReady = true;

  return {
    group,
    setReady: (ready: boolean) => {
      if (isReady === ready) return;
      isReady = ready;
      ringMat.emissiveIntensity = ready ? 2.4 : 0.35;
      ringMat.color.setHex(ready ? accentHex : 0x475569);
      ringMat.emissive.setHex(ready ? accentHex : 0x334155);
    },
    update: (elapsed: number) => {
      movingParts.forEach((p, idx) => {
        if (def.kind === 'hangar') {
          p.position.y = 2.8 + Math.sin(elapsed * 1.8) * 0.25;
          p.rotation.y = Math.sin(elapsed * 0.5) * 0.18;
        } else {
          p.rotation.y = elapsed * (isReady ? 0.9 : 0.25) * (idx % 2 === 0 ? 1 : -1);
          p.rotation.x = Math.sin(elapsed * 0.8) * 0.18;
        }
      });
    },
  };
}

export function createDuelColiseum(
  asphaltMaps: ProceduralSurfaceMaps,
  concreteMaps: ProceduralSurfaceMaps,
  fresnelBundles: FresnelUniformBundle[]
): {
  group: THREE.Group;
  update: (elapsed: number) => void;
} {
  const group = new THREE.Group();
  group.position.set(DUEL_ARENA_CENTER.x, 0, DUEL_ARENA_CENTER.z);

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphaltMaps.map,
    normalMap: asphaltMaps.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: asphaltMaps.roughnessMap,
    metalness: 0.25,
    roughness: 0.82,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: concreteMaps.map,
    normalMap: concreteMaps.normalMap,
    roughness: 0.68,
    metalness: 0.35,
  });
  fresnelBundles.push(applyFresnelRim(rimMat, 0xf43f5e, 0.9, 2.5));

  const plasmaMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.3,
    roughness: 0.15,
  });

  // Main combat arena floor
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(DUEL_ARENA_RADIUS, DUEL_ARENA_RADIUS + 2.2, 1.2, 64),
    deckMat
  );
  floor.position.y = -0.6;
  floor.receiveShadow = true;
  group.add(floor);

  // Outer tactical rim walkway
  const outerRim = new THREE.Mesh(
    new THREE.TorusGeometry(DUEL_ARENA_RADIUS + 0.4, 0.75, 16, 64),
    rimMat
  );
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.y = 0.2;
  group.add(outerRim);

  // Center holographic face-off ring
  const centerRing = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.12, 10, 48), plasmaMat);
  centerRing.rotation.x = Math.PI / 2;
  centerRing.position.y = 0.08;
  group.add(centerRing);

  // 8 orbital pylon towers + volumetric spotlights
  const beamMats: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const x = Math.cos(a) * (DUEL_ARENA_RADIUS + 1.1);
    const z = Math.sin(a) * (DUEL_ARENA_RADIUS + 1.1);

    const pylonPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.2, 0),
      new THREE.Vector2(0.85, 4.5),
      new THREE.Vector2(1.05, 8.2),
      new THREE.Vector2(0.55, 11.4),
      new THREE.Vector2(0, 12.2),
    ];
    const pylon = new THREE.Mesh(new THREE.LatheGeometry(pylonPts, 16), rimMat);
    pylon.position.set(x, 0, z);
    pylon.castShadow = true;
    group.add(pylon);

    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 10, 24), plasmaMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.set(x, 10.6, z);
    group.add(crown);

    const beamMat = createVolumetricBeamMaterial(i % 2 === 0 ? 0x38bdf8 : 0xf43f5e, 0.22);
    beamMats.push(beamMat);
    const spotCone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 14, 20, 1, true), beamMat);
    spotCone.position.set(x * 0.72, 6.4, z * 0.72);
    spotCone.lookAt(DUEL_ARENA_CENTER.x, 0, DUEL_ARENA_CENTER.z);
    spotCone.rotateX(-Math.PI / 2);
    group.add(spotCone);
  }

  // Perimeter semi-transparent hexagonal force barrier wall
  const barrierMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#f43f5e') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float fade = pow(1.0 - vUv.y, 1.8) * smoothstep(0.0, 0.15, vUv.y);
        float scan = 0.55 + 0.45 * sin(vUv.y * 28.0 - uTime * 3.5);
        float hexWave = 0.65 + 0.35 * sin(vUv.x * 96.0 + uTime * 2.0);
        gl_FragColor = vec4(uColor, fade * scan * hexWave * 0.24);
      }
    `,
  });
  const barrier = new THREE.Mesh(
    new THREE.CylinderGeometry(DUEL_ARENA_RADIUS + 0.2, DUEL_ARENA_RADIUS + 0.2, 7.5, 64, 1, true),
    barrierMat
  );
  barrier.position.y = 3.75;
  group.add(barrier);

  const duelLight = new THREE.PointLight(0x38bdf8, 48, 52, 1.3);
  duelLight.position.set(0, 14, 0);
  group.add(duelLight);

  return {
    group,
    update: (elapsed: number) => {
      barrierMat.uniforms.uTime.value = elapsed;
      for (const bm of beamMats) {
        bm.uniforms.uTime.value = elapsed;
      }
    },
  };
}

export function createFuturisticCityBackdrop(
  fresnelBundles: FresnelUniformBundle[]
): THREE.Group {
  const group = new THREE.Group();

  const towerMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1222,
    metalness: 0.78,
    roughness: 0.26,
    clearcoat: 0.45,
  });
  fresnelBundles.push(applyFresnelRim(towerMat, 0x38bdf8, 0.65, 3.0));

  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.0,
  });

  // Base unit tower geometry + instanced batching (3 draw calls total instead of 84!)
  const unitPts = [
    new THREE.Vector2(1.15, 0),
    new THREE.Vector2(0.95, 0.4),
    new THREE.Vector2(0.72, 0.85),
    new THREE.Vector2(0.35, 1.0),
    new THREE.Vector2(0, 1.06),
  ];
  const towerGeo = new THREE.LatheGeometry(unitPts, 10);
  const collarGeo = new THREE.TorusGeometry(0.84, 0.032, 6, 18);
  collarGeo.rotateX(Math.PI / 2);
  const stripGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.55, 6);

  const specs: Array<{ x: number; z: number; a: number; h: number; w: number; color: number }> = [];
  const palette = [0x22d3ee, 0xa855f7, 0xf59e0b];
  const count = 28;
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count;
    if (Math.abs(Math.sin(a) - 1) < 0.08 && Math.cos(a) > -0.25 && Math.cos(a) < 0.25) {
      continue;
    }
    const radius = 126 + (i % 4) * 14;
    specs.push({
      x: Math.cos(a) * radius,
      z: Math.sin(a) * radius,
      a,
      h: 28 + ((i * 17) % 34),
      w: 5.5 + (i % 3) * 2.2,
      color: palette[i % palette.length],
    });
  }

  const towersInst = new THREE.InstancedMesh(towerGeo, towerMat, specs.length);
  const collarsInst = new THREE.InstancedMesh(collarGeo, glowMat, specs.length);
  const stripsInst = new THREE.InstancedMesh(stripGeo, glowMat, specs.length);

  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  specs.forEach((s, i) => {
    dummy.position.set(s.x, 0, s.z);
    dummy.rotation.set(0, s.a, 0);
    dummy.scale.set(s.w, s.h, s.w);
    dummy.updateMatrix();
    towersInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.x, s.h * 0.68, s.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(s.w, 1, s.w);
    dummy.updateMatrix();
    collarsInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(
      s.x + Math.cos(s.a + Math.PI) * (s.w * 0.82),
      s.h * 0.38,
      s.z + Math.sin(s.a + Math.PI) * (s.w * 0.82)
    );
    dummy.scale.set(s.w, s.h, s.w);
    dummy.updateMatrix();
    stripsInst.setMatrixAt(i, dummy.matrix);

    c.setHex(s.color);
    collarsInst.setColorAt(i, c);
    stripsInst.setColorAt(i, c);
  });
  towersInst.instanceMatrix.needsUpdate = true;
  collarsInst.instanceMatrix.needsUpdate = true;
  stripsInst.instanceMatrix.needsUpdate = true;
  if (collarsInst.instanceColor) collarsInst.instanceColor.needsUpdate = true;
  if (stripsInst.instanceColor) stripsInst.instanceColor.needsUpdate = true;

  group.add(towersInst, collarsInst, stripsInst);

  // 4 sweeping orbital arches
  for (let i = 0; i < 4; i++) {
    const startA = i * (Math.PI / 2) + 0.25;
    const endA = startA + 0.85;
    const r = 114;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(startA) * r, 0, Math.sin(startA) * r),
      new THREE.Vector3(Math.cos((startA + endA) * 0.5) * (r - 6), 24, Math.sin((startA + endA) * 0.5) * (r - 6)),
      new THREE.Vector3(Math.cos(endA) * r, 0, Math.sin(endA) * r),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.55, 8, false), towerMat));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.16, 6, false), glowMat));
  }

  return group;
}

// Shared pooled projectile geometries for zero per-shot allocation
let sharedPulseGeo: THREE.BufferGeometry | null = null;
let sharedRailGeo: THREE.BufferGeometry | null = null;
let sharedVortexGeo: THREE.BufferGeometry | null = null;
let sharedNovaGeo: THREE.BufferGeometry | null = null;

export function createWeaponProjectileMesh(
  weaponId: ArenaWeaponId | undefined,
  colorHex: number
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: weaponId === 'rail-lance' ? 4.2 : 3.2,
  });

  if (weaponId === 'rail-lance') {
    if (!sharedRailGeo) {
      sharedRailGeo = new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8);
      sharedRailGeo.rotateX(Math.PI / 2);
    }
    return new THREE.Mesh(sharedRailGeo, mat);
  }

  if (weaponId === 'vortex-orb') {
    if (!sharedVortexGeo) {
      sharedVortexGeo = new THREE.IcosahedronGeometry(0.42, 1);
    }
    return new THREE.Mesh(sharedVortexGeo, mat);
  }

  if (!sharedPulseGeo) {
    sharedPulseGeo = new THREE.CapsuleGeometry(0.14, 1.15, 4, 8);
    sharedPulseGeo.rotateX(Math.PI / 2);
  }
  return new THREE.Mesh(sharedPulseGeo, mat);
}

export function createPlasmaBoltMesh(colorHex: number): THREE.Mesh {
  return createWeaponProjectileMesh('pulse-rifle', colorHex);
}

export function createArcNovaRingMesh(colorHex: number): THREE.Mesh {
  if (!sharedNovaGeo) {
    sharedNovaGeo = new THREE.TorusGeometry(1.0, 0.12, 8, 28);
    sharedNovaGeo.rotateX(Math.PI / 2);
  }
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 2.8,
    transparent: true,
    opacity: 0.9,
  });
  return new THREE.Mesh(sharedNovaGeo, mat);
}
