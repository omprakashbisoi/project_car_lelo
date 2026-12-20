import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Car,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Scale,
  ShoppingCart,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCompare } from '@/context/CompareContext';

export function Navbar({ onOpenLocation }: { onOpenLocation?: () => void }) {
  const { user, guestLocation, logout } = useAuth();
  const { items: compareItems } = useCompare();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const activeLoc = user?.location_summary || guestLocation;
  const locLabel = activeLoc?.city ? `${activeLoc.city}${activeLoc.state ? `, ${activeLoc.state}` : ''}` : 'Set Location';

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navLinkClass = (path: string) =>
    `text-sm font-medium transition-colors ${
      location.pathname === path ? 'text-blue-600' : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Car className="h-5 w-5" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              Car<span className="text-blue-600">Lelo</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            <Link to="/cars" className={navLinkClass('/cars')}>
              Browse Cars
            </Link>
            <Link to="/compare" className={`flex items-center gap-1.5 ${navLinkClass('/compare')}`}>
              <Scale className="h-4 w-4" />
              Compare
              {compareItems.length > 0 && (
                <span className="rounded-full bg-blue-100 px-1.5 py-0.5 text-xs font-semibold text-blue-700">
                  {compareItems.length}
                </span>
              )}
            </Link>
            {user?.role === 'seller' && (
              <Link to="/seller/dashboard" className={`flex items-center gap-1.5 ${navLinkClass('/seller/dashboard')}`}>
                <LayoutDashboard className="h-4 w-4" />
                Seller Dashboard
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link to="/admin/dashboard" className={`flex items-center gap-1.5 ${navLinkClass('/admin/dashboard')}`}>
                <LayoutDashboard className="h-4 w-4" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {onOpenLocation && (
            <button
              onClick={onOpenLocation}
              className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50"
            >
              <MapPin className="h-3.5 w-3.5 text-blue-600" />
              <span className="max-w-[140px] truncate">{locLabel}</span>
            </button>
          )}

          {user ? (
            <>
              <Link
                to="/buyer/wishlist"
                title="Wishlist"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-rose-600"
              >
                <Heart className="h-5 w-5" />
              </Link>
              <Link
                to="/buyer/cart"
                title="Cart"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-blue-600"
              >
                <ShoppingCart className="h-5 w-5" />
              </Link>
              <Link
                to="/buyer/chat"
                title="Messages"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-blue-600"
              >
                <MessageSquare className="h-5 w-5" />
              </Link>
              <Link
                to="/buyer/notifications"
                title="Notifications"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-blue-600"
              >
                <Bell className="h-5 w-5" />
              </Link>

              {user.role === 'seller' && (
                <Link
                  to="/seller/vehicles/new"
                  className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  + Sell Car
                </Link>
              )}

              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3 text-sm font-medium text-slate-800 hover:border-slate-300"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                  {user.username?.[0]?.toUpperCase() || 'U'}
                </div>
                <span className="max-w-[90px] truncate">{user.first_name || user.username}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                  {user.role}
                </span>
              </Link>

              <button
                onClick={handleLogout}
                title="Logout"
                className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {onOpenLocation && (
              <button
                onClick={() => {
                  setMobileOpen(false);
                  onOpenLocation();
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
              >
                <MapPin className="h-4 w-4 text-blue-600" />
                {locLabel}
              </button>
            )}
            <Link to="/cars" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-slate-700">
              Browse Cars
            </Link>
            <Link to="/compare" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-slate-700">
              Compare ({compareItems.length})
            </Link>
            {user ? (
              <>
                <Link to="/profile" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <UserIcon className="h-4 w-4" /> Profile ({user.role})
                </Link>
                <Link to="/buyer/wishlist" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-slate-700">
                  Wishlist
                </Link>
                <Link to="/buyer/chat" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-slate-700">
                  Messages
                </Link>
                <Link to="/buyer/deals" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-slate-700">
                  My Deals
                </Link>
                {user.role === 'seller' && (
                  <Link to="/seller/dashboard" onClick={() => setMobileOpen(false)} className="text-sm font-semibold text-blue-600">
                    Seller Dashboard
                  </Link>
                )}
                {user.role === 'admin' && (
                  <Link to="/admin/dashboard" onClick={() => setMobileOpen(false)} className="text-sm font-semibold text-blue-600">
                    Admin Dashboard
                  </Link>
                )}
                <button onClick={handleLogout} className="text-left text-sm font-semibold text-rose-600">
                  Logout
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="flex-1 rounded-lg border border-slate-300 py-2 text-center text-sm font-semibold">
                  Sign In
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="flex-1 rounded-lg bg-blue-600 py-2 text-center text-sm font-semibold text-white">
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
