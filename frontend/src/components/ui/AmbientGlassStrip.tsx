// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export interface AmbientGlassStripProps {
  disabled?: boolean;
  className?: string;
}

/**
 * Ultra-lightweight Three.js floating frosted glass prisms for calm ambient depth
 * behind the /courses header strip. Capped at ~30fps, pauses on tab blur, and
 * auto-disables under prefers-reduced-motion or exam guard.
 */
export const AmbientGlassStrip: React.FC<AmbientGlassStripProps> = ({
  disabled = false,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (disabled) return;
    const container = containerRef.current;
    if (!container) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 120;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.z = 11;

    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 0.85);
    keyLight.position.set(4, 6, 8);
    scene.add(keyLight);

    const geometries = [
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.IcosahedronGeometry(0.55, 0),
      new THREE.BoxGeometry(0.7, 0.7, 0.7),
    ];
    const palette = [0xbae6fd, 0xe0f2fe, 0xfef3c7, 0xc7d2fe];

    const shapes: Array<{ mesh: THREE.Mesh; baseY: number; speed: number; phase: number }> = [];
    for (let i = 0; i < 9; i++) {
      const mat = new THREE.MeshPhysicalMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.38,
        roughness: 0.25,
        metalness: 0.05,
        clearcoat: 0.6,
      });
      const mesh = new THREE.Mesh(geometries[i % geometries.length], mat);
      const spreadX = (i - 4) * 2.4 + (i % 2 === 0 ? 0.3 : -0.3);
      const baseY = ((i % 3) - 1) * 0.9;
      mesh.position.set(spreadX, baseY, -1.5 - (i % 3));
      mesh.rotation.set(i * 0.4, i * 0.7, 0);
      scene.add(mesh);
      shapes.push({ mesh, baseY, speed: 0.35 + (i % 4) * 0.12, phase: i * 1.1 });
    }

    let rafId = 0;
    let lastRender = 0;
    const renderFrame = (time: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      if (document.hidden || time - lastRender < 33) return;
      lastRender = time;
      const t = time * 0.001;
      for (const s of shapes) {
        s.mesh.position.y = s.baseY + Math.sin(t * s.speed + s.phase) * 0.28;
        s.mesh.rotation.x += 0.004 * s.speed;
        s.mesh.rotation.y += 0.006 * s.speed;
      }
      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(renderFrame);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 120;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      for (const g of geometries) g.dispose();
      for (const s of shapes) (s.mesh.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [disabled]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    />
  );
};
