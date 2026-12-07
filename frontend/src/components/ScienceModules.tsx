import React, { useEffect, useMemo, useState } from 'react';
import { Snowflake, Mountain, CloudRain, ShieldCheck, Upload, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../services/api';
import {
  Iceberg,
  IcebergWaypoint,
  ModelBenchmark,
  OceanPoint,
  SeaIceForecastPoint,
  WeatherPoint,
} from '../types/cryovanta';
import { ScientificChart } from './Charts';
import { IcebergViewer3D } from './IcebergViewer3D';

/* ============================================================================
   05. SEA-ICE FORECASTING MODULE
   ============================================================================ */
interface SeaIceModuleProps {
  benchmarks: ModelBenchmark[];
}

export const SeaIceForecastView: React.FC<SeaIceModuleProps> = ({ benchmarks }) => {
  const [leadHours, setLeadHours] = useState<24 | 48 | 72 | 168>(24);
  const [modelType, setModelType] = useState<string>('gradient_boosting');
  const [points, setPoints] = useState<SeaIceForecastPoint[]>([]);
  const [meta, setMeta] = useState<{
    model: string;
    confidence: number;
    rmse: number;
    provenance: string;
    lastObs: string;
    categories: Record<string, number>;
    avgConc: number;
  }>({
    model: 'GradientBoosting-SeaIce-v2.0',
    confidence: 0.91,
    rmse: 4.5,
    provenance: 'NSIDC-0081-v2.0-South (DEMO)',
    lastObs: new Date().toISOString(),
    categories: {},
    avgConc: 0,
  });
  const [loading, setLoading] = useState(false);

  const fetchForecast = async (lh: 24 | 48 | 72 | 168, mt: string) => {
    setLoading(true);
    try {
      const { data } = await apiFetch<{
        forecast: SeaIceForecastPoint[];
        model: string;
        confidence: number;
        uncertainty_rmse_pct: number;
        dataset_provenance: string;
        last_observation_timestamp: string;
        summary: { average_predicted_concentration_pct: number; category_distribution: Record<string, number> };
      }>(`/api/sea-ice/forecast?lead_hours=${lh}&model_type=${mt}`);
      setPoints(data.forecast || []);
      setMeta({
        model: data.model,
        confidence: data.confidence,
        rmse: data.uncertainty_rmse_pct,
        provenance: data.dataset_provenance,
        lastObs: data.last_observation_timestamp,
        categories: data.summary?.category_distribution || {},
        avgConc: data.summary?.average_predicted_concentration_pct || 0,
      });
    } catch {
      // handled gracefully via cache or empty state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForecast(leadHours, modelType);
  }, [leadHours, modelType]);

  const catChartConfig = useMemo(() => ({
    type: 'doughnut' as const,
    data: {
      labels: Object.keys(meta.categories),
      datasets: [
        {
          data: Object.values(meta.categories),
          backgroundColor: ['#38BDF8', '#0891B2', '#0369A1', '#6366F1', '#102D43'],
        },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' as const } } },
  }), [meta.categories]);

  const leadBench = benchmarks.filter((b) => b.lead_hours === leadHours);

  return (
    <div className="space-y-5">
      <div className="glacier-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#DCE8EF] pb-3">
          <div>
            <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
              <Snowflake className="w-4 h-4 text-[#0891B2]" />
              <span>AI Sea-Ice Concentration Forecasting</span>
            </h3>
            <p className="text-xs text-[#52677A]">
              Provenance: {meta.provenance} • Last Observation: {meta.lastObs.slice(0, 19).replace('T', ' ')} UTC
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={modelType}
              onChange={(e) => setModelType(e.target.value)}
              aria-label="Select Forecasting Model"
              className="px-2.5 py-1.5 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC] font-mono-data text-[#102D43]"
            >
              <option value="gradient_boosting">Gradient Boosting (GBR)</option>
              <option value="random_forest">Random Forest (RF)</option>
              <option value="linear_ar">Linear Autoregressive (Ridge)</option>
              <option value="persistence">Persistence Baseline</option>
              <option value="climatology">Climatology Baseline</option>
            </select>

            {([24, 48, 72, 168] as const).map((h) => (
              <button
                key={h}
                onClick={() => setLeadHours(h)}
                className={`px-3 py-1.5 rounded-lg font-mono-data font-semibold border cursor-pointer transition ${
                  leadHours === h
                    ? 'bg-[#0891B2] text-white border-[#0891B2]'
                    : 'bg-white text-[#52677A] border-[#DCE8EF] hover:bg-[#E0F2FE]'
                }`}
              >
                +{h === 168 ? '7d' : `${h}h`}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-data">
          <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
            <div className="text-[#52677A]">Active Model</div>
            <div className="font-bold text-[#102D43] mt-0.5 truncate">{meta.model}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
            <div className="text-[#52677A]">Mean Predicted SIC</div>
            <div className="font-bold text-[#0369A1] mt-0.5 text-base">{meta.avgConc}%</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
            <div className="text-[#52677A]">Validation Uncertainty</div>
            <div className="font-bold text-[#D97706] mt-0.5 text-base">±{meta.rmse}% RMSE</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
            <div className="text-[#52677A]">Model Confidence</div>
            <div className="font-bold text-[#059669] mt-0.5 text-base">{Math.round(meta.confidence * 100)}%</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 overflow-x-auto max-h-72 border border-[#DCE8EF] rounded-xl">
            <table className="w-full text-left text-xs font-mono-data">
              <thead className="bg-[#F7FAFC] text-[#52677A] border-b border-[#DCE8EF] sticky top-0">
                <tr>
                  <th className="p-2.5">Lat</th>
                  <th className="p-2.5">Lon</th>
                  <th className="p-2.5">Current %</th>
                  <th className="p-2.5">Predicted %</th>
                  <th className="p-2.5">Uncertainty</th>
                  <th className="p-2.5">Delta</th>
                  <th className="p-2.5">Regime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE8EF]">
                {loading ? (
                  <tr><td colSpan={7} className="p-4 text-center text-[#52677A]">Computing +{leadHours}h spatial grid...</td></tr>
                ) : (
                  points.slice(0, 24).map((pt, i) => (
                    <tr key={`${pt.latitude}-${pt.longitude}-${i}`}>
                      <td className="p-2.5">{pt.latitude.toFixed(1)}°S</td>
                      <td className="p-2.5">{pt.longitude.toFixed(1)}°E</td>
                      <td className="p-2.5">{pt.current_concentration_pct.toFixed(1)}%</td>
                      <td className="p-2.5 font-bold text-[#0369A1]">{pt.predicted_concentration_pct.toFixed(1)}%</td>
                      <td className="p-2.5 text-[#52677A]">±{pt.uncertainty_std_pct ?? meta.rmse}%</td>
                      <td className={`p-2.5 font-semibold ${pt.delta_pct >= 0 ? 'text-[#D97706]' : 'text-[#059669]'}`}>
                        {pt.delta_pct >= 0 ? '+' : ''}{pt.delta_pct.toFixed(1)}%
                      </td>
                      <td className="p-2.5">{pt.category}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-4 border border-[#DCE8EF] rounded-xl p-4 bg-white">
            <h4 className="font-heading font-bold text-xs uppercase text-[#102D43] mb-2">Grid Regime Distribution</h4>
            <ScientificChart config={catChartConfig} heightClass="h-56" ariaLabel="Sea ice regime distribution chart" />
          </div>
        </div>
      </div>

      {/* Measured Chronological Validation for Current Lead */}
      {leadBench.length > 0 && (
        <div className="glacier-card rounded-2xl p-5 space-y-3">
          <h4 className="font-heading font-bold text-sm text-[#102D43]">
            Chronological Validation Comparison (+{leadHours}h Held-Out Split)
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-data">
              <thead className="bg-[#F7FAFC] text-[#52677A] border-b border-[#DCE8EF]">
                <tr>
                  <th className="p-2.5">Model / Baseline</th>
                  <th className="p-2.5">MAE (%)</th>
                  <th className="p-2.5">RMSE (%)</th>
                  <th className="p-2.5">Bias (%)</th>
                  <th className="p-2.5">IIEE (km²)</th>
                  <th className="p-2.5">Latency (ms)</th>
                  <th className="p-2.5">Val N</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE8EF]">
                {leadBench.map((b) => (
                  <tr key={`${b.model}-${b.lead_hours}`}>
                    <td className="p-2.5 font-bold text-[#102D43]">{b.model}</td>
                    <td className="p-2.5">{b.mae}</td>
                    <td className="p-2.5">{b.rmse}</td>
                    <td className="p-2.5">{b.bias ?? 0}</td>
                    <td className="p-2.5">{b.iiee_km2.toLocaleString()}</td>
                    <td className="p-2.5">{b.inference_latency_ms ?? '-'}</td>
                    <td className="p-2.5">{b.validation_samples ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   06. ICEBERG TRACKING INTELLIGENCE MODULE
   ============================================================================ */
interface IcebergIntelProps {
  icebergs: Iceberg[];
  onRefreshIcebergs: () => void;
  timelineHour: number;
  onTimelineChange: (h: number) => void;
}

export const IcebergIntelView: React.FC<IcebergIntelProps> = ({
  icebergs,
  onRefreshIcebergs,
  timelineHour,
  onTimelineChange,
}) => {
  const [selectedId, setSelectedId] = useState<string>(icebergs[0]?.id || 'ICE-042');
  const [waypoints, setWaypoints] = useState<IcebergWaypoint[]>([]);
  const [mcSummary, setMcSummary] = useState<{
    num_simulations: number;
    mean_drift_km: number;
    p50_dispersion_km: number;
    p90_dispersion_km: number;
  } | null>(null);
  const [csvText, setCsvText] = useState('');
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  const activeBerg = icebergs.find((b) => b.id === selectedId) || icebergs[0] || null;

  useEffect(() => {
    if (!selectedId) return;
    apiFetch<{ waypoints: IcebergWaypoint[]; monte_carlo_ensemble?: { summary: typeof mcSummary; num_simulations: number } }>(
      `/api/icebergs/${selectedId}/trajectory`
    )
      .then(({ data }) => {
        setWaypoints(data.waypoints || []);
        if (data.monte_carlo_ensemble?.summary) {
          setMcSummary({
            ...data.monte_carlo_ensemble.summary,
            num_simulations: data.monte_carlo_ensemble.num_simulations,
          });
        }
      })
      .catch(() => {});
  }, [selectedId]);

  const handleUploadCsv = async () => {
    if (!csvText.trim()) return;
    try {
      const { data } = await apiFetch<{ message: string }>('/api/icebergs/upload', {
        method: 'POST',
        body: JSON.stringify(csvText.trim().startsWith('{') ? JSON.parse(csvText) : { csv_text: csvText }),
      });
      setUploadMsg(data.message);
      onRefreshIcebergs();
    } catch (err) {
      setUploadMsg(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glacier-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE8EF] pb-3">
            <div>
              <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
                <Mountain className="w-4 h-4 text-[#0891B2]" />
                <span>Iceberg Trajectory &amp; Monte Carlo Corridors</span>
              </h3>
              <p className="text-xs text-[#52677A]">
                Physics-informed keel/sail drift with Southern Hemisphere Coriolis deflection (-22°)
              </p>
            </div>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Select Iceberg Target"
              className="px-3 py-1.5 rounded-lg border border-[#DCE8EF] bg-[#F7FAFC] font-mono-data text-xs"
            >
              {icebergs.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id} ({b.size_category})
                </option>
              ))}
            </select>
          </div>

          {/* Forecast Interval Selector */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#52677A]">Forecast Interval:</span>
            {[0, 24, 48, 72].map((h) => (
              <button
                key={h}
                onClick={() => onTimelineChange(h)}
                className={`px-3 py-1.5 rounded-lg font-mono-data font-semibold border cursor-pointer ${
                  timelineHour === h ? 'bg-[#0891B2] text-white border-[#0891B2]' : 'bg-white text-[#102D43] border-[#DCE8EF]'
                }`}
              >
                {h === 0 ? 'Current Obs' : `+${h} Hours`}
              </button>
            ))}
          </div>

          {mcSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-data">
              <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
                <div className="text-[#52677A]">Ensemble Runs</div>
                <div className="font-bold text-[#102D43] text-base">{mcSummary.num_simulations}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
                <div className="text-[#52677A]">72h Mean Drift</div>
                <div className="font-bold text-[#0891B2] text-base">{mcSummary.mean_drift_km} km</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
                <div className="text-[#52677A]">50% Core Radius</div>
                <div className="font-bold text-[#D97706] text-base">{mcSummary.p50_dispersion_km} km</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
                <div className="text-[#52677A]">90% Envelope</div>
                <div className="font-bold text-[#DC2626] text-base">{mcSummary.p90_dispersion_km} km</div>
              </div>
            </div>
          )}

          <div className="overflow-x-auto border border-[#DCE8EF] rounded-xl">
            <table className="w-full text-left text-xs font-mono-data">
              <thead className="bg-[#F7FAFC] text-[#52677A] border-b border-[#DCE8EF]">
                <tr>
                  <th className="p-2.5">Lead</th>
                  <th className="p-2.5">Latitude</th>
                  <th className="p-2.5">Longitude</th>
                  <th className="p-2.5">Speed</th>
                  <th className="p-2.5">Heading</th>
                  <th className="p-2.5">Uncertainty Radius</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE8EF]">
                {waypoints.map((w) => (
                  <tr key={w.lead_hours} className={w.lead_hours === timelineHour ? 'bg-[#E0F2FE]/60' : ''}>
                    <td className="p-2.5 font-bold text-[#0369A1]">+{w.lead_hours}h</td>
                    <td className="p-2.5">{w.latitude.toFixed(3)}°S</td>
                    <td className="p-2.5">{w.longitude.toFixed(3)}°E</td>
                    <td className="p-2.5">{w.speed_knots} kts</td>
                    <td className="p-2.5">{w.heading_deg}°</td>
                    <td className="p-2.5 text-[#D97706]">±{w.uncertainty_radius_km} km</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#52677A]">
            Model Uncertainty Notice: Probability corridors represent stochastic forcing perturbations, not guaranteed collision-free clearance boundaries.
          </p>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <IcebergViewer3D iceberg={activeBerg} timelineHour={timelineHour} />

          <div className="glacier-card rounded-2xl p-4 space-y-3 text-xs">
            <h4 className="font-heading font-bold text-sm text-[#102D43] flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#0891B2]" />
              <span>Ingest Custom Observation (CSV / GeoJSON)</span>
            </h4>
            <textarea
              rows={3}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={'id,latitude,longitude,size,speed,heading\nICE-U01,-64.2,10.7,Large,1.2,270'}
              className="w-full p-2.5 rounded-lg bg-[#F7FAFC] border border-[#DCE8EF] font-mono-data text-xs"
              aria-label="Paste CSV or GeoJSON iceberg observation"
            />
            <div className="flex gap-2">
              <button onClick={handleUploadCsv} className="flex-1 py-2 rounded-lg bg-[#0891B2] text-white font-semibold cursor-pointer">
                Ingest Target
              </button>
              <button
                onClick={() => setCsvText('id,latitude,longitude,size,speed,heading\nICE-CUSTOM-1,-64.3,11.2,Large,1.3,268')}
                className="px-3 py-2 rounded-lg border border-[#DCE8EF] text-[#0369A1] cursor-pointer"
              >
                Sample CSV
              </button>
            </div>
            {uploadMsg && <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-[#059669]">{uploadMsg}</div>}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   07. WEATHER & OCEAN MONITORING MODULE
   ============================================================================ */
export const WeatherOceanView: React.FC<{ weather: WeatherPoint[]; ocean: OceanPoint[]; dataMode: string }> = ({
  weather,
  ocean,
  dataMode,
}) => {
  const avgWind = weather.length ? (weather.reduce((s, w) => s + w.wind_speed_knots, 0) / weather.length).toFixed(1) : '24.0';
  const avgTemp = weather.length ? (weather.reduce((s, w) => s + w.air_temp_c, 0) / weather.length).toFixed(1) : '-9.5';
  const avgSst = ocean.length ? (ocean.reduce((s, o) => s + o.sea_surface_temp_c, 0) / ocean.length).toFixed(2) : '-1.10';
  const avgCurr = ocean.length ? (ocean.reduce((s, o) => s + o.current_speed_knots, 0) / ocean.length).toFixed(2) : '0.75';

  return (
    <div className="space-y-5">
      <div className="glacier-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE8EF] pb-3">
          <div>
            <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
              <CloudRain className="w-4 h-4 text-[#0891B2]" />
              <span>Southern Ocean Weather &amp; Ocean Dynamics</span>
            </h3>
            <p className="text-xs text-[#52677A]">
              Sources: ECMWF ERA5 Schema &amp; Copernicus CMEMS Schema • Mode: <strong>{dataMode}</strong>
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#E0F2FE] text-[#0369A1] font-mono-data text-xs font-semibold">
            {weather.length} Met Nodes • {ocean.length} Ocean Nodes
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-data">
          <div className="p-3.5 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
            <div className="text-[#52677A]">Sector Mean Wind</div>
            <div className="text-lg font-bold text-[#0369A1] mt-1">{avgWind} kts</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
            <div className="text-[#52677A]">Mean Air Temp</div>
            <div className="text-lg font-bold text-[#102D43] mt-1">{avgTemp} °C</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
            <div className="text-[#52677A]">Mean SST</div>
            <div className="text-lg font-bold text-[#0D9488] mt-1">{avgSst} °C</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF]">
            <div className="text-[#52677A]">Mean Current</div>
            <div className="text-lg font-bold text-[#0891B2] mt-1">{avgCurr} kts</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="border border-[#DCE8EF] rounded-xl overflow-hidden">
            <div className="px-3.5 py-2 bg-[#F7FAFC] border-b border-[#DCE8EF] font-heading font-bold text-xs text-[#102D43]">
              Atmospheric Grid Sample (Wind, Temp, Wave, Visibility)
            </div>
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-left text-xs font-mono-data">
                <thead className="bg-white text-[#52677A] border-b border-[#DCE8EF]">
                  <tr><th className="p-2">Coord</th><th className="p-2">Air</th><th className="p-2">Wind</th><th className="p-2">Wave</th><th className="p-2">Vis</th></tr>
                </thead>
                <tbody className="divide-y divide-[#DCE8EF]">
                  {weather.slice(0, 15).map((w, idx) => (
                    <tr key={idx}>
                      <td className="p-2">{w.latitude.toFixed(1)}°, {w.longitude.toFixed(1)}°</td>
                      <td className="p-2">{w.air_temp_c.toFixed(1)}°C</td>
                      <td className="p-2">{w.wind_speed_knots.toFixed(1)}kt @ {w.wind_direction_deg.toFixed(0)}°</td>
                      <td className="p-2">{w.wave_height_m.toFixed(1)}m</td>
                      <td className="p-2">{w.visibility_km.toFixed(1)}km</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border border-[#DCE8EF] rounded-xl overflow-hidden">
            <div className="px-3.5 py-2 bg-[#F7FAFC] border-b border-[#DCE8EF] font-heading font-bold text-xs text-[#102D43]">
              Oceanographic Grid Sample (Currents, SST, Salinity)
            </div>
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-left text-xs font-mono-data">
                <thead className="bg-white text-[#52677A] border-b border-[#DCE8EF]">
                  <tr><th className="p-2">Coord</th><th className="p-2">Current</th><th className="p-2">Dir</th><th className="p-2">SST</th><th className="p-2">PSU</th></tr>
                </thead>
                <tbody className="divide-y divide-[#DCE8EF]">
                  {ocean.slice(0, 15).map((o, idx) => (
                    <tr key={idx}>
                      <td className="p-2">{o.latitude.toFixed(1)}°, {o.longitude.toFixed(1)}°</td>
                      <td className="p-2">{o.current_speed_knots.toFixed(2)} kt</td>
                      <td className="p-2">{o.current_direction_deg.toFixed(0)}°</td>
                      <td className="p-2">{o.sea_surface_temp_c.toFixed(2)}°C</td>
                      <td className="p-2">{o.salinity_psu.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   09. RISK & POLARIS ANALYSIS MODULE
   ============================================================================ */
export const RiskPolarisView: React.FC = () => {
  const [conc, setConc] = useState(45);
  const [wind, setWind] = useState(25);
  const [wave, setWave] = useState(2.4);
  const [bergDist, setBergDist] = useState(18);
  const [riskResult, setRiskResult] = useState<{
    overall_risk: number;
    severity: string;
    dominant_factor: string;
    explanation: string;
    components: Record<string, number>;
  } | null>(null);

  const [iceClass, setIceClass] = useState('PC4');
  const [medIce, setMedIce] = useState(4);
  const [thinIce, setThinIce] = useState(3);
  const [openWater, setOpenWater] = useState(3);
  const [polarisRes, setPolarisRes] = useState<{
    rio: number;
    status: string;
    advisory: string;
    disclaimer: string;
  } | null>(null);

  useEffect(() => {
    apiFetch<typeof riskResult>('/api/risk/evaluate', {
      method: 'POST',
      body: JSON.stringify({
        concentration_pct: conc,
        wind_speed_knots: wind,
        wave_height_m: wave,
        min_iceberg_dist_km: bergDist,
        vessel_ice_class: iceClass,
      }),
    })
      .then(({ data }) => setRiskResult(data))
      .catch(() => {});
  }, [conc, wind, wave, bergDist, iceClass]);

  useEffect(() => {
    apiFetch<typeof polarisRes>('/api/polaris', {
      method: 'POST',
      body: JSON.stringify({
        ice_class: iceClass,
        ice_regime: [
          { ice_type: 'medium_first_year_ice', concentration_tenths: medIce },
          { ice_type: 'thin_first_year_ice', concentration_tenths: thinIce },
          { ice_type: 'open_water', concentration_tenths: openWater },
        ],
      }),
    })
      .then(({ data }) => setPolarisRes(data))
      .catch(() => {});
  }, [iceClass, medIce, thinIce, openWater]);

  return (
    <div className="space-y-5">
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
        <span>
          <strong>Research Implementation Notice:</strong> Automated POLARIS RIO and 5-pillar risk outputs do not constitute regulatory compliance certification. Qualified human ice-pilot and master review is mandatory.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 5-Pillar Risk Analyzer */}
        <div className="glacier-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#DCE8EF] pb-3">
            <h3 className="font-heading font-bold text-base text-[#102D43] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0891B2]" />
              <span>5-Pillar Environmental Risk Breakdown</span>
            </h3>
            <span className="font-mono-data font-bold text-sm text-[#0369A1]">
              {riskResult ? `${riskResult.overall_risk}/100` : '--'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="flex justify-between"><span>Sea-Ice Conc</span><span className="font-mono-data">{conc}%</span></div>
              <input type="range" min={0} max={100} value={conc} onChange={(e) => setConc(parseInt(e.target.value, 10))} className="w-full accent-[#0891B2]" />
            </div>
            <div>
              <div className="flex justify-between"><span>Wind Speed</span><span className="font-mono-data">{wind} kts</span></div>
              <input type="range" min={5} max={65} value={wind} onChange={(e) => setWind(parseInt(e.target.value, 10))} className="w-full accent-[#0891B2]" />
            </div>
            <div>
              <div className="flex justify-between"><span>Wave Height</span><span className="font-mono-data">{wave} m</span></div>
              <input type="range" min={0.5} max={8} step={0.2} value={wave} onChange={(e) => setWave(parseFloat(e.target.value))} className="w-full accent-[#0891B2]" />
            </div>
            <div>
              <div className="flex justify-between"><span>Nearest Iceberg</span><span className="font-mono-data">{bergDist} km</span></div>
              <input type="range" min={1} max={50} value={bergDist} onChange={(e) => setBergDist(parseInt(e.target.value, 10))} className="w-full accent-[#0891B2]" />
            </div>
          </div>

          {riskResult && (
            <div className="space-y-2.5 text-xs">
              {Object.entries(riskResult.components).map(([k, v]) => (
                <div key={k}>
                  <div className="flex justify-between mb-1">
                    <span className="capitalize text-[#52677A]">{k.replace(/_/g, ' ')}</span>
                    <span className="font-mono-data font-bold text-[#102D43]">{v}/100</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#E0F2FE]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${v}%`,
                        backgroundColor: v > 65 ? '#DC2626' : v > 40 ? '#D97706' : '#0891B2',
                      }}
                    />
                  </div>
                </div>
              ))}
              <p className="p-3 rounded-xl bg-[#F7FAFC] border border-[#DCE8EF] text-[#102D43] leading-relaxed">
                {riskResult.explanation}
              </p>
            </div>
          )}
        </div>

        {/* Interactive POLARIS Calculator */}
        <div className="glacier-card rounded-2xl p-5 space-y-4">
          <div className="border-b border-[#DCE8EF] pb-3">
            <h3 className="font-heading font-bold text-base text-[#102D43]">
              IMO MSC.1/Circ.1519 POLARIS Calculator
            </h3>
            <p className="text-xs text-[#52677A]">Computes Risk Index Outcome via backend POLARIS engine: RIO = Σ(Cᵢ × RIVᵢ)</p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-[#102D43] block mb-1">Vessel Polar Class</label>
              <select
                value={iceClass}
                onChange={(e) => setIceClass(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-[#F7FAFC] border border-[#DCE8EF] font-mono-data"
              >
                {['PC1', 'PC2', 'PC3', 'PC4', 'PC5', 'PC6', 'PC7', 'OpenWaterNonPolar'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between"><span>Medium First-Year Ice (tenths)</span><span className="font-mono-data font-bold">{medIce}/10</span></div>
              <input type="range" min={0} max={10} value={medIce} onChange={(e) => setMedIce(parseInt(e.target.value, 10))} className="w-full accent-[#0891B2]" />
            </div>
            <div>
              <div className="flex justify-between"><span>Thin First-Year Ice (tenths)</span><span className="font-mono-data font-bold">{thinIce}/10</span></div>
              <input type="range" min={0} max={10} value={thinIce} onChange={(e) => setThinIce(parseInt(e.target.value, 10))} className="w-full accent-[#0891B2]" />
            </div>
            <div>
              <div className="flex justify-between"><span>Open Water (tenths)</span><span className="font-mono-data font-bold">{openWater}/10</span></div>
              <input type="range" min={0} max={10} value={openWater} onChange={(e) => setOpenWater(parseInt(e.target.value, 10))} className="w-full accent-[#0891B2]" />
            </div>
          </div>

          {polarisRes && (
            <div
              className={`p-5 rounded-xl border text-center space-y-1.5 ${
                polarisRes.rio >= 0
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : polarisRes.rio >= -10
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-red-50 border-red-300 text-red-950'
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider">Risk Index Outcome (RIO)</div>
              <div className="font-mono-data text-3xl font-bold">
                {polarisRes.rio >= 0 ? `+${polarisRes.rio}` : polarisRes.rio}
              </div>
              <div className="text-xs font-bold uppercase">{polarisRes.status}</div>
              <p className="text-xs opacity-90">{polarisRes.advisory}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
