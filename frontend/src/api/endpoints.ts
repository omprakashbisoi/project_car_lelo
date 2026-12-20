import { apiRequest } from './client';
import type {
  AdminOverviewAnalytics,
  AppNotification,
  Brand,
  CarModel,
  CartItem,
  CarVariant,
  ChatMessage,
  ChatRoom,
  ConditionReport,
  Deal,
  DynamicFilterOptions,
  LocationSummary,
  NearbyResponse,
  PaginatedResponse,
  SellerDashboardAnalytics,
  SellerReview,
  Tokens,
  User,
  VehicleDetail,
  VehicleImage,
  VehicleSummary,
  WishlistItem,
} from '@/types/api';

// ---------------- AUTH & PROFILE ----------------

export const authApi = {
  registerStart: (payload: { channel: 'email' | 'phone'; value: string; role: 'buyer' | 'seller' }) =>
    apiRequest<{
      flow_token: string;
      primary_channel: string;
      next_step: string;
      detail: string;
      dev_sms_otp?: string;
      dev_email_otp?: string;
      email_warning?: string;
    }>(
      '/auth/register/start/',
      { method: 'POST', body: JSON.stringify(payload), auth: false }
    ),

  verifyPrimaryOtp: (payload: { flow_token: string; otp: string }) =>
    apiRequest<{ flow_token: string; primary_verified: boolean; next_required_channel: 'email' | 'phone'; detail: string }>(
      '/auth/register/verify-primary/',
      { method: 'POST', body: JSON.stringify(payload), auth: false }
    ),

  addSecondary: (payload: { flow_token: string; value: string }) =>
    apiRequest<{
      flow_token: string;
      secondary_channel: string;
      next_step: string;
      detail: string;
      dev_sms_otp?: string;
      dev_email_otp?: string;
      email_warning?: string;
    }>(
      '/auth/register/add-secondary/',
      { method: 'POST', body: JSON.stringify(payload), auth: false }
    ),

  verifySecondaryOtp: (payload: { flow_token: string; otp: string }) =>
    apiRequest<{ flow_token: string; ready_to_complete: boolean; detail: string }>(
      '/auth/register/verify-secondary/',
      { method: 'POST', body: JSON.stringify(payload), auth: false }
    ),

  completeRegistration: (payload: {
    flow_token: string;
    username: string;
    first_name: string;
    last_name?: string;
    age: number;
    password: string;
    confirm_password: string;
  }) =>
    apiRequest<{ user: User; tokens: Tokens }>('/auth/register/complete/', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: false,
    }),

  login: (payload: { identifier: string; password: string }) =>
    apiRequest<{ user: User; tokens: Tokens }>('/auth/login/', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: false,
    }),

  logout: (refresh: string) =>
    apiRequest<{ detail: string }>('/auth/logout/', {
      method: 'POST',
      body: JSON.stringify({ refresh }),
    }),

  me: () => apiRequest<User>('/auth/me/'),

  updateProfile: (payload: FormData | Partial<User>) =>
    apiRequest<User>('/auth/me/', {
      method: 'PATCH',
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),

  roleSwitch: (role: 'buyer' | 'seller') =>
    apiRequest<{ role: 'buyer' | 'seller'; tokens: Tokens; detail: string }>('/auth/role-switch/', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  passwordResetRequest: (identifier: string) =>
    apiRequest<{ detail: string }>('/auth/password-reset/request/', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
      auth: false,
    }),

  passwordResetVerify: (identifier: string, otp: string) =>
    apiRequest<{ detail: string }>('/auth/password-reset/verify-otp/', {
      method: 'POST',
      body: JSON.stringify({ identifier, otp }),
      auth: false,
    }),

  passwordResetConfirm: (payload: { identifier: string; new_password: string; confirm_password: string }) =>
    apiRequest<{ detail: string }>('/auth/password-reset/confirm/', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: false,
    }),
};

// ---------------- LOCATIONS ----------------

