export type NavSectionId =
  | 'landing'
  | 'dashboard'
  | 'globe'
  | 'routes'
  | 'sea-ice'
  | 'icebergs'
  | 'weather-ocean'
  | 'vessel'
  | 'risk-polaris'
  | 'copilot'
  | 'simulator'
  | 'satellite'
  | 'analytics'
  | 'model-lab'
  | 'alerts'
  | 'reports'
  | 'methodology'
  | 'data-sources'
  | 'api-explorer'
  | 'settings';

export type DataMode = 'DEMO' | 'CACHED' | 'LIVE';

export interface Station {
  name: string;
  country: string;
  operator: string;
  latitude: number;
  longitude: number;
  elevation_m: number;
  type: string;
  status: string;
}

export interface SeaIcePoint {
  latitude: number;
  longitude: number;
  concentration_pct: number;
  thickness_m?: number;
  category: string;
  source?: string;
  timestamp?: string;
}

export interface SeaIceForecastPoint {
  latitude: number;
  longitude: number;
  current_concentration_pct: number;
  predicted_concentration_pct: number;
  uncertainty_std_pct?: number;
  delta_pct: number;
  category: string;
  lead_hours: number;
  confidence: number;
  timestamp: string;
}

export interface Iceberg {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  size_category: string;
  length_m: number;
  width_m: number;
  height_m?: number;
  estimated_draft_m?: number;
  mass_mt: number;
  velocity_knots: number;
  direction_deg: number;
  hazard_score: number;
  hazard_level: string;
  confidence: number;
  source: string;
  status: string;
}

export interface IcebergWaypoint {
  lead_hours: number;
  latitude: number;
  longitude: number;
  speed_knots: number;
  heading_deg: number;
  uncertainty_radius_km: number;
  timestamp: string;
}

export interface RouteWaypoint {
  seq: number;
  node_id: string;
  latitude: number;
  longitude: number;
  ice_concentration_pct: number;
  risk_score: number;
  cumulative_dist_nm: number;
  eta_hours: number;
  timestamp: string;
}

export interface CandidateRoute {
  route_name: string;
  route_type: string;
  total_distance_nm: number;
  total_distance_km: number;
  estimated_duration_hours: number;
  estimated_duration_days: number;
  estimated_fuel_mt: number;
  estimated_fuel_cost_usd: number;
  average_risk_score: number;
  peak_risk_score: number;
  average_ice_concentration_pct: number;
  explanation: string;
  waypoints: RouteWaypoint[];
}

export interface VesselTelemetry {
  name: string;
  call_sign: string;
  operator: string;
  ice_class: string;
  latitude: number;
  longitude: number;
  heading_deg: number;
  speed_knots: number;
  cruising_speed_knots: number;
  max_speed_knots: number;
  fuel_capacity_mt: number;
  fuel_remaining_mt: number;
  engine_status: string;
  voyage_progress_pct: number;
  destination: string;
  dest_lat: number;
  dest_lon: number;
  telemetry_status: string;
  is_live_ais: boolean;
  timestamp?: string;
}

export interface AlertItem {
  id: string;
  severity: 'Informational' | 'Advisory' | 'Elevated' | 'Critical';
  priority: string;
  type: string;
  title: string;
  message: string;
  metric?: string;
  source?: string;
  region?: string;
  recommended_human_review?: string;
  action: string;
  acknowledged?: boolean;
  triggered_at: string;
}

export interface WeatherPoint {
  latitude: number;
  longitude: number;
  air_temp_c: number;
  wind_speed_knots: number;
  wind_direction_deg: number;
  wave_height_m: number;
  wave_period_s?: number;
  pressure_hpa: number;
  visibility_km: number;
  timestamp?: string;
}

export interface OceanPoint {
  latitude: number;
  longitude: number;
  current_speed_knots: number;
  current_direction_deg: number;
  sea_surface_temp_c: number;
  salinity_psu: number;
  timestamp?: string;
}

export interface ModelBenchmark {
  model: string;
  lead_hours: number;
  mae: number;
  rmse: number;
  bias?: number;
  iiee_km2: number;
  inference_latency_ms?: number;
  validation_samples?: number;
  scientific_note?: string;
}

export interface DatasetSource {
  dataset_id: string;
  name: string;
  provider: string;
  product_version: string;
  spatial_coverage: string;
  spatial_resolution: string;
  temporal_coverage: string;
  license: string;
  citation: string;
  status: string;
  last_ingested: string;
}

export interface CopilotResponse {
  question: string;
  answer: string;
  tools_called: string[];
  evidence: Record<string, unknown>;
  epistemic_breakdown?: {
    observed_facts: string[];
    model_predictions: string[];
    simulated_data: string[];
    assumptions: string[];
    missing_information: string[];
    citations: string[];
  };
  data_mode: string;
  confidence: number;
  disclaimer: string;
  timestamp: string;
}
