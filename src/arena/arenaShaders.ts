import * as THREE from 'three';

export type EffectQuality = 'low' | 'medium' | 'high';

export interface ArenaGraphicsSettings {
  preset: EffectQuality;
  proceduralDetail: EffectQuality;
  normalRelief: EffectQuality;
  wetRoughness: EffectQuality;
  ssao: EffectQuality;
  shadows: EffectQuality;
  rain: EffectQuality;
  ssr: EffectQuality;
  motionBlur: EffectQuality;
  fresnelRim: EffectQuality;
  volumetric: EffectQuality;
  bloom: EffectQuality;
  toneMapping: EffectQuality;
}

export function buildQualitySettings(preset: EffectQuality): ArenaGraphicsSettings {
  return {
    preset,
    proceduralDetail: preset,
    normalRelief: preset,
    wetRoughness: preset,
    ssao: preset,
    shadows: preset,
    rain: preset,
    ssr: preset,
    motionBlur: preset,
    fresnelRim: preset,
    volumetric: preset,
    bloom: preset,
    toneMapping: preset,
  };
}

export const DEFAULT_ARENA_GRAPHICS: ArenaGraphicsSettings = buildQualitySettings('medium');

export interface FresnelUniformBundle {
  uRimColor: { value: THREE.Color };
  uRimStrength: { value: number };
  uRimPower: { value: number };
}

/**
 * Extends MeshStandardMaterial / MeshPhysicalMaterial with Fresnel rim lighting
 * while keeping shadows, normal maps, and RoomEnvironment IBL intact.
 */
export function applyFresnelRim(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  colorHex: number,
  strength = 1.15,
  power = 2.8
): FresnelUniformBundle {
  const bundle: FresnelUniformBundle = {
    uRimColor: { value: new THREE.Color(colorHex) },
    uRimStrength: { value: strength },
    uRimPower: { value: power },
  };
  material.userData.fresnelBundle = bundle;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = bundle.uRimColor;
    shader.uniforms.uRimStrength = bundle.uRimStrength;
    shader.uniforms.uRimPower = bundle.uRimPower;

    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uRimPower;\n` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
        vec3 rimViewDir = normalize(vViewPosition);
        float rimNdotV = clamp(dot(normalize(normal), rimViewDir), 0.0, 1.0);
        float fresnelFactor = pow(1.0 - rimNdotV, uRimPower);
        gl_FragColor.rgb += uRimColor * fresnelFactor * uRimStrength;
        #include <dithering_fragment>
      `
    );
  };
  return bundle;
}

export interface WetGroundUniforms {
  uReflMap: { value: THREE.Texture | null };
  uWetMap: { value: THREE.Texture };
  uTime: { value: number };
  uReflStrength: { value: number };
  uWetRepeat: { value: number };
  uResolution: { value: THREE.Vector2 };
}

/**
 * Extends ground PBR material with planar/screen wet puddle reflections + raindrop ripples
 * masked precisely by the procedural Wetness/Roughness puddle texture.
 */
export function applyWetGroundReflection(
  material: THREE.MeshStandardMaterial,
  wetnessMap: THREE.Texture,
  repeat: number
): WetGroundUniforms {
  const uniforms: WetGroundUniforms = {
    uReflMap: { value: null },
    uWetMap: { value: wetnessMap },
    uTime: { value: 0 },
    uReflStrength: { value: 0.72 },
    uWetRepeat: { value: repeat },
    uResolution: { value: new THREE.Vector2(1280, 720) },
  };
  material.userData.wetUniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uReflMap = uniforms.uReflMap;
    shader.uniforms.uWetMap = uniforms.uWetMap;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uReflStrength = uniforms.uReflStrength;
    shader.uniforms.uWetRepeat = uniforms.uWetRepeat;
    shader.uniforms.uResolution = uniforms.uResolution;

    shader.vertexShader =
      `varying vec3 vWorldPosWet;\n` +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `
        #include <worldpos_vertex>
        vWorldPosWet = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader =
      `
      uniform sampler2D uReflMap;
      uniform sampler2D uWetMap;
      uniform float uTime;
      uniform float uReflStrength;
      uniform float uWetRepeat;
      uniform vec2 uResolution;
      varying vec3 vWorldPosWet;
      ` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec2 wetTiledUv = vWorldPosWet.xz * (uWetRepeat / 240.0);
        float puddleMask = texture2D(uWetMap, wetTiledUv).r;
        if (uReflStrength > 0.01 && puddleMask > 0.05) {
          vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
          // Mirror vertically to sample planar mirrored scene reflection + rain ripple distortion
          float rWave1 = sin(vWorldPosWet.x * 6.5 + uTime * 7.5) * cos(vWorldPosWet.z * 6.5 - uTime * 6.2);
          float rWave2 = sin((vWorldPosWet.x + vWorldPosWet.z) * 11.0 - uTime * 9.0);
          vec2 ripple = vec2(rWave1, rWave2) * 0.0045 * puddleMask;
          vec2 reflUv = clamp(vec2(screenUv.x, 1.0 - screenUv.y) + ripple, vec2(0.002), vec2(0.998));
          vec3 reflSample = texture2D(uReflMap, reflUv).rgb;
          vec3 wetViewDir = normalize(cameraPosition - vWorldPosWet);
          float wetFresnel = mix(0.28, 1.0, pow(1.0 - clamp(wetViewDir.y, 0.0, 1.0), 3.0));
          gl_FragColor.rgb += reflSample * puddleMask * uReflStrength * wetFresnel;
        }
        #include <dithering_fragment>
        `
      );
  };
  return uniforms;
}

