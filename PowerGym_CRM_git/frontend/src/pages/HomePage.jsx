import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import ScheduleCalendar from '../components/ScheduleCalendar';
import heroImg from '../assets/gym-hero.jpg';
import zonesImg from '../assets/gym-zones.jpg';
import recoveryImg from '../assets/gym-recovery.jpg';

const TYPE_LABELS = {
  unlimited: 'Безліміт',
  limited_visits: 'Пакет візитів',
  group_only: 'Групові заняття',
  personal_training: 'Персональні',
};

const MARQUEE_ITEMS = [
  'OLYMPIC LIFTING',
  'CROSSFIT',
  'BOXING & CARDIO',
  'RECOVERY STUDIO',
  'PERSONAL COACHING',
  'POWERGYM CLUB',
];

export default function HomePage() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [tariffs, setTariffs] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [zones, setZones] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scheduleFilter, setScheduleFilter] = useState('ALL');

  const [selectedEvent, setSelectedEvent] = useState(null);
  const [reviewsModal, setReviewsModal] = useState({
    open: false,
    trainer: null,
    items: [],
    loading: false,
  });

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
        // Keep public page resilient
      } finally {
        setLoading(false);
      }
    };
    loadPublicData();
  }, []);

  const scheduleCategories = useMemo(() => {
    const titles = Array.from(new Set(schedule.map((item) => item.title).filter(Boolean)));
    return ['ALL', ...titles];
  }, [schedule]);

  const filteredSchedule = useMemo(() => {
    if (scheduleFilter === 'ALL') return schedule;
    return schedule.filter((item) => item.title === scheduleFilter);
  }, [schedule, scheduleFilter]);

  const cabinetPath =
    user?.role === 'admin' || user?.role === 'manager'
      ? '/admin'
      : user?.role === 'trainer'
      ? '/trainer'
      : '/client';

  const openReviews = async (trainer) => {
    setReviewsModal({ open: true, trainer, items: [], loading: true });
    try {
      const res = await api.get('/trainers/reviews', {
        params: { trainer_id: trainer.trainer_id },
      });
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
    <div className="min-h-screen w-full bg-[#070B08] text-white">
      {/* Floating Glass Navbar */}
      <header className="sticky top-0 z-40 bg-[#070B08]/85 backdrop-blur-xl border-b border-emerald-950/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center gap-2.5 group">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00E676] shadow-[0_0_12px_#00E676]" />
              <span className="font-display text-2xl font-bold uppercase tracking-wider text-white group-hover:text-emerald-400 transition-colors">
                PowerGym
              </span>
            </Link>
            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-widest bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
              Відкрито · 07:00–22:00
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold uppercase tracking-widest text-zinc-300">
            <a href="#spaces" className="hover:text-[#00E676] transition-colors">
              Простір
            </a>
            <a href="#schedule" className="hover:text-[#00E676] transition-colors">
              Розклад
            </a>
            <a href="#tariffs" className="hover:text-[#00E676] transition-colors">
              Абонементи
            </a>
            <a href="#trainers" className="hover:text-[#00E676] transition-colors">
              Тренери
            </a>
            <a href="#club" className="hover:text-[#00E676] transition-colors">
              Контакти
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to={cabinetPath}
                className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider px-5 py-2.5 rounded-lg transition-all shadow-emeraldGlow"
              >
                Мій кабінет
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-zinc-200 hover:text-white border border-emerald-900/70 hover:border-emerald-500/50 text-xs font-semibold uppercase tracking-wider px-4 py-2.5 rounded-lg transition-colors"
                >
                  Увійти
                </Link>
                <Link
                  to="/register"
                  className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider px-5 py-2.5 rounded-lg transition-all shadow-emeraldGlow"
                >
                  Стати клієнтом
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Full-Bleed Architectural Hero */}
      <section className="relative min-h-[86vh] flex items-end border-b border-emerald-950/70 overflow-hidden">
        <img
          src={heroImg}
          alt="PowerGym інтер'єр залу"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070B08] via-[#070B08]/80 to-[#070B08]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070B08] via-transparent to-[#070B08]/40" />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-24 pb-12 md:pb-16">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-[0.2em] bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 backdrop-blur-md">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00E676] animate-pulse" />
              Атлетичний клуб нового покоління
            </div>

            <h1 className="font-display text-5xl sm:text-7xl lg:text-8xl font-bold uppercase tracking-tight leading-[0.95]">
              ТІЛО. СИЛА.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00E676] via-emerald-400 to-teal-300">
                ДИСЦИПЛІНА.
              </span>
            </h1>

            <p className="text-zinc-300 text-base sm:text-lg max-w-xl leading-relaxed">
              Індустріальний простір для силового тренінгу, CrossFit і відновлення в оточенні
              архітектурного світла, олімпійських стійок та персонального коучингу.
            </p>

            <div className="flex flex-wrap gap-3.5 pt-2">
              <a
                href="#tariffs"
                className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-extrabold uppercase tracking-wider text-xs sm:text-sm px-7 py-4 rounded-xl transition-all shadow-emeraldGlow"
              >
                Обрати абонемент
              </a>
              <a
                href="#schedule"
                className="glass-panel hover:border-emerald-400/60 border border-emerald-800/70 text-white font-bold uppercase tracking-wider text-xs sm:text-sm px-7 py-4 rounded-xl transition-all"
              >
                Переглянути розклад
              </a>
            </div>
          </div>

          {/* Floating Glass Stats Strip */}
          <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            <div className="glass-panel border border-emerald-900/60 rounded-xl p-4 sm:p-5">
              <div className="font-display text-3xl sm:text-4xl font-bold text-[#00E676]">
                {zones.length || 4}
              </div>
              <div className="text-[11px] uppercase tracking-widest text-zinc-400 mt-1">
                Спеціалізовані зони
              </div>
            </div>
            <div className="glass-panel border border-emerald-900/60 rounded-xl p-4 sm:p-5">
              <div className="font-display text-3xl sm:text-4xl font-bold text-[#00E676]">
                {trainers.length || 3}+
              </div>
              <div className="text-[11px] uppercase tracking-widest text-zinc-400 mt-1">
                Експертні тренери
              </div>
            </div>
            <div className="glass-panel border border-emerald-900/60 rounded-xl p-4 sm:p-5">
              <div className="font-display text-3xl sm:text-4xl font-bold text-[#00E676]">
                {schedule.length}
              </div>
              <div className="text-[11px] uppercase tracking-widest text-zinc-400 mt-1">
                Групових сесій тижня
              </div>
            </div>
            <div className="glass-panel border border-emerald-900/60 rounded-xl p-4 sm:p-5">
              <div className="font-display text-3xl sm:text-4xl font-bold text-[#00E676]">
                07–22
              </div>
              <div className="text-[11px] uppercase tracking-widest text-zinc-400 mt-1">
                Щодня без вихідних
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Kinetic Marquee Banner */}
      <div className="border-b border-emerald-950/90 bg-[#0A110C] py-3.5 overflow-hidden select-none">
        <div className="animate-marquee">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <div key={idx} className="flex items-center">
              <span
                className={`font-display text-xl sm:text-2xl font-bold tracking-[0.18em] px-6 ${
                  idx % 2 === 0 ? 'text-emerald-400' : 'text-outline-emerald'
                }`}
              >
                {item}
              </span>
              <span className="text-emerald-700 text-sm">//</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bento Spaces & Equipment Showcase */}
      <section id="spaces" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">
              Архітектура клубу
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-tight mt-1">
              Зони сили та відновлення
            </h2>
          </div>
          <p className="text-sm text-zinc-400 max-w-md">
            Від олімпійських помостів і кардіо-ергометрів до біофільної студії йоги та мобільності.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Featured Photo Card 1 */}
          <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-emerald-900/50 group min-h-[340px]">
            <img
              src={zonesImg}
              alt="Функціональна зона CrossFit"
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070B08] via-[#070B08]/35 to-transparent" />
            <div className="relative z-10 h-full flex flex-col justify-end p-6 sm:p-8">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#00E676]">
                Силовий та функціональний поверх
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase mt-1">
                CrossFit, Олімпійські стійки & Concept2
              </h3>
              <p className="text-xs sm:text-sm text-zinc-300 mt-2 max-w-lg">
                Професійний інвентар для силового прогресу, спринтерський трек і високоінтенсивні
                воркаути під керівництвом тренерів.
              </p>
            </div>
          </div>

          {/* Featured Photo Card 2 */}
          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-emerald-900/50 group min-h-[340px]">
            <img
              src={recoveryImg}
              alt="Студія відновлення та йоги"
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070B08] via-[#070B08]/35 to-transparent" />
            <div className="relative z-10 h-full flex flex-col justify-end p-6 sm:p-8">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#00E676]">
                Biophilic Studio
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase mt-1">
                Йога, Пілатес & Мобільність
              </h3>
              <p className="text-xs sm:text-sm text-zinc-300 mt-2">
                Природні фактури, жива зелень та спокійне освітлення для глибокого відновлення після
                важких навантажень.
              </p>
            </div>
          </div>

          {/* Bento Live Zones List */}
          <div className="lg:col-span-6 bg-[#0C130E] border border-emerald-950/90 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold uppercase tracking-wide">
                Локації та місткість
              </h3>
              <span className="text-xs text-emerald-400 font-semibold">{zones.length} зони</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {zones.map((z) => (
                <div
                  key={z.id}
                  className="bg-[#070B08] border border-emerald-950 hover:border-emerald-500/40 rounded-xl p-4 flex items-center justify-between transition-colors"
                >
                  <span className="text-sm font-semibold text-zinc-100">{z.name}</span>
                  <span className="text-[11px] font-bold text-[#00E676] bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-full shrink-0">
                    до {z.capacity}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Bento Live Working Equipment */}
          <div className="lg:col-span-6 bg-[#0C130E] border border-emerald-950/90 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold uppercase tracking-wide">
                Обладнання клубу
              </h3>
              <span className="text-xs text-[#00E676] font-semibold">
                {equipment.length} одиниць у строю
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {equipment.slice(0, 6).map((eq) => (
                <div
                  key={eq.id}
                  className="bg-[#070B08] border border-emerald-950 rounded-xl p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-100 truncate">{eq.name}</div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {eq.category_name} · {eq.location_zone || 'Зал'}
                    </div>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-[#00E676] shrink-0 shadow-[0_0_8px_#00E676]" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Filterable Schedule */}
      <section
        id="schedule"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-emerald-950/70"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">
              Інтерактивна матриця занять
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-tight mt-1">
              Розклад тижня
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {scheduleCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => setScheduleFilter(cat)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                  scheduleFilter === cat
                    ? 'bg-[#00E676] text-zinc-950 shadow-emeraldGlow'
                    : 'bg-[#0C130E] text-zinc-300 border border-emerald-950 hover:border-emerald-500/40'
                }`}
              >
                {cat === 'ALL' ? 'Усі напрямки' : cat}
              </button>
            ))}
          </div>
        </div>

        <ScheduleCalendar events={filteredSchedule} onEventClick={(ev) => setSelectedEvent(ev)} />
      </section>

      {/* Transparent Pricing Cards */}
      <section
        id="tariffs"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-emerald-950/70"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">
              Прозоре членство
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-tight mt-1">
              Клубні картки
            </h2>
          </div>
          <p className="text-sm text-zinc-400">
            Фіксована ціна без прихованих платежів, заморозка до 14 днів і миттєва активація.
          </p>
        </div>

        {loading ? (
          <div className="text-zinc-500 text-sm py-8">Завантаження тарифів...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {tariffs.map((t) => {
              const isFeatured = t.type === 'unlimited';
              return (
                <div
                  key={t.id}
                  className={`rounded-2xl p-6 flex flex-col justify-between transition-all ${
                    isFeatured
                      ? 'bg-gradient-to-b from-emerald-950/80 via-[#0E1912] to-[#080E0A] border border-emerald-400/60 shadow-emeraldSoft'
                      : 'bg-[#0C130E] border border-emerald-950 hover:border-emerald-500/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                        {TYPE_LABELS[t.type] || t.type}
                      </span>
                      {isFeatured && (
                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-zinc-950 bg-[#00E676] px-2.5 py-0.5 rounded-full">
                          Топ вибір
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-2xl font-bold uppercase mt-5">{t.name}</h3>
                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span className="font-display text-4xl font-bold text-white">{t.price}</span>
                      <span className="text-xs uppercase tracking-wider text-zinc-400">грн</span>
                    </div>

                    <div className="mt-4 pt-4 border-t border-emerald-950/90 text-xs text-zinc-300 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Термін дії</span>
                        <span className="font-semibold">{t.duration_days} днів</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Відвідування</span>
                        <span className="font-semibold text-emerald-400">
                          {t.visit_limit ? `${t.visit_limit} візитів` : 'Безлімітно'}
                        </span>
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
                    className={`mt-6 w-full font-extrabold text-xs uppercase tracking-wider py-3 rounded-xl transition-all ${
                      isFeatured
                        ? 'bg-[#00E676] hover:bg-emerald-400 text-zinc-950 shadow-emeraldGlow'
                        : 'bg-[#070B08] hover:bg-emerald-500 hover:text-zinc-950 text-white border border-emerald-800/70'
                    }`}
                  >
                    {isAuthenticated && user?.role === 'client'
                      ? 'Оформити в кабінеті'
                      : 'Обрати картку'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Coaching Team */}
      <section
        id="trainers"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-emerald-950/70"
      >
        <div className="mb-10">
          <span className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">
            Професійна команда
          </span>
          <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-tight mt-1">
            Тренерський склад
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {trainers.map((tr) => (
            <div
              key={tr.trainer_id}
              className="bg-[#0C130E] border border-emerald-950 hover:border-emerald-500/45 rounded-2xl p-6 flex flex-col justify-between transition-all"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-2xl font-bold uppercase">
                      {tr.first_name} {tr.last_name}
                    </h3>
                    <p className="text-xs font-semibold text-[#00E676] mt-1">{tr.specialization}</p>
                  </div>
                  <div className="text-right shrink-0 bg-[#070B08] border border-emerald-950 rounded-lg px-2.5 py-1.5">
                    <div className="text-xs font-bold text-amber-400">
                      {tr.average_rating ? `★ ${tr.average_rating}` : 'PRO'}
                    </div>
                    <div className="text-[10px] text-zinc-500">{tr.reviews_count} відгуків</div>
                  </div>
                </div>

                <div className="mt-4 inline-block text-[11px] uppercase tracking-wider px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-300">
                  Досвід: {tr.experience_years} років
                </div>

                {tr.bio && <p className="text-sm text-zinc-400 mt-4 leading-relaxed">{tr.bio}</p>}
              </div>

              <button
                onClick={() => openReviews(tr)}
                className="mt-6 w-full bg-[#070B08] hover:bg-emerald-950/60 border border-emerald-900/70 text-zinc-200 text-xs font-bold uppercase tracking-wider py-2.5 rounded-xl transition-colors"
              >
                Відгуки клієнтів
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Location & Footer */}
      <footer id="club" className="border-t border-emerald-950 bg-[#050806] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00E676]" />
              <span className="font-display text-2xl font-bold uppercase tracking-wider">
                PowerGym
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-3 leading-relaxed max-w-xs">
              Сучасний фітнес-простір та інтегрована CRM-платформа для керування тренуваннями,
              абонементами й прогресом.
            </p>
          </div>

          <div className="text-xs text-zinc-400 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-400 mb-2">
              Локація та графік
            </div>
            <div>м. Київ, вул. Спортивна, 10</div>
            <div>Пн–Нд: 07:00 – 22:00</div>
            <div>+380 (50) 111-22-33</div>
          </div>

          <div className="text-xs text-zinc-400 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-400 mb-2">
              Доступи
            </div>
            <div className="flex flex-col gap-1.5">
              <Link to="/login" className="hover:text-white transition-colors">
                Вхід у кабінет (Клієнт / Тренер / Адмін)
              </Link>
              <Link to="/register" className="hover:text-white transition-colors">
                Реєстрація нового акаунта
              </Link>
              <Link to="/ui-kit" className="hover:text-white transition-colors">
                Дизайн-система (UI-Kit)
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Schedule Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel border border-emerald-500/40 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-emeraldSoft">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#00E676]">
                  {selectedEvent.day_of_week} · {selectedEvent.date}
                </span>
                <h3 className="font-display text-2xl font-bold uppercase mt-1">
                  {selectedEvent.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="text-zinc-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            <div className="text-sm text-zinc-300 space-y-2 bg-[#070B08] border border-emerald-950 rounded-xl p-4">
              <div className="flex justify-between">
                <span className="text-zinc-500">Час</span>
                <span>
                  {selectedEvent.start_time}–{selectedEvent.end_time}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Тренер</span>
                <span>{selectedEvent.trainer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Локація</span>
                <span>{selectedEvent.room_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Вільних місць</span>
                <span className="text-[#00E676] font-bold">
                  {selectedEvent.available_slots} / {selectedEvent.capacity}
                </span>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleBookCTA}
                className="flex-1 bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider py-3 rounded-xl"
              >
                Записатися на заняття
              </button>
              <button
                onClick={() => setSelectedEvent(null)}
                className="px-4 bg-[#070B08] border border-emerald-900 text-zinc-300 text-xs font-semibold rounded-xl"
              >
                Закрити
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reviews Modal */}
      {reviewsModal.open && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel border border-emerald-500/40 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold uppercase">
                Відгуки: {reviewsModal.trainer?.first_name} {reviewsModal.trainer?.last_name}
              </h3>
              <button
                onClick={() =>
                  setReviewsModal({ open: false, trainer: null, items: [], loading: false })
                }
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
                  <div key={r.id} className="bg-[#070B08] border border-emerald-950 rounded-xl p-4">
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
