import React, { useState } from 'react';
import { Crosshair, Loader2, MapPin, X } from 'lucide-react';
import { locationsApi } from '@/api/endpoints';
import { useAuth } from '@/context/AuthContext';
import type { LocationSummary } from '@/types/api';

interface LocationModalProps {
  open: boolean;
  onClose: () => void;
  onLocationSaved?: (loc: LocationSummary) => void;
}

export function LocationModal({ open, onClose, onLocationSaved }: LocationModalProps) {
  const { user, refreshUser, setGuestLocation } = useAuth();
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const savePayload = async (payload: {
    mode: 'auto' | 'manual';
    latitude?: number;
    longitude?: number;
    city?: string;
    state?: string;
    pin?: string;
  }) => {
    setError('');
    setLoading(true);
    try {
      const saved = user
        ? await locationsApi.setMyLocation(payload)
        : await locationsApi.resolveGuestLocation(payload);

      if (user) await refreshUser();
      else setGuestLocation(saved);

      onLocationSaved?.(saved);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Could not resolve location.');
    } finally {
      setLoading(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLoading(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        savePayload({
          mode: 'auto',
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      () => {
        setLoading(false);
        setError('Location permission denied. Please enter your city & state manually below.');
      },
      { timeout: 8000 }
    );
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!city.trim() && !pin.trim()) {
      setError('Enter at least a city or 6-digit PIN code.');
      return;
    }
    savePayload({
      mode: 'manual',
      city: city.trim(),
      state: stateName.trim(),
      pin: pin.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Select Your Location</h3>
              <p className="text-xs text-slate-500">Find second-hand cars available near you</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleUseGps}
          disabled={loading}
          className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />}
          Auto-Detect Current GPS Location
        </button>

        <div className="relative my-4 flex items-center">
          <div className="flex-grow border-t border-slate-200" />
          <span className="mx-3 text-xs font-medium uppercase text-slate-400">Or enter manually</span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        {error && <div className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}

        <form onSubmit={handleManualSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g., Bhubaneswar, Pune, Delhi"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">State</label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="e.g., Odisha"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">PIN Code</label>
              <input
                type="text"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="751024"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl border border-slate-300 bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            Save Manual Location
          </button>
        </form>
      </div>
    </div>
  );
}
