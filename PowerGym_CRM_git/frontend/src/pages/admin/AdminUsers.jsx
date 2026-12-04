import React, { useState } from 'react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import { api } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [form, setForm] = useState({
    email: '',
    password: '',
    role: 'client',
    first_name: '',
    last_name: '',
    phone: '',
    specialization: '',
  });

  const fetchUsers = (params) => {
    const query = { ...params };
    if (roleFilter) query.role = roleFilter;
    if (statusFilter) query.status = statusFilter;
    return api.get('/users', { params: query });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/users', form);
      setMsg({ type: 'success', text: res.data.message });
      setShowCreate(false);
      setForm({
        email: '',
        password: '',
        role: 'client',
        first_name: '',
        last_name: '',
        phone: '',
        specialization: '',
      });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка створення користувача' });
    }
  };

  const changeStatus = async (userId, status) => {
    setMsg({ type: '', text: '' });
    try {
      await api.patch(`/users/${userId}/status`, { status });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Не вдалося змінити статус' });
    }
  };

  const columns = [
    { header: 'ID', accessor: 'id', sortable: true },
    {
      header: 'Користувач',
      accessor: 'first_name',
      sortable: true,
      cell: (r) => (
        <div>
          <div className="font-semibold text-white">
            {r.first_name || r.last_name ? `${r.first_name || ''} ${r.last_name || ''}`.trim() : '—'}
          </div>
          <div className="text-xs text-zinc-500">{r.email}</div>
        </div>
      ),
    },
    {
      header: 'Роль',
      accessor: 'role',
      sortable: true,
      cell: (r) => (
        <span className="px-2.5 py-0.5 text-xs rounded-full bg-zinc-800 text-zinc-200 uppercase">
          {r.role}
        </span>
      ),
    },
    {
      header: 'Статус',
      accessor: 'status',
      sortable: true,
      cell: (r) => (
        <span
          className={`px-2.5 py-0.5 text-xs rounded-full border ${
            r.status === 'active'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-[#00E676]'
              : r.status === 'blocked'
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
              : 'bg-red-500/10 border-red-500/30 text-red-400'
          }`}
        >
          {r.status}
        </span>
      ),
    },
    {
      header: 'Дії',
      accessor: 'actions',
      cell: (r) => (
        <div className="flex gap-2 text-xs">
          {r.status !== 'active' ? (
            <button
              onClick={() => changeStatus(r.id, 'active')}
              className="px-2.5 py-1 rounded bg-emerald-500/15 text-[#00E676] hover:bg-emerald-500/25"
            >
              Активувати
            </button>
          ) : (
            <button
              onClick={() => changeStatus(r.id, 'archived')}
              className="px-2.5 py-1 rounded bg-red-500/15 text-red-400 hover:bg-red-500/25"
            >
              В архів
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Layout title="Користувачі та клієнти">
      <div className="space-y-5">
        {msg.text && (
          <div
            className={`text-xs rounded-lg p-3 border ${
              msg.type === 'error'
                ? 'bg-red-500/10 border-red-500/30 text-red-400'
                : 'bg-emerald-500/10 border-emerald-500/30 text-[#00E676]'
            }`}
          >
            {msg.text}
          </div>
        )}

        <div className="flex flex-wrap justify-between items-center gap-3">
          <div className="flex flex-wrap gap-3">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setRefreshKey((k) => k + 1);
              }}
              className="bg-[#0C130E] border border-emerald-950 rounded-lg px-3.5 py-2 text-sm text-zinc-200"
            >
              <option value="">Усі ролі</option>
              <option value="client">Клієнти</option>
              <option value="trainer">Тренери</option>
              <option value="manager">Менеджери</option>
              <option value="admin">Адміністратори</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setRefreshKey((k) => k + 1);
              }}
              className="bg-[#0C130E] border border-emerald-950 rounded-lg px-3.5 py-2 text-sm text-zinc-200"
            >
              <option value="">Усі статуси</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          {currentUser?.role === 'admin' && (
            <button
              onClick={() => setShowCreate(!showCreate)}
              className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-lg"
            >
              {showCreate ? 'Скасувати' : '+ Новий користувач'}
            </button>
          )}
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <input
              required
              type="email"
              placeholder="Email *"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3.5 py-2 text-sm"
            />
            <input
              required
              type="password"
              placeholder="Пароль *"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3.5 py-2 text-sm"
            />
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3.5 py-2 text-sm text-zinc-200"
            >
              <option value="client">Клієнт</option>
              <option value="trainer">Тренер</option>
              <option value="manager">Менеджер</option>
              <option value="admin">Адмін</option>
            </select>
            <input
              placeholder="Ім'я"
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3.5 py-2 text-sm"
            />
            <input
              placeholder="Прізвище"
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3.5 py-2 text-sm"
            />
            <input
              placeholder="Телефон"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3.5 py-2 text-sm"
            />
            {form.role === 'trainer' && (
              <input
                placeholder="Спеціалізація тренера"
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                className="md:col-span-2 bg-[#070B08] border border-emerald-950 rounded px-3.5 py-2 text-sm"
              />
            )}
            <button
              type="submit"
              className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase py-2.5 rounded-lg"
            >
              Створити
            </button>
          </form>
        )}

        <DataTable
          columns={columns}
          fetchFn={fetchUsers}
          searchPlaceholder="Пошук за ім'ям або email..."
          refreshKey={refreshKey}
        />
      </div>
    </Layout>
  );
}
