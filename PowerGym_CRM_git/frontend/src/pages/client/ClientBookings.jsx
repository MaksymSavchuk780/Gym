import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import ScheduleCalendar from '../../components/ScheduleCalendar';
import { api } from '../../api/axios';

export default function ClientBookings() {
  const [schedule, setSchedule] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [reviewModal, setReviewModal] = useState({
    open: false,
    booking: null,
    rating: 5,
    comment: '',
  });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadData = async () => {
    try {
      const [sRes, bRes] = await Promise.all([
        api.get('/schedule/calendar'),
        api.get('/bookings'),
      ]);
      setSchedule(sRes.data || []);
      setMyBookings(bRes.data || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка завантаження' });
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const bookClass = async (scheduleId) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/bookings', { schedule_id: scheduleId });
      setMsg({ type: 'success', text: res.data.message });
      setSelectedEvent(null);
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Не вдалося забронювати' });
    }
  };

  const cancelBooking = async (bookingId) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.delete(`/bookings/${bookingId}`);
      setMsg({ type: 'success', text: res.data.message });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка скасування' });
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/trainers/reviews', {
        trainer_id: reviewModal.booking.trainer_id,
        schedule_id: reviewModal.booking.schedule_id,
        rating: Number(reviewModal.rating),
        comment: reviewModal.comment,
      });
      setMsg({ type: 'success', text: res.data.message });
      setReviewModal({ open: false, booking: null, rating: 5, comment: '' });
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Не вдалося додати відгук' });
    }
  };

  return (
    <Layout title="Розклад залу та мої записи">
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

        <ScheduleCalendar events={schedule} onEventClick={(ev) => setSelectedEvent(ev)} />

        <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
            Мої бронювання ({myBookings.length})
          </h3>
          {myBookings.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Ви ще не записані на жодне заняття. Натисніть на тренування в календарі вище!
            </p>
          ) : (
            <div className="space-y-2.5">
              {myBookings.map((b) => (
                <div
                  key={b.id}
                  className="bg-[#070B08] border border-emerald-950 rounded-lg px-4 py-3 flex flex-wrap justify-between items-center gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-sm text-white">{b.title}</div>
                    <div className="text-zinc-400">
                      {b.date} · {b.start_time}–{b.end_time} · {b.room_name} · Тренер:{' '}
                      {b.trainer_name}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-zinc-800">{b.status}</span>
                    {b.status === 'booked' && (
                      <button
                        onClick={() => cancelBooking(b.id)}
                        className="px-3 py-1.5 rounded bg-red-500/15 text-red-400 hover:bg-red-500/25"
                      >
                        Скасувати
                      </button>
                    )}
                    {b.status === 'attended' && (
                      <button
                        onClick={() =>
                          setReviewModal({ open: true, booking: b, rating: 5, comment: '' })
                        }
                        className="px-3 py-1.5 rounded bg-amber-500/15 text-amber-400 hover:bg-amber-500/25"
                      >
                        Залишити відгук
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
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
              <div>Вільних місць: {selectedEvent.available_slots} з {selectedEvent.capacity}</div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => bookClass(selectedEvent.id)}
                className="flex-1 bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase py-2.5 rounded-lg"
              >
                Забронювати місце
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

      {reviewModal.open && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={submitReview}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold">
              Відгук про тренера: {reviewModal.booking?.trainer_name}
            </h3>
            <select
              value={reviewModal.rating}
              onChange={(e) => setReviewModal({ ...reviewModal, rating: e.target.value })}
              className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  Оцінка: {n} ★
                </option>
              ))}
            </select>
            <textarea
              rows="3"
              placeholder="Ваш коментар..."
              value={reviewModal.comment}
              onChange={(e) => setReviewModal({ ...reviewModal, comment: e.target.value })}
              className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 bg-emerald-500 text-zinc-950 font-bold text-xs uppercase py-2.5 rounded-lg"
              >
                Надіслати
              </button>
              <button
                type="button"
                onClick={() => setReviewModal({ open: false, booking: null, rating: 5, comment: '' })}
                className="px-4 bg-zinc-800 text-zinc-200 text-xs rounded-lg"
              >
                Закрити
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
