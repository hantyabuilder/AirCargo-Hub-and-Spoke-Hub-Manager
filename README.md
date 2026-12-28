# AirCargo Hub & Spoke Network Manager

[![License: MIT](https://img.shields.io/badge/License-MIT-0B1526.svg)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-1D4ED8.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-3178C6.svg)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4.svg)](https://tailwindcss.com/)
[![Sponsor](https://img.shields.io/badge/Sponsor-Support%20This%20Project-EA4AAA.svg)](#support--funding)

An open-source aviation operations control center for organizing global and regional airports into a structured **hub-and-spoke cargo hierarchy**, mapping airline corridor lanes, and simulating multi-leg air freight transit paths with automated bottleneck and Cargo MCT validation.

> **Vision:** Democratize air cargo network intelligence and hub-and-spoke routing so independent freight forwarders, regional airlines, logistics researchers, and emerging-market airport operators can plan resilient, cost-transparent air freight corridors without expensive proprietary network-planning suites.

---

## Key Features

### 1. 4-Tier Airport Master Registry & Auto-Tier Classifier
- Pre-loaded with **42 global and Indonesian airports** (11 Tier 1 Mega-Hubs, 11 Tier 2 Regional Gateway Hubs, 16 Tier 3 Commercial Spokes, and 4 Tier 4 Charter/Excluded fields) with full operational metadata: `IATA`, `ICAO`, name, city, country, region, runway length (`m`), max aircraft class, 24/7 customs availability, cold chain readiness, and Cargo Minimum Connect Time (`MCT` in minutes).
- **Configurable Auto-Tier Rule Engine** that automatically classifies airports into:
  - **Tier 1: Global Mega-Hub** (default: runway `>= 3600m`, scheduled service, 24/7 customs, cold chain certified)
  - **Tier 2: Regional Gateway Hub** (default: runway `>= 2800m`, scheduled service, 24/7 customs)
  - **Tier 3: Commercial Spoke** (default: runway `>= 1800m`, scheduled service)
  - **Tier 4: Charter / Excluded** (short runway or non-scheduled fields)
- **RFC-4180 CSV Bulk Importer** compatible with open-source datasets such as [OurAirports](https://ourairports.com/data/), supporting automatic feet-to-meters runway conversion, live classification previews, and one-click re-classification of existing records.
- Multi-facet filtering by Tier, Region, Aircraft Class capability, and Cold Chain support, plus sortable columns and full Add/Edit/Delete management.

### 2. Hub-and-Spoke Topology Mapper
- Pre-loaded with **76 corridor lanes** spanning Indonesia, Southeast Asia, East Asia, Middle East, Europe, North America, Oceania, and South Asia — including scheduled freighters, belly cargo, and backhaul/empty-leg repositioning opportunities.
- **Interactive SVG Network Map** with toggleable **Indonesia & APAC** and **Global** projections, subtle landmass context, clickable airport nodes, parent-child link overlays, and highlighted backhaul/empty-leg arcs.
- **Parent-Child Hierarchy & Corridor Lane Manager** allowing planners to assign Tier 3 spokes to Tier 2 regional hubs and Tier 2 hubs to Tier 1 mega-hubs, and manage lane attributes: airline/operator, service type (`Belly Cargo`, `Scheduled Freighter`, `Charter/Empty Leg`), aircraft class, weekly frequency, available capacity (`kg`), base rate (`$/kg`), transit time (`hrs`), traffic rights (`3rd/4th Freedom`, `5th Freedom`, `ASEAN Open Skies`), dangerous goods acceptance, cold chain capability, transfer buffer window (`mins`), and backhaul discount (`%`).

### 3. Multi-Leg Route Finder & Bottleneck Simulator
- Calculates cycle-free **1-Leg (Direct)**, **2-Leg (1 Hub Transit)**, and **3-Leg (Spoke → Regional Hub → Mega-Hub → Destination)** paths for any origin/destination pair, cargo weight (`kg`), and special handling requirement (`General`, `Cold Chain`, `Dangerous Goods`).
- Optional **Hub Transfer Window override** (`90m`–`360m` or scheduled default) to stress-test tight connections.
- **Automated validation on every route:**
  - **Cargo MCT Compliance:** Flags `pass`, `tight`, and `fail` transfer windows against each hub's Cargo MCT requirement.
  - **Aircraft & Capacity Bottlenecks:** Warns or blocks when feeder aircraft class or available payload capacity cannot safely accommodate the requested shipment.
  - **Special Handling & Customs Checks:** Validates Cold Chain certification, Dangerous Goods eligibility, Tier 4 charter exposure, and limited customs hours.
  - **Cost & Backhaul Intelligence:** Computes total flight time, transfer time, all-in rate (`$/kg` including hub handling fees), total estimated cost, and highlights **Empty Leg / Backhaul Discount** savings.

### 4. Network Analytics & Gap Summary
- Real-time KPI summary covering Total Active Airports by Tier, Total Mapped Lanes, Weekly Frequency, Average Hub Cargo MCT (overall, T1, and T2), Service Mix, Regional Cold Chain Coverage, and **Underserved Spokes** needing feeder links (with one-click jump to map feeder connections).
- **Zero-Backend Local Persistence:** Automatically persists workspace edits in browser `localStorage`, with full **JSON backup/restore**, **Airports CSV export**, **Lanes CSV export**, and one-click reset to the seed database.

---

## Architecture

The application is designed as a modular, client-side React 19 + TypeScript single-page application with decoupled pure-logic engines that are independently unit-testable.

```mermaid
flowchart TB
    subgraph UI["React 19 Operations Control UI"]
        SB["Sidebar & Persistence Controls"]
        OV["Network Overview & Gap Summary"]
        REG["Airport Registry & CSV Importer"]
        TOP["Topology Mapper (SVG Map / Tree / Lanes)"]
        SIM["Multi-Leg Route & Bottleneck Simulator"]
    end

    subgraph Engines["Pure TypeScript Domain Engines (src/utils/)"]
        CLF["classifier.ts<br/>Auto-Tier Rules & CSV Parser"]
        RTG["routing.ts<br/>1/2/3-Leg Pathfinding & MCT/Bottleneck Checks"]
        ANL["analytics.ts<br/>Tier Metrics, Reachability & Gap Finder"]
    end

    subgraph Data["State & Local Persistence"]
        SEED["seedData.ts<br/>42 Airports · 76 Corridor Lanes"]
        LS[("localStorage<br/>aircargo_hub_spoke_state_v1")]
        IO["JSON Backup / Restore<br/>Airports & Lanes CSV Export"]
    end

    SEED --> LS
    LS <--> SB
    SB <--> IO

    REG --> CLF
    CLF --> LS

    TOP <--> LS
    SIM --> RTG
    RTG --> LS
    OV --> ANL
    ANL --> LS
```

### Project Structure

```text
├── .github/
│   └── FUNDING.yml              # GitHub Sponsors & donation links
├── src/
│   ├── components/              # UI modules (Overview, Registry, Topology, Simulator, Sidebar, TopBar)
│   ├── data/
│   │   └── seedData.ts          # 42 airports, 76 corridor lanes, sample OurAirports CSV
│   ├── types/
│   │   └── cargo.ts             # Shared TypeScript interfaces and default classifier rules
│   ├── utils/
│   │   ├── analytics.ts         # Network KPIs, reachability BFS, underserved gap analysis
│   │   ├── analytics.test.ts    # Unit tests for analytics engine
│   │   ├── classifier.ts        # Auto-tier classifier, RFC-4180 CSV parser & exporters
│   │   ├── classifier.test.ts   # Unit tests for classifier & CSV parsing
│   │   ├── routing.ts           # Multi-leg route finder & MCT/bottleneck validator
│   │   ├── routing.test.ts      # Unit tests for routing engine
│   │   └── storage.ts           # localStorage load/save & file download helper
│   ├── App.tsx                  # Workspace shell & cross-module navigation
│   ├── index.css                # Tailwind v4 theme & scrollbar styling
│   └── main.tsx                 # React entry point
├── LICENSE                      # MIT License
├── package.json
└── README.md
```

---

## Quick Start & Installation

### Prerequisites
- **Node.js** `>= 20.x` (LTS recommended)
- **npm** `>= 10.x`

### Local Development

```bash
# 1. Clone the repository
git clone https://github.com/<your-org>/aircargo-hub-spoke-manager.git
cd aircargo-hub-spoke-manager

# 2. Install dependencies
npm install

# 3. Start the development server (runs on http://localhost:3000)
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite dev server on `http://localhost:3000` |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run clean` | Removes build artifacts (`dist/` and `server.js`) |

### Running Unit Tests

The pure-logic engines (`classifier`, `routing`, and `analytics`) are tested with Node's built-in test runner via `tsx`:

```bash
npx tsx --test src/utils/classifier.test.ts src/utils/routing.test.ts src/utils/analytics.test.ts
```

---

## CSV Dataset Import Schema

Open **Airport Registry → Import CSV** to bulk-import airports from spreadsheets or open datasets such as [OurAirports](https://ourairports.com/data/). Header matching is case-insensitive and supports both AirCargo native column names and OurAirports aliases.

| Field | Accepted Header Aliases | Format / Notes |
| :--- | :--- | :--- |
| **IATA Code** *(required)* | `iata`, `iata_code`, `code` | 3-letter uppercase IATA code (falls back to last 3 chars of ICAO if omitted) |
| **ICAO Code** | `icao`, `icao_code`, `ident`, `gps_code` | 4-letter ICAO identifier |
| **Airport Name** | `name`, `airport_name` | Quoted strings with commas supported (RFC-4180) |
| **City** | `city`, `municipality` | City or municipality name |
| **Country** | `country`, `iso_country` | Full country name or ISO 2-letter code (e.g., `ID`, `SG`, `JP`, `GB`) |
| **Region** | `region`, `continent` | Region name or continent code (`AS`, `EU`, `NA`, `SA`, `AF`, `OC`) |
| **Runway Length (m)** | `runway_length_m`, `runway_m`, `length_m` | Integer meters; if omitted, uses `runway_length_ft` or `type` fallback |
| **Runway Length (ft)** | `runway_length_ft`, `length_ft`, `runway_ft` | Automatically converted to meters (`× 0.3048`) |
| **Airport Type** | `type`, `airport_type` | Fallback when no runway column exists (`large_airport` → `3400m`, `medium_airport` → `2400m`) |
| **Scheduled Service** | `scheduled_service`, `scheduled` | `yes`/`no`, `true`/`false`, `1`/`0`, `y` |
| **24/7 Customs** | `customs_247`, `customs`, `customs247` | Boolean; defaults based on runway length (`>= 3200m`) if absent |
| **Cold Chain** | `cold_chain`, `coldchain` | Boolean; defaults based on runway length (`>= 3500m`) if absent |
| **Cargo MCT (mins)** | `cargo_mct_mins`, `mct_mins`, `mct` | Integer minutes (`>= 30`); defaults to `170` (with 24/7 customs) or `125` |
| **Tier** | `tier` | Optional explicit tier override when Auto-Classify is toggled off |
| **Parent Hub** | `parent_hub_iata`, `parent_hub`, `parent` | Optional 3-letter parent hub IATA code |
| **Coordinates** | `lat`, `latitude_deg`, `latitude` / `lon`, `lng`, `longitude_deg`, `longitude` | Decimal degrees for Topology Map placement |

### Sample CSV (OurAirports-Compatible)

```csv
iata_code,ident,name,municipality,iso_country,continent,runway_length_m,scheduled_service,customs_247,cold_chain,cargo_mct_mins,latitude_deg,longitude_deg
KDI,WAWW,"Haluoleo Airport",Kendari,ID,AS,2500,yes,no,no,120,-4.0816,122.4182
GTO,WAMG,"Djalaluddin Airport",Gorontalo,ID,AS,2500,yes,no,no,120,0.6371,122.8498
TKG,WILL,"Radin Inten II International Airport",Bandar Lampung,ID,AS,3000,yes,no,yes,135,-5.2423,105.1789
SOQ,WASS,"Domine Eduard Osok Airport",Sorong,ID,AS,2500,yes,no,yes,130,-0.8919,131.2877
BDO,WICC,"Husein Sastranegara Airport",Bandung,ID,AS,2250,yes,no,no,125,-6.9006,107.5763
TPE,RCTP,"Taiwan Taoyuan International Airport",Taipei,TW,AS,3800,yes,yes,yes,165,25.0777,121.2328
KIX,RJBB,"Kansai International Airport",Osaka,JP,AS,4000,yes,yes,yes,170,34.4347,135.2441
LHR,EGLL,"London Heathrow Airport",London,GB,EU,3902,yes,yes,yes,210,51.4700,-0.4543
```

---

## Roadmap

- [ ] **Live Schedule & Open Data Connectors:** Optional connectors to sync airport runways and NOTAM/curfew updates from OurAirports and public aviation feeds.
- [ ] **Corridor Lane CSV Bulk Import:** Match the existing Airports CSV workflow with bulk lane ingestion and validation previews.
- [ ] **CO₂ & Emissions Estimator:** Per-leg fuel burn and carbon intensity estimates comparing wide-body freighter vs. belly cargo routes.
- [ ] **ULD / Volumetric Weight Calculator:** Dimension-based chargeable weight (`cm` / `kg`) and pallet compatibility checks (`PMC`, `PAG`, `AKE`).
- [ ] **Multi-Scenario Comparison:** Side-by-side comparison of saved routing scenarios and hub disruption simulations.
- [ ] **Optional Self-Hosted Sync Backend:** Plug-in PostgreSQL / REST sync layer for multi-planner teams that outgrow browser-local storage.

---

## Contributing

Contributions from aviation ops specialists, freight forwarders, data engineers, and frontend developers are warmly welcome!

1. **Fork the repository** and create a feature branch (`git checkout -b feat/your-feature`).
2. **Keep pure domain logic decoupled** under `src/utils/` and add unit tests (`*.test.ts`) for any changes to classification, routing, or analytics rules.
3. **Verify before opening a PR:**
   ```bash
   npm run lint
   npm run build
   npx tsx --test src/utils/*.test.ts
   ```
4. **Open a Pull Request** describing the operational problem solved, screenshots for UI changes, and any new CSV schema fields.

---

## Support & Funding

AirCargo Hub & Spoke Network Manager is free and open source under the MIT License. Community and corporate sponsorships directly fund:

- **Open Aviation Datasets:** Curating and verifying runway specs, Cargo MCT benchmarks, cold chain certifications, and regional customs hours across underserved Asia-Pacific and global spokes.
- **Cloud & Test Infrastructure:** Hosting public demo environments, automated CI/regression pipelines, and open data mirror endpoints.
- **Maintenance & Documentation:** Reviewing community contributions, publishing regional corridor templates, and expanding freight compliance documentation.

### Sponsorship Tiers

| Tier | Suggested Contribution | Recognition & Benefits |
| :--- | :--- | :--- |
| **Community Supporter** | `$10–$25 / month` (or one-time) | Listed in project supporters, priority issue triage, and direct influence on roadmap polls. |
| **Logistics Partner** | `$150–$500 / month` | Logo & link in README and release notes, custom regional airport seed-pack requests, and quarterly ops feedback calls. |
| **Ecosystem Anchor Sponsor** | `$1,500+ / month` (or annual grant) | Featured placement at top of README, dedicated open-dataset curation initiatives (e.g., ASEAN cold-chain corridors), co-authored technical case studies, and direct maintainer advisory hours. |

### Ways to Support

Replace the placeholder links below with your live sponsorship accounts before publishing:

- **GitHub Sponsors:** [`https://github.com/sponsors/<your-github-handle>`](https://github.com/sponsors/<your-github-handle>)
- **Open Collective:** [`https://opencollective.com/<your-collective-slug>`](https://opencollective.com/<your-collective-slug>)
- **Ko-fi:** [`https://ko-fi.com/<your-kofi-handle>`](https://ko-fi.com/<your-kofi-handle>)
- **PayPal / Wise:** [`https://paypal.me/<your-paypal-handle>`](https://paypal.me/<your-paypal-handle>) · [`https://wise.com/pay/me/<your-wise-handle>`](https://wise.com/pay/me/<your-wise-handle>)
- **Institutional / CSR Grants:** Interested in funding open air cargo intelligence for emerging economies or university research? Reach out via [`mailto:sponsors@example.org`](mailto:sponsors@example.org) or open a GitHub Discussion.

> Also check [`.github/FUNDING.yml`](.github/FUNDING.yml) to configure GitHub's native **Sponsor** button.

---

## License

This project is licensed under the [MIT License](LICENSE).
