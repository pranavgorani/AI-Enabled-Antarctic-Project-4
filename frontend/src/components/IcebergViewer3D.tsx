import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Iceberg } from '../types/cryovanta';

interface IcebergViewer3DProps {
  iceberg: Iceberg | null;
  timelineHour: number;
}

export const IcebergViewer3D: React.FC<IcebergViewer3DProps> = ({ iceberg, timelineHour }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglOk, setWebglOk] = useState(true);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      setWebglOk(false);
      return;
    }

    const width = container.clientWidth || 420;
    const height = container.clientHeight || 280;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0xe0f2fe, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(5.5, 2.6, 6.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x0369a1, 1.35));
    const dir = new THREE.DirectionalLight(0xffffff, 1.3);
    dir.position.set(6, 10, 6);
    scene.add(dir);

    // Translucent sea surface plane
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshStandardMaterial({ color: 0x0891b2, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    water.rotation.x = -Math.PI / 2;
    scene.add(water);

    // Iceberg group (above-water sail + conceptual underwater keel estimate)
    const bergGroup = new THREE.Group();
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, flatShading: true });
    const keelMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72, roughness: 0.45, flatShading: true });

    const cat = (iceberg?.size_category || 'Tabular').toLowerCase();
    const sailGeo = cat.includes('pinnacle')
      ? new THREE.ConeGeometry(1.4, 1.8, 6)
      : cat.includes('cluster')
      ? new THREE.DodecahedronGeometry(1.1, 0)
      : new THREE.CylinderGeometry(1.5, 1.8, 1.0, 7);

    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.position.y = 0.55;
    bergGroup.add(sail);

    const keel = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.6, 7), keelMat);
    keel.rotation.x = Math.PI;
    keel.position.y = -1.3;
    bergGroup.add(keel);

    scene.add(bergGroup);

    let frameId = 0;
    const clock = new THREE.Clock();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = reduced ? 0 : clock.getElapsedTime();
      bergGroup.rotation.y = t * 0.18 + (timelineHour * 0.03);
      bergGroup.position.y = Math.sin(t * 0.9) * 0.05;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      controls.dispose();
      renderer.dispose();
    };
  }, [iceberg?.id, iceberg?.size_category, timelineHour]);

  return (
    <div className="glacier-card rounded-xl overflow-hidden">
      <div className="px-4 py-2.5 border-b border-[#DCE8EF] flex items-center justify-between text-xs">
        <span className="font-heading font-bold text-[#102D43]">
          3D Iceberg Structure — {iceberg?.id || 'ICE-042'}
        </span>
        <span className="font-mono-data text-[10px] px-2 py-0.5 rounded bg-[#E0F2FE] text-[#0369A1]">
          {iceberg?.size_category || 'Large Tabular'}
        </span>
      </div>
      {webglOk ? (
        <div ref={mountRef} className="w-full h-[260px]" aria-label="3D Iceberg Geometry Visualization" />
      ) : (
        <div className="w-full h-[260px] bg-[#E0F2FE] flex items-center justify-center text-xs text-[#52677A]">
          3D Iceberg Viewer requires WebGL.
        </div>
      )}
      <div className="px-3.5 py-2 bg-[#F7FAFC] border-t border-[#DCE8EF] text-[11px] text-[#52677A]">
        <strong>Conceptual Estimate:</strong> Submerged keel geometry is an illustrative hydrostatic estimate (~85% subsurface), not measured sonar bathymetry.
      </div>
    </div>
  );
};
