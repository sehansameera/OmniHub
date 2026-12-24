import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
export const configured = Boolean(url && key);
export const supabase = configured ? createClient(url!, key!) : null;
export function client() {
  if (!supabase)
    throw Error(
      "Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY before building OmniHub.",
    );
  return supabase;
}
