import * as THREE from "three";

// Custom GLSL shaders for atmospheric magic:
// 1. Volumetric stained-glass god-rays with drifting dust shimmer
// 2. Organic flickering candle flames (instanced)
// 3. 3D floating candlelit dust motes (GPU points with bokeh falloff)

export function createGodRayMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColorTop: { value: new THREE.Color("#ffd98a") },
      uColorBot: { value: new THREE.Color("#f7931a") },
      uOpacity: { value: 0.16 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorTop;
      uniform vec3 uColorBot;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        // Vertical attenuation: soft near top of window, fading smoothly before floor
        float topFade = smoothstep(1.0, 0.82, vUv.y);
        float botFade = smoothstep(0.0, 0.58, vUv.y);
        // Horizontal soft edge falloff so planes never show hard borders
        float edgeFade = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
        // Subtle parallel sunbeam striations drifting gently with dust
        float beams = 0.65 + 0.35 * sin(vUv.x * 22.0 + sin(uTime * 0.22 + vUv.y * 2.0));
        float dust = 0.72 + 0.28 * noise(vec2(vUv.x * 5.0 + uTime * 0.04, vUv.y * 4.0 - uTime * 0.07));
        // View-angle softness so grazing angles vanish smoothly
        float fresnel = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.65);

        float alpha = topFade * botFade * edgeFade * beams * dust * fresnel * uOpacity;
        vec3 col = mix(uColorBot, uColorTop, pow(vUv.y, 0.8));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// Organic animated candle flame shader (instanced billboards via camera-aligned quads)
export function createFlameMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uReduced: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aScale;
      uniform float uTime;
      uniform float uReduced;

      varying vec2 vUv;
      varying float vFlicker;

      void main() {
        vUv = uv;
        float t = uTime * (1.0 - uReduced);

        // Organic harmonic flicker
        float f1 = sin(t * 7.3 + aPhase * 3.1);
        float f2 = sin(t * 13.7 + aPhase * 5.7) * 0.5;
        float f3 = cos(t * 4.1 + aPhase * 1.9) * 0.5;
        vFlicker = 0.88 + 0.14 * (f1 + f2 + f3) * 0.5;

        // Tip sway increases quadratically from base (uv.y = 0) to tip (uv.y = 1)
        float sway = sin(t * 5.4 + aPhase * 4.0) * 0.12 * uv.y * uv.y;
        float stretch = 0.92 + 0.16 * vFlicker;

        // Cylindrical/spherical billboard in view space anchored at instance origin
        vec4 mvCenter = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 local = position;
        local.x = (local.x + sway * 18.0) * aScale;
        local.y = local.y * stretch * aScale;

        mvCenter.xy += local.xy;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vFlicker;

      void main() {
        // Coordinates centered horizontally, base at y=0, tip at y=1
        vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);

        // Teardrop distance profile: wide lower belly, tapered upper tip
        float yNorm = clamp(p.y, 0.0, 1.0);
        float radius = sin(pow(yNorm, 0.58) * 3.14159265) * mix(0.68, 0.16, yNorm);
        float dist = abs(p.x) / max(radius, 0.001);

        // Soft teardrop mask
        float body = smoothstep(1.05, 0.18, dist) * smoothstep(0.0, 0.12, yNorm) * smoothstep(1.0, 0.72, yNorm);
        if (body < 0.005) discard;

        // Hot white-gold inner core near lower-middle
        float coreDist = length(vec2(p.x * 2.4, (yNorm - 0.36) * 2.5));
        float core = smoothstep(0.75, 0.05, coreDist);

        // Subtle sapphire-blue combustion base right above the wick
        float blueDist = length(vec2(p.x * 3.6, (yNorm - 0.14) * 5.5));
        float blueBase = smoothstep(0.85, 0.1, blueDist) * 0.45;

        vec3 outerCol = vec3(1.0, 0.42, 0.06);
        vec3 midCol = vec3(1.0, 0.80, 0.32);
        vec3 coreCol = vec3(1.0, 0.98, 0.88);
        vec3 blueCol = vec3(0.32, 0.55, 1.0);

        vec3 col = mix(outerCol, midCol, smoothstep(0.95, 0.25, dist));
        col = mix(col, coreCol, core);
        col = mix(col, blueCol, blueBase * (1.0 - core * 0.7));

        gl_FragColor = vec4(col * (1.15 * vFlicker), body * 0.96);
      }
    `,
  });
}

// 3D floating golden dust motes & embers with smooth depth attenuation and bokeh softness
export function createDustMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uReduced: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uReduced;

      varying float vAlpha;
      varying float vWarmth;

      void main() {
        float t = uTime * (1.0 - uReduced);
        vec3 pos = position;

        // Gentle upward drift wrapping vertically inside the hall (-420..+640)
        float span = 1040.0;
        pos.y = mod(pos.y + 420.0 + t * aSpeed * 14.0, span) - 420.0;
        pos.x += sin(t * 0.45 + aPhase) * 24.0;
        pos.z += cos(t * 0.35 + aPhase * 1.3) * 20.0;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(-mvPos.z, 1.0);

        // Fade out when too close to camera or too deep in fog
        float nearFade = smoothstep(80.0, 280.0, dist);
        float farFade = 1.0 - smoothstep(1400.0, 3200.0, dist);
        float twinkle = 0.55 + 0.45 * sin(t * (1.4 + aSpeed) + aPhase * 6.0);

        vAlpha = nearFade * farFade * twinkle * 0.78;
        vWarmth = fract(aPhase * 1.7);

        gl_PointSize = clamp((aSize * 760.0 / dist) * uPixelRatio, 1.2, 22.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vWarmth;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c) * 2.0;
        if (r > 1.0) discard;

        // Soft glowing bokeh halo with bright center
        float glow = exp(-r * r * 3.8);
        vec3 col = mix(vec3(1.0, 0.84, 0.48), vec3(1.0, 0.58, 0.16), vWarmth);
        gl_FragColor = vec4(col, glow * vAlpha);
      }
    `,
  });
}
