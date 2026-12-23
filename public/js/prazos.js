// Contagem dos prazos em dias de calendário: 0 = hoje, 1 = amanhã, negativo = já passou
const midnight = (ts) => { const d = new Date(ts); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
export const daysTo = (ts) => (midnight(ts) - midnight(Date.now())) / 86400_000;
export const daysText = (d) => (d < 0 ? 'prazo passou' : d === 0 ? 'é hoje' : d === 1 ? 'falta 1 dia' : `faltam ${d} dias`);
