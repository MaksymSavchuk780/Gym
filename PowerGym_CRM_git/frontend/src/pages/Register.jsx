import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { api } from '../api/axios';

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

    if (data.role === 'admin' && data.secretKey !== 'SUPER_SECRET_123') {
      setApiError('Неправильний секретний ключ адміністратора!');
      return;
    }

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
          : "Сервер недоступний. Перевірте, чи запущено backend.");
      setApiError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen flex items-center justify-center p-4 bg-zinc-950">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-8 shadow-2xl text-white my-8">
        <div className="text-center mb-6">
          <Link
            to="/"
            className="text-3xl font-black tracking-tight uppercase text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-green-500"
          >
            Реєстрація
          </Link>
          <p className="text-zinc-400 text-sm mt-2">Створення акаунта PowerGym CRM</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {apiError && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded p-3 text-center">
              {apiError}
            </div>
          )}

          {apiSuccess && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded p-3 text-center">
              {apiSuccess}
              <div className="mt-2">
                <Link to="/login" className="text-emerald-400 underline font-bold">
                  Перейти до входу
                </Link>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Ім&apos;я
              </label>
              <input
                type="text"
                {...register('first_name')}
                placeholder="Олена"
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-3.5 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
              />
              {errors.first_name && (
                <p className="text-red-400 text-xs mt-1">{errors.first_name.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Прізвище
              </label>
              <input
                type="text"
                {...register('last_name')}
                placeholder="Коваль"
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-3.5 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
              />
              {errors.last_name && (
                <p className="text-red-400 text-xs mt-1">{errors.last_name.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Email адреса
            </label>
            <input
              type="email"
              {...register('email')}
              placeholder="sportsman@gym.com"
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
            />
            {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Пароль
            </label>
            <input
              type="password"
              {...register('password')}
              placeholder="••••••••"
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
            />
            {errors.password && (
              <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Роль у системі
            </label>
            <select
              {...register('role')}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500 text-zinc-300"
            >
              <option value="client">Клієнт залу</option>
              <option value="trainer">Тренер</option>
              <option value="admin">Адміністратор</option>
            </select>
          </div>

          {selectedRole === 'admin' && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-red-400 mb-1.5">
                Секретний ключ адміна
              </label>
              <input
                type="text"
                {...register('secretKey')}
                placeholder="Введіть код доступу..."
                className="w-full bg-zinc-950 border border-red-900/50 rounded px-4 py-2.5 text-sm focus:outline-none focus:border-red-500"
              />
              {errors.secretKey && (
                <p className="text-red-400 text-xs mt-1">{errors.secretKey.message}</p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-zinc-950 font-bold uppercase tracking-wide text-sm py-3 rounded transition-colors shadow-lg shadow-emerald-500/10 mt-2"
          >
            {loading ? 'Створення...' : 'Зареєструватися'}
          </button>

          <div className="flex justify-between items-center text-xs text-zinc-500 pt-2">
            <Link to="/" className="hover:text-zinc-300 transition-colors">
              ← На головну
            </Link>
            <Link to="/login" className="hover:text-zinc-300 transition-colors">
              Вже є акаунт? Увійти
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
