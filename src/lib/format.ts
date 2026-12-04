export const pad = (n: number) => String(n).padStart(2, '0');

export function time(iso: string) {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dayLabel(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
}

export function fullDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('es-MX', { weekday: 'long', day: '2-digit', month: 'long' });
}

export function ago(iso: string) {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} d`;
}

export function countdown(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  const m = Math.floor(abs / 60000);
  const s = Math.floor((abs % 60000) / 1000);
  const label = `${pad(m)}:${pad(s)}`;
  return diff >= 0 ? label : `-${label}`;
}

export function pct(a: number, b: number) {
  if (!b) return 0;
  return Math.round((a / b) * 100);
}
