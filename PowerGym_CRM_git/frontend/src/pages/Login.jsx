import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { api } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import heroImg from '../assets/gym-hero.jpg';

const loginSchema = z.object({
  email: z.string().min(1, "Це поле є обов'язковим").email('Некоректний формат email'),
  password: z.string().min(8, 'Пароль має містити щонайменше 8 символів'),
});

export default function Login() {
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const fillDemo = (email, password) => {
    setValue('email', email);
    setValue('password', password);
  };

  const onSubmit = async (data) => {
    setApiError('');
    setLoading(true);
    try {
      const response = await api.post('/auth/login', {
        email: data.email.trim(),
        password: data.password,
      });

      const { access_token, refresh_token, user } = response.data;
      login(user, access_token, refresh_token);

      if (user.role === 'admin' || user.role === 'manager') {
        window.location.href = '/admin';
      } else if (user.role === 'trainer') {
        window.location.href = '/trainer';
      } else {
        window.location.href = '/client';
      }
    } catch (error) {
      const serverErr = error.response?.data?.error;
      const status = error.response?.status;
      const errorMsg =
        serverErr ||
        (status
          ? `Помилка сервера (HTTP ${status})`
          : 'Сервер недоступний. Перевірте, чи запущено backend.');
      setApiError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#070B08] text-white grid grid-cols-1 lg:grid-cols-2">
      {/* Editorial Visual Panel */}
      <div className="hidden lg:flex relative overflow-hidden border-r border-emerald-950/70">
        <img src={heroImg} alt="PowerGym зал" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070B08] via-[#070B08]/55 to-emerald-950/30" />
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <Link to="/" className="inline-flex items-center gap-2.5 w-fit">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00E676] shadow-[0_0_12px_#00E676]" />
            <span className="font-display text-2xl font-bold uppercase tracking-wider">PowerGym</span>
          </Link>
          <div className="max-w-md space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#00E676]">
              Member & Coach Access
            </span>
            <h2 className="font-display text-5xl font-bold uppercase leading-[0.95]">
              КОНТРОЛЬ РЕЖИМУ ТА ПРОГРЕСУ
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Єдиний простір для бронювання занять, тренувальних програм, абонементів та аналітики
              клубу.
            </p>
          </div>
        </div>
      </div>

      {/* Form Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md glass-panel border border-emerald-900/50 rounded-2xl p-8 shadow-emeraldSoft">
          <div className="mb-6">
            <Link
              to="/"
              className="lg:hidden inline-flex items-center gap-2 font-display text-xl font-bold uppercase text-emerald-400 mb-3"
            >
              PowerGym
            </Link>
            <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
              Вхід у кабінет
            </h1>
            <p className="text-zinc-400 text-xs mt-1">Авторизація в системі PowerGym CRM</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {apiError && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-lg p-3 text-center">
                {apiError}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                Email адреса
              </label>
              <input
                type="email"
                {...register('email')}
                placeholder="sportsman@gym.com"
                className="w-full bg-[#070B08] border border-emerald-950 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#00E676] transition-colors"
              />
              {errors.email && (
                <p className="text-red-400 text-xs mt-1.5">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                Пароль
              </label>
              <input
                type="password"
                {...register('password')}
                placeholder="••••••••"
                className="w-full bg-[#070B08] border border-emerald-950 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#00E676] transition-colors"
              />
              {errors.password && (
                <p className="text-red-400 text-xs mt-1.5">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#00E676] hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-extrabold uppercase tracking-wider text-xs py-3.5 rounded-xl transition-all shadow-emeraldGlow"
            >
              {loading ? 'Перевірка...' : 'Увійти в кабінет'}
            </button>

            <div className="flex justify-between items-center text-xs text-zinc-500 pt-1">
              <Link to="/" className="hover:text-emerald-400 transition-colors">
                ← На головну
              </Link>
              <Link to="/register" className="hover:text-emerald-400 transition-colors">
                Немає акаунта? Реєстрація
              </Link>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-emerald-950/80">
            <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2.5">
              Швидкий вхід (демо-акаунти):
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('admin@powergym.com', 'admin123')}
                className="bg-[#070B08] hover:border-emerald-500/50 border border-emerald-950 text-zinc-300 text-xs font-semibold py-2 rounded-lg transition-colors"
              >
                Адмін
              </button>
              <button
                type="button"
                onClick={() => fillDemo('trainer1@powergym.com', 'trainer123')}
                className="bg-[#070B08] hover:border-emerald-500/50 border border-emerald-950 text-zinc-300 text-xs font-semibold py-2 rounded-lg transition-colors"
              >
                Тренер
              </button>
              <button
                type="button"
                onClick={() => fillDemo('client@powergym.com', 'client123')}
                className="bg-[#070B08] hover:border-emerald-500/50 border border-emerald-950 text-zinc-300 text-xs font-semibold py-2 rounded-lg transition-colors"
              >
                Клієнт
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
