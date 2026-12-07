# CRYOVANTA AI — AI & ML Methodology

## 1. Sea-Ice Concentration Forecasting (`app/ml/sea_ice_model.py`)

CRYOVANTA AI evaluates multiple models across **24h, 48h, 72h, and 168h (7-day)** lead times on a strictly chronological train/validation split (Days 1–15 training, Days 16–26 held-out future validation):

- **Gradient Boosting Regressor (`GradientBoostingRegressor`, n_estimators=60, max_depth=3)**
- **Random Forest Regressor (`RandomForestRegressor`, n_estimators=40, max_depth=6)**
- **Linear Autoregressive (`Ridge`, alpha=1.0)**
- **Persistence Baseline** ($y_{t+h} = y_t$)
- **Climatology Baseline** (training-window seasonal mean)

### Evaluation Metrics (`app/ml/evaluation/metrics.py`)
- **MAE (%)**: Mean Absolute Error in sea-ice concentration percentage.
- **RMSE (%)**: Root Mean Squared Error (used to calibrate forecast uncertainty bands).
- **Bias (%)**: Mean signed error ($\text{pred} - \text{true}$).
- **IIEE ($\text{km}^2$)**: Integrated Ice Edge Error at the 15% concentration contour (Goessling et al., 2016).
- **Inference Latency (ms)** and **Validation Sample Size ($N$)** measured directly during evaluation.

> **Scientific Integrity:** Metrics reported by `/api/model-metrics` and the Model Evaluation Laboratory are measured directly on the held-out chronological validation split — never fabricated or perturbed from ground truth.

## 2. Physics-Informed Iceberg Drift & Monte Carlo (`app/ml/trajectory_model.py`)

- Combines ocean current keel coupling ($\alpha = 0.85$), aerodynamic sail drag ($\beta = 0.028$) with Southern Hemisphere leftward Coriolis deflection ($-22^\circ$), historical inertia ($\gamma = 0.35$), and sea-ice packing damping.
- Executes 100–300 stochastic Monte Carlo perturbations across wind, current, and radar fix uncertainty to compute 50% core and 90% outer probability corridors.

## 3. Grounded AI Copilot (`app/services/ai_assistant.py`)

**CRYOVANTA COPILOT** executes backend inspection tools (`calculate_route`, `get_icebergs`, `get_sea_ice`, `calculate_polaris_rio`, `run_monte_carlo_iceberg`, `evaluate_fuel_lindqvist`, `simulator.run_simulation`) and structures every response with explicit epistemic separation:
- Observed / Baseline Facts
- Model Predictions
- Simulated Data
- Assumptions
- Missing Information
- Citations
