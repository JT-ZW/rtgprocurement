-- Price Benchmark workflows: quotation documents, staged line validation,
-- publication, item management, and source-document lineage.
BEGIN;

ALTER TABLE public.price_benchmark_observations
  ADD COLUMN IF NOT EXISTS source_batch_id UUID,
  ADD COLUMN IF NOT EXISTS source_document_path TEXT,
  ADD COLUMN IF NOT EXISTS quality_flags JSONB NOT NULL DEFAULT '{}'::JSONB;

CREATE TABLE IF NOT EXISTS public.price_benchmark_upload_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'REVIEW',
  uploaded_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT price_benchmark_batches_status CHECK (status IN ('REVIEW', 'PUBLISHED', 'REJECTED')),
  CONSTRAINT price_benchmark_batches_file_size CHECK (file_size > 0 AND file_size <= 20971520)
);

CREATE TABLE IF NOT EXISTS public.price_benchmark_upload_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.price_benchmark_upload_batches(id) ON DELETE CASCADE,
  line_number INTEGER NOT NULL,
  item_id UUID REFERENCES public.price_benchmark_items(id) ON DELETE RESTRICT,
  raw_item_name TEXT,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  supplier_name TEXT,
  supplier_region TEXT,
  destination_property TEXT,
  quoted_amount NUMERIC(18, 6),
  quoted_quantity NUMERIC(18, 6),
  quoted_uom TEXT,
  conversion_factor NUMERIC(18, 6) DEFAULT 1,
  normalized_price NUMERIC(24, 8) GENERATED ALWAYS AS (
    quoted_amount / NULLIF(quoted_quantity * conversion_factor, 0)
  ) STORED,
  currency TEXT,
  quote_date DATE,
  valid_until DATE,
  tax_included BOOLEAN NOT NULL DEFAULT FALSE,
  delivery_included BOOLEAN NOT NULL DEFAULT FALSE,
  validation_status TEXT NOT NULL DEFAULT 'VALID',
  validation_messages TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  quality_flags JSONB NOT NULL DEFAULT '{}'::JSONB,
  observation_id UUID REFERENCES public.price_benchmark_observations(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT price_benchmark_lines_status CHECK (validation_status IN ('VALID', 'INVALID', 'DUPLICATE')),
  CONSTRAINT price_benchmark_lines_currency CHECK (currency IS NULL OR currency IN ('USD', 'ZIG', 'ZAR')),
  CONSTRAINT price_benchmark_lines_amount_positive CHECK (quoted_amount IS NULL OR quoted_amount > 0),
  CONSTRAINT price_benchmark_lines_quantity_positive CHECK (quoted_quantity IS NULL OR quoted_quantity > 0),
  CONSTRAINT price_benchmark_lines_factor_positive CHECK (conversion_factor IS NULL OR conversion_factor > 0),
  CONSTRAINT price_benchmark_lines_unique_line UNIQUE (batch_id, line_number)
);

ALTER TABLE public.price_benchmark_observations
  DROP CONSTRAINT IF EXISTS price_benchmark_observations_source_batch_fk;
