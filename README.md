# CircuitSathi — Student Electronics Parts Exchange

A BSc CSIT 6th Semester Software Engineering & E-Commerce MERN web application built around [SRS v1.1](./docs/SRS_CircuitSathi_v1.1.md).

Students can **buy, sell, and rent** electronic components, assemble project kits in an **automated compatibility checker** (voltage, interfaces, pin budget with shared I2C/SPI buses, I2C address collisions, per-rail 5V/3.3V current limits), and pay through **eSewa ePay v2 Sandbox** (primary) or optional **Khalti ePayment v2 Sandbox**.

## Monorepo Structure

```text
CircuitSathi/
├── docs/                  # SRS v1.1, User Guides, REST API Spec
├── server/                # Node.js + Express + Mongoose REST API + Compatibility Engine + Jest/Supertest
│   ├── scripts/           # Automated mongodump backup script (30-day retention)
│   ├── src/
│   │   ├── config/        # env, MongoDB transaction helper, mailer, image upload
│   │   ├── models/        # 14 Mongoose collections
│   │   ├── modules/compatibility/ # Pure zero-DB compatibility engine
│   │   ├── services/      # Business logic + eSewa/Khalti PaymentGatewayService strategy
│   │   ├── controllers/   # Thin HTTP handlers
│   │   ├── routes/        # /api/v1/* + /sitemap.xml
│   │   ├── middlewares/   # auth, sanitize, validate, csrf, rateLimit, errorHandler
│   │   ├── validators/    # Zod request schemas
│   │   ├── jobs/          # node-cron background jobs + lazy expiry helpers
│   │   └── seeds/         # 25+ datasheet-verified components, admin, demo listings & kits
│   └── tests/             # Unit & integration tests (incl. concurrent last-unit checkout)
└── client/                # React (Vite) + Tailwind CSS v4 + daisyUI 5 responsive UI
```

## Quick Start

### 1. Prerequisites
- Node.js 18+ (tested on v26.13.0)
- MongoDB Atlas URI or local MongoDB running at `mongodb://127.0.0.1:27017`

### 2. Run Both Server & Frontend (Single Command)
From the repository root (`CircuitSathi/`):
```bash
node mern
# or: npm run dev
```
This launches both the Express API (`http://localhost:5000/api/v1`) and the React Vite dev server (`http://localhost:5173`) together with prefixed `[SERVER]` / `[CLIENT]` logs and clean `Ctrl+C` shutdown.

### 3. Individual Setup (Optional)
**Backend (`server/`):**
```bash
cd server
cp .env.example .env
npm install
npm run seed          # Seeds default PlatformSettings, Admin, and 25+ components (+1 restricted mains item)
npm run seed:demo     # Seeds demo student users, approved/pending listings, and sample kits
npm run dev           # Starts API on http://localhost:5000
```

**Frontend (`client/`):**
```bash
cd client
npm install
npm run dev           # Starts Vite dev server on http://localhost:5173 (proxies /api, /uploads, /sitemap.xml)
```

### 4. Testing
```bash
cd server
npm test              # Runs unit + integration suites (uses circuitsathi_test DB)
npm run test:unit     # Compatibility engine, eSewa HMAC, rental fees, recommendations
npm run test:integration
```

### 5. Production Build
```bash
cd client
npm run build
```

## Seeded Accounts
| Role | Email | Password |
|---|---|---|
| Admin | `admin@circuitsathi.edu.np` | `Admin@1234` |
| Student (Seller/Buyer) | `aarav@student.edu.np` | `Student@123` |
| Student (Seller/Buyer) | `sita@student.edu.np` | `Student@123` |
| Student (New / 0 Listings) | `kiran@student.edu.np` | `Student@123` |

### Reset State for Viva / Demo
After testing, restore the database cleanly to its original seeded state (26 components, 25 demo listings, 2 saved kits, default settings, and demo student accounts — while keeping your active Admin session logged in) using either:
- **Admin Console:** `/admin` → **Settings** → **Reset to Original Demo State**
- **API:** `POST /api/v1/admin/reset-demo` (requires Admin Bearer token; disabled in production unless `ALLOW_DEMO_RESET=true` is set)

## Payment Sandbox Credentials
### eSewa ePay v2 (Primary — Public Sandbox)
- **Form URL:** `https://rc-epay.esewa.com.np/api/epay/main/v2/form`
- **Status Lookup URL:** `https://rc-epay.esewa.com.np/api/epay/transaction/status/`
- **Product Code:** `EPAYTEST`
- **Secret Key:** `8gBm/:&EnhH.1/q`
- **Test Buyer IDs:** `9806800001` – `9806800005` | **Password:** `Nepal@123` | **MPIN:** `1122` | **OTP:** `123456`

### Khalti ePayment v2 (Optional Adapter)
- Configure `KHALTI_SECRET_KEY` in `server/.env` to enable live Khalti sandbox initiation (`https://dev.khalti.com/api/v2/epayment/initiate/` & `/lookup/`).

## Automated Backup Script
Atlas M0 does not include automated backups; production deployments should upgrade to Atlas M10+. For local/M0 backups with 30-day retention pruning:
```bash
cd server
npm run backup
```

## Documentation
- [SRS v1.1](./docs/SRS_CircuitSathi_v1.1.md)
- [User, Seller & Admin Guides + Rental Policy](./docs/USER_GUIDES.md)
- [REST API Specification](./docs/API_SPEC.md)
