export const businessCategories = [
  ['CLEANING_JANITORIAL_SUPPLIES', 'Cleaning & Janitorial Supplies'],
  ['CONSTRUCTION_BUILDING_SERVICES', 'Construction & Building Services'],
  ['UNIFORMS_CORPORATE_WORKWEAR', 'Uniforms, Corporate Wear & Workwear'],
  ['BEVERAGES', 'Beverages'],
  ['DAIRY_CHILLED_PRODUCTS', 'Dairy & Chilled Products'],
  ['DRY_FOODS_GROCERIES', 'Dry Foods & Groceries'],
  ['ENERGY_FUEL_UTILITIES', 'Energy, Fuel & Utilities'],
  ['FRESH_FARM_PRODUCE', 'Fresh Farm Produce'],
  ['FURNITURE_FIXTURES', 'Furniture & Fixtures'],
  ['GUEST_AMENITIES_IN_ROOM_SUPPLIES', 'Guest Amenities & In-Room Supplies'],
  ['HARDWARE_TOOLS_BUILDING_MATERIALS', 'Hardware, Tools & Building Materials'],
  ['HOTEL_LINEN_TEXTILES', 'Hotel Linen & Textiles'],
  ['HOUSEKEEPING_LAUNDRY_EQUIPMENT', 'Housekeeping & Laundry Equipment'],
  ['INFORMATION_COMMUNICATION_TECHNOLOGY', 'Information & Communication Technology (ICT)'],
  ['KITCHEN_CATERING_RESTAURANT_EQUIPMENT_SUPPLIES', 'Kitchen, Catering & Restaurant Equipment & Supplies'],
  ['LANDSCAPING_GROUNDS_MAINTENANCE', 'Landscaping & Grounds Maintenance'],
  ['LAUNDRY_HOUSEKEEPING_CHEMICALS', 'Laundry & Housekeeping Chemicals'],
  ['LAUNDRY_SERVICES', 'Laundry Services'],
  ['MACHINERY_PLANT_EQUIPMENT', 'Machinery, Plant & Equipment'],
  ['MRO_SUPPLIES', 'Maintenance, Repair & Operations (MRO) Supplies'],
  ['OFFICE_SUPPLIES_STATIONERY', 'Office Supplies & Stationery'],
  ['PAPER_PACKAGING_DISPOSABLE_PRODUCTS', 'Paper, Packaging & Disposable Products'],
  ['PPE_SAFETY_SUPPLIES', 'Personal Protective Equipment (PPE) & Safety Supplies'],
  ['PEST_CONTROL_FUMIGATION_SERVICES', 'Pest Control & Fumigation Services'],
  ['POULTRY_EGGS', 'Poultry & Eggs'],
  ['PROFESSIONAL_BUSINESS_SERVICES', 'Professional & Business Services'],
  ['RED_MEAT_OTHER_MEAT_PRODUCTS', 'Red Meat & Other Meat Products'],
  ['REPAIRS_MAINTENANCE_SERVICES', 'Repairs & Maintenance Services'],
  ['SECURITY_SAFETY_SERVICES', 'Security & Safety Services'],
  ['TOBACCO_PRODUCTS', 'Tobacco Products'],
  ['TRANSPORT_LOGISTICS_COURIER_SERVICES', 'Transport, Logistics & Courier Services'],
  ['VEHICLES_AUTOMOTIVE_SERVICES', 'Vehicles & Automotive Services'],
  ['WASTE_MANAGEMENT_RECYCLING_SERVICES', 'Waste Management & Recycling Services'],
  ['SEAFOOD', 'Seafood'],
  ['BAKERY_CONFECTIONERY', 'Bakery and Confectionery'],
  ['WINES_SPIRITS_ALCOHOLIC_BEVERAGES', 'Wines, Spirits & Alcoholic Beverages'],
  ['SWIMMING_POOL_SUPPLIES_MAINTENANCE', 'Swimming Pool Supplies & Maintenance'],
  ['FIRE_PROTECTION_SAFETY_SYSTEMS', 'Fire Protection & Safety Systems'],
  ['MEDICAL_FIRST_AID_SUPPLIES', 'Medical & First Aid Supplies'],
  ['EVENTS_CONFERENCING_BANQUETING_SERVICES', 'Events, Conferencing & Banqueting Services'],
  ['AUDIO_VISUAL_EVENTS_EQUIPMENT', 'Audio Visual & Events Equipment'],
  ['SIGNAGE_PRINTING_BRANDING', 'Signage, Printing & Branding'],
  ['TRAVEL_DESTINATION_SERVICES', 'Travel & Destination Services'],
  ['VEHICLE_HIRE_FLEET_SERVICES', 'Vehicle Hire & Fleet Services'],
  ['TYRES_BATTERIES_AUTOMOTIVE_PARTS', 'Tyres, Batteries & Automotive Parts'],
  ['INTERIOR_DESIGN_DECOR_SOFT_FURNISHINGS', 'Interior Design, Décor & Soft Furnishings'],
  ['PROFESSIONAL_CLEANING_SERVICES', 'Professional Cleaning Services'],
  ['INSURANCE_FINANCIAL_SERVICES', 'Insurance & Financial Services'],
  ['SMALL_SCALE_FARMERS', 'Small-Scale Farmers'],
  ['OTHER', 'Other (please specify)']
] as const;

export const hotelProperties = [
  ['The Rainbow Towers Hotel (Harare)', 'Harare'],
  ['New Ambassador Hotel (Harare)', 'Harare'],
  ['Montclair Resort and Conference Centre (Nyanga)', 'Nyanga'],
  ['Bulawayo Rainbow Hotel (Bulawayo)', 'Bulawayo'],
  ['Kadoma Rainbow Hotel (Kadoma)', 'Kadoma'],
  ["A'Zambezi River Lodge (Vic Falls)", 'Vic Falls'],
  ['Victoria Falls Rainbow Hotel (Victoria Falls)', 'Victoria Falls']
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
