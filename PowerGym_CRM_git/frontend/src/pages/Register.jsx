import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { api } from '../api/axios';
import zonesImg from '../assets/gym-zones.jpg';

const registerSchema = z
  .object({
    first_name: z.string().min(1, "Вкажіть ім'я"),
    last_name: z.string().min(1, 'Вкажіть прізвище'),
    email: z.string().min(1, "Це поле є обов'язковим").email('Некоректний формат email'),
    password: z.string().min(8, 'Пароль має містити щонайменше 8 символів'),
    role: z.enum(['admin', 'trainer', 'client']),
    secretKey: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.role === 'admin' && !data.secretKey) {
        return false;
      }
      return true;
    },
    {
      message: 'Для реєстрації адміністратора потрібен секретний ключ',
      path: ['secretKey'],
    }
  );

export default function Register() {
  const [apiError, setApiError] = useState('');
  const [apiSuccess, setApiSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'client' },
  });

  const selectedRole = watch('role');

  const onSubmit = async (data) => {
    setApiError('');
    setApiSuccess('');
    setLoading(true);
    try {
      await api.post('/auth/register', {
        first_name: data.first_name.trim(),
        last_name: data.last_name.trim(),
        email: data.email.trim(),
        password: data.password,
        role: data.role,
        secret_key: data.secretKey,
      });

      setApiSuccess('Акаунт успішно створено! Тепер ви можете увійти.');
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
        <img
          src={zonesImg}
          alt="PowerGym функціональна зона"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070B08] via-[#070B08]/55 to-emerald-950/30" />
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <Link to="/" className="inline-flex items-center gap-2.5 w-fit">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00E676] shadow-[0_0_12px_#00E676]" />
            <span className="font-display text-2xl font-bold uppercase tracking-wider">PowerGym</span>
          </Link>
          <div className="max-w-md space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#00E676]">
              Join The Club
            </span>
            <h2 className="font-display text-5xl font-bold uppercase leading-[0.95]">
              ПОЧНИ СВІЙ ПЕРШИЙ ЦИКЛ СЬОГОДНІ
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Створіть профіль за хвилину, оберіть абонемент та бронюйте групові або персональні
              тренування онлайн.
            </p>
          </div>
        </div>
      </div>

      {/* Registration Form Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md glass-panel border border-emerald-900/50 rounded-2xl p-8 shadow-emeraldSoft">
          <div className="mb-6">
            <Link
              to="/"
              className="lg:hidden inline-flex items-center gap-2 font-display text-xl font-bold uppercase text-emerald-400 mb-3"
            >
              PowerGym
            </Link>
            <h1 className="font-display text-3xl font-bold uppercase tracking-wide">Реєстрація</h1>
            <p className="text-zinc-400 text-xs mt-1">Створення акаунта PowerGym CRM</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {apiError && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-lg p-3 text-center">
                {apiError}
              </div>
            )}

            {apiSuccess && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs rounded-lg p-3 text-center">
                {apiSuccess}
                <div className="mt-2">
                  <Link to="/login" className="text-[#00E676] underline font-bold">
                    Перейти до входу
                  </Link>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Ім&apos;я
                </label>
                <input
                  type="text"
                  {...register('first_name')}
                  placeholder="Олена"
                  className="w-full bg-[#070B08] border border-emerald-950 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#00E676]"
                />
                {errors.first_name && (
                  <p className="text-red-400 text-xs mt-1">{errors.first_name.message}</p>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Прізвище
                </label>
                <input
                  type="text"
                  {...register('last_name')}
                  placeholder="Коваль"
                  className="w-full bg-[#070B08] border border-emerald-950 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#00E676]"
                />
                {errors.last_name && (
                  <p className="text-red-400 text-xs mt-1">{errors.last_name.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                Email адреса
              </label>
              <input
                type="email"
                {...register('email')}
                placeholder="sportsman@gym.com"
                className="w-full bg-[#070B08] border border-emerald-950 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#00E676]"
              />
              {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                Пароль
              </label>
              <input
                type="password"
                {...register('password')}
                placeholder="••••••••"
                className="w-full bg-[#070B08] border border-emerald-950 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#00E676]"
              />
              {errors.password && (
                <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                Роль у системі
              </label>
              <select
                {...register('role')}
                className="w-full bg-[#070B08] border border-emerald-950 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#00E676] text-zinc-200"
              >
                <option value="client">Клієнт залу</option>
                <option value="trainer">Тренер</option>
                <option value="admin">Адміністратор</option>
              </select>
            </div>

            {selectedRole === 'admin' && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-red-400 mb-1.5">
                  Секретний ключ адміна
                </label>
                <input
                  type="text"
                  {...register('secretKey')}
                  placeholder="Введіть код доступу..."
                  className="w-full bg-[#070B08] border border-red-900/50 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-red-500"
                />
                {errors.secretKey && (
                  <p className="text-red-400 text-xs mt-1">{errors.secretKey.message}</p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#00E676] hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-extrabold uppercase tracking-wider text-xs py-3.5 rounded-xl transition-all shadow-emeraldGlow mt-2"
            >
              {loading ? 'Створення...' : 'Зареєструватися'}
            </button>

            <div className="flex justify-between items-center text-xs text-zinc-500 pt-2">
              <Link to="/" className="hover:text-emerald-400 transition-colors">
                ← На головну
              </Link>
              <Link to="/login" className="hover:text-emerald-400 transition-colors">
                Вже є акаунт? Увійти
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
