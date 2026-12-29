import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined

/** Null when the app is built without Supabase settings, which puts it in demo mode. */
export const supabase = url && key ? createClient(url, key) : null
