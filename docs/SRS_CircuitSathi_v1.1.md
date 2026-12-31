# Software Requirements Specification (SRS)
## CircuitSathi: Student Electronics Parts Exchange

**Version:** 1.1  
**Prepared by:** Prayag Nepal  
**Organization:** Himalaya College of Engineering, Nepal  
**Date Updated:** December 31, 2026  
**Standard:** IEEE Std 830-1998  

---

## Revision History

| Date | Version | Reason for Changes | Author |
|---|---|---|---|
| Dec 31, 2026 | 1.0 | Initial draft | Prayag Nepal |
| Dec 31, 2026 | 1.1 | Resolved all v1.0 contradictions, ambiguities, and Appendix C TBDs: aligned with MongoDB Atlas (Mongoose) & NoSQL/XSS/CSRF security; added homogeneous checkout orders linked by `checkoutGroupId`; added `Accepted` (48h timeout) and distinct `Completed` vs. `Refunded` states; defined dual-mode (`both`) stock/rental overlap validation; changed `User.role` to `user \| admin`; clarified substantive edit re-moderation; defined simulated escrow/refund ledger; linked `disputeWindowDays` with auto-confirm; added deterministic REQ-52 safety flags; finalized commission (5%), late fee (1.5×/day capped at 100% deposit), eSewa ePay v2 + optional Khalti v2 adapter, 25 seeded components, hosting stack, and 7-day unreturned rental escalation. | Prayag Nepal |

---

## 1. Introduction

### 1.1 Purpose
This SRS specifies the requirements for **CircuitSathi**, a web platform where students buy, sell, and rent electronic components such as Arduino boards and sensors, and assemble project kits with automated compatibility checks. It covers version 1.1 and supports verified user accounts acting as Buyer/Renter and/or Seller/Lender, plus Admin moderators.

### 1.2 Document Conventions
Functional and measurable nonfunctional requirements are tagged `REQ-<number>` and numbered continuously (`REQ-1` through `REQ-63`). Each system feature carries a priority of **High**, **Medium**, or **Low**, applying to all of its requirements. All v1.0 `TBD` items have been finalized in Appendix C.

### 1.3 Intended Audience and Reading Suggestions
This document is intended for developers, testers, project supervisors, and evaluators. Read Sections 1 and 2 for context, Section 4 for functional behaviour, Section 5 for quality targets, Appendix B for updated analysis models, and Appendix C for finalized configuration defaults.

### 1.4 Product Scope
Electronics projects often require components used for only a single semester. Buying everything new is expensive, spare components sit unused, and beginners frequently choose sensors that are electrically incompatible with their microcontroller board. Informal social-media trading lacks payment protection, rental tracking, and technical guidance.

CircuitSathi addresses this with:
- **Marketplace:** Listings for sale, rent, or both, with search, filtering, sorting, cart, and sandbox online payment.
- **Project Kit Builder:** Select a board and parts, detect voltage/interface/pin/I2C/current incompatibilities, save kits, and add available kit listings to the cart in one step.
- **Trust Mechanisms:** Admin listing moderation, simulated escrow (held payments), refundable rental deposits, dual-target reviews (seller & listing), and dispute resolution with audit logging.

**Revenue model:** A configurable commission (default **5%**, Admin range `0–20%`) on each *completed* sale or rental fee—never on refundable deposits or refunded orders. The primary business model is C2C.

**Out of scope for v1.1:** Native mobile apps, platform-owned delivery fleet, auctions, circuit simulation, real-money payment processing, and live C2C bank payouts.

### 1.5 References
- IEEE Std 830-1998, *Recommended Practice for Software Requirements Specifications*
- eSewa ePay v2 Developer Documentation (`https://rc-epay.esewa.com.np/`)
- Khalti ePayment v2 (KPG-2) Developer Documentation (`https://docs.khalti.com/`)
- Arduino, Espressif, Raspberry Pi, and component manufacturer datasheets
- Tribhuvan University BSc. CSIT 6th Semester syllabi for Software Engineering and E-Commerce

