# CircuitSathi REST API Specification (`/api/v1`)

Base URL: `http://localhost:5000/api/v1` (or configured `API_URL`).  
Authentication: `Authorization: Bearer <accessToken>` + `HttpOnly` refresh cookie (`refreshToken`).  
All responses return JSON with `{ success, message?, data? }`. Validation errors return HTTP `400`, unauthorized `401`, forbidden `403`, missing `404`, and stock/concurrency conflicts `409`.

## System & SEO
- `GET /api/v1/health` — API & DB status
- `GET /sitemap.xml` — Dynamic XML sitemap of public pages & approved listings
- `POST /api/v1/uploads/images` — Auth; multipart `images` (max 5 JPEG/PNG/WebP, ≤ 5 MB, magic-byte verified)

## Auth (`/api/v1/auth`)
- `POST /register` — Register user & send email OTP
- `POST /verify-otp` — Verify email with 6-digit OTP
- `POST /resend-otp` — Resend OTP (60s cooldown)
- `POST /login` — Login (5 failed attempts → 15 min lockout)
- `POST /refresh` — Rotate HttpOnly refresh token & issue new access token
- `POST /logout` — Auth; clear refresh hash & increment `tokenVersion`
- `POST /forgot-password` — Send reset OTP
- `POST /reset-password` — Reset password with OTP & revoke existing sessions
- `GET /me` — Auth; current user profile
- `PATCH /me` — Auth; update name/phone

## Components (`/api/v1/components`)
- `GET /` — Public list (filter `role`, `category`, `q`, `includeRestricted`)
- `GET /:idOrSlug` — Public component datasheet specs
- `POST /requests` — Auth; request missing component (REQ-9)

## Listings (`/api/v1/listings`)
- `GET /` — Public approved in-stock listings (`q`, `category`, `type`, `condition`, `logicVoltage`, `interface`, `minPrice`, `maxPrice`, `sort`, `page`, `limit`)
- `GET /mine` — Auth; current user's listings (all statuses)
- `GET /:id` — Public (or owner/admin for non-approved) listing details
- `GET /:id/recommendations` — Content-based recommended listings (REQ-13)
- `GET /:id/availability` — Rental availability & booked intervals (`?startDate=&endDate=`)
- `POST /` — Auth; create listing (REQ-52 safety checks; starts `pending`)
- `PATCH /:id` — Auth (owner); qty-only keeps status, substantive edits reset `pending`
- `PATCH /:id/pause` — Auth (owner); toggle `approved` ↔ `paused`
- `DELETE /:id` — Auth (owner); soft delete when no active orders/rentals

## Kit Builder (`/api/v1/kits`)
- `POST /check-compatibility` — Public stateless check `{ boardComponentId, items: [{ componentId, quantity }] }`
- `GET /` — Auth; list user's saved kits
- `POST /` — Auth; save kit
- `GET /:id` — Auth (owner); get saved kit + fresh compatibility evaluation
- `PATCH /:id` — Auth (owner); update/rename kit
- `DELETE /:id` — Auth (owner); delete kit
- `POST /:id/resolve-listings` — Auth (owner); auto-select lowest-priced approved sale listings + alternatives + unavailable items (REQ-21)
- `POST /:id/add-to-cart` — Auth (owner); add resolved listings to cart

## Cart (`/api/v1/cart`)
- `GET /` — Auth; get cart with live listing prices & computed rental estimates
- `POST /items` — Auth; add `{ listingId, mode, quantity, rentalStartDate?, rentalEndDate? }`
- `PATCH /items/:itemId` — Auth; update quantity/dates
- `DELETE /items/:itemId` — Auth; remove line item
- `DELETE /` — Auth; clear cart

## Orders (`/api/v1/orders`)
- `POST /checkout` — Auth; atomic reservation & homogeneous order split under `checkoutGroupId`
- `GET /` — Auth; list orders (`?role=buyer|seller&status=`)
- `GET /:id` — Auth (buyer/seller/admin); order details + associated rentals & payment
- `PATCH /:id/cancel` — Auth (buyer); cancel `pending_payment` order & release stock
- `PATCH /:id/accept` — Auth (seller); accept `paid_held` order → `accepted`
- `PATCH /:id/reject` — Auth (seller); reject `paid_held` order → `refunded` (0 commission, stock restored)
- `PATCH /:id/handover` — Auth (seller); confirm handover with notes & photos → `handed_over` (sale) or `rented` (rental)
- `PATCH /:id/confirm-receipt` — Auth (buyer); confirm sale receipt → `completed` (commission applies, seller payable released)

## Rentals (`/api/v1/rentals`)
- `GET /` — Auth; list rentals (`?role=borrower|lender`)
- `GET /:id` — Auth (borrower/lender/admin); rental details
- `PATCH /:id/return` — Auth (borrower); submit return with condition notes & photos
- `PATCH /:id/inspect` — Auth (lender); pass inspection (computes late fee & deposit refund → `completed`) or claim damage (`disputed`)

## Payments (`/api/v1/payments`)
- `POST /initiate` — Auth; `{ checkoutGroupId, gateway: 'esewa' | 'khalti' }`
- `POST /verify/esewa` — Verify Base64 payload HMAC + server-side status API (idempotent)
- `POST /verify/khalti` — Verify `pidx` via Khalti lookup API (idempotent)
- `GET /:transactionUuid` — Auth (buyer/admin); payment status & orders

## Reviews (`/api/v1/reviews`)
- `POST /` — Auth (buyer); 1 review per completed order item (updates Listing & Seller ratings)
- `GET /listing/:listingId` — Public reviews for a listing
- `GET /seller/:sellerId` — Public reviews for a seller

## Disputes (`/api/v1/disputes`)
- `POST /` — Auth (buyer/seller); open dispute with evidence photos (freezes settlement)
- `GET /mine` — Auth; disputes involving current user
- `GET /:id` — Auth (party/admin); dispute details

## Admin (`/api/v1/admin`)
All require `role === 'admin'`:
- `GET /listings/pending`
- `PATCH /listings/:id/moderate`
- `POST /components`, `PATCH /components/:id`, `DELETE /components/:id`
- `GET /component-requests`, `PATCH /component-requests/:id`
- `GET /users`, `PATCH /users/:id/suspend`
- `GET /disputes`, `PATCH /disputes/:id/resolve`
- `GET /settings`, `PATCH /settings`
- `GET /reports/summary`
- `GET /audit-logs`
