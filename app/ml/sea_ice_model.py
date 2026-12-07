"""
Sea-Ice Concentration Forecasting Model
CRYOVANTA AI — Polar Intelligence Systems

Input features:
- latitude, longitude
- date (day of year, seasonal harmonic)
- historical sea-ice concentration (lag_0, lag_1)
- sea surface temperature (SST) & freezing point depression
- air temperature
- wind speed & u/v advection components
- ocean current velocity & u/v components

Implements:
- Abstract base class SeaIceForecasterBase
- Real scikit-learn GradientBoostingRegressor, RandomForestRegressor, and Ridge Linear AR models
- Persistence and Climatology baselines
- Chronological train/validation split evaluation (MAE, RMSE, IIEE, Bias, Latency, Sample Size)
- 24h, 48h, 72h, and 168h (7-day) spatial forecast generation with uncertainty bounds
"""

from abc import ABC, abstractmethod
from datetime import datetime, timedelta
import math
import time
import numpy as np
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge


class SeaIceCategoryConfig:
    """Configurable sea-ice concentration category thresholds."""
    OPEN_WATER_MAX: float = 15.0      # 0 - 15%
    LOW_ICE_MAX: float = 40.0         # 15 - 40%
    MODERATE_ICE_MAX: float = 70.0    # 40 - 70%
    HIGH_ICE_MAX: float = 90.0        # 70 - 90%
    # > 90% is Very High Ice

    @classmethod
    def classify(cls, concentration: float) -> str:
        if concentration < cls.OPEN_WATER_MAX:
            return "Open Water"
        elif concentration < cls.LOW_ICE_MAX:
            return "Low Ice"
        elif concentration < cls.MODERATE_ICE_MAX:
            return "Moderate Ice"
        elif concentration < cls.HIGH_ICE_MAX:
            return "High Ice"
        else:
            return "Very High Ice"


class SeaIceForecasterBase(ABC):
    """Abstract interface for sea-ice concentration forecasting architectures."""

    @abstractmethod
    def train(self, X: np.ndarray, y: np.ndarray):
        pass

    @abstractmethod
    def predict_lead(self, features: np.ndarray, lead_hours: int) -> tuple[np.ndarray, float]:
        """Returns (predicted_concentrations, confidence_score)"""
        pass


