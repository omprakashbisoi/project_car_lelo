import React, { createContext, useContext, useState } from 'react';
import type { VehicleSummary } from '@/types/api';

interface CompareContextValue {
  items: VehicleSummary[];
  toggleCompare: (car: VehicleSummary) => boolean;
  removeCompare: (id: number) => void;
  clearCompare: () => void;
  isCompared: (id: number) => boolean;
}

const CompareContext = createContext<CompareContextValue | undefined>(undefined);

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<VehicleSummary[]>([]);

  const isCompared = (id: number) => items.some((c) => c.id === id);

  const toggleCompare = (car: VehicleSummary) => {
    if (isCompared(car.id)) {
      setItems((prev) => prev.filter((c) => c.id !== car.id));
      return true;
    }
    if (items.length >= 3) {
      return false;
    }
    setItems((prev) => [...prev, car]);
    return true;
  };

  const removeCompare = (id: number) => setItems((prev) => prev.filter((c) => c.id !== id));
  const clearCompare = () => setItems([]);

  return (
    <CompareContext.Provider value={{ items, toggleCompare, removeCompare, clearCompare, isCompared }}>
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used inside CompareProvider');
  return ctx;
}
