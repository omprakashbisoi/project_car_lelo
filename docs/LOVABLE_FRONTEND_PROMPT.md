# Master Prompt & Exact API Contract for Lovable (CarLelo V2 Frontend)

> Copy and paste everything below the line directly into **Lovable** to build the React + TypeScript + Tailwind CSS + shadcn/ui frontend with zero API mismatches.

---

```text
Build a modern, production-grade responsive web application for **CarLelo** — a used-car marketplace connecting Buyers and Sellers, with a hidden Admin moderation portal.

Tech Stack:
- React + TypeScript + Vite + Tailwind CSS + shadcn/ui + Lucide React icons
- Clean automotive marketplace aesthetic: crisp white/off-white backgrounds, dark charcoal typography (#0F172A), subtle cobalt blue primary accents (#2563EB), status badges, responsive desktop + tablet + mobile layouts.
- Connect ALL data and actions strictly to the live Django REST Framework backend API described below (use an environment variable `VITE_API_BASE_URL` defaulting to `http://127.0.0.1:8000/api/v1` and `VITE_WS_BASE_URL` defaulting to `ws://127.0.0.1:8000`). Do NOT invent mock endpoints or change field names.

================================================================
1. CRITICAL GLOBAL API & AUTHENTICATION RULES
================================================================
- JWT Auth: Store `access` and `refresh` tokens from login/register/role-switch responses. Attach `Authorization: Bearer <access>` to authenticated requests.
- Auto Token Refresh: On `401 Unauthorized`, attempt `POST /auth/token/refresh/` with `{ "refresh": "<refresh_token>" }`. Note that refresh rotates BOTH `access` and `refresh` tokens—save both! If refresh fails, clear tokens and prompt Login.
- Role Switching Token Update: Whenever calling `POST /auth/role-switch/`, the response returns fresh `tokens` (`access` & `refresh`) with the updated `role` claim—immediately replace stored tokens and user state.
- Error Handling Helper: The backend wraps validation/DRF exceptions as:
  `{ "success": false, "status_code": number, "errors": Record<string, any> }`
  AND custom view responses may return `{ "detail": string }` or `{ "code": "PII_BLOCKED", "detail": string, "reasons": string[] }`.
  Write a centralized `extractApiError(err)` helper checking `err.code`, `err.detail`, `err.errors?.detail`, or flattening `err.errors` field arrays so every form/toast displays clean messages with zero crashes.
- Pagination vs Array Rule (VERY IMPORTANT):
  - Paginated endpoints return `{ count, next, previous, results: [...] }`:
    `GET /cars/`, `GET /cars/seller/`, `GET /cars/admin/pending/`, `GET /cars/admin/users/`, `GET /chat/notifications/`
  - Plain JSON array endpoints return `[...]` directly:
    `GET /catalog/brands/`, `GET /catalog/brands/:brandId/models/`, `GET /catalog/models/:modelId/variants/`, `GET /engagement/wishlist/`, `GET /engagement/cart/`, `GET /chat/rooms/`, `GET /chat/rooms/:roomId/messages/`, `GET /deals/`
  - Custom wrapper endpoints:
    `GET /cars/nearby/` -> `{ has_nearby_cars, popup_message, radius_km, count, results: [...] }`
    `GET /catalog/filters/` -> `{ brands, models, variants, fuel_types, transmissions, years }`
    `GET /engagement/sellers/:sellerId/reviews/` -> `{ seller_id, seller_username, average_rating, review_count, reviews: [...] }`
    `GET /analytics/seller/dashboard/` -> `{ summary, vehicles: [...] }`
    `GET /analytics/admin/overview/` -> `{ users, vehicles, chat, deals }`

================================================================
2. USER ROLES & NAVIGATION LAYOUTS (SEPARATE EXPERIENCES)
================================================================
1. **Public / Buyer Experience (`/`, `/cars`, `/cars/:id`, `/buyer/wishlist`, `/buyer/cart`, `/buyer/chat`, `/buyer/deals`, `/profile`)**:
   - Available to Guests (browse/filter/nearby) and Authenticated Buyers.
   - Do NOT show the Seller Dashboard navigation to users with `role === "buyer"`.
