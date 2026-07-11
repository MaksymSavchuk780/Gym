import React from 'react';

export default function UiKit() {
  return (
    <div className="w-full max-w-5xl bg-zinc-900 border border-zinc-800 rounded-xl p-8 shadow-2xl space-y-12 my-8 text-white">
      <div>
        <h2 className="text-3xl font-black uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-green-500">
          PowerGym UI-Kit
        </h2>
        <p className="text-zinc-400 text-sm mt-1">Огляд та документація готових UI-компонентів системи</p>
      </div>

      <hr className="border-zinc-800" />

      {/* Кнопки */}
      <section className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">1. Buttons / Кнопки</h3>
        <div className="flex flex-wrap gap-4">
          <button className="bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold uppercase tracking-wide text-xs px-6 py-3 rounded transition-colors">
            Primary Button
          </button>
          <button className="bg-zinc-800 hover:bg-zinc-700 text-white font-bold uppercase tracking-wide text-xs px-6 py-3 rounded transition-colors border border-zinc-700">
            Secondary Button
          </button>
          <button className="bg-red-500/10 border border-red-500/30 text-red-400 font-bold uppercase tracking-wide text-xs px-6 py-3 rounded hover:bg-red-500 hover:text-white transition-all">
            Danger Button
          </button>
        </div>
      </section>

      {/* Статуси / Бейджі */}
      <section className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">2. Badges / Статуси</h3>
        <div className="flex gap-3">
          <span className="px-2.5 py-1 text-xs font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-full">
            Active / Активний
          </span>
          <span className="px-2.5 py-1 text-xs font-semibold bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-full">
            Maintenance / Обслуговування
          </span>
          <span className="px-2.5 py-1 text-xs font-semibold bg-red-500/10 border border-red-500/30 text-red-400 rounded-full">
            Broken / Зламано
          </span>
        </div>
      </section>

      {/* Поля вводу */}
      <section className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">3. Inputs / Поля форми</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-md">
          <div>
            <label className="block text-xs font-semibold text-zinc-400 uppercase mb-2">Звичайне поле</label>
            <input type="text" placeholder="Введіть текст..." className="w-full bg-zinc-950 border border-zinc-800 rounded px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500 transition-colors" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-400 uppercase mb-2">Селектор / Вибір</label>
            <select className="w-full bg-zinc-950 border border-zinc-800 rounded px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500 transition-colors text-zinc-300">
              <option>Адміністратор</option>
              <option>Тренер</option>
              <option>Клієнт</option>
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}