import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import { api } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

export default function ClientDashboard() {
  const { updateUser } = useAuth();
  const [me, setMe] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [tariffs, setTariffs] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [profile, setProfile] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    height_cm: '',
    weight_kg: '',
    goal: '',
  });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadData = async () => {
    try {
      const [meRes, tRes] = await Promise.all([api.get('/auth/me'), api.get('/membership-types')]);
      setMe(meRes.data);
      setTariffs(tRes.data || []);
      const cp = meRes.data.client_profile || {};
      setProfile({
        first_name: meRes.data.first_name || '',
        last_name: meRes.data.last_name || '',
        phone: meRes.data.phone || '',
        height_cm: cp.height_cm ?? '',
        weight_kg: cp.weight_kg ?? '',
        goal: cp.goal || '',
      });
      if (meRes.data.client_id) {
        const mRes = await api.get(`/clients/${meRes.data.client_id}/memberships`);
        setMemberships(mRes.data || []);
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка завантаження кабінету' });
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.put('/auth/me', {
        ...profile,
        height_cm: profile.height_cm ? Number(profile.height_cm) : null,
        weight_kg: profile.weight_kg ? Number(profile.weight_kg) : null,
      });
      updateUser({
        first_name: res.data.first_name,
        last_name: res.data.last_name,
      });
      setMsg({ type: 'success', text: 'Профіль оновлено' });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка збереження профілю' });
    }
  };

  const buyMembership = async (tariffId) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/memberships', {
        membership_type_id: tariffId,
        payment_method: paymentMethod,
      });
      setMsg({
        type: 'success',
        text: `${res.data.message}. Чек: ${res.data.invoice_number}`,
      });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Не вдалося оформити абонемент' });
    }
  };

  const activeMembership = memberships.find((m) => m.status === 'active' || m.status === 'frozen');

  return (
    <Layout title="Особистий кабінет">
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Active Membership */}
          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
              Мій поточний абонемент
            </h3>
            {activeMembership ? (
              <div className="bg-[#070B08] border border-emerald-500/30 rounded-xl p-5 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-lg font-bold">{activeMembership.membership_type_name}</span>
                  <span className="px-2.5 py-0.5 text-xs rounded-full bg-emerald-500/15 text-[#00E676]">
                    {activeMembership.status}
                  </span>
                </div>
                <div className="text-xs text-zinc-400">
                  Період дії: {activeMembership.start_date} — {activeMembership.end_date}
                </div>
                <div className="text-sm font-semibold text-zinc-200">
                  Залишилось занять:{' '}
                  <span className="text-[#00E676]">
                    {activeMembership.visits_left ?? 'Безліміт'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-[#070B08] border border-emerald-950 rounded-xl p-5 text-sm text-zinc-400">
                У вас зараз немає активного абонемента. Оберіть тариф нижче, щоб почати тренування!
              </div>
            )}

            {memberships.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="text-xs text-zinc-500 uppercase">Історія абонементів</div>
                {memberships.map((m) => (
                  <div
                    key={m.id}
                    className="bg-[#070B08] border border-emerald-950 rounded-lg px-3.5 py-2 text-xs flex justify-between"
                  >
                    <span>
                      {m.membership_type_name} ({m.start_date} — {m.end_date})
                    </span>
                    <span className="text-zinc-400">{m.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Profile Form */}
          <form
            onSubmit={saveProfile}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4"
          >
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-200">
              Персональні дані та параметри
            </h3>
            <div className="text-xs text-zinc-500">{me?.email}</div>
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="Ім'я"
                value={profile.first_name}
                onChange={(e) => setProfile({ ...profile, first_name: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <input
                placeholder="Прізвище"
                value={profile.last_name}
                onChange={(e) => setProfile({ ...profile, last_name: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <input
                placeholder="Телефон"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <select
                value={profile.goal}
                onChange={(e) => setProfile({ ...profile, goal: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
              >
                <option value="">Ціль тренувань...</option>
                <option value="weight_loss">Схуднення</option>
                <option value="muscle_gain">Набір маси</option>
                <option value="endurance">Витривалість</option>
                <option value="general_fitness">Загальний фітнес</option>
                <option value="rehab">Реабілітація</option>
              </select>
              <input
                type="number"
                placeholder="Зріст (см)"
                value={profile.height_cm}
                onChange={(e) => setProfile({ ...profile, height_cm: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <input
                type="number"
                step="0.1"
                placeholder="Вага (кг)"
                value={profile.weight_kg}
                onChange={(e) => setProfile({ ...profile, weight_kg: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase px-5 py-2.5 rounded-lg"
            >
              Зберегти профіль
            </button>
          </form>
        </div>

        {/* Buy Membership */}
        {!activeMembership && (
          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
                Придбати абонемент онлайн
              </h3>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-1.5 text-xs text-zinc-200"
              >
                <option value="card">Оплата карткою</option>
                <option value="online">Онлайн-переказ</option>
                <option value="cash">На рецепції</option>
              </select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {tariffs.map((t) => (
                <div
                  key={t.id}
                  className="bg-[#070B08] border border-emerald-950 rounded-xl p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="font-bold text-sm">{t.name}</div>
                    <div className="text-2xl font-black text-[#00E676] mt-1">{t.price} грн</div>
                    <div className="text-xs text-zinc-400 mt-1">
                      {t.duration_days} днів · {t.visit_limit ? `${t.visit_limit} візитів` : 'безліміт'}
                    </div>
                  </div>
                  <button
                    onClick={() => buyMembership(t.id)}
                    className="mt-4 w-full bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase py-2 rounded-lg"
                  >
                    Купити
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
