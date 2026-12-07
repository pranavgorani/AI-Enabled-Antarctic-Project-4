import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight, Compass, Cpu, Globe2, ShieldCheck, Snowflake, Layers, Radio } from 'lucide-react';
import { CryovantaLogo } from './BrandLogo';

interface LandingPageProps {
  onLaunchMissionControl: () => void;
  onExploreAntarctic: () => void;
  onStartDemoMission: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onLaunchMissionControl,
  onExploreAntarctic,
  onStartDemoMission,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const archRef = useRef<HTMLDivElement>(null);
  const [webglOk, setWebglOk] = useState(true);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglOk(false);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xe0f2fe, 0.022);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 150);
    camera.position.set(14, 7.5, 18);
    camera.lookAt(0, 0.8, 0);

    // Polar sunlight lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x0369a1, 1.35);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.6);
    sunLight.position.set(20, 22, 12);
    scene.add(sunLight);

    // Ocean plane with gentle vertex wave animation
    const oceanGeo = new THREE.PlaneGeometry(75, 75, 42, 42);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      roughness: 0.28,
      metalness: 0.18,
      flatShading: true,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    scene.add(ocean);
    const oceanPos = oceanGeo.attributes.position as THREE.BufferAttribute;
    const baseY = new Float32Array(oceanPos.count);
    for (let i = 0; i < oceanPos.count; i++) {
      baseY[i] = oceanPos.getY(i);
    }

    // Floating tabular ice floes
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.4,
      metalness: 0.05,
      flatShading: true,
    });
    const glacierAccentMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.35,
      flatShading: true,
    });

    const floes: { mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }[] = [];
    const floeConfigs = [
      { x: -6.5, z: -4.5, sx: 3.4, sy: 0.45, sz: 2.8, ry: 0.3 },
      { x: 6.2, z: -6.0, sx: 4.5, sy: 0.9, sz: 3.2, ry: -0.4 },
      { x: -8.5, z: 3.5, sx: 2.6, sy: 0.35, sz: 2.2, ry: 0.8 },
      { x: 7.5, z: 4.2, sx: 2.9, sy: 0.5, sz: 2.1, ry: 0.1 },
      { x: -2.0, z: -9.5, sx: 6.0, sy: 1.4, sz: 4.0, ry: 0.2 },
    ];

    floeConfigs.forEach((cfg, idx) => {
      const geo = new THREE.CylinderGeometry(cfg.sx * 0.72, cfg.sx * 0.85, cfg.sy, 7);
      const mesh = new THREE.Mesh(geo, idx % 2 === 0 ? iceMat : glacierAccentMat);
      mesh.position.set(cfg.x, cfg.sy * 0.25, cfg.z);
      mesh.rotation.y = cfg.ry;
      scene.add(mesh);
      floes.push({ mesh, baseX: cfg.x, baseZ: cfg.z, phase: idx * 1.3 });
    });

    // Distant sculpted Antarctic iceberg peak
    const bergGeo = new THREE.ConeGeometry(3.2, 4.2, 6);
    const berg = new THREE.Mesh(bergGeo, iceMat);
    berg.position.set(6.4, 1.8, -6.1);
    scene.add(berg);

    // Procedural Polar Research Vessel
    const vesselGroup = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x102d43, roughness: 0.5 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 4.0), hullMat);
    hull.position.y = 0.25;
    vesselGroup.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.3, 4), hullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.25, 2.55);
    vesselGroup.add(bow);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 3.6), deckMat);
    deck.position.set(0, 0.6, 0);
    vesselGroup.add(deck);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.75, 1.3), cabinMat);
    bridge.position.set(0, 1.0, -0.2);
    vesselGroup.add(bridge);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.9, 8), cabinMat);
    mast.position.set(0, 1.75, -0.2);
    vesselGroup.add(mast);

    vesselGroup.position.set(-0.5, 0.05, 1.4);
    vesselGroup.rotation.y = 0.42;
    scene.add(vesselGroup);

    // Slowly orbiting polar observation satellite + orbital ring
    const satOrbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(9.5, 0.03, 8, 80),
      new THREE.MeshBasicMaterial({ color: 0x0d9488, transparent: true, opacity: 0.45 })
    );
    satOrbitRing.rotation.x = Math.PI / 2.4;
    satOrbitRing.rotation.y = 0.35;
    satOrbitRing.position.y = 4.5;
    scene.add(satOrbitRing);

    const satellite = new THREE.Group();
    const satBody = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 0.45), new THREE.MeshStandardMaterial({ color: 0x102d43 }));
    const panelLeft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.36), new THREE.MeshStandardMaterial({ color: 0x0891b2 }));
    panelLeft.position.x = -0.82;
    const panelRight = panelLeft.clone();
    panelRight.position.x = 0.82;
    satellite.add(satBody, panelLeft, panelRight);
    scene.add(satellite);

    let frameId = 0;
    let isVisible = true;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (!isVisible) return;

      const t = prefersReducedMotion ? 0.5 : clock.getElapsedTime();

      // Gentle ocean undulation
      for (let i = 0; i < oceanPos.count; i++) {
        const vx = oceanPos.getX(i);
        const vz = oceanPos.getZ(i);
        oceanPos.setY(i, baseY[i] + Math.sin(vx * 0.35 + t * 0.9) * 0.14 + Math.cos(vz * 0.3 + t * 0.7) * 0.12);
      }
      oceanPos.needsUpdate = true;

      // Floating ice floes
      floes.forEach((f) => {
        f.mesh.position.y = 0.12 + Math.sin(t * 0.7 + f.phase) * 0.05;
      });

      // Buoyant vessel motion
      vesselGroup.position.y = 0.06 + Math.sin(t * 1.1) * 0.05;
      vesselGroup.rotation.z = Math.sin(t * 0.85) * 0.025;
      vesselGroup.rotation.x = Math.cos(t * 0.9) * 0.018;

      // Orbiting satellite
      const satAngle = t * 0.25;
      satellite.position.set(
        Math.cos(satAngle) * 9.5,
        4.5 + Math.sin(satAngle) * 2.1,
        Math.sin(satAngle) * 7.8
      );
      satellite.lookAt(0, 0, 0);

      // Cinematic subtle camera orbit
      if (!prefersReducedMotion) {
        camera.position.x = 13.5 + Math.sin(t * 0.12) * 1.6;
        camera.position.z = 17.5 + Math.cos(t * 0.12) * 1.2;
        camera.lookAt(0, 0.9, 0);
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
      oceanGeo.dispose();
      oceanMat.dispose();
      iceMat.dispose();
      glacierAccentMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#F7FAFC] polar-grid-bg text-[#102D43]">
      {/* Top Hero Header */}
      <header className="sticky top-0 z-40 glacier-glass border-b border-[#DCE8EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CryovantaLogo />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-heading font-bold text-lg tracking-tight text-[#102D43]">CRYOVANTA AI</span>
                <span className="hidden sm:inline-block text-[11px] font-mono-data px-2 py-0.5 rounded bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD]">
                  Independent Project 04
                </span>
              </div>
              <p className="text-xs text-[#52677A]">Polar Intelligence Systems</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={onStartDemoMission}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0891B2] text-[#0369A1] hover:bg-[#E0F2FE] text-xs font-semibold transition cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Start Antarctic Mission</span>
            </button>
            <button
              onClick={onLaunchMissionControl}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0891B2] hover:bg-[#0369A1] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <span>Launch Mission Control</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Advisory Prototype Strip */}
      <div className="bg-[#E0F2FE]/70 border-b border-[#BAE6FD] px-4 py-2 text-center text-xs text-[#102D43]">
        <span className="font-semibold">Research &amp; Hackathon Decision-Support Prototype:</span> Advisory platform for Antarctic sea-ice forecasting, iceberg drift modeling, and route optimization. Not certified for sole navigation.
      </div>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#DCE8EF] shadow-xs text-xs font-medium text-[#0369A1]">
              <Radio className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>CRYOVANTA — Polar Intelligence Systems • Project 04</span>
            </div>

            <h1 className="font-heading text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.08] text-[#102D43]">
              INTELLIGENCE FOR THE WORLD&apos;S FINAL FRONTIER.
            </h1>

            <p className="text-base sm:text-lg text-[#52677A] leading-relaxed max-w-xl">
              Advanced AI-powered polar navigation intelligence for understanding sea ice, predicting iceberg movement and evaluating Antarctic expedition routes.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={onLaunchMissionControl}
                className="px-6 py-3.5 rounded-xl bg-[#0891B2] hover:bg-[#0369A1] text-white font-semibold text-sm shadow-md shadow-[#0891B2]/20 transition inline-flex items-center gap-2 cursor-pointer min-h-[44px]"
              >
                <span>Launch Mission Control</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={onExploreAntarctic}
                className="px-6 py-3.5 rounded-xl bg-white hover:bg-[#E0F2FE]/60 text-[#102D43] font-semibold text-sm border border-[#DCE8EF] transition inline-flex items-center gap-2 cursor-pointer min-h-[44px]"
              >
                <Globe2 className="w-4 h-4 text-[#0891B2]" />
                <span>Explore the Antarctic</span>
              </button>
              <button
                onClick={() => archRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="px-4 py-3.5 rounded-xl text-[#52677A] hover:text-[#102D43] font-medium text-sm transition cursor-pointer min-h-[44px]"
              >
                Methodology ↓
              </button>
            </div>

            {/* Key Scientific Specs */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#DCE8EF] max-w-lg">
              <div>
                <div className="font-mono-data text-lg font-bold text-[#0369A1]">24–168h</div>
                <div className="text-xs text-[#52677A]">Sea-Ice ML Horizons</div>
              </div>
              <div>
                <div className="font-mono-data text-lg font-bold text-[#0D9488]">150-Run</div>
                <div className="text-xs text-[#52677A]">Monte Carlo Drift</div>
              </div>
              <div>
                <div className="font-mono-data text-lg font-bold text-[#102D43]">POLARIS</div>
                <div className="text-xs text-[#52677A]">IMO RIO &amp; Lindqvist</div>
              </div>
            </div>
          </div>

          {/* 3D Hero Canvas */}
          <div className="lg:col-span-6">
            <div className="glacier-card rounded-2xl overflow-hidden relative border border-[#BAE6FD]">
              <div className="flex items-center justify-between px-4 py-2.5 bg-white/90 border-b border-[#DCE8EF] text-xs">
                <span className="font-semibold text-[#102D43] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
                  <span>Antarctic Polar Digital Twin Preview</span>
                </span>
                <span className="font-mono-data text-[11px] text-[#52677A]">DEMO 3D SCENE • -66.0°S, 11.5°E</span>
              </div>

              {webglOk ? (
                <div
                  ref={mountRef}
                  className="w-full h-[340px] sm:h-[420px] bg-gradient-to-b from-[#E0F2FE] via-[#BAE6FD]/60 to-[#0369A1]/20"
                  aria-label="3D Antarctic landscape with research vessel, floating sea ice, and orbiting satellite"
                />
              ) : (
                <div className="w-full h-[340px] sm:h-[420px] bg-gradient-to-b from-[#E0F2FE] to-[#BAE6FD] flex flex-col items-center justify-center p-6 text-center gap-3">
                  <CryovantaLogo className="w-16 h-16" />
                  <p className="text-sm font-semibold text-[#102D43]">2D Polar Fallback Active</p>
                  <p className="text-xs text-[#52677A] max-w-sm">WebGL hardware acceleration is unavailable in this environment. Launch Mission Control for full interactive 2D Leaflet cartography.</p>
                </div>
              )}

              <div className="px-4 py-2.5 bg-white/95 border-t border-[#DCE8EF] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-data text-[#52677A]">
                <span>Simulated Expedition Vessel + Tabular Floes + Satellite Orbit</span>
                <span className="text-[#0891B2] font-semibold">Navigate Beyond the Frozen Frontier.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Scientific Capabilities */}
      <section ref={archRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DCE8EF] pb-4">
          <div>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#102D43]">Polar Intelligence Architecture</h2>
            <p className="text-sm text-[#52677A] mt-1">
              Twenty integrated scientific modules connecting cryospheric ML, stochastic drift physics, and human-centered decision support.
            </p>
          </div>
          <button
            onClick={onStartDemoMission}
            className="px-4 py-2.5 rounded-lg bg-[#0D9488] hover:bg-[#0f766e] text-white text-xs font-semibold transition cursor-pointer inline-flex items-center gap-2 self-start"
          >
            <span>Start Guided Antarctic Demo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Snowflake,
              title: 'Multi-Model Sea-Ice ML',
              desc: 'Evaluates Gradient Boosting, Random Forest, and Linear AR against Persistence & Climatology using chronological validation splits (MAE, RMSE, IIEE).',
            },
            {
              icon: Layers,
              title: 'Monte Carlo Iceberg Drift',
              desc: 'Kinematic ocean/wind drag with Southern Hemisphere Coriolis deflection (-22°) and 50% / 90% stochastic dispersion corridors.',
            },
            {
              icon: ShieldCheck,
              title: 'POLARIS & Lindqvist Physics',
              desc: 'Computes IMO MSC.1/Circ.1519 Risk Index Outcome (RIO) and Lindqvist (1989) level-ice crushing, breaking, and submersion fuel drag.',
            },
            {
              icon: Cpu,
              title: 'CRYOVANTA Copilot',
              desc: 'Grounded scientific assistant citing active observations, model predictions, simulated inputs, assumptions, and missing telemetry.',
            },
          ].map((card) => (
            <article key={card.title} className="glacier-card rounded-xl p-6 space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center text-[#0369A1]">
                <card.icon className="w-5 h-5" />
              </div>
              <h3 className="font-heading font-bold text-base text-[#102D43]">{card.title}</h3>
              <p className="text-xs text-[#52677A] leading-relaxed">{card.desc}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
