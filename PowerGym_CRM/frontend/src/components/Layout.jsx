import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children, title }) {
  const { user, logout } = useAuth();

  // Динамічне меню залежно від ролі користувача за ТЗ
  const menuItems = {
    admin: [
      { name: 'Дашборд', path: '/admin' },
      { name: 'Клієнти', path: '/admin/users' },
      { name: 'Розклад залу', path: '/admin/schedule' },
      { name: 'Аналітика та звіти', path: '/admin/analytics' },
    ],
    trainer: [
      { name: 'Мої заняття', path: '/trainer' },
      { name: 'Відвідуваність', path: '/trainer/attendance' },
    ],
    client: [
      { name: 'Мій профіль', path: '/client' },
      { name: 'Бронювання занять', path: '/client/bookings' },
    ]
  };

  const currentMenu = menuItems[user?.role] || [];

  return (
    <div className="flex min-h-screen bg-zinc-950 text-white w-full">
      {/* Sidebar (Бокове меню) */}
      <aside className="w-64 bg-zinc-900 border-r border-zinc-800 flex flex-col justify-between p-6">
        <div>
          <div className="mb-8">
            <h2 className="text-xl font-black uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-green-500">
              PowerGym
            </h2>
            <span className="text-xs text-zinc-500 font-mono">роль: {user?.role}</span>
          </div>
          <nav className="space-y-2">
            {currentMenu.map((item, idx) => (
              <a
                key={idx}
                href={item.path}
                className="block px-4 py-2.5 rounded text-sm font-medium text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              >
                {item.name}
              </a>
            ))}
          </nav>
        </div>

        {/* Кнопка виходу */}
        <button
          onClick={logout}
          className="w-full bg-zinc-800 hover:bg-red-950/40 hover:text-red-400 text-zinc-400 font-semibold text-sm py-2.5 rounded transition-colors border border-transparent hover:border-red-900/30"
        >
          Вийти з системи
        </button>
      </aside>

      {/* Головна робоча зона */}
      <div className="flex-1 flex flex-col">
        {/* Header (Верхня панель) */}
        <header className="h-16 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between px-8">
          <h1 className="text-lg font-bold uppercase tracking-wide text-zinc-200">{title}</h1>
          <div className="flex items-center space-x-4">
            <span className="text-sm text-zinc-400">{user?.email}</span>
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500 flex items-center justify-center text-emerald-400 text-xs font-bold">
              {user?.role?.slice(0, 2).toUpperCase()}
            </div>
          </div>
        </header>

        {/* Контент сторінки */}
        <main className="p-8 flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}