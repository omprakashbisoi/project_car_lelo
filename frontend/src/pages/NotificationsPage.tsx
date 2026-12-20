import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { chatApi } from '@/api/endpoints';
import { DashboardShell } from '@/components/DashboardShell';
import { useBuyerLinks } from '@/pages/ProfilePage';
import type { AppNotification } from '@/types/api';

export function NotificationsPage() {
  const links = useBuyerLinks();
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    chatApi.notifications().then((res) => setItems(res.results));
  }, []);

  const handleMarkAll = async () => {
    await chatApi.markAllRead();
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <DashboardShell
      title="Notifications"
      subtitle="Updates on chats, deals, and listings"
      links={links}
      actions={
        <button
          onClick={handleMarkAll}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white"
        >
          <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
        </button>
      }
    >
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <Bell className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-semibold text-slate-600">No notifications yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 ${
                n.is_read ? 'border-slate-200 bg-white' : 'border-blue-200 bg-blue-50/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">{n.title}</span>
                {!n.is_read && <span className="h-2 w-2 rounded-full bg-blue-600" />}
              </div>
              <p className="mt-1 text-xs text-slate-600">{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
