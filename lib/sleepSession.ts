import { supabase } from './supabase';

export type ActiveSleepSession = {
  careLogId: string;
  inicio: string;
};

export async function fetchActiveSleepSession(patientId: string): Promise<ActiveSleepSession | null> {
  const { data, error } = await supabase
    .from('sleep_entries')
    .select('care_log_id, inicio, fin, care_logs!inner(patient_id)')
    .eq('care_logs.patient_id', patientId)
    .is('fin', null)
    .order('inicio', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (/fin|column|42703/i.test(error.message)) return null;
    throw error;
  }
  if (!data?.care_log_id) return null;

  return {
    careLogId: data.care_log_id as string,
    inicio: data.inicio as string,
  };
}

export async function startSleepSession(
  patientId: string,
  userId: string,
  when: Date,
  authorship?: { realizado_por: string | null }
) {
  const active = await fetchActiveSleepSession(patientId);
  if (active) {
    throw new Error('Cande ya figura como dormida. Registrá el despertar primero.');
  }

  const { data: log, error: logError } = await supabase
    .from('care_logs')
    .insert({
      patient_id: patientId,
      tipo: 'sueno',
      registrado_por: userId,
      realizado_por: authorship?.realizado_por ?? null,
      registrado_en: when.toISOString(),
    })
    .select('id')
    .single();
  if (logError) throw logError;

  const { error: sleepError } = await supabase.from('sleep_entries').insert({
    care_log_id: log.id,
    inicio: when.toISOString(),
    fin: null,
  });
  if (sleepError) throw sleepError;

  return log.id as string;
}

/** Si el despertar cae a una hora anterior, es la madrugada del día siguiente. */
export function wakeInstantAfterSleep(inicioIso: string, when: Date): Date {
  const inicioMs = new Date(inicioIso).getTime();
  if (!Number.isFinite(inicioMs)) return when;

  let fin = new Date(when.getTime());
  let addedDays = 0;
  while (fin.getTime() <= inicioMs && addedDays < 2) {
    fin = new Date(fin.getTime() + 24 * 60 * 60 * 1000);
    addedDays += 1;
  }
  if (fin.getTime() <= inicioMs) {
    throw new Error('La hora de despertar debe ser posterior al inicio del sueño');
  }
  return fin;
}

export async function endSleepSession(careLogId: string, when: Date, inicioIso: string) {
  const fin = wakeInstantAfterSleep(inicioIso, when);

  const { error: sleepError } = await supabase
    .from('sleep_entries')
    .update({ fin: fin.toISOString() })
    .eq('care_log_id', careLogId);
  if (sleepError) throw sleepError;

  const { error: logError } = await supabase
    .from('care_logs')
    .update({ registrado_en: fin.toISOString() })
    .eq('id', careLogId);
  if (logError) throw logError;
  return fin;
}

export function formatSleepClock(iso: string) {
  return new Date(iso).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
