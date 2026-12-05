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
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  GLYPH_FRAGMENT_SHADER,
  GLYPH_VERTEX_SHADER,
  PAGE_FRAGMENT_SHADER,
  PAGE_VERTEX_SHADER,
  SKY_FRAGMENT_SHADER,
  SKY_VERTEX_SHADER,
  SoftVignetteShader,
} from "./sanctuaryShaders";
import {
  createBookTexture,
  createCumulusCloudTexture,
  createFlyingPageTexture,
  createGlyphAtlasTexture,
} from "./sanctuaryTextures";

export class KnowledgeSanctuary {
  private container: HTMLElement;
  private width = window.innerWidth;
  private height = window.innerHeight;
  private pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  private loopLength = 240;
  private loopW = (Math.PI * 2) / 240;

  private travel = 0;
  public scrollVelocity = 0;
  private baseDriftSpeed = 0.00004;
  private driftFactor = 1;
  private targetDriftFactor = 1;
  private hoverAmount = 0;
  private targetHoverAmount = 0;

  private mouseNDC = new THREE.Vector2(99, 99);
  private smoothMouseNDC = new THREE.Vector2(0, 0);
  private tiltNDC = new THREE.Vector2(0, 0);
  private smoothTilt = new THREE.Vector2(0, 0);
  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private vignettePass!: ShaderPass;
  private skyDome!: THREE.Mesh;
  private skyMaterial!: THREE.ShaderMaterial;
  private glyphMaterial!: THREE.ShaderMaterial;
  private pageMaterial!: THREE.ShaderMaterial;
  private clouds: THREE.Mesh[] = [];
  private books: THREE.Group[] = [];
  private sunbeams: THREE.Mesh[] = [];

  constructor(containerEl: HTMLElement, onReady?: () => void) {
    this.container = containerEl;
    this.initScene();
    this.initSkyDome();
    this.initClouds();
    this.initBooks();
    this.initGlyphAndPages();
    this.initSunbeams();
    this.initPostProcessing();
    window.addEventListener("resize", this.onResize);
    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.rafId = window.requestAnimationFrame(() => {
      onReady?.();
      this.animate();
    });
  }

  private onVisibilityChange = () => {
    if (this.disposed) return;
    if (document.hidden) {
      if (this.rafId) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      return;
    }
    this.clock.getDelta();
    if (!this.rafId) {
      this.rafId = window.requestAnimationFrame(this.animate);
    }
  };

  private getCenterX(z: number) {
    return Math.sin(z * this.loopW * 2) * 4.2 + Math.cos(z * this.loopW) * 2.4;
  }

  private getCenterY(z: number) {
    return Math.sin(z * this.loopW * 3) * 1.4;
  }

  private wrapZ(baseZ: number, camZ: number) {
    const L = this.loopLength;
    return camZ + ((((baseZ - camZ) % L) + L) % L) - L;
  }

  private initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1e7fe0);
    this.scene.fog = new THREE.FogExp2(0x8fd0f7, 0.006);
    this.camera = new THREE.PerspectiveCamera(48, this.width / this.height, 0.1, 320);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", stencil: false, depth: true });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0xdbf1ff, 0x8ec5f0, 1.45));
    const sun = new THREE.DirectionalLight(0xffffff, 2.0);
    sun.position.set(22, 30, -35);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0x93c5fd, 0.9);
    fill.position.set(-18, 22, 18);
    this.scene.add(fill);
  }

  private initSkyDome() {
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uZenithColor: { value: new THREE.Color("#0847b8") },
        uUpperMidColor: { value: new THREE.Color("#1372dc") },
        uMidSkyColor: { value: new THREE.Color("#42a5ee") },
        uHorizonColor: { value: new THREE.Color("#a6ddfa") },
        uHorizonGlow: { value: new THREE.Color("#e6f8ff") },
        uSunDir: { value: new THREE.Vector3(0.5, 0.46, -0.73).normalize() },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 32), this.skyMaterial);
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);
  }

  private initClouds() {
    const tex = createCumulusCloudTexture();
    const geo = new THREE.PlaneGeometry(58, 46);
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.4, toneMapped: false, fog: false });
      const mesh = new THREE.Mesh(geo, mat);
      const baseZ = -i * (this.loopLength / 14) - 18;
      const spreadX = (i % 2 === 0 ? -1 : 1) * (38 + ((i * 37) % 23));
      mesh.scale.setScalar(0.85 + ((i * 29) % 7) * 0.1);
      mesh.position.set(spreadX, -14 + ((i * 53) % 20), baseZ);
      mesh.renderOrder = -5;
      mesh.userData = { baseZ, spreadX, driftSpeed: 0.2 + ((i * 13) % 5) * 0.06, phase: i * 1.7 };
      this.scene.add(mesh);
      this.clouds.push(mesh);
    }
  }

  private initBooks() {
    const pageTex = createBookTexture();
    const configs = [
      { cloth: 0x0f2557, trim: 0xf59e0b },
      { cloth: 0x1e3a8a, trim: 0xfbbf24 },
      { cloth: 0x6b1426, trim: 0xf59e0b },
      { cloth: 0x4c1d3d, trim: 0xfde68a },
    ];
    const pageMat = new THREE.MeshStandardMaterial({ map: pageTex, color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 });
    const coverMats = configs.map((c) => new THREE.MeshStandardMaterial({ color: c.cloth, roughness: 0.55, metalness: 0.1 }));
    const goldMats = configs.map((c) => new THREE.MeshStandardMaterial({ color: c.trim, roughness: 0.3, metalness: 0.75, emissive: c.trim, emissiveIntensity: 0.12 }));

    const W = 1.42;
    const D = 1.96;
    const coverGeoR = new THREE.BoxGeometry(W, 0.06, D).translate(W / 2 + 0.04, 0, 0);
    const coverGeoL = new THREE.BoxGeometry(W, 0.06, D).translate(-(W / 2 + 0.04), 0, 0);
    const blockGeoR = new THREE.BoxGeometry(1.32, 0.12, 1.84).translate(0.7, 0.09, 0);
    const blockGeoL = new THREE.BoxGeometry(1.32, 0.12, 1.84).translate(-0.7, 0.09, 0);
    const flapGeoR = new THREE.PlaneGeometry(1.3, 1.82).rotateX(-Math.PI / 2).translate(0.69, 0.16, 0);
    const flapGeoL = new THREE.PlaneGeometry(1.3, 1.82).rotateX(-Math.PI / 2).translate(-0.69, 0.16, 0);
    const spineGeo = new THREE.CylinderGeometry(0.09, 0.09, 2.0, 12).rotateX(Math.PI / 2);
    const trimGeo = new THREE.BoxGeometry(0.22, 0.075, 0.22);
    const blockMats = [edgeMat, edgeMat, pageMat, edgeMat, edgeMat, edgeMat];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < 28; i++) {
      const g = new THREE.Group();
      const k = i % configs.length;
      const spine = new THREE.Mesh(spineGeo, goldMats[k]);
      spine.position.y = -0.02;
      g.add(spine);

      const leftCover = new THREE.Mesh(coverGeoL, coverMats[k]);
      const rightCover = new THREE.Mesh(coverGeoR, coverMats[k]);
      [0.88, -0.88].forEach((tz) => {
        const r = new THREE.Mesh(trimGeo, goldMats[k]);
        r.position.set(W - 0.06, 0, tz);
        rightCover.add(r);
        const l = new THREE.Mesh(trimGeo, goldMats[k]);
        l.position.set(-(W - 0.06), 0, tz);
        leftCover.add(l);
      });
      leftCover.add(new THREE.Mesh(blockGeoL, blockMats));
      rightCover.add(new THREE.Mesh(blockGeoR, blockMats));
      const leftPage = new THREE.Mesh(flapGeoL, pageMat);
      const rightPage = new THREE.Mesh(flapGeoR, pageMat);
      g.add(leftCover, rightCover, leftPage, rightPage);

      const angle = i * goldenAngle;
      const radius = 7.0 + ((i * 7) % 9) * 0.65;
      const scale = 0.9 + (i % 3) * 0.12;
      g.scale.setScalar(scale);
      g.userData = {
        baseScale: scale,
        baseZ: -((i + 0.5) / 28) * this.loopLength,
        offsetX: Math.cos(angle) * radius,
        offsetY: Math.sin(angle) * radius * 0.62,
        openAngle: 0.32 + (i % 5) * 0.06,
        phase: i * 0.75,
        flapSpeed: 1.4 + (i % 4) * 0.22,
        baseRotX: 1.05 + ((i % 3) - 1) * 0.18,
        baseRotY: ((i % 5) - 2) * 0.3,
        baseRotZ: ((i % 4) - 1.5) * 0.12,
        haloAngle: (i / 28) * Math.PI * 2,
        haloRadius: 7.2 + (i % 3) * 1.8,
        leftCover,
        rightCover,
        leftPage,
        rightPage,
      };
      this.scene.add(g);
      this.books.push(g);
    }
  }

  private initGlyphAndPages() {
    const { tex: atlas, cols, rows } = createGlyphAtlasTexture();
    const count = 700;
    const pos = new Float32Array(count * 3);
    const tile = new Float32Array(count);
    const scale = new Float32Array(count);
    const phase = new Float32Array(count);
    const color = new Float32Array(count * 3);
    const palette = [new THREE.Color("#fffdf7"), new THREE.Color("#fde68a"), new THREE.Color("#dbeafe")];

    for (let i = 0; i < count; i++) {
      const z = -Math.random() * this.loopLength;
      const a = Math.random() * Math.PI * 2;
      const r = 5.5 + Math.random() * 16;
      pos[i * 3] = this.getCenterX(z) + Math.cos(a) * r;
      pos[i * 3 + 1] = this.getCenterY(z) + Math.sin(a) * r * 0.7;
      pos[i * 3 + 2] = z;
      tile[i] = Math.floor(Math.random() * (cols * rows));
      scale[i] = 0.6 + Math.random() * 0.6;
      phase[i] = Math.random() * Math.PI * 2;
      const c = palette[i % palette.length];
      color[i * 3] = c.r;
      color[i * 3 + 1] = c.g;
      color[i * 3 + 2] = c.b;
    }

    const glyphGeo = new THREE.BufferGeometry();
    glyphGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    glyphGeo.setAttribute("aTile", new THREE.BufferAttribute(tile, 1));
    glyphGeo.setAttribute("aScale", new THREE.BufferAttribute(scale, 1));
    glyphGeo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    glyphGeo.setAttribute("color", new THREE.BufferAttribute(color, 3));

    this.glyphMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      uniforms: {
        uAtlas: { value: atlas },
        uCols: { value: cols },
        uRows: { value: rows },
        uTime: { value: 0 },
        uCameraZ: { value: 0 },
        uLoopLength: { value: this.loopLength },
        uMouseNDC: { value: this.smoothMouseNDC },
        uHover: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
      },
      vertexShader: GLYPH_VERTEX_SHADER,
      fragmentShader: GLYPH_FRAGMENT_SHADER,
    });
    const gp = new THREE.Points(glyphGeo, this.glyphMaterial);
    gp.frustumCulled = false;
    this.scene.add(gp);

    const pCount = 90;
    const pPos = new Float32Array(pCount * 3);
    const pPhase = new Float32Array(pCount);
    for (let i = 0; i < pCount; i++) {
      const z = -Math.random() * this.loopLength;
      const a = Math.random() * Math.PI * 2;
      const r = 6 + Math.random() * 13;
      pPos[i * 3] = this.getCenterX(z) + Math.cos(a) * r;
      pPos[i * 3 + 1] = this.getCenterY(z) + Math.sin(a) * r * 0.7;
      pPos[i * 3 + 2] = z;
      pPhase[i] = Math.random() * Math.PI * 2;
    }
    const pageGeo = new THREE.BufferGeometry();
    pageGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    pageGeo.setAttribute("aPhase", new THREE.BufferAttribute(pPhase, 1));
    this.pageMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMap: { value: createFlyingPageTexture() },
        uTime: { value: 0 },
        uCameraZ: { value: 0 },
        uLoopLength: { value: this.loopLength },
        uPixelRatio: { value: this.pixelRatio },
      },
      vertexShader: PAGE_VERTEX_SHADER,
      fragmentShader: PAGE_FRAGMENT_SHADER,
    });
    const pp = new THREE.Points(pageGeo, this.pageMaterial);
    pp.frustumCulled = false;
    this.scene.add(pp);
  }

  private initSunbeams() {
    const geo = new THREE.PlaneGeometry(12, 70);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    for (let i = 0; i < 6; i++) {
      const beam = new THREE.Mesh(geo, mat);
      const baseZ = -i * (this.loopLength / 6) - 12;
      beam.position.set((i % 2 === 0 ? 1 : -1) * (14 + ((i * 3) % 8)), 12, baseZ);
      beam.rotation.set(0, 0.25, 0.42);
      beam.userData = { baseZ, offsetX: beam.position.x };
      this.scene.add(beam);
      this.sunbeams.push(beam);
    }
  }

  private initPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.18, 0.4, 0.9));
    this.vignettePass = new ShaderPass(SoftVignetteShader);
    this.vignettePass.uniforms.uResolution.value.set(this.width, this.height);
    this.composer.addPass(this.vignettePass);
  }

  private onResize = () => {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(this.width, this.height);
    this.glyphMaterial.uniforms.uPixelRatio.value = this.pixelRatio;
    this.pageMaterial.uniforms.uPixelRatio.value = this.pixelRatio;
    this.vignettePass.uniforms.uResolution.value.set(this.width, this.height);
  };

  private onPointerMove = (e: PointerEvent) => {
    this.mouseNDC.set((e.clientX / this.width) * 2 - 1, -(e.clientY / this.height) * 2 + 1);
    this.tiltNDC.copy(this.mouseNDC);
  };

  public setHoverTransition(active: boolean) {
    this.targetHoverAmount = active ? 1 : 0;
    this.targetDriftFactor = active ? 0 : 1;
  }

  private animate = () => {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();
    const ease = 1 - Math.exp(-dt * 4.5);
    this.hoverAmount += (this.targetHoverAmount - this.hoverAmount) * ease;
    this.driftFactor += (this.targetDriftFactor - this.driftFactor) * ease;
    this.scrollVelocity *= Math.exp(-dt * 4.2);

    const frameAdvance = this.baseDriftSpeed * this.driftFactor + this.scrollVelocity;
    this.travel = ((this.travel + frameAdvance) % 1 + 1) % 1;
    const camZ = -this.travel * this.loopLength;
    const lookZ = camZ - 8.4;

    this.smoothMouseNDC.lerp(this.mouseNDC, 1 - Math.exp(-dt * 6));
    this.smoothTilt.lerp(this.tiltNDC, 1 - Math.exp(-dt * 3));
    this.camera.position.set(this.getCenterX(camZ) + this.smoothTilt.x * 0.6, this.getCenterY(camZ) + this.smoothTilt.y * 0.4, camZ);
    this.camera.lookAt(this.getCenterX(lookZ) + this.smoothTilt.x * 1.3, this.getCenterY(lookZ) + this.smoothTilt.y * 0.8, lookZ);

    this.skyDome.position.copy(this.camera.position);
    this.skyMaterial.uniforms.uTime.value = elapsed;
    this.glyphMaterial.uniforms.uTime.value = elapsed;
    this.glyphMaterial.uniforms.uCameraZ.value = camZ;
    this.glyphMaterial.uniforms.uHover.value = this.hoverAmount;
    this.pageMaterial.uniforms.uTime.value = elapsed;
    this.pageMaterial.uniforms.uCameraZ.value = camZ;
    this.vignettePass.uniforms.uSpeed.value = Math.abs(frameAdvance) * 120;

    for (const book of this.books) {
      const u = book.userData;
      const worldZ = this.wrapZ(u.baseZ, camZ);
      const dist = camZ - worldZ;
      const fade = THREE.MathUtils.smoothstep(dist, 0, 1) * (1 - THREE.MathUtils.smoothstep(dist, 38, 60));
      book.visible = fade > 0.01;
      book.scale.setScalar(u.baseScale * Math.max(fade, 0.001));
      const haloX = Math.cos(u.haloAngle + elapsed * 0.15) * u.haloRadius;
      const haloY = Math.sin(u.haloAngle + elapsed * 0.15) * (u.haloRadius * 0.62);
      book.position.set(
        this.getCenterX(worldZ) + THREE.MathUtils.lerp(u.offsetX, haloX, this.hoverAmount),
        this.getCenterY(worldZ) + THREE.MathUtils.lerp(u.offsetY + Math.sin(elapsed + u.phase) * 0.3, haloY, this.hoverAmount),
        worldZ
      );
      book.rotation.set(u.baseRotX + Math.sin(elapsed * 0.5 + u.phase) * 0.12, u.baseRotY + Math.sin(elapsed * 0.4 + u.phase * 1.3) * 0.2, u.baseRotZ + Math.cos(elapsed * 0.45 + u.phase) * 0.08);
      const flap = Math.sin(elapsed * u.flapSpeed + u.phase) * 0.14;
      const a = u.openAngle + flap;
      u.rightCover.rotation.z = a;
      u.leftCover.rotation.z = -a;
      u.rightPage.rotation.z = a * 0.62 + flap * 0.8;
      u.leftPage.rotation.z = -(a * 0.62 + flap * 0.8);
    }
    for (const c of this.clouds) {
      const u = c.userData;
      c.position.z = this.wrapZ(u.baseZ, camZ);
      c.position.x = this.getCenterX(c.position.z) + u.spreadX + Math.sin(elapsed * u.driftSpeed + u.phase) * 1.5;
      c.quaternion.copy(this.camera.quaternion);
    }
    for (const b of this.sunbeams) {
      b.position.z = this.wrapZ(b.userData.baseZ, camZ);
      b.position.x = this.getCenterX(b.position.z) + b.userData.offsetX;
    }
    this.composer.render();
  };

  public dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("pointermove", this.onPointerMove);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
