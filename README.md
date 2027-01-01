<div align="center">

<img src="docs/assets/hero-banner.svg" alt="CircuitSathi — Student Electronics Parts Exchange &amp; Compatibility Studio" width="100%" />

<br />

[![MERN Stack](https://img.shields.io/badge/MERN_Stack-MongoDB_%7C_Express_%7C_React_18_%7C_Node.js-0D2620?style=for-the-badge&logo=mongodb&logoColor=10B981)](#️-tech-stack)
[![Frontend](https://img.shields.io/badge/Vite_6-Tailwind_4_%2B_daisyUI_5-10B981?style=for-the-badge&logo=vite&logoColor=white)](#️-tech-stack)
[![Compatibility Engine](https://img.shields.io/badge/5--Rule_Engine-Zero--DB_Pure_JS-D49E4F?style=for-the-badge)](#-2-automated-kit-compatibility-studio-kit-builder)
[![Payments](https://img.shields.io/badge/Payments-eSewa_%7C_Khalti_%7C_COD-16A34A?style=for-the-badge)](#-payment-gateways--cash-on-delivery)
[![Tests](https://img.shields.io/badge/Jest_%2B_Supertest-38%2F38_Passing-2563EB?style=for-the-badge&logo=jest&logoColor=white)](#-quick-start)

**A BSc CSIT 6th Semester Software Engineering & E-Commerce MERN web application where students buy, sell, and rent verified electronic components, validate circuit compatibility before wiring, and pay via eSewa, Khalti, or Cash on Delivery.**

[✨ At a Glance](#-at-a-glance) · [🏗️ Architecture](#️-architecture--checkout-flow) · [🔄 How It Works](#-how-it-works) · [💳 Payments & COD](#-payment-gateways--cash-on-delivery) · [🚀 Quick Start](#-quick-start) · [🔌 REST API](#-rest-api-reference) · [📚 Docs](#-documentation--production-notes)

</div>

---

## ✨ At a Glance

Instead of guessing whether a 5V sensor will damage a 3.3V ESP32 or hunting across scattered student chats for spare boards, **CircuitSathi** unifies **verified component listings**, **automated circuit compatibility checking**, **dual-mode sale/rental scheduling**, and **simulated escrow settlement** across four cohesive workflows:

| 🛒 1. Marketplace & Buyer (`/catalog`, `/cart`) | ⚡ 2. Project Kit Studio (`/kit-builder`) | 🏪 3. Seller Studio (`/seller`) | 🛡️ 4. Admin Console (`/admin`) |
| :--- | :--- | :--- | :--- |
| **Search, Filter & Compare**: Browse **44 seeded listings (40 approved + 4 pending)** across 4 student sellers with **Brand New / Used · Like New / Used · Good / Used · Fair** labels, Grid/List view, and **12 featured Home gallery cards** (`All / Buy / Rent` filter pills, auto-retry, stale-while-revalidate caching, 3D cursor-tilt hero). | **Live 5-Rule Verification**: Pick a main board and assemble parts to check **logic voltage**, **interfaces**, **pin budgets** (shared I2C/SPI buses + CS lines), **I2C address collisions**, and **5V/3.3V current limits** live. | **Dual-Mode Selling & Renting**: List items for **sale**, **rent**, or **both** with NPR pricing, refundable deposits, and max rental duration using **mandatory 1–5 real photo uploads** (drag-and-drop cover preview). | **Listing Moderation & Safety**: Approve or reject pending seller submissions (with mandatory rejection reasons) while enforcing **REQ-52** safety screening against mains-voltage and damaged lithium listings. |
| **Silent Guest Cart & Atomic Checkout**: Unauthenticated **Add to Cart** (mode, quantity, rental dates) & **Kit Builder** drafts save silently and auto-complete after sign-in/signup (resetting listing inputs back to default once added). Mixed carts split into homogeneous orders under one `checkoutGroupId` with a 15-minute stock hold. | **One-Click Presets & Fixes**: Test **4 built-in demo presets** (Weather Station, 5V/3.3V Voltage Catch, I2C Collision, 5V Overload) and fix voltage mismatches with a 1-click **Logic Level Shifter** add button. | **Edit & Component Requests**: Quantity updates and pause/resume toggles stay live; substantive edits reset status to `pending`. Request missing catalog items with datasheet URLs for Admin review. | **Disputes, Users & Ledger**: Freeze settlement on open disputes, issue refunds or deposit forfeitures, suspend accounts (instant JWT revocation), tune commission/SLA rules, and inspect immutable audit logs. |
| **Delivery Tracking, Rentals & Buyout**: Pay via **eSewa**, **Khalti**, or **Cash on Delivery** with a **Parcel Delivery Location** form. Track **`out_for_delivery`**, **extend rental deadlines**, submit **in-person/courier returns** (with lender email alerts), or trigger **Rent-to-Own buyout** (deposit applied to sale price). | **Kit-to-Cart Resolver**: Save project BOMs, copy formatted BOM text, and auto-resolve each component to the lowest-priced in-stock approved seller listing with per-item **Buy Permanently / Rent** selection. | **Fulfillment & Return Inspection**: Accept orders (48h SLA), mark **`out_for_delivery`** with tracking notes, upload handover photos, inspect returned rentals (`1.5× dailyRate` late fee capped at deposit), or raise damage/lost disputes. | **Live Reports & Offline Media**: Track sales/rental GMV, earned commission, overdue rentals, and popular components — backed by **29 local real hardware & brand images** that work 100% offline. |

---

## 🏗️ Architecture & Checkout Flow

<div align="center">
  <img src="docs/assets/architecture-flow.svg" alt="CircuitSathi Full-Stack MERN Architecture" width="100%" />
</div>

```mermaid
sequenceDiagram
    participant Buyer as 🛒 Buyer / Student (/cart)
    participant API as ⚡ Express API (:5000/api/v1)
    participant DB as 🗄️ MongoDB (Mongoose 8)
    participant Pay as 💳 eSewa / Khalti / COD
    participant Seller as 🏪 Seller (/orders)

    Buyer->>API: POST /orders/checkout (Cart items + optional deliveryAddress)
    API->>DB: Release expired 15m holds & group homogeneous orders
    API->>DB: Atomic $inc stock decrement / optimistic bookingVersion check
    DB-->>API: Orders reserved [status: pending_payment, checkoutGroupId]

    alt Online Payment (eSewa / Khalti)
        Buyer->>API: POST /payments/initiate ({ checkoutGroupId, gateway, deliveryAddress })
        API-->>Buyer: Signed HMAC-SHA256 payload / Khalti paymentUrl
        Buyer->>Pay: Complete sandbox payment
        Pay-->>API: Callback -> verify signature + server Status Check API
        API->>DB: Mark payment verified & orders paid_held [settlementStatus: held]
    else Cash on Delivery (COD)
        Buyer->>API: POST /payments/initiate ({ gateway: "cod", deliveryAddress })
        API->>DB: Require deliveryAddress, persist COD & mark paid_held
    end

    Seller->>API: PATCH /orders/:id/accept (48h SLA) -> PATCH /out-for-delivery -> PATCH /handover
    API->>DB: Track courier/rider updates -> handed_over (sale) or rented (rental)
    Buyer->>API: Confirm Receipt (or extend / buyout / return rental w/ lender email)
    API->>DB: Mark completed · 5% commission on fee subtotal (0% on deposits)
```

---

## 🔄 How It Works

### Homogeneous Order & Rental Lifecycle State Machine

<div align="center">
  <img src="docs/assets/order-lifecycle.svg" alt="CircuitSathi Order and Rental Lifecycle State Machine" width="100%" />
</div>

| Stage | Status Code(s) | Active Owner | Rules & Escrow / Commission Behavior |
| :--- | :--- | :--- | :--- |
| **1. Reserved at Checkout** | `pending_payment` | **Buyer** | Stock is held atomically for **15 minutes** (`PlatformSettings.reservationTimeoutMinutes`). Unpaid holds expire lazily and via `node-cron`, restoring stock automatically. |
| **2. Payment Confirmed** | `paid_held` | **Seller** | Online callback verified server-side (idempotent duplicate protection, **REQ-39**) **or** **Cash on Delivery** confirmed with a required **Parcel Delivery Location**. |
| **3. Seller Accepted** | `accepted` | **Seller** | Seller accepts within **48 hours** (`sellerAcceptTimeoutHours`). Rejecting moves directly to `refunded` (**0% commission**, stock restored). |
| **4. Out for Delivery** | `out_for_delivery` | **Seller** | Optional dispatch milestone (`PATCH /orders/:id/out-for-delivery`) recording rider/courier notes, tracking reference, and live `trackingHistory` shown to the buyer on `/orders/:id`. |
| **5. Handed Over (Sale)** | `handed_over` | **Buyer** | Seller uploads handover notes/photos. Starts **3-day** auto-confirm/dispute window (`disputeWindowDays`). |
| **6. Active Rental** | `rented` | **Borrower** | Automated cron emails reminder **1 day before due date**. From the 3-tab Borrower Hub on `/orders/:id`, borrowers can **submit return**, **extend deadline** (overlap-checked), or **buy & keep permanently** (dual-mode buyout applies deposit toward `salePrice`). Overdue items beyond **7 days** can escalate to `unreturned_lost` dispute. |
| **7. Return Submitted** | `returned` | **Lender** | Borrower logs return method (`in_person` / `courier`), tracking details, notes & photos (email alert sent to lender). Lender inspects: **Pass** settles late fee (`1.5× dailyRate/day`, capped at 100% deposit) & refunds remainder; **Damage** freezes funds in a dispute. |
| **8. Disputed (Frozen)** | `disputed` | **Admin** | Settlement freezes immediately (`frozen`). Admin resolves with `full_refund`, `partial_refund`, `release_to_seller`, or `forfeit_deposit` and emails both parties (**REQ-43**). |
| **9. Terminal States** | `completed` / `refunded` / `cancelled` | **System Ledger** | **`completed`**: 5% commission on fee subtotal only (never deposits). **`refunded`**: 0% commission. **`cancelled`**: expired/abandoned hold with stock freed. |

---

### 1. Marketplace, Recommendations & Buyer Checkout (`/catalog`, `/cart`)
- **Dual-Mode Availability Protection**: Listings marked `both` (sale + rent) verify every sale against peak future overlapping booked rental quantities so sold units never steal upcoming rental bookings.
- **Content-Based Recommendations**: Listing detail pages rank related components using logic-voltage compatibility, category similarity, and seller ratings (**REQ-13**).
- **One Account, Both Roles (`role: 'user'`)**: Every verified student can both buy/rent and list spare components. Self-purchase is blocked server-side (**REQ-60**).
- **Sliding Pill Buy ↔ Rent Switcher**: Listings supporting both modes feature an animated circular Buy/Rent pill switcher with live rental day/fee/deposit breakdowns.

> [!TIP]
> **Demo Student Accounts** *(password for all 5 is **`Student@123`** — Quick Demo Fill pills on `/login` cover Aarav, Kiran, and Admin)*:
> - **Aarav Sharma (`13` listings)**: `aarav@student.edu.np`
> - **Sita Gurung (`12` listings)**: `sita@student.edu.np`
> - **Prakash Adhikari (`10` listings)**: `prakash@student.edu.np`
> - **Nisha Maharjan (`9` listings)**: `nisha@student.edu.np`
> - **Kiran Thapa (`0` listings — fresh student seller demo)**: `kiran@student.edu.np`

---

### 2. Automated Kit Compatibility Studio (`/kit-builder`)
Powered by an isolated, **pure zero-DB engine** (`server/src/modules/compatibility/`), evaluating kits in well under 2 seconds (**REQ-51**):
1. **Logic Voltage Match (REQ-15)**: Flags 5V vs 3.3V mismatches and recommends a **4-Channel Bidirectional Logic Level Shifter** (with a 1-click quick-add button).
2. **Required Interfaces**: Ensures the chosen board supports digital, analog, PWM, I2C, SPI, and UART requirements.
3. **Pin Budget (REQ-17)**: Accounts for **shared I2C & SPI buses** while reserving **1 dedicated CS digital pin per SPI device**.
4. **I2C Address Collisions (REQ-18)**: Distinguishes resolvable alternate-jumper collisions (`warning`) from exhausted address pools (`incompatible`).
5. **Per-Rail Current Draw (REQ-19)**: Tracks **5V** and **3.3V** rail budgets independently, noting external supply requirements separately.
6. **Unverified Attributes (REQ-20)**: Flags missing non-passive specs instead of guessing compatibility, and always displays the **REQ-53** safety disclaimer.

---

### 3. Seller Studio & Mandatory Photo Moderation (`/seller`)
- **Mandatory Photo Uploads (`1–5` images)**: Drag-and-drop uploader (`ImageUploader.jsx`) validates JPEG/PNG/WebP magic bytes (≤ 5 MB each), storing to Cloudinary or local `server/uploads/` fallback.
- **Safety Screening (`REQ-52`)**: Blocks `damaged` condition listings, mains-voltage AC modules (e.g., seeded restricted `ssr-220v-ac-restricted`), and damaged lithium battery listings.
- **Moderation Rules**: New listings start as `pending` until Admin approval. Updating **quantity** or toggling **pause/resume** preserves `approved`; substantive edits (title, description, photos, condition, type, price, component) reset status to `pending`.

---

### 4. Admin Console & Governance (`/admin`)
- **8 Dedicated Modules**: *Reports*, *Moderation*, *Disputes*, *Components* (datasheet CRUD + safety flags), *Requests* (seller component requests), *Users* (suspend/unsuspend with immediate JWT revocation), *Settings* (commission `0–20%`, late-fee multiplier/cap, dispute/auto-confirm window, SLA timeouts), and *Audit Logs*.

> [!TIP]
> **Admin Console Credentials (`/admin`)** *(click **Admin Demo** on `/login`)*:
> - **Email**: `admin@circuitsathi.edu.np` · **Password**: `Admin@1234`

---

## 💳 Payment Gateways & Cash on Delivery

Checkout uses a clean **PaymentGatewayService strategy pattern** (`server/src/services/paymentGateways/`), allowing buyers to select one of three options with official brand logos on `/cart`:

| Method | Flow | Verification / Behavior |
| :--- | :--- | :--- |
| **eSewa** *(Primary)* | eSewa ePay v2 Sandbox (`EPAYTEST`) | Server-side HMAC-SHA256 signing → redirect form → callback Base64 signature check + live server-to-server Status Check API (`rc-epay.esewa.com.np/api/epay/transaction/status/`). |
| **Khalti** *(Optional)* | Khalti ePayment v2 Sandbox | Enabled when `KHALTI_SECRET_KEY` is configured in `server/.env`; verifies via `/epayment/lookup/` in exact paisa math. |
| **Cash on Delivery (COD)** | Doorstep / Campus Handover | Requires a validated **Parcel Delivery Location** (`recipientName`, `phone`, `addressLine`, `city`, optional `landmark` & `notes`), marks order `paid_held` (`COD-CONFIRMED`), and displays drop-off info to both buyer and seller on `/orders/:id`. |

> [!TIP]
> **eSewa Sandbox Buyer Credentials (`EPAYTEST`)**:
> - **eSewa ID**: `9806800001` *(– `9806800005`)* · **Password**: `Nepal@123` · **MPIN**: `1122` · **OTP**: `123456`

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend UI** | React 18, React Router 6, Tailwind CSS v4, daisyUI 5, Lucide Icons | Mobile-first responsive UI with 4 custom light/dark themes (`Alabaster Studio`, `Obsidian Brass`, `PCB Emerald`, `Warm Paper`), `AnimatedTabs`, smooth inline oval search, and personal preferences |
| **Build & Dev Server** | Vite 6 (`:5173`) | Fast HMR dev server proxying `/api`, `/uploads`, and `/sitemap.xml` to `:5000` |
| **Backend API** | Node.js, Express 4 (`:5000/api/v1`) | REST API with `compression`, `helmet`, `cors`, `X-Request-Id`, rate limiting, and graceful shutdown |
| **Compatibility Engine** | Pure JavaScript (`server/src/modules/compatibility/`) | Zero-DB electrical/pin/I2C/current verification module |
| **Database & ODM** | MongoDB + Mongoose 8 | 14 collections with atomic `$inc` stock updates, optimistic `bookingVersion`, soft deletes, and Atlas ACID transaction support |
| **Auth & Security** | JWT (15m access + 7d HttpOnly refresh), bcryptjs, Zod | `tokenVersion` revocation on logout/suspension, randomly generated 6-digit OTP email verification (live 60s resend countdown, 5-attempt cap), login lockout (**REQ-58**), and NoSQL/XSS sanitization |
| **Payments & Jobs** | eSewa ePay v2, Khalti v2, COD, `node-cron`, Nodemailer | Strategy-pattern payments, scheduled hold expiry/SLA/reminder jobs, SMTP + dev console fallback |
| **Testing & QA** | Jest 29 + Supertest 7 | **10 suites / 38 tests** covering compatibility rules, HMAC math, rental fees, recommendations, auth, safety screening, concurrent last-unit checkout, COD, delivery tracking, extend/buyout, and demo reset |

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js** `18+` (tested on `v26.13.0`)
- **MongoDB** running locally at `mongodb://127.0.0.1:27017` *(or a MongoDB Atlas URI in `server/.env`)*

### 2. Clone, Install & Seed

```bash
# Clone the repository
git clone https://github.com/Whitedonrocks/CircuitSathi.git
cd CircuitSathi

# Install backend & frontend dependencies
npm install --prefix server
npm install --prefix client

# Configure backend environment (optional in local dev — sensible defaults included)
cp server/.env.example server/.env

# Seed settings, Admin, 26 components, 5 demo students, 44 listings & 2 saved kits
npm run seed --prefix server
npm run seed:demo --prefix server
```

### 3. Single-Command Launch

From the repository root (`CircuitSathi/`):

```bash
node mern
# or: npm run dev
```

This starts both the **Express API** (`http://localhost:5000/api/v1`) and the **React Vite Dev Server** (`http://localhost:5173`) with prefixed `[SERVER]` / `[CLIENT]` logs and clean `Ctrl+C` shutdown.

| Route / Endpoint | Local URL | Description |
| :--- | :--- | :--- |
| **🏠 Home & Catalog** | `http://localhost:5173/` · `/catalog` | Editorial showcase, search, filters, Grid/List toggle |
| **⚡ Kit Builder Studio** | `http://localhost:5173/kit-builder` | Live 5-rule compatibility checker & Kit-to-Cart resolver |
| **🏪 Seller Studio** | `http://localhost:5173/seller` | Listing creation (1–5 photos), edits, stock & component requests |
| **🛡️ Admin Console** | `http://localhost:5173/admin` | Moderation, disputes, components, users, settings, reports & logs |
| **💚 API Health Check** | `http://localhost:5000/api/v1/health` | Live MongoDB connectivity, version & uptime status |

### 4. Email OTP Verification (New Accounts & Password Reset)
There is **no hardcoded default OTP** for creating accounts or resetting passwords — every code is **randomly generated** (6 digits, valid 10 minutes, max 5 attempts, **live 60-second resend countdown** on `/verify-otp` and `/forgot-password`).

- **In local dev without SMTP configured**, read the generated OTP from your **`[SERVER]`** terminal output:
  ```text
  [mailer:dev] To: student@example.com | Subject: Verify your CircuitSathi account
  [mailer:dev] OTP for student@example.com: 482910
  ```
- *(Note: `123456` is strictly the **eSewa ePay v2 Sandbox** payment OTP, not the CircuitSathi signup OTP.)*

### 5. One-Click Viva / Demo Database Reset

Restore the database cleanly to its original seeded state (**26 components**, **44 demo listings — 40 approved + 4 pending**, **2 saved kits**, default settings, and **5 demo students**: `aarav`, `sita`, `prakash`, `nisha`, `kiran`) at any time after testing:

- **Browser (`GET`)**: Open `http://localhost:5173/api/reset` *(or `http://localhost:5000/api/reset`)*
- **PowerShell (`POST`)**:
  ```powershell
  Invoke-RestMethod -Uri "http://localhost:5000/api/reset" -Method Post
  ```

> Mounted **only** in development/test (`NODE_ENV !== 'production'`, unless `ALLOW_DEMO_RESET=true` is explicitly set).

### 6. Testing, Build & Backups

```bash
# Run all 10 Jest + Supertest suites (38 tests, isolated circuitsathi_test DB)
npm test --prefix server
npm run test:unit --prefix server
npm run test:integration --prefix server

# Production frontend build
npm run build --prefix client

# Local / Atlas M0 mongodump backup (30-day retention pruning)
npm run backup --prefix server
```

---

## 🗄️ Database Collections, Seeded Accounts & Offline Media

### 14 Mongoose Collections (`server/src/models/`)
`User` · `Otp` · `Component` · `ComponentRequest` · `Listing` · `Kit` · `Cart` · `Order` *(soft-delete)* · `Rental` *(overlap-indexed, soft-delete)* · `Payment` *(unique `transactionUuid`, soft-delete)* · `Review` · `Dispute` *(soft-delete)* · `PlatformSettings` · `AdminAuditLog`

### Seeded Accounts
| Role | Name | Email | Password | Seeded State |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | CircuitSathi Admin | `admin@circuitsathi.edu.np` | `Admin@1234` | Full `/admin` governance access |
| **Student** | Aarav Sharma | `aarav@student.edu.np` | `Student@123` | `13` listings + 1 saved kit |
| **Student** | Sita Gurung | `sita@student.edu.np` | `Student@123` | `12` listings + 1 saved kit |
| **Student** | Prakash Adhikari | `prakash@student.edu.np` | `Student@123` | `10` listings |
| **Student** | Nisha Maharjan | `nisha@student.edu.np` | `Student@123` | `9` listings |
| **Student** | Kiran Thapa | `kiran@student.edu.np` | `Student@123` | **`0` listings** (fresh seller/buyer demo) |

### 100% Offline Real Images (`client/public/images/`)
All **29 real hardware & payment logo assets** (`hero-workbench.jpg`, 26 component photos across `.jpg`/`.png`, plus official `esewa.webp` and `khalti.jpg`) are stored locally in the repository — zero remote image hotlinks are required.

---

## 📁 Project Folder Structure

<details>
<summary><strong>Click to expand full repository tree</strong></summary>

```text
CircuitSathi/
├── mern.js                            # Single-command runner for server + client
├── package.json                       # Root dev shortcut (npm run dev -> node mern)
├── render.yaml                        # Render backend deployment blueprint
├── README.md                          # Project documentation
├── docs/
│   ├── SRS_CircuitSathi_v1.1.md       # Complete revised SRS v1.1 specification
│   ├── WORKFLOW_GUIDE.md              # Step-by-step end-to-end viva workflow guide
│   ├── USER_GUIDES.md                 # Buyer, Seller, Admin guides & Rental Policy
│   ├── API_SPEC.md                    # REST API endpoint specification
│   └── assets/
│       ├── hero-banner.svg            # PCB-themed animated README hero banner
│       ├── architecture-flow.svg      # 4-layer MERN architecture diagram
│       └── order-lifecycle.svg        # Homogeneous order & rental state machine SVG
├── server/
│   ├── .env.example                   # Environment template (Mongo, JWT, eSewa, Khalti, SMTP, Cloudinary)
│   ├── scripts/backupMongo.js         # Automated mongodump script with 30-day retention
│   ├── uploads/.gitkeep               # Local image upload fallback directory
│   ├── src/
│   │   ├── app.js                     # Express app, security middleware, routes & dev-only /api/reset
│   │   ├── server.js                  # Entrypoint, DB connect, cron startup & graceful shutdown
│   │   ├── config/                    # env (+ validateProdEnv), db, mailer, upload
│   │   ├── models/                    # 14 Mongoose schemas
│   │   ├── modules/compatibility/     # Pure zero-DB 5-rule compatibility engine
│   │   ├── services/                  # Business logic + eSewa/Khalti paymentGateways strategy
│   │   ├── controllers/               # authController & apiController
│   │   ├── routes/                    # authRoutes, apiRoutes & sitemapRoutes
│   │   ├── middlewares/               # auth, sanitize, validate, rateLimit, errorHandler
│   │   ├── validators/                # Zod schemas (incl. deliveryAddressSchema & checkoutSchema)
│   │   ├── jobs/                      # node-cron background jobs & lazy expiry helpers
│   │   └── seeds/                     # 26 component specs, admin & demo data seeders
│   └── tests/
│       ├── unit/                      # Compatibility, eSewa HMAC, rental fees, recommendations
│       └── integration/               # Auth, listings, concurrent checkout, payments/COD, rentals, admin, reset
└── client/
    ├── .env.example                   # Frontend API base URL template
    ├── vercel.json                    # Vercel SPA rewrite config
    ├── vite.config.js                 # Vite 6 + Tailwind v4 + API/uploads/sitemap proxy
    ├── public/images/                 # 29 local real images (hero, 26 components, eSewa & Khalti logos)
    └── src/
        ├── api/                       # Axios client (auto-refresh) & endpoint wrappers
        ├── context/                   # AuthContext, CartContext, PreferencesContext, ToastContext
        ├── components/                # Layout, Catalog, KitBuilder, Common (AnimatedTabs, TiltCard, ScrollReveal, ImageUploader, etc.)
        ├── pages/                     # Home, Catalog, ListingDetail, KitBuilder, CartCheckout, Orders, Seller, Admin, Auth, Legal
        ├── hooks/                     # usePageTitle dynamic SEO hook
        └── utils/                     # Currency, date, image, status badge & pendingCart storage helpers
```

</details>

---

## 🔌 REST API Reference

<details>
<summary><strong>Click to expand REST API endpoints (<code>http://localhost:5000/api/v1/*</code>)</strong></summary>

| Group | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **System** | `GET` | `/api/v1/health` | Live API + MongoDB connectivity, version & uptime check |
| **System** | `GET` | `/sitemap.xml` | Dynamic XML sitemap including approved listings |
| **System** | `GET` | `/api/v1/settings/public` | Public platform policy settings (commission, late fee, dispute window) |
| **Demo Reset** | `GET` / `POST` | `/api/reset` | **Dev/test only** — restores original seeded state (not mounted in production) |
| **Auth** | `POST` | `/api/v1/auth/register` · `/verify-otp` · `/resend-otp` | Registration & 6-digit hashed email OTP verification |
| **Auth** | `POST` | `/api/v1/auth/login` · `/refresh` · `/logout` | JWT access + HttpOnly refresh cookie rotation & revocation |
| **Auth** | `POST` | `/api/v1/auth/forgot-password` · `/reset-password` | OTP-based password recovery |
| **Auth** | `GET` / `PATCH` | `/api/v1/auth/me` | Current user profile & preferences update |
| **Components** | `GET` | `/api/v1/components` · `/components/:idOrSlug` | Datasheet-verified catalog (optional `?role=board\|part`) |
| **Components** | `POST` | `/api/v1/components/requests` | Submit a missing component request (**REQ-9**) |
| **Listings** | `GET` | `/api/v1/listings` · `/mine` · `/:id` · `/:id/recommendations` · `/:id/availability` | Search, filter, recommendations & rental availability |
| **Listings** | `POST` / `PATCH` / `DELETE` | `/api/v1/listings` · `/:id` · `/:id/pause` | Create (1–5 photos required), edit, pause/resume & delete |
| **Kits** | `POST` | `/api/v1/kits/check-compatibility` | Pure 5-rule live compatibility check |
| **Kits** | `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/kits` · `/:id` | Save, load, update & delete project kits |
| **Kits** | `POST` | `/api/v1/kits/:id/resolve-listings` · `/add-to-cart` | Auto-match lowest-priced approved sellers & bulk add to cart |
| **Cart** | `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/cart` · `/items` · `/items/:itemId` | Manage sale & rental cart entries |
| **Orders** | `POST` | `/api/v1/orders/checkout` | Atomic homogeneous checkout (optional `deliveryAddress`) |
| **Orders** | `GET` / `PATCH` | `/api/v1/orders` · `/:id` · `/cancel` · `/accept` · `/reject` · `/out-for-delivery` · `/handover` · `/confirm-receipt` | Full sale/rental order & delivery tracking lifecycle |
| **Rentals** | `GET` / `PATCH` | `/api/v1/rentals` · `/:id` · `/:id/return` · `/:id/extend` · `/:id/buyout` · `/:id/inspect` | Rental tracking, returns, deadline extension, rent-to-own buyout & inspection |
| **Payments** | `POST` / `GET` | `/api/v1/payments/initiate` · `/verify/esewa` · `/verify/khalti` · `/:transactionUuid` | eSewa HMAC, Khalti lookup & Cash on Delivery confirmation |
| **Reviews** | `POST` / `GET` | `/api/v1/reviews` · `/listing/:id` · `/seller/:id` | One review per completed order item (**REQ-40**) |
| **Disputes** | `POST` / `GET` | `/api/v1/disputes` · `/mine` · `/:id` | Open dispute (freezes escrow) & view status |
| **Uploads** | `POST` | `/api/v1/uploads/images` | Upload 1–5 JPEG/PNG/WebP images (magic-byte verified) |
| **Admin** | `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/admin/*` | Moderation, components CRUD, requests, users/suspend, disputes/resolve, settings, reports, audit logs |

</details>

---

## 📚 Documentation & Production Notes

- [**SRS v1.1**](./docs/SRS_CircuitSathi_v1.1.md) — Complete revised Software Requirements Specification resolving all v1.0 contradictions and TBDs.
- [**End-to-End Workflow Guide**](./docs/WORKFLOW_GUIDE.md) — Step-by-step walkthrough for every user, seller, checkout, rental, and admin flow (ideal for viva demos).
- [**User, Seller & Admin Guides + Rental Policy**](./docs/USER_GUIDES.md) — Operational rules, late fees, and safety policies.
- [**REST API Specification**](./docs/API_SPEC.md) — Detailed payload & status code documentation.

> [!IMPORTANT]
> - **Verify Build & Tests**: Run `npm test --prefix server` (**10/10 suites, 38/38 tests**) and `npm run build --prefix client` before deploying or presenting.
> - **Port Conflicts (`EADDRINUSE`)**: Ensure ports `5000` (Express API) and `5173` (Vite Dev Server) are free before running `node mern`.
> - **Production Hardening**: When `NODE_ENV=production`, `validateProdEnv()` enforces strong 32+ char JWT secrets and a managed MongoDB URI (e.g. Atlas M10+ for automated backups), and `/api/reset` is not mounted.
