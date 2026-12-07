import React, { useMemo, useState } from 'react';
import {
  FlaskConical, Play, Pause, RotateCcw, Satellite, BarChart3, Cpu, Bell,
  FileText, BookOpen, Database, Terminal, Settings, Download, Search, CheckCircle, AlertTriangle, RefreshCw,
} from 'lucide-react';
import { apiFetch, clearLocalCache, getLastSyncTimestamp } from '../services/api';
import {
  AlertItem,
  CandidateRoute,
  DataMode,
  DatasetSource,
  ModelBenchmark,
  SeaIcePoint,
} from '../types/cryovanta';
import { ScientificChart } from './Charts';

/* ============================================================================
   11. MISSION SCENARIO SIMULATOR
   ============================================================================ */
interface SimulatorProps {
  timelineHour: number;
  isPlaying: boolean;
  simSpeed: number;
  onTimelineChange: (h: number) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSpeedChange: (s: number) => void;
}

const SCENARIO_PRESETS = [
  { id: 'heavy-ice', name: 'Heavy Sea-Ice Conditions', iceDelta: 30, wind: 32, wave: 3.5, curr: 1.1, bergMult: 1.4 },
  { id: 'severe-wx', name: 'Severe Polar Weather', iceDelta: 15, wind: 55, wave: 7.2, curr: 1.8, bergMult: 1.6 },
  { id: 'low-vis', name: 'Reduced Visibility', iceDelta: 10, wind: 38, wave: 4.5, curr: 1.2, bergMult: 2.0 },
  { id: 'berg-drift', name: 'Iceberg Drift Change', iceDelta: 5, wind: 28, wave: 3.0, curr: 2.4, bergMult: 2.6 },
  { id: 'fuel-cap', name: 'Fuel Constraint', iceDelta: 25, wind: 36, wave: 4.0, curr: 1.6, bergMult: 1.5 },
  { id: 'comms-out', name: 'Communication Outage', iceDelta: 20, wind: 42, wave: 5.0, curr: 1.5, bergMult: 2.2 },
];