---

## 2. Overall Description

### 2.1 Product Perspective
CircuitSathi is a new, self-contained MERN web application consisting of:
1. A responsive mobile-first React (Vite) + Tailwind CSS + daisyUI single-page application (`client/`).
2. A Node.js + Express JSON REST API server (`/api/v1/*`) containing catalog, isolated pure compatibility engine, order, rental, payment, dispute, and admin modules (`server/`).
3. **MongoDB Atlas** (with **Mongoose ODM**), using replica-set ACID transactions (and atomic conditional `$inc` + optimistic version guards) for stock reservation, order creation, and ledger updates.

External services:
- eSewa ePay v2 Sandbox (primary) and optional Khalti ePayment v2 Sandbox adapter
- SMTP email service over TLS (Nodemailer, with dev console/in-memory fallback)
- Cloudinary image storage (with local disk fallback in development/test)
- Optional Google Analytics 4 (gated on `VITE_GA_MEASUREMENT_ID`)

### 2.2 Product Functions
- **Buyer/Renter (`role: 'user'`):** Register, verify email OTP, search/filter/sort catalog, build kits, run compatibility checks, save kits, add kits to cart, checkout atomically, pay via sandbox gateway, confirm receipt, return rentals with notes/photos, review completed items, and raise disputes.
- **Seller/Lender (`role: 'user'`):** Create sale/rent/both listings, request missing catalog components, manage quantity/pause/edits, accept or reject paid orders (48h timeout), confirm handover with condition notes/photos, and inspect returned rentals.
- **Admin (`role: 'admin'`):** Moderate pending listings with reason, manage the verified `Component` database (`boardSpecs` & `specs`), review component requests, suspend/unsuspend policy violators, resolve disputes (refunds, deposit deductions, unreturned-lost escalation), configure `PlatformSettings`, view financial/inventory reports, and inspect immutable `AdminAuditLog` entries.

### 2.3 User Classes and Characteristics

| User Class | Characteristics | Needs |
|---|---|---|
| Verified User (`role: 'user'`) | Students or small hobby shops; may act as both Buyer/Renter and Seller/Lender (REQ-60 forbids buying/renting own listing). | Simple search, clear compatibility warnings with text+icons, safe simulated escrow, fast listing management. |
| Admin (`role: 'admin'`) | Trained platform staff with highest privileges. | Moderation queue, datasheet-accurate component CRUD, dispute resolution tools, audit logs, reports. |

### 2.4 Operating Environment
- Modern Chrome, Firefox, Edge, and Safari on desktop and mobile.
- Stack: **MERN** — MongoDB Atlas (Mongoose), Express.js, React (Vite + Tailwind CSS v4 + daisyUI 5), Node.js on Linux.
- Deployment targets: **Vercel** (client), **Render / Railway** (API server), **MongoDB Atlas M0** (database), **Cloudinary** (object storage with local fallback).

### 2.5 Design and Implementation Constraints
- **Payments & Simulated Escrow:** Payment initiation and server-side verification call the **live sandbox APIs** (eSewa ePay v2 / optional Khalti v2). Because sandbox APIs do not support C2C split-escrow payouts or automated refunds, fund holding (`held`), settlement freeze (`frozen`), seller payables (`released`), commission recording, and refunds (`refunded`) are simulated through **transactional database ledger state**.
- **Compatibility Data Integrity:** Only Admins may create or edit catalog `Component` technical specifications.
- **Currency:** All prices, deposits, commissions, and late fees are denominated in **NPR** (Nepalese Rupees).
- **Methodology & VCS:** Incremental development over one semester using Git version control.
- **Custom Build:** No pre-built e-commerce CMS is used.

