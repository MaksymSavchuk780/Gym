import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import { api } from '../../api/axios';

export default function ClientPayments() {
  const [payments, setPayments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [meRes, notRes] = await Promise.all([
        api.get('/auth/me'),
        api.get('/users/notifications'),
      ]);
      setNotifications(notRes.data || []);
      if (meRes.data.client_id) {
        const payRes = await api.get(`/clients/${meRes.data.client_id}/payments`);
        setPayments(payRes.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Помилка завантаження');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const markRead = async (id) => {
    try {
      await api.patch(`/users/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // ignore
    }
  };

  return (
    <Layout title="Мої оплати та сповіщення">
      <div className="space-y-6">
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-lg p-3">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
              Квитанції та оплати
            </h3>
            {payments.length === 0 ? (
              <p className="text-xs text-zinc-500">Оплат поки немає.</p>
            ) : (
              <div className="space-y-2.5">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="bg-[#070B08] border border-emerald-950 rounded-lg px-4 py-3 flex justify-between items-center text-xs"
                  >
                    <div>
                      <div className="font-mono text-white">{p.invoice}</div>
                      <div className="text-zinc-500">
                        {p.date?.slice(0, 10)} · {p.method} · {p.status}
                      </div>
                    </div>
                    <span className="text-sm font-black text-[#00E676]">{p.amount} грн</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
              Сповіщення
            </h3>
            {notifications.length === 0 ? (
              <p className="text-xs text-zinc-500">Сповіщень немає.</p>
            ) : (
              <div className="space-y-2.5">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-lg border text-xs flex justify-between items-start gap-3 ${
                      n.is_read
                        ? 'bg-[#070B08]/50 border-emerald-950 text-zinc-500'
                        : 'bg-[#070B08] border-emerald-500/30 text-zinc-200'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{n.title}</div>
                      <div className="text-zinc-400 mt-0.5">{n.message}</div>
                    </div>
                    {!n.is_read && (
                      <button
                        onClick={() => markRead(n.id)}
                        className="text-[#00E676] hover:underline shrink-0"
                      >
                        Прочитано
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
