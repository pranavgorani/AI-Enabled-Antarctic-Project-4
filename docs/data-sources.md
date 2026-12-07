# CRYOVANTA AI — Data Sources & Provenance

CRYOVANTA AI separates **DEMO** (deterministic synthetic grids), **CACHED** (locally persisted observations with timestamps), and **LIVE** (external API feeds when credentials are configured). It never labels DEMO or CACHED data as LIVE.

| Provider / Dataset | Spatial Resolution | Cadence | License | Authentication |
| :--- | :--- | :--- | :--- | :--- |
| **NSIDC-0081 v2.0** (DMSP SSMIS Sea Ice) | 25 km Polar Stereographic | Daily | CC BY 4.0 | Optional `NASA_EARTHDATA_TOKEN` |
| **ECMWF ERA5** (Copernicus CDS Winds & Waves) | 0.25° atm / 0.5° wave | Hourly | Copernicus Open Access | Optional `CDS_API_KEY` |
| **Copernicus Marine (CMEMS)** (`GLOBAL_ANALYSISFORECAST_PHY_001_024`) | 1/12° (~8 km) | Daily / 10-day forecast | Copernicus Marine Open | Optional `COPERNICUS_MARINE_USERNAME`, `COPERNICUS_MARINE_PASSWORD` |
| **BYU / US NIC Antarctic Iceberg Database** | Point radar tracking | Weekly / Event | Public Domain / Open | Public catalog schema |
| **SCAR / Natural Earth Antarctic Coastline** | Vector polygon mask | Static reference | Public Domain | Bundled land/ice-shelf mask |

## Validated Antarctic Research Stations Included

- **Maitri Research Station (India, NCPOR/MoES)**: `-70.767°S, 11.731°E`
- **Bharati Research Station (India, NCPOR/MoES)**: `-69.407°S, 76.195°E`
- **Dakshin Gangotri (India, Historic)**: `-70.083°S, 12.000°E`
- **Neumayer Station III (Germany, AWI)**: `-70.674°S, -8.274°E`
- **Troll Station (Norway, NPI)**: `-72.011°S, 2.535°E`
- **Halley VI (UK, BAS)**: `-75.583°S, -26.200°E`
- **Syowa Station (Japan, NIPR)**: `-69.006°S, 39.584°E`
- **Princess Elisabeth (Belgium, IPF)**: `-71.949°S, 23.348°E`
- **McMurdo Station (USA, USAP)**: `-77.842°S, 166.686°E`
- **Rothera Research Station (UK, BAS)**: `-67.568°S, -68.125°E`