### 2.6 User Documentation
Published in [USER_GUIDES.md](./USER_GUIDES.md) and accessible in-app:
- Buyer/Renter Guide
- Seller/Lender Guide
- Admin Manual
- In-app Compatibility Warning Reference (`/help/compatibility`)
- Terms of Use (`/legal/terms`), Privacy Policy (`/legal/privacy`), and Rental & Refund Policy (`/legal/rental-policy`)

### 2.7 Assumptions and Dependencies
- Users possess a valid email address and internet connection.
- Sellers describe item conditions honestly and upload real photographs.
- Physical handover occurs in person or via courier arranged between buyer and seller.
- Payment gateway sandboxes and SMTP service remain available during evaluation.

---

## 3. External Interface Requirements

### 3.1 User Interfaces
- Responsive, mobile-first layout with a common navbar containing keyword search, Catalog, Kit Builder, Cart badge, Seller/Admin links, and authentication controls.
- Catalog with search, filters, sorting, and item detail pages showing specs, condition, photos, availability calendar, seller rating, listing rating, and content-based recommendations.
- Step-by-step Kit Builder: (1) choose board, (2) add parts with quantities, (3) inspect live compatibility report (voltage, interfaces, pin budget, I2C addresses, 5V/3.3V current draw, unverified checks, accessory suggestions), (4) save/rename kits or resolve seller listings and add to cart.
- Dedicated Buyer/Seller order & rental pages, Seller Dashboard, and Admin Dashboard.
- Plain-language errors and warnings; compatibility statuses ALWAYS display **both icon and text label** (`Compatible`, `Warning`, `Incompatible`, `Unverified`), never color alone.

### 3.2 Hardware Interfaces
Any browser-capable smartphone, tablet, or computer. A camera is useful for photographing listed items and handover/return conditions. No direct USB/serial connection to Arduino or sensors is required.

### 3.3 Software Interfaces

| Interface | Purpose |
|---|---|
| eSewa ePay v2 Sandbox API | Primary payment form POST (`EPAYTEST`, HMAC-SHA256) & server-side transaction status check |
| Khalti ePayment v2 Sandbox API | Optional secondary adapter behind `PaymentGatewayService` strategy pattern |
| SMTP Email (TLS / Nodemailer) | Email OTP verification, password reset, order/rental reminders, dispute resolution notices |
| MongoDB Atlas (Mongoose ODM) | Persistent document storage, indexes, TTL OTP expiry, ACID transactions |
| Cloudinary / Local Upload Store | Listing, handover, return-inspection, and dispute evidence photos |
| Google Analytics 4 (optional) | Traffic analysis gated on `VITE_GA_MEASUREMENT_ID` |

### 3.4 Communications Interfaces
All production traffic uses HTTPS. The frontend communicates with the Express backend over a JSON REST API (`/api/v1/*`) using short-lived access JWTs (`Authorization: Bearer <token>`) and an `HttpOnly`, `SameSite=Lax` refresh cookie backed by `refreshTokenHash` and `tokenVersion` revocation.

---

## 4. System Features

### 4.1 User Registration and Authentication (Priority: High)
- **REQ-1:** Register with name, unique email, phone number, and password.
- **REQ-2:** Verify email via a 6-digit one-time code (OTP) before account activation. OTP expires in **10 minutes**, allows **max 5 attempts**, and enforces a **60-second resend cooldown**.
- **REQ-3:** Support login, true logout (refresh token hash cleared + `tokenVersion` incremented), silent token refresh, and email-OTP password reset.
- **REQ-4:** Enforce role-based access control (`user` vs. `admin`). Every verified `user` may buy, rent, and sell (subject to REQ-60).

