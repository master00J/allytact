// Eén klok voor alle tijden in het dashboard: de klok van de server, niet die van het apparaat. Loopt de computer
// van een lid voor of achter, dan klopt een vertrektijd toch. Op de server zelf blijft het verschil altijd nul.
let offset = 0, samples = [];

export const serverNow = () => Date.now() + offset;
export const clockOffset = () => offset;
export function resetClock() { offset = 0; samples = []; }

// De server las zijn klok ergens tussen versturen en ontvangen; het midden zit er hoogstens een halve reis naast.
// De snelste reis van de laatste acht telt. Valt een verschil binnen die onzekerheid, dan is het geen verschil.
export function syncClock(now, sent, received) {
  if (!Number.isFinite(now) || now <= 0 || !(received >= sent)) return offset;
  const trip = received - sent, diff = now - (sent + received) / 2;
  // Zette iemand intussen de computerklok goed, dan zijn de oude metingen niets meer waard.
  if (samples.some(s => Math.abs(s.diff - diff) > (s.trip + trip) / 2 + 1000)) samples = [];
  samples = [...samples, { trip, diff }].slice(-8);
  const best = samples.reduce((a, b) => b.trip <= a.trip ? b : a);
  offset = Math.abs(best.diff) <= best.trip / 2 + 250 ? 0 : Math.round(best.diff);
  return offset;
}
