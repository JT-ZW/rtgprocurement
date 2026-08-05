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
