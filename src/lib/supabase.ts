import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const teSupabase = Boolean(url && key && url.startsWith('https://'))

export const supabase: SupabaseClient | null = teSupabase ? createClient(url!, key!) : null