### 4.2 Listing Management (Priority: High)
- **REQ-5:** Create a listing linked to a verified catalog `Component`, with title, description, condition (`new`, `like_new`, `good`, `fair` — `damaged` is prohibited), photos (max 5, ≤ 5 MB each), quantity, and `listingType` (`sale`, `rent`, or `both`).
- **REQ-6:** Require `salePrice` when `listingType` is `sale` or `both`; require `dailyRate`, `deposit`, and `maxRentalDays` when `listingType` is `rent` or `both`.
- **REQ-7:** Sellers may edit, pause/unpause, or soft-delete a listing when affected units have no active order or reserved/active rental. **Post-approval edit rule:** substantive edits (title, description, photos, condition, component, `listingType`, prices) reset status to `pending` for re-moderation; quantity adjustments and pause/unpause toggles preserve `approved` status.
- **REQ-8:** Listings remain hidden from public catalog searches until Admin approval.
- **REQ-9:** Sellers may submit a `ComponentRequest` for components missing from the catalog.

### 4.3 Catalog Search and Recommendations (Priority: High)
- **REQ-10:** Search approved, in-stock listings by name or keyword (indexed MongoDB search/regex).
- **REQ-11:** Filter by category, min/max price, `listingType` (`sale`/`rent`/`both`), condition, logic voltage (`3.3V`/`5V`/etc.), and interface (`I2C`/`SPI`/`UART`/`Analog`/`Digital`/`PWM`).
- **REQ-12:** Sort by price (ascending/descending), rating (highest first), or newest.
- **REQ-13:** Recommend related approved, in-stock listings using explicit content-based scoring combining electrical compatibility with the viewed item, complementary/shared category, and seller/listing average rating.

### 4.4 Project Kit Builder and Compatibility Check (Priority: High)
Implemented in an isolated, pure, zero-DB module (`server/src/modules/compatibility/`):
- **REQ-14:** Select one main board and add parts with quantities (up to 20+ items).
- **REQ-15:** Flag logic voltage mismatches between part and board (respecting `logicVoltageTolerantMax`) and suggest a bidirectional logic level shifter or voltage regulator where applicable.
- **REQ-16:** Verify that the board supports every required interface (`digital`, `analog`, `pwm`, `i2c`, `spi`, `uart`).
- **REQ-17:** Validate pin budgets against board capacity: **I2C lines (SDA/SCL) are shared**, **SPI bus lines (MOSI/MISO/SCK) are shared while each SPI device consumes its own dedicated CS/SS digital pin**.
- **REQ-18:** Detect I2C address collisions: warn with jumper-reconfiguration guidance when devices have alternate configurable `i2cAddresses`; flag harder conflict when addresses are fixed or exhausted.
- **REQ-19:** Track estimated current draw **separately per power rail (5V vs. 3.3V)** and warn when demand exceeds the board's rail limit (e.g., Arduino Uno 3.3V rail = 50 mA).
- **REQ-20:** Report `unverified` when a required attribute is missing from a non-passive component. Passive accessories (breadboards, jumper wires) skip electrical rules cleanly.
- **REQ-21:** Resolve a saved kit to purchasable listings by auto-selecting the lowest-priced approved, in-stock sale listing per component in a review modal where users can swap seller, switch buy/rent, and see unavailable components clearly listed.
- **REQ-22:** Save, rename, edit, delete, and reuse kits.

### 4.5 Shopping Cart and Order Processing (Priority: High)
- **REQ-23:** Add, update quantities/rental dates, and remove cart items.
- **REQ-24:** Recheck live listing prices, approval status, and stock availability at checkout.
- **REQ-25:** Reserve stock atomically via MongoDB transactions / conditional `$inc` (`availableQuantity >= qty`) and optimistic `bookingVersion` locking for rental overlaps. **Dual-mode (`both`) stock rule:** a sale may proceed only if `availableQuantity >= saleQty` AND `totalQuantity - saleQty >= peakBookedRentalQty(from: today onwards)`.
- **REQ-26:** Release unpaid reservations automatically if payment is not completed within **15 minutes** (via `node-cron` job plus lazy check on checkout/reads).
- **REQ-27:** Checkout splits cart items into **homogeneous orders** grouped by `(sellerId, orderType: 'sale' | 'rental')` (and per rental date window), linked by a shared `checkoutGroupId` to one `Payment` record. Paid orders enter `paid_held`. Sellers accept (`accepted`) or reject (`refunded`, triggering simulated full refund, 0 commission). Unanswered orders expire after `sellerAcceptTimeoutHours` (default **48 hours**).
- **REQ-28:** Buyers and sellers view full order history, status transitions, handover notes, photos, and settlement ledger snapshots.

