import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import { api } from '../../api/axios';

export default function TrainerPrograms() {
  const [programs, setPrograms] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [exForm, setExForm] = useState({
    name: '',
    muscle_group: '',
    difficulty: 'beginner',
    equipment_id: '',
    description: '',
  });

  const [progForm, setProgForm] = useState({
    name: '',
    goal: 'muscle_gain',
    difficulty_level: 'beginner',
    duration_weeks: 4,
    description: '',
    exercises: [],
  });

  const [newStep, setNewStep] = useState({
    exercise_id: '',
    day_number: 1,
    sets: 3,
    reps: 10,
    rest_seconds: 60,
  });

  const loadAll = async () => {
    try {
      const [pRes, eRes, eqRes] = await Promise.all([
        api.get('/training-programs'),
        api.get('/exercises'),
        api.get('/equipment'),
      ]);
      setPrograms(pRes.data || []);
      setExercises(eRes.data || []);
      setEquipment(eqRes.data || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка завантаження' });
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateExercise = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/exercises', {
        ...exForm,
        equipment_id: exForm.equipment_id ? Number(exForm.equipment_id) : null,
      });
      setMsg({ type: 'success', text: res.data.message });
      setExForm({ name: '', muscle_group: '', difficulty: 'beginner', equipment_id: '', description: '' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка створення вправи' });
    }
  };

  const addExerciseToDraft = () => {
    if (!newStep.exercise_id) return;
    const exObj = exercises.find((item) => item.id === Number(newStep.exercise_id));
    setProgForm((prev) => ({
      ...prev,
      exercises: [
        ...prev.exercises,
        {
          exercise_id: Number(newStep.exercise_id),
          name: exObj?.name || `#${newStep.exercise_id}`,
          day_number: Number(newStep.day_number),
          order_index: prev.exercises.length + 1,
          sets: Number(newStep.sets),
          reps: Number(newStep.reps),
          rest_seconds: Number(newStep.rest_seconds),
        },
      ],
    }));
  };

  const handleCreateProgram = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/training-programs', {
        ...progForm,
        duration_weeks: Number(progForm.duration_weeks),
      });
      setMsg({ type: 'success', text: res.data.message });
      setProgForm({
        name: '',
        goal: 'muscle_gain',
        difficulty_level: 'beginner',
        duration_weeks: 4,
        description: '',
        exercises: [],
      });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка створення програми' });
    }
  };

  const deleteProgram = async (id) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.delete(`/training-programs/${id}`);
      setMsg({ type: 'success', text: res.data.message });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка видалення програми' });
    }
  };

  const deleteExercise = async (id) => {
    setMsg({ type: '', text: '' });
    try {
      const res = await api.delete(`/exercises/${id}`);
      setMsg({ type: 'success', text: res.data.message });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Помилка видалення вправи' });
    }
  };

  return (
    <Layout title="Програми тренувань та бібліотека вправ">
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
          {/* Create Program */}
          <form
            onSubmit={handleCreateProgram}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4"
          >
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#00E676]">
              Конструктор програми тренувань
            </h3>
            <input
              required
              placeholder="Назва програми *"
              value={progForm.name}
              onChange={(e) => setProgForm({ ...progForm, name: e.target.value })}
              className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={progForm.goal}
                onChange={(e) => setProgForm({ ...progForm, goal: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-2 py-2 text-xs text-zinc-200"
              >
                <option value="muscle_gain">Набір маси</option>
                <option value="weight_loss">Схуднення</option>
                <option value="endurance">Витривалість</option>
                <option value="general_fitness">Загальний фітнес</option>
                <option value="rehab">Реабілітація</option>
              </select>
              <select
                value={progForm.difficulty_level}
                onChange={(e) => setProgForm({ ...progForm, difficulty_level: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-2 py-2 text-xs text-zinc-200"
              >
                <option value="beginner">Початківець</option>
                <option value="intermediate">Середній</option>
                <option value="advanced">Просунутий</option>
              </select>
              <input
                type="number"
                min="1"
                placeholder="Тижнів"
                value={progForm.duration_weeks}
                onChange={(e) => setProgForm({ ...progForm, duration_weeks: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-2 py-2 text-xs"
              />
            </div>

            <div className="bg-[#070B08] border border-emerald-950 rounded-lg p-3 space-y-2">
              <div className="text-[11px] uppercase text-zinc-400">Додати вправу до програми</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <select
                  value={newStep.exercise_id}
                  onChange={(e) => setNewStep({ ...newStep, exercise_id: e.target.value })}
                  className="col-span-2 bg-[#0C130E] border border-emerald-950 rounded px-2 py-1.5 text-xs text-zinc-200"
                >
                  <option value="">Вправа...</option>
                  {exercises.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  placeholder="День"
                  value={newStep.day_number}
                  onChange={(e) => setNewStep({ ...newStep, day_number: e.target.value })}
                  className="bg-[#0C130E] border border-emerald-950 rounded px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Підходи"
                  value={newStep.sets}
                  onChange={(e) => setNewStep({ ...newStep, sets: e.target.value })}
                  className="bg-[#0C130E] border border-emerald-950 rounded px-2 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={addExerciseToDraft}
                  className="bg-zinc-800 hover:bg-emerald-500 hover:text-zinc-950 text-xs font-bold rounded py-1.5"
                >
                  + Додати
                </button>
              </div>
              {progForm.exercises.length > 0 && (
                <div className="space-y-1 pt-2">
                  {progForm.exercises.map((item, i) => (
                    <div key={i} className="text-xs text-zinc-300 flex justify-between">
                      <span>
                        День {item.day_number}: {item.name} ({item.sets}×{item.reps})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setProgForm((prev) => ({
                            ...prev,
                            exercises: prev.exercises.filter((_, idx) => idx !== i),
                          }))
                        }
                        className="text-red-400"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full bg-[#00E676] hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase py-2.5 rounded-lg"
            >
              Зберегти програму
            </button>
          </form>

          {/* Create Exercise */}
          <form
            onSubmit={handleCreateExercise}
            className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4"
          >
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-200">
              Додати вправу до бібліотеки
            </h3>
            <input
              required
              placeholder="Назва вправи *"
              value={exForm.name}
              onChange={(e) => setExForm({ ...exForm, name: e.target.value })}
              className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                placeholder="Група м'язів"
                value={exForm.muscle_group}
                onChange={(e) => setExForm({ ...exForm, muscle_group: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
              />
              <select
                value={exForm.difficulty}
                onChange={(e) => setExForm({ ...exForm, difficulty: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
              >
                <option value="beginner">beginner</option>
                <option value="intermediate">intermediate</option>
                <option value="advanced">advanced</option>
              </select>
              <select
                value={exForm.equipment_id}
                onChange={(e) => setExForm({ ...exForm, equipment_id: e.target.value })}
                className="bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm text-zinc-200"
              >
                <option value="">Без обладнання</option>
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.name}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows="2"
              placeholder="Опис техніки"
              value={exForm.description}
              onChange={(e) => setExForm({ ...exForm, description: e.target.value })}
              className="w-full bg-[#070B08] border border-emerald-950 rounded px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full bg-zinc-800 hover:bg-emerald-500 hover:text-zinc-950 text-white font-bold text-xs uppercase py-2.5 rounded-lg transition-colors"
            >
              Створити вправу
            </button>
          </form>
        </div>

        {/* Programs List */}
        <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
            Програми тренувань ({programs.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {programs.map((p) => (
              <div key={p.id} className="bg-[#070B08] border border-emerald-950 rounded-lg p-4 space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="font-bold text-sm">{p.name}</div>
                    <div className="text-xs text-zinc-400">
                      {p.goal} · {p.difficulty_level} · {p.duration_weeks} тиж.
                    </div>
                  </div>
                  <button
                    onClick={() => deleteProgram(p.id)}
                    className="text-xs text-red-400 hover:underline"
                  >
                    Видалити
                  </button>
                </div>
                {p.days?.map((d) => (
                  <div key={d.day_number} className="text-xs text-zinc-300 pt-1">
                    <span className="text-[#00E676] font-semibold">День {d.day_number}: </span>
                    {d.exercises.map((e) => `${e.name} (${e.sets}×${e.reps})`).join(', ')}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Exercises List */}
        <div className="bg-[#0C130E] border border-emerald-950 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
            Бібліотека вправ ({exercises.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {exercises.map((ex) => (
              <div
                key={ex.id}
                className="bg-[#070B08] border border-emerald-950 rounded-lg p-4 flex flex-col justify-between text-xs"
              >
                <div>
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-bold text-sm text-white">{ex.name}</span>
                    <button
                      onClick={() => deleteExercise(ex.id)}
                      className="text-red-400 hover:underline"
                    >
                      Вид.
                    </button>
                  </div>
                  <div className="text-zinc-400 mt-1">
                    {ex.muscle_group || 'Загальна'} · {ex.difficulty}
                  </div>
                  {ex.equipment && (
                    <div
                      className={`mt-1.5 ${
                        ex.equipment_unavailable ? 'text-red-400 font-semibold' : 'text-zinc-500'
                      }`}
                    >
                      Тренажер: {ex.equipment.name} ({ex.equipment.status})
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
