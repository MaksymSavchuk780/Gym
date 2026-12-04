import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import { api } from '../../api/axios';

export default function AdminEquipment() {
  const [equipment, setEquipment] = useState([]);
  const [categories, setCategories] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [newCat, setNewCat] = useState('');
  const [form, setForm] = useState({
    name: '',
    category_id: '',
    location_zone: '',
    serial_number: '',
    status: 'working',
  });
  const [maintModal, setMaintModal] = useState({
    open: false,
    item: null,
    history: null,
    description: '',
    cost: '',
    performed_by: '',
  });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadData = async () => {
    try {
      const [eqRes, catRes] = await Promise.all([
        api.get('/equipment', { params: statusFilter ? { status: statusFilter } : {} }),
        api.get('/equipment-categories'),
      ]);
      setEquipment(eqRes.data || []);
      setCategories(catRes.data || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка завантаження обладнання' });
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCat.trim()) return;
    try {
      await api.post('/equipment-categories', { name: newCat });
      setNewCat('');
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка додавання категорії' });
    }
  };

  const handleCreateEquipment = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/equipment', {
        ...form,
        category_id: Number(form.category_id),
      });
      setMsg({ type: 'success', text: res.data.message });
      setForm({ name: '', category_id: '', location_zone: '', serial_number: '', status: 'working' });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка додавання обладнання' });
    }
  };

  const changeStatus = async (id, status) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.put(`/equipment/${id}`, { status });
      setMsg({ type: 'success', text: res.data.message });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка оновлення статусу' });
    }
  };

  const openMaintenance = async (item) => {
    try {
      const res = await api.get(`/equipment/${item.id}/maintenance`);
      setMaintModal({
        open: true,
        item,
        history: res.data,
        description: '',
        cost: '',
        performed_by: '',
      });
    } catch {
      setMaintModal({ open: true, item, history: null, description: '', cost: '', performed_by: '' });
    }
  };

  const submitMaintenance = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/equipment/${maintModal.item.id}/maintenance`, {
        description: maintModal.description,
        cost: Number(maintModal.cost || 0),
        performed_by: maintModal.performed_by,
      });
      setMsg({ type: 'success', text: res.data.message });
      setMaintModal((prev) => ({ ...prev, open: false }));
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка запису ТО' });
    }
  };

  return (
    <Layout title="Обладнання та журнал ТО">
      <div className="space-y-6">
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateEquipment}
            className="lg:col-span-2 bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4"
          >
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
              Додати тренажер / інвентар
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Назва *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <select
                required
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
              >
                <option value="">Категорія *</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                placeholder="Локація / Зона"
                value={form.location_zone}
                onChange={(e) => setForm({ ...form, location_zone: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <input
                placeholder="Серійний номер"
                value={form.serial_number}
                onChange={(e) => setForm({ ...form, serial_number: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase px-5 py-2.5 rounded-lg"
            >
              Додати обладнання
            </button>
          </form>

          <form
            onSubmit={handleAddCategory}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-3"
          >
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
              Нова категорія
            </h3>
            <input
              required
              placeholder="Назва категорії"
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold uppercase py-2.5 rounded-lg"
            >
              Створити категорію
            </button>
          </form>
        </div>

        <div className="flex justify-between items-center">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#0C130E] border border-emerald-950 rounded-lg px-3.5 py-2 text-sm text-zinc-200"
          >
            <option value="">Усі статуси</option>
            <option value="working">Працює (working)</option>
            <option value="maintenance">На ТО (maintenance)</option>
            <option value="broken">Зламано (broken)</option>
            <option value="decommissioned">Списано (decommissioned)</option>
          </select>
        </div>

        <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-emerald-950 text-zinc-400 uppercase">
                <th className="py-3 pr-4">Обладнання</th>
                <th className="py-3 pr-4">Категорія / Зона</th>
                <th className="py-3 pr-4">Наступне ТО</th>
                <th className="py-3 pr-4">Статус</th>
                <th className="py-3">Дії</th>
              </tr>
            </thead>
            <tbody>
              {equipment.map((item) => (
                <tr key={item.id} className="border-b border-emerald-950/60">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-white">{item.name}</div>
                    <div className="text-zinc-500">{item.serial_number || '—'}</div>
                  </td>
                  <td className="py-3 pr-4 text-zinc-300">
                    {item.category_name} · {item.location_zone || '—'}
                  </td>
                  <td className="py-3 pr-4 text-zinc-400">{item.next_maintenance_date || '—'}</td>
                  <td className="py-3 pr-4">
                    <select
                      value={item.status}
                      onChange={(e) => changeStatus(item.id, e.target.value)}
                      className="bg-[#070B08] border border-emerald-950 rounded px-2 py-1 text-xs"
                    >
                      <option value="working">working</option>
                      <option value="maintenance">maintenance</option>
                      <option value="broken">broken</option>
                      <option value="decommissioned">decommissioned</option>
                    </select>
                  </td>
                  <td className="py-3">
                    <button
                      onClick={() => openMaintenance(item)}
                      className="px-3 py-1.5 rounded bg-emerald-500/15 text-[#00E676] hover:bg-emerald-500/25 font-semibold"
                    >
                      Журнал ТО
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {maintModal.open && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold">ТО: {maintModal.item?.name}</h3>
              <button
                onClick={() => setMaintModal((prev) => ({ ...prev, open: false }))}
                className="text-zinc-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            {maintModal.history && (
              <div className="space-y-2">
                <div className="text-xs text-zinc-400">
                  Усього витрат:{' '}
                  <strong className="text-[#00E676]">
                    {maintModal.history.total_expenses_all_time} грн
                  </strong>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {maintModal.history.maintenance_history.map((h) => (
                    <div
                      key={h.id}
                      className="bg-[#070B08] border border-emerald-950 rounded p-2.5 text-xs flex justify-between"
                    >
                      <div>
                        <div className="text-zinc-200">{h.description}</div>
                        <div className="text-zinc-500">
                          {h.date} {h.performed_by ? `· ${h.performed_by}` : ''}
                        </div>
                      </div>
                      <span className="text-[#00E676] font-semibold">{h.cost} грн</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={submitMaintenance} className="space-y-3 pt-3 border-t border-emerald-950">
              <div className="text-xs font-bold uppercase text-zinc-400">Зафіксувати нове ТО</div>
              <input
                required
                placeholder="Опис робіт *"
                value={maintModal.description}
                onChange={(e) => setMaintModal({ ...maintModal, description: e.target.value })}
                className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  placeholder="Вартість (грн)"
                  value={maintModal.cost}
                  onChange={(e) => setMaintModal({ ...maintModal, cost: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
                <input
                  placeholder="Виконавець"
                  value={maintModal.performed_by}
                  onChange={(e) => setMaintModal({ ...maintModal, performed_by: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase py-2.5 rounded-lg"
              >
                Зафіксувати ТО та повернути в роботу
              </button>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
