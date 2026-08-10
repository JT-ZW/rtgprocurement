-- Price Benchmark security hardening: remove any legacy public policies and
-- make benchmark data available only to authorised procurement administrators.
BEGIN;

DO $$
DECLARE
  policy_record RECORD;
BEGIN
  FOR policy_record IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'price_benchmark_items',
        'price_benchmark_observations',
        'price_benchmark_upload_batches',
        'price_benchmark_upload_lines'
      )
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      policy_record.policyname,
      policy_record.schemaname,
      policy_record.tablename
    );
  END LOOP;
END;
$$;

ALTER TABLE public.price_benchmark_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_benchmark_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_benchmark_upload_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_benchmark_upload_lines ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON public.price_benchmark_items FROM anon, public;
REVOKE ALL PRIVILEGES ON public.price_benchmark_observations FROM anon, public;
REVOKE ALL PRIVILEGES ON public.price_benchmark_upload_batches FROM anon, public;
REVOKE ALL PRIVILEGES ON public.price_benchmark_upload_lines FROM anon, public;

GRANT SELECT ON public.price_benchmark_items TO authenticated;
GRANT SELECT ON public.price_benchmark_observations TO authenticated;
GRANT SELECT ON public.price_benchmark_upload_batches TO authenticated;
GRANT SELECT ON public.price_benchmark_upload_lines TO authenticated;

CREATE POLICY "price_benchmark_items_admin_select" ON public.price_benchmark_items
  FOR SELECT TO authenticated
  USING (public.is_procurement_admin());

CREATE POLICY "price_benchmark_observations_admin_select" ON public.price_benchmark_observations
  FOR SELECT TO authenticated
  USING (public.is_procurement_admin());

CREATE POLICY "price_benchmark_batches_admin_select" ON public.price_benchmark_upload_batches
  FOR SELECT TO authenticated
  USING (public.is_procurement_admin());

CREATE POLICY "price_benchmark_lines_admin_select" ON public.price_benchmark_upload_lines
  FOR SELECT TO authenticated
  USING (public.is_procurement_admin());

COMMIT;
