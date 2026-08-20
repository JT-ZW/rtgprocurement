import { createClient } from '@supabase/supabase-js';
import { getServiceSupabaseConfig } from '$lib/server/supabase-config';

type AuditEvent = {
  userType: 'admin' | 'vendor' | 'system';
  adminId?: string | null;
  supplierId?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  action: string;
  description: string;
  resourceType: string;
  resourceId?: string | null;
  resourceName?: string | null;
  metadata?: Record<string, unknown>;
};

/**
 * Best-effort audit writer for server-side actions that use the service role.
 * Audit failures are logged but never turn a successful business action into
 * a failed request.
 */
export async function writeAuditEvent(event: AuditEvent) {
  try {
    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    const { error } = await service.from('audit_logs').insert({
      user_type: event.userType,
      admin_id: event.adminId ?? null,
      supplier_id: event.supplierId ?? null,
      admin_email: event.userType === 'admin' ? event.userEmail ?? null : null,
      user_email: event.userEmail ?? null,
      user_name: event.userName ?? null,
      action: event.action,
      action_description: event.description,
      resource_type: event.resourceType,
      resource_id: event.resourceId ?? null,
      resource_name: event.resourceName ?? null,
      target_type: event.resourceType,
      target_id: event.resourceId ?? null,
      metadata: event.metadata ?? {}
    });
    if (error) console.error('Audit event could not be written', error);
    return error ?? null;
  } catch (error) {
    console.error('Audit event could not be written', error);
    return error instanceof Error ? error : new Error('Audit event could not be written');
  }
}