2. **Seller Dashboard (`/seller/dashboard`, `/seller/vehicles`, `/seller/vehicles/new`, `/seller/vehicles/:id/edit`, `/seller/chat`, `/seller/deals`)**:
   - Only visible when `user.role === "seller"`.
   - If a `buyer` wants to sell a car, show a button/card in `/profile` ("Become a Seller") that calls `POST /auth/role-switch/` with `{ "role": "seller" }`.
3. **Admin Portal (`/admin/dashboard`, `/admin/pending`, `/admin/users`)**:
   - **HIDDEN from public Sign In / Sign Up UI.** Never show an "Admin" radio/option during signup or login!
   - Accessible only via direct URL `/admin/dashboard` when an authenticated user has `user.role === "admin"`.

================================================================
3. COMPLETE ENDPOINT CONTRACTS & EXACT PAYLOADS
================================================================

--- A. AUTHENTICATION & PROFILE (`/auth/`) ---
Note: Public signup ONLY offers `role: "buyer" | "seller"`. Every user MUST verify BOTH `email` and `phone`. They can start with either Email OR Phone, and the UI automatically asks for and verifies the second channel!

1. **Step 1 — Start Signup:** `POST /auth/register/start/`
   - Body: `{ "channel": "email" | "phone", "value": string, "role": "buyer" | "seller" }`
   - 200 Response: `{ "flow_token": string, "primary_channel": "email"|"phone", "next_step": "verify_primary_otp", "detail": string }`
2. **Step 2 — Verify Primary OTP:** `POST /auth/register/verify-primary/`
   - Body: `{ "flow_token": string, "otp": string }` (6 digits)
   - 200 Response: `{ "flow_token": string, "primary_verified": true, "next_required_channel": "phone" | "email", "detail": string }`
   - UI dynamically renders input for `next_required_channel` (if `"phone"`, ask for 10-digit phone; if `"email"`, ask for email).
3. **Step 3 — Add Secondary Channel:** `POST /auth/register/add-secondary/`
   - Body: `{ "flow_token": string, "value": string }`
   - 200 Response: `{ "flow_token": string, "secondary_channel": "phone"|"email", "next_step": "verify_secondary_otp", "detail": string }`
4. **Step 4 — Verify Secondary OTP:** `POST /auth/register/verify-secondary/`
   - Body: `{ "flow_token": string, "otp": string }`
   - 200 Response: `{ "flow_token": string, "ready_to_complete": true, "detail": string }`
5. **Step 5 — Complete Registration:** `POST /auth/register/complete/`
   - Body: `{ "flow_token": string, "username": string, "first_name": string, "last_name"?: string, "age": number (>=18), "password": string, "confirm_password": string }`
   - 201 Response: `{ "user": User, "tokens": { "access": string, "refresh": string } }`
6. **Login (Email OR Phone):** `POST /auth/login/`
   - Body: `{ "identifier": string, "password": string }` (single input labeled "Email or 10-digit Phone Number")
   - 200 Response: `{ "user": User, "tokens": { "access": string, "refresh": string } }`
7. **Token Refresh:** `POST /auth/token/refresh/` -> Body: `{ "refresh": string }` -> `{ "access": string, "refresh": string }`
8. **Logout:** `POST /auth/logout/` -> Body: `{ "refresh": string }` -> 200
9. **Profile Get/Update:** `GET / PATCH /auth/me/`
   - User object: `{ id, username, email, phone, role, is_email_verified, is_phone_verified, first_name, last_name, age, bio, profile_image, location, location_summary: { id, city, state, pin, latitude, longitude } | null, created_at }`
   - PATCH accepts `username, first_name, last_name, age, bio, profile_image` (use `multipart/form-data` if uploading `profile_image`).
10. **Role Switch (Profile):** `POST /auth/role-switch/`
    - Body: `{ "role": "buyer" | "seller" }`
    - 200 Response: `{ "role": string, "tokens": { "access": string, "refresh": string }, "detail": string }`
11. **Password Reset:**
    - `POST /auth/password-reset/request/` -> `{ "identifier": string }`
    - `POST /auth/password-reset/verify-otp/` -> `{ "identifier": string, "otp": string }`
    - `POST /auth/password-reset/confirm/` -> `{ "identifier": string, "new_password": string, "confirm_password": string }`

--- B. SMART LOCATION (`/locations/`) ---
Supports Auto GPS (browser `navigator.geolocation`) OR Manual entry (`city`, `state`, `pin`, `address`).
1. **Save Authenticated User Location:** `POST /locations/me/`
   - Auto Body: `{ "mode": "auto", "latitude": number, "longitude": number }`
   - Manual Body: `{ "mode": "manual", "city": string, "state": string, "pin"?: string, "address"?: string }`
   - 200 Response: `{ id, location_type, source, city, state, country, pin, address, latitude, longitude }`
2. **Resolve Guest Location (Unregistered User):** `POST /locations/resolve/` (AllowAny)
   - Same body -> returns `{ source, city, state, pin, address, latitude, longitude }` (store in localStorage for guest nearby search!).

--- C. CASCADING CATALOG & FILTERS (`/catalog/`) ---
1. `GET /catalog/brands/` -> `Array<{ id, name, slug }>`
2. `GET /catalog/brands/:brandId/models/` -> `Array<{ id, brand, brand_name, name, body_type }>`
3. `GET /catalog/models/:modelId/variants/` -> `Array<{ id, car_model, name, fuel_type, transmission, base_ex_showroom_price }>`
4. `GET /catalog/filters/?brand_id=&model_id=` -> `{ brands, models, variants, fuel_types: [{value, label}], transmissions: [{value, label}], years: number[] }`
   - Use this for BOTH Buyer cascading filters (selecting Brand loads Models & activates Model dropdown; selecting Model loads Variants) AND Seller car registration!

--- D. BUYER & GUEST VEHICLE DISCOVERY (`/cars/`) ---
`VehicleSummary` fields: `{ id, brand, brand_name, car_model, model_name, variant, variant_name, manufacturing_year, asking_price, fuel_type, transmission, kilometers_driven, city, registration_state, status, primary_image, distance_km, price_rating: { estimated_market_price, asking_price, difference_percent, rating: "GREAT_DEAL"|"FAIR_PRICE"|"ABOVE_MARKET" }, created_at }`

1. **Browse & Filter Active Cars (Guest + Auth):** `GET /cars/`
   - Query params: `brand`, `car_model`, `variant`, `fuel_type`, `transmission`, `min_price`, `max_price`, `min_year`, `max_year`, `max_km`, `city`, `state`, `search`, `ordering` (`-created_at`, `asking_price`, `-asking_price`, `-manufacturing_year`, `kilometers_driven`), `page`, `page_size`.
   - Response: `{ count, next, previous, results: VehicleSummary[] }`
2. **Location-Based Nearby Cars (Guest + Auth):** `GET /cars/nearby/`
   - Query params: `lat`, `lon`, `radius_km` (default 50) + any filter params above. (Logged-in users with saved location can omit `lat`/`lon`.)
   - Response: `{ has_nearby_cars: boolean, popup_message: string | null, radius_km: number, count: number, results: VehicleSummary[] }`
   - **CRITICAL UI LOGIC:** When `has_nearby_cars === false`, show a clear popup/dialog/banner with `popup_message` ("No cars available in your local area...") AND still render the `results` cards sorted nearest-first!
3. **Full Vehicle Details (Auth Required):** `GET /cars/:id/`
   - **Guest Gate:** Returns `401 Unauthorized` if unauthenticated -> redirect/prompt Login modal!
   - 200 Response: `VehicleSummary` + `{ registration_year, ownership_count, description, images: [{ id, image, img_type, is_primary, created_at }], condition_report: { engine_condition, exterior_condition, interior_condition, tyre_condition, has_accident_history, service_history_available, rc_verified, insurance_valid, notes, overall_score } | null, location_city_only: { city, state, pin }, seller_info: { seller_id, username, first_name, average_rating, review_count }, rejection_reason }`

--- E. SELLER CAR REGISTRATION, CONDITION CHECK & DASHBOARD (`/cars/seller/`, `/analytics/seller/dashboard/`) ---
All require `user.role === "seller"`:
1. **List Seller Cars / Create Listing:** `GET / POST /cars/seller/`
   - POST Body (Step 1 of Seller Flow):
     `{ brand, car_model, variant?, manufacturing_year, registration_year, asking_price, fuel_type, transmission, kilometers_driven, ownership_count, registration_state, city, description, use_my_location?: boolean, location?: { mode: "auto"|"manual", latitude?, longitude?, city?, state?, pin?, address? } }`
   - 201 Response: Full `VehicleDetail` (`status: "DRAFT"`).
