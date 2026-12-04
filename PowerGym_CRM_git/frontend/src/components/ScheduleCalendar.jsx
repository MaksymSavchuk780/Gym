import React from 'react';

const DAYS_OF_WEEK = [
  'Понеділок',
  'Вівторок',
  'Середа',
  'Четвер',
  "П'ятниця",
  'Субота',
  'Неділя',
];

export default function ScheduleCalendar({ events = [], onEventClick }) {
  const getEventsByDay = (dayName) => {
    return events.filter((event) => event.day_of_week === dayName);
  };

  return (
    <div className="w-full glass-panel border border-emerald-950 rounded-2xl p-5 sm:p-6 shadow-emeraldSoft text-white">
      <div className="flex items-center justify-between mb-5">
        <h4 className="font-display text-sm sm:text-base font-bold uppercase text-emerald-400 tracking-[0.15em]">
          Тижневий розклад занять
        </h4>
        <span className="text-[11px] text-zinc-500">Натисніть на заняття для деталей</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
        {DAYS_OF_WEEK.map((day) => {
          const dayEvents = getEventsByDay(day);

          return (
            <div
              key={day}
              className="bg-[#070B08] border border-emerald-950/90 rounded-xl p-3 min-h-[250px] flex flex-col"
            >
              <div className="text-center border-b border-emerald-950 pb-2 mb-3">
                <span className="font-display text-xs font-bold text-[#00E676] uppercase tracking-widest">
                  {day}
                </span>
              </div>

              <div className="space-y-2 flex-1 overflow-y-auto">
                {dayEvents.length === 0 ? (
                  <div className="text-[11px] text-zinc-600 text-center pt-10">Немає занять</div>
                ) : (
                  dayEvents.map((event) => (
                    <div
                      key={event.id}
                      onClick={() => onEventClick && onEventClick(event)}
                      className={`bg-[#0D1610] border p-2.5 rounded-lg text-left transition-all ${
                        onEventClick
                          ? 'cursor-pointer hover:border-[#00E676]/70 hover:bg-emerald-950/35'
                          : ''
                      } ${
                        event.status === 'cancelled'
                          ? 'border-red-900/50 opacity-60'
                          : 'border-emerald-950'
                      }`}
                    >
                      <div className="text-xs font-bold text-white line-clamp-1">
                        {event.title || event.activity_name}
                      </div>
                      <div className="text-[10px] text-zinc-400 mt-1 flex justify-between gap-1">
                        <span>
                          {event.start_time}
                          {event.end_time ? `–${event.end_time}` : ''}
                        </span>
                        <span className="text-[#00E676] font-bold">
                          {event.available_slots ?? 0} місць
                        </span>
                      </div>
                      {event.trainer_name && (
                        <div className="text-[10px] text-zinc-400 mt-1 truncate">
                          {event.trainer_name}
                        </div>
                      )}
                      {event.room_name && (
                        <div className="text-[10px] text-zinc-500 truncate">{event.room_name}</div>
                      )}
                      {event.date && (
                        <div className="text-[10px] text-zinc-600 mt-0.5">{event.date}</div>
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
