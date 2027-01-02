import { createClient } from "@supabase/supabase-js"

import { recoveryPage, recoveryLink } from "../features/recovery"

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const supabase = url?.startsWith("https://") && key?.startsWith("sb_publishable_")
  ? createClient(url, key, recoveryPage ? {
      auth: { persistSession: false, storageKey: "qarena-recovery",
        detectSessionInUrl: recoveryLink, autoRefreshToken: false },
    } : undefined)
  : null
