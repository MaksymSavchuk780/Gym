import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { api } from '../api/axios';
import { useAuth } from '../context/AuthContext';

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
        email: data.email,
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
          : "Сервер недоступний. Перевірте, чи запущено backend.");
      setApiError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen flex items-center justify-center p-4 bg-zinc-950">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-8 shadow-2xl text-white">
        <div className="text-center mb-6">
          <Link
            to="/"
            className="text-3xl font-black tracking-tight uppercase text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-green-500"
          >
            PowerGym CRM
          </Link>
          <p className="text-zinc-400 text-sm mt-2">Вхід у систему управління залом</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {apiError && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded p-3 text-center">
              {apiError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Email адреса
            </label>
            <input
              type="email"
              {...register('email')}
              placeholder="sportsman@gym.com"
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {errors.email && <p className="text-red-400 text-xs mt-1.5">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Пароль
            </label>
            <input
              type="password"
              {...register('password')}
              placeholder="••••••••"
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {errors.password && (
              <p className="text-red-400 text-xs mt-1.5">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-zinc-950 font-bold uppercase tracking-wide text-sm py-3 rounded transition-colors shadow-lg shadow-emerald-500/10"
          >
            {loading ? 'Перевірка...' : 'Увійти в кабінет'}
          </button>

          <div className="flex justify-between items-center text-xs text-zinc-500 pt-1">
            <Link to="/" className="hover:text-zinc-300 transition-colors">
              ← На головну
            </Link>
            <Link to="/register" className="hover:text-zinc-300 transition-colors">
              Немає акаунта? Реєстрація
            </Link>
          </div>
        </form>

        <div className="mt-6 pt-5 border-t border-zinc-800">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500 mb-2">
            Швидкий вхід (демо-акаунти):
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('admin@powergym.com', 'admin123')}
              className="bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs py-1.5 rounded"
            >
              Адмін
            </button>
            <button
              type="button"
              onClick={() => fillDemo('trainer1@powergym.com', 'trainer123')}
              className="bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs py-1.5 rounded"
            >
              Тренер
            </button>
            <button
              type="button"
              onClick={() => fillDemo('client@powergym.com', 'client123')}
              className="bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs py-1.5 rounded"
            >
              Клієнт
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
