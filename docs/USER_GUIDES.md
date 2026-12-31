# CircuitSathi User Guides & Policies

Welcome to **CircuitSathi** — the student electronics parts exchange and automated compatibility kit builder.

---

## 1. Buyer & Renter Guide

### Getting Started
1. Click **Register** and provide your name, unique email, phone number, and password.
2. Enter the 6-digit OTP emailed to your inbox (valid for 10 minutes; 60-second resend cooldown).
3. Browse the **Catalog** using keyword search, category filters, price range, listing type (`Sale`, `Rent`, `Both`), condition, logic voltage, and interface filters.

### Building a Project Kit & Checking Compatibility
1. Open the **Kit Builder**.
2. **Step 1 — Choose a Main Board** (e.g., Arduino Uno R3, ESP32 DevKit V1, NodeMCU ESP8266, Raspberry Pi Pico).
3. **Step 2 — Add Parts & Quantities** (sensors, displays, motors, relays, passive accessories).
4. **Step 3 — Review Compatibility Report:** Every check displays both an **icon and text status**:
   - **Compatible:** Verified safe within voltage, pin, interface, and current specifications.
   - **Warning:** Works with precautions (e.g., I2C alternate address jumper change or near-limit current draw).
   - **Incompatible:** Electrical or hardware mismatch (e.g., 5V sensor output to 3.3V-only board pin, missing interface, insufficient pins, or unresolvable I2C conflict).
   - **Unverified:** A required electrical spec is missing; verify the manufacturer datasheet before wiring.
5. **Step 4 — Save or Add to Cart:** Save/rename your kit for later reuse, or click **Add Kit to Cart** to auto-select the lowest-priced approved sale listing per component. You can swap sellers, toggle buy/rent, and review any unavailable items before adding.

### Checkout, Payment & Receipt
- Your cart automatically splits items into **homogeneous orders** per `(seller, orderType)` and rental date window, linked by one `checkoutGroupId` to a single sandbox payment.
- Stock is reserved atomically for **15 minutes**.
- Complete sandbox payment using **eSewa ePay v2** (`EPAYTEST`) or optional **Khalti ePayment v2**.
- Once the seller accepts (within 48 hours) and records handover with condition notes/photos, inspect your received item and click **Confirm Receipt** (or raise a **Dispute** within `3` days). If you take no action within 3 days, receipt auto-confirms.
- Completed order items can be reviewed once (1–5 stars + comment).

---

## 2. Seller & Lender Guide

### Listing Components
1. Navigate to **Seller Dashboard → Create Listing**.
2. Select a verified catalog **Component**. If missing, use **Request Missing Component** so Admin can add its datasheet specs.
3. Choose `Sale`, `Rent`, or `Both`:
   - `Sale` / `Both`: requires `salePrice` (NPR).
   - `Rent` / `Both`: requires `dailyRate` (NPR/day), refundable `deposit` (NPR), and `maxRentalDays`.
4. Allowed conditions: `new`, `like_new`, `good`, `fair` (**damaged** items are strictly forbidden).
5. **Safety Policy (REQ-52):** Mains-voltage modules (e.g., 220V/240V AC relays) and damaged lithium batteries are strictly prohibited.
6. New listings stay **Pending** until Admin approval.

### Editing Rules
- Updating **quantity** or toggling **pause/unpause** keeps an approved listing visible in the catalog.
- Substantive edits (title, description, photos, condition, component, type, prices) reset status to **Pending** for re-moderation.

### Fulfilling Orders & Rental Inspections
1. Paid orders appear as `paid_held`. **Accept** or **Reject** within **48 hours** (rejecting triggers a full simulated refund with zero commission).
2. After coordinating handover, record **Confirm Handover** with condition notes and photos.
3. For rentals, after the borrower submits return notes/photos, perform **Inspect Return**:
   - **Pass:** Refunds deposit minus any applicable overdue late fee (`1.5× dailyRate/day`, capped at 100% of deposit).
   - **Claim Damage:** Opens a dispute, freezing settlement until Admin resolves it.
   - **Lost / Unreturned:** If overdue exceeds **7 days**, escalate to an `unreturned_lost` dispute.

---

## 3. Admin Manual

1. **Listing Moderation Queue:** Review pending listings, verify photos/safety compliance, and **Approve** or **Reject** with a clear reason.
2. **Component Database CRUD:** Only Admins maintain electrical specs (`specs`, `boardSpecs`, `isMainsVoltage`, `isLithiumBattery`). Process seller **Component Requests** directly into catalog components.
3. **Dispute Resolution:** Review evidence photos from both parties while settlement is frozen. Choose resolution outcomes:
   - `release_to_seller` / `partial_refund`: marks order `completed` (commission applies).
   - `full_refund`: marks order `refunded` (zero commission).
   - `forfeit_deposit`: assigns deposit deduction up to 100% on `unreturned_lost` or damage claims.
4. **User Suspension:** Suspend policy violators with a reason; active JWT refresh sessions are immediately revoked.
5. **Platform Settings:** Configure `commissionRatePercent` (0–20%), `lateFeeMultiplier`, `maxLateFeePercentOfDeposit`, `disputeWindowDays`, `reservationTimeoutMinutes`, `sellerAcceptTimeoutHours`, and `lostItemGraceDays`.
6. **Reports & Audit Logs:** Inspect sales, rentals, GMV, commission earned, popular components, overdue rentals, and the immutable `AdminAuditLog`.

---

## 4. Compatibility Warning Reference

| Check | What It Verifies | Common Fix |
|---|---|---|
| **Logic Voltage** | Ensures part output/input logic matches board voltage (respecting `logicVoltageTolerantMax`). | Add a **4-channel Bidirectional Logic Level Shifter** between 5V and 3.3V devices. |
| **Interface Support** | Verifies board supports Digital, Analog, PWM, I2C, SPI, or UART. | Choose a board with the required interface or add an external converter module. |
| **Pin Budget** | Counts digital/analog/PWM pins. I2C & SPI bus lines are shared; each SPI device requires **1 dedicated CS pin**. | Free pins or move to a board with more GPIO (e.g., ESP32 or Arduino Mega-class board). |
| **I2C Address Conflict** | Detects two I2C devices sharing the same default hex address (e.g., `0x68`). | Re-solder/wire the AD0/SDO jumper to an alternate address (e.g., `0x69` or `0x77`). |
| **Per-Rail Current Draw** | Sums estimated current separately for **5V** and **3.3V** rails against board limits. | Power servos, motors, GSM modules, or relays from an external regulated supply with common GND. |
| **Unverified Check** | Flags any non-passive part missing required datasheet fields. | Verify the component datasheet manually before applying power. |

> **Safety Disclaimer (REQ-53):** Compatibility results are automated guidance only. Always verify official manufacturer datasheets, polarity, and current ratings before powering any circuit.

---

## 5. Rental & Refund Policy Summary

- **Commission:** 5% default (Admin-configurable 0–20%), applied solely to completed sales and rental fees—never to refundable deposits.
- **Late Fees:** `1.5× dailyRate` per overdue day, capped at 100% of the rental deposit.
- **Lost/Unreturned Items:** After 7 overdue days, lenders may escalate to an `unreturned_lost` dispute. Admins may forfeit up to 100% of deposit and suspend the borrower.
- **Dispute & Auto-Confirm Window:** Default 3 days after recorded handover.
