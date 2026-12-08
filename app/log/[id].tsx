import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { BackButton } from '../../components/BackButton';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { fetchRole, useAuth, type AppRole } from '../../lib/auth';
import {
  deleteCareLogWithMedicationFollowUp,
  fetchCareLogDetail,
  parseDateTimeLocal,
  updateCareLogDetail,
  type CareLogDetail,
} from '../../lib/careEvents';
import { EVENT_COLORS, EVENT_LABELS, isDurationEventType } from '../../lib/eventTypes';
import { isStockConsumptionEventType } from '../../lib/stockConsumptionEvents';
import { Screen } from '../../lib/screen';
import { colors } from '../../lib/theme';
import { fonts } from '../../lib/typography';

function formatDisplay(iso: string) {
  return new Date(iso).toLocaleString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function hmFromIso(iso: string) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function supabaseErrorMessage(e: unknown, fallback: string) {
  if (e && typeof e === 'object' && 'message' in e && typeof (e as { message: unknown }).message === 'string') {
    const msg = (e as { message: string }).message;
    if (/row-level security/i.test(msg)) {
      return `${msg} Ejecutá supabase/migrations/017_care_logs_delete_idempotent.sql en Supabase.`;
    }
    return msg;
  }
  return fallback;
}

export default function CareLogDetailScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(idParam) ? idParam[0] : idParam;
  const { session, role, loading: authLoading } = useAuth();
  const router = useRouter();
  const [resolvedRole, setResolvedRole] = useState<AppRole | null>(null);

  const [detail, setDetail] = useState<CareLogDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [text, setText] = useState('');
  const [sleepStart, setSleepStart] = useState('');
  const [sleepEnd, setSleepEnd] = useState('');
  const [turnoMedico, setTurnoMedico] = useState('');
  const [turnoDireccion, setTurnoDireccion] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const row = await fetchCareLogDetail(id);
      setDetail(row);
      if (row) {
        const { date: d, time: t } = parseDateTimeLocal(row.registrado_en);
        setDate(d);
        setTime(t);
        setText(row.editableText);
        setTurnoMedico(row.turnoMedico ?? row.title ?? '');
        setTurnoDireccion(row.turnoDireccion ?? '');
        if (row.tipo === 'turno_medico' && row.turnoInicio) {
          const { date: d, time: t } = parseDateTimeLocal(row.turnoInicio);
          setDate(d);
          setTime(t);
          setSleepStart(hmFromIso(row.turnoInicio));
          if (row.turnoFin) setSleepEnd(hmFromIso(row.turnoFin));
        } else {
          if (row.sleepInicio) setSleepStart(hmFromIso(row.sleepInicio));
          if (row.sleepFin) setSleepEnd(hmFromIso(row.sleepFin));
          if (row.mealInicio) setSleepStart(hmFromIso(row.mealInicio));
          if (row.mealFin) setSleepEnd(hmFromIso(row.mealFin));
        }
      }
    } catch (e) {
      setErrorMsg(
        e && typeof e === 'object' && 'message' in e
          ? String((e as { message: unknown }).message)
          : 'No se pudo cargar el registro'
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  useEffect(() => {
    if (!session?.user.id) {
      setResolvedRole(null);
      return;
    }
    if (role) {
      setResolvedRole(role);
      return;
    }
    void fetchRole(session.user.id).then(setResolvedRole);
  }, [session?.user.id, role]);

  const effectiveRole = role ?? resolvedRole;

  const canManage =
    !!detail &&
    !!session &&
    (effectiveRole === 'organizador' || detail.registrado_por === session.user.id);

  const canEdit = canManage;
  const canDelete = canManage;

  const deleteConfirmMessage =
    detail?.tipo === 'medicacion'
      ? 'Se borrará este registro y las medicaciones registradas después (misma medicación), más las dosis programadas posteriores. No se puede deshacer.'
      : 'Se borrará este registro. No se puede deshacer.';

  const handleDeleteConfirm = async () => {
    if (!detail) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      const count = await deleteCareLogWithMedicationFollowUp(detail.id);
      setDeleteConfirmOpen(false);
      router.replace({
        pathname: '/(tabs)/calendar',
        params: {
          saved: '1',
          message:
            count > 1 ? `Se borraron ${count} registros de medicación` : 'Registro borrado',
        },
      });
    } catch (e) {
      setDeleteConfirmOpen(false);
      setErrorMsg(
        supabaseErrorMessage(
          e,
          'No se pudo borrar. Ejecutá supabase/migrations/017_care_logs_delete_idempotent.sql en el SQL Editor de Supabase.'
        )
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleSave = async () => {
    if (!detail) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateCareLogDetail(detail, {
        date,
        time,
        text,
        turnoMedico: detail.tipo === 'turno_medico' ? turnoMedico : undefined,
        turnoDireccion: detail.tipo === 'turno_medico' ? turnoDireccion : undefined,
        sleepStart:
          detail.tipo === 'turno_medico' ||
          detail.tipo === 'sueno' ||
          isDurationEventType(detail.tipo) ||
          (detail.tipo === 'comida' && !!detail.mealInicio)
            ? sleepStart
            : undefined,
        sleepEnd:
          detail.tipo === 'turno_medico' ||
          detail.tipo === 'sueno' ||
          isDurationEventType(detail.tipo) ||
          (detail.tipo === 'comida' && !!detail.mealInicio)
            ? sleepEnd
            : undefined,
      });
      setEditing(false);
      await load();
      router.replace({
        pathname: '/(tabs)/calendar',
        params: { saved: '1', message: 'Registro actualizado' },
      });
    } catch (e) {
      const msg =
        e && typeof e === 'object' && 'message' in e
          ? String((e as { message: unknown }).message)
          : 'No se pudo guardar. ¿Aplicaste la migración 013 en Supabase?';
      setErrorMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <Screen>
        <ActivityIndicator color={colors.pinkDeep} style={{ marginTop: 48 }} />
      </Screen>
    );
  }

  if (!session) return <Redirect href="/login" />;

  if (!id) {
    return (
      <Screen>
        <Text style={styles.error}>Registro no encontrado</Text>
      </Screen>
    );
  }

  const accent = detail ? EVENT_COLORS[detail.tipo] : colors.pink;

  return (
    <Screen>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BackButton />

        {loading ? (
          <ActivityIndicator color={colors.pinkDeep} style={{ marginTop: 24 }} />
        ) : !detail ? (
          <>
            <Text style={styles.error}>
              {errorMsg ?? 'No existe este registro o no se pudo cargar desde Supabase.'}
            </Text>
            <Text style={styles.hint}>
              Turnos: 030 + 031. Si ves error de meal_entries.inicio, ejecutá también 025. ID: {id}
            </Text>
          </>
        ) : (
          <>
            <View style={styles.titleRow}>
              <View style={styles.titleCol}>
                <View style={[styles.typePill, { backgroundColor: accent }]}>
                  <Text style={styles.typePillText}>{EVENT_LABELS[detail.tipo]}</Text>
                </View>
                <Text style={styles.title}>{detail.title}</Text>
              </View>
              {canDelete && !editing ? (
                <Pressable
                  style={styles.deleteBtn}
                  onPress={() => setDeleteConfirmOpen(true)}
                  hitSlop={8}
                  disabled={deleting}
                >
                  {deleting ? (
                    <ActivityIndicator color={colors.error} size="small" />
                  ) : (
                    <Text style={styles.deleteLink}>Borrar registro</Text>
                  )}
                </Pressable>
              ) : null}
            </View>

            <Text style={styles.metaLabel}>Registrado por</Text>
            <Text style={styles.metaValue}>{detail.authorName}</Text>

            {detail.tipo !== 'turno_medico' ? (
              <>
                <Text style={styles.metaLabel}>Fecha y hora</Text>
                {editing ? (
                  <View style={styles.row}>
                    <TextInput
                      style={[styles.input, styles.inputHalf]}
                      value={date}
                      onChangeText={setDate}
                      placeholder="AAAA-MM-DD"
                    />
                    <TextInput
                      style={[styles.input, styles.inputHalf]}
                      value={time}
                      onChangeText={setTime}
                      placeholder="HH:MM"
                    />
                  </View>
                ) : (
                  <Text style={styles.metaValue}>{formatDisplay(detail.registrado_en)}</Text>
                )}
              </>
            ) : (
              <Text style={styles.metaValue}>
                Registrado: {formatDisplay(detail.registrado_en)}
              </Text>
            )}

            {detail.tipo === 'medicacion' && (
              <>
                <Text style={styles.metaLabel}>Medicación</Text>
                <Text style={styles.metaValue}>{detail.medNombre}</Text>
                <Text style={styles.metaLabel}>Dosis</Text>
                {editing ? (
                  <TextInput style={styles.input} value={text} onChangeText={setText} />
                ) : (
                  <Text style={styles.bodyText}>{detail.medDosis ?? detail.detail}</Text>
                )}
              </>
            )}

            {isStockConsumptionEventType(detail.tipo) && detail.stockConsumptions?.length ? (
              <>
                <Text style={styles.metaLabel}>Insumos descontados</Text>
                {detail.stockConsumptions.map((line) => (
                  <Text key={line.itemId} style={styles.bodyText}>
                    {line.nombre}: {line.cantidad} {line.unidad}
                  </Text>
                ))}
              </>
            ) : null}

            {detail.tipo === 'comida' && (
              <>
                {detail.mealInicio ? (
                  <>
                    <Text style={styles.metaLabel}>Horario del botón</Text>
                    {editing ? (
                      <>
                        <Text style={styles.hint}>Conexión</Text>
                        <TextInput style={styles.input} value={sleepStart} onChangeText={setSleepStart} placeholder="HH:MM" />
                        <Text style={styles.hint}>Desconexión (vacío si sigue conectado)</Text>
                        <TextInput style={styles.input} value={sleepEnd} onChangeText={setSleepEnd} placeholder="HH:MM" />
                      </>
                    ) : (
                      <Text style={styles.bodyText}>{detail.detail}</Text>
                    )}
                  </>
                ) : null}
                <Text style={styles.metaLabel}>Mililitros</Text>
                {editing ? (
                  <TextInput style={styles.input} value={text} onChangeText={setText} keyboardType="decimal-pad" />
                ) : (
                  <Text style={styles.bodyText}>
                    {detail.detail.includes('ml') ? detail.detail : `${detail.detail || text} ml`}
                  </Text>
                )}
                {detail.mealVelocidadMlH != null && detail.mealVelocidadMlH > 0 ? (
                  <>
                    <Text style={styles.metaLabel}>Velocidad</Text>
                    <Text style={styles.bodyText}>{detail.mealVelocidadMlH} ml/h</Text>
                  </>
                ) : null}
                {detail.mealDioAgua != null ? (
                  <>
                    <Text style={styles.metaLabel}>Agua</Text>
                    <Text style={styles.bodyText}>{detail.mealDioAgua ? 'Sí' : 'No'}</Text>
                  </>
                ) : null}
              </>
            )}

            {detail.tipo === 'sacar_gases' && (
              <>
                <Text style={styles.metaLabel}>Cantidad</Text>
                {editing ? (
                  <TextInput style={styles.input} value={text} onChangeText={setText} placeholder="Mucho, medio o poco" />
                ) : (
                  <Text style={styles.bodyText}>{detail.detail || '—'}</Text>
                )}
              </>
            )}

            {detail.tipo === 'terapia' && detail.activitySubtipo ? (
              <>
                <Text style={styles.metaLabel}>Tipo de terapia</Text>
                <Text style={styles.metaValue}>{detail.activitySubtipo}</Text>
              </>
            ) : null}

            {detail.tipo === 'turno_medico' ? (
              <>
                {editing ? (
                  <>
                    <Text style={styles.metaLabel}>Fecha del turno</Text>
                    <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="AAAA-MM-DD" />
                    <Text style={styles.metaLabel}>Nombre del médico</Text>
                    <TextInput style={styles.input} value={turnoMedico} onChangeText={setTurnoMedico} />
                    <Text style={styles.metaLabel}>Dirección</Text>
                    <TextInput style={styles.input} value={turnoDireccion} onChangeText={setTurnoDireccion} />
                    <Text style={styles.metaLabel}>Desde</Text>
                    <TextInput style={styles.input} value={sleepStart} onChangeText={setSleepStart} placeholder="HH:MM" />
                    <Text style={styles.metaLabel}>Hasta</Text>
                    <TextInput style={styles.input} value={sleepEnd} onChangeText={setSleepEnd} placeholder="HH:MM" />
                  </>
                ) : (
                  <>
                    <Text style={styles.metaLabel}>Médico</Text>
                    <Text style={styles.metaValue}>{detail.turnoMedico ?? detail.title}</Text>
                    <Text style={styles.metaLabel}>Dirección</Text>
                    <Text style={styles.bodyText}>{detail.turnoDireccion ?? '—'}</Text>
                    <Text style={styles.metaLabel}>Horario del turno</Text>
                    <Text style={styles.bodyText}>{detail.detail}</Text>
                  </>
                )}
              </>
            ) : null}

            {detail.tipo === 'sueno' && (
              <>
                <Text style={styles.metaLabel}>Horario de sueño</Text>
                {editing ? (
                  <>
                    <Text style={styles.hint}>Desde</Text>
                    <TextInput style={styles.input} value={sleepStart} onChangeText={setSleepStart} placeholder="HH:MM" />
                    <Text style={styles.hint}>Hasta (vacío si sigue dormida)</Text>
                    <TextInput style={styles.input} value={sleepEnd} onChangeText={setSleepEnd} placeholder="HH:MM" />
                  </>
                ) : (
                  <Text style={styles.bodyText}>{detail.detail}</Text>
                )}
              </>
            )}

            {isDurationEventType(detail.tipo) && (
              <>
                <Text style={styles.metaLabel}>Horario</Text>
                {editing ? (
                  <>
                    <Text style={styles.hint}>Desde</Text>
                    <TextInput style={styles.input} value={sleepStart} onChangeText={setSleepStart} placeholder="HH:MM" />
                    <Text style={styles.hint}>Hasta</Text>
                    <TextInput style={styles.input} value={sleepEnd} onChangeText={setSleepEnd} placeholder="HH:MM" />
                  </>
                ) : (
                  <Text style={styles.bodyText}>{detail.detail}</Text>
                )}
              </>
            )}

            {(detail.tipo === 'observacion' || detail.tipo === 'nota') && (
              <>
                <Text style={styles.metaLabel}>Detalle</Text>
                {editing ? (
                  <TextInput style={styles.textArea} value={text} onChangeText={setText} multiline numberOfLines={5} />
                ) : (
                  <Text style={styles.bodyText}>{detail.detail || '—'}</Text>
                )}
              </>
            )}

            {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

            {canEdit && (
              editing ? (
                <View style={styles.actions}>
                  <Pressable
                    style={styles.btnSecondary}
                    onPress={() => {
                      setEditing(false);
                      void load();
                    }}
                    disabled={saving}
                  >
                    <Text style={styles.btnSecondaryText}>Cancelar</Text>
                  </Pressable>
                  <Pressable style={styles.btnPrimary} onPress={handleSave} disabled={saving}>
                    {saving ? (
                      <ActivityIndicator color={colors.white} />
                    ) : (
                      <Text style={styles.btnPrimaryText}>Guardar</Text>
                    )}
                  </Pressable>
                </View>
              ) : (
                <Pressable style={styles.btnPrimarySolo} onPress={() => setEditing(true)}>
                  <Text style={styles.btnPrimaryText}>Editar registro</Text>
                </Pressable>
              )
            )}

            {!canEdit && (
              <Text style={styles.hint}>Solo quien lo creó o la administradora puede editarlo.</Text>
            )}
          </>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={deleteConfirmOpen}
        title="¿Estás segura?"
        message={deleteConfirmMessage}
        confirmLabel="Sí, borrar"
        cancelLabel="Cancelar"
        destructive
        loading={deleting}
        onConfirm={() => void handleDeleteConfirm()}
        onCancel={() => {
          if (!deleting) setDeleteConfirmOpen(false);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: Platform.OS === 'web' ? 40 : 32 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
    width: '100%',
  },
  titleCol: { flex: 1, minWidth: 0 },
  deleteBtn: { flexShrink: 0, paddingTop: 2, maxWidth: '42%' },
  deleteLink: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    color: colors.error,
    textAlign: 'right',
    textDecorationLine: 'underline',
  },
  typePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 8,
  },
  typePillText: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.white },
  title: { fontFamily: fonts.titleExtra, fontSize: 22, color: colors.text },
  metaLabel: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.textMuted, marginTop: 12, marginBottom: 4 },
  metaValue: { fontFamily: fonts.body, fontSize: 16, color: colors.text },
  bodyText: { fontFamily: fonts.body, fontSize: 16, color: colors.text, lineHeight: 24 },
  row: { flexDirection: 'row', gap: 8 },
  inputHalf: { flex: 1 },
  input: {
    borderWidth: 1.5,
    borderColor: colors.pinkStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
  },
  textArea: {
    borderWidth: 1.5,
    borderColor: colors.pinkStrong,
    borderRadius: 10,
    padding: 12,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
    minHeight: 120,
    textAlignVertical: 'top',
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 24 },
  btnPrimary: {
    flex: 1,
    backgroundColor: colors.pinkDeep,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnPrimarySolo: {
    marginTop: 24,
    backgroundColor: colors.pinkDeep,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnPrimaryText: { fontFamily: fonts.title, fontSize: 15, color: colors.white },
  btnSecondary: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.pinkStrong,
  },
  btnSecondaryText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.pinkDeep },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 8 },
  error: { fontFamily: fonts.bodySemi, color: colors.error, marginTop: 12 },
});
