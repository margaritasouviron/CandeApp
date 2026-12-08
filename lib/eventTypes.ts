export const EVENT_TYPES = [
  'comida',
  'sacar_gases',
  'medicacion',
  'proteina',
  'limpieza_boton',
  'cambio_panal',
  'gotitas_ojos',
  'sueno',
  'bailar',
  'silla',
  'paseo',
  'terapia',
  'cole',
  'turno_medico',
  'signos_vitales',
  'higiene',
  'observacion',
  'nota',
  'otro',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

/** Tipos disponibles en la pantalla Registro */
export const REGISTRO_TIPOS = [
  'comida',
  'sacar_gases',
  'medicacion',
  'proteina',
  'limpieza_boton',
  'cambio_panal',
  'gotitas_ojos',
  'sueno',
  'bailar',
  'silla',
  'paseo',
  'terapia',
  'cole',
  'turno_medico',
] as const;

export type RegistroTipo = (typeof REGISTRO_TIPOS)[number];

export const DURATION_EVENT_TYPES: RegistroTipo[] = ['bailar', 'silla', 'paseo', 'terapia', 'cole'];

/** Sueño usa sesión dormida/despierta, no rango manual en registro */
export const SLEEP_EVENT_TYPE = 'sueno' as const;

/** En calendario solo bloque sombreado, no pastilla sólida */
export function isCalendarShadedOnlyLogType(tipo: string): boolean {
  return (
    tipo === SLEEP_EVENT_TYPE ||
    tipo === 'comida' ||
    tipo === 'turno_medico' ||
    isDurationEventType(tipo)
  );
}

/** Tipos al mantener pulsado un horario en el calendario */
export const CALENDAR_LONG_PRESS_TIPOS: RegistroTipo[] = [...REGISTRO_TIPOS];

export function isDurationEventType(tipo: string): boolean {
  return (DURATION_EVENT_TYPES as readonly string[]).includes(tipo);
}

export function isInstantEventType(tipo: string): boolean {
  return (
    tipo === 'medicacion' ||
    tipo === 'proteina' ||
    tipo === 'limpieza_boton' ||
    tipo === 'cambio_panal' ||
    tipo === 'gotitas_ojos' ||
    tipo === 'sacar_gases'
  );
}

export const EVENT_LABELS: Record<EventType, string> = {
  comida: 'Comida',
  sacar_gases: 'Sacar gases',
  medicacion: 'Medicación',
  proteina: 'Proteína',
  limpieza_boton: 'Limpieza botón',
  cambio_panal: 'Cambio pañal',
  gotitas_ojos: 'Gotitas ojos',
  signos_vitales: 'Signos vitales',
  higiene: 'Higiene',
  observacion: 'Observación',
  nota: 'Nota',
  sueno: 'Sueño',
  bailar: 'Bailar',
  silla: 'Silla',
  paseo: 'Paseo',
  terapia: 'Terapia',
  cole: 'Cole',
  turno_medico: 'Turno médico',
  otro: 'Otro',
};

/** Acentos para bloques puntuales y leyenda */
export const EVENT_COLORS: Record<EventType, string> = {
  comida: '#FB923C',
  sacar_gases: '#0F766E',
  medicacion: '#38BDF8',
  proteina: '#CA8A04',
  limpieza_boton: '#65A30D',
  cambio_panal: '#D946EF',
  gotitas_ojos: '#06B6D4',
  signos_vitales: '#F472B6',
  higiene: '#2DD4BF',
  observacion: '#A78BFA',
  nota: '#FACC15',
  sueno: '#84CC16',
  bailar: '#EC4899',
  silla: '#14B8A6',
  paseo: '#F97316',
  terapia: '#8B5CF6',
  cole: '#0EA5E9',
  turno_medico: '#6366F1',
  otro: '#94A3B8',
};

/** Fondo sombreado en calendario (eventos por rango horario) */
export const EVENT_SHADE_COLORS: Partial<Record<EventType, string>> = {
  comida: 'rgba(251, 146, 60, 0.38)',
  sueno: 'rgba(132, 204, 22, 0.42)',
  bailar: 'rgba(236, 72, 153, 0.38)',
  silla: 'rgba(20, 184, 166, 0.38)',
  paseo: 'rgba(249, 115, 22, 0.38)',
  terapia: 'rgba(139, 92, 246, 0.38)',
  cole: 'rgba(14, 165, 233, 0.38)',
  turno_medico: 'rgba(99, 102, 241, 0.38)',
};

export const SCHEDULED_MUTED = 'rgba(56, 189, 248, 0.35)';

export const TERAPIA_PRESETS = ['musicoterapia', 'kinesiologia'] as const;

export const GASES_NIVELES = ['mucho', 'medio', 'poco'] as const;
export type GasesNivel = (typeof GASES_NIVELES)[number];

export type ComidaFormato = 'sopa' | 'jugo' | 'agua';

export function formatComidaTipo(tipo: string) {
  if (tipo === 'jugo') return 'Jugo';
  if (tipo === 'agua') return 'Agua';
  return 'Sopa';
}

export function formatGasesNivel(nivel: string) {
  if (nivel === 'mucho') return 'Mucho';
  if (nivel === 'medio') return 'Medio';
  if (nivel === 'poco') return 'Poco';
  return nivel;
}

function hexToRgba(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Colores de chips en Registro (acento = calendario; fondo inactivo = sombra del calendario). */
export function registroChipColors(tipo: RegistroTipo) {
  const accent = EVENT_COLORS[tipo];
  const inactiveBg = EVENT_SHADE_COLORS[tipo] ?? hexToRgba(accent, 0.28);
  return { accent, inactiveBg };
}

export function formatTerapiaLabel(subtipo: string) {
  if (subtipo === 'musicoterapia') return 'Musicoterapia';
  if (subtipo === 'kinesiologia') return 'Kinesiología';
  return subtipo.charAt(0).toUpperCase() + subtipo.slice(1);
}
