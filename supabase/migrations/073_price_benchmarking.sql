-- Price Benchmark MVP: standardized item catalogue and immutable price observations.
-- Every observation keeps the supplier's original quoted amount while exposing a
-- normalized price per catalogue unit for like-for-like comparison.
BEGIN;

CREATE TABLE IF NOT EXISTS public.price_benchmark_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_code TEXT NOT NULL UNIQUE,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'OTHER',
  specification TEXT,
  standard_uom TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT price_benchmark_items_code_format CHECK (item_code ~ '^[A-Z0-9][A-Z0-9._-]{2,59}$'),
  CONSTRAINT price_benchmark_items_name_length CHECK (char_length(trim(item_name)) BETWEEN 2 AND 200),
  CONSTRAINT price_benchmark_items_uom_length CHECK (char_length(trim(standard_uom)) BETWEEN 1 AND 40)
);

CREATE TABLE IF NOT EXISTS public.price_benchmark_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.price_benchmark_items(id) ON DELETE RESTRICT,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  supplier_name TEXT NOT NULL,
  supplier_region TEXT NOT NULL,
  destination_property TEXT,
  quoted_amount NUMERIC(18, 6) NOT NULL,
  quoted_quantity NUMERIC(18, 6) NOT NULL,
  quoted_uom TEXT NOT NULL,
  conversion_factor NUMERIC(18, 6) NOT NULL DEFAULT 1,
  standard_uom_snapshot TEXT NOT NULL,
  normalized_price NUMERIC(24, 8) GENERATED ALWAYS AS (
    quoted_amount / NULLIF(quoted_quantity * conversion_factor, 0)
  ) STORED,
  currency TEXT NOT NULL DEFAULT 'USD',
  quote_date DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until DATE,
  tax_included BOOLEAN NOT NULL DEFAULT FALSE,
  delivery_included BOOLEAN NOT NULL DEFAULT FALSE,
  source_type TEXT NOT NULL DEFAULT 'MANUAL',
  source_file_name TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  entered_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT price_benchmark_observations_amount_positive CHECK (quoted_amount > 0),
  CONSTRAINT price_benchmark_observations_quantity_positive CHECK (quoted_quantity > 0),
  CONSTRAINT price_benchmark_observations_factor_positive CHECK (conversion_factor > 0),
  CONSTRAINT price_benchmark_observations_currency CHECK (currency IN ('USD', 'ZIG', 'ZAR')),
  CONSTRAINT price_benchmark_observations_source CHECK (source_type IN ('MANUAL', 'UPLOAD', 'SMARTQUOTE')),
  CONSTRAINT price_benchmark_observations_status CHECK (status IN ('ACTIVE', 'RETIRED')),
  CONSTRAINT price_benchmark_observations_dates CHECK (valid_until IS NULL OR valid_until >= quote_date),
  CONSTRAINT price_benchmark_observations_supplier_name_length CHECK (char_length(trim(supplier_name)) BETWEEN 2 AND 200),
  CONSTRAINT price_benchmark_observations_region_length CHECK (char_length(trim(supplier_region)) BETWEEN 2 AND 120),
  CONSTRAINT price_benchmark_observations_uom_length CHECK (char_length(trim(quoted_uom)) BETWEEN 1 AND 40)
);

CREATE INDEX IF NOT EXISTS idx_price_benchmark_items_active
  ON public.price_benchmark_items (is_active, item_name);
CREATE INDEX IF NOT EXISTS idx_price_benchmark_observations_item_date
  ON public.price_benchmark_observations (item_id, currency, quote_date DESC);
CREATE INDEX IF NOT EXISTS idx_price_benchmark_observations_supplier
  ON public.price_benchmark_observations (supplier_id, supplier_name);
CREATE INDEX IF NOT EXISTS idx_price_benchmark_observations_region
  ON public.price_benchmark_observations (supplier_region, destination_property);

ALTER TABLE public.price_benchmark_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_benchmark_observations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "price_benchmark_items_admin_select" ON public.price_benchmark_items;
CREATE POLICY "price_benchmark_items_admin_select" ON public.price_benchmark_items
  FOR SELECT TO authenticated
  USING (public.is_procurement_admin());

DROP POLICY IF EXISTS "price_benchmark_observations_admin_select" ON public.price_benchmark_observations;
CREATE POLICY "price_benchmark_observations_admin_select" ON public.price_benchmark_observations
  FOR SELECT TO authenticated
  USING (public.is_procurement_admin());

GRANT SELECT ON public.price_benchmark_items TO authenticated;
GRANT SELECT ON public.price_benchmark_observations TO authenticated;

