export type Supplier = {
  id: string;
  auth_user_id?: string | null;
  company_name: string;
  business_category: string;
  other_category_name?: string | null;
  registration_number?: string | null;
  tax_id?: string | null;
  years_in_business?: number | null;
  website?: string | null;
  employee_count?: number | null;
  business_size?: string | null;
  is_small_scale_farmer?: boolean;
  esg_women_owned?: boolean | null;
  esg_youth_owned?: boolean | null;
  contact_person_name: string;
  contact_person_title?: string | null;
  email: string;
  phone?: string | null;
  street_address?: string | null;
  city?: string | null;
  state_province?: string | null;
  postal_code?: string | null;
  country?: string | null;
  status: string;
  activity_status?: string | null;
  admin_notes?: string | null;
  rejection_reason?: string | null;
  info_request_message?: string | null;
  created_at: string;
  updated_at?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  suspended_at?: string | null;
  suspension_reason?: string | null;
};

export type DocumentRow = {
  id: string;
  supplier_id: string;
  document_type: string;
  s3_key: string;
  file_name: string;
  file_size: number;
  content_type: string;
  verification_status: string;
  verification_comments?: string | null;
  expiry_date?: string | null;
  uploaded_at: string;
  is_archived?: boolean;
};

export type AdminProfile = {
  id: string;
  auth_user_id?: string | null;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
};

export type DocumentRequirementOption = {
  document_type: string;
  label: string;
  requires_expiry: boolean;
};

export type DocumentRequirementGroup = {
  group_code: string;
  scope: 'STATUTORY' | 'CATEGORY';
  category?: string | null;
  label: string;
  description?: string | null;
  is_mandatory: boolean;
  requirement_level: string;
  options: DocumentRequirementOption[];
  is_satisfied: boolean;
};
