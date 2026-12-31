# CircuitSathi End-to-End Workflow Guide

This guide explains **exactly how every workflow works** from start to finish — useful both for first-time users and for your BSc CSIT 6th-semester viva/demo.

> **One verified user account (`role: 'user'`) can do both:** buy/rent parts AND list their own spare parts for sale or rent (self-purchase is blocked by `REQ-60`).

---

## 1. Account Registration, Email OTP & Login Flow

```text
Visitor → Register → Server hashes password (bcrypt) & generates 6-digit OTP
        → OTP hashed (SHA-256) in MongoDB `Otp` (10 min TTL)
        → Dev mode prints OTP in `node mern` terminal (`[mailer:dev] OTP for ...`)
        → User enters OTP on `/verify-otp` → `isVerified = true`
        → Login → Short-lived Access JWT (15m) + HttpOnly Refresh Cookie (7d, hashed)
```
- **Brute-force protection (`REQ-58`):** 5 failed logins lock the account for 15 minutes; OTP verification allows max 5 attempts with a 60-second resend cooldown.
- **True logout (`REQ-3`):** Clicking Logout clears `refreshTokenHash` and increments `tokenVersion`, immediately invalidating old access and refresh tokens.

---

## 2. Seller Listing Flow (With Mandatory Photo Uploads)

```text
Verified User → `/seller` → Create Listing
  1. Choose a verified catalog Component (e.g., ESP32 DevKit V1)
     (If missing, use "Request Component" tab → Admin adds datasheet specs)
  2. Pick `sale`, `rent`, or `both` and enter NPR pricing / deposit / max days
  3. Pick condition (`new`, `like_new`, `good`, `fair` — `damaged` is blocked!)
  4. Upload 1–5 real photos (JPEG/PNG/WebP, ≤ 5 MB, magic-byte verified)
     → Saved to Cloudinary (if configured) or local `server/uploads/`
     → Photo #1 becomes the listing Cover image
  5. Submit → Safety screen (`REQ-52`) blocks mains-voltage & damaged LiPo terms
     → Created with `status: 'pending'` (hidden from public catalog!)
  6. Admin reviews in `/admin` → Moderation tab
     → Approve: goes live in `/catalog`
     → Reject: seller sees the rejection reason
```
- **Editing rules:** Updating **quantity** or toggling **Pause/Resume** keeps an approved listing live. Substantive edits (title, description, photos, condition, type, price, component) automatically reset `status` back to `pending` for re-approval.

---

## 3. Project Kit Builder & Compatibility Check Flow

```text
User → `/kit-builder`
  1. Step 1: Select a main board card (default comes from Personal Preferences)
  2. Step 2: Filter parts by category & click "+ Add" with quantities
  3. Step 3: Pure zero-DB compatibility engine (`server/src/modules/compatibility/`) evaluates:
       • Logic voltage (3.3V vs 5V) + suggests Bidirectional Logic Level Shifter
       • Required interfaces (Digital, Analog, PWM, I2C, SPI, UART)
       • Pin budget (I2C & SPI buses are shared; each SPI device uses 1 dedicated CS pin)
       • I2C address collisions (flags alternate jumper options vs exhausted pools)
       • Per-rail current draw (5V rail vs 3.3V rail tracked separately)
       • Unverified warnings if any non-passive attribute is missing
  4. Step 4: Save/rename kit, OR click "Add Kit to Cart"
       → Auto-selects the lowest-priced approved in-stock seller listing per part
       → Modal lets you swap sellers, switch Buy/Rent, and shows unavailable items
```

---

## 4. Buyer Browsing, Cart & Atomic Checkout Flow

```text
User → `/catalog` (search, filter by category/voltage/interface/condition, Grid/List view)
     → `/listings/:id` (real photos, specs, reviews, content-based recommendations)
     → Choose Buy or Rent (with start/end dates & separate deposit breakdown)
     → Add to Cart (`/cart`)
     → Click "Checkout & Reserve Stock"
         1. Lazy check releases any expired 15-min unpaid reservations first
         2. Cart splits into **homogeneous orders** per `(sellerId, orderType, rentalWindow)`
            all linked by ONE `checkoutGroupId`
         3. Atomic stock reservation:
            - Sale: verifies `totalQty - qty >= peakFutureBookedRentalQty` & atomic `$inc`
            - Rental: checks overlap sweep-line & bumps optimistic `bookingVersion`
            (Two buyers racing for the last unit → 1 gets `201`, 1 gets `409`!)
         4. Buyer pays ONCE via eSewa ePay v2 Sandbox (or optional Khalti v2)
         5. Callback page sends signed Base64 data to `POST /api/v1/payments/verify/esewa`
            → Server checks HMAC-SHA256 + amount + UUID + eSewa Status Lookup API
            → Marks all linked orders `paid_held` (`settlementStatus: 'held'`)
            → Duplicate callbacks are safely ignored (`REQ-39`)
```

---

## 5. Order Fulfillment & Rental Return Lifecycle

### A. Sale Order
`paid_held` → Seller **Accepts** (`accepted`, 48h SLA) or **Rejects** (`refunded`, 0% commission, stock restored) → Seller records **Handover** with condition notes & photos (`handed_over`) → Buyer clicks **Confirm Receipt** (or auto-confirms after `disputeWindowDays = 3` days) → **`completed`** (5% commission calculated, seller payable released) → Buyer can leave **1 review** per item (updates both listing & seller ratings).

### B. Rental Order
`paid_held` → Seller **Accepts** (`accepted`) → Seller records **Handover** with notes/photos (`rented`, rental `active`) → Automated cron emails reminder 1 day before due date → Borrower submits **Return** with condition notes/photos (`returned` / `return_submitted`) → Lender runs **Inspect Return**:
- **Pass:** Calculates late fee (`1.5× dailyRate × overdueDays`, capped at `100%` of deposit), refunds remaining deposit (`deposit - lateFee`), marks order **`completed`**. Commission (5%) applies **only** to rental fee — never the deposit!
- **Claim Damage:** Automatically opens a `Dispute` and freezes settlement (`frozen`).
- **Unreturned > 7 days overdue:** Lender can escalate to an `unreturned_lost` dispute.

---

## 6. Disputes & Admin Console (`/admin`)

1. **Moderation Queue:** Approve or reject pending seller listings (with required reason).
2. **Components CRUD:** Create/edit datasheet specs & safety flags (`isMainsVoltage`, `isLithiumBattery`).
3. **Component Requests:** Convert seller requests into verified catalog components.
4. **Disputes:** Review evidence photos while settlement is frozen. Resolutions:
   - `full_refund` → order `refunded` (**0% commission**)
   - `partial_refund` / `release_to_seller` / `forfeit_deposit` → order `completed` (commission on net completed fee)
   - Emails both parties automatically (`REQ-43`).
5. **Users:** Suspend/unsuspend violators (immediately revokes active JWT sessions).
6. **Platform Settings:** Configure commission (0–20%), late-fee multiplier, cap %, dispute/auto-confirm window, reservation timeout, seller SLA, and lost-item grace days.
7. **Reports & Audit Logs:** Sales/rental GMV, commission earned, overdue rentals, popular components, and immutable `AdminAuditLog`.