2. **Edit / Delete Seller Car:** `GET / PATCH / DELETE /cars/seller/:id/`
3. **Update Car Location:** `POST /cars/seller/:id/location/` (`{ use_my_location: true }` OR `{ mode, ... }`)
4. **Upload Car Photo:** `POST /cars/seller/:id/images/` (`multipart/form-data`: `image`, `img_type` (`front|back|side|interior|engine|other`), `is_primary` boolean)
5. **Delete Car Photo:** `DELETE /cars/seller/:id/images/:imageId/`
6. **Mandatory Condition Check (Submits for Admin Approval):** `POST /cars/seller/:id/condition-check/`
   - Body: `{ engine_condition, exterior_condition, interior_condition, tyre_condition ("excellent"|"good"|"fair"|"poor"), has_accident_history: boolean, service_history_available: boolean, rc_verified: boolean, insurance_valid: boolean, notes?: string }`
   - 200 Response: `{ vehicle_id, status: "PENDING_APPROVAL", condition_report, detail }`
7. **Status Actions:** `POST /cars/seller/:id/mark-sold/` and `POST /cars/seller/:id/deactivate/`
8. **Seller Analytics Dashboard:** `GET /analytics/seller/dashboard/`
   - Response: `{ summary: { total_listings, active_listings, pending_approval, sold_listings, total_views, total_wishlists, total_chats }, vehicles: [{ vehicle_id, title, status, asking_price, price_rating, views_count, wishlist_count, cart_count, chat_enquiries_count, viewer_interest_rate_pct }] }`
   - Display `viewer_interest_rate_pct`, `views_count`, `wishlist_count`, `chat_enquiries_count`, and `price_rating` badge per car! (Do NOT expect buyer names—wishlist privacy is enforced by the backend.)

--- F. WISHLIST, CART & SELLER REVIEWS (`/engagement/`) ---
All require Auth (`401` prompts Login for guests):
1. `GET /engagement/wishlist/` -> `Array<{ id, vehicle, vehicle_detail, created_at }>`
2. `POST /engagement/wishlist/:vehicleId/` (toggle) -> `{ wishlisted: boolean, detail: string }`
3. `DELETE /engagement/wishlist/:vehicleId/` -> 204
4. `GET /engagement/cart/` -> `Array<{ id, vehicle, vehicle_detail, created_at }>`
5. `POST /engagement/cart/` -> Body `{ "vehicle": number }` -> `{ created, item }`
6. `DELETE /engagement/cart/:vehicleId/` -> 204
7. `GET /engagement/sellers/:sellerId/reviews/` -> `{ seller_id, seller_username, average_rating, review_count, reviews: [{ id, reviewer_username, seller, vehicle, rating, comment, created_at }] }`
8. `POST /engagement/sellers/:sellerId/reviews/` -> `{ vehicle?: number, rating: 1..5, comment?: string }`

--- G. NEGOTIATION CHAT + ML PII BLOCKER & NOTIFICATIONS (`/chat/`) ---
1. `GET /chat/rooms/` -> `Array<{ id, vehicle, vehicle_title, buyer, buyer_username, seller, seller_username, negotiated_price, created_at, updated_at }>`
2. `POST /chat/rooms/` -> Body `{ "vehicle": number }` -> 201/200 `ChatRoom`
3. `GET /chat/rooms/:roomId/messages/` -> `Array<{ id, room, sender, sender_username, body, is_read, created_at }>`
4. `POST /chat/rooms/:roomId/messages/` -> Body `{ "body": string }`
   - **ML Guardrail Handling:** If HTTP 400 with `code === "PII_BLOCKED"`, show a clear inline warning alert with `detail` and `reasons` ("Phone numbers, emails, UPI IDs, and addresses are blocked until the deal is accepted!").
5. **Real-Time WebSocket (Optional with REST fallback):** `ws://.../ws/chat/:roomId/?token=<access>`
   - Send `{ "body": string }`. Handle incoming `{ type: "message", ... }` and `{ type: "pii_blocked", code: "PII_BLOCKED", reasons: string[] }`.
6. `GET /chat/notifications/` -> Paginated `{ count, next, previous, results: [{ id, notif_type, title, message, vehicle, is_read, created_at }] }`
7. `POST /chat/notifications/mark-read/` -> `{ marked_read: number }`

