import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Car, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export interface SidebarLink {
  label: string;
  to: string;
  icon: React.ReactNode;
}

export function DashboardShell({
  title,
  subtitle,
  links,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  links: SidebarLink[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Dark Navy Sidebar inspired by reference templates */}
      <aside className="hidden w-64 flex-shrink-0 flex-col bg-[#111633] text-white lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
              <Car className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">
              Car<span className="text-blue-400">Lelo</span>
            </span>
          </Link>
        </div>

        <div className="flex flex-col items-center border-b border-white/10 px-6 py-6 text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2 border-blue-400/50 bg-blue-600 text-xl font-bold text-white shadow-lg">
            {user?.first_name?.[0]?.toUpperCase() || user?.username?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="text-sm font-bold">{user?.first_name || user?.username}</div>
          <div className="mt-0.5 text-xs text-slate-400">{user?.email}</div>
          <span className="mt-2 rounded-full bg-blue-500/20 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-300">
            {user?.role} workspace
          </span>
        </div>

        <nav className="flex-1 space-y-1.5 px-4 py-5">
          {links.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">{title}</h1>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/cars"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Browse Showcase
            </Link>
            {actions}
          </div>
        </header>

        {/* Mobile quick nav */}
        <div className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
          {links.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
