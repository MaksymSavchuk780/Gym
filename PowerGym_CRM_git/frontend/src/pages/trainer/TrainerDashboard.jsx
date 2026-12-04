import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import { api } from '../../api/axios';

export default function TrainerDashboard() {
  const [me, setMe] = useState(null);
  const [schedule, setSchedule] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState(null);
  const [profileForm, setProfileForm] = useState({
    specialization: '',
    experience_years: 0,
    hourly_rate: 0,
    bio: '',
  });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadTrainerData = async () => {
    try {
      const meRes = await api.get('/auth/me');
      setMe(meRes.data);
      if (meRes.data.trainer_profile) {
        setProfileForm({
          specialization: meRes.data.trainer_profile.specialization || '',
          experience_years: meRes.data.trainer_profile.experience_years || 0,
          hourly_rate: meRes.data.trainer_profile.hourly_rate || 0,
          bio: meRes.data.trainer_profile.bio || '',
        });
        const schedRes = await api.get(`/trainers/${meRes.data.trainer_profile.id}/schedule`);
        setSchedule(schedRes.data || []);
      }
      const bRes = await api.get('/bookings');
      setBookings(bRes.data || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка завантаження кабінету' });
    }
  };

  useEffect(() => {
    loadTrainerData();
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.put('/auth/me', {
        ...profileForm,
        experience_years: Number(profileForm.experience_years),
        hourly_rate: Number(profileForm.hourly_rate),
      });
      setMsg({ type: 'success', text: 'Профіль тренера оновлено' });
      loadTrainerData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка збереження профілю' });
    }
  };

  const markAttendance = async (bookingId, status) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.patch(`/bookings/${bookingId}/status`, { status });
      setMsg({ type: 'success', text: res.data.message });
      loadTrainerData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка оновлення відвідуваності' });
    }
  };

  const filteredBookings = selectedScheduleId
    ? bookings.filter((b) => b.schedule_id === selectedScheduleId)
    : bookings;

  return (
    <Layout title="Кабінет Тренера">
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
          {/* Trainer Profile */}
          <form
            onSubmit={saveProfile}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-3"
          >
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
              Мій профіль тренера
            </h3>
            <div className="text-xs text-zinc-400">
              {me?.first_name} {me?.last_name} · {me?.email}
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Спеціалізація</label>
              <input
                value={profileForm.specialization}
                onChange={(e) => setProfileForm({ ...profileForm, specialization: e.target.value })}
                className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Стаж (років)</label>
                <input
                  type="number"
                  value={profileForm.experience_years}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, experience_years: e.target.value })
                  }
                  className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Ставка (грн/год)</label>
                <input
                  type="number"
                  value={profileForm.hourly_rate}
                  onChange={(e) => setProfileForm({ ...profileForm, hourly_rate: e.target.value })}
                  className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Про мене</label>
              <textarea
                rows="3"
                value={profileForm.bio}
                onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase py-2.5 rounded-lg"
            >
              Зберегти профіль
            </button>
          </form>

          {/* Trainer Schedule */}
          <div className="lg:col-span-2 bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-200">
                Мій розклад занять ({schedule.length})
              </h3>
              {selectedScheduleId && (
                <button
                  onClick={() => setSelectedScheduleId(null)}
                  className="text-xs text-[#00E676] hover:underline"
                >
                  Показати всі записи
                </button>
              )}
            </div>

            {schedule.length === 0 ? (
              <p className="text-xs text-zinc-500">Занять у вашому розкладі поки немає.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {schedule.map((s) => (
                  <div
                    key={s.schedule_id}
                    onClick={() => setSelectedScheduleId(s.schedule_id)}
                    className={`bg-[#070B08] border rounded-lg p-4 cursor-pointer transition-colors ${
                      selectedScheduleId === s.schedule_id
                        ? 'border-emerald-500'
                        : 'border-emerald-950 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="font-semibold text-sm">{s.title}</div>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                        {s.status}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-400 mt-1">
                      {s.date} · {s.start_time}–{s.end_time}
                    </div>
                    <div className="text-xs text-zinc-500 mt-1 flex justify-between">
                      <span>{s.room_name}</span>
                      <span className="text-[#00E676]">
                        Записано: {s.booked}/{s.capacity}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Attendance Marking for Trainer Sessions */}
        <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
            Відмітка відвідуваності клієнтів
          </h3>
          {filteredBookings.length === 0 ? (
            <p className="text-xs text-zinc-500">Записів на заняття немає.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-emerald-950 text-zinc-400 uppercase">
                    <th className="py-3 pr-4">Клієнт</th>
                    <th className="py-3 pr-4">Заняття</th>
                    <th className="py-3 pr-4">Дата / Час</th>
                    <th className="py-3 pr-4">Статус</th>
                    <th className="py-3">Відмітити</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map((b) => (
                    <tr key={b.id} className="border-b border-emerald-950/60">
                      <td className="py-3 pr-4 font-semibold text-white">{b.client_name}</td>
                      <td className="py-3 pr-4">{b.title}</td>
                      <td className="py-3 pr-4 text-zinc-400">
                        {b.date} {b.start_time}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="px-2 py-0.5 rounded-full bg-zinc-800">{b.status}</span>
                      </td>
                      <td className="py-3 flex gap-2">
                        <button
                          onClick={() => markAttendance(b.id, 'attended')}
                          className="px-2.5 py-1 rounded bg-emerald-500/15 text-[#00E676] hover:bg-emerald-500/25"
                        >
                          Присутній
                        </button>
                        <button
                          onClick={() => markAttendance(b.id, 'no_show')}
                          className="px-2.5 py-1 rounded bg-amber-500/15 text-amber-400 hover:bg-amber-500/25"
                        >
                          Неявка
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
