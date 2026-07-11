import React from 'react';

const DAYS_OF_WEEK = ['Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", "Субота", "Неділя"];

export default function ScheduleCalendar({ events = [], onEventClick }) {
  // Групуємо події розкладу по днях тижня для відображення у сітці
  const getEventsByDay = (dayName) => {
    return events.filter(event => event.day_of_week === dayName);
  };

  return (
    <div className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-6 shadow-xl text-white">
      <div className="text-center mb-6">
        <h4 className="text-sm font-semibold uppercase text-zinc-400 tracking-wider">
          Тижневий розклад занять залу
        </h4>
      </div>

      {/* 7-колонкова адаптивна сітка Tailwind */}
      <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
        {DAYS_OF_WEEK.map((day) => {
          const dayEvents = getEventsByDay(day);
          
          return (
            <div key={day} className="bg-zinc-950 border border-zinc-800/80 rounded-lg p-3 min-h-[300px] flex flex-col">
              {/* Заголовок дня */}
              <div className="text-center border-b border-zinc-800 pb-2 mb-3">
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wide">
                  {day}
                </span>
              </div>

              {/* Список занять на цей день */}
              <div className="space-y-2 flex-1 overflow-y-auto">
                {dayEvents.length === 0 ? (
                  <div className="text-[11px] text-zinc-600 text-center pt-8">
                    Немає занять
                  </div>
                ) : (
                  dayEvents.map((event) => (
                    <div
                      key={event.id}
                      onClick={() => onEventClick && onEventClick(event)}
                      className="bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 p-2.5 rounded text-left cursor-pointer transition-all"
                    >
                      <div className="text-xs font-bold text-zinc-200 line-clamp-1">
                        {event.title || event.activity_name}
                      </div>
                      <div className="text-[10px] text-zinc-400 mt-1 flex justify-between">
                        <span>🕒 {event.start_time}</span>
                        <span className="text-emerald-500 font-medium">
                          {event.available_slots || 0} місць
                        </span>
                      </div>
                      {event.trainer_name && (
                        <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
                          👤 {event.trainer_name}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}