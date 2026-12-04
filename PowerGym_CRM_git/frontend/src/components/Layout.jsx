import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children, title }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const adminMenu = [
    { name: 'Огляд і аналітика', path: '/admin', end: true },
    { name: 'Рецепція (Check-in)', path: '/admin/reception' },
    { name: 'Користувачі та клієнти', path: '/admin/users' },
    { name: 'Абонементи й оплати', path: '/admin/memberships' },
    { name: 'Розклад і зали', path: '/admin/schedule' },
    { name: 'Обладнання та ТО', path: '/admin/equipment' },
  ];

  const menuItems = {
    admin: adminMenu,
    manager: adminMenu,
    trainer: [
      { name: 'Мій розклад', path: '/trainer', end: true },
      { name: 'Мої клієнти', path: '/trainer/clients' },
      { name: 'Програми та вправи', path: '/trainer/programs' },
    ],
    client: [
      { name: 'Мій кабінет', path: '/client', end: true },
      { name: 'Розклад і записи', path: '/client/bookings' },
      { name: 'Програма тренувань', path: '/client/programs' },
      { name: 'Оплати і сповіщення', path: '/client/payments' },
    ],
  };

  const currentMenu = menuItems[user?.role] || [];

  const renderLinks = () => (
    <nav className="space-y-1.5">
      {currentMenu.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={Boolean(item.end)}
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) =>
            `block px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              isActive
                ? 'bg-[#00E676]/15 text-[#00E676] border border-emerald-500/40 shadow-[0_0_20px_-8px_rgba(0,230,118,0.5)]'
                : 'text-zinc-400 hover:text-white hover:bg-emerald-950/40 border border-transparent'
            }`
          }
        >
          {item.name}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#070B08] text-white w-full">
      <aside className="hidden md:flex w-64 bg-[#0A110C] border-r border-emerald-950/90 flex-col justify-between p-6 shrink-0">
        <div>
          <div className="mb-8">
            <Link to="/" className="inline-flex items-center gap-2 group">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00E676] shadow-[0_0_10px_#00E676]" />
              <span className="font-display text-2xl font-bold uppercase tracking-wider text-white group-hover:text-[#00E676] transition-colors">
                PowerGym
              </span>
            </Link>
            <span className="block text-[11px] uppercase tracking-widest text-emerald-500/70 font-mono mt-1">
              роль: {user?.role}
            </span>
          </div>
          {renderLinks()}
        </div>

        <div className="space-y-2 pt-6 border-t border-emerald-950/90">
          <Link
            to="/"
            className="block w-full text-center bg-[#070B08] hover:border-emerald-500/50 text-zinc-300 font-semibold text-xs py-2.5 rounded-xl border border-emerald-950 transition-colors"
          >
            На сайт клубу
          </Link>
          <button
            onClick={() => logout(true)}
            className="w-full bg-emerald-950/40 hover:bg-red-950/50 hover:text-red-400 text-zinc-300 font-semibold text-xs uppercase tracking-wider py-2.5 rounded-xl transition-colors border border-emerald-950 hover:border-red-900/40"
          >
            Вийти з системи
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm md:hidden flex">
          <div className="w-72 bg-[#0A110C] border-r border-emerald-950 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="font-display text-xl font-bold uppercase text-[#00E676]">
                  PowerGym
                </span>
                <button
                  onClick={() => setMobileOpen(false)}
                  className="text-zinc-400 hover:text-white text-sm px-2 py-1"
                >
                  ✕
                </button>
              </div>
              {renderLinks()}
            </div>
            <div className="space-y-2 pt-4 border-t border-emerald-950">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="block w-full text-center bg-[#070B08] text-zinc-300 text-xs py-2.5 rounded-xl border border-emerald-950"
              >
                На сайт клубу
              </Link>
              <button
                onClick={() => logout(true)}
                className="w-full bg-red-950/40 text-red-400 font-semibold text-xs uppercase py-2.5 rounded-xl border border-red-900/40"
              >
                Вийти
              </button>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-[#0A110C]/90 backdrop-blur border-b border-emerald-950/90 flex items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden bg-[#070B08] border border-emerald-950 px-3 py-1.5 rounded-lg text-xs text-zinc-200"
            >
              Меню
            </button>
            <h1 className="font-display text-lg md:text-2xl font-bold uppercase tracking-wide text-zinc-100 truncate">
              {title}
            </h1>
          </div>
          <div className="flex items-center space-x-3 shrink-0">
            <span className="hidden sm:inline text-xs text-zinc-400">{user?.email}</span>
            <div className="w-8 h-8 rounded-full bg-[#00E676]/15 border border-[#00E676]/50 flex items-center justify-center text-[#00E676] text-xs font-extrabold">
              {user?.role?.slice(0, 2).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="p-4 md:p-8 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
