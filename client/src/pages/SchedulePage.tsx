import { useEffect, useState } from 'react';
import { scheduleApi, type ScheduleEvent } from '@/lib/api';
import { AUSPICIOUS, CATEGORY_COLORS, SCHEDULE_DAYS, fmtMin } from '@/pages/admin/scheduleShared';

/** Public read-only guest/family schedule. Only guestVisible events are returned by the API. */
export function SchedulePage() {
  const [events, setEvents] = useState<ScheduleEvent[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    scheduleApi.publicList().then(setEvents).catch(() => setError('Schedule unavailable right now.'));
  }, []);

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-8 space-y-8">
      <header className="text-center space-y-1">
        <h1 className="text-3xl font-semibold">Wedding Schedule</h1>
        <p className="opacity-80">Grace + Sagar · Dreams Playa Mujeres · Mar 29 – Apr 6, 2027</p>
        <button className="underline text-sm" onClick={() => window.print()}>Print / save PDF</button>
      </header>
      {error && <p className="text-center">{error}</p>}
      {SCHEDULE_DAYS.map((day) => {
        const dayEvents = events.filter((e) => e.date === day.date);
        if (dayEvents.length === 0) return null;
        return (
          <section key={day.date} className="space-y-2">
            <h2 className="text-xl font-semibold">{day.label}, 2027</h2>
            {AUSPICIOUS[day.date] && <p className="text-sm opacity-80">{AUSPICIOUS[day.date]}</p>}
            {dayEvents.map((e) => (
              <div key={e._id} className="flex gap-3 p-3 rounded border border-sand-driftwood/30"
                style={{ backgroundColor: CATEGORY_COLORS[e.category] }}>
                <span className="font-mono text-sm w-36 shrink-0">{fmtMin(e.startMin)}–{fmtMin(e.endMin)}</span>
                <span className="font-medium">
                  {e.title}
                  {e.location && <span className="block text-sm font-normal opacity-80">{e.location}</span>}
                </span>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
