import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import { api } from '../../api/axios';

export default function AdminMemberships() {
  const [tab, setTab] = useState('memberships');
  const [tariffs, setTariffs] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [clients, setClients] = useState([]);
  const [paymentsRefresh, setPaymentsRefresh] = useState(0);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [sellForm, setSellForm] = useState({
    client_id: '',
    membership_type_id: '',
    payment_method: 'cash',
    discount_percent: 0,
  });

  const [tariffForm, setTariffForm] = useState({
    name: '',
    type: 'unlimited',
    duration_days: 30,
    visit_limit: '',
    price: '',
    description: '',
  });

  const [miscPayment, setMiscPayment] = useState({
    client_id: '',
    amount: '',
    payment_method: 'cash',
  });

  const [freezeModal, setFreezeModal] = useState({
    open: false,
    membershipId: null,
    freeze_start: new Date().toISOString().slice(0, 10),
    freeze_end: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    reason: '',
  });

  const loadData = async () => {
    try {
      const [tRes, mRes, cRes] = await Promise.all([
        api.get('/membership-types'),
        api.get('/memberships'),
        api.get('/users/clients'),
      ]);
      setTariffs(tRes.data || []);
      setMemberships(mRes.data || []);
      setClients(cRes.data || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка завантаження' });
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSell = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/memberships', {
        client_id: Number(sellForm.client_id),
        membership_type_id: Number(sellForm.membership_type_id),
        payment_method: sellForm.payment_method,
        discount_percent: Number(sellForm.discount_percent || 0),
      });
      setMsg({
        type: 'success',
        text: `${res.data.message}. Чек: ${res.data.invoice_number} (${res.data.amount_paid} грн)`,
      });
      loadData();
      setPaymentsRefresh((k) => k + 1);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка продажу абонемента' });
    }
  };

  const handleFreezeSubmit = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post(`/memberships/${freezeModal.membershipId}/freeze`, {
        freeze_start: freezeModal.freeze_start,
        freeze_end: freezeModal.freeze_end,
        reason: freezeModal.reason,
      });
      setMsg({ type: 'success', text: res.data.message });
      setFreezeModal((prev) => ({ ...prev, open: false }));
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка заморозки' });
    }
  };

  const handleMembershipAction = async (id, action) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post(`/memberships/${id}/${action}`);
      setMsg({ type: 'success', text: res.data.message });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка операції' });
    }
  };

  const handleCreateTariff = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/membership-types', {
        ...tariffForm,
        duration_days: Number(tariffForm.duration_days),
        visit_limit: tariffForm.visit_limit ? Number(tariffForm.visit_limit) : null,
        price: Number(tariffForm.price),
      });
      setMsg({ type: 'success', text: res.data.message });
      setTariffForm({ name: '', type: 'unlimited', duration_days: 30, visit_limit: '', price: '', description: '' });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка створення тарифу' });
    }
  };

  const toggleTariffActive = async (t) => {
    setMsg({ type: '', text: '' });
    try {
      await api.put(`/membership-types/${t.id}`, { is_active: !t.is_active });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка оновлення тарифу' });
    }
  };

  const handleMiscPayment = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/payments', {
        client_id: Number(miscPayment.client_id),
        amount: Number(miscPayment.amount),
        payment_method: miscPayment.payment_method,
      });
      setMsg({ type: 'success', text: `${res.data.message} (${res.data.invoice_number})` });
      setMiscPayment({ client_id: '', amount: '', payment_method: 'cash' });
      setPaymentsRefresh((k) => k + 1);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка фіксації оплати' });
    }
  };

  const paymentColumns = [
    { header: 'Чек', accessor: 'invoice' },
    { header: 'Клієнт', accessor: 'client_name' },
    { header: 'Сума', accessor: 'amount', sortable: true, cell: (r) => `${r.amount} грн` },
    { header: 'Метод', accessor: 'method' },
    { header: 'Статус', accessor: 'status' },
    { header: 'Дата', accessor: 'date', sortable: true, cell: (r) => r.date.slice(0, 10) },
  ];

  return (
    <Layout title="Абонементи та оплати">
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

        <div className="flex gap-2 border-b border-emerald-950 pb-3">
          {[
            ['memberships', 'Абонементи клієнтів'],
            ['tariffs', 'Тарифні плани'],
            ['payments', 'Журнал платежів'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors ${
                tab === key
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-[#0C130E] text-zinc-400 hover:text-white border border-emerald-950'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'memberships' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSell}
              className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4"
            >
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
                Продаж нового абонемента
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <select
                  required
                  value={sellForm.client_id}
                  onChange={(e) => setSellForm({ ...sellForm, client_id: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded-lg px-3 py-2 text-sm text-zinc-200"
                >
                  <option value="">Клієнт *</option>
                  {clients.map((c) => (
                    <option key={c.client_id} value={c.client_id}>
                      {c.first_name} {c.last_name} ({c.email})
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={sellForm.membership_type_id}
                  onChange={(e) => setSellForm({ ...sellForm, membership_type_id: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded-lg px-3 py-2 text-sm text-zinc-200"
                >
                  <option value="">Тариф *</option>
                  {tariffs
                    .filter((t) => t.is_active)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.price} грн)
                      </option>
                    ))}
                </select>
                <select
                  value={sellForm.payment_method}
                  onChange={(e) => setSellForm({ ...sellForm, payment_method: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded-lg px-3 py-2 text-sm text-zinc-200"
                >
                  <option value="cash">Готівка</option>
                  <option value="card">Картка</option>
                  <option value="online">Онлайн</option>
                </select>
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Знижка %"
                  value={sellForm.discount_percent}
                  onChange={(e) => setSellForm({ ...sellForm, discount_percent: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase px-5 py-2.5 rounded-lg"
              >
                Оформити та провести оплату
              </button>
            </form>

            <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-emerald-950 text-zinc-400 uppercase">
                    <th className="py-3 pr-4">Клієнт</th>
                    <th className="py-3 pr-4">Тариф</th>
                    <th className="py-3 pr-4">Дійсний до</th>
                    <th className="py-3 pr-4">Візити</th>
                    <th className="py-3 pr-4">Статус</th>
                    <th className="py-3">Дії</th>
                  </tr>
                </thead>
                <tbody>
                  {memberships.map((m) => (
                    <tr key={m.id} className="border-b border-emerald-950/60">
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-white">{m.client_name}</div>
                        <div className="text-zinc-500">{m.client_email}</div>
                      </td>
                      <td className="py-3 pr-4">{m.membership_type_name}</td>
                      <td className="py-3 pr-4">{m.end_date}</td>
                      <td className="py-3 pr-4">{m.visits_left ?? 'Безліміт'}</td>
                      <td className="py-3 pr-4">
                        <span className="px-2 py-0.5 rounded-full bg-zinc-800">{m.status}</span>
                      </td>
                      <td className="py-3 flex flex-wrap gap-1.5">
                        {m.status === 'active' && (
                          <button
                            onClick={() =>
                              setFreezeModal((prev) => ({ ...prev, open: true, membershipId: m.id }))
                            }
                            className="px-2.5 py-1 rounded bg-amber-500/15 text-amber-400"
                          >
                            Заморозити
                          </button>
                        )}
                        {m.status === 'frozen' && (
                          <button
                            onClick={() => handleMembershipAction(m.id, 'unfreeze')}
                            className="px-2.5 py-1 rounded bg-emerald-500/15 text-[#00E676]"
                          >
                            Розморозити
                          </button>
                        )}
                        {(m.status === 'active' || m.status === 'frozen') && (
                          <button
                            onClick={() => handleMembershipAction(m.id, 'cancel')}
                            className="px-2.5 py-1 rounded bg-red-500/15 text-red-400"
                          >
                            Скасувати
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'tariffs' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateTariff}
              className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4"
            >
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
                Створити тарифний план
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <input
                  required
                  placeholder="Назва *"
                  value={tariffForm.name}
                  onChange={(e) => setTariffForm({ ...tariffForm, name: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
                <select
                  value={tariffForm.type}
                  onChange={(e) => setTariffForm({ ...tariffForm, type: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
                >
                  <option value="unlimited">Безліміт</option>
                  <option value="limited_visits">Ліміт візитів</option>
                  <option value="group_only">Групові</option>
                  <option value="personal_training">Персональні</option>
                </select>
                <input
                  required
                  type="number"
                  placeholder="Днів *"
                  value={tariffForm.duration_days}
                  onChange={(e) => setTariffForm({ ...tariffForm, duration_days: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  placeholder="Візитів (пусто=безліміт)"
                  value={tariffForm.visit_limit}
                  onChange={(e) => setTariffForm({ ...tariffForm, visit_limit: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
                <input
                  required
                  type="number"
                  placeholder="Ціна грн *"
                  value={tariffForm.price}
                  onChange={(e) => setTariffForm({ ...tariffForm, price: e.target.value })}
                  className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
              </div>
              <input
                placeholder="Опис тарифу"
                value={tariffForm.description}
                onChange={(e) => setTariffForm({ ...tariffForm, description: e.target.value })}
                className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase px-5 py-2.5 rounded-lg"
              >
                Додати тариф
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tariffs.map((t) => (
                <div
                  key={t.id}
                  className={`bg-[#0C130E] border rounded-xl p-5 flex flex-col justify-between ${
                    t.is_active ? 'border-emerald-950' : 'border-red-900/40 opacity-60'
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-center">
                      <span className="font-bold">{t.name}</span>
                      <span className="text-[#00E676] font-black">{t.price} грн</span>
                    </div>
                    <div className="text-xs text-zinc-400 mt-1">
                      {t.type} · {t.duration_days} днів ·{' '}
                      {t.visit_limit ? `${t.visit_limit} візитів` : 'безліміт'}
                    </div>
                    {t.description && <p className="text-xs text-zinc-500 mt-2">{t.description}</p>}
                  </div>
                  <button
                    onClick={() => toggleTariffActive(t)}
                    className="mt-4 text-xs font-semibold py-1.5 rounded bg-[#070B08] border border-emerald-950 hover:border-zinc-600"
                  >
                    {t.is_active ? 'Деактивувати' : 'Активувати'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'payments' && (
          <div className="space-y-6">
            <form
              onSubmit={handleMiscPayment}
              className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 flex flex-col sm:flex-row gap-3 items-end"
            >
              <div className="flex-1 w-full">
                <label className="block text-xs text-zinc-400 mb-1">Разова оплата (клієнт)</label>
                <select
                  required
                  value={miscPayment.client_id}
                  onChange={(e) => setMiscPayment({ ...miscPayment, client_id: e.target.value })}
                  className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
                >
                  <option value="">Оберіть клієнта...</option>
                  {clients.map((c) => (
                    <option key={c.client_id} value={c.client_id}>
                      {c.first_name} {c.last_name} ({c.email})
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                type="number"
                min="1"
                placeholder="Сума грн"
                value={miscPayment.amount}
                onChange={(e) => setMiscPayment({ ...miscPayment, amount: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <select
                value={miscPayment.payment_method}
                onChange={(e) => setMiscPayment({ ...miscPayment, payment_method: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
              >
                <option value="cash">Готівка</option>
                <option value="card">Картка</option>
                <option value="online">Онлайн</option>
              </select>
              <button
                type="submit"
                className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase px-5 py-2.5 rounded-lg"
              >
                Зафіксувати
              </button>
            </form>

            <DataTable
              columns={paymentColumns}
              fetchFn={(params) => api.get('/payments', { params })}
              searchPlaceholder="Фільтр..."
              refreshKey={paymentsRefresh}
            />
          </div>
        )}
      </div>

      {freezeModal.open && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleFreezeSubmit}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold">Заморозка абонемента (до 14 днів)</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Початок</label>
                <input
                  required
                  type="date"
                  value={freezeModal.freeze_start}
                  onChange={(e) => setFreezeModal({ ...freezeModal, freeze_start: e.target.value })}
                  className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Завершення</label>
                <input
                  required
                  type="date"
                  value={freezeModal.freeze_end}
                  onChange={(e) => setFreezeModal({ ...freezeModal, freeze_end: e.target.value })}
                  className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
              </div>
            </div>
            <input
              placeholder="Причина (напр. відпустка)"
              value={freezeModal.reason}
              onChange={(e) => setFreezeModal({ ...freezeModal, reason: e.target.value })}
              className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 bg-amber-500 text-zinc-950 font-bold text-xs uppercase py-2.5 rounded-lg"
              >
                Підтвердити заморозку
              </button>
              <button
                type="button"
                onClick={() => setFreezeModal((prev) => ({ ...prev, open: false }))}
                className="px-4 bg-zinc-800 text-zinc-200 text-xs rounded-lg"
              >
                Скасувати
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