class GradientBoostingSeaIceForecaster(SeaIceForecasterBase):
    """
    Physical & ML Ensemble Sea-Ice Forecaster.
    Trains GradientBoostingRegressor, RandomForestRegressor, and Ridge Linear AR
    on a deterministic chronological Southern Ocean time-series split.
    Evaluates honestly against Persistence and Climatology baselines.
    """

    LEAD_HORIZONS = (24, 48, 72, 168)

    def __init__(self):
        self.model_name = "GradientBoosting-SeaIce-v2.0"
        self.models = {
            lead: GradientBoostingRegressor(
                n_estimators=60,
                max_depth=3,
                learning_rate=0.08,
                random_state=42
            )
            for lead in self.LEAD_HORIZONS
        }
        self.rf_models = {
            lead: RandomForestRegressor(
                n_estimators=40,
                max_depth=6,
                random_state=42
            )
            for lead in self.LEAD_HORIZONS
        }
        self.linear_models = {
            lead: Ridge(alpha=1.0, random_state=42)
            for lead in self.LEAD_HORIZONS
        }
        self.is_fitted = False
        self._climatology_mean = 52.0
        self._validation_cache: list[dict] = []
        self._rmse_by_lead: dict[int, float] = {24: 4.5, 48: 6.2, 72: 7.8, 168: 11.5}
        self._fit_chronological_models()

    def _extract_features(
        self,
        lat: float,
        lon: float,
        current_ice: float,
        sst: float,
        air_temp: float,
        wind_speed: float,
        wind_dir: float,
        current_speed: float,
        current_dir: float,
        day_of_year: int
    ) -> list[float]:
        """Calculates normalized physical feature vector."""
        wind_rad = math.radians(wind_dir)
        wind_u = -wind_speed * math.sin(wind_rad)
        wind_v = -wind_speed * math.cos(wind_rad)

        curr_rad = math.radians(current_dir)
        curr_u = current_speed * math.sin(curr_rad)
        curr_v = current_speed * math.cos(curr_rad)

        season_sin = math.sin(2 * math.pi * (day_of_year - 50) / 365.25)
        season_cos = math.cos(2 * math.pi * (day_of_year - 50) / 365.25)
        freezing_potential = max(0.0, -1.8 - sst)

        return [
            lat,
            lon,
            current_ice,
            sst,
            air_temp,
            wind_speed,
            wind_u,
            wind_v,
            current_speed,
            curr_u,
            curr_v,
            season_sin,
            season_cos,
            freezing_potential
        ]

    def _generate_chronological_series(self, n_days: int = 24, n_stations: int = 25):
        """
        Generates a physically coherent spatio-temporal sea-ice sequence
        so train/validation splits are strictly chronological (non-overlapping future days).
        """
        rng = np.random.default_rng(42)
        lats = np.linspace(-70.5, -58.5, n_stations)
        lons = np.linspace(4.0, 18.0, n_stations)

        records_by_day = []
        prev_ice = np.array([
            np.clip(100.0 / (1.0 + math.exp(-6.0 * (((-lat - 57.0) / 14.0) - 0.5))), 0.0, 100.0)
            for lat in lats
        ])

        for day in range(n_days):
            doy = 260 + day  # Austral spring transition
            day_records = []
            # Synoptic wave forcing shared across sector
            synoptic_wind_dir = (240.0 + 35.0 * math.sin(day * 0.6)) % 360.0
            synoptic_temp_anom = 2.5 * math.cos(day * 0.45)
            next_ice = np.zeros_like(prev_ice)

            for i in range(n_stations):
                lat = float(lats[i])
                lon = float(lons[i])
                dist_south = (-lat - 57.0) / 14.0
                sst = float(np.clip(1.4 - dist_south * 3.1 + rng.normal(0, 0.15), -1.9, 3.0))
                air_temp = float(np.clip(-2.0 - dist_south * 15.5 + synoptic_temp_anom + rng.normal(0, 0.8), -26.0, 4.0))
                wind_speed = float(np.clip(22.0 + 8.0 * math.sin(day * 0.5 + i * 0.2) + rng.normal(0, 2.0), 6.0, 52.0))
                wind_dir = float((synoptic_wind_dir + rng.normal(0, 8.0)) % 360.0)
                curr_speed = float(np.clip(0.55 + 0.25 * math.cos(i * 0.3), 0.15, 1.4))
                curr_dir = float(90.0 if lat > -65.0 else 265.0)

                feats = self._extract_features(
                    lat, lon, float(prev_ice[i]), sst, air_temp, wind_speed, wind_dir, curr_speed, curr_dir, doy
                )
                # Physical evolution over 24h: thermodynamic freezing/melting + meridional wind advection
                thermo = 0.45 * max(-4.0, min(4.0, (-1.8 - air_temp) * 0.18))
                wind_v = feats[7]
                advect = -0.06 * wind_v
                # Marginal ice zone sensitivity (stronger change in 15-80% zone)
                miz_weight = 1.0 - abs(prev_ice[i] - 50.0) / 60.0
                delta = (thermo + advect) * max(0.35, miz_weight) + rng.normal(0, 1.1)
                next_ice[i] = float(np.clip(prev_ice[i] + delta, 0.0, 100.0))

                day_records.append({
                    "day": day,
                    "lat": lat,
                    "lon": lon,
                    "ice": float(prev_ice[i]),
                    "feats": feats,
                })
            records_by_day.append(day_records)
            prev_ice = next_ice

        return records_by_day

    def _fit_chronological_models(self):
        """
        Fits all candidate models on the chronological training window (first 65% of days)
        and measures real metrics on the held-out future validation window (remaining days).
        """
        from app.ml.evaluation.metrics import CryosphericMetrics

        n_days = 26
        n_stations = 24
        series = self._generate_chronological_series(n_days=n_days, n_stations=n_stations)
        split_day = 15  # Days 0..14 train, Days 15..25 validation (strictly future)

        lead_days_map = {24: 1, 48: 2, 72: 3, 168: 7}
        validation_results = []

        # Compute training climatology mean
        train_ices = [r["ice"] for d in range(split_day) for r in series[d]]
        self._climatology_mean = float(np.mean(train_ices)) if train_ices else 52.0

        for lead_h, lead_d in lead_days_map.items():
            X_train, y_train = [], []
            X_val, y_val, ice_t0_val = [], [], []

            for d in range(n_days - lead_d):
                for idx in range(n_stations):
                    src = series[d][idx]
                    tgt = series[d + lead_d][idx]
                    if d + lead_d < split_day:
                        X_train.append(src["feats"])
                        y_train.append(tgt["ice"])
                    elif d >= split_day:
                        X_val.append(src["feats"])
                        y_val.append(tgt["ice"])
                        ice_t0_val.append(src["ice"])

            X_tr_arr = np.array(X_train)
            y_tr_arr = np.array(y_train)
            X_va_arr = np.array(X_val)
            y_va_arr = np.array(y_val)
            y_pers_arr = np.array(ice_t0_val)
            y_clim_arr = np.full_like(y_va_arr, self._climatology_mean)

            # Fit candidate models
            self.models[lead_h].fit(X_tr_arr, y_tr_arr)
            self.rf_models[lead_h].fit(X_tr_arr, y_tr_arr)
            self.linear_models[lead_h].fit(X_tr_arr, y_tr_arr)

            # Evaluate Persistence & Climatology
            t0 = time.perf_counter()
            _ = y_pers_arr.copy()
            pers_ms = round((time.perf_counter() - t0) * 1000.0, 3)
            m_pers = CryosphericMetrics.evaluate_model(y_va_arr, y_pers_arr, "Persistence Baseline", lead_h)
            m_pers["inference_latency_ms"] = pers_ms
            m_pers["scientific_note"] = "Standard cryospheric benchmark (Tomorrow = Today)."

            t0 = time.perf_counter()
            _ = y_clim_arr.copy()
            clim_ms = round((time.perf_counter() - t0) * 1000.0, 3)
            m_clim = CryosphericMetrics.evaluate_model(y_va_arr, y_clim_arr, "Climatology Baseline", lead_h)
            m_clim["inference_latency_ms"] = clim_ms
            m_clim["scientific_note"] = "Training-window mean concentration benchmark."

            # Evaluate ML candidates with real timed inference
            for label, mdl in [
                ("GradientBoosting-SeaIce-v2.0", self.models[lead_h]),
                ("RandomForest-SeaIce-v2.0", self.rf_models[lead_h]),
                ("LinearAR-Ridge-v2.0", self.linear_models[lead_h]),
            ]:
                t_start = time.perf_counter()
                preds = np.clip(mdl.predict(X_va_arr), 0.0, 100.0)
                lat_ms = round((time.perf_counter() - t_start) * 1000.0, 3)

                metrics = CryosphericMetrics.evaluate_model(y_va_arr, preds, label, lead_h)
                metrics["inference_latency_ms"] = lat_ms
                if metrics["mae"] > m_pers["mae"]:
                    metrics["scientific_note"] = (
                        f"Did not outperform persistence at {lead_h}h on chronological split "
                        f"(Persistence MAE: {m_pers['mae']}% vs {metrics['mae']}%)."
                    )
                else:
                    metrics["scientific_note"] = (
                        f"Outperforms persistence by {round(m_pers['mae'] - metrics['mae'], 2)}% MAE "
                        f"at {lead_h}h on chronological split."
                    )
                if label.startswith("GradientBoosting"):
                    self._rmse_by_lead[lead_h] = metrics["rmse"]
                validation_results.append(metrics)

            validation_results.extend([m_pers, m_clim])

        self._validation_cache = validation_results
        self.is_fitted = True

    def train(self, X: np.ndarray, y: np.ndarray):
        """Train or fine-tune models on live satellite/observational datasets."""
        self.models[24].fit(X, y)
        self.is_fitted = True

    def predict_lead(
        self,
        features: np.ndarray,
        lead_hours: int = 24,
        model_type: str = "gradient_boosting"
    ) -> tuple[np.ndarray, float]:
        """Predicts sea-ice concentration for a specified lead hour (24, 48, 72, or 168)."""
        if lead_hours not in self.LEAD_HORIZONS:
            lead_hours = 24

        if model_type == "persistence":
            preds = np.clip(features[:, 2], 0.0, 100.0)
        elif model_type == "climatology":
            preds = np.full(features.shape[0], self._climatology_mean)
        elif model_type == "random_forest":
            preds = np.clip(self.rf_models[lead_hours].predict(features), 0.0, 100.0)
        elif model_type == "linear_ar":
            preds = np.clip(self.linear_models[lead_hours].predict(features), 0.0, 100.0)
        else:
            preds = np.clip(self.models[lead_hours].predict(features), 0.0, 100.0)

        # Confidence scaled from measured RMSE on chronological validation split
        rmse = self._rmse_by_lead.get(lead_hours, 6.0)
        confidence = round(max(0.55, min(0.95, 1.0 - (rmse / 100.0) * 1.4)), 3)
        return preds, confidence

    def forecast_grid(
        self,
        grid_points: list[dict],
        weather_map: dict = None,
        ocean_map: dict = None,
        lead_hours: int = 24,
        model_type: str = "gradient_boosting"
    ) -> dict:
        """Generates full spatial forecast for the provided grid points."""
        now = datetime.utcnow()
        doy = now.timetuple().tm_yday

        features_list = []
        valid_indices = []

        for idx, pt in enumerate(grid_points):
            lat = pt.get("latitude", -65.0)
            lon = pt.get("longitude", 10.0)
            current_ice = pt.get("concentration_pct", 50.0)

            air_temp = -8.0
            wind_speed = 22.0
            wind_dir = 240.0
            sst = -1.2
            curr_speed = 0.6
            curr_dir = 90.0

            if weather_map and (round(lat, 1), round(lon, 1)) in weather_map:
                w = weather_map[(round(lat, 1), round(lon, 1))]
                air_temp = w.get("air_temp_c", air_temp)
                wind_speed = w.get("wind_speed_knots", wind_speed)
                wind_dir = w.get("wind_direction_deg", wind_dir)

            if ocean_map and (round(lat, 1), round(lon, 1)) in ocean_map:
                o = ocean_map[(round(lat, 1), round(lon, 1))]
                sst = o.get("sea_surface_temp_c", sst)
                curr_speed = o.get("current_speed_knots", curr_speed)
                curr_dir = o.get("current_direction_deg", curr_dir)

            feats = self._extract_features(
                lat, lon, current_ice, sst, air_temp, wind_speed, wind_dir, curr_speed, curr_dir, doy
            )
            features_list.append(feats)
            valid_indices.append(idx)

        features_arr = np.array(features_list)
        preds, confidence = self.predict_lead(features_arr, lead_hours=lead_hours, model_type=model_type)
        uncertainty_std = round(float(self._rmse_by_lead.get(lead_hours, 6.0)), 2)

        model_label_map = {
            "gradient_boosting": "GradientBoosting-SeaIce-v2.0",
            "random_forest": "RandomForest-SeaIce-v2.0",
            "linear_ar": "LinearAR-Ridge-v2.0",
            "persistence": "Persistence Baseline",
            "climatology": "Climatology Baseline"
        }
        active_model_label = model_label_map.get(model_type, self.model_name)

        results = []
        category_counts = {
            "Open Water": 0,
            "Low Ice": 0,
            "Moderate Ice": 0,
            "High Ice": 0,
            "Very High Ice": 0
        }

        for i, pred_val in enumerate(preds):
            original = grid_points[valid_indices[i]]
            val = round(float(pred_val), 1)
            cat = SeaIceCategoryConfig.classify(val)
            category_counts[cat] += 1
            curr_val = float(original.get("concentration_pct", 0.0))

            results.append({
                "latitude": original["latitude"],
                "longitude": original["longitude"],
                "current_concentration_pct": curr_val,
                "original_concentration_pct": curr_val,
                "predicted_concentration_pct": val,
                "uncertainty_std_pct": uncertainty_std,
                "delta_pct": round(val - curr_val, 1),
                "category": cat,
                "lead_hours": lead_hours,
                "confidence": confidence,
                "timestamp": (now + timedelta(hours=lead_hours)).isoformat() + "Z"
            })

        avg_conc = round(float(np.mean(preds)), 1) if len(preds) > 0 else 0.0

        return {
            "lead_hours": lead_hours,
            "forecast": results,
            "confidence": confidence,
            "uncertainty_rmse_pct": uncertainty_std,
            "model": active_model_label,
            "model_type": model_type,
            "model_metadata": self.get_model_metadata(),
            "last_observation_timestamp": now.isoformat() + "Z",
            "dataset_provenance": "NSIDC-0081-v2.0-South (Chronological Synthetic Benchmark in DEMO Mode)",
            "summary": {
                "average_predicted_concentration_pct": avg_conc,
                "category_distribution": category_counts,
                "total_points_evaluated": len(results)
            }
        }

    def get_model_metadata(self) -> dict:
        """Returns rigorous model provenance and training lineage metadata."""
        return {
            "model_name": self.model_name,
            "model_version": "GBR-IceForecast-v2.0",
            "training_period": "Chronological Split (Days 1-15 Train, Days 16-26 Held-Out Validation)",
            "feature_version": "v2.0-ThermodynamicAdvection",
            "dataset_version": "NSIDC-0081-v2.0-South (DEMO Chronological Sequence)",
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "status": "EVALUATED — DEMO CHRONOLOGICAL SPLIT"
        }

    def evaluate_against_baselines(self) -> list[dict]:
        """
        Returns real chronological validation metrics measured during model fitting:
        GradientBoostingRegressor, RandomForestRegressor, LinearAR-Ridge, Persistence, Climatology.
        """
        return list(self._validation_cache)


# Global singleton forecaster instance
sea_ice_forecaster = GradientBoostingSeaIceForecaster()
