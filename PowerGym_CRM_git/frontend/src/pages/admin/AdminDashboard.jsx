import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import { api } from '../../api/axios';

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [revenue, setRevenue] = useState({ labels: [], values: [], breakdown_by_method: {} });
  const [attendanceStats, setAttendanceStats] = useState([]);
  const [equipmentStats, setEquipmentStats] = useState({ working: 0, maintenance: 0, broken: 0 });
  const [upcomingMaint, setUpcomingMaint] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, revRes, attRes, eqRes, upRes, notRes] = await Promise.all([
        api.get('/dashboard/summary'),
        api.get('/dashboard/revenue'),
        api.get('/dashboard/attendance-stats'),
        api.get('/dashboard/equipment-status'),
        api.get('/equipment/upcoming-maintenance', { params: { days: 14 } }),
        api.get('/users/notifications'),
      ]);
      setSummary(sumRes.data);
      setRevenue(revRes.data);
      setAttendanceStats(attRes.data || []);
      setEquipmentStats(eqRes.data);
      setUpcomingMaint(upRes.data || []);
      setNotifications(notRes.data || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Не вдалося завантажити аналітику');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const markNotifRead = async (id) => {
    try {
      await api.patch(`/users/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // ignore
    }
  };

  const maxDensity = Math.max(1, ...attendanceStats.map((item) => item.total_density));
  const maxRevenue = Math.max(1, ...(revenue.values || []));

  return (
    <Layout title="Огляд Системи та Аналітика">
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg p-4 mb-6">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-zinc-400 text-sm">Завантаження аналітики...</div>
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-5">
              <div className="text-xs uppercase tracking-wider text-zinc-400">Активних абонементів</div>
              <div className="text-3xl font-black text-[#00E676] mt-2">
                {summary?.active_clients_count ?? 0}
              </div>
            </div>
            <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-5">
              <div className="text-xs uppercase tracking-wider text-zinc-400">Тренерів у команді</div>
              <div className="text-3xl font-black text-white mt-2">
                {summary?.total_trainers_count ?? 0}
              </div>
            </div>
            <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-5">
              <div className="text-xs uppercase tracking-wider text-zinc-400">Дохід за місяць</div>
              <div className="text-3xl font-black text-[#00E676] mt-2">
                {(summary?.current_month_revenue ?? 0).toFixed(0)} <span className="text-sm font-normal text-zinc-400">грн</span>
              </div>
            </div>
            <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-5">
              <div className="text-xs uppercase tracking-wider text-zinc-400">Занять сьогодні</div>
              <div className="text-3xl font-black text-white mt-2">
                {summary?.classes_today_count ?? 0}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Revenue by Day */}
            <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Дохід за останні 30 днів
              </h3>
              {revenue.labels.length === 0 ? (
                <p className="text-xs text-zinc-500">Ще немає оплат за період.</p>
              ) : (
                <div className="space-y-2">
                  {revenue.labels.map((label, idx) => {
                    const val = revenue.values[idx];
                    const widthPct = Math.max(8, Math.round((val / maxRevenue) * 100));
                    return (
                      <div key={label} className="text-xs">
                        <div className="flex justify-between text-zinc-400 mb-1">
                          <span>{label}</span>
                          <span className="text-[#00E676] font-semibold">{val} грн</span>
                        </div>
                        <div className="h-2 bg-[#070B08] rounded overflow-hidden">
                          <div className="h-full bg-emerald-500" style={{ width: `${widthPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {Object.keys(revenue.breakdown_by_method || {}).length > 0 && (
                <div className="pt-4 border-t border-emerald-950 flex flex-wrap gap-3 text-xs">
                  {Object.entries(revenue.breakdown_by_method).map(([method, sum]) => (
                    <span
                      key={method}
                      className="px-3 py-1.5 rounded-lg bg-[#070B08] border border-emerald-950 text-zinc-300"
                    >
                      {method}: <strong className="text-white">{sum} грн</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Hourly Gym Density */}
            <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Завантаженість залу по годинах
              </h3>
              <div className="flex items-end gap-1.5 h-36 pt-4">
                {attendanceStats.map((slot) => {
                  const pct = Math.max(6, Math.round((slot.total_density / maxDensity) * 100));
                  return (
                    <div key={slot.hour} className="flex-1 flex flex-col items-center h-full justify-end">
                      <div
                        title={`${slot.hour}: ${slot.total_density}`}
                        className="w-full bg-emerald-500/80 hover:bg-emerald-400 rounded-t transition-all"
                        style={{ height: `${slot.total_density > 0 ? pct : 6}%` }}
                      />
                      <span className="text-[9px] text-zinc-500 mt-1">
                        {slot.hour.replace(':00', '')}
                      </span>
                    </div>
                  );
                })}
              </div>
              {summary?.top_3_class_types?.length > 0 && (
                <div className="pt-3 border-t border-emerald-950">
                  <div className="text-xs text-zinc-400 mb-2">Топ напрямків за бронюваннями:</div>
                  <div className="flex flex-wrap gap-2">
                    {summary.top_3_class_types.map((item) => (
                      <span
                        key={item.type}
                        className="px-2.5 py-1 text-xs bg-emerald-500/10 border border-emerald-500/20 text-[#00E676] rounded-full"
                      >
                        {item.type} ({item.count})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Equipment Health & Upcoming Maintenance */}
            <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Стан обладнання та найближче ТО
              </h3>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-[#070B08] border border-emerald-950 rounded-lg p-3">
                  <div className="text-xl font-black text-[#00E676]">{equipmentStats.working}</div>
                  <div className="text-[11px] text-zinc-400">Працює</div>
                </div>
                <div className="bg-[#070B08] border border-emerald-950 rounded-lg p-3">
                  <div className="text-xl font-black text-amber-400">{equipmentStats.maintenance}</div>
                  <div className="text-[11px] text-zinc-400">На ТО</div>
                </div>
                <div className="bg-[#070B08] border border-emerald-950 rounded-lg p-3">
                  <div className="text-xl font-black text-red-400">{equipmentStats.broken}</div>
                  <div className="text-[11px] text-zinc-400">Зламано</div>
                </div>
              </div>

              {upcomingMaint.length === 0 ? (
                <p className="text-xs text-zinc-500">Найближчих планових ТО (14 днів) немає.</p>
              ) : (
                <div className="space-y-2">
                  {upcomingMaint.map((item) => (
                    <div
                      key={item.id}
                      className="bg-[#070B08] border border-amber-500/20 rounded-lg px-3.5 py-2.5 flex justify-between items-center text-xs"
                    >
                      <div>
                        <div className="font-semibold text-zinc-200">{item.name}</div>
                        <div className="text-zinc-500">{item.location_zone || '-'}</div>
                      </div>
                      <span className="text-amber-400 font-mono">
                        ТО: {item.next_maintenance_date}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Staff Notifications */}
            <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Сповіщення системи
              </h3>
              {notifications.length === 0 ? (
                <p className="text-xs text-zinc-500">Нових сповіщень немає.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 rounded-lg border text-xs flex justify-between items-start gap-3 ${
                        n.is_read
                          ? 'bg-[#070B08]/60 border-emerald-950 text-zinc-500'
                          : 'bg-[#070B08] border-emerald-500/30 text-zinc-200'
                      }`}
                    >
                      <div>
                        <div className="font-semibold">{n.title}</div>
                        <div className="mt-0.5 text-zinc-400">{n.message}</div>
                      </div>
                      {!n.is_read && (
                        <button
                          onClick={() => markNotifRead(n.id)}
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
      )}
    </Layout>
  );
}