ALTER TABLE public.price_benchmark_observations
  ADD CONSTRAINT price_benchmark_observations_source_batch_fk
  FOREIGN KEY (source_batch_id) REFERENCES public.price_benchmark_upload_batches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_price_benchmark_batches_status
  ON public.price_benchmark_upload_batches (status, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_price_benchmark_lines_batch_status
  ON public.price_benchmark_upload_lines (batch_id, validation_status, line_number);
CREATE INDEX IF NOT EXISTS idx_price_benchmark_observations_source_batch
  ON public.price_benchmark_observations (source_batch_id);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'price-quotations', 'price-quotations', FALSE, 20971520,
  ARRAY[
    'application/pdf', 'text/csv', 'application/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg', 'image/png'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

ALTER TABLE public.price_benchmark_upload_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_benchmark_upload_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "price_benchmark_batches_admin_select" ON public.price_benchmark_upload_batches;
CREATE POLICY "price_benchmark_batches_admin_select" ON public.price_benchmark_upload_batches
  FOR SELECT TO authenticated
  USING (public.is_procurement_admin());

DROP POLICY IF EXISTS "price_benchmark_lines_admin_select" ON public.price_benchmark_upload_lines;
CREATE POLICY "price_benchmark_lines_admin_select" ON public.price_benchmark_upload_lines
  FOR SELECT TO authenticated
  USING (public.is_procurement_admin());

GRANT SELECT ON public.price_benchmark_upload_batches TO authenticated;
GRANT SELECT ON public.price_benchmark_upload_lines TO authenticated;

CREATE OR REPLACE FUNCTION public.update_price_benchmark_item_baas(
  p_item_id UUID,
  p_item_name TEXT,
  p_category TEXT,
  p_specification TEXT,
  p_standard_uom TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_admin_id UUID;
BEGIN
  v_admin_id := public.current_admin_id();
  IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE id = v_admin_id AND role::TEXT IN ('SYSTEM_ADMIN', 'PROCUREMENT_MANAGER') AND is_active = TRUE
  ) THEN RAISE EXCEPTION 'Procurement Manager access required'; END IF;
  IF char_length(trim(COALESCE(p_item_name, ''))) < 2 THEN RAISE EXCEPTION 'Item name is required'; END IF;
  IF char_length(trim(COALESCE(p_standard_uom, ''))) < 1 THEN RAISE EXCEPTION 'Standard unit of measure is required'; END IF;

  UPDATE public.price_benchmark_items SET
    item_name = trim(p_item_name), category = COALESCE(NULLIF(trim(p_category), ''), 'OTHER'),
    specification = NULLIF(trim(p_specification), ''), standard_uom = trim(p_standard_uom), updated_at = NOW()
  WHERE id = p_item_id AND is_active = TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active benchmark item not found'; END IF;

  INSERT INTO public.audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  SELECT v_admin_id, email, 'PRICE_BENCHMARK_ITEM_UPDATED', 'price_benchmark_item', p_item_id,
    jsonb_build_object('item_name', trim(p_item_name), 'category', COALESCE(NULLIF(trim(p_category), ''), 'OTHER'), 'standard_uom', trim(p_standard_uom))
  FROM public.admin_users WHERE id = v_admin_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.retire_price_benchmark_item_baas(p_item_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_admin_id UUID;
BEGIN
  v_admin_id := public.current_admin_id();
  IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE id = v_admin_id AND role::TEXT IN ('SYSTEM_ADMIN', 'PROCUREMENT_MANAGER') AND is_active = TRUE
  ) THEN RAISE EXCEPTION 'Procurement Manager access required'; END IF;
  UPDATE public.price_benchmark_items SET is_active = FALSE, updated_at = NOW()
  WHERE id = p_item_id AND is_active = TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active benchmark item not found'; END IF;
  INSERT INTO public.audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  SELECT v_admin_id, email, 'PRICE_BENCHMARK_ITEM_RETIRED', 'price_benchmark_item', p_item_id, '{}'::JSONB
  FROM public.admin_users WHERE id = v_admin_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_price_benchmark_batch_baas(p_batch_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID;
  v_batch RECORD;
  v_count INTEGER;
BEGIN
  v_admin_id := public.current_admin_id();
  IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE id = v_admin_id AND role::TEXT IN ('SYSTEM_ADMIN', 'PROCUREMENT_MANAGER') AND is_active = TRUE
  ) THEN RAISE EXCEPTION 'Only procurement managers and system administrators can publish quotation batches'; END IF;
  SELECT * INTO v_batch FROM public.price_benchmark_upload_batches WHERE id = p_batch_id AND status = 'REVIEW';
  IF v_batch.id IS NULL THEN RAISE EXCEPTION 'Quotation batch is not awaiting review'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.price_benchmark_upload_lines
    WHERE batch_id = p_batch_id AND validation_status <> 'VALID'
  ) THEN RAISE EXCEPTION 'Resolve invalid or duplicate lines before publishing this batch'; END IF;

  INSERT INTO public.price_benchmark_observations (
    item_id, supplier_id, supplier_name, supplier_region, destination_property,
    quoted_amount, quoted_quantity, quoted_uom, conversion_factor, standard_uom_snapshot,
    currency, quote_date, valid_until, tax_included, delivery_included, source_type,
    source_file_name, source_document_path, source_batch_id, quality_flags, notes, entered_by
  )
  SELECT line.item_id, line.supplier_id, line.supplier_name, line.supplier_region, line.destination_property,
    line.quoted_amount, line.quoted_quantity, line.quoted_uom, line.conversion_factor, item.standard_uom,
    line.currency, line.quote_date, line.valid_until, line.tax_included, line.delivery_included, 'UPLOAD',
    v_batch.file_name, v_batch.storage_path, v_batch.id, line.quality_flags, NULLIF(line.raw_item_name, ''), v_admin_id
  FROM public.price_benchmark_upload_lines line
  JOIN public.price_benchmark_items item ON item.id = line.item_id AND item.is_active = TRUE
  WHERE line.batch_id = p_batch_id AND line.validation_status = 'VALID';
  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE public.price_benchmark_upload_batches SET status = 'PUBLISHED', published_at = NOW() WHERE id = p_batch_id;
  UPDATE public.price_benchmark_upload_lines line SET observation_id = observation.id
  FROM public.price_benchmark_observations observation
  WHERE observation.source_batch_id = p_batch_id AND observation.item_id = line.item_id
    AND observation.supplier_name = line.supplier_name AND observation.quote_date = line.quote_date
    AND line.batch_id = p_batch_id;

  INSERT INTO public.audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  SELECT v_admin_id, email, 'PRICE_BENCHMARK_BATCH_PUBLISHED', 'price_benchmark_upload_batch', p_batch_id,
    jsonb_build_object('file_name', v_batch.file_name, 'observation_count', v_count)
  FROM public.admin_users WHERE id = v_admin_id;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.update_price_benchmark_item_baas(UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.retire_price_benchmark_item_baas(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publish_price_benchmark_batch_baas(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_price_benchmark_item_baas(UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.retire_price_benchmark_item_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_price_benchmark_batch_baas(UUID) TO authenticated;

COMMIT;
