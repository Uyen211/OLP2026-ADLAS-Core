// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import * as THREE from "three";

export const SoftVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSpeed: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSpeed;
    uniform vec2 uResolution;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0));
      float aberration = clamp(uSpeed, 0.0, 1.0) * 0.0025 * smoothstep(0.35, 0.95, dist);
      vec2 dir = normalize(centered + 1e-5) * aberration;

      vec3 color = vec3(
        texture2D(tDiffuse, vUv + dir).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - dir).b
      );
      float vignette = smoothstep(1.05, 0.45, dist);
      color *= mix(0.86, 1.0, vignette);
      gl_FragColor = vec4(color, 1.0);
    }
  `,
};

export const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uZenithColor;
  uniform vec3 uUpperMidColor;
  uniform vec3 uMidSkyColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uHorizonGlow;
  uniform vec3 uSunDir;
  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise2D(p);
      p *= 2.04;
      amp *= 0.5;
    }
    return v;
  }
  float fbm5(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 6; i++) {
      v += amp * noise2D(p);
      p = p * 2.03 + 11.3;
      amp *= 0.52;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float skyH = clamp((dir.y + 0.18) / 1.18, 0.0, 1.0);

    vec3 col = mix(uHorizonGlow, uHorizonColor, smoothstep(0.0, 0.18, skyH));
    col = mix(col, uMidSkyColor, smoothstep(0.16, 0.46, skyH));
    col = mix(col, uUpperMidColor, smoothstep(0.42, 0.72, skyH));
    col = mix(col, uZenithColor, smoothstep(0.66, 0.98, skyH));

    vec2 cirrusUv = dir.xz / (abs(dir.y) + 0.35) * 1.1 + vec2(uTime * 0.006, -uTime * 0.003);
    float streak = fbm(vec2(cirrusUv.x * 1.6, cirrusUv.y * 0.5));
    float cirrusMask = smoothstep(0.6, 0.9, streak) * smoothstep(0.2, 0.5, skyH) * (1.0 - smoothstep(0.7, 0.9, skyH));
    col = mix(col, vec3(1.0, 0.98, 0.94), cirrusMask * 0.14);

    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    col += vec3(0.75, 0.9, 1.0) * (pow(sunDot, 24.0) * 0.22) + vec3(1.0) * (pow(sunDot, 350.0) * 0.55);
    col += vec3(1.0, 0.99, 0.95) * smoothstep(0.9990, 0.9997, sunDot);

    float az = atan(dir.x, -dir.z);
    vec2 cp = vec2(az * 3.2 + uTime * 0.004, dir.y * 6.5);
    float tower = smoothstep(0.30, 0.75, noise2D(vec2(az * 2.1 + 4.0, 1.7)));
    float top = 0.03 + 0.30 * tower;
    float billow = fbm5(cp * 1.7);
    float edge = top + (billow - 0.5) * 0.30 - dir.y;
    float cloud = smoothstep(0.0, 0.018, edge);
    float lit = fbm5(cp * 1.7 + vec2(-0.22, -0.30));
    float shade = clamp(0.55 + (billow - lit) * 3.2 + (dir.y / max(top, 0.05)) * 0.35 - 0.15, 0.0, 1.0);
    vec3 cloudCol = mix(vec3(0.24, 0.50, 0.82), vec3(0.62, 0.82, 0.96), smoothstep(0.0, 0.55, shade));
    cloudCol = mix(cloudCol, vec3(1.0, 0.995, 0.97), smoothstep(0.5, 0.95, shade));
    cloudCol = mix(uHorizonColor, cloudCol, smoothstep(-0.06, 0.10, dir.y));
    col = mix(col, cloudCol, cloud * smoothstep(-0.14, -0.02, dir.y));

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const GLYPH_VERTEX_SHADER = /* glsl */ `
  attribute float aTile;
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  uniform float uCameraZ;
  uniform float uLoopLength;
  uniform vec2 uMouseNDC;
  uniform float uHover;
  uniform float uPixelRatio;

  varying float vTile;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    vTile = aTile;
    vColor = color;
    vec3 pos = position;
    float relZ = mod(pos.z - uCameraZ, uLoopLength) - uLoopLength;
    pos.z = uCameraZ + relZ;
    pos.x += sin(uTime * 0.6 + aPhase) * 0.3;
    pos.y += cos(uTime * 0.5 + aPhase * 1.3) * 0.24;
    vec2 radialDir = normalize(pos.xy + vec2(1e-4));
    pos.xy += radialDir * uHover * (3.0 + sin(aPhase) * 1.2);
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vec4 clipPos = projectionMatrix * mvPosition;
    vec2 ndc = clipPos.xy / max(clipPos.w, 0.001);
    vec2 diff = ndc - uMouseNDC;
    float d = length(diff);
    float push = smoothstep(0.38, 0.0, d);
    clipPos.xy += normalize(diff + vec2(1e-5)) * push * 0.18 * clipPos.w;
    vGlow = push;
    float dist = -mvPosition.z;
    vAlpha = smoothstep(36.0, 14.0, dist) * smoothstep(2.0, 6.0, dist) * 0.85;
    gl_Position = clipPos;
    gl_PointSize = clamp((200.0 * aScale * uPixelRatio) / max(dist, 1.0), 3.0, 56.0);
  }
`;

export const GLYPH_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uCols;
  uniform float uRows;
  varying float vTile;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    float col = mod(vTile, uCols);
    float row = floor(vTile / uCols);
    vec2 uv = vec2((col + gl_PointCoord.x) / uCols, 1.0 - (row + gl_PointCoord.y) / uRows);
    vec4 tex = texture2D(uAtlas, uv);
    if (tex.a < 0.1 || vAlpha < 0.02) discard;
    vec3 colOut = mix(tex.rgb * vColor, vec3(1.0, 0.96, 0.78), vGlow * 0.5);
    gl_FragColor = vec4(colOut, tex.a * vAlpha);
  }
`;

export const PAGE_VERTEX_SHADER = /* glsl */ `
  attribute float aPhase;
  uniform float uTime;
  uniform float uCameraZ;
  uniform float uLoopLength;
  uniform float uPixelRatio;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float relZ = mod(pos.z - uCameraZ, uLoopLength) - uLoopLength;
    pos.z = uCameraZ + relZ;
    pos.x += sin(uTime * 0.9 + aPhase) * 0.5;
    pos.y += cos(uTime * 0.7 + aPhase) * 0.4;
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = -mvPosition.z;
    vAlpha = smoothstep(34.0, 12.0, dist) * smoothstep(2.0, 6.0, dist) * 0.9;
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp((260.0 * uPixelRatio) / max(dist, 1.0), 4.0, 64.0);
  }
`;

export const PAGE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  varying float vAlpha;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    if (tex.a < 0.1 || vAlpha < 0.02) discard;
    gl_FragColor = vec4(tex.rgb, tex.a * vAlpha);
  }
`;
