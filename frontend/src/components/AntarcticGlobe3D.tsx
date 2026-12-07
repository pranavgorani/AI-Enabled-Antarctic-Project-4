import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Maximize2, Minimize2, Pause, Play, RotateCcw, Crosshair, Ship, Globe2, Map, Zap,
} from 'lucide-react';
import {
  CandidateRoute,
  Iceberg,
  OceanPoint,
  SeaIcePoint,
  Station,
  VesselTelemetry,
  WeatherPoint,
} from '../types/cryovanta';

export interface SelectedEntity {
  kind: 'station' | 'iceberg' | 'vessel';
  title: string;
  subtitle: string;
  details: Record<string, string | number>;
  icebergId?: string;
}

export interface LayerVisibility {
  seaIce: boolean;
  icebergs: boolean;
  trajectories: boolean;
  corridors: boolean;
  vessel: boolean;
  routeRec: boolean;
  routeAlt: boolean;
  wind: boolean;
  currents: boolean;
  stations: boolean;
  graticule: boolean;
}

interface AntarcticGlobe3DProps {
  stations: Station[];
  seaIce: SeaIcePoint[];
  icebergs: Iceberg[];
  routes: Record<string, CandidateRoute>;
  vessel: VesselTelemetry | null;
  weather: WeatherPoint[];
  ocean: OceanPoint[];
  layers: LayerVisibility;
  timelineHour: number;
  isPlaying: boolean;
  performanceMode: boolean;
  onTogglePlay: () => void;
  onSwitchTo2D: () => void;
  onSelectEntity: (entity: SelectedEntity) => void;
}

const EARTH_RADIUS = 5.0;

function latLonToVec3(lat: number, lon: number, radius = EARTH_RADIUS): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

// Accurate simplified Antarctic continental coastline + Antarctic Peninsula + Ross/Ronne ice shelf outline
const ANTARCTIC_COASTLINE_COORDS: [number, number][] = [
  [-69.8, -10], [-70.5, 0], [-70.7, 11.7], [-69.5, 25], [-68.0, 42], [-67.2, 60],
  [-69.4, 76.2], [-66.5, 95], [-66.8, 115], [-67.5, 138], [-71.2, 168], [-77.5, 167],
  [-78.2, 178], [-78.0, -165], [-74.5, -135], [-73.0, -105], [-71.5, -75],
  [-63.3, -58], [-65.5, -62], [-73.0, -61], [-76.0, -45], [-75.5, -26], [-69.8, -10],
];

export const AntarcticGlobe3D: React.FC<AntarcticGlobe3DProps> = ({
  stations,
  seaIce,
  icebergs,
  routes,
  vessel,
  weather,
  ocean,
  layers,
  timelineHour,
  isPlaying,
  performanceMode,
  onTogglePlay,
  onSwitchTo2D,
  onSelectEntity,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [webglSupported, setWebglSupported] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const vesselMeshRef = useRef<THREE.Group | null>(null);
  const bergMeshesRef = useRef<{ group: THREE.Group; baseLat: number; baseLon: number; speed: number; heading: number }[]>([]);
  const pickablesRef = useRef<{ mesh: THREE.Object3D; entity: SelectedEntity }[]>([]);

  const focusAntarctica = () => {
    const cam = cameraRef.current;
    const ctrls = controlsRef.current;
    if (!cam || !ctrls) return;
    const targetPos = latLonToVec3(-68, 15, 12.2);
    cam.position.copy(targetPos);
    ctrls.target.set(0, -2.5, 0);
    ctrls.update();
  };

  const resetCamera = () => {
    const cam = cameraRef.current;
    const ctrls = controlsRef.current;
    if (!cam || !ctrls) return;
    const pos = latLonToVec3(-62, 12, 14.5);
    cam.position.copy(pos);
    ctrls.target.set(0, 0, 0);
    ctrls.update();
  };

  const focusVessel = () => {
    const cam = cameraRef.current;
    const ctrls = controlsRef.current;
    const vMesh = vesselMeshRef.current;
    if (!cam || !ctrls || !vMesh) return;
    const dir = vMesh.position.clone().normalize();
    cam.position.copy(dir.multiplyScalar(EARTH_RADIUS + 3.2));
    ctrls.target.copy(vMesh.position.clone().multiplyScalar(0.65));
    ctrls.update();
  };

  const toggleFullscreen = () => {
    const el = wrapperRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !performanceMode, powerPreference: 'high-performance' });
    } catch {
      setWebglSupported(false);
      return;
    }

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 540;
    renderer.setPixelRatio(performanceMode ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0xeaf4fa, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 120);
    const startCam = latLonToVec3(-64, 12, 13.5);
    camera.position.copy(startCam);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 6.5;
    controls.maxDistance = 24.0;
    controls.target.set(0, -1.5, 0);
    controls.update();
    controlsRef.current = controls;

    // Lighting for light glacier theme
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    dirLight.position.set(10, -8, 12);
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.65);
    rimLight.position.set(-12, 6, -8);
    scene.add(rimLight);

    // 1. Ocean Globe Sphere
    const segs = performanceMode ? 36 : 64;
    const globeGeo = new THREE.SphereGeometry(EARTH_RADIUS, segs, segs);
    const globeMat = new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      roughness: 0.55,
      metalness: 0.12,
    });
    const globe = new THREE.Mesh(globeGeo, globeMat);
    scene.add(globe);

    // Subtle atmospheric halo ring
    const haloGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.028, segs, segs);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.18,
      side: THREE.BackSide,
    });
    scene.add(new THREE.Mesh(haloGeo, haloMat));

    // 2. Antarctic Continental Ice Cap & Coastline Outline
    const antarcticCap = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS + 0.02, 48, 24, 0, Math.PI * 2, THREE.MathUtils.degToRad(160), THREE.MathUtils.degToRad(20)),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 })
    );
    scene.add(antarcticCap);

    // Coastline & Ice Shelf ribbon
    const coastPts = ANTARCTIC_COASTLINE_COORDS.map(([lat, lon]) => latLonToVec3(lat, lon, EARTH_RADIUS + 0.032));
    const coastGeo = new THREE.BufferGeometry().setFromPoints(coastPts);
    const coastLine = new THREE.Line(coastGeo, new THREE.LineBasicMaterial({ color: 0x102d43, linewidth: 2 }));
    scene.add(coastLine);

    // Ice Shelf patches (Ross & Filchner-Ronne)
    [
      { lat: -78.0, lon: 175.0, size: 0.42 },
      { lat: -76.5, lon: -50.0, size: 0.36 },
      { lat: -70.6, lon: 11.5, size: 0.18 },
    ].forEach((shelf) => {
      const mesh = new THREE.Mesh(
        new THREE.CircleGeometry(shelf.size, 18),
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, side: THREE.DoubleSide, roughness: 0.4 })
      );
      const pos = latLonToVec3(shelf.lat, shelf.lon, EARTH_RADIUS + 0.035);
      mesh.position.copy(pos);
      mesh.lookAt(pos.clone().multiplyScalar(2));
      scene.add(mesh);
    });

    // 3. Latitude / Longitude Graticule
    if (layers.graticule) {
      const gridMat = new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28 });
      [-30, -45, -60, -70, -80].forEach((lat) => {
        const pts: THREE.Vector3[] = [];
        for (let lon = -180; lon <= 180; lon += 6) {
          pts.push(latLonToVec3(lat, lon, EARTH_RADIUS + 0.014));
        }
        scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gridMat));
      });
      for (let lon = -180; lon < 180; lon += 30) {
        const pts: THREE.Vector3[] = [];
        for (let lat = -88; lat <= 0; lat += 6) {
          pts.push(latLonToVec3(lat, lon, EARTH_RADIUS + 0.014));
        }
        scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gridMat));
      }
    }

    // 4. Sea-Ice Concentration Overlay (Backend Grid)
    if (layers.seaIce && seaIce.length > 0) {
      const stride = performanceMode ? 4 : 2;
      const dotGeo = new THREE.CircleGeometry(0.065, 8);
      for (let i = 0; i < seaIce.length; i += stride) {
        const pt = seaIce[i];
        if (pt.concentration_pct < 12) continue;
        const c = pt.concentration_pct;
        const color = c > 75 ? 0xffffff : c > 45 ? 0xbae6fd : 0x38bdf8;
        const mat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: Math.min(0.85, 0.25 + (c / 100) * 0.6),
          side: THREE.DoubleSide,
        });
        const m = new THREE.Mesh(dotGeo, mat);
        const pos = latLonToVec3(pt.latitude, pt.longitude, EARTH_RADIUS + 0.025);
        m.position.copy(pos);
        m.lookAt(pos.clone().multiplyScalar(2));
        scene.add(m);
      }
    }

    // 5. Wind & Ocean Current Vector Indicators
    const animatedParticles: { mesh: THREE.Mesh; baseLat: number; baseLon: number; u: number; v: number; phase: number }[] = [];
    if (layers.wind && weather.length > 0) {
      const wStride = performanceMode ? 12 : 6;
      const arrowGeo = new THREE.ConeGeometry(0.032, 0.12, 5);
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0x0d9488 });
      for (let i = 0; i < weather.length; i += wStride) {
        const w = weather[i];
        const m = new THREE.Mesh(arrowGeo, arrowMat);
        const pos = latLonToVec3(w.latitude, w.longitude, EARTH_RADIUS + 0.14);
        m.position.copy(pos);
        m.lookAt(pos.clone().multiplyScalar(2));
        scene.add(m);
        const rad = THREE.MathUtils.degToRad(w.wind_direction_deg || 240);
        animatedParticles.push({
          mesh: m,
          baseLat: w.latitude,
          baseLon: w.longitude,
          u: -Math.sin(rad) * 0.6,
          v: -Math.cos(rad) * 0.3,
          phase: i * 0.4,
        });
      }
    }

    if (layers.currents && ocean.length > 0) {
      const oStride = performanceMode ? 14 : 7;
      const currGeo = new THREE.SphereGeometry(0.03, 6, 6);
      const currMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      for (let i = 0; i < ocean.length; i += oStride) {
        const o = ocean[i];
        const m = new THREE.Mesh(currGeo, currMat);
        const pos = latLonToVec3(o.latitude, o.longitude, EARTH_RADIUS + 0.045);
        m.position.copy(pos);
        scene.add(m);
        const rad = THREE.MathUtils.degToRad(o.current_direction_deg || 90);
        animatedParticles.push({
          mesh: m,
          baseLat: o.latitude,
          baseLon: o.longitude,
          u: Math.sin(rad) * 0.5,
          v: Math.cos(rad) * 0.25,
          phase: i * 0.3,
        });
      }
    }

    pickablesRef.current = [];

    // 6. Research Stations (Maitri, Bharati, International)
    if (layers.stations) {
      stations.forEach((st) => {
        const isIndia = st.country === 'India';
        const markerGroup = new THREE.Group();
        const pin = new THREE.Mesh(
          new THREE.SphereGeometry(isIndia ? 0.09 : 0.065, 12, 12),
          new THREE.MeshStandardMaterial({
            color: isIndia ? 0x0d9488 : 0x0891b2,
            emissive: isIndia ? 0x0d9488 : 0x000000,
            emissiveIntensity: 0.35,
          })
        );
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.11, 0.145, 20),
          new THREE.MeshBasicMaterial({ color: isIndia ? 0xd97706 : 0xffffff, side: THREE.DoubleSide })
        );
        markerGroup.add(pin, ring);
        const pos = latLonToVec3(st.latitude, st.longitude, EARTH_RADIUS + 0.08);
        markerGroup.position.copy(pos);
        markerGroup.lookAt(pos.clone().multiplyScalar(2));
        scene.add(markerGroup);

        pickablesRef.current.push({
          mesh: pin,
          entity: {
            kind: 'station',
            title: st.name,
            subtitle: `${st.country} • ${st.operator}`,
            details: {
              Latitude: `${st.latitude.toFixed(3)}°S`,
              Longitude: `${st.longitude.toFixed(3)}°E`,
              Elevation: `${st.elevation_m} m`,
              Type: st.type,
              Status: st.status,
            },
          },
        });
      });
    }

    // 7. Candidate Routes (Backend A* Results)
    const routePalette: Record<string, number> = {
      recommended: 0x0891b2,
      fastest: 0xd97706,
      fuel_efficient: 0x059669,
      alternative: 0x6366f1,
    };

    Object.entries(routes).forEach(([key, route]) => {
      if (!route?.waypoints?.length) return;
      if (key === 'recommended' && !layers.routeRec) return;
      if (key !== 'recommended' && !layers.routeAlt) return;

      const pts = route.waypoints.map((wp) => latLonToVec3(wp.latitude, wp.longitude, EARTH_RADIUS + (key === 'recommended' ? 0.065 : 0.05)));
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, Math.max(16, pts.length * 4), key === 'recommended' ? 0.032 : 0.018, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: routePalette[key] || 0x0891b2,
        transparent: key !== 'recommended',
        opacity: key === 'recommended' ? 1 : 0.72,
      });
      scene.add(new THREE.Mesh(tubeGeo, tubeMat));
    });

    // 8. 3D Icebergs + Forecast Trajectories + Probability Corridors
    bergMeshesRef.current = [];
    if (layers.icebergs) {
      icebergs.forEach((ib) => {
        const bergGroup = new THREE.Group();
        const isPrimary = ib.id === 'ICE-042';
        const bergMesh = new THREE.Mesh(
          new THREE.ConeGeometry(isPrimary ? 0.11 : 0.08, isPrimary ? 0.16 : 0.11, 5),
          new THREE.MeshStandardMaterial({
            color: isPrimary ? 0xdc2626 : 0xf59e0b,
            roughness: 0.35,
            flatShading: true,
          })
        );
        bergMesh.rotation.x = Math.PI / 2;
        bergGroup.add(bergMesh);

        const pos = latLonToVec3(ib.latitude, ib.longitude, EARTH_RADIUS + 0.08);
        bergGroup.position.copy(pos);
        bergGroup.lookAt(pos.clone().multiplyScalar(2));
        scene.add(bergGroup);
        bergMeshesRef.current.push({
          group: bergGroup,
          baseLat: ib.latitude,
          baseLon: ib.longitude,
          speed: ib.velocity_knots || 1.0,
          heading: ib.direction_deg || 270,
        });

        pickablesRef.current.push({
          mesh: bergMesh,
          entity: {
            kind: 'iceberg',
            title: `${ib.id} — ${ib.name}`,
            subtitle: `${ib.size_category} (${ib.hazard_level})`,
            icebergId: ib.id,
            details: {
              Position: `${ib.latitude.toFixed(2)}°S, ${ib.longitude.toFixed(2)}°E`,
              Dimensions: `${ib.length_m}m × ${ib.width_m}m`,
              Drift: `${ib.velocity_knots} kts @ ${ib.direction_deg}°`,
              'Hazard Score': `${ib.hazard_score}/100`,
              Confidence: `${Math.round(ib.confidence * 100)}%`,
            },
          },
        });

        if (layers.trajectories) {
          const rad = THREE.MathUtils.degToRad(ib.direction_deg || 270);
          const trajPts: THREE.Vector3[] = [];
          for (let h = 0; h <= 72; h += 12) {
            const dLat = (Math.cos(rad) * (ib.velocity_knots || 1.0) * h) / 60;
            const dLon = (Math.sin(rad) * (ib.velocity_knots || 1.0) * h) / (60 * Math.max(0.2, Math.cos(THREE.MathUtils.degToRad(ib.latitude))));
            trajPts.push(latLonToVec3(ib.latitude + dLat, ib.longitude + dLon, EARTH_RADIUS + 0.055));
          }
          const tLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(trajPts),
            new THREE.LineBasicMaterial({ color: isPrimary ? 0xdc2626 : 0xd97706 })
          );
          scene.add(tLine);

          if (layers.corridors && isPrimary) {
            const endPt = trajPts[trajPts.length - 1];
            const corridorRing = new THREE.Mesh(
              new THREE.RingGeometry(0.14, 0.24, 24),
              new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
            );
            corridorRing.position.copy(endPt);
            corridorRing.lookAt(endPt.clone().multiplyScalar(2));
            scene.add(corridorRing);
          }
        }
      });
    }

    // 9. Moving 3D Research Vessel on Recommended Route
    if (layers.vessel) {
      const shipGroup = new THREE.Group();
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.18, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x102d43 })
      );
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.07, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xffffff })
      );
      cabin.position.z = 0.04;
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x0d9488 })
      );
      beacon.position.z = 0.09;
      shipGroup.add(hull, cabin, beacon);

      const recWps = routes.recommended?.waypoints || [];
      const initLat = vessel?.latitude ?? recWps[0]?.latitude ?? -61.0;
      const initLon = vessel?.longitude ?? recWps[0]?.longitude ?? 10.65;
      const vPos = latLonToVec3(initLat, initLon, EARTH_RADIUS + 0.09);
      shipGroup.position.copy(vPos);
      shipGroup.lookAt(vPos.clone().multiplyScalar(2));
      scene.add(shipGroup);
      vesselMeshRef.current = shipGroup;

      pickablesRef.current.push({
        mesh: hull,
        entity: {
          kind: 'vessel',
          title: vessel?.name || 'RV Bharati Explorer',
          subtitle: `SIMULATED VESSEL TELEMETRY • ${vessel?.ice_class || 'PC4'}`,
          details: {
            Status: vessel?.telemetry_status || 'SIMULATED VESSEL TELEMETRY',
            Speed: `${vessel?.speed_knots ?? 12.0} kts`,
            Heading: `${vessel?.heading_deg ?? 178}°`,
            Fuel: `${vessel?.fuel_remaining_mt ?? 2180} MT`,
            Destination: vessel?.destination || 'Maitri Research Station',
          },
        },
      });
    }

    // Raycasting click handler for inspecting 3D objects
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const targets = pickablesRef.current.map((p) => p.mesh);
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const found = pickablesRef.current.find((p) => p.mesh === hitObj);
        if (found) onSelectEntity(found.entity);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    // Offscreen visibility pause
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
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    const clock = new THREE.Clock();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (!isVisible) return;

      const t = isPlaying && !reduced ? clock.getElapsedTime() : 0;

      // Animate wind & ocean vectors slightly
      if (isPlaying && !reduced) {
        animatedParticles.forEach((p) => {
          const offset = ((t * 0.45 + p.phase) % 2.0) - 1.0;
          const pos = latLonToVec3(p.baseLat + p.v * offset, p.baseLon + p.u * offset, EARTH_RADIUS + 0.09);
          p.mesh.position.copy(pos);
          p.mesh.lookAt(pos.clone().multiplyScalar(2));
        });
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      globeGeo.dispose();
      globeMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      coastGeo.dispose();
      renderer.dispose();
    };
  }, [stations, seaIce, icebergs, routes, vessel, weather, ocean, layers, isPlaying, performanceMode, onSelectEntity]);

  // Synchronize vessel & icebergs smoothly with Timeline Hour (0h - 72h) without rebuilding entire Three.js scene!
  useEffect(() => {
    const frac = Math.max(0, Math.min(1, timelineHour / 72));
    const recWps = routes.recommended?.waypoints || [];
    if (vesselMeshRef.current && recWps.length >= 2) {
      const idxFloat = frac * (recWps.length - 1);
      const i0 = Math.floor(idxFloat);
      const i1 = Math.min(recWps.length - 1, i0 + 1);
      const alpha = idxFloat - i0;
      const lat = recWps[i0].latitude + (recWps[i1].latitude - recWps[i0].latitude) * alpha;
      const lon = recWps[i0].longitude + (recWps[i1].longitude - recWps[i0].longitude) * alpha;
      const pos = latLonToVec3(lat, lon, EARTH_RADIUS + 0.09);
      vesselMeshRef.current.position.copy(pos);
      vesselMeshRef.current.lookAt(pos.clone().multiplyScalar(2));
    }

    bergMeshesRef.current.forEach((b) => {
      const rad = THREE.MathUtils.degToRad(b.heading);
      const dLat = (Math.cos(rad) * b.speed * timelineHour) / 60;
      const dLon = (Math.sin(rad) * b.speed * timelineHour) / (60 * Math.max(0.2, Math.cos(THREE.MathUtils.degToRad(b.baseLat))));
      const pos = latLonToVec3(b.baseLat + dLat, b.baseLon + dLon, EARTH_RADIUS + 0.08);
      b.group.position.copy(pos);
      b.group.lookAt(pos.clone().multiplyScalar(2));
      b.group.rotateZ(timelineHour * 0.05);
    });
  }, [timelineHour, routes]);

  if (!webglSupported) {
    return (
      <div className="glacier-card rounded-2xl p-8 text-center space-y-3">
        <Globe2 className="w-10 h-10 text-[#0891B2] mx-auto" />
        <h3 className="font-heading font-bold text-base text-[#102D43]">WebGL Unavailable — 2D Polar Fallback Ready</h3>
        <p className="text-xs text-[#52677A] max-w-md mx-auto">
          Hardware 3D acceleration is disabled or unsupported in this browser session. Switch to the interactive 2D Leaflet cartographic view.
        </p>
        <button
          onClick={onSwitchTo2D}
          className="px-4 py-2 rounded-lg bg-[#0891B2] text-white text-xs font-semibold cursor-pointer"
        >
          Switch to 2D Map View
        </button>
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className="glacier-card rounded-2xl overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="px-4 py-2.5 bg-white border-b border-[#DCE8EF] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Globe2 className="w-4 h-4 text-[#0891B2]" />
          <span className="font-heading font-bold text-[#102D43]">3D Antarctic Digital Twin</span>
          <span className="hidden sm:inline font-mono-data text-[10px] px-2 py-0.5 rounded bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD]">
            Click stations, icebergs or vessel to inspect
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={focusAntarctica}
            className="px-2.5 py-1.5 rounded-lg bg-[#F7FAFC] hover:bg-[#E0F2FE] border border-[#DCE8EF] text-[#102D43] font-medium inline-flex items-center gap-1 cursor-pointer"
            title="Focus on Antarctica"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#0891B2]" />
            <span className="hidden md:inline">Antarctica</span>
          </button>
          <button
            onClick={focusVessel}
            className="px-2.5 py-1.5 rounded-lg bg-[#F7FAFC] hover:bg-[#E0F2FE] border border-[#DCE8EF] text-[#102D43] font-medium inline-flex items-center gap-1 cursor-pointer"
            title="Focus on Research Vessel"
          >
            <Ship className="w-3.5 h-3.5 text-[#0D9488]" />
            <span className="hidden md:inline">Vessel</span>
          </button>
          <button
            onClick={resetCamera}
            className="px-2.5 py-1.5 rounded-lg bg-[#F7FAFC] hover:bg-[#E0F2FE] border border-[#DCE8EF] text-[#52677A] hover:text-[#102D43] inline-flex items-center gap-1 cursor-pointer"
            title="Reset Camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onTogglePlay}
            className="px-2.5 py-1.5 rounded-lg bg-[#F7FAFC] hover:bg-[#E0F2FE] border border-[#DCE8EF] text-[#102D43] inline-flex items-center gap-1 cursor-pointer"
            title={isPlaying ? 'Pause Animation' : 'Play Animation'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 text-[#D97706]" /> : <Play className="w-3.5 h-3.5 text-[#059669]" />}
          </button>
          <button
            onClick={onSwitchTo2D}
            className="px-2.5 py-1.5 rounded-lg bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-[#BAE6FD] text-[#0369A1] font-semibold inline-flex items-center gap-1 cursor-pointer"
            title="Switch to 2D Leaflet Map"
          >
            <Map className="w-3.5 h-3.5" />
            <span>2D Mode</span>
          </button>
          <button
            onClick={toggleFullscreen}
            className="px-2.5 py-1.5 rounded-lg bg-[#F7FAFC] hover:bg-[#E0F2FE] border border-[#DCE8EF] text-[#52677A] cursor-pointer"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 3D Canvas */}
      <div className="relative flex-1">
        <div
          ref={containerRef}
          className="w-full h-[420px] sm:h-[520px]"
          aria-label="Interactive 3D Antarctic Globe"
        />
        {performanceMode && (
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-white/90 border border-[#DCE8EF] text-[10px] font-mono-data text-[#0369A1] inline-flex items-center gap-1">
            <Zap className="w-3 h-3" /> Performance Mode
          </div>
        )}
      </div>
    </div>
  );
};