/**
 * Post-processing Screen Space Reflection (SSR) subtle wet-surface bounce pass
 * enhancing glowing vertical reflections across lower-screen wet roads.
 */
export const WetSsrShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uIntensity: { value: 0.35 },
    uSteps: { value: 8.0 },
    uTime: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uIntensity;
    uniform float uSteps;
    uniform float uTime;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uIntensity <= 0.01) {
        gl_FragColor = base;
        return;
      }
      // Wet road dominates lower third of chase-cam frame; trace upwards for emissive light streaks
      float roadMask = smoothstep(0.54, 0.08, vUv.y);
      float baseLuma = dot(base.rgb, vec3(0.299, 0.587, 0.114));
      float darkWetSurface = smoothstep(0.32, 0.04, baseLuma);
      vec3 accum = vec3(0.0);
      float wSum = 0.0;
      float ripple = sin(vUv.x * 160.0 + uTime * 6.0) * 0.0018;
      int steps = int(clamp(uSteps, 2.0, 12.0));
      for (int i = 1; i <= 12; i++) {
        if (i > steps) break;
        float fi = float(i) / uSteps;
        vec2 sampleUv = vec2(clamp(vUv.x + ripple * fi, 0.0, 1.0), clamp(vUv.y + fi * 0.34, 0.0, 1.0));
        vec3 s = texture2D(tDiffuse, sampleUv).rgb;
        float sLuma = dot(s, vec3(0.299, 0.587, 0.114));
        float bright = smoothstep(0.38, 1.05, sLuma);
        float weight = (1.0 - fi) * bright;
        accum += s * weight;
        wSum += weight;
      }
      vec3 ssr = wSum > 0.001 ? accum / max(1.0, wSum * 0.75) : vec3(0.0);
      gl_FragColor = vec4(base.rgb + ssr * roadMask * darkWetSurface * uIntensity, base.a);
    }
  `,
};

/**
 * Velocity-sensitive directional Motion Blur ShaderPass.
 */
export const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVelocity: { value: new THREE.Vector2(0, 0) },
    uSamples: { value: 7.0 },
    uStrength: { value: 1.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uVelocity;
    uniform float uSamples;
    uniform float uStrength;
    varying vec2 vUv;

    void main() {
      vec4 center = texture2D(tDiffuse, vUv);
      float speed = length(uVelocity) * uStrength;
      if (speed < 0.0008) {
        gl_FragColor = center;
        return;
      }
      // Subtle radial + directional chase-camera blur keeping center clear
      vec2 radial = (vUv - 0.5) * speed * 1.45 + uVelocity * uStrength;
      int n = int(clamp(uSamples, 2.0, 10.0));
      vec3 col = center.rgb;
      for (int i = 1; i < 10; i++) {
        if (i >= n) break;
        float t = float(i) / float(n - 1) - 0.5;
        vec2 uvSample = clamp(vUv + radial * t, vec2(0.001), vec2(0.999));
        col += texture2D(tDiffuse, uvSample).rgb;
      }
      gl_FragColor = vec4(col / float(n), center.a);
    }
  `,
};

/**
 * Depth-buffer Screen-Space Ambient Occlusion (SSAO) ShaderPass for corner & contact crevices.
 */
