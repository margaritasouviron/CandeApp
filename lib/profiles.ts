import { createClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { getSupabaseAnonKey, getSupabaseUrl } from './env';
import type { AppRole } from './auth';

export type AppProfile = {
  id: string;
  nombre_completo: string;
  email: string | null;
  role: AppRole;
  activo: boolean;
  perfil_completo: boolean;
};

export type ProfileInvite = {
  id: string;
  email: string;
  nombre_completo: string;
  created_at: string;
};

export async function fetchMyProfile(userId: string): Promise<AppProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, nombre_completo, email, role, activo, perfil_completo')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return data as AppProfile;
}

export async function updateMyProfile(userId: string, input: { nombre_completo: string; perfil_completo?: boolean }) {
  const { error } = await supabase
    .from('profiles')
    .update({
      nombre_completo: input.nombre_completo.trim(),
      ...(input.perfil_completo != null ? { perfil_completo: input.perfil_completo } : {}),
    })
    .eq('id', userId);
  if (error) throw error;
}

/** Etiqueta visible en la tablet (nombre real; nunca el correo completo). */
export function displayCaregiverName(profile: Pick<AppProfile, 'nombre_completo' | 'email'>): string {
  const name = profile.nombre_completo?.trim() ?? '';
  if (name && !name.includes('@')) return name;

  const emailLike = name.includes('@') ? name : (profile.email?.trim() ?? '');
  if (emailLike.includes('@')) {
    const local = emailLike.split('@')[0] ?? '';
    const words = local.replace(/[._-]+/g, ' ').trim();
    if (words) {
      return words.replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }

  return name || 'Sin nombre';
}

/** Personas que pueden figurar como quien hizo el registro (modo tablet). */
export async function fetchCaregiverProfiles(): Promise<AppProfile[]> {
  const { data: rpcData, error: rpcError } = await supabase.rpc('list_caregivers_for_standby');
  if (!rpcError && rpcData) {
    return (rpcData as { id: string; nombre_completo: string; role: AppRole }[]).map((row) => ({
      id: row.id,
      nombre_completo: row.nombre_completo,
      email: null,
      role: row.role,
      activo: true,
      perfil_completo: true,
    }));
  }

  if (rpcError && !/list_caregivers_for_standby|42883|PGRST202/i.test(rpcError.message)) {
    throw rpcError;
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('id, nombre_completo, email, role, activo, perfil_completo')
    .eq('activo', true)
    .in('role', ['enfermera', 'organizador'])
    .order('nombre_completo');
  if (error) throw error;
  return (data ?? []) as AppProfile[];
}

export async function fetchManagedProfiles(): Promise<AppProfile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, nombre_completo, email, role, activo, perfil_completo')
    .neq('role', 'standby')
    .order('nombre_completo');
  if (error) throw error;
  return (data ?? []) as AppProfile[];
}

export async function fetchPendingInvites(): Promise<ProfileInvite[]> {
  const { data, error } = await supabase
    .from('profile_invites')
    .select('id, email, nombre_completo, created_at')
    .is('used_at', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ProfileInvite[];
}

export async function createProfileInvite(email: string, nombreCompleto: string, createdBy: string) {
  const { error } = await supabase.from('profile_invites').insert({
    email: email.trim().toLowerCase(),
    nombre_completo: nombreCompleto.trim(),
    created_by: createdBy,
  });
  if (error && !/duplicate|23505|profile_invites_email_active/i.test(error.message)) throw error;
}

/** Crea la cuenta sin cambiar la sesión de la administradora. */
export async function signUpStaffAccount(email: string, password: string, nombreCompleto: string) {
  const client = createClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await client.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { nombre_completo: nombreCompleto.trim() } },
  });
  if (!error) return;
  if (/already registered|already been registered|user already/i.test(error.message)) {
    throw new Error('Ese correo ya tiene cuenta. Puede entrar con su contraseña.');
  }
  if (/database error saving new user|invitar|acceso/i.test(error.message)) {
    throw new Error('No se pudo crear la cuenta. Ejecutá supabase/migrations/043_admin_adds_users.sql en Supabase.');
  }
  throw error;
}

export async function deleteProfileInvite(inviteId: string) {
  const { error } = await supabase.from('profile_invites').delete().eq('id', inviteId);
  if (error) throw error;
}

export async function deactivateProfile(profileId: string) {
  const { error } = await supabase.from('profiles').update({ activo: false }).eq('id', profileId);
  if (error) throw error;
}

export async function canRegisterEmail(email: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('can_register_email', { p_email: email.trim() });
  if (error) {
    if (/can_register_email|42883|42703/i.test(error.message)) return false;
    throw error;
  }
  return !!data;
}

export const STANDBY_EMAIL = 'standby@gmail.com';
