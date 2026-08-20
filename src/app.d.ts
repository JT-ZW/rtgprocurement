import type { Session, SupabaseClient, User } from '@supabase/supabase-js';

declare global {
  namespace App {
    interface Locals {
      supabase: SupabaseClient;
      safeGetSession(): Promise<{ session: Session | null; user: User | null }>;
      getIdentity(): Promise<{
        user: User | null;
        admin: { id: string; auth_user_id: string; email: string; full_name: string | null; role: string; is_active: boolean } | null;
        supplier: Record<string, any> | null;
      }>;
    }
    interface PageData {
      user?: { id: string; email: string | null } | null;
      role?: string | null;
      profile?: Record<string, unknown> | null;
    }
  }
}

export {};