### 4.6 Rental Management (Priority: High)
- **REQ-29:** Compute `rentalFee = dailyRate × rentalDays × quantity` and display refundable `depositTotal = deposit × quantity` separately. Commission never applies to deposits.
- **REQ-30:** Block overlapping bookings for the same unit (`maxOverlappingBookedQty + requestedQty <= availableQuantity`) using compound index `(listingId, status, startDate, dueDate)`.
- **REQ-31:** Record seller handover and borrower return confirmations with condition notes and photos.
- **REQ-32:** Send an automated reminder email **1 day before the due date** (idempotent `reminderSentAt` guard).
- **REQ-33:** Calculate overdue late fee using `PlatformSettings.lateFeeMultiplier` (default **1.5× `dailyRate` per overdue day**), capped at `maxLateFeePercentOfDeposit` (default **100% of deposit**).
- **REQ-34:** Refund remaining deposit (`depositAmount - lateFeeAmount - approvedDeductions`) after successful lender inspection. If overdue exceeds `lostItemGraceDays` (default **7 days**), lender may escalate to an `unreturned_lost` dispute where Admin may forfeit up to 100% of deposit and suspend the borrower (REQ-46).

### 4.7 Payment Processing (Priority: High)
- **REQ-35:** Initiate payments through the sandbox gateway strategy service (`esewa` primary, `khalti` optional adapter).
- **REQ-36:** Verify every transaction server-side: decode payload, verify HMAC-SHA256 signature (`timingSafeEqual` for eSewa), confirm `amount` and `transactionUuid`, and call the gateway status/lookup endpoint before marking orders `paid_held`.
- **REQ-37:** Keep seller's share in `settlementStatus: 'held'` until buyer confirms receipt (or auto-confirmation fires).
- **REQ-38:** Record `commissionRateSnapshot`, `commissionAmount`, `sellerPayable`, and `refundAmount` in the order/payment ledger.
- **REQ-39:** Enforce unique `transactionUuid` and idempotent callback handling so duplicate callbacks are safely ignored.

### 4.8 Reviews and Disputes (Priority: Medium)
- **REQ-40:** Allow exactly one rating (1–5) and comment per completed order item (`unique (buyerId, orderItemId)`). Updating reviews atomically updates both the **Listing rating** and the **Seller's aggregate rating**.
- **REQ-41:** Allow buyers or sellers/lenders to open disputes for wrong, faulty, damaged, or `unreturned_lost` items with evidence photos within `disputeWindowDays` (default **3 days**).
- **REQ-42:** Opening a dispute immediately sets `order.settlementStatus = 'frozen'` and `order.status = 'disputed'`, blocking payout until Admin resolution.
- **REQ-43:** Notify both parties by email upon Admin dispute decision. Resolutions distinguish `completed` (partial/no refund, commission applies to completed net share) vs. `refunded` (full refund, **0 commission**).

