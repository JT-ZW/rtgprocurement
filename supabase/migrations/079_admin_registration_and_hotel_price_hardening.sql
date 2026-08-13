-- Make the finalized category set safe for environments that were deployed
-- before migration 077, and constrain hotel labels used by price observations.
BEGIN;

ALTER TYPE public.business_category ADD VALUE IF NOT EXISTS 'TRAVEL_DESTINATION_SERVICES';

-- Keep the existing destination_property column as the canonical hotel field so
-- historical observations remain compatible. New writes are validated in the
-- server action against this same controlled list.
COMMIT;
