import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  Crosshair,
  Heart,
  LayoutDashboard,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  ShoppingCart,
  User as UserIcon,
  Zap,
} from 'lucide-react';
import { authApi, locationsApi } from '@/api/endpoints';
import { DashboardShell, type SidebarLink } from '@/components/DashboardShell';
import { useAuth } from '@/context/AuthContext';

export function useBuyerLinks(): SidebarLink[] {
  return [
    { label: 'My Profile', to: '/profile', icon: <UserIcon className="h-4 w-4" /> },
    { label: 'My Wishlist', to: '/buyer/wishlist', icon: <Heart className="h-4 w-4" /> },
    { label: 'My Cart', to: '/buyer/cart', icon: <ShoppingCart className="h-4 w-4" /> },
    { label: 'Messages (Chat)', to: '/buyer/chat', icon: <MessageSquare className="h-4 w-4" /> },
    { label: 'My Deals', to: '/buyer/deals', icon: <Zap className="h-4 w-4" /> },
    { label: 'Notifications', to: '/buyer/notifications', icon: <Bell className="h-4 w-4" /> },
  ];
}

export function ProfilePage() {
  const { user, refreshUser, switchRole } = useAuth();
  const navigate = useNavigate();
  const buyerLinks = useBuyerLinks();

  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [age, setAge] = useState(user?.age ? String(user.age) : '');
  const [bio, setBio] = useState(user?.bio || '');

  const [city, setCity] = useState(user?.location_summary?.city || '');
  const [stateName, setStateName] = useState(user?.location_summary?.state || '');
  const [pin, setPin] = useState(user?.location_summary?.pin || '');

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const links: SidebarLink[] =
    user.role === 'seller'
      ? [{ label: 'Seller Dashboard', to: '/seller/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> }, ...buyerLinks]
      : buyerLinks;

  const completionScore = [
    user.first_name,
    user.email,
    user.phone,
    user.age,
    user.bio,
    user.location_summary?.city,
  ].filter(Boolean).length;
  const completionPct = Math.round((completionScore / 6) * 100);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await authApi.updateProfile({
        first_name: firstName,
        last_name: lastName,
        age: age ? Number(age) : null,
        bio,
      });
      await refreshUser();
      setStatusMsg('Profile updated successfully.');
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleManualLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await locationsApi.setMyLocation({ mode: 'manual', city, state: stateName, pin });
      await refreshUser();
      setStatusMsg('Location updated.');
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAutoGps = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Browser geolocation is unavailable.');
      return;
    }
    setSaving(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const loc = await locationsApi.setMyLocation({
            mode: 'auto',
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
          setCity(loc.city);
          setStateName(loc.state);
          setPin(loc.pin || '');
          await refreshUser();
          setStatusMsg('GPS location detected and saved.');
        } catch (err: any) {
          setErrorMsg(err.message);
        } finally {
          setSaving(false);
        }
      },
      () => {
        setSaving(false);
        setErrorMsg('GPS permission denied.');
      }
    );
  };

  const handleRoleToggle = async () => {
    const target = user.role === 'seller' ? 'buyer' : 'seller';
    setSaving(true);
    setErrorMsg('');
    try {
      await switchRole(target);
      setStatusMsg(`Switched active role to ${target.toUpperCase()}.`);
      if (target === 'seller') navigate('/seller/dashboard');
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="My Profile" subtitle="Manage your identity, location, and Seller role access" links={links}>
      {statusMsg && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{statusMsg}</div>}
      {errorMsg && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{errorMsg}</div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Profile Card matching Foundit-inspired Reference Image 4 */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-2xl font-extrabold text-white">
                {user.first_name?.[0]?.toUpperCase() || user.username[0].toUpperCase()}
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  {user.first_name} {user.last_name}
                </h2>
                <p className="text-xs text-slate-500">@{user.username}</p>
                <span className="mt-1 inline-block rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-blue-700">
                  {user.role}
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400" /> {user.phone}</span>
                {user.is_phone_verified && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 truncate"><Mail className="h-3.5 w-3.5 text-slate-400" /> {user.email}</span>
                {user.is_email_verified && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
              </div>
            </div>
          </div>

          {/* Profile Completion Score Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">Profile Score</span>
              <span className="text-sm font-extrabold text-emerald-600">{completionPct}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${completionPct}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-500">Complete your bio and location for faster local car matches.</p>
          </div>

          {/* Role Switch Section (Buyer <-> Seller; Admin never shown) */}
          {user.role !== 'admin' && (
            <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50 p-6 shadow-sm">
              <h3 className="text-sm font-extrabold text-slate-900">
                {user.role === 'seller' ? 'Seller Mode Active' : 'Want to Sell Your Car?'}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {user.role === 'seller'
                  ? 'You have full access to the Seller Dashboard, car listings, and viewer analytics.'
                  : 'Switch your account role to Seller anytime to publish car listings and unlock the Seller Dashboard.'}
              </p>
              <button
                type="button"
                onClick={handleRoleToggle}
                disabled={saving}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {user.role === 'seller' ? 'Switch to Buyer View' : 'Switch Role to Seller'}
              </button>
            </div>
          )}
        </div>

        {/* Right Edit Forms */}
        <div className="space-y-6 lg:col-span-8">
          <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-base font-extrabold text-slate-900">Personal Details</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">First Name</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Last Name</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Age</label>
                <input
                  type="number"
                  min={18}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">Bio / Summary</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell buyers or sellers a little about yourself..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="mt-4 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Save Profile Changes
            </button>
          </form>

          <form onSubmit={handleManualLocation} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-blue-600" />
                <h3 className="text-base font-extrabold text-slate-900">Your Location</h3>
              </div>
              <button
                type="button"
                onClick={handleAutoGps}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
              >
                <Crosshair className="h-3.5 w-3.5" /> Auto-Detect via GPS
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">State</label>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">PIN Code</label>
                <input
                  type="text"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="mt-4 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              Update Manual Location
            </button>
          </form>
        </div>
      </div>
    </DashboardShell>
  );
}
