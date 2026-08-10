import { error, redirect } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { getServiceSupabaseConfig } from '$lib/server/supabase-config';

export const GET = async ({ locals, params }) => {
  const { user } = await locals.safeGetSession();
  if (!user) throw redirect(303, '/admin/login');

  const { data: admin } = await locals.supabase
    .from('admin_users')
    .select('id,is_active')
    .eq('auth_user_id', user.id)
    .maybeSingle();
  if (!admin?.is_active) throw redirect(303, '/admin/login');

  const { url, serviceRoleKey } = getServiceSupabaseConfig();
  const service = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
  const { data: batch, error: batchError } = await service
    .from('price_benchmark_upload_batches')
    .select('storage_path')
    .eq('id', params.id)
    .maybeSingle();
  if (batchError || !batch?.storage_path) throw error(404, 'Quotation document not found');

  const { data: signed, error: signedError } = await service.storage
    .from('price-quotations')
    .createSignedUrl(batch.storage_path, 300);
  if (signedError || !signed?.signedUrl) throw error(500, 'Quotation document could not be opened');
  throw redirect(302, signed.signedUrl);
};
