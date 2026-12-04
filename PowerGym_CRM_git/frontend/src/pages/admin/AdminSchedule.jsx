import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import ScheduleCalendar from '../../components/ScheduleCalendar';
import { api } from '../../api/axios';

export default function AdminSchedule() {
  const [events, setEvents] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [zones, setZones] = useState([]);
  const [classTypes, setClassTypes] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [form, setForm] = useState({
    class_type_id: '',
    trainer_id: '',
    room_id: '',
    date: new Date().toISOString().slice(0, 10),
    start_time: '18:00',
    end_time: '19:00',
    capacity: 15,
    is_personal: false,
  });

  const [newZone, setNewZone] = useState({ name: '', capacity: 20 });
  const [newClassType, setNewClassType] = useState({
    name: '',
    default_duration_minutes: 60,
    max_participants: 15,
  });

  const loadAll = async () => {
    try {
      const [sRes, trRes, zRes, ctRes] = await Promise.all([
        api.get('/schedule/calendar'),
        api.get('/trainers'),
        api.get('/gym-zones'),
        api.get('/class-types'),
      ]);
      setEvents(sRes.data || []);
      setTrainers(trRes.data || []);
      setZones(zRes.data || []);
      setClassTypes(ctRes.data || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка завантаження розкладу' });
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateSchedule = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/schedule', {
        ...form,
        class_type_id: form.class_type_id ? Number(form.class_type_id) : null,
        trainer_id: Number(form.trainer_id),
        room_id: Number(form.room_id),
        capacity: Number(form.capacity),
      });
      setMsg({ type: 'success', text: res.data.message });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка створення заняття' });
    }
  };

  const handleCancelSchedule = async (id) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.delete(`/schedule/${id}`);
      setMsg({ type: 'success', text: res.data.message });
      setSelectedEvent(null);
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка скасування' });
    }
  };

  const handleAddZone = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.post('/gym-zones', { name: newZone.name, capacity: Number(newZone.capacity) });
      setNewZone({ name: '', capacity: 20 });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка додавання зони' });
    }
  };

  const handleAddClassType = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.post('/class-types', {
        ...newClassType,
        default_duration_minutes: Number(newClassType.default_duration_minutes),
        max_participants: Number(newClassType.max_participants),
      });
      setNewClassType({ name: '', default_duration_minutes: 60, max_participants: 15 });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка додавання типу заняття' });
    }
  };

  return (
    <Layout title="Розклад, зони та напрямки">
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

        <form
          onSubmit={handleCreateSchedule}
          className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4"
        >
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
            Додати заняття в розклад (з перевіркою конфліктів)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={form.class_type_id}
              onChange={(e) => setForm({ ...form, class_type_id: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
            >
              <option value="">Персональне / Без типу</option>
              {classTypes.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.name}
                </option>
              ))}
            </select>
            <select
              required
              value={form.trainer_id}
              onChange={(e) => setForm({ ...form, trainer_id: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
            >
              <option value="">Тренер *</option>
              {trainers.map((t) => (
                <option key={t.trainer_id} value={t.trainer_id}>
                  {t.first_name} {t.last_name}
                </option>
              ))}
            </select>
            <select
              required
              value={form.room_id}
              onChange={(e) => setForm({ ...form, room_id: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
            >
              <option value="">Зала / Зона *</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} (до {z.capacity})
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              placeholder="Місць"
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <input
              required
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <input
              required
              type="time"
              value={form.start_time}
              onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <input
              required
              type="time"
              value={form.end_time}
              onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase rounded-lg py-2.5"
            >
              Додати в розклад
            </button>
          </div>
        </form>

        <ScheduleCalendar events={events} onEventClick={(ev) => setSelectedEvent(ev)} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleAddZone}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl p-5 space-y-3"
          >
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Додати зону залу
            </h4>
            <div className="flex gap-2">
              <input
                required
                placeholder="Назва зони"
                value={newZone.name}
                onChange={(e) => setNewZone({ ...newZone, name: e.target.value })}
                className="flex-1 bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                min="1"
                value={newZone.capacity}
                onChange={(e) => setNewZone({ ...newZone, capacity: e.target.value })}
                className="w-24 bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <button className="bg-zinc-800 hover:bg-emerald-500 hover:text-zinc-950 px-4 rounded text-xs font-bold">
                + Зона
              </button>
            </div>
          </form>

          <form
            onSubmit={handleAddClassType}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl p-5 space-y-3"
          >
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Додати тип групового заняття
            </h4>
            <div className="flex gap-2">
              <input
                required
                placeholder="Назва напрямку"
                value={newClassType.name}
                onChange={(e) => setNewClassType({ ...newClassType, name: e.target.value })}
                className="flex-1 bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                min="1"
                placeholder="Місць"
                value={newClassType.max_participants}
                onChange={(e) =>
                  setNewClassType({ ...newClassType, max_participants: e.target.value })
                }
                className="w-24 bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <button className="bg-zinc-800 hover:bg-emerald-500 hover:text-zinc-950 px-4 rounded text-xs font-bold">
                + Тип
              </button>
            </div>
          </form>
        </div>
      </div>

      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold">{selectedEvent.title}</h3>
            <div className="text-xs text-zinc-300 space-y-1 bg-[#070B08] border border-emerald-950 rounded p-4">
              <div>Дата: {selectedEvent.date} ({selectedEvent.day_of_week})</div>
              <div>Час: {selectedEvent.start_time}–{selectedEvent.end_time}</div>
              <div>Тренер: {selectedEvent.trainer_name}</div>
              <div>Зона: {selectedEvent.room_name}</div>
              <div>Записано: {selectedEvent.booked_count} / {selectedEvent.capacity}</div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleCancelSchedule(selectedEvent.id)}
                className="flex-1 bg-red-500/20 hover:bg-red-500 hover:text-white border border-red-500/40 text-red-400 font-bold text-xs uppercase py-2.5 rounded-lg"
              >
                Скасувати заняття
              </button>
              <button
                onClick={() => setSelectedEvent(null)}
                className="px-4 bg-zinc-800 text-zinc-200 text-xs rounded-lg"
              >
                Закрити
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