CREATE OR REPLACE FUNCTION public.create_price_benchmark_item_baas(
  p_item_code TEXT,
  p_item_name TEXT,
  p_category TEXT,
  p_specification TEXT,
  p_standard_uom TEXT
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID;
  v_item_id UUID;
  v_code TEXT;
BEGIN
  v_admin_id := public.current_admin_id();
  IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE id = v_admin_id AND role::TEXT IN ('SYSTEM_ADMIN', 'PROCUREMENT_MANAGER') AND is_active = TRUE
  ) THEN RAISE EXCEPTION 'Procurement Manager access required'; END IF;

  v_code := upper(regexp_replace(trim(p_item_code), '\s+', '-', 'g'));
  IF v_code !~ '^[A-Z0-9][A-Z0-9._-]{2,59}$' THEN
    RAISE EXCEPTION 'Use an item code with 3-60 letters, numbers, dots, underscores, or hyphens';
  END IF;
  IF char_length(trim(p_item_name)) < 2 THEN RAISE EXCEPTION 'Item name is required'; END IF;
  IF char_length(trim(p_standard_uom)) < 1 THEN RAISE EXCEPTION 'Standard unit of measure is required'; END IF;

  INSERT INTO public.price_benchmark_items (item_code, item_name, category, specification, standard_uom, created_by)
  VALUES (v_code, trim(p_item_name), COALESCE(NULLIF(trim(p_category), ''), 'OTHER'), NULLIF(trim(p_specification), ''), trim(p_standard_uom), v_admin_id)
  RETURNING id INTO v_item_id;

  INSERT INTO public.audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  SELECT v_admin_id, email, 'PRICE_BENCHMARK_ITEM_CREATED', 'price_benchmark_item', v_item_id,
    jsonb_build_object('item_code', v_code, 'item_name', trim(p_item_name), 'standard_uom', trim(p_standard_uom))
  FROM public.admin_users WHERE id = v_admin_id;

  RETURN v_item_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_price_benchmark_observation_baas(
  p_item_id UUID,
  p_supplier_id UUID,
  p_supplier_name TEXT,
  p_supplier_region TEXT,
  p_destination_property TEXT,
  p_quoted_amount NUMERIC,
  p_quoted_quantity NUMERIC,
  p_quoted_uom TEXT,
  p_conversion_factor NUMERIC,
  p_currency TEXT,
  p_quote_date DATE,
  p_valid_until DATE,
  p_tax_included BOOLEAN,
  p_delivery_included BOOLEAN,
  p_notes TEXT
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID;
  v_observation_id UUID;
  v_item RECORD;
BEGIN
  v_admin_id := public.current_admin_id();
  IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  SELECT id, item_code, item_name, standard_uom INTO v_item
  FROM public.price_benchmark_items WHERE id = p_item_id AND is_active = TRUE;
  IF v_item.id IS NULL THEN RAISE EXCEPTION 'Select an active benchmark item'; END IF;
  IF char_length(trim(COALESCE(p_supplier_name, ''))) < 2 THEN RAISE EXCEPTION 'Supplier name is required'; END IF;
  IF char_length(trim(COALESCE(p_supplier_region, ''))) < 2 THEN RAISE EXCEPTION 'Supplier region is required'; END IF;
  IF p_quoted_amount IS NULL OR p_quoted_amount <= 0 THEN RAISE EXCEPTION 'Quoted amount must be greater than zero'; END IF;
  IF p_quoted_quantity IS NULL OR p_quoted_quantity <= 0 THEN RAISE EXCEPTION 'Quoted quantity must be greater than zero'; END IF;
  IF p_conversion_factor IS NULL OR p_conversion_factor <= 0 THEN RAISE EXCEPTION 'Conversion factor must be greater than zero'; END IF;
  IF p_currency NOT IN ('USD', 'ZIG', 'ZAR') THEN RAISE EXCEPTION 'Unsupported currency'; END IF;
  IF p_valid_until IS NOT NULL AND p_valid_until < COALESCE(p_quote_date, CURRENT_DATE) THEN RAISE EXCEPTION 'Validity date cannot be before quote date'; END IF;

  INSERT INTO public.price_benchmark_observations (
    item_id, supplier_id, supplier_name, supplier_region, destination_property,
    quoted_amount, quoted_quantity, quoted_uom, conversion_factor, standard_uom_snapshot,
    currency, quote_date, valid_until, tax_included, delivery_included, notes, entered_by
  ) VALUES (
    p_item_id, p_supplier_id, trim(p_supplier_name), trim(p_supplier_region), NULLIF(trim(p_destination_property), ''),
    p_quoted_amount, p_quoted_quantity, trim(p_quoted_uom), p_conversion_factor, v_item.standard_uom,
    p_currency, COALESCE(p_quote_date, CURRENT_DATE), p_valid_until, COALESCE(p_tax_included, FALSE),
    COALESCE(p_delivery_included, FALSE), NULLIF(trim(p_notes), ''), v_admin_id
  ) RETURNING id INTO v_observation_id;

  INSERT INTO public.audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  SELECT v_admin_id, email, 'PRICE_BENCHMARK_OBSERVATION_CREATED', 'price_benchmark_observation', v_observation_id,
    jsonb_build_object('item_id', p_item_id, 'item_code', v_item.item_code, 'supplier_name', trim(p_supplier_name),
      'supplier_region', trim(p_supplier_region), 'quoted_amount', p_quoted_amount, 'quoted_quantity', p_quoted_quantity,
      'quoted_uom', trim(p_quoted_uom), 'standard_uom', v_item.standard_uom, 'currency', p_currency,
      'quote_date', COALESCE(p_quote_date, CURRENT_DATE))
  FROM public.admin_users WHERE id = v_admin_id;

  RETURN v_observation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_price_benchmark_item_baas(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_price_benchmark_observation_baas(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT, DATE, DATE, BOOLEAN, BOOLEAN, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_price_benchmark_item_baas(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_price_benchmark_observation_baas(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, TEXT, DATE, DATE, BOOLEAN, BOOLEAN, TEXT) TO authenticated;

COMMIT;
