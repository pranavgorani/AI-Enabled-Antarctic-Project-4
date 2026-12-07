import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Globe2, Map } from 'lucide-react';
import {
  CandidateRoute,
  Iceberg,
  OceanPoint,
  SeaIcePoint,
  Station,
  VesselTelemetry,
  WeatherPoint,
} from '../types/cryovanta';
import { LayerVisibility, SelectedEntity } from './AntarcticGlobe3D';

interface AntarcticMap2DProps {
  stations: Station[];
  seaIce: SeaIcePoint[];
  icebergs: Iceberg[];
  routes: Record<string, CandidateRoute>;
  vessel: VesselTelemetry | null;
  weather: WeatherPoint[];
  ocean: OceanPoint[];
  layers: LayerVisibility;
  timelineHour: number;
  onSwitchTo3D: () => void;
  onSelectEntity: (entity: SelectedEntity) => void;
}

export const AntarcticMap2D: React.FC<AntarcticMap2DProps> = ({
  stations,
  seaIce,
  icebergs,
  routes,
  vessel,
  weather,
  ocean,
  layers,
  timelineHour,
  onSwitchTo3D,
  onSelectEntity,
}) => {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const el = mapElRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [-65.5, 11.5],
      zoom: 4,
      minZoom: 2,
      maxZoom: 10,
      attributionControl: false,
    });

    // Light glacier CartoDB Positron tile layer with graceful offline fallback
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      maxZoom: 18,
    }).addTo(map);

    mapRef.current = map;
    groupRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      groupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const g = groupRef.current;
    const map = mapRef.current;
    if (!g || !map) return;
    g.clearLayers();

    // Sea-ice grid circles
    if (layers.seaIce) {
      seaIce.filter((_, idx) => idx % 2 === 0).forEach((pt) => {
        const c = pt.concentration_pct;
        if (c < 10) return;
        const color = c > 75 ? '#102D43' : c > 45 ? '#0369A1' : '#0891B2';
        L.circleMarker([pt.latitude, pt.longitude], {
          radius: 4,
          color,
          fillColor: color,
          fillOpacity: Math.min(0.55, 0.15 + (c / 100) * 0.4),
          weight: 0,
        })
          .bindTooltip(`Sea Ice: ${c.toFixed(1)}% (${pt.category})`)
          .addTo(g);
      });
    }

    // Wind & Ocean vector markers
    if (layers.wind) {
      weather.filter((_, i) => i % 6 === 0).forEach((w) => {
        L.circleMarker([w.latitude, w.longitude], {
          radius: 3.5,
          color: '#0D9488',
          fillColor: '#0D9488',
          fillOpacity: 0.7,
          weight: 1,
        })
          .bindTooltip(`Wind: ${w.wind_speed_knots} kts @ ${w.wind_direction_deg}° | Air: ${w.air_temp_c}°C`)
          .addTo(g);
      });
    }

    if (layers.currents) {
      ocean.filter((_, i) => i % 8 === 0).forEach((o) => {
        L.circleMarker([o.latitude, o.longitude], {
          radius: 3,
          color: '#0369A1',
          fillColor: '#BAE6FD',
          fillOpacity: 0.85,
          weight: 1.5,
        })
          .bindTooltip(`Current: ${o.current_speed_knots} kts @ ${o.current_direction_deg}° | SST: ${o.sea_surface_temp_c}°C`)
          .addTo(g);
      });
    }

    // Routes
    const routeColors: Record<string, string> = {
      recommended: '#0891B2',
      fastest: '#D97706',
      fuel_efficient: '#059669',
      alternative: '#6366F1',
    };

    Object.entries(routes).forEach(([key, r]) => {
      if (!r?.waypoints?.length) return;
      if (key === 'recommended' && !layers.routeRec) return;
      if (key !== 'recommended' && !layers.routeAlt) return;

      const latlngs = r.waypoints.map((wp) => [wp.latitude, wp.longitude] as [number, number]);
      L.polyline(latlngs, {
        color: routeColors[key] || '#0891B2',
        weight: key === 'recommended' ? 4 : 2.5,
        dashArray: key === 'recommended' ? undefined : '6, 5',
        opacity: key === 'recommended' ? 0.95 : 0.78,
      })
        .bindTooltip(`${r.route_name}: ${r.total_distance_nm} NM | Risk ${r.average_risk_score}/100`)
        .addTo(g);
    });

    // Stations
    if (layers.stations) {
      stations.forEach((st) => {
        const isIndia = st.country === 'India';
        const marker = L.circleMarker([st.latitude, st.longitude], {
          radius: isIndia ? 8 : 6,
          color: '#FFFFFF',
          fillColor: isIndia ? '#0D9488' : '#0369A1',
          fillOpacity: 0.95,
          weight: 2,
        }).addTo(g);

        marker.on('click', () =>
          onSelectEntity({
            kind: 'station',
            title: st.name,
            subtitle: `${st.country} • ${st.operator}`,
            details: {
              Latitude: `${st.latitude.toFixed(3)}°S`,
              Longitude: `${st.longitude.toFixed(3)}°E`,
              Elevation: `${st.elevation_m} m`,
              Status: st.status,
            },
          })
        );
        marker.bindTooltip(`${st.name} (${st.country})`);
      });
    }

    // Icebergs + Drift Trajectories
    if (layers.icebergs) {
      icebergs.forEach((ib) => {
        const rad = (ib.direction_deg * Math.PI) / 180;
        const dLat = (Math.cos(rad) * ib.velocity_knots * timelineHour) / 60;
        const dLon = (Math.sin(rad) * ib.velocity_knots * timelineHour) / (60 * Math.max(0.2, Math.cos((ib.latitude * Math.PI) / 180)));
        const curLat = ib.latitude + dLat;
        const curLon = ib.longitude + dLon;

        const isPrimary = ib.id === 'ICE-042';
        const m = L.circleMarker([curLat, curLon], {
          radius: isPrimary ? 8 : 6,
          color: '#FFFFFF',
          fillColor: isPrimary ? '#DC2626' : '#D97706',
          fillOpacity: 0.92,
          weight: 2,
        }).addTo(g);

        m.on('click', () =>
          onSelectEntity({
            kind: 'iceberg',
            title: `${ib.id} — ${ib.name}`,
            subtitle: `${ib.size_category} (${ib.hazard_level})`,
            icebergId: ib.id,
            details: {
              Position: `${curLat.toFixed(2)}°S, ${curLon.toFixed(2)}°E`,
              Dimensions: `${ib.length_m}m × ${ib.width_m}m`,
              Drift: `${ib.velocity_knots} kts @ ${ib.direction_deg}°`,
              'Hazard Score': `${ib.hazard_score}/100`,
            },
          })
        );
        m.bindTooltip(`${ib.id}: ${ib.velocity_knots} kts @ ${ib.direction_deg}°`);

        if (layers.trajectories) {
          const pts: [number, number][] = [];
          for (let h = 0; h <= 72; h += 12) {
            const pLat = ib.latitude + (Math.cos(rad) * ib.velocity_knots * h) / 60;
            const pLon = ib.longitude + (Math.sin(rad) * ib.velocity_knots * h) / (60 * Math.max(0.2, Math.cos((ib.latitude * Math.PI) / 180)));
            pts.push([pLat, pLon]);
          }
          L.polyline(pts, {
            color: isPrimary ? '#DC2626' : '#D97706',
            weight: 2,
            dashArray: '4, 4',
          }).addTo(g);
        }
      });
    }

    // Vessel Position synced to timeline
    if (layers.vessel) {
      const recWps = routes.recommended?.waypoints || [];
      let vLat = vessel?.latitude ?? -61.0;
      let vLon = vessel?.longitude ?? 10.65;
      if (recWps.length >= 2) {
        const frac = Math.max(0, Math.min(1, timelineHour / 72));
        const idxFloat = frac * (recWps.length - 1);
        const i0 = Math.floor(idxFloat);
        const i1 = Math.min(recWps.length - 1, i0 + 1);
        const alpha = idxFloat - i0;
        vLat = recWps[i0].latitude + (recWps[i1].latitude - recWps[i0].latitude) * alpha;
        vLon = recWps[i0].longitude + (recWps[i1].longitude - recWps[i0].longitude) * alpha;
      }

      const vm = L.circleMarker([vLat, vLon], {
        radius: 8,
        color: '#FFFFFF',
        fillColor: '#102D43',
        fillOpacity: 1,
        weight: 2.5,
      }).addTo(g);

      vm.on('click', () =>
        onSelectEntity({
          kind: 'vessel',
          title: vessel?.name || 'RV Bharati Explorer',
          subtitle: 'SIMULATED VESSEL TELEMETRY',
          details: {
            Position: `${vLat.toFixed(2)}°S, ${vLon.toFixed(2)}°E`,
            'Ice Class': vessel?.ice_class || 'PC4',
            Speed: `${vessel?.speed_knots ?? 12.0} kts`,
            Heading: `${vessel?.heading_deg ?? 178}°`,
          },
        })
      );
      vm.bindTooltip(`${vessel?.name || 'RV Bharati Explorer'} (Simulated Telemetry)`);
    }
  }, [stations, seaIce, icebergs, routes, vessel, weather, ocean, layers, timelineHour, onSelectEntity]);

  return (
    <div className="glacier-card rounded-2xl overflow-hidden flex flex-col">
      <div className="px-4 py-2.5 bg-white border-b border-[#DCE8EF] flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Map className="w-4 h-4 text-[#0891B2]" />
          <span className="font-heading font-bold text-[#102D43]">2D Antarctic Cartography (Leaflet)</span>
        </div>
        <button
          onClick={onSwitchTo3D}
          className="px-2.5 py-1.5 rounded-lg bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-[#BAE6FD] text-[#0369A1] font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <Globe2 className="w-3.5 h-3.5" />
          <span>3D Globe Mode</span>
        </button>
      </div>
      <div ref={mapElRef} className="w-full h-[420px] sm:h-[520px]" aria-label="2D Antarctic Navigation Map" />
    </div>
  );
};
