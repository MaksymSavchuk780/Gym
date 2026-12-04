import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import ScheduleCalendar from '../components/ScheduleCalendar';

const TYPE_LABELS = {
  unlimited: 'Безліміт',
  limited_visits: 'Пакет візитів',
  group_only: 'Групові заняття',
  personal_training: 'Персональні',
};

export default function HomePage() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [tariffs, setTariffs] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [zones, setZones] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedEvent, setSelectedEvent] = useState(null);
  const [reviewsModal, setReviewsModal] = useState({ open: false, trainer: null, items: [], loading: false });

  useEffect(() => {
    const loadPublicData = async () => {
      setLoading(true);
      try {
        const [tRes, trRes, sRes, zRes, eqRes] = await Promise.all([
          api.get('/membership-types'),
          api.get('/trainers'),
          api.get('/schedule/calendar'),
          api.get('/gym-zones'),
          api.get('/equipment'),
        ]);
        setTariffs(tRes.data || []);
        setTrainers(trRes.data || []);
        setSchedule(sRes.data || []);
        setZones(zRes.data || []);
        setEquipment((eqRes.data || []).filter((item) => item.status === 'working'));
      } catch {
        // Keep page usable even if partial fetch fails
      } finally {
        setLoading(false);
      }
    };
    loadPublicData();
  }, []);

  const cabinetPath =
    user?.role === 'admin' || user?.role === 'manager'
      ? '/admin'
      : user?.role === 'trainer'
      ? '/trainer'
      : '/client';

  const openReviews = async (trainer) => {
    setReviewsModal({ open: true, trainer, items: [], loading: true });
    try {
      const res = await api.get('/trainers/reviews', { params: { trainer_id: trainer.trainer_id } });
      setReviewsModal({ open: true, trainer, items: res.data || [], loading: false });
    } catch {
      setReviewsModal({ open: true, trainer, items: [], loading: false });
    }
  };

  const handleBookCTA = () => {
    if (!isAuthenticated) {
      navigate('/register');
      return;
    }
    if (user?.role === 'client') {
      navigate('/client/bookings');
    } else {
      navigate(cabinetPath);
    }
  };

  return (
    <div className="min-h-screen w-full bg-zinc-950 text-white">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-zinc-950/90 backdrop-blur border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="text-xl sm:text-2xl font-black uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-green-500"
          >
            PowerGym
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-zinc-300">
            <a href="#tariffs" className="hover:text-emerald-400 transition-colors">
              Тарифи
            </a>
            <a href="#schedule" className="hover:text-emerald-400 transition-colors">
              Розклад
            </a>
            <a href="#trainers" className="hover:text-emerald-400 transition-colors">
              Тренери
            </a>
            <a href="#zones" className="hover:text-emerald-400 transition-colors">
              Зони та зал
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to={cabinetPath}
                className="bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold text-xs sm:text-sm px-4 py-2 rounded-lg transition-colors"
              >
                Мій кабінет
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-zinc-300 hover:text-white border border-zinc-800 hover:border-zinc-700 text-xs sm:text-sm font-medium px-3.5 py-2 rounded-lg transition-colors"
                >
                  Увійти
                </Link>
                <Link
                  to="/register"
                  className="bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold text-xs sm:text-sm px-4 py-2 rounded-lg transition-colors"
                >
                  Стати клієнтом
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-zinc-800 bg-gradient-to-b from-zinc-900 via-zinc-950 to-zinc-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              Відкрито щодня з 07:00 до 22:00
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight">
              Твоя сила, режим і{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-green-500">
                реальний прогрес
              </span>
            </h1>
            <p className="text-zinc-400 text-base sm:text-lg max-w-2xl leading-relaxed">
              Сучасний фітнес-клуб з чотирма спеціалізованими зонами, професійними тренерами,
              онлайн-бронюванням групових занять і персональними програмами тренувань.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="#tariffs"
                className="bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold uppercase tracking-wide text-xs sm:text-sm px-6 py-3.5 rounded-lg transition-colors shadow-lg shadow-emerald-500/15"
              >
                Обрати абонемент
              </a>
              <a
                href="#schedule"
                className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-semibold text-xs sm:text-sm px-6 py-3.5 rounded-lg transition-colors"
              >
                Переглянути розклад
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-5">
              <div className="text-3xl font-black text-emerald-400">{zones.length || 4}</div>
              <div className="text-xs uppercase tracking-wider text-zinc-400 mt-1">
                Тренувальні зони
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-5">
              <div className="text-3xl font-black text-emerald-400">{trainers.length || 3}+</div>
              <div className="text-xs uppercase tracking-wider text-zinc-400 mt-1">
                Сертифіковані тренери
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-5">
              <div className="text-3xl font-black text-emerald-400">{schedule.length}</div>
              <div className="text-xs uppercase tracking-wider text-zinc-400 mt-1">
                Занять у розкладі
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-5">
              <div className="text-3xl font-black text-emerald-400">07–22</div>
              <div className="text-xs uppercase tracking-wider text-zinc-400 mt-1">
                Графік без вихідних
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tariffs Section */}
      <section id="tariffs" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              Клубні картки
            </span>
            <h2 className="text-2xl sm:text-3xl font-black mt-1">Абонементи та тарифи</h2>
          </div>
          <p className="text-sm text-zinc-400">
            Прозорі умови, заморозка до 14 днів та миттєве оформлення в кабінеті.
          </p>
        </div>

        {loading ? (
          <div className="text-zinc-500 text-sm py-8">Завантаження тарифів...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {tariffs.map((t) => (
              <div
                key={t.id}
                className="bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 rounded-xl p-6 flex flex-col justify-between transition-colors"
              >
                <div>
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    {TYPE_LABELS[t.type] || t.type}
                  </span>
                  <h3 className="text-xl font-bold mt-4">{t.name}</h3>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-white">{t.price}</span>
                    <span className="text-sm text-zinc-400">грн</span>
                  </div>
                  <div className="mt-3 text-xs text-zinc-400 space-y-1">
                    <div>Термін дії: {t.duration_days} днів</div>
                    <div>
                      Ліміт занять:{' '}
                      {t.visit_limit ? `${t.visit_limit} візитів` : 'Безлімітний доступ'}
                    </div>
                  </div>
                  {t.description && (
                    <p className="text-xs text-zinc-400 mt-4 leading-relaxed">{t.description}</p>
                  )}
                </div>

                <button
                  onClick={() =>
                    isAuthenticated && user?.role === 'client'
                      ? navigate('/client')
                      : navigate('/register')
                  }
                  className="mt-6 w-full bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold text-xs uppercase tracking-wider py-2.5 rounded-lg transition-colors"
                >
                  {isAuthenticated && user?.role === 'client' ? 'Оформити в кабінеті' : 'Придбати картку'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Public Schedule Section */}
      <section id="schedule" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-zinc-800/80">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              Групові та персональні
            </span>
            <h2 className="text-2xl sm:text-3xl font-black mt-1">Актуальний розклад тижня</h2>
          </div>
          <p className="text-sm text-zinc-400">
            Натисніть на будь-яке заняття, щоб переглянути деталі та записатися.
          </p>
        </div>

        <ScheduleCalendar events={schedule} onEventClick={(ev) => setSelectedEvent(ev)} />
      </section>

      {/* Trainers Section */}
      <section id="trainers" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-zinc-800/80">
        <div className="mb-8">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
            Команда клубу
          </span>
          <h2 className="text-2xl sm:text-3xl font-black mt-1">Наші тренери</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {trainers.map((tr) => (
            <div
              key={tr.trainer_id}
              className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold">
                      {tr.first_name} {tr.last_name}
                    </h3>
                    <p className="text-xs text-emerald-400 font-medium mt-0.5">
                      {tr.specialization}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-amber-400">
                      {tr.average_rating ? `★ ${tr.average_rating}` : 'Новий'}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {tr.reviews_count} відгуків
                    </div>
                  </div>
                </div>

                <div className="text-xs text-zinc-400 mt-3">
                  Досвід: <span className="text-zinc-200 font-semibold">{tr.experience_years} років</span>
                </div>
                {tr.bio && (
                  <p className="text-sm text-zinc-400 mt-3 leading-relaxed">{tr.bio}</p>
                )}
              </div>

              <button
                onClick={() => openReviews(tr)}
                className="mt-5 w-full bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-semibold py-2.5 rounded-lg transition-colors"
              >
                Переглянути відгуки
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Gym Zones & Equipment */}
      <section id="zones" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-zinc-800/80">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
            <h3 className="text-xl font-bold mb-4">Тренувальні зони клубу</h3>
            <div className="space-y-3">
              {zones.map((z) => (
                <div
                  key={z.id}
                  className="bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 flex items-center justify-between"
                >
                  <span className="font-medium text-sm">{z.name}</span>
                  <span className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                    до {z.capacity} осіб
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
            <h3 className="text-xl font-bold mb-4">Сучасне обладнання</h3>
            <div className="space-y-3">
              {equipment.slice(0, 6).map((eq) => (
                <div
                  key={eq.id}
                  className="bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-medium text-sm">{eq.name}</div>
                    <div className="text-xs text-zinc-500">
                      {eq.category_name} · {eq.location_zone || 'Основна зала'}
                    </div>
                  </div>
                  <span className="text-[11px] text-emerald-400 font-semibold">Готове до роботи</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-800 bg-zinc-900/50 py-10 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-zinc-500">
          <div>
            <span className="text-white font-bold">PowerGym CRM</span> · м. Київ, вул. Спортивна, 10 · +380 (50) 111-22-33
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-zinc-300">
              Вхід для клієнтів і персоналу
            </Link>
            <Link to="/ui-kit" className="hover:text-zinc-300">
              UI-Kit
            </Link>
          </div>
        </div>
      </footer>

      {/* Schedule Event Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold">{selectedEvent.title}</h3>
                <p className="text-xs text-emerald-400 mt-1">
                  {selectedEvent.day_of_week}, {selectedEvent.date} · {selectedEvent.start_time}–{selectedEvent.end_time}
                </p>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="text-zinc-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            <div className="text-sm text-zinc-300 space-y-1.5 bg-zinc-950 border border-zinc-800 rounded-lg p-4">
              <div>Тренер: {selectedEvent.trainer_name}</div>
              <div>Зона: {selectedEvent.room_name}</div>
              <div>
                Вільних місць: {selectedEvent.available_slots} з {selectedEvent.capacity}
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleBookCTA}
                className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold text-xs uppercase py-2.5 rounded-lg"
              >
                Записатися на заняття
              </button>
              <button
                onClick={() => setSelectedEvent(null)}
                className="px-4 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold rounded-lg"
              >
                Закрити
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Trainer Reviews Modal */}
      {reviewsModal.open && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Відгуки: {reviewsModal.trainer?.first_name} {reviewsModal.trainer?.last_name}
              </h3>
              <button
                onClick={() => setReviewsModal({ open: false, trainer: null, items: [], loading: false })}
                className="text-zinc-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            {reviewsModal.loading ? (
              <p className="text-sm text-zinc-400">Завантаження відгуків...</p>
            ) : reviewsModal.items.length === 0 ? (
              <p className="text-sm text-zinc-500 py-4">
                Поки що немає відгуків. Станьте першим після тренування!
              </p>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {reviewsModal.items.map((r) => (
                  <div key={r.id} className="bg-zinc-950 border border-zinc-800 rounded-lg p-3.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-zinc-200">{r.author || 'Клієнт'}</span>
                      <span className="text-amber-400 font-bold">★ {r.rating}/5</span>
                    </div>
                    {r.comment && <p className="text-xs text-zinc-400 mt-1.5">{r.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
