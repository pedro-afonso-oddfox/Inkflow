/**
 * Artist home as a studio booking book: the next seven days, one ruled line
 * per day, with booked sessions inked in and open slots pencilled.
 */

export interface AgendaSession { id: string; start: Date; end: Date | null; client: string; title: string; paid: boolean }
export interface AgendaFree { id: string; start: Date; end: Date | null }
export interface AgendaDay { date: Date; isToday: boolean; sessions: AgendaSession[]; free: AgendaFree[] }

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Seven days from today; items outside the window are left out. */
export function buildWeek(now: Date, sessions: AgendaSession[], free: AgendaFree[]): AgendaDay[] {
  const first = startOfDay(now);
  const days: AgendaDay[] = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
    const next = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i + 1);
    const inDay = (d: Date) => d >= date && d < next;
    days.push({
      date,
      isToday: i === 0,
      sessions: sessions.filter((s) => inDay(s.start)).sort((a, b) => a.start.getTime() - b.start.getTime()),
      free: free.filter((f) => inDay(f.start)).sort((a, b) => a.start.getTime() - b.start.getTime()),
    });
  }
  return days;
}

/** Sessions after the seven-day page, soonest first. */
export function laterSessions(now: Date, sessions: AgendaSession[]): AgendaSession[] {
  const end = new Date(startOfDay(now).getTime());
  end.setDate(end.getDate() + 7);
  return sessions.filter((s) => s.start >= end).sort((a, b) => a.start.getTime() - b.start.getTime());
}
