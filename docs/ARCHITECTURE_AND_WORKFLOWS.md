# CarLelo V2 — Backend Architecture, Database & API Specification

## 1. Overview
CarLelo V2 is a **100% REST API backend** (Django 5 + DRF + SimpleJWT + MySQL + Channels) built for both **Desktop Web (React)** and **Mobile Apps**. Zero Django Forms are used.

## 2. Consolidated Domain Apps (`backend/apps/`)
1. `accounts`: CustomUser (unique `email` & `phone`), 2-step flexible Email/Phone OTP signup, Email-or-Phone JWT login, password reset, profile management & Buyer -> Seller role switch. (`admin` is never exposed in signup/login/profile-switch.)
2. `locations`: Auto-GPS reverse geocoding, manual address geocoding, Haversine radius discovery (`has_nearby_cars` fallback flag).
3. `catalog`: Cascading master catalog (`Brand -> CarModel -> Variant`) for dynamic car registration and filters.
4. `vehicles`: Car listings (`DRAFT` -> `PENDING_APPROVAL` -> `ACTIVE`/`REJECTED`/`SOLD`/`INACTIVE`), multi-image upload, mandatory `ConditionReport`, Admin moderation, Approx Fair Price Rating engine.
5. `engagement`: `Wishlist` (DB unique constraint), `CartItem`, `VehicleView` (for viewer interest rate), `SellerReview` (ratings).
6. `chat`: Buyer-Seller negotiation rooms (REST + WebSocket consumer) with **ML/NLP + Regex PII Guardrail** blocking phone numbers, spelled-out digits, emails, social handles, UPI IDs, and addresses before deal unlock.
7. `deals`: Instant Buy / Deal confirmation flow, Seller exact location & contact unlock, and future Platform Fee hook (`PLATFORM_FEE_ENABLED = False`).
8. `analytics`: Seller-only dashboard metrics (aggregated views, wishlists, chats, viewer interest rate %, price rating — never exposing individual buyer wishlist identities) and Admin platform overview.
