import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CompareProvider } from '@/context/CompareContext';
import { BrowseCarsPage } from '@/pages/BrowseCarsPage';
import { CarDetailPage } from '@/pages/CarDetailPage';
import { ChatWorkspacePage } from '@/pages/ChatWorkspacePage';
import { ComparePage } from '@/pages/ComparePage';
import { DealsPage } from '@/pages/DealsPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { RegisterPage } from '@/pages/RegisterPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { BuyerCartPage } from '@/pages/buyer/BuyerCartPage';
import { BuyerWishlistPage } from '@/pages/buyer/BuyerWishlistPage';
import { AddVehicleWizardPage } from '@/pages/seller/AddVehicleWizardPage';
import { SellerDashboardPage } from '@/pages/seller/SellerDashboardPage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-10 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireRole({ role, children }: { role: 'seller' | 'admin'; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-10 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to="/profile" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <CompareProvider>
        <BrowserRouter>
          <Routes>
            {/* Public */}
            <Route path="/" element={<HomePage />} />
            <Route path="/cars" element={<BrowseCarsPage />} />
            <Route path="/cars/:id" element={<CarDetailPage />} />
            <Route path="/compare" element={<ComparePage />} />

            {/* Auth */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Shared Authenticated */}
            <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />

            {/* Buyer */}
            <Route path="/buyer/wishlist" element={<RequireAuth><BuyerWishlistPage /></RequireAuth>} />
            <Route path="/buyer/cart" element={<RequireAuth><BuyerCartPage /></RequireAuth>} />
            <Route path="/buyer/chat" element={<RequireAuth><ChatWorkspacePage /></RequireAuth>} />
            <Route path="/buyer/deals" element={<RequireAuth><DealsPage /></RequireAuth>} />
            <Route path="/buyer/notifications" element={<RequireAuth><NotificationsPage /></RequireAuth>} />

            {/* Seller Only */}
            <Route path="/seller/dashboard" element={<RequireRole role="seller"><SellerDashboardPage /></RequireRole>} />
            <Route path="/seller/vehicles/new" element={<RequireRole role="seller"><AddVehicleWizardPage /></RequireRole>} />

            {/* Hidden Admin */}
            <Route path="/admin/dashboard" element={<RequireRole role="admin"><AdminDashboardPage /></RequireRole>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </CompareProvider>
    </AuthProvider>
  );
}
