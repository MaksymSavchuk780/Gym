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
            `block px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/80 border border-transparent'
            }`
          }
        >
          {item.name}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-zinc-950 text-white w-full">
      <aside className="hidden md:flex w-64 bg-zinc-900 border-r border-zinc-800 flex-col justify-between p-6 shrink-0">
        <div>
          <div className="mb-8">
            <Link to="/" className="inline-block">
              <h2 className="text-xl font-black uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-green-500">
                PowerGym
              </h2>
            </Link>
            <span className="block text-xs text-zinc-500 font-mono mt-0.5">
              роль: {user?.role}
            </span>
          </div>
          {renderLinks()}
        </div>

        <div className="space-y-2 pt-6 border-t border-zinc-800">
          <Link
            to="/"
            className="block w-full text-center bg-zinc-950 hover:bg-zinc-800 text-zinc-300 font-medium text-xs py-2.5 rounded-lg border border-zinc-800 transition-colors"
          >
            На сайт клубу
          </Link>
          <button
            onClick={logout}
            className="w-full bg-zinc-800 hover:bg-red-950/40 hover:text-red-400 text-zinc-300 font-semibold text-sm py-2.5 rounded-lg transition-colors border border-transparent hover:border-red-900/30"
          >
            Вийти з системи
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 md:hidden flex">
          <div className="w-72 bg-zinc-900 border-r border-zinc-800 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="text-lg font-black uppercase text-emerald-400">PowerGym</span>
                <button
                  onClick={() => setMobileOpen(false)}
                  className="text-zinc-400 hover:text-white text-sm px-2 py-1"
                >
                  ✕
                </button>
              </div>
              {renderLinks()}
            </div>
            <div className="space-y-2 pt-4 border-t border-zinc-800">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="block w-full text-center bg-zinc-950 text-zinc-300 text-xs py-2.5 rounded-lg border border-zinc-800"
              >
                На сайт клубу
              </Link>
              <button
                onClick={logout}
                className="w-full bg-zinc-800 text-red-400 font-semibold text-sm py-2.5 rounded-lg"
              >
                Вийти
              </button>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden bg-zinc-800 px-2.5 py-1.5 rounded text-xs text-zinc-200"
            >
              Меню
            </button>
            <h1 className="text-base md:text-lg font-bold uppercase tracking-wide text-zinc-100 truncate">
              {title}
            </h1>
          </div>
          <div className="flex items-center space-x-3 shrink-0">
            <span className="hidden sm:inline text-sm text-zinc-400">{user?.email}</span>
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500 flex items-center justify-center text-emerald-400 text-xs font-bold">
              {user?.role?.slice(0, 2).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="p-4 md:p-8 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