export const locationsApi = {
  setMyLocation: (payload: {
    mode: 'auto' | 'manual';
    latitude?: number | null;
    longitude?: number | null;
    city?: string;
    state?: string;
    pin?: string;
    address?: string;
  }) =>
    apiRequest<LocationSummary>('/locations/me/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resolveGuestLocation: (payload: {
    mode: 'auto' | 'manual';
    latitude?: number | null;
    longitude?: number | null;
    city?: string;
    state?: string;
    pin?: string;
    address?: string;
  }) =>
    apiRequest<LocationSummary>('/locations/resolve/', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: false,
    }),
};

// ---------------- CATALOG ----------------

export const catalogApi = {
  brands: () => apiRequest<Brand[]>('/catalog/brands/', { auth: false }),
  modelsByBrand: (brandId: number | string) =>
    apiRequest<CarModel[]>(`/catalog/brands/${brandId}/models/`, { auth: false }),
  variantsByModel: (modelId: number | string) =>
    apiRequest<CarVariant[]>(`/catalog/models/${modelId}/variants/`, { auth: false }),
  filters: (brandId?: string | number, modelId?: string | number) => {
    const qs = new URLSearchParams();
    if (brandId) qs.set('brand_id', String(brandId));
    if (modelId) qs.set('model_id', String(modelId));
    const q = qs.toString();
    return apiRequest<DynamicFilterOptions>(`/catalog/filters/${q ? `?${q}` : ''}`, { auth: false });
  },
};

// ---------------- VEHICLES ----------------

