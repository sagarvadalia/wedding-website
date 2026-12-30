import type { ScheduleCategory } from '@/lib/api';

export const SCHEDULE_DAYS = [
  { date: '2027-03-29', label: 'Mon Mar 29' },
  { date: '2027-03-30', label: 'Tue Mar 30' },
  { date: '2027-03-31', label: 'Wed Mar 31' },
  { date: '2027-04-01', label: 'Thu Apr 1' },
  { date: '2027-04-02', label: 'Fri Apr 2' },
  { date: '2027-04-03', label: 'Sat Apr 3' },
  { date: '2027-04-04', label: 'Sun Apr 4' },
  { date: '2027-04-05', label: 'Mon Apr 5' },
  { date: '2027-04-06', label: 'Tue Apr 6' },
] as const;

export const AUSPICIOUS: Record<string, string> = {
  '2027-04-03': 'Auspicious: Shubh 8:15–9:47 AM · Rog 9:47–11:19 AM · Amrit 3:55–5:27 PM · Kala → Labh 6:59 PM',
  '2027-04-04': 'Auspicious: Labh 9:46–11:18 AM · Amrit 11:18 AM–12:51 PM',
};

export const CATEGORIES: ScheduleCategory[] = [
  'Travel', 'Prep & beauty', 'Dance', 'Ritual', 'Food & drink',
  'Party', 'Logistics', 'Rest & buffer', 'Photos',
];

export const CATEGORY_COLORS: Record<ScheduleCategory, string> = {
  Travel: '#dbeafe',
  'Prep & beauty': '#fce7f3',
  Dance: '#e0e7ff',
  Ritual: '#fde68a',
  'Food & drink': '#ccfbf1',
  Party: '#ddd6fe',
  Logistics: '#fef3c7',
  'Rest & buffer': '#e5e7eb',
  Photos: '#cffafe',
};

export function fmtMin(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(mm).padStart(2, '0')} ${suffix}`;
}

