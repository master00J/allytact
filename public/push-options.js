// Waarvoor een apparaat een pushmelding kan krijgen. Gedeeld door het dashboard, de API en de bot.
export const PUSH_KINDS = ['attack', 'help', 'alarm', 'dm', 'd15', 'd5', 'd1', 'orders', 'missed', 'crop', 'sitter'];
export const PUSH_DEFAULT = ['attack', 'alarm', 'dm', 'd15', 'd5', 'orders', 'missed', 'crop', 'sitter'];
export const LEAD_TIMES = { d15: 15, d5: 5, d1: 1 };
export const MAX_DEVICES = 6;