### 4.9 Administration and Reporting (Priority: Medium)
- **REQ-44:** Moderation queue to approve or reject pending listings with a recorded reason.
- **REQ-45:** Full CRUD over verified `Component` records (`specs`, `boardSpecs`, safety flags) and processing of `ComponentRequest` submissions.
- **REQ-46:** Suspend or unsuspend user accounts with reason; suspension immediately increments `tokenVersion` to revoke active sessions.
- **REQ-47:** Configure `PlatformSettings`: `commissionRatePercent` (0–20%, default 5), `lateFeeMultiplier` (default 1.5), `maxLateFeePercentOfDeposit` (default 100), `disputeWindowDays` (default 3, governing both dispute and auto-confirm windows), `reservationTimeoutMinutes` (15), `sellerAcceptTimeoutHours` (48), and `lostItemGraceDays` (7).
- **REQ-48:** Reporting dashboard covering completed sales, rentals, GMV, total commission earned, popular components, overdue rentals, pending moderation, and open disputes.
- **REQ-49:** Record every Admin mutation in immutable `AdminAuditLog` with `adminId`, `action`, `targetType`, `targetId`, `reason`, `metadata`, and timestamp.

---

## 5. Other Nonfunctional Requirements

### 5.1 Performance Requirements
- **REQ-50:** Return catalog search results within 3 seconds for 95% of requests at 100 concurrent users. *Evaluation note:* On free-tier Render/Atlas M0 hosting, cold starts apply; REQ-50 is verified via local/staging load testing (`autocannon`/`k6`) supported by MongoDB compound and text indexes.
- **REQ-51:** Return compatibility results within **2 seconds** for a kit of up to 20 items (verified in unit tests; pure JS execution runs in milliseconds).

### 5.2 Safety Requirements
- **REQ-52:** Prohibit listing of **damaged lithium batteries** and **mains-voltage modules** in v1.1. Enforced deterministically via:
  1. `Component.isMainsVoltage` flag (listing creation blocked for mains-voltage components).
  2. `Listing.condition` enum strictly excludes `damaged` (`new | like_new | good | fair`).
  3. Keyword screening on listing titles/descriptions for unsafe terms (e.g., `220V`, `240V`, `AC mains`, `damaged lipo`, `swollen battery`).
  4. `Component.isLithiumBattery` triggers safety warning badges and extra moderation scrutiny.
- **REQ-53:** Prominently display in the Kit Builder and API output that compatibility checks are automated guidance only and users must verify manufacturer datasheets before powering any circuit.
- **REQ-54:** Preserve `Order`, `Rental`, `Payment`, and `Dispute` records strictly through **soft deletion** (`deletedAt` timestamp).

### 5.3 Security Requirements
- **REQ-55:** Hash passwords using **bcrypt** (cost factor 12 in production/dev) and hash OTP codes & refresh tokens with SHA-256.
- **REQ-56:** Never store wallet credentials, MPINs, OTPs, or payment card numbers.
- **REQ-57:** Validate and sanitize all request inputs using **Zod schemas** and recursive **NoSQL injection sanitization** (stripping `$` operators and dotted keys); protect against **XSS** (React escaping, Helmet CSP/security headers) and **CSRF** (`SameSite=Lax` HttpOnly cookies + Origin/custom header checks on auth cookie mutations + strict CORS).
- **REQ-58:** Rate-limit auth endpoints; enforce DB-backed lockout after **5 failed login attempts** (15-minute lock), max **5 OTP verification attempts**, and 60-second OTP resend cooldown.
- **REQ-59:** Restrict uploads to `image/jpeg`, `image/png`, and `image/webp` verified by **both MIME header and binary magic-byte signatures**, max **5 MB** per file, max **5 files** per request.

### 5.4 Software Quality Attributes
- **Availability:** Target 99% uptime during the scheduled academic evaluation/viva window.
- **Usability:** A first-time user can build a 3-part kit and inspect compatibility within 5 minutes.
- **Reliability:** Stock reservation, order creation, payment verification, and settlement ledger updates use transactional semantics / atomic conditional writes and idempotent handlers.
- **Maintainability:** Compatibility engine lives in an isolated, zero-DB module (`server/src/modules/compatibility/`) with exhaustive Jest unit tests.
- **Portability:** Works across current desktop and mobile browsers with zero installation.
- **Scalability:** Flexible component `category` strings and structured `specs` allow new component families without schema migrations.