export const SsaoShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uNear: { value: 0.2 },
    uFar: { value: 460.0 },
    uIntensity: { value: 0.62 },
    uRadius: { value: 2.2 },
    uSamples: { value: 8.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uNear;
    uniform float uFar;
    uniform float uIntensity;
    uniform float uRadius;
    uniform float uSamples;
    varying vec2 vUv;

    float readLinearDepth(vec2 uv) {
      float z = texture2D(tDepth, clamp(uv, vec2(0.001), vec2(0.999))).x;
      float ndc = z * 2.0 - 1.0;
      return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - ndc * (uFar - uNear)));
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uIntensity <= 0.01) {
        gl_FragColor = base;
        return;
      }
      float depthC = readLinearDepth(vUv);
      if (depthC > uFar * 0.65) {
        gl_FragColor = base;
        return;
      }

      vec2 texel = uRadius / max(uResolution, vec2(1.0));
      float occ = 0.0;
      float valid = 0.0;
      int n = int(clamp(uSamples, 4.0, 12.0));
      for (int i = 0; i < 12; i++) {
        if (i >= n) break;
        float fi = float(i);
        float angle = fi * 2.39996 + (vUv.x * 41.0 + vUv.y * 17.0);
        float dist = (0.4 + 0.6 * (fi / max(1.0, float(n)))) * (1.0 + min(3.5, 18.0 / max(depthC, 1.0)));
        vec2 offset = vec2(cos(angle), sin(angle)) * texel * dist * 4.5;
        float depthS = readLinearDepth(vUv + offset);
        float diff = depthC - depthS;
        float rangeCheck = smoothstep(3.8, 0.25, abs(diff));
        if (diff > 0.06) {
          occ += smoothstep(0.06, 1.4, diff) * rangeCheck;
        }
        valid += 1.0;
      }
      float ao = 1.0 - clamp((occ / max(1.0, valid)) * uIntensity * 1.6, 0.0, 0.72);
      gl_FragColor = vec4(base.rgb * ao, base.a);
    }
  `,
};

/**
 * GPU-driven Rain Particle system wrapped seamlessly around the camera in a ShaderMaterial.
 */
export function createGpuRainSystem(maxCount = 9000): {
  points: THREE.Points;
  update: (time: number, camPos: THREE.Vector3, count: number, opacity: number) => void;
  dispose: () => void;
} {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(maxCount * 3);
  const seeds = new Float32Array(maxCount * 2);

  for (let i = 0; i < maxCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 90;
    positions[i * 3 + 1] = Math.random() * 44;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    seeds[i * 2] = 0.75 + Math.random() * 0.7; // fall speed multiplier
    seeds[i * 2 + 1] = Math.random() * Math.PI * 2;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 2));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uCamPos: { value: new THREE.Vector3() },
      uOpacity: { value: 0.48 },
      uColor: { value: new THREE.Color('#93c5fd') },
    },
    vertexShader: `
      attribute vec2 aSeed;
      uniform float uTime;
      uniform vec3 uCamPos;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float boxW = 90.0;
        float boxH = 44.0;
        float fall = uTime * 32.0 * aSeed.x;
        // Wrap around camera horizontally and loop vertically purely on GPU
        p.x = mod(p.x - uCamPos.x + uTime * 2.2 + boxW * 0.5, boxW) - boxW * 0.5 + uCamPos.x;
        p.z = mod(p.z - uCamPos.z + uTime * 1.1 + boxW * 0.5, boxW) - boxW * 0.5 + uCamPos.z;
        p.y = mod(p.y - fall, boxH);

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp(240.0 / max(1.0, -mvPos.z), 1.5, 9.0);
        float distFade = smoothstep(52.0, 8.0, length(p.xz - uCamPos.xz));
        vAlpha = distFade * smoothstep(0.0, 3.0, p.y) * smoothstep(boxH, boxH - 5.0, p.y);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        // Thin vertical raindrop streak
        float streakX = smoothstep(0.14, 0.0, abs(c.x));
        float streakY = smoothstep(0.5, 0.05, abs(c.y));
        float a = streakX * streakY * vAlpha * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  return {
    points,
    update: (time, camPos, count, opacity) => {
      geo.setDrawRange(0, Math.max(0, Math.min(maxCount, count)));
      mat.uniforms.uTime.value = time;
      mat.uniforms.uCamPos.value.copy(camPos);
      mat.uniforms.uOpacity.value = opacity;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Volumetric headlight / spotlight cone ShaderMaterial with grazing Fresnel soft fade + dust drift.
 */
export function createVolumetricBeamMaterial(colorHex: number, intensity = 0.28): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;

      void main() {
        float edge = pow(abs(dot(normalize(vNormalW), normalize(vViewDirW))), 1.9);
        float lengthFade = smoothstep(0.0, 0.25, vUv.y) * pow(1.0 - vUv.y, 1.35);
        float dust = 0.85 + 0.15 * sin(vUv.y * 18.0 - uTime * 2.5 + vUv.x * 12.0);
        float alpha = edge * lengthFade * dust * uIntensity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}
