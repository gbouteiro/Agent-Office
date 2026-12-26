// tempo de espera curto: "3 min", "2 h 05"
export const waited = (ts, now = Date.now()) => { const m = Math.max(0, Math.floor((now - ts) / 60_000)); return m < 1 ? 'menos de 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
// Contagem dos prazos em dias de calendário: 0 = hoje, 1 = amanhã, negativo = já passou
const midnight = (ts) => { const d = new Date(ts); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
export const daysTo = (ts, now = Date.now()) => (midnight(ts) - midnight(now)) / 86400_000;
export const daysText = (d) => (d < 0 ? 'prazo passou' : d === 0 ? 'é hoje' : d === 1 ? 'falta 1 dia' : `faltam ${d} dias`);
