import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import { api } from '../../api/axios';

export default function AdminReception() {
  const [clients, setClients] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadData = async () => {
    try {
      const [cRes, aRes, bRes] = await Promise.all([
        api.get('/users/clients'),
        api.get('/attendance'),
        api.get('/bookings'),
      ]);
      setClients(cRes.data || []);
      setAttendance(aRes.data || []);
      setBookings(bRes.data || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка завантаження рецепції' });
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCheckIn = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    if (!selectedClientId) return;
    try {
      const res = await api.post('/attendance/check-in', { client_id: Number(selectedClientId) });
      setMsg({ type: 'success', text: res.data.message });
      setSelectedClientId('');
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка check-in' });
    }
  };

  const handleCheckOut = async (attendanceId) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/attendance/check-out', { attendance_id: attendanceId });
      setMsg({ type: 'success', text: res.data.message });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка check-out' });
    }
  };

  const handleBookingStatus = async (bookingId, status) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.patch(`/bookings/${bookingId}/status`, { status });
      setMsg({ type: 'success', text: res.data.message });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка оновлення статусу' });
    }
  };

  const openVisits = attendance.filter((a) => !a.check_out_time);
  const closedVisits = attendance.filter((a) => a.check_out_time);

  return (
    <Layout title="Рецепція та відвідуваність">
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

        {/* Check-in form */}
        <form
          onSubmit={handleCheckIn}
          className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 flex flex-col sm:flex-row gap-4 items-end"
        >
          <div className="flex-1 w-full">
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Реєстрація входу клієнта (Check-in)
            </label>
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full bg-[#070B08] border border-emerald-950 rounded-lg px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="">Оберіть клієнта...</option>
              {clients.map((c) => (
                <option key={c.client_id} value={c.client_id}>
                  {c.first_name} {c.last_name} ({c.email}) —{' '}
                  {c.active_membership ? c.active_membership.name : 'немає активного абонемента'}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={!selectedClientId}
            className="bg-[#00E676] hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-bold text-xs uppercase tracking-wider px-6 py-3 rounded-lg shrink-0"
          >
            Зафіксувати вхід
          </button>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Currently in gym */}
          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
              Зараз у залі ({openVisits.length})
            </h3>
            {openVisits.length === 0 ? (
              <p className="text-xs text-zinc-500">Наразі відкритих візитів немає.</p>
            ) : (
              <div className="space-y-2.5">
                {openVisits.map((v) => (
                  <div
                    key={v.id}
                    className="bg-[#070B08] border border-emerald-950 rounded-lg px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold">{v.client_name}</div>
                      <div className="text-xs text-zinc-500">
                        Вхід: {new Date(v.check_in_time).toLocaleString('uk-UA')}
                      </div>
                    </div>
                    <button
                      onClick={() => handleCheckOut(v.id)}
                      className="bg-zinc-800 hover:bg-emerald-500 hover:text-zinc-950 text-zinc-200 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
                    >
                      Check-out
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent closed visits */}
          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
              Останні завершені візити
            </h3>
            {closedVisits.length === 0 ? (
              <p className="text-xs text-zinc-500">Історія візитів порожня.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {closedVisits.slice(0, 10).map((v) => (
                  <div
                    key={v.id}
                    className="bg-[#070B08] border border-emerald-950 rounded-lg px-4 py-2.5 flex justify-between text-xs"
                  >
                    <span className="font-medium text-zinc-200">{v.client_name}</span>
                    <span className="text-zinc-500">
                      {new Date(v.check_in_time).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}
                      {' — '}
                      {new Date(v.check_out_time).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bookings Attendance Table */}
        <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
            Бронювання на заняття
          </h3>
          {bookings.length === 0 ? (
            <p className="text-xs text-zinc-500">Бронювань ще немає.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-emerald-950 text-zinc-400 uppercase">
                    <th className="py-3 pr-4">Клієнт</th>
                    <th className="py-3 pr-4">Заняття</th>
                    <th className="py-3 pr-4">Дата / Час</th>
                    <th className="py-3 pr-4">Статус</th>
                    <th className="py-3">Дії</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b.id} className="border-b border-emerald-950/60">
                      <td className="py-3 pr-4 font-medium">{b.client_name}</td>
                      <td className="py-3 pr-4 text-zinc-300">{b.title}</td>
                      <td className="py-3 pr-4 text-zinc-400">
                        {b.date} {b.start_time}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-200">
                          {b.status}
                        </span>
                      </td>
                      <td className="py-3 flex flex-wrap gap-1.5">
                        <button
                          onClick={() => handleBookingStatus(b.id, 'attended')}
                          className="px-2.5 py-1 rounded bg-emerald-500/15 text-[#00E676] hover:bg-emerald-500/25"
                        >
                          Відвідав
                        </button>
                        <button
                          onClick={() => handleBookingStatus(b.id, 'no_show')}
                          className="px-2.5 py-1 rounded bg-amber-500/15 text-amber-400 hover:bg-amber-500/25"
                        >
                          Не з&apos;явився
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