### 5.5 Business Rules
- **REQ-60:** A user cannot purchase or rent their own listing.
- **REQ-61:** Commission applies solely to completed sale/rental fee totals—never to refundable deposits or fully refunded orders.
- **REQ-62:** If the buyer neither confirms receipt nor opens a dispute within `PlatformSettings.disputeWindowDays` (default **3 days**) of recorded handover, receipt is automatically confirmed (`completed`, commission applied, seller payable released).
- **REQ-63:** Only `admin` users may resolve disputes, moderate listings, modify `PlatformSettings`, or edit `Component` specifications.

---

## 6. Other Requirements
- **Database & Backups:** Validate ObjectId references in the application layer. Production requires MongoDB Atlas M10+ automated backups (30-day retention). For Atlas M0 / local evaluation, CircuitSathi provides `server/scripts/backupMongo.js` wrapping `mongodump` with automated 30-day archive pruning.
- **Localization:** English UI in v1.1; Nepali localization is planned as a future enhancement.
- **Legal:** Publish Terms of Use, Privacy Policy, and Rental & Refund Policy pages.
- **SEO:** Dynamic per-page `<title>` and `<meta name="description">`, readable URLs, `robots.txt`, and server-generated `/sitemap.xml`.
- **Testing:** Jest + Supertest unit tests (compatibility engine, eSewa HMAC/verify, rental fees, recommendations) and integration tests (auth, listings, concurrent last-unit checkout, payments, rentals, dual-mode stock protection, reviews, disputes, admin).

---

## Appendix A: Glossary

| Term | Definition |
|---|---|
| Component | Admin-verified catalog specification record (board, sensor, actuator, module, accessory) |
| Listing | A seller's approved offer of a Component for sale, rent, or both |
| Kit | A user's saved project assembly built around one microcontroller board |
| Checkout Group | `checkoutGroupId` linking homogeneous per-seller/per-type orders paid in one gateway transaction |
| Logic Voltage | Operating signal voltage level (e.g., 3.3 V or 5 V) |
| I2C / SPI / UART | Serial communication buses (I2C & SPI share data lines; SPI requires dedicated CS pin per device) |
| PWM | Pulse Width Modulation signal pin |
| Deposit | Refundable security amount collected on rentals (excluded from commission) |
| Simulated Escrow | Transactional DB ledger state holding seller payout until buyer receipt confirmation or auto-confirm |

---

## Appendix B: Analysis Models

### Figure B.1: Use Case Diagram

```mermaid
flowchart LR
    Visitor([Visitor])
    User([Verified User\nBuyer/Renter & Seller/Lender])
    Admin([Admin])
    Gateway([eSewa / Khalti Sandbox])

    subgraph CircuitSathi
        UC1(Search & Filter Catalog)
        UC2(Build Kit & Check Compatibility)
        UC3(Register / Verify OTP / Login)
        UC4(Cart & Atomic Checkout)
        UC5(Pay & Verify Transaction)
        UC6(Confirm Receipt / Rent / Return)
        UC7(Create / Edit / Pause Listing)
        UC8(Accept/Reject, Handover & Inspect)
        UC9(Review Item & Raise Dispute)
        UC10(Moderate Listings & Manage Components)
        UC11(Resolve Disputes & Suspend Users)
        UC12(Configure Settings, Reports & Audit Logs)
    end

    Visitor --> UC1
    Visitor --> UC2
    Visitor --> UC3
    User --> UC1
    User --> UC2
    User --> UC4
    User --> UC5
    User --> UC6
    User --> UC7
    User --> UC8
    User --> UC9
    UC5 --> Gateway
    Admin --> UC10
    Admin --> UC11
    Admin --> UC12
```

### Figure B.2: MongoDB Collection Relationship Diagram (14 Collections)