--- H. INSTANT BUY, DEALS & SELLER LOCATION UNLOCK (`/deals/`) ---
1. `GET /deals/` -> `Array<Deal>`
2. `POST /deals/` -> Body `{ "vehicle_id": number, "deal_type": "INSTANT_BUY" | "NEGOTIATED", "offered_price"?: string }`
3. `GET /deals/:dealId/` -> `Deal`:
   `{ id, vehicle, vehicle_title, buyer, seller, deal_type, offered_price, status ("REQUESTED"|"PLATFORM_FEE_PENDING"|"UNLOCKED"|"COMPLETED"|"CANCELLED"), platform_fee_required, buyer_fee_paid, seller_fee_paid, buyer_fee_amount, seller_fee_amount, seller_contact_unlocked, unlocked_seller_details: null | { seller_name, phone, email, car_location }, completed_at, created_at }`
4. `POST /deals/:dealId/accept/` (Seller) -> Unlocks `unlocked_seller_details` (or moves to `PLATFORM_FEE_PENDING` if `platform_fee_required === true`).
5. `POST /deals/:dealId/pay-platform-fee/` -> Future fee hook button shown only if `status === "PLATFORM_FEE_PENDING"`.
6. `POST /deals/:dealId/complete/` (Seller) -> Marks Deal `COMPLETED` and Vehicle `SOLD`.

--- I. ADMIN MODERATION (`/cars/admin/` & `/analytics/admin/`) ---
Requires `user.role === "admin"`:
1. `GET /analytics/admin/overview/` -> `{ users, vehicles, chat, deals }`
2. `GET /cars/admin/pending/` -> Paginated pending vehicles with `condition_report` and `images`
3. `POST /cars/admin/:id/approve/` -> Approves car (`ACTIVE`)
4. `POST /cars/admin/:id/reject/` -> Body `{ "reason": string }` -> Rejects car (`REJECTED`)
5. `GET /cars/admin/users/` -> Paginated users list

================================================================
4. REQUIRED FRONTEND PAGES & FLOWS TO GENERATE
================================================================
1. **Home / Showcase (`/`)**: Hero with Auto GPS ("Use My Location") & Manual Location selector (State/City/PIN), Nearby Cars grid (with popup when `has_nearby_cars === false`), Cascading Brand -> Model -> Variant filter bar, Price Rating badges (`Great Deal`, `Fair Price`, `Above Market`).
2. **Auth Pages (`/login`, `/register`, `/forgot-password`)**:
   - Login: Single "Email or Phone Number" + Password form.
   - Register: Role picker (Buyer / Seller ONLY — NO Admin!), Step 1 Email or Phone + OTP, Step 2 Secondary Phone or Email + OTP, Step 3 Username/Name/Age/Password.
3. **Car Detail Page (`/cars/:id`)**: Redirect/prompt login if guest (`401`); shows full image gallery, specs, Condition Report score, Approx Fair Price Rating, Seller Rating & Reviews, Wishlist toggle, Add to Cart, Instant Buy button, and "Negotiate in Chat" button.
4. **Profile (`/profile`)**: Edit profile, update Auto/Manual location, and **Role Switch card** (`Buyer <-> Seller`).
5. **Seller Flow & Dashboard (`/seller/dashboard`, `/seller/vehicles/new`)**: Multi-step wizard (Car Details with cascading catalog -> Location -> Photos -> Condition Checklist -> Submit for Admin Approval), plus Seller Analytics Dashboard (views, wishlists, chats, interest rate %, accept/complete deals).
6. **Buyer Workspace (`/buyer/wishlist`, `/buyer/cart`, `/buyer/chat`, `/buyer/deals`)**: Manage saved cars, cart, real-time negotiation chat with PII-block warning banner, and unlocked seller contact/location card once accepted.
7. **Hidden Admin Dashboard (`/admin/dashboard`)**: Overview KPIs, Pending Approvals queue (inspect Condition Report & Approve/Reject with reason), Users table.

Generate clean, modular TypeScript API services (`src/api/client.ts`, `auth.ts`, `catalog.ts`, `cars.ts`, `engagement.ts`, `chat.ts`, `deals.ts`, `analytics.ts`), strict TypeScript interfaces matching every field above, loading skeletons, and empty states.
```
