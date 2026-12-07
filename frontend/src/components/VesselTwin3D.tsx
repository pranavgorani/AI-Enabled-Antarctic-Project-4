import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Ship, RotateCcw, Eye, AlertTriangle } from 'lucide-react';
import { VesselTelemetry } from '../types/cryovanta';

interface VesselTwin3DProps {
  vessel: VesselTelemetry | null;
  timelineHour?: number;
}

export const VesselTwin3D: React.FC<VesselTwin3DProps> = ({ vessel, timelineHour = 0 }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [cameraMode, setCameraMode] = useState<'orbit' | 'follow'>('orbit');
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

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 360;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0xe0f2fe, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xe0f2fe, 14, 48);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(7.5, 4.2, 8.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x0369a1, 1.3);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(8, 14, 6);
    scene.add(sun);

    // Polar Ocean Surface
    const oceanGeo = new THREE.PlaneGeometry(50, 50, 28, 28);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      roughness: 0.25,
      metalness: 0.15,
      flatShading: true,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    scene.add(ocean);

    // Floating pack ice chunks around vessel
    const iceMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, flatShading: true });
    for (let i = 0; i < 10; i++) {
      const floe = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.95, 0.22, 6), iceMat);
      const angle = (i / 10) * Math.PI * 2;
      const r = 5.5 + (i % 3) * 2.2;
      floe.position.set(Math.cos(angle) * r, 0.04, Math.sin(angle) * r);
      scene.add(floe);
    }

    // Polar Research Vessel Twin Group
    const ship = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x102d43, roughness: 0.45 });
    const redBootMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.5 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

    // Lower hull + ice-belt boot
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 5.2), redBootMat);
    lowerHull.position.y = 0.05;
    const upperHull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 5.2), hullMat);
    upperHull.position.y = 0.52;
    ship.add(lowerHull, upperHull);

    // Icebreaking angled bow
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.8, 4), hullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.35, 3.45);
    ship.add(bow);

    // Aft working deck & helideck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 4.8), deckMat);
    deck.position.set(0, 0.82, 0);
    ship.add(deck);

    const helideck = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0x52677a }));
    helideck.position.set(0, 0.9, -1.7);
    ship.add(helideck);

    // Superstructure & Bridge
    const superstruct = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.9), whiteMat);
    superstruct.position.set(0, 1.3, 0.5);
    const bridgeWing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 0.65), whiteMat);
    bridgeWing.position.set(0, 1.75, 0.85);
    const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.18, 0.68), new THREE.MeshStandardMaterial({ color: 0x0891b2 }));
    bridgeGlass.position.set(0, 1.78, 0.86);
    ship.add(superstruct, bridgeWing, bridgeGlass);

    // Radar mast + rotating scanner
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.1, 8), whiteMat);
    mast.position.set(0, 2.35, 0.7);
    const radar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.1), new THREE.MeshStandardMaterial({ color: 0x102d43 }));
    radar.position.set(0, 2.85, 0.7);
    ship.add(mast, radar);

    // Propeller at stern
    const propGroup = new THREE.Group();
    propGroup.position.set(0, -0.02, -2.7);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.05), new THREE.MeshStandardMaterial({ color: 0xd97706 }));
    const blade2 = blade1.clone();
    blade2.rotation.z = Math.PI / 2;
    propGroup.add(blade1, blade2);
    ship.add(propGroup);

    scene.add(ship);

    const oceanAttr = oceanGeo.attributes.position as THREE.BufferAttribute;
    let frameId = 0;
    const clock = new THREE.Clock();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = reduced ? 0.2 : clock.getElapsedTime();

      for (let i = 0; i < oceanAttr.count; i++) {
        const vx = oceanAttr.getX(i);
        const vz = oceanAttr.getZ(i);
        oceanAttr.setY(i, Math.sin(vx * 0.4 + t * 1.4) * 0.1 + Math.cos(vz * 0.35 + t * 1.1) * 0.08);
      }
      oceanAttr.needsUpdate = true;

      ship.position.y = Math.sin(t * 1.3) * 0.06;
      ship.rotation.z = Math.sin(t * 0.9) * 0.03;
      ship.rotation.x = Math.cos(t * 1.1) * 0.02;
      radar.rotation.y = t * 2.5;
      propGroup.rotation.z = t * 8.0;

      if (cameraMode === 'follow' && !reduced) {
        camera.position.x = Math.sin(t * 0.25) * 8.5;
        camera.position.z = Math.cos(t * 0.25) * 8.5;
        camera.lookAt(0, 0.8, 0);
      } else {
        controls.update();
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
    };
  }, [cameraMode]);

  const v = vessel || {
    name: 'RV Bharati Explorer',
    call_sign: 'VLEXP-IND',
    operator: 'NCPOR / MoES',
    ice_class: 'PC4',
    latitude: -61.0,
    longitude: 10.65,
    heading_deg: 178,
    speed_knots: 12.0,
    fuel_capacity_mt: 2500,
    fuel_remaining_mt: 2180,
    engine_status: 'Nominal — Twin Polar Diesel-Electric (72% MCR)',
    voyage_progress_pct: 21.4,
    destination: 'Maitri Research Station',
    telemetry_status: 'SIMULATED VESSEL TELEMETRY',
    is_live_ais: false,
  };

  const simProgress = Math.min(100, Math.round((v.voyage_progress_pct + (timelineHour / 72) * 78) * 10) / 10);

  return (
    <div className="space-y-5">
      {/* Prominent Simulated Telemetry Banner */}
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
        <div className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="w-4 h-4 text-[#D97706]" />
          <span>SIMULATED VESSEL TELEMETRY — {v.name} ({v.ice_class}) is a research digital twin, not live AIS vessel tracking.</span>
        </div>
        <span className="font-mono-data px-2 py-0.5 rounded bg-amber-100 border border-amber-300 font-bold">
          SIMULATION MODE
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glacier-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DCE8EF] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Ship className="w-4 h-4 text-[#0891B2]" />
              <h3 className="font-heading font-bold text-sm text-[#102D43]">360° Polar Vessel Digital Twin</h3>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => setCameraMode(cameraMode === 'orbit' ? 'follow' : 'orbit')}
                className="px-3 py-1.5 rounded-lg bg-[#E0F2FE] text-[#0369A1] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{cameraMode === 'orbit' ? 'Enable Auto-Inspect' : 'Manual Orbit'}</span>
              </button>
              <button
                onClick={() => setCameraMode('orbit')}
                className="px-2.5 py-1.5 rounded-lg border border-[#DCE8EF] text-[#52677A] hover:text-[#102D43] inline-flex items-center gap-1 cursor-pointer"
                title="Reset Camera"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {webglOk ? (
            <div ref={mountRef} className="w-full h-[360px]" aria-label="Interactive 3D Polar Research Vessel" />
          ) : (
            <div className="w-full h-[360px] bg-[#E0F2FE] flex items-center justify-center text-xs text-[#52677A]">
              3D Vessel Twin requires WebGL. Telemetry metrics remain active on the right.
            </div>
          )}
        </div>

        <div className="lg:col-span-5 glacier-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#DCE8EF] pb-3">
            <div>
              <h3 className="font-heading font-bold text-base text-[#102D43]">{v.name}</h3>
              <p className="text-xs text-[#52677A]">{v.operator} • Call Sign: {v.call_sign}</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#E0F2FE] text-[#0369A1] font-mono-data text-xs font-bold border border-[#BAE6FD]">
              {v.ice_class}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs font-mono-data">
            <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
              <div className="text-[11px] text-[#52677A]">Speed</div>
              <div className="text-base font-bold text-[#102D43] mt-0.5">{v.speed_knots.toFixed(1)} kts</div>
            </div>
            <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
              <div className="text-[11px] text-[#52677A]">Heading</div>
              <div className="text-base font-bold text-[#0891B2] mt-0.5">{v.heading_deg}°</div>
            </div>
            <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
              <div className="text-[11px] text-[#52677A]">Remaining Fuel</div>
              <div className="text-base font-bold text-[#059669] mt-0.5">{v.fuel_remaining_mt} MT</div>
            </div>
            <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
              <div className="text-[11px] text-[#52677A]">Voyage Progress</div>
              <div className="text-base font-bold text-[#0369A1] mt-0.5">{simProgress}%</div>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#52677A]">Simulated Position:</span>
              <span className="font-mono-data font-semibold text-[#102D43]">{v.latitude.toFixed(2)}°S, {v.longitude.toFixed(2)}°E</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52677A]">Engine Status:</span>
              <span className="font-mono-data text-[#059669] font-semibold">{v.engine_status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52677A]">Destination:</span>
              <span className="font-semibold text-[#102D43]">{v.destination}</span>
            </div>
          </div>

          <div className="w-full h-2.5 rounded-full bg-[#E0F2FE] overflow-hidden">
            <div className="h-full bg-[#0891B2] rounded-full transition-all duration-300" style={{ width: `${simProgress}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
};
