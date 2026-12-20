export type UserRole = 'buyer' | 'seller' | 'admin';

export interface LocationSummary {
  id?: number;
  location_type?: 'user' | 'car';
  source?: 'gps' | 'manual';
  city: string;
  state: string;
  country?: string;
  pin?: string;
  address?: string;
  latitude: number | null;
  longitude: number | null;
}

export interface User {
  id: number;
  username: string;
  email: string;
  phone: string;
  role: UserRole;
  is_email_verified: boolean;
  is_phone_verified: boolean;
  first_name: string;
  last_name: string;
  age: number | null;
  bio: string;
  profile_image: string | null;
  location: number | null;
  location_summary: LocationSummary | null;
  created_at: string;
}

export interface Tokens {
  access: string;
  refresh: string;
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
}

export interface CarModel {
  id: number;
  brand: number;
  brand_name: string;
  name: string;
  body_type: string;
}

export interface CarVariant {
  id: number;
  car_model: number;
  name: string;
  fuel_type: string;
  transmission: string;
  base_ex_showroom_price: string;
}

export interface DynamicFilterOptions {
  brands: Brand[];
  models: CarModel[];
  variants: CarVariant[];
  fuel_types: { value: string; label: string }[];
  transmissions: { value: string; label: string }[];
  years: number[];
}

export interface PriceRating {
  estimated_market_price: string;
  asking_price: string;
  difference_percent: number;
  rating: 'GREAT_DEAL' | 'FAIR_PRICE' | 'ABOVE_MARKET';
}

export interface VehicleImage {
  id: number;
  image: string;
  img_type: string;
  is_primary: boolean;
  created_at: string;
}

export interface ConditionReport {
  engine_condition: 'excellent' | 'good' | 'fair' | 'poor';
  exterior_condition: 'excellent' | 'good' | 'fair' | 'poor';
  interior_condition: 'excellent' | 'good' | 'fair' | 'poor';
  tyre_condition: 'excellent' | 'good' | 'fair' | 'poor';
  has_accident_history: boolean;
  service_history_available: boolean;
  rc_verified: boolean;
  insurance_valid: boolean;
  notes: string;
  overall_score: number;
}

export interface VehicleSummary {
  id: number;
  brand: number;
  brand_name: string;
  car_model: number;
  model_name: string;
  variant: number | null;
  variant_name: string;
  manufacturing_year: number;
  asking_price: string;
  fuel_type: string;
  transmission: string;
  kilometers_driven: number;
  city: string;
  registration_state: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED' | 'SOLD' | 'INACTIVE';
  primary_image: string | null;
  distance_km: number | null;
  price_rating: PriceRating;
  created_at: string;
}

export interface VehicleDetail extends VehicleSummary {
  registration_year: number;
  ownership_count: number;
  description: string;
  images: VehicleImage[];
  condition_report: ConditionReport | null;
  location_city_only: { city: string; state: string; pin?: string };
  seller_info: {
    seller_id: number;
    username: string;
    first_name: string;
    average_rating: number | null;
    review_count: number;
  };
  rejection_reason: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface NearbyResponse {
  has_nearby_cars: boolean;
  popup_message: string | null;
  radius_km: number;
  count: number;
  results: VehicleSummary[];
}

export interface WishlistItem {
  id: number;
  vehicle: number;
  vehicle_detail: VehicleSummary;
  created_at: string;
}

export interface CartItem {
  id: number;
  vehicle: number;
  vehicle_detail: VehicleSummary;
  created_at: string;
}

export interface SellerReview {
  id: number;
  reviewer_username: string;
  seller: number;
  vehicle: number | null;
  rating: number;
  comment: string;
  created_at: string;
}

export interface ChatRoom {
  id: number;
  vehicle: number;
  vehicle_title: string;
  buyer: number;
  buyer_username: string;
  seller: number;
  seller_username: string;
  negotiated_price: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: number;
  room: number;
  sender: number;
  sender_username: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface AppNotification {
  id: number;
  notif_type: string;
  title: string;
  message: string;
  vehicle: number | null;
  is_read: boolean;
  created_at: string;
}

export interface Deal {
  id: number;
  vehicle: number;
  vehicle_title: string;
  buyer: number;
  seller: number;
  deal_type: 'INSTANT_BUY' | 'NEGOTIATED';
  offered_price: string;
  status: 'REQUESTED' | 'PLATFORM_FEE_PENDING' | 'UNLOCKED' | 'COMPLETED' | 'CANCELLED';
  platform_fee_required: boolean;
  buyer_fee_paid: boolean;
  seller_fee_paid: boolean;
  buyer_fee_amount: string;
  seller_fee_amount: string;
  seller_contact_unlocked: boolean;
  unlocked_seller_details: null | {
    seller_name: string;
    phone: string;
    email: string;
    car_location: LocationSummary | null;
  };
  completed_at: string | null;
  created_at: string;
}

export interface SellerAnalyticsVehicle {
  vehicle_id: number;
  title: string;
  status: VehicleSummary['status'];
  asking_price: string;
  price_rating: PriceRating;
  views_count: number;
  wishlist_count: number;
  cart_count: number;
  chat_enquiries_count: number;
  viewer_interest_rate_pct: number;
}

export interface SellerDashboardAnalytics {
  summary: {
    total_listings: number;
    active_listings: number;
    pending_approval: number;
    sold_listings: number;
    total_views: number;
    total_wishlists: number;
    total_chats: number;
  };
  vehicles: SellerAnalyticsVehicle[];
}

export interface AdminOverviewAnalytics {
  users: { total: number; buyers: number; sellers: number };
  vehicles: { total: number; pending_approval: number; active: number; sold: number; rejected: number };
  chat: { total_rooms: number; blocked_pii_messages: number };
  deals: { total: number; completed: number };
}
