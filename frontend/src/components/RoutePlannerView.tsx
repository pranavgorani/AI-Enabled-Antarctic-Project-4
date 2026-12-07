import React, { useMemo, useState } from 'react';
import { Compass, Download, AlertOctagon, CheckCircle2, Info } from 'lucide-react';
import { apiFetch } from '../services/api';
import { CandidateRoute } from '../types/cryovanta';
import { ScientificChart } from './Charts';

interface RoutePlannerViewProps {
  routes: Record<string, CandidateRoute>;
  onRoutesUpdated: (newRoutes: Record<string, CandidateRoute>) => void;
}

interface OptimizeApiResponse {
  success: boolean;
  feasible?: boolean;
  status?: string;
  reason?: string;
  forecast_coverage_pct?: number;
  constraint_violations?: string[];
  data_limitations?: string[];
  recommended?: CandidateRoute;
  fastest?: CandidateRoute;
  fuel_efficient?: CandidateRoute;
  alternative?: CandidateRoute;
}

export const RoutePlannerView: React.FC<RoutePlannerViewProps> = ({ routes, onRoutesUpdated }) => {
  const [startLat, setStartLat] = useState(-58.5);
  const [startLon, setStartLon] = useState(10.5);
  const [destLat, setDestLat] = useState(-70.767);
  const [destLon, setDestLon] = useState(11.731);
  const [departureDate, setDepartureDate] = useState('2026-12-08T06:00');
  const [iceClass, setIceClass] = useState('PC4');
  const [speed, setSpeed] = useState(12.0);
  const [fuelCapacity, setFuelCapacity] = useState(2500);
  const [wRisk, setWRisk] = useState(55);
  const [wFuel, setWFuel] = useState(25);
  const [wDist, setWDist] = useState(20);
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [metaInfo, setMetaInfo] = useState<{
    coverage: number;
    violations: string[];
    limitations: string[];
  }>({
    coverage: 100,
    violations: [],
    limitations: ['Advisory research prototype only; not certified for sole navigation.'],
  });
  const [activeKey, setActiveKey] = useState<'recommended' | 'fastest' | 'fuel_efficient' | 'alternative'>('recommended');

  const runOptimize = async () => {
    setLoading(true);
    setErrorBanner(null);
    const totalW = Math.max(1, wRisk + wFuel + wDist);
    try {
      const { data } = await apiFetch<OptimizeApiResponse>('/api/routes/optimize', {
        method: 'POST',
        body: JSON.stringify({
          start: { lat: startLat, lon: startLon },
          destination: { lat: destLat, lon: destLon },
          vessel: { ice_class: iceClass, speed },
          fuel_capacity_mt: fuelCapacity,
          weight_risk: wRisk / totalW,
          weight_fuel: wFuel / totalW,
          weight_distance: wDist / totalW,
        }),
      });

      if (data.feasible === false || data.status === 'NO FEASIBLE ROUTE') {
        setErrorBanner(`NO FEASIBLE ROUTE: ${data.reason || 'Requested coordinates violate land mask or fuel limits.'}`);
      } else if (data.recommended && data.fastest && data.fuel_efficient && data.alternative) {
        onRoutesUpdated({
          recommended: data.recommended,
          fastest: data.fastest,
          fuel_efficient: data.fuel_efficient,
          alternative: data.alternative,
        });
        setMetaInfo({
          coverage: data.forecast_coverage_pct ?? 100,
          violations: data.constraint_violations || [],
          limitations: data.data_limitations || [],
        });
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Route optimization request failed.');
    } finally {
      setLoading(false);
    }
  };

  const routeList = useMemo(() => {
    return (['recommended', 'fastest', 'fuel_efficient', 'alternative'] as const)
      .map((k) => ({ key: k, data: routes[k] }))
      .filter((item) => Boolean(item.data));
  }, [routes]);

  const paretoConfig = useMemo(() => ({
    type: 'scatter' as const,
    data: {
      datasets: routeList.map((item, idx) => ({
        label: item.data.route_name,
        data: [{ x: item.data.estimated_fuel_mt, y: item.data.average_risk_score }],
        backgroundColor: ['#0891B2', '#D97706', '#059669', '#6366F1'][idx],
        pointRadius: 9,
        pointHoverRadius: 11,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { title: { display: true, text: 'Fuel Consumption (MT MGO)', color: '#52677A' }, grid: { color: '#E2EDF3' } },
        y: { title: { display: true, text: 'Model Risk Score (0-100)', color: '#52677A' }, min: 0, max: 100, grid: { color: '#E2EDF3' } },
      },
      plugins: { legend: { position: 'bottom' as const } },
    },
  }), [routeList]);

  const selectedRoute = routes[activeKey] || routes.recommended;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Controls Form */}
        <div className="lg:col-span-4 glacier-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#DCE8EF] pb-3">
            <h3 className="font-heading font-bold text-sm text-[#102D43]">Mission &amp; Vessel Parameters</h3>
            <span className="text-[11px] font-mono-data text-[#0891B2]">4D Time-Dependent A*</span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-[#102D43] block mb-1">Origin (Lat, Lon)</label>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" step="0.1" value={startLat} onChange={(e) => setStartLat(parseFloat(e.target.value) || 0)} className="p-2 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC] font-mono-data" aria-label="Start Latitude" />
                <input type="number" step="0.1" value={startLon} onChange={(e) => setStartLon(parseFloat(e.target.value) || 0)} className="p-2 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC] font-mono-data" aria-label="Start Longitude" />
              </div>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                <button onClick={() => { setStartLat(-58.5); setStartLon(10.5); }} className="px-2 py-1 rounded bg-[#E0F2FE] text-[#0369A1] text-[11px] font-medium cursor-pointer">Gateway (-58.5°, 10.5°)</button>
                <button onClick={() => { setStartLat(-54.8); setStartLon(169.0); }} className="px-2 py-1 rounded bg-[#F7FAFC] border border-[#DCE8EF] text-[#52677A] text-[11px] cursor-pointer">Macquarie (-54.8°, 169°)</button>
              </div>
            </div>

            <div>
              <label className="font-semibold text-[#102D43] block mb-1">Destination (Lat, Lon)</label>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" step="0.1" value={destLat} onChange={(e) => setDestLat(parseFloat(e.target.value) || 0)} className="p-2 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC] font-mono-data" aria-label="Destination Latitude" />
                <input type="number" step="0.1" value={destLon} onChange={(e) => setDestLon(parseFloat(e.target.value) || 0)} className="p-2 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC] font-mono-data" aria-label="Destination Longitude" />
              </div>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                <button onClick={() => { setDestLat(-70.767); setDestLon(11.731); }} className="px-2 py-1 rounded bg-[#E0F2FE] text-[#0369A1] text-[11px] font-medium cursor-pointer">Maitri (India)</button>
                <button onClick={() => { setDestLat(-69.407); setDestLon(76.195); }} className="px-2 py-1 rounded bg-[#E0F2FE] text-[#0369A1] text-[11px] font-medium cursor-pointer">Bharati (India)</button>
                <button onClick={() => { setDestLat(-82.0); setDestLon(15.0); }} className="px-2 py-1 rounded bg-red-50 border border-red-200 text-[#DC2626] text-[11px] cursor-pointer">Inland Land Test</button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-semibold text-[#102D43] block mb-1">Departure UTC</label>
                <input type="datetime-local" value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} className="w-full p-2 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC] font-mono-data text-[11px]" />
              </div>
              <div>
                <label className="font-semibold text-[#102D43] block mb-1">Fuel Cap (MT)</label>
                <input type="number" value={fuelCapacity} onChange={(e) => setFuelCapacity(parseFloat(e.target.value) || 0)} className="w-full p-2 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC] font-mono-data" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-semibold text-[#102D43] block mb-1">Polar Ice Class</label>
                <select value={iceClass} onChange={(e) => setIceClass(e.target.value)} className="w-full p-2 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC] font-mono-data">
                  {['PC1', 'PC2', 'PC3', 'PC4', 'PC5', 'PC6', 'PC7'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-[#102D43] block mb-1">Speed: {speed} kts</label>
                <input type="range" min={6} max={18} step={0.5} value={speed} onChange={(e) => setSpeed(parseFloat(e.target.value))} className="w-full accent-[#0891B2] mt-2" />
              </div>
            </div>

            <div className="pt-2 border-t border-[#DCE8EF] space-y-2">
              <div className="font-semibold text-[#102D43]">Optimization Weights</div>
              <div>
                <div className="flex justify-between text-[11px]"><span>Risk Priority</span><span className="font-mono-data">{wRisk}%</span></div>
                <input type="range" min={10} max={80} value={wRisk} onChange={(e) => setWRisk(parseInt(e.target.value, 10))} className="w-full accent-[#0891B2]" />
              </div>
              <div>
                <div className="flex justify-between text-[11px]"><span>Fuel Efficiency</span><span className="font-mono-data">{wFuel}%</span></div>
                <input type="range" min={10} max={80} value={wFuel} onChange={(e) => setWFuel(parseInt(e.target.value, 10))} className="w-full accent-[#0D9488]" />
              </div>
              <div>
                <div className="flex justify-between text-[11px]"><span>Distance / Speed</span><span className="font-mono-data">{wDist}%</span></div>
                <input type="range" min={10} max={80} value={wDist} onChange={(e) => setWDist(parseInt(e.target.value, 10))} className="w-full accent-[#0369A1]" />
              </div>
            </div>

            <button
              onClick={runOptimize}
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#0891B2] hover:bg-[#0369A1] text-white font-semibold text-xs inline-flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
            >
              <Compass className="w-4 h-4" />
              <span>{loading ? 'Optimizing Antarctic Grid...' : 'Calculate Candidate Routes'}</span>
            </button>

            <div className="pt-2 border-t border-[#DCE8EF] flex gap-2">
              <a
                href={`/api/routing/export/rtz?route_type=${activeKey}`}
                download
                className="flex-1 py-2 px-3 rounded-lg border border-[#DCE8EF] hover:bg-[#E0F2FE] text-center font-mono-data text-[11px] font-semibold text-[#0369A1] inline-flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> RTZ (Proto)
              </a>
              <a
                href={`/api/routing/export/gpx?route_type=${activeKey}`}
                download
                className="flex-1 py-2 px-3 rounded-lg border border-[#DCE8EF] hover:bg-[#E0F2FE] text-center font-mono-data text-[11px] font-semibold text-[#0369A1] inline-flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> GPX (Proto)
              </a>
            </div>
            <p className="text-[10px] text-[#52677A]">Research prototype route exports — not certified ECDIS navigation files.</p>
          </div>
        </div>

        {/* Route Comparison & Pareto */}
        <div className="lg:col-span-8 space-y-5">
          {errorBanner && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-xs text-red-900 flex items-start gap-2.5" role="alert">
              <AlertOctagon className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">{errorBanner}</div>
                <div className="mt-1 text-red-700">CRYOVANTA AI never generates artificial routes across continental land, grounded ice shelves, or infeasible fuel bounds.</div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {routeList.map(({ key, data }) => (
              <button
                key={key}
                onClick={() => setActiveKey(key)}
                className={`text-left p-4 rounded-xl border transition cursor-pointer ${
                  activeKey === key
                    ? 'bg-[#E0F2FE]/60 border-[#0891B2] shadow-sm'
                    : 'bg-white border-[#DCE8EF] hover:border-[#BAE6FD]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-heading font-bold text-sm text-[#102D43]">{data.route_name}</span>
                  {key === 'recommended' && (
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#059669] border border-emerald-200 text-[10px] font-bold">
                      RECOMMENDED
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#52677A] mb-3">{data.explanation}</p>
                <div className="grid grid-cols-4 gap-2 font-mono-data text-xs">
                  <div><span className="block text-[10px] text-[#52677A]">Dist</span><strong>{data.total_distance_nm} nm</strong></div>
                  <div><span className="block text-[10px] text-[#52677A]">ETA</span><strong className="text-[#0891B2]">{data.estimated_duration_hours}h</strong></div>
                  <div><span className="block text-[10px] text-[#52677A]">Fuel</span><strong className="text-[#059669]">{data.estimated_fuel_mt} MT</strong></div>
                  <div><span className="block text-[10px] text-[#52677A]">Risk</span><strong className="text-[#D97706]">{data.average_risk_score}/100</strong></div>
                </div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="glacier-card rounded-2xl p-4 space-y-2">
              <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-[#102D43]">
                Pareto Frontier (Fuel vs Risk)
              </h4>
              <ScientificChart config={paretoConfig} heightClass="h-56" ariaLabel="Pareto comparison chart of candidate routes" />
            </div>

            <div className="glacier-card rounded-2xl p-4 space-y-3 text-xs">
              <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-[#102D43]">
                Coverage, Constraints &amp; Limitations
              </h4>
              <div className="flex justify-between p-2.5 rounded-lg bg-[#F7FAFC] border border-[#DCE8EF]">
                <span className="text-[#52677A]">72h Forecast Coverage:</span>
                <span className="font-mono-data font-bold text-[#0369A1]">{metaInfo.coverage}%</span>
              </div>
              {metaInfo.violations.length === 0 ? (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[#059669] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>No fuel capacity or polar class constraint violations detected.</span>
                </div>
              ) : (
                metaInfo.violations.map((v) => (
                  <div key={v} className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">{v}</div>
                ))
              )}
              <div className="space-y-1 text-[11px] text-[#52677A]">
                {metaInfo.limitations.map((lim) => (
                  <div key={lim} className="flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 text-[#0891B2] shrink-0 mt-0.5" />
                    <span>{lim}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Waypoint Table */}
          {selectedRoute && (
            <div className="glacier-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-[#102D43]">
                  Waypoints — {selectedRoute.route_name}
                </h4>
                <span className="font-mono-data text-[11px] text-[#52677A]">{selectedRoute.waypoints.length} Geodesic Nodes</span>
              </div>
              <div className="overflow-x-auto max-h-56">
                <table className="w-full text-left text-xs font-mono-data">
                  <thead className="bg-[#F7FAFC] text-[#52677A] border-b border-[#DCE8EF] sticky top-0">
                    <tr>
                      <th className="p-2">Seq</th>
                      <th className="p-2">Lat</th>
                      <th className="p-2">Lon</th>
                      <th className="p-2">Sea Ice %</th>
                      <th className="p-2">Risk</th>
                      <th className="p-2">Cum NM</th>
                      <th className="p-2">ETA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE8EF]">
                    {selectedRoute.waypoints.map((wp) => (
                      <tr key={`${wp.seq}-${wp.node_id}`}>
                        <td className="p-2 font-bold text-[#0369A1]">WP{String(wp.seq).padStart(2, '0')}</td>
                        <td className="p-2">{wp.latitude.toFixed(3)}°</td>
                        <td className="p-2">{wp.longitude.toFixed(3)}°</td>
                        <td className="p-2">{wp.ice_concentration_pct}%</td>
                        <td className="p-2">{wp.risk_score}/100</td>
                        <td className="p-2">{wp.cumulative_dist_nm}</td>
                        <td className="p-2">{wp.eta_hours}h</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
