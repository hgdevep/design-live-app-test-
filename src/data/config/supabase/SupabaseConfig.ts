import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export class SupabaseConfig {
  static createClient(_access: 'public' = 'public'): SupabaseClient {
    const url = import.meta.env.VITE_SUPABASE_URL
    const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

    if (!url || !publishableKey) {
      throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY')
    }

    return createClient(url, publishableKey, {
      auth: {
        storageKey: 'design-app-public-view',
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  }
}

export const publicSupabase = SupabaseConfig.createClient()
// Compatibility for migrated repositories: this app has no private/Auth client.
export const supabase = publicSupabase
