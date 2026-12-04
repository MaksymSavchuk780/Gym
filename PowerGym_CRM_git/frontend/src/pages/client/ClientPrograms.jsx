import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import { api } from '../../api/axios';

export default function ClientPrograms() {
  const [assignments, setAssignments] = useState([]);
  const [logsMap, setLogsMap] = useState({});
  const [logModal, setLogModal] = useState({
    open: false,
    cpId: null,
    exercise: null,
    sets_done: 3,
    reps_done: 10,
    weight_used_kg: '',
  });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadPrograms = async () => {
    try {
      const res = await api.get('/client-programs');
      const items = res.data || [];
      setAssignments(items);

      const entries = await Promise.all(
        items.map(async (cp) => {
          const lRes = await api.get('/workout-logs', { params: { client_program_id: cp.id } });
          return [cp.id, lRes.data];
        })
      );
      setLogsMap(Object.fromEntries(entries));
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка завантаження програм' });
    }
  };

  useEffect(() => {
    loadPrograms();
  }, []);

  const submitWorkoutLog = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/workout-logs', {
        client_program_id: logModal.cpId,
        exercise_id: logModal.exercise.exercise_id,
        sets_done: Number(logModal.sets_done),
        reps_done: Number(logModal.reps_done),
        weight_used_kg: logModal.weight_used_kg ? Number(logModal.weight_used_kg) : null,
      });
      setMsg({ type: 'success', text: res.data.message });
      setLogModal({ open: false, cpId: null, exercise: null, sets_done: 3, reps_done: 10, weight_used_kg: '' });
      loadPrograms();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка збереження результату' });
    }
  };

  return (
    <Layout title="Мої програми тренувань">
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

        {assignments.length === 0 ? (
          <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 text-sm text-zinc-400">
            Вам ще не призначено жодної програми тренувань. Зверніться до свого тренера!
          </div>
        ) : (
          assignments.map((cp) => {
            const logData = logsMap[cp.id];
            const progress = logData?.progress_percent ?? cp.progress_percent ?? 0;

            return (
              <div key={cp.id} className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap justify-between items-start gap-4">
                  <div>
                    <h3 className="text-lg font-bold">{cp.program_name}</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Тренер: {cp.trainer_name} · {cp.start_date} — {cp.end_date}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-black text-[#00E676]">{progress}% виконано</div>
                    <div className="w-40 h-2 bg-[#070B08] rounded overflow-hidden mt-1">
                      <div className="h-full bg-emerald-500" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {cp.days?.map((day) => (
                    <div
                      key={day.day_number}
                      className="bg-[#070B08] border border-emerald-950 rounded-lg p-4 space-y-2.5"
                    >
                      <div className="text-xs font-bold uppercase text-[#00E676]">
                        День {day.day_number}
                      </div>
                      {day.exercises.map((ex) => (
                        <div
                          key={ex.id}
                          className="flex items-center justify-between gap-2 text-xs border-b border-emerald-950/60 pb-2 last:border-0 last:pb-0"
                        >
                          <div>
                            <div className="font-semibold text-white">{ex.name}</div>
                            <div className="text-zinc-400">
                              {ex.sets} підх. × {ex.reps} {ex.notes || 'повт.'} · відпочинок{' '}
                              {ex.rest_seconds}с
                            </div>
                          </div>
                          <button
                            onClick={() =>
                              setLogModal({
                                open: true,
                                cpId: cp.id,
                                exercise: ex,
                                sets_done: ex.sets,
                                reps_done: ex.reps,
                                weight_used_kg: '',
                              })
                            }
                            className="px-2.5 py-1 rounded bg-emerald-500/15 text-[#00E676] hover:bg-emerald-500/25 shrink-0"
                          >
                            Відмітити
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>

                {logData?.logs?.length > 0 && (
                  <div className="pt-3 border-t border-emerald-950">
                    <div className="text-xs uppercase text-zinc-400 mb-2">Останні підходи</div>
                    <div className="flex flex-wrap gap-2">
                      {logData.logs.slice(0, 6).map((l) => (
                        <span
                          key={l.id}
                          className="text-xs px-3 py-1 rounded-lg bg-[#070B08] border border-emerald-950 text-zinc-300"
                        >
                          {l.date}: {l.exercise_name} ({l.sets}×{l.reps}
                          {l.weight_used_kg ? `, ${l.weight_used_kg} кг` : ''})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {logModal.open && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={submitWorkoutLog}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold">Результат: {logModal.exercise?.name}</h3>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Підходи</label>
                <input
                  required
                  type="number"
                  min="1"
                  value={logModal.sets_done}
                  onChange={(e) => setLogModal({ ...logModal, sets_done: e.target.value })}
                  className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Повтори</label>
                <input
                  required
                  type="number"
                  min="1"
                  value={logModal.reps_done}
                  onChange={(e) => setLogModal({ ...logModal, reps_done: e.target.value })}
                  className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Вага (кг)</label>
                <input
                  type="number"
                  step="0.5"
                  value={logModal.weight_used_kg}
                  onChange={(e) => setLogModal({ ...logModal, weight_used_kg: e.target.value })}
                  className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 bg-emerald-500 text-zinc-950 font-bold text-xs uppercase py-2.5 rounded-lg"
              >
                Зберегти результат
              </button>
              <button
                type="button"
                onClick={() => setLogModal({ open: false, cpId: null, exercise: null, sets_done: 3, reps_done: 10, weight_used_kg: '' })}
                className="px-4 bg-zinc-800 text-zinc-200 text-xs rounded-lg"
              >
                Скасувати
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
