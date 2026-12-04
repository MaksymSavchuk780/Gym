import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import { api } from '../../api/axios';

export default function TrainerClients() {
  const [myClients, setMyClients] = useState([]);
  const [allClients, setAllClients] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [assignForm, setAssignForm] = useState({
    client_id: '',
    program_id: '',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 28 * 86400000).toISOString().slice(0, 10),
  });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadData = async () => {
    try {
      const meRes = await api.get('/auth/me');
      const [allC, progRes, cpRes] = await Promise.all([
        api.get('/users/clients'),
        api.get('/training-programs'),
        api.get('/client-programs'),
      ]);
      setAllClients(allC.data || []);
      setPrograms(progRes.data || []);
      setAssignments(cpRes.data || []);

      if (meRes.data.trainer_profile) {
        const myRes = await api.get(`/trainers/${meRes.data.trainer_profile.id}/clients`);
        setMyClients(myRes.data || []);
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка завантаження' });
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAssign = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/client-programs', {
        client_id: Number(assignForm.client_id),
        program_id: Number(assignForm.program_id),
        start_date: assignForm.start_date,
        end_date: assignForm.end_date,
      });
      setMsg({ type: 'success', text: res.data.message });
      loadData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка призначення програми' });
    }
  };

  return (
    <Layout title="Мої клієнти та призначення програм">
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
          onSubmit={handleAssign}
          className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4"
        >
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
            Призначити програму тренувань клієнту
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              required
              value={assignForm.client_id}
              onChange={(e) => setAssignForm({ ...assignForm, client_id: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
            >
              <option value="">Оберіть клієнта *</option>
              {allClients.map((c) => (
                <option key={c.client_id} value={c.client_id}>
                  {c.first_name} {c.last_name} ({c.email})
                </option>
              ))}
            </select>
            <select
              required
              value={assignForm.program_id}
              onChange={(e) => setAssignForm({ ...assignForm, program_id: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
            >
              <option value="">Програма *</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={assignForm.start_date}
              onChange={(e) => setAssignForm({ ...assignForm, start_date: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={assignForm.end_date}
              onChange={(e) => setAssignForm({ ...assignForm, end_date: e.target.value })}
              className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase px-5 py-2.5 rounded-lg"
          >
            Призначити програму
          </button>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
              Клієнти, з якими я працюю ({myClients.length})
            </h3>
            {myClients.length === 0 ? (
              <p className="text-xs text-zinc-500">Ще немає закріплених клієнтів.</p>
            ) : (
              <div className="space-y-2">
                {myClients.map((c) => (
                  <div
                    key={c.client_id}
                    className="bg-[#070B08] border border-emerald-950 rounded-lg p-3.5 flex justify-between items-center text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">
                        {c.first_name} {c.last_name}
                      </div>
                      <div className="text-zinc-500">{c.email}</div>
                    </div>
                    {c.goal && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-[#00E676]">
                        {c.goal}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
              Призначені програми ({assignments.length})
            </h3>
            {assignments.length === 0 ? (
              <p className="text-xs text-zinc-500">Програми ще не призначені.</p>
            ) : (
              <div className="space-y-2">
                {assignments.map((a) => (
                  <div
                    key={a.id}
                    className="bg-[#070B08] border border-emerald-950 rounded-lg p-3.5 text-xs space-y-1.5"
                  >
                    <div className="flex justify-between">
                      <span className="font-semibold text-white">{a.client_name}</span>
                      <span className="text-[#00E676] font-bold">{a.progress_percent}%</span>
                    </div>
                    <div className="text-zinc-400">
                      {a.program_name} · {a.start_date} — {a.end_date}
                    </div>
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
