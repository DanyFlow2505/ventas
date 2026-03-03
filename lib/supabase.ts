import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY

const hasSupabaseEnv = Boolean(supabaseUrl && supabaseKey)

if (!hasSupabaseEnv) {
  console.warn('⚠️ Supabase no está configurado. Agrega NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY (o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY) en .env.local')
}

export const supabase = hasSupabaseEnv
  ? createClient(supabaseUrl as string, supabaseKey as string)
  : null