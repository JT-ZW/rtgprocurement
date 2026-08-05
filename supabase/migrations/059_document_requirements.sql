-- Authoritative supplier document requirements.
-- Groups support "one of these documents" rules used by category compliance.

BEGIN;

CREATE TABLE IF NOT EXISTS public.document_requirement_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_code TEXT NOT NULL UNIQUE,
  supplier_type TEXT CHECK (supplier_type IN ('LOCAL', 'FOREIGN', 'LOCAL_FARMER')),
  category TEXT,
  scope TEXT NOT NULL CHECK (scope IN ('STATUTORY', 'CATEGORY')),
  label TEXT NOT NULL,
  description TEXT,
  is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
  requirement_level TEXT NOT NULL DEFAULT 'MANDATORY_COMPLIANCE',
  sort_order INTEGER NOT NULL DEFAULT 0,
  CHECK ((scope = 'STATUTORY' AND supplier_type IS NOT NULL) OR (scope = 'CATEGORY' AND category IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.document_requirement_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.document_requirement_groups(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  label TEXT NOT NULL,
  requires_expiry BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (group_id, document_type)
);

CREATE INDEX IF NOT EXISTS idx_requirement_groups_type
  ON public.document_requirement_groups(supplier_type) WHERE supplier_type IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_requirement_groups_category
  ON public.document_requirement_groups(category) WHERE category IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_requirement_options_group ON public.document_requirement_options(group_id);

ALTER TABLE public.document_requirement_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_requirement_options ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "requirements_authenticated_read" ON public.document_requirement_groups;
CREATE POLICY "requirements_authenticated_read" ON public.document_requirement_groups
  FOR SELECT TO authenticated USING (TRUE);
DROP POLICY IF EXISTS "requirement_options_authenticated_read" ON public.document_requirement_options;
CREATE POLICY "requirement_options_authenticated_read" ON public.document_requirement_options
  FOR SELECT TO authenticated USING (TRUE);

REVOKE ALL ON public.document_requirement_groups, public.document_requirement_options FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.document_requirement_groups, public.document_requirement_options FROM authenticated;
GRANT SELECT ON public.document_requirement_groups, public.document_requirement_options TO authenticated;

-- Seed statutory groups. Each statutory group has one acceptable document.
INSERT INTO public.document_requirement_groups
  (group_code, supplier_type, scope, label, description, is_mandatory, requirement_level, sort_order)
VALUES
  ('LOCAL_COMPANY_PROFILE','LOCAL','STATUTORY','Company profile',NULL,TRUE,'MANDATORY_COMPLIANCE',10),
  ('LOCAL_INCORPORATION','LOCAL','STATUTORY','Certificate of incorporation',NULL,TRUE,'MANDATORY_COMPLIANCE',20),
  ('LOCAL_DIRECTORS','LOCAL','STATUTORY','CR14 or CR6',NULL,TRUE,'MANDATORY_COMPLIANCE',30),
  ('LOCAL_REGISTERED_ADDRESS','LOCAL','STATUTORY','CR5',NULL,TRUE,'MANDATORY_COMPLIANCE',40),
  ('LOCAL_ADDRESS_PROOF','LOCAL','STATUTORY','Physical address proof',NULL,TRUE,'MANDATORY_COMPLIANCE',50),
  ('LOCAL_VAT','LOCAL','STATUTORY','VAT certificate',NULL,TRUE,'MANDATORY_COMPLIANCE',60),
  ('LOCAL_TAX','LOCAL','STATUTORY','Tax clearance certificate',NULL,TRUE,'MANDATORY_COMPLIANCE',70),
  ('LOCAL_FDMS','LOCAL','STATUTORY','FDMS compliance proof',NULL,TRUE,'MANDATORY_COMPLIANCE',80),
  ('LOCAL_DIRECTOR_ID','LOCAL','STATUTORY','Director ID or passport copy',NULL,TRUE,'MANDATORY_COMPLIANCE',90),
  ('FOREIGN_COMPANY_PROFILE','FOREIGN','STATUTORY','Company profile',NULL,TRUE,'MANDATORY_COMPLIANCE',10),
  ('FOREIGN_INCORPORATION','FOREIGN','STATUTORY','Certificate of incorporation or equivalent',NULL,TRUE,'MANDATORY_COMPLIANCE',20),
  ('FOREIGN_DIRECTORS','FOREIGN','STATUTORY','Statutory list of directors',NULL,TRUE,'MANDATORY_COMPLIANCE',30),
  ('FOREIGN_ADDRESS','FOREIGN','STATUTORY','Physical address proof',NULL,TRUE,'MANDATORY_COMPLIANCE',40),
  ('FOREIGN_TAX','FOREIGN','STATUTORY','Foreign tax compliance certificate',NULL,TRUE,'MANDATORY_COMPLIANCE',50),
  ('FOREIGN_DIRECTOR_ID','FOREIGN','STATUTORY','Director ID or passport copy',NULL,TRUE,'MANDATORY_COMPLIANCE',60),
  ('FARMER_ID','LOCAL_FARMER','STATUTORY','ID or passport copy',NULL,TRUE,'MANDATORY_COMPLIANCE',10),
  ('FARMER_LAND','LOCAL_FARMER','STATUTORY','Offer letter, title deeds, or village head letter',NULL,TRUE,'MANDATORY_COMPLIANCE',20),
  ('FARMER_APPLICATION','LOCAL_FARMER','STATUTORY','Signed supplier application form',NULL,TRUE,'MANDATORY_COMPLIANCE',30)
ON CONFLICT (group_code) DO UPDATE SET
  label = EXCLUDED.label, description = EXCLUDED.description,
  is_mandatory = EXCLUDED.is_mandatory, requirement_level = EXCLUDED.requirement_level,
  sort_order = EXCLUDED.sort_order;

-- Seed the certification groups from the legacy compliance schedule.
INSERT INTO public.document_requirement_groups
  (group_code, category, scope, label, description, is_mandatory, requirement_level, sort_order)
VALUES
  ('CAT_CLEANING_QUALITY','CLEANING_EQUIPMENT_SUPPLIERS','CATEGORY','Quality assurance','ISO 9001 or manufacturer quality certification',FALSE,'PREFERRED_CERTIFICATION',200),
  ('CAT_CONSTRUCTION_SAFETY','CONSTRUCTION_CONTRACTORS','CATEGORY','Health and safety management','ISO 45001 or NSSA compliance',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_DAIRY_SAFETY','DAIRY_SUPPLIERS','CATEGORY','Food safety - dairy','HACCP or ISO 22000',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_ELECTRICAL_SAFETY','ELECTRICAL_CONTRACTORS','CATEGORY','Electrical safety certification','Licensed electrician certification',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_ENERGY_RENEWABLE','ENERGY_SUPPLIERS','CATEGORY','Renewable energy certification','Renewable energy or carbon reduction evidence',FALSE,'FUTURE_SUSTAINABILITY',200),
  ('CAT_FOOD_SAFETY','FOOD_BEVERAGE_SUPPLIERS','CATEGORY','Food safety management','HACCP, ISO 22000, or FSSC 22000',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_PRODUCE_GAP','FRUIT_VEGETABLE_SUPPLIERS','CATEGORY','Good agricultural practices','Global GAP certification',FALSE,'PREFERRED_CERTIFICATION',200),
  ('CAT_FURNITURE_QUALITY','FURNITURE_SUPPLIERS','CATEGORY','Product quality','ISO 9001 or product warranty',FALSE,'PREFERRED_CERTIFICATION',200),
  ('CAT_LINEN_QUALITY','HOTEL_GUEST_LINEN','CATEGORY','Textile quality','OEKO-TEX, GOTS/BCI, or ISO 9001',TRUE,'PREFERRED_CERTIFICATION',200),
  ('CAT_AMENITIES_QUALITY','HOTEL_GUEST_AMENITIES','CATEGORY','Product quality assurance','ISO 9001 or product quality certification',TRUE,'PREFERRED_CERTIFICATION',200),
  ('CAT_CHEMICAL_SAFETY','HOUSEKEEPING_CHEMICALS','CATEGORY','Chemical safety','Material Safety Data Sheets',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_ICT_SECURITY','ICT_TECHNOLOGY','CATEGORY','Information security','ISO 27001 or industry certification',FALSE,'PREFERRED_CERTIFICATION',200),
  ('CAT_KITCHEN_SAFETY','KITCHEN_EQUIPMENT','CATEGORY','Kitchen equipment safety','CE or SABS certification',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_LANDSCAPING_ENV','LANDSCAPING_GARDENING','CATEGORY','Environmental sustainability','Environmental licence or eco-landscaping certification',FALSE,'PREFERRED_CERTIFICATION',200),
  ('CAT_LAUNDRY_ENV','LAUNDRY_SERVICES','CATEGORY','Environmental management','ISO 14001 or environmental licence',TRUE,'PREFERRED_CERTIFICATION',200),
  ('CAT_MEAT_HYGIENE','MEAT_SUPPLIERS','CATEGORY','Meat inspection and hygiene','Veterinary health certificate or HACCP',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_PPE_SAFETY','PPE_SUPPLIERS','CATEGORY','PPE safety standards','ISO 9001 or PPE certification',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_PEST_LICENSE','PEST_CONTROL','CATEGORY','Pest control licensing','Pest control chemical licence',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_PLUMBING_LICENSE','PLUMBING_CONTRACTORS','CATEGORY','Plumbing compliance','Licensed plumber certification',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_SECURITY_LICENSE','SECURITY_SERVICES','CATEGORY','Security operations compliance','Registered security company licence',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_TRANSPORT_SAFETY','TRANSPORT_LOGISTICS','CATEGORY','Vehicle and driver safety','Roadworthiness or transport operator licence',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_WASTE_ENV','WASTE_MANAGEMENT','CATEGORY','Waste disposal and recycling','Environmental licence or ISO 14001',TRUE,'MANDATORY_COMPLIANCE',200),
  ('CAT_ROPE_SAFETY','ROPE_ACCESS','CATEGORY','Rope access and working at height','Accepted work-at-height safety evidence',TRUE,'MANDATORY_COMPLIANCE',200)
ON CONFLICT (group_code) DO UPDATE SET
  label = EXCLUDED.label, description = EXCLUDED.description,
  is_mandatory = EXCLUDED.is_mandatory, requirement_level = EXCLUDED.requirement_level;

-- Helper used to insert/update options without depending on generated group UUIDs.
CREATE OR REPLACE FUNCTION public.upsert_requirement_option(
  p_group_code TEXT, p_document_type TEXT, p_label TEXT, p_requires_expiry BOOLEAN
) RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.document_requirement_options (group_id, document_type, label, requires_expiry)
  SELECT id, p_document_type, p_label, p_requires_expiry
  FROM public.document_requirement_groups WHERE group_code = p_group_code
  ON CONFLICT (group_id, document_type) DO UPDATE SET
    label = EXCLUDED.label, requires_expiry = EXCLUDED.requires_expiry;
END;
$$;

SELECT public.upsert_requirement_option('LOCAL_COMPANY_PROFILE','COMPANY_PROFILE','Company profile',FALSE);
SELECT public.upsert_requirement_option('LOCAL_INCORPORATION','CERTIFICATE_OF_INCORPORATION','Certificate of incorporation',FALSE);
SELECT public.upsert_requirement_option('LOCAL_DIRECTORS','CR14_OR_CR6','CR14 or CR6',FALSE);
SELECT public.upsert_requirement_option('LOCAL_REGISTERED_ADDRESS','CR5','CR5',FALSE);
SELECT public.upsert_requirement_option('LOCAL_ADDRESS_PROOF','PHYSICAL_ADDRESS_PROOF','Physical address proof',FALSE);
SELECT public.upsert_requirement_option('LOCAL_VAT','VAT_CERTIFICATE','VAT certificate',FALSE);
SELECT public.upsert_requirement_option('LOCAL_TAX','TAX_CLEARANCE','Tax clearance certificate',TRUE);
SELECT public.upsert_requirement_option('LOCAL_FDMS','FDMS_COMPLIANCE','FDMS compliance proof',FALSE);
SELECT public.upsert_requirement_option('LOCAL_DIRECTOR_ID','ID_PASSPORT_COPY','Director ID or passport copy',FALSE);
SELECT public.upsert_requirement_option('FOREIGN_COMPANY_PROFILE','COMPANY_PROFILE','Company profile',FALSE);
SELECT public.upsert_requirement_option('FOREIGN_INCORPORATION','CERTIFICATE_OF_INCORPORATION','Certificate of incorporation',FALSE);
SELECT public.upsert_requirement_option('FOREIGN_DIRECTORS','DIRECTORS_LIST','Statutory list of directors',FALSE);
SELECT public.upsert_requirement_option('FOREIGN_ADDRESS','PHYSICAL_ADDRESS_PROOF','Physical address proof',FALSE);
SELECT public.upsert_requirement_option('FOREIGN_TAX','TAX_COMPLIANCE_FOREIGN','Foreign tax compliance certificate',TRUE);
SELECT public.upsert_requirement_option('FOREIGN_DIRECTOR_ID','ID_PASSPORT_COPY','Director ID or passport copy',FALSE);
SELECT public.upsert_requirement_option('FARMER_ID','ID_PASSPORT_COPY','ID or passport copy',FALSE);
SELECT public.upsert_requirement_option('FARMER_LAND','OFFER_LETTER_TITLE_DEEDS','Offer letter, title deeds, or village head letter',FALSE);
SELECT public.upsert_requirement_option('FARMER_APPLICATION','APPLICATION_FORM','Signed supplier application form',FALSE);

SELECT public.upsert_requirement_option('CAT_CLEANING_QUALITY','ISO_9001','ISO 9001',TRUE);
SELECT public.upsert_requirement_option('CAT_CONSTRUCTION_SAFETY','ISO_45001','ISO 45001',TRUE);
SELECT public.upsert_requirement_option('CAT_CONSTRUCTION_SAFETY','NSSA_COMPLIANCE','NSSA compliance',TRUE);
SELECT public.upsert_requirement_option('CAT_DAIRY_SAFETY','HACCP','HACCP',TRUE);
SELECT public.upsert_requirement_option('CAT_DAIRY_SAFETY','ISO_22000','ISO 22000',TRUE);
SELECT public.upsert_requirement_option('CAT_ELECTRICAL_SAFETY','LICENSED_ELECTRICIAN_CERT','Licensed electrician certification',TRUE);
SELECT public.upsert_requirement_option('CAT_ENERGY_RENEWABLE','RENEWABLE_ENERGY_CERT','Renewable energy certification',TRUE);
SELECT public.upsert_requirement_option('CAT_FOOD_SAFETY','HACCP','HACCP',TRUE);
SELECT public.upsert_requirement_option('CAT_FOOD_SAFETY','ISO_22000','ISO 22000',TRUE);
SELECT public.upsert_requirement_option('CAT_FOOD_SAFETY','FSSC_22000','FSSC 22000',TRUE);
SELECT public.upsert_requirement_option('CAT_PRODUCE_GAP','GLOBAL_GAP_CERT','Global GAP certification',TRUE);
SELECT public.upsert_requirement_option('CAT_FURNITURE_QUALITY','ISO_9001','ISO 9001',TRUE);
SELECT public.upsert_requirement_option('CAT_FURNITURE_QUALITY','ISO_9001_PRODUCT_WARRANTY','Product warranty',FALSE);
SELECT public.upsert_requirement_option('CAT_LINEN_QUALITY','OEKO_TEX_CERT','OEKO-TEX certification',FALSE);
SELECT public.upsert_requirement_option('CAT_LINEN_QUALITY','GOTS_BCI_CERT','GOTS or BCI certification',FALSE);
SELECT public.upsert_requirement_option('CAT_LINEN_QUALITY','ISO_9001','ISO 9001',TRUE);
SELECT public.upsert_requirement_option('CAT_AMENITIES_QUALITY','ISO_9001','ISO 9001',TRUE);
SELECT public.upsert_requirement_option('CAT_AMENITIES_QUALITY','ISO_9001_PRODUCT_WARRANTY','Product quality certification',FALSE);
SELECT public.upsert_requirement_option('CAT_CHEMICAL_SAFETY','MATERIAL_SAFETY_DATA_SHEETS','Material Safety Data Sheets',FALSE);
SELECT public.upsert_requirement_option('CAT_ICT_SECURITY','ISO_27001','ISO 27001',TRUE);
SELECT public.upsert_requirement_option('CAT_ICT_SECURITY','INDUSTRY_CERTIFICATION','Industry certification',TRUE);
SELECT public.upsert_requirement_option('CAT_KITCHEN_SAFETY','CE_SABS_CERT','CE or SABS certification',TRUE);
SELECT public.upsert_requirement_option('CAT_LANDSCAPING_ENV','ENVIRONMENTAL_LICENSE','Environmental licence',TRUE);
SELECT public.upsert_requirement_option('CAT_LANDSCAPING_ENV','ECO_LANDSCAPING_CERT','Eco-landscaping certification',TRUE);
SELECT public.upsert_requirement_option('CAT_LAUNDRY_ENV','ISO_14000','ISO 14001',TRUE);
SELECT public.upsert_requirement_option('CAT_LAUNDRY_ENV','ENVIRONMENTAL_LICENSE','Environmental licence',TRUE);
SELECT public.upsert_requirement_option('CAT_MEAT_HYGIENE','VETERINARY_HEALTH_CERT','Veterinary health certificate',TRUE);
SELECT public.upsert_requirement_option('CAT_MEAT_HYGIENE','HACCP','HACCP',TRUE);
SELECT public.upsert_requirement_option('CAT_PPE_SAFETY','ISO_9001','ISO 9001',TRUE);
SELECT public.upsert_requirement_option('CAT_PPE_SAFETY','PPE_CERTIFICATION','PPE certification',TRUE);
SELECT public.upsert_requirement_option('CAT_PEST_LICENSE','PEST_CONTROL_CHEMICAL_LICENSE','Pest control chemical licence',TRUE);
SELECT public.upsert_requirement_option('CAT_PLUMBING_LICENSE','LICENSED_PLUMBER_CERT','Licensed plumber certification',TRUE);
SELECT public.upsert_requirement_option('CAT_SECURITY_LICENSE','REGISTERED_SECURITY_LICENSE','Registered security company licence',TRUE);
SELECT public.upsert_requirement_option('CAT_TRANSPORT_SAFETY','ROADWORTHINESS_CERT','Roadworthiness certificate',TRUE);
SELECT public.upsert_requirement_option('CAT_TRANSPORT_SAFETY','TRANSPORT_OPERATORS_LICENSE','Transport operator licence',TRUE);
SELECT public.upsert_requirement_option('CAT_WASTE_ENV','ENVIRONMENTAL_LICENSE','Environmental licence',TRUE);
SELECT public.upsert_requirement_option('CAT_WASTE_ENV','ISO_14000','ISO 14001',TRUE);
SELECT public.upsert_requirement_option('CAT_ROPE_SAFETY','IRATA_CERT','IRATA certification',TRUE);
SELECT public.upsert_requirement_option('CAT_ROPE_SAFETY','WORKING_AT_HEIGHTS_CERT','Working at heights certification',TRUE);
SELECT public.upsert_requirement_option('CAT_ROPE_SAFETY','PUBLIC_LIABILITY_INSURANCE','Public liability insurance',TRUE);
SELECT public.upsert_requirement_option('CAT_ROPE_SAFETY','SAFETY_METHOD_STATEMENT','Safety method statement',FALSE);
SELECT public.upsert_requirement_option('CAT_ROPE_SAFETY','RESCUE_PLAN','Rescue plan',FALSE);

DROP FUNCTION public.upsert_requirement_option(TEXT,TEXT,TEXT,BOOLEAN);

CREATE OR REPLACE FUNCTION public.get_supplier_document_requirements_baas(p_supplier_id UUID)
RETURNS TABLE (
  group_code TEXT,
  scope TEXT,
  category TEXT,
  label TEXT,
  description TEXT,
  is_mandatory BOOLEAN,
  requirement_level TEXT,
  options JSONB,
  is_satisfied BOOLEAN
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_supplier public.suppliers%ROWTYPE;
  v_supplier_type TEXT;
BEGIN
  SELECT * INTO v_supplier FROM public.suppliers WHERE id = p_supplier_id;
  IF v_supplier.id IS NULL THEN RAISE EXCEPTION 'Supplier not found'; END IF;
  IF v_supplier.auth_user_id IS DISTINCT FROM auth.uid() AND NOT public.is_procurement_admin() THEN
    RAISE EXCEPTION 'Supplier access required';
  END IF;

  v_supplier_type := CASE
    WHEN v_supplier.is_small_scale_farmer THEN 'LOCAL_FARMER'
    WHEN lower(COALESCE(v_supplier.country, 'Zimbabwe')) <> 'zimbabwe' THEN 'FOREIGN'
    ELSE 'LOCAL'
  END;

  RETURN QUERY
  WITH supplier_category_values AS (
    SELECT sc.category::TEXT value FROM public.supplier_categories sc WHERE sc.supplier_id = p_supplier_id
    UNION
    SELECT v_supplier.business_category::TEXT
    WHERE NOT EXISTS (SELECT 1 FROM public.supplier_categories sc WHERE sc.supplier_id = p_supplier_id)
  ), relevant_groups AS (
    SELECT g.* FROM public.document_requirement_groups g
    WHERE (g.scope = 'STATUTORY' AND g.supplier_type = v_supplier_type)
       OR (g.scope = 'CATEGORY' AND g.category IN (SELECT value FROM supplier_category_values))
  )
  SELECT
    g.group_code, g.scope, g.category, g.label, g.description,
    g.is_mandatory, g.requirement_level,
    jsonb_agg(jsonb_build_object(
      'document_type', o.document_type,
      'label', o.label,
      'requires_expiry', o.requires_expiry
    ) ORDER BY o.label) AS options,
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.supplier_id = p_supplier_id AND COALESCE(d.is_archived, FALSE) = FALSE
        AND d.document_type::TEXT IN (
          SELECT o2.document_type FROM public.document_requirement_options o2 WHERE o2.group_id = g.id
        )
    ) AS is_satisfied
  FROM relevant_groups g
  JOIN public.document_requirement_options o ON o.group_id = g.id
  GROUP BY g.id, g.group_code, g.scope, g.category, g.label, g.description,
    g.is_mandatory, g.requirement_level, g.sort_order
  ORDER BY g.sort_order, g.scope, g.label;
END;
$$;

REVOKE ALL ON FUNCTION public.get_supplier_document_requirements_baas(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_supplier_document_requirements_baas(UUID) TO authenticated;

COMMIT;

