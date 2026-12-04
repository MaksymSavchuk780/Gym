import React from 'react';
import { Link } from 'react-router-dom';

export default function UiKit() {
  return (
    <div className="min-h-screen bg-[#070B08] py-12 px-4 text-white flex justify-center">
      <div className="w-full max-w-5xl glass-panel border border-emerald-950 rounded-2xl p-8 shadow-emeraldSoft space-y-10">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#00E676]">
              Design Tokens
            </span>
            <h1 className="font-display text-4xl font-bold uppercase tracking-tight mt-1">
              PowerGym UI-Kit
            </h1>
            <p className="text-zinc-400 text-sm mt-1">
              Компоненти та темно-смарагдова палітра системи
            </p>
          </div>
          <Link
            to="/"
            className="bg-[#070B08] border border-emerald-900 hover:border-[#00E676] px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider"
          >
            ← На головну
          </Link>
        </div>

        <hr className="border-emerald-950" />

        <section className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-400">
            1. Buttons / Кнопки
          </h3>
          <div className="flex flex-wrap gap-4">
            <button className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-extrabold uppercase tracking-wider text-xs px-6 py-3 rounded-xl transition-all shadow-emeraldGlow">
              Primary Action
            </button>
            <button className="bg-[#070B08] hover:border-emerald-500/50 text-white font-bold uppercase tracking-wider text-xs px-6 py-3 rounded-xl transition-colors border border-emerald-900">
              Secondary Action
            </button>
            <button className="bg-red-500/10 border border-red-500/30 text-red-400 font-bold uppercase tracking-wider text-xs px-6 py-3 rounded-xl hover:bg-red-500 hover:text-white transition-all">
              Danger Action
            </button>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-400">
            2. Badges / Статуси
          </h3>
          <div className="flex flex-wrap gap-3">
            <span className="px-3 py-1 text-xs font-bold bg-emerald-500/15 border border-emerald-500/30 text-[#00E676] rounded-full">
              Active / Активний
            </span>
            <span className="px-3 py-1 text-xs font-bold bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-full">
              Maintenance / ТО
            </span>
            <span className="px-3 py-1 text-xs font-bold bg-red-500/10 border border-red-500/30 text-red-400 rounded-full">
              Broken / Зламано
            </span>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-400">
            3. Inputs / Поля форми
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-xl">
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">
                Текстове поле
              </label>
              <input
                type="text"
                placeholder="Введіть значення..."
                className="w-full bg-[#070B08] border border-emerald-950 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#00E676] transition-colors"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">
                Селектор
              </label>
              <select className="w-full bg-[#070B08] border border-emerald-950 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#00E676] transition-colors text-zinc-200">
                <option>Адміністратор</option>
                <option>Тренер</option>
                <option>Клієнт</option>
              </select>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
