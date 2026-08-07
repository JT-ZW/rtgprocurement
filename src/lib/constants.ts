export const businessCategories = [
  ['CLEANING_EQUIPMENT_SUPPLIERS', 'Cleaning Equipment Suppliers'],
  ['CONSTRUCTION_CONTRACTORS', 'Construction Contractors'],
  ['DAIRY_SUPPLIERS', 'Dairy Suppliers'],
  ['ELECTRICAL_CONTRACTORS', 'Electrical Contractors'],
  ['ENERGY_SUPPLIERS', 'Energy Suppliers'],
  ['FOOD_BEVERAGE_SUPPLIERS', 'Food & Beverage Suppliers'],
  ['FRUIT_VEGETABLE_SUPPLIERS', 'Fruit & Vegetable Suppliers'],
  ['FURNITURE_SUPPLIERS', 'Furniture Suppliers'],
  ['HOTEL_GUEST_LINEN', 'Hotel Guest Linen'],
  ['HOTEL_GUEST_AMENITIES', 'Hotel Guest Amenities Suppliers'],
  ['HOUSEKEEPING_CHEMICALS', 'Housekeeping Chemicals'],
  ['ICT_TECHNOLOGY', 'ICT / Technology Providers'],
  ['KITCHEN_EQUIPMENT', 'Kitchen Equipment Suppliers'],
  ['LANDSCAPING_GARDENING', 'Landscaping & Gardening Services'],
  ['LAUNDRY_SERVICES', 'Laundry Service Providers'],
  ['MEAT_SUPPLIERS', 'Meat Suppliers'],
  ['PPE_SUPPLIERS', 'Personal Protective Equipment Suppliers'],
  ['PEST_CONTROL', 'Pest Control Services'],
  ['PLUMBING_CONTRACTORS', 'Plumbing Contractors'],
  ['ROPE_ACCESS', 'Rope Access'],
  ['SECURITY_SERVICES', 'Security Services'],
  ['TRANSPORT_LOGISTICS', 'Transport & Logistics'],
  ['WASTE_MANAGEMENT', 'Waste Management Services'],
  ['IT_SERVICES', 'IT Services'],
  ['LOGISTICS', 'Logistics'],
  ['FRESH_FARM_PRODUCE', 'Fresh Farm Produce'],
  ['OTHER', 'Other']
] as const;

/** Complete ISO-3166 country/territory names for every country selector. */
export const countries: string[] = (() => {
  // ISO-3166 alpha-2 codes are kept here rather than relying on a browser's
  // optional Intl region extensions (which are not consistently supported).
  const regionCodes = `AF AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BV BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VE VN VG VI WF EH YE ZM ZW`.split(' ');
  try {
    const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
    return regionCodes
      .map((code) => displayNames.of(code) || code)
      .filter((name): name is string => Boolean(name))
      .sort((a, b) => a.localeCompare(b));
  } catch {
    return ['Afghanistan', 'Albania', 'Algeria', 'Angola', 'Argentina', 'Australia', 'Austria', 'Belgium', 'Botswana', 'Brazil', 'Canada', 'China', 'Egypt', 'Eswatini', 'France', 'Germany', 'India', 'Japan', 'Kenya', 'Lesotho', 'Malawi', 'Mauritius', 'Mexico', 'Mozambique', 'Namibia', 'Netherlands', 'Nigeria', 'Portugal', 'South Africa', 'Spain', 'Switzerland', 'Tanzania', 'United Arab Emirates', 'United Kingdom', 'United States', 'Zambia', 'Zimbabwe'];
  }
})();

export const statuses = [
  'INCOMPLETE', 'SUBMITTED', 'UNDER_REVIEW', 'NEED_MORE_INFO',
  'APPROVED', 'REJECTED', 'COMPLIANCE_REQUIRED', 'SUSPENDED'
] as const;

export const requiredDocuments = [
  ['COMPANY_PROFILE', 'Company profile'],
  ['CERTIFICATE_OF_INCORPORATION', 'Certificate of incorporation'],
  ['CR14_OR_CR6', 'CR14 or CR6'],
  ['CR5', 'CR5'],
  ['PHYSICAL_ADDRESS_PROOF', 'Physical address proof'],
  ['VAT_CERTIFICATE', 'VAT certificate'],
  ['TAX_CLEARANCE', 'Tax clearance certificate'],
  ['FDMS_COMPLIANCE', 'FDMS compliance proof']
] as const;

export const foreignRequiredDocuments = [
  ['COMPANY_PROFILE', 'Company profile'],
  ['CERTIFICATE_OF_INCORPORATION', 'Certificate of incorporation'],
  ['DIRECTORS_LIST', 'Statutory list of directors'],
  ['PHYSICAL_ADDRESS_PROOF', 'Physical address proof'],
  ['TAX_COMPLIANCE_FOREIGN', 'Foreign tax compliance certificate']
] as const;

export const farmerRequiredDocuments = [
  ['ID_PASSPORT_COPY', 'ID or passport copy'],
  ['OFFER_LETTER_TITLE_DEEDS', 'Offer letter, title deeds, or village head letter'],
  ['APPLICATION_FORM', 'Supplier application form']
] as const;

export const statusLabel = (value?: string | null) =>
  (value || 'UNKNOWN').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

export const formatDate = (value?: string | null) =>
  value ? new Intl.DateTimeFormat('en-ZW', { dateStyle: 'medium' }).format(new Date(value)) : '—';

export const formatDateTime = (value?: string | null) =>
  value ? new Intl.DateTimeFormat('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