export const carsApi = {
  listPublic: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    const q = qs.toString();
    return apiRequest<PaginatedResponse<VehicleSummary>>(`/cars/${q ? `?${q}` : ''}`, { auth: false });
  },

  nearby: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    const q = qs.toString();
    return apiRequest<NearbyResponse>(`/cars/nearby/${q ? `?${q}` : ''}`, { auth: true });
  },

  nearbyGuest: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    const q = qs.toString();
    return apiRequest<NearbyResponse>(`/cars/nearby/${q ? `?${q}` : ''}`, { auth: false });
  },

  detail: (id: number | string) => apiRequest<VehicleDetail>(`/cars/${id}/`),

  // Seller
  sellerList: (page = 1) => apiRequest<PaginatedResponse<VehicleSummary>>(`/cars/seller/?page=${page}`),
  sellerGet: (id: number | string) => apiRequest<VehicleDetail>(`/cars/seller/${id}/`),
  sellerCreate: (payload: Record<string, unknown>) =>
    apiRequest<VehicleDetail>('/cars/seller/', { method: 'POST', body: JSON.stringify(payload) }),
  sellerUpdate: (id: number | string, payload: Record<string, unknown>) =>
    apiRequest<VehicleDetail>(`/cars/seller/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) }),
  sellerDelete: (id: number | string) => apiRequest<void>(`/cars/seller/${id}/`, { method: 'DELETE' }),
  sellerSetLocation: (id: number | string, payload: Record<string, unknown>) =>
    apiRequest<LocationSummary>(`/cars/seller/${id}/location/`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  sellerUploadImage: (id: number | string, formData: FormData) =>
    apiRequest<VehicleImage>(`/cars/seller/${id}/images/`, { method: 'POST', body: formData }),
  sellerDeleteImage: (id: number | string, imageId: number | string) =>
    apiRequest<void>(`/cars/seller/${id}/images/${imageId}/`, { method: 'DELETE' }),
  sellerSubmitCondition: (id: number | string, payload: Omit<ConditionReport, 'overall_score'>) =>
    apiRequest<{ vehicle_id: number; status: string; condition_report: ConditionReport; detail: string }>(
      `/cars/seller/${id}/condition-check/`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  sellerStatusAction: (id: number | string, action: 'mark-sold' | 'deactivate') =>
    apiRequest<{ vehicle_id: number; status: string }>(`/cars/seller/${id}/${action}/`, { method: 'POST' }),

  // Admin
  adminPending: (page = 1) => apiRequest<PaginatedResponse<VehicleDetail>>(`/cars/admin/pending/?page=${page}`),
  adminApprove: (id: number | string) =>
    apiRequest<{ vehicle_id: number; status: string; detail: string }>(`/cars/admin/${id}/approve/`, {
      method: 'POST',
    }),
  adminReject: (id: number | string, reason: string) =>
    apiRequest<{ vehicle_id: number; status: string; reason: string }>(`/cars/admin/${id}/reject/`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  adminUsers: (page = 1) => apiRequest<PaginatedResponse<User>>(`/cars/admin/users/?page=${page}`),
};

// ---------------- ENGAGEMENT ----------------

export const engagementApi = {
  getWishlist: () => apiRequest<WishlistItem[]>('/engagement/wishlist/'),
  toggleWishlist: (vehicleId: number) =>
    apiRequest<{ wishlisted: boolean; detail: string }>(`/engagement/wishlist/${vehicleId}/`, { method: 'POST' }),
  removeWishlist: (vehicleId: number) =>
    apiRequest<void>(`/engagement/wishlist/${vehicleId}/`, { method: 'DELETE' }),

  getCart: () => apiRequest<CartItem[]>('/engagement/cart/'),
  addToCart: (vehicleId: number) =>
    apiRequest<{ created: boolean; item: CartItem }>('/engagement/cart/', {
      method: 'POST',
      body: JSON.stringify({ vehicle: vehicleId }),
    }),
  removeFromCart: (vehicleId: number) =>
    apiRequest<void>(`/engagement/cart/${vehicleId}/`, { method: 'DELETE' }),

  getSellerReviews: (sellerId: number) =>
    apiRequest<{
      seller_id: number;
      seller_username: string;
      average_rating: number | null;
      review_count: number;
      reviews: SellerReview[];
    }>(`/engagement/sellers/${sellerId}/reviews/`),

  postSellerReview: (sellerId: number, payload: { vehicle?: number; rating: number; comment?: string }) =>
    apiRequest<SellerReview>(`/engagement/sellers/${sellerId}/reviews/`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

// ---------------- CHAT & NOTIFICATIONS ----------------

export const chatApi = {
  listRooms: () => apiRequest<ChatRoom[]>('/chat/rooms/'),
  openRoom: (vehicleId: number) =>
    apiRequest<ChatRoom>('/chat/rooms/', { method: 'POST', body: JSON.stringify({ vehicle: vehicleId }) }),
  listMessages: (roomId: number | string) => apiRequest<ChatMessage[]>(`/chat/rooms/${roomId}/messages/`),
  sendMessage: (roomId: number | string, body: string) =>
    apiRequest<ChatMessage>(`/chat/rooms/${roomId}/messages/`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  notifications: (page = 1) =>
    apiRequest<PaginatedResponse<AppNotification>>(`/chat/notifications/?page=${page}`),
  markAllRead: () =>
    apiRequest<{ marked_read: number }>('/chat/notifications/mark-read/', { method: 'POST' }),
};

// ---------------- DEALS ----------------

export const dealsApi = {
  list: () => apiRequest<Deal[]>('/deals/'),
  create: (payload: { vehicle_id: number; deal_type: 'INSTANT_BUY' | 'NEGOTIATED'; offered_price?: string }) =>
    apiRequest<Deal>('/deals/', { method: 'POST', body: JSON.stringify(payload) }),
  detail: (dealId: number | string) => apiRequest<Deal>(`/deals/${dealId}/`),
  accept: (dealId: number | string) => apiRequest<Deal>(`/deals/${dealId}/accept/`, { method: 'POST' }),
  payPlatformFee: (dealId: number | string) =>
    apiRequest<Deal>(`/deals/${dealId}/pay-platform-fee/`, { method: 'POST' }),
  complete: (dealId: number | string) => apiRequest<Deal>(`/deals/${dealId}/complete/`, { method: 'POST' }),
};

// ---------------- ANALYTICS ----------------

export const analyticsApi = {
  sellerDashboard: () => apiRequest<SellerDashboardAnalytics>('/analytics/seller/dashboard/'),
  adminOverview: () => apiRequest<AdminOverviewAnalytics>('/analytics/admin/overview/'),
};
