import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Если переменные не заданы, приложение показывает понятное сообщение вместо белого экрана.
export const isSupabaseConfigured = Boolean(url && publishableKey);

export const supabase = createClient(url ?? "http://localhost", publishableKey ?? "missing-key", {
  auth: {
    flowType: "pkce",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