export const ScenarioSimulatorView: React.FC<SimulatorProps> = ({
  timelineHour,
  isPlaying,
  simSpeed,
  onTimelineChange,
  onTogglePlay,
  onRestart,
  onSpeedChange,
}) => {
  const [iceDelta, setIceDelta] = useState(15);
  const [wind, setWind] = useState(38);
  const [wave, setWave] = useState(4.2);
  const [curr, setCurr] = useState(1.4);
  const [bergMult, setBergMult] = useState(1.5);
  const [activePreset, setActivePreset] = useState<string>('Custom');
  const [running, setRunning] = useState(false);
  const [simOutput, setSimOutput] = useState<{
    baseline: Record<string, number>;
    perturbed: Record<string, number | string>;
    deltas: Record<string, number>;
    replanning_triggered: boolean;
    explanation: string;
  } | null>(null);

  const applyPreset = (p: typeof SCENARIO_PRESETS[number]) => {
    setActivePreset(p.name);
    setIceDelta(p.iceDelta);
    setWind(p.wind);
    setWave(p.wave);
    setCurr(p.curr);
    setBergMult(p.bergMult);
  };

  const runSim = async () => {
    setRunning(true);
    try {
      const { data } = await apiFetch<NonNullable<typeof simOutput>>('/api/simulation/run', {
        method: 'POST',
        body: JSON.stringify({
          sea_ice_delta_pct: iceDelta,
          wind_speed_knots: wind,
          wave_height_m: wave,
          current_speed_knots: curr,
          iceberg_count_multiplier: bergMult,
        }),
      });
      setSimOutput(data);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="p-3.5 rounded-xl bg-[#E0F2FE]/80 border border-[#BAE6FD] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-semibold text-[#102D43]">
          <FlaskConical className="w-4 h-4 text-[#0891B2]" />
          <span>SIMULATION MODE — What-If Counterfactual Expedition Laboratory ({activePreset})</span>
        </div>
        <span className="font-mono-data px-2 py-0.5 rounded bg-white border border-[#BAE6FD] text-[#0369A1] font-bold">
          SIMULATION
        </span>
      </div>

      {/* Synchronized 3D Timeline Controls */}
      <div className="glacier-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2">
          <button onClick={onTogglePlay} className="px-3 py-2 rounded-lg bg-[#0891B2] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button onClick={onRestart} className="px-3 py-2 rounded-lg border border-[#DCE8EF] text-[#102D43] inline-flex items-center gap-1 cursor-pointer">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
          <select
            value={simSpeed}
            onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
            aria-label="Simulation Playback Speed"
            className="px-2.5 py-2 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC] font-mono-data"
          >
            <option value={0.5}>0.5x</option>
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={4}>4x</option>
          </select>
        </div>

        <div className="flex-1 min-w-[200px] flex items-center gap-3">
          <span className="font-mono-data font-bold text-[#0369A1] whitespace-nowrap">T+{timelineHour}h / 72h</span>
          <input
            type="range"
            min={0}
            max={72}
            value={timelineHour}
            onChange={(e) => onTimelineChange(parseInt(e.target.value, 10))}
            aria-label="Simulation Timeline Hours"
            className="w-full accent-[#0891B2]"
          />
        </div>
      </div>

      {/* Presets & Sliders */}
      <div className="glacier-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {SCENARIO_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition ${
                activePreset === p.name
                  ? 'bg-[#0891B2] text-white border-[#0891B2]'
                  : 'bg-[#F7FAFC] text-[#102D43] border-[#DCE8EF] hover:bg-[#E0F2FE]'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
          <div>
            <div className="flex justify-between"><span>Sea-Ice Delta</span><span className="font-mono-data font-bold">{iceDelta > 0 ? `+${iceDelta}` : iceDelta}%</span></div>
            <input type="range" min={-30} max={45} value={iceDelta} onChange={(e) => setIceDelta(parseInt(e.target.value, 10))} className="w-full accent-[#0891B2]" />
          </div>
          <div>
            <div className="flex justify-between"><span>Wind Speed</span><span className="font-mono-data font-bold">{wind} kts</span></div>
            <input type="range" min={5} max={65} value={wind} onChange={(e) => setWind(parseInt(e.target.value, 10))} className="w-full accent-[#0891B2]" />
          </div>
          <div>
            <div className="flex justify-between"><span>Wave Height</span><span className="font-mono-data font-bold">{wave} m</span></div>
            <input type="range" min={0.5} max={9.5} step={0.5} value={wave} onChange={(e) => setWave(parseFloat(e.target.value))} className="w-full accent-[#0891B2]" />
          </div>
          <div>
            <div className="flex justify-between"><span>Ocean Current</span><span className="font-mono-data font-bold">{curr} kts</span></div>
            <input type="range" min={0.2} max={3.0} step={0.1} value={curr} onChange={(e) => setCurr(parseFloat(e.target.value))} className="w-full accent-[#0891B2]" />
          </div>
          <div>
            <div className="flex justify-between"><span>Iceberg Density</span><span className="font-mono-data font-bold">{bergMult}×</span></div>
            <input type="range" min={0.5} max={3.0} step={0.1} value={bergMult} onChange={(e) => setBergMult(parseFloat(e.target.value))} className="w-full accent-[#0891B2]" />
          </div>
        </div>

        <button
          onClick={runSim}
          disabled={running}
          className="px-6 py-3 rounded-xl bg-[#0369A1] hover:bg-[#102D43] text-white font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
        >
          <FlaskConical className="w-4 h-4" />
          <span>{running ? 'Running Counterfactual Physics...' : 'Execute Scenario Simulation'}</span>
        </button>

        {simOutput && (
          <div className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-heading font-bold text-[#102D43]">Before vs After Comparison (Backend Output)</span>
              {simOutput.replanning_triggered && (
                <span className="px-2.5 py-0.5 rounded bg-red-100 text-[#DC2626] font-bold border border-red-200">
                  DYNAMIC REPLANNING TRIGGERED
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-data text-xs">
              <div className="p-3 rounded-lg bg-white border border-[#DCE8EF]">
                <div className="text-[#52677A]">Risk Score</div>
                <div className="font-bold mt-1">{simOutput.baseline.risk_score} → <span className="text-[#DC2626]">{String(simOutput.perturbed.risk_score)}</span></div>
                <div className="text-[11px] text-[#52677A]">Delta: {simOutput.deltas.risk_score_delta >= 0 ? `+${simOutput.deltas.risk_score_delta}` : simOutput.deltas.risk_score_delta}</div>
              </div>
              <div className="p-3 rounded-lg bg-white border border-[#DCE8EF]">
                <div className="text-[#52677A]">Fuel Burn</div>
                <div className="font-bold mt-1">{simOutput.baseline.fuel_mt} → <span className="text-[#D97706]">{String(simOutput.perturbed.fuel_mt)} MT</span></div>
                <div className="text-[11px] text-[#52677A]">Delta: +{simOutput.deltas.fuel_pct_delta}%</div>
              </div>
              <div className="p-3 rounded-lg bg-white border border-[#DCE8EF]">
                <div className="text-[#52677A]">Voyage Duration</div>
                <div className="font-bold mt-1">{simOutput.baseline.duration_hours}h → <span className="text-[#0369A1]">{String(simOutput.perturbed.duration_hours)}h</span></div>
                <div className="text-[11px] text-[#52677A]">Delta: {simOutput.deltas.duration_hours_delta >= 0 ? `+${simOutput.deltas.duration_hours_delta}` : simOutput.deltas.duration_hours_delta}h</div>
              </div>
              <div className="p-3 rounded-lg bg-white border border-[#DCE8EF]">
                <div className="text-[#52677A]">Distance</div>
                <div className="font-bold mt-1">{simOutput.baseline.distance_km} → <span className="text-[#102D43]">{String(simOutput.perturbed.distance_km)} km</span></div>
                <div className="text-[11px] text-[#52677A]">Detour: +{simOutput.deltas.distance_km_delta} km</div>
              </div>
            </div>
            <p className="text-xs text-[#102D43]">{simOutput.explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   12. SATELLITE DATA EXPLORER
   ============================================================================ */
export const SatelliteExplorerView: React.FC<{
  datasets: DatasetSource[];
  seaIce: SeaIcePoint[];
  dataMode: DataMode;
}> = ({ datasets, seaIce, dataMode }) => {
  const [minLat, setMinLat] = useState(-72);
  const filtered = seaIce.filter((p) => p.latitude >= minLat).slice(0, 30);

  return (
    <div className="space-y-5">
      <div className="glacier-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE8EF] pb-3">
          <div>
            <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
              <Satellite className="w-4 h-4 text-[#0891B2]" />
              <span>Satellite Earth Observation Explorer</span>
            </h3>
            <p className="text-xs text-[#52677A]">Inspect NSIDC passive microwave, Copernicus SAR/Ocean, and ECMWF ERA5 metadata layers.</p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#E0F2FE] text-[#0369A1] font-mono-data text-xs font-bold">
            MODE: {dataMode}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {datasets.map((ds) => (
            <div key={ds.dataset_id} className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading font-bold text-[#102D43]">{ds.name}</span>
                <span className="px-2 py-0.5 rounded bg-white border border-[#DCE8EF] font-mono-data text-[10px] text-[#0369A1]">
                  {dataMode}
                </span>
              </div>
              <div className="text-[#52677A]">{ds.provider} • {ds.product_version}</div>
              <div className="font-mono-data text-[11px] text-[#102D43]">
                Resolution: {ds.spatial_resolution} | Coverage: {ds.spatial_coverage}
              </div>
              <div className="text-[11px] text-[#52677A]">License: {ds.license}</div>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#102D43]">Sea-Ice Grid Samples (Lat ≥ {minLat}°S)</span>
            <input type="range" min={-72} max={-58} value={minLat} onChange={(e) => setMinLat(parseInt(e.target.value, 10))} className="w-40 accent-[#0891B2]" />
          </div>
          <div className="overflow-x-auto max-h-60 border border-[#DCE8EF] rounded-xl">
            <table className="w-full text-left text-xs font-mono-data">
              <thead className="bg-[#F7FAFC] text-[#52677A] border-b border-[#DCE8EF] sticky top-0">
                <tr><th className="p-2">Lat</th><th className="p-2">Lon</th><th className="p-2">SIC %</th><th className="p-2">Thickness</th><th className="p-2">Category</th></tr>
              </thead>
              <tbody className="divide-y divide-[#DCE8EF]">
                {filtered.map((p, i) => (
                  <tr key={i}>
                    <td className="p-2">{p.latitude.toFixed(1)}°S</td>
                    <td className="p-2">{p.longitude.toFixed(1)}°E</td>
                    <td className="p-2 font-bold text-[#0369A1]">{p.concentration_pct}%</td>
                    <td className="p-2">{p.thickness_m ?? 0} m</td>
                    <td className="p-2">{p.category}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   13. HISTORICAL ANALYTICS HUB
   ============================================================================ */
export const AnalyticsView: React.FC<{ routes: Record<string, CandidateRoute> }> = ({ routes }) => {
  const rec = routes.recommended;
  const routeList = Object.values(routes).filter(Boolean);

  const riskConfig = useMemo(() => ({
    type: 'line' as const,
    data: {
      labels: rec ? rec.waypoints.map((w) => `WP${w.seq}`) : ['WP1', 'WP2'],
      datasets: [
        {
          label: 'Waypoint Risk Score (0-100)',
          data: rec ? rec.waypoints.map((w) => w.risk_score) : [20, 35],
          borderColor: '#0891B2',
          backgroundColor: 'rgba(8, 145, 178, 0.12)',
          fill: true,
          tension: 0.3,
        },
        {
          label: 'Sea-Ice Concentration (%)',
          data: rec ? rec.waypoints.map((w) => w.ice_concentration_pct) : [10, 45],
          borderColor: '#0D9488',
          tension: 0.3,
        },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  }), [rec]);

  const fuelConfig = useMemo(() => ({
    type: 'bar' as const,
    data: {
      labels: routeList.map((r) => r.route_name),
      datasets: [
        {
          label: 'Estimated Fuel (MT MGO)',
          data: routeList.map((r) => r.estimated_fuel_mt),
          backgroundColor: ['#0891B2', '#D97706', '#059669', '#6366F1'],
        },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  }), [routeList]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="glacier-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-bold text-sm text-[#102D43] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#0891B2]" />
            <span>Route Waypoint Risk &amp; Sea-Ice Exposure</span>
          </h3>
          <span className="text-[11px] font-mono-data text-[#52677A]">Backend A* Output</span>
        </div>
        <ScientificChart config={riskConfig} heightClass="h-64" ariaLabel="Waypoint risk and sea-ice exposure chart" />
      </div>

      <div className="glacier-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-bold text-sm text-[#102D43]">Fuel Burn Comparison Across Routes</h3>
          <span className="text-[11px] font-mono-data text-[#059669]">Lindqvist (1989)</span>
        </div>
        <ScientificChart config={fuelConfig} heightClass="h-64" ariaLabel="Fuel burn comparison chart across routes" />
      </div>
    </div>
  );
};

/* ============================================================================
   14. MODEL EVALUATION LABORATORY
   ============================================================================ */
export const ModelLabView: React.FC<{
  benchmarks: ModelBenchmark[];
  icebergBacktest: Record<string, unknown> | null;
}> = ({ benchmarks, icebergBacktest }) => {
  const [selectedLead, setSelectedLead] = useState<number>(48);
  const filtered = benchmarks.filter((b) => b.lead_hours === selectedLead);

  const chartCfg = useMemo(() => ({
    type: 'bar' as const,
    data: {
      labels: filtered.map((b) => b.model),
      datasets: [
        { label: 'MAE (% SIC)', data: filtered.map((b) => b.mae), backgroundColor: '#0891B2' },
        { label: 'RMSE (% SIC)', data: filtered.map((b) => b.rmse), backgroundColor: '#0369A1' },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  }), [filtered]);

  return (
    <div className="space-y-5">
      <div className="glacier-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE8EF] pb-3">
          <div>
            <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#0891B2]" />
              <span>Model Evaluation Laboratory (Chronological Validation)</span>
            </h3>
            <p className="text-xs text-[#52677A]">
              Real metrics measured on held-out future days (Days 16–26) after training on Days 1–15. No synthetic noise added to targets.
            </p>
          </div>
          <div className="flex gap-1.5 text-xs font-mono-data">
            {[24, 48, 72, 168].map((h) => (
              <button
                key={h}
                onClick={() => setSelectedLead(h)}
                className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
                  selectedLead === h ? 'bg-[#0891B2] text-white border-[#0891B2]' : 'bg-white text-[#102D43] border-[#DCE8EF]'
                }`}
              >
                {h}h Lead
              </button>
            ))}
          </div>
        </div>

        <ScientificChart config={chartCfg} heightClass="h-60" ariaLabel="Model MAE and RMSE comparison" />

        <div className="overflow-x-auto border border-[#DCE8EF] rounded-xl">
          <table className="w-full text-left text-xs font-mono-data">
            <thead className="bg-[#F7FAFC] text-[#52677A] border-b border-[#DCE8EF]">
              <tr>
                <th className="p-2.5">Model</th>
                <th className="p-2.5">MAE (%)</th>
                <th className="p-2.5">RMSE (%)</th>
                <th className="p-2.5">Bias (%)</th>
                <th className="p-2.5">IIEE (km²)</th>
                <th className="p-2.5">Latency (ms)</th>
                <th className="p-2.5">Samples</th>
                <th className="p-2.5">Assessment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE8EF]">
              {filtered.map((b) => (
                <tr key={`${b.model}-${b.lead_hours}`}>
                  <td className="p-2.5 font-bold text-[#102D43]">{b.model}</td>
                  <td className="p-2.5">{b.mae}</td>
                  <td className="p-2.5">{b.rmse}</td>
                  <td className="p-2.5">{b.bias ?? 0}</td>
                  <td className="p-2.5">{b.iiee_km2.toLocaleString()}</td>
                  <td className="p-2.5">{b.inference_latency_ms ?? '-'}</td>
                  <td className="p-2.5">{b.validation_samples ?? '-'}</td>
                  <td className="p-2.5 font-sans text-[#52677A]">{b.scientific_note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {icebergBacktest && (
          <div className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] text-xs space-y-1">
            <div className="font-heading font-bold text-[#102D43]">Iceberg Drift Reference Backtest Metadata</div>
            <div className="font-mono-data text-[#52677A]">
              Status: {String(icebergBacktest.status)} • Mean Error: {String(icebergBacktest.mean_error_km)} km • RMSE: {String(icebergBacktest.rmse_km)} km
            </div>
            <div className="text-[#52677A]">Reference: {String(icebergBacktest.reference || 'BYU/NIC & Keghouche et al. 2009')}</div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   15. ALERTS & INCIDENT CENTER
   ============================================================================ */
export const AlertCenterView: React.FC<{
  alerts: AlertItem[];
  onAcknowledge: (id: string) => void;
}> = ({ alerts, onAcknowledge }) => {
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const visible = alerts.filter((a) => {
    const matchSev = severityFilter === 'ALL' || a.severity === severityFilter;
    const matchQ =
      !searchTerm.trim() ||
      a.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (a.region || '').toLowerCase().includes(searchTerm.toLowerCase());
    return matchSev && matchQ;
  });

  const badgeClass = (sev: AlertItem['severity']) => {
    if (sev === 'Critical') return 'bg-red-100 text-[#DC2626] border-red-300';
    if (sev === 'Elevated') return 'bg-amber-100 text-[#D97706] border-amber-300';
    if (sev === 'Advisory') return 'bg-sky-100 text-[#0369A1] border-sky-300';
    return 'bg-slate-100 text-[#52677A] border-slate-300';
  };

  return (
    <div className="glacier-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE8EF] pb-3">
        <div>
          <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0891B2]" />
            <span>Smart Alert &amp; Incident Center</span>
          </h3>
          <p className="text-xs text-[#52677A]">Research prototype advisories only — not certified emergency maritime warnings.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#52677A] absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search alerts..."
              aria-label="Search alerts"
              className="pl-8 pr-3 py-1.5 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC]"
            />
          </div>
          {['ALL', 'Critical', 'Elevated', 'Advisory', 'Informational'].map((s) => (
            <button
              key={s}
              onClick={() => setSeverityFilter(s)}
              className={`px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                severityFilter === s ? 'bg-[#0891B2] text-white border-[#0891B2]' : 'bg-white text-[#52677A] border-[#DCE8EF]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#52677A]">No alerts match the selected filter.</div>
        ) : (
          visible.map((a) => (
            <div key={a.id} className={`p-4 rounded-xl border border-[#DCE8EF] bg-[#F7FAFC] space-y-2 text-xs ${a.acknowledged ? 'opacity-65' : ''}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${badgeClass(a.severity)}`}>
                    {a.severity}
                  </span>
                  <span className="font-heading font-bold text-sm text-[#102D43]">{a.title}</span>
                </div>
                <span className="font-mono-data text-[11px] text-[#52677A]">{a.source} • {a.triggered_at.slice(0, 19).replace('T', ' ')} UTC</span>
              </div>
              <p className="text-[#102D43] leading-relaxed">{a.message}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] pt-1">
                <div><strong>Region:</strong> {a.region || 'Antarctic Sector'}</div>
                <div><strong>Metric:</strong> <span className="font-mono-data">{a.metric || a.type}</span></div>
                <div><strong>Human Review:</strong> {a.recommended_human_review || a.action}</div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  onClick={() => onAcknowledge(a.id)}
                  disabled={a.acknowledged}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#DCE8EF] hover:bg-[#E0F2FE] disabled:opacity-60 font-semibold text-[#0369A1] inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{a.acknowledged ? 'Acknowledged' : 'Acknowledge Advisory'}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   16. RESEARCH REPORT GENERATOR
   ============================================================================ */
export const ReportGeneratorView: React.FC = () => {
  const [briefing, setBriefing] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const loadBriefing = async () => {
    setLoading(true);
    try {
      const { data } = await apiFetch<{ briefing: string }>('/api/ai/briefing', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setBriefing(data.briefing);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glacier-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE8EF] pb-3">
        <div>
          <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0891B2]" />
            <span>Scientific Analytics &amp; Research Report Generator</span>
          </h3>
          <p className="text-xs text-[#52677A]">All exported files are research decision-support prototype outputs, not certified navigation files.</p>
        </div>
        <button onClick={loadBriefing} className="px-4 py-2 rounded-lg bg-[#0891B2] text-white text-xs font-semibold cursor-pointer">
          {loading ? 'Generating Briefing...' : 'Generate Executive Briefing'}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs font-mono-data">
        {[
          { label: 'PDF Mission Report', href: '/api/report/export', desc: 'Logo, routes, risk & limits' },
          { label: 'CSV Scientific Data', href: '/api/report/export/csv', desc: 'Waypoints & telemetry' },
          { label: 'JSON Mission Bundle', href: '/api/report/export/json', desc: 'Routes & model metrics' },
          { label: 'GPX Route (Proto)', href: '/api/routing/export/gpx', desc: 'GIS research track' },
          { label: 'IEC 61174 RTZ (Proto)', href: '/api/routing/export/rtz', desc: 'ECDIS prototype XML' },
        ].map((exp) => (
          <a
            key={exp.label}
            href={exp.href}
            download
            className="p-3.5 rounded-xl bg-[#F7FAFC] hover:bg-[#E0F2FE] border border-[#DCE8EF] flex flex-col justify-between gap-1.5 transition"
          >
            <div className="flex items-center justify-between text-[#0369A1] font-bold">
              <span>{exp.label}</span>
              <Download className="w-3.5 h-3.5 shrink-0" />
            </div>
            <span className="font-sans text-[11px] text-[#52677A]">{exp.desc}</span>
          </a>
        ))}
      </div>

      {briefing && (
        <pre className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] font-mono-data text-xs text-[#102D43] whitespace-pre-wrap max-h-96 overflow-y-auto">
          {briefing}
        </pre>
      )}
    </div>
  );
};

/* ============================================================================
   17. SCIENTIFIC METHODOLOGY
   ============================================================================ */
export const MethodologyView: React.FC = () => (
  <div className="glacier-card rounded-2xl p-6 space-y-5 text-xs">
    <div className="border-b border-[#DCE8EF] pb-3">
      <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
        <BookOpen className="w-4 h-4 text-[#0891B2]" />
        <span>Scientific Methodology &amp; Mathematical Formulations</span>
      </h3>
      <p className="text-[#52677A] mt-1">Peer-reviewed formulations underlying CRYOVANTA AI modules.</p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] space-y-1.5">
        <h4 className="font-heading font-bold text-sm text-[#0369A1]">1. Lindqvist (1989) Level-Ice Resistance</h4>
        <p className="text-[#52677A]">Decomposes total hull ice drag into bow crushing (R_c), bending/breaking (R_b), and submerged block friction/buoyancy (R_s), combined with open-water resistance and assumed SFOC (185 g/kWh).</p>
      </div>
      <div className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] space-y-1.5">
        <h4 className="font-heading font-bold text-sm text-[#0369A1]">2. IMO POLARIS RIO (MSC.1/Circ.1519)</h4>
        <p className="text-[#52677A]">Evaluates RIO = Σ(Cᵢ × RIVᵢ) across ice concentration tenths and polar class (PC1–PC7) tables. Research implementation only — requires master &amp; ice-pilot validation.</p>
      </div>
      <div className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] space-y-1.5">
        <h4 className="font-heading font-bold text-sm text-[#0369A1]">3. Kinematic Iceberg Drift &amp; Monte Carlo</h4>
        <p className="text-[#52677A]">Integrates keel ocean-current coupling (0.85), sail wind drag (0.028) deflected -22° left (Southern Hemisphere Coriolis), inertia (0.35), and sea-ice packing damping across 100–300 stochastic runs.</p>
      </div>
      <div className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] space-y-1.5">
        <h4 className="font-heading font-bold text-sm text-[#0369A1]">4. 4D Time-Dependent A* &amp; Geodesic Masks</h4>
        <p className="text-[#52677A]">Searches over WGS84 geodesic distances enforcing Antarctic continental &amp; ice-shelf polygon masks, antimeridian wraparound, and multi-objective Pareto optimality.</p>
      </div>
    </div>
  </div>
);

/* ============================================================================
   18. DATA SOURCES MATRIX
   ============================================================================ */
export const DataSourcesView: React.FC<{ datasets: DatasetSource[] }> = ({ datasets }) => (
  <div className="glacier-card rounded-2xl p-5 space-y-4">
    <div className="border-b border-[#DCE8EF] pb-3">
      <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
        <Database className="w-4 h-4 text-[#0891B2]" />
        <span>Scientific Data Providers, Licensing &amp; Access Matrix</span>
      </h3>
      <p className="text-xs text-[#52677A]">Verified external providers supported via environment adapters with deterministic DEMO fallback.</p>
    </div>

    <div className="overflow-x-auto border border-[#DCE8EF] rounded-xl">
      <table className="w-full text-left text-xs">
        <thead className="bg-[#F7FAFC] text-[#52677A] border-b border-[#DCE8EF]">
          <tr>
            <th className="p-2.5">Dataset</th>
            <th className="p-2.5">Provider</th>
            <th className="p-2.5">Resolution &amp; Cadence</th>
            <th className="p-2.5">License</th>
            <th className="p-2.5">Auth / Mode</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#DCE8EF]">
          {datasets.map((d) => (
            <tr key={d.dataset_id}>
              <td className="p-2.5 font-semibold text-[#102D43]">{d.name}</td>
              <td className="p-2.5 text-[#52677A]">{d.provider}</td>
              <td className="p-2.5 font-mono-data">{d.spatial_resolution} • {d.temporal_coverage}</td>
              <td className="p-2.5 text-[#52677A]">{d.license}</td>
              <td className="p-2.5 font-mono-data text-[#0369A1]">{d.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

/* ============================================================================
   19. INTERACTIVE API EXPLORER
   ============================================================================ */
const API_ENDPOINTS: { method: 'GET' | 'POST'; path: string; body?: unknown }[] = [
  { method: 'GET', path: '/api/health' },
  { method: 'GET', path: '/api/status' },
  { method: 'GET', path: '/api/ready' },
  { method: 'GET', path: '/api/data-sources' },
  { method: 'GET', path: '/api/model-metrics' },
  { method: 'GET', path: '/api/sea-ice/current' },
  { method: 'GET', path: '/api/sea-ice/forecast?lead_hours=24' },
  { method: 'GET', path: '/api/icebergs' },
  { method: 'GET', path: '/api/icebergs/ICE-042/trajectory' },
  { method: 'GET', path: '/api/icebergs/monte-carlo/ICE-042' },
  { method: 'GET', path: '/api/weather' },
  { method: 'GET', path: '/api/ocean' },
  { method: 'GET', path: '/api/risk' },
  { method: 'GET', path: '/api/alerts' },
  { method: 'GET', path: '/api/vessel' },
  { method: 'GET', path: '/api/stations' },
  { method: 'POST', path: '/api/routes/optimize', body: { start_lat: -58.5, start_lon: 10.5, dest_lat: -70.767, dest_lon: 11.731 } },
  { method: 'POST', path: '/api/polaris', body: { ice_class: 'PC4', ice_regime: [{ ice_type: 'medium_first_year_ice', concentration_tenths: 4 }, { ice_type: 'open_water', concentration_tenths: 6 }] } },
  { method: 'POST', path: '/api/fuel/lindqvist', body: { distance_nm: 100, speed_knots: 12, ice_concentration: 0.5, ice_thickness_m: 0.8 } },
  { method: 'POST', path: '/api/ai/query', body: { query: 'Why was this route selected?' } },
];

export const ApiExplorerView: React.FC = () => {
  const [output, setOutput] = useState<string>('Select an endpoint above to execute a live backend request.');
  const [statusLabel, setStatusLabel] = useState<string>('Idle');

  const invoke = async (ep: typeof API_ENDPOINTS[number]) => {
    setStatusLabel(`${ep.method} ${ep.path} ...`);
    try {
      const t0 = performance.now();
      const { data } = await apiFetch<unknown>(ep.path, {
        method: ep.method,
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });
      const ms = Math.round(performance.now() - t0);
      setStatusLabel(`HTTP 200 (${ms} ms) — ${ep.method} ${ep.path}`);
      setOutput(JSON.stringify(data, null, 2));
    } catch (err) {
      setStatusLabel(`Error — ${ep.method} ${ep.path}`);
      setOutput(err instanceof Error ? err.message : 'Request failed');
    }
  };

  return (
    <div className="glacier-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE8EF] pb-3">
        <div>
          <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[#0891B2]" />
            <span>Interactive REST API Explorer</span>
          </h3>
          <p className="text-xs text-[#52677A]">Directly inspect FastAPI JSON contracts or open Swagger documentation.</p>
        </div>
        <a href="/docs" target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-[#E0F2FE] text-[#0369A1] text-xs font-semibold">
          OpenAPI /docs ↗
        </a>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-data">
        {API_ENDPOINTS.map((ep) => (
          <button
            key={`${ep.method}-${ep.path}`}
            onClick={() => invoke(ep)}
            className="p-2.5 rounded-xl bg-[#F7FAFC] hover:bg-[#E0F2FE] border border-[#DCE8EF] text-left cursor-pointer transition"
          >
            <span className={`text-[10px] font-bold block ${ep.method === 'GET' ? 'text-[#059669]' : 'text-[#0891B2]'}`}>
              {ep.method}
            </span>
            <span className="text-[#102D43] truncate block">{ep.path}</span>
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-mono-data text-[#0369A1] font-semibold">{statusLabel}</div>
        <pre className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] font-mono-data text-xs text-[#102D43] max-h-80 overflow-y-auto">
          {output}
        </pre>
      </div>
    </div>
  );
};

/* ============================================================================
   20. SYSTEM SETTINGS & OFFLINE EXPEDITION MODE
   ============================================================================ */
export const SettingsView: React.FC<{
  dataMode: DataMode;
  onChangeDataMode: (m: DataMode) => void;
  performanceMode: boolean;
  onTogglePerformance: () => void;
  isOnline: boolean;
  onRetrySync: () => void;
}> = ({ dataMode, onChangeDataMode, performanceMode, onTogglePerformance, isOnline, onRetrySync }) => {
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const lastSync = getLastSyncTimestamp();

  return (
    <div className="glacier-card rounded-2xl p-5 space-y-5 text-xs">
      <div className="border-b border-[#DCE8EF] pb-3">
        <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#0891B2]" />
          <span>System Settings &amp; Offline Expedition Mode</span>
        </h3>
        <p className="text-[#52677A] mt-0.5">Configure data provenance mode, rendering performance, and offline cache management.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] space-y-3">
          <div className="font-heading font-bold text-sm text-[#102D43]">Data Provenance Mode</div>
          <p className="text-[#52677A]">
            CRYOVANTA AI separates deterministic DEMO datasets, CACHED observations, and LIVE provider feeds. It never labels demo/cached data as LIVE.
          </p>
          <div className="flex gap-2">
            {(['DEMO', 'CACHED', 'LIVE'] as DataMode[]).map((m) => (
              <button
                key={m}
                onClick={() => onChangeDataMode(m)}
                className={`px-3 py-2 rounded-lg font-mono-data font-bold border cursor-pointer ${
                  dataMode === m ? 'bg-[#0891B2] text-white border-[#0891B2]' : 'bg-white text-[#102D43] border-[#DCE8EF]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] space-y-3">
          <div className="font-heading font-bold text-sm text-[#102D43]">Offline Expedition Shell &amp; Sync</div>
          <div className="space-y-1 font-mono-data">
            <div>Network Status: <strong className={isOnline ? 'text-[#059669]' : 'text-[#DC2626]'}>{isOnline ? 'ONLINE' : 'OFFLINE'}</strong></div>
            <div>Last Sync: <strong>{lastSync ? lastSync.slice(0, 19).replace('T', ' ') + ' UTC' : 'Not synced yet'}</strong></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={onRetrySync} className="px-3 py-2 rounded-lg bg-[#0891B2] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Sync Now</span>
            </button>
            <button
              onClick={() => {
                clearLocalCache();
                setCacheNotice('Local observation cache cleared.');
              }}
              className="px-3 py-2 rounded-lg bg-white border border-[#DCE8EF] text-[#52677A] cursor-pointer"
            >
              Clear Offline Cache
            </button>
          </div>
          {cacheNotice && <div className="text-[#059669]">{cacheNotice}</div>}
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-heading font-bold text-sm text-[#102D43]">Low-End GPU / Bandwidth Performance Mode</div>
          <div className="text-[#52677A]">Reduces 3D sphere tessellation and sea-ice particle density for smooth mobile/low-power rendering.</div>
        </div>
        <button
          onClick={onTogglePerformance}
          className={`px-4 py-2 rounded-lg font-semibold border cursor-pointer ${
            performanceMode ? 'bg-[#0D9488] text-white border-[#0D9488]' : 'bg-white text-[#102D43] border-[#DCE8EF]'
          }`}
        >
          {performanceMode ? 'Performance Mode ON' : 'Enable Performance Mode'}
        </button>
      </div>

      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
        <span>Offline mode uses locally cached API snapshots and never claims live server-side model execution while disconnected.</span>
      </div>
    </div>
  );
};