```mermaid
erDiagram
    USER ||--o{ OTP : "verifies"
    USER ||--o{ LISTING : "sells/lends"
    USER ||--o{ KIT : "saves"
    USER ||--|| CART : "owns"
    USER ||--o{ ORDER : "buys/sells"
    USER ||--o{ COMPONENT_REQUEST : "requests"
    USER ||--o{ ADMIN_AUDIT_LOG : "performs"
    COMPONENT ||--o{ LISTING : "referenced by"
    COMPONENT ||--o{ KIT : "board & items"
    LISTING ||--o{ RENTAL : "booked via"
    ORDER ||--o{ RENTAL : "tracks"
    PAYMENT }o--o{ ORDER : "covers via checkoutGroupId"
    ORDER ||--o{ REVIEW : "rated per item"
    ORDER ||--o{ DISPUTE : "disputed via"
    PLATFORM_SETTINGS {
        string key PK
        number commissionRatePercent
        number lateFeeMultiplier
        number maxLateFeePercentOfDeposit
        number disputeWindowDays
        number reservationTimeoutMinutes
        number sellerAcceptTimeoutHours
        number lostItemGraceDays
    }
```

### Figure B.3: Updated Order State Machine (v1.1)

```mermaid
stateDiagram-v2
    [*] --> pending_payment : Atomic Checkout (15 min TTL)
    pending_payment --> cancelled : Timeout / Buyer Cancel (Stock Released)
    pending_payment --> paid_held : Gateway Verified Server-Side

    paid_held --> accepted : Seller Accepts (48h SLA)
    paid_held --> refunded : Seller Rejects / 48h Timeout (0% Commission)

    accepted --> handed_over : Seller Confirms Handover + Photos (Sale)
    accepted --> rented : Seller Confirms Handover + Photos (Rental)

    handed_over --> completed : Buyer Confirms / Auto-Confirm (Commission Applies)
    handed_over --> disputed : Dispute Raised (Settlement Frozen)

    rented --> returned : Borrower Returns + Condition Notes/Photos
    rented --> disputed : Overdue > 7d Lost / Issue (Settlement Frozen)

    returned --> completed : Lender Inspection Passed / Late Fee Settled (Commission Applies)
    returned --> disputed : Lender Claims Damage (Settlement Frozen)

    disputed --> completed : Admin Releases / Partial Settlement (Commission Applies)
    disputed --> refunded : Admin Full Refund (0% Commission)

    completed --> [*]
    refunded --> [*]
    cancelled --> [*]
```

---

## Appendix C: Finalized Appendix C Decisions (Previously TBD in v1.0)

| # | Item | Finalized v1.1 Specification |
|---|---|---|
| 1 | Commission rate | **5% default** (Admin-configurable `0–20%`), charged only on completed sale/rental fees, never on refundable deposits or refunded orders. |
| 2 | Late fee & cap | **`1.5× dailyRate` per overdue day**, capped at **100% of the rental deposit**. |
| 3 | Payment gateway | **eSewa ePay v2 Sandbox (primary)** (`EPAYTEST`, secret `8gBm/:&EnhH.1/q`, HMAC-SHA256 + status lookup API) + **Khalti ePayment v2 Sandbox** adapter toggled via env vars behind `PaymentGatewayService`. |
| 4 | Initial components | **25 datasheet-verified components** (5 boards + 20 parts covering sensors, displays, actuators, comms, logic level shifter, breadboard, jumper wires) + 1 flagged mains-voltage restricted component for REQ-52 testing. |
| 5 | Hosting provider | **Vercel** (React client), **Render / Railway** (Express API), **MongoDB Atlas M0** (DB + `mongodump` backup script), **Cloudinary** (object storage + local disk fallback in dev/test). |
| 6 | Lost / unreturned rentals | After **7 overdue days** (configurable `lostItemGraceDays`), lender may escalate to an `unreturned_lost` dispute; Admin may forfeit up to **100% of deposit** to lender and suspend the borrower account (REQ-46). |
