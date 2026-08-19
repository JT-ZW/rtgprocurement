<script lang="ts">
  import { deserialize, enhance } from '$app/forms';
  import { goto, invalidateAll } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount, tick } from 'svelte';
  import { businessCategories, countries, statusLabel } from '$lib/constants';
  import PrivacyConsentModal from '$lib/components/PrivacyConsentModal.svelte';
  import UploadDropzone from '$lib/components/UploadDropzone.svelte';
  import { getSupabase } from '$lib/supabase';
  import type { DocumentRequirementGroup, DocumentRequirementOption } from '$lib/types';
  import { ArrowLeft, ArrowRight, Check, CheckCircle2, Eye, EyeOff, FileText, LockKeyhole, LogOut, Plus, Trash2, Upload, X } from '@lucide/svelte';

  type Director = { full_name: string; gender: string; date_of_birth: string };
  type Reference = {
    company_name: string; contact_person_name: string; email: string; phone: string;
    relationship: string; service_product: string; contract_start_date: string;
    contract_end_date: string; annual_spend: string; permission_granted: boolean;
  };
  type PageData = {
    hasAccount: boolean; accountId?: string | null; accountEmail?: string | null; supplier?: any;
    requirements?: DocumentRequirementGroup[]; documents?: any[]; categories?: { category: string }[];
    draft?: { payload?: Record<string, string | string[]>; step?: number; updated_at?: string } | null;
  };

  let { form, data }: { form?: { message?: string; stage?: string; success?: boolean; verificationPending?: boolean; verificationSent?: boolean; accountExists?: boolean; email?: string; emailCheck?: string }; data: PageData } = $props();
  const db = () => getSupabase();
  const draftKey = $derived(`rtg-supplier-registration-draft-v3:${data.accountId || 'anonymous'}`);
  const stepLabels = ['Account', 'Business & Location', 'Details', 'Documents'];
  const provincesByCountry: Record<string, string[]> = {
    Zimbabwe: ['Bulawayo', 'Harare', 'Manicaland', 'Mashonaland Central', 'Mashonaland East', 'Mashonaland West', 'Masvingo', 'Matabeleland North', 'Matabeleland South', 'Midlands'],
    'South Africa': ['Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'Northern Cape', 'North West', 'Western Cape'],
    Botswana: ['Central', 'Chobe', 'Ghanzi', 'Kgalagadi', 'Kgatleng', 'Kweneng', 'North-East', 'North-West', 'South-East', 'Southern'],
    Zambia: ['Central', 'Copperbelt', 'Eastern', 'Luapula', 'Lusaka', 'Muchinga', 'Northern', 'North-Western', 'Southern', 'Western'],
    Mozambique: ['Cabo Delgado', 'Gaza', 'Inhambane', 'Manica', 'Maputo', 'Nampula', 'Niassa', 'Sofala', 'Tete', 'Zambezia'],
    Malawi: ['Central Region', 'Northern Region', 'Southern Region'], Namibia: ['Erongo', 'Hardap', 'Karas', 'Kavango East', 'Kavango West', 'Khomas', 'Kunene', 'Ohangwena', 'Omaheke', 'Omusati', 'Oshana', 'Oshikoto', 'Otjozondjupa'],
    Eswatini: ['Hhohho', 'Lubombo', 'Manzini', 'Shiselweni'], Lesotho: ['Berea', 'Butha-Buthe', 'Leribe', 'Mafeteng', 'Maseru', 'Mokhotlong', 'Qacha’s Nek', 'Quthing', 'Thaba-Tseka'],
    Angola: ['Bengo', 'Benguela', 'Cabinda', 'Huambo', 'Huila', 'Luanda', 'Malanje', 'Namibe', 'Uige', 'Zaire'],
    'United Arab Emirates': ['Abu Dhabi', 'Ajman', 'Dubai', 'Fujairah', 'Ras Al Khaimah', 'Sharjah', 'Umm Al Quwain'],
    China: ['Anhui', 'Beijing', 'Chongqing', 'Fujian', 'Guangdong', 'Hebei', 'Hunan', 'Jiangsu', 'Liaoning', 'Sichuan', 'Shanghai', 'Tianjin', 'Yunnan', 'Zhejiang']
  };
  const provinceOptions = (value: string) => provincesByCountry[value] || [];
  const zimbabweProvinces = ['Bulawayo', 'Harare', 'Manicaland', 'Mashonaland Central', 'Mashonaland East', 'Mashonaland West', 'Masvingo', 'Matabeleland North', 'Matabeleland South', 'Midlands'];

  let step = $state(1);
  let consentAccepted = $state(false);
  let showConsent = $state(true);
  let initialized = false;
  let selected = $state<string[]>([]);
  let country = $state('');
  let taxIdValue = $state('');
  let isFarmer = $state(false);
  let directors = $state<Director[]>([{ full_name: '', gender: 'MALE', date_of_birth: '' }]);
  let references = $state<Reference[]>([blankReference()]);
  let formElement = $state<HTMLFormElement | null>(null);
  let submitting = $state(false);
  let uploadingGroup = $state('');
  let documentTypes = $state<Record<string, string>>({});
  let expiryDates = $state<Record<string, string>>({});
  let documentFiles = $state<Record<string, File | null>>({});
  let otherDocumentNames = $state<Record<string, string>>({});
  let hasExclusiveDealership = $state(false);
  let quickUploadCode = $state('');
  let quickUploadType = $state('');
  let quickUploadFile = $state<File | null>(null);
  let quickExpiry = $state('');
  let actionError = $state('');
  let password = $state('');
  let confirmPassword = $state('');
  let email = $state('');
  let emailCheckStatus = $state<'idle' | 'checking' | 'available' | 'exists' | 'invalid' | 'error'>('idle');
  let emailCheckMessage = $state('');
  let emailCheckTimer: number | undefined;
  let emailCheckAbort: AbortController | undefined;
  let lastCheckedEmail = $state('');
  let showPassword = $state(false);
  let showConfirmPassword = $state(false);
  let missingFields = $state<string[]>([]);

  async function logout() {
    await db().auth.signOut({ scope: 'local' });
    await goto('/vendor/login', { replaceState: true, invalidateAll: true });
  }

  const requirements = $derived((data.requirements || []) as DocumentRequirementGroup[]);
  const statutoryRequirements = $derived(requirements.filter((group) => group.scope === 'STATUTORY'));
  const categoryRequirements = $derived(requirements.filter((group) => group.scope === 'CATEGORY'));
  // Category certifications are preferred evidence and must never block submission.
  const mandatoryRequirements = $derived(requirements.filter((group) => group.scope === 'STATUTORY' && group.is_mandatory));
  const completedRequired = $derived(mandatoryRequirements.filter((group) => group.is_satisfied).length);
  const allMandatoryComplete = $derived(mandatoryRequirements.length > 0 && completedRequired === mandatoryRequirements.length);
  const hasOtherCategory = $derived((data.categories || []).some((item) => item.category === 'OTHER'));
  const supplierTypeLabel = $derived(data.supplier?.is_small_scale_farmer ? 'Zimbabwean small-scale farmer' : String(data.supplier?.country || '').toLowerCase() === 'zimbabwe' ? 'Zimbabwean local supplier' : 'Foreign supplier');
  const passwordMinLength = $derived(password.length >= 12);
  const passwordHasUppercase = $derived(/[A-Z]/.test(password));
  const passwordHasLowercase = $derived(/[a-z]/.test(password));
  const passwordHasNumber = $derived(/\d/.test(password));
  const passwordHasSpecial = $derived(/[^A-Za-z0-9]/.test(password));
  const passwordRules = $derived([
    { label: 'At least 12 characters', met: passwordMinLength },
    { label: 'Contains an uppercase letter', met: passwordHasUppercase },
    { label: 'Contains a lowercase letter', met: passwordHasLowercase },
    { label: 'Contains a number', met: passwordHasNumber },
    { label: 'Contains a special character', met: passwordHasSpecial }
  ]);
  const passwordStrong = $derived(passwordMinLength && passwordHasUppercase && passwordHasLowercase && passwordHasNumber && passwordHasSpecial);
  const passwordMatches = $derived(confirmPassword.length > 0 && password === confirmPassword);
  const emailLooksValid = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  const taxIdError = $derived(!isFarmer && taxIdValue.length > 0 && (country === 'Zimbabwe' ? !/^\d{10}$/.test(taxIdValue) : !/^\d+$/.test(taxIdValue)) ? (country === 'Zimbabwe' ? 'Enter exactly 10 digits.' : 'Numbers only.') : '');

  $effect(() => {
    const requestedStep = Number(page.url.searchParams.get('step'));
    if (data.supplier) step = 4;
    else if (data.hasAccount && requestedStep >= 2 && requestedStep <= 4) step = requestedStep;
    else if (!initialized) step = data.hasAccount ? 2 : 1;
    if (!initialized) {
      consentAccepted = data.hasAccount;
      showConsent = !data.hasAccount;
      initialized = true;
    }
  });

  $effect(() => {
    if (form?.email && email !== form.email) email = form.email;
    if (form?.accountExists && form.email) {
      emailCheckStatus = 'exists';
      emailCheckMessage = String(form.message || 'An account already exists for this email address.');
    }
  });

  function blankReference(): Reference {
    return { company_name: '', contact_person_name: '', email: '', phone: '', relationship: '', service_product: '', contract_start_date: '', contract_end_date: '', annual_spend: '', permission_granted: false };
  }
  function toggleCategory(category: string) {
    if (!selected.includes(category) && selected.length >= 6) {
      actionError = 'You can select a maximum of 6 business categories.';
      return;
    }
    selected = selected.includes(category) ? selected.filter((value) => value !== category) : [...selected, category];
    saveDraftSoon();
  }
  function addDirector() {
    if (directors.length < 3) directors = [...directors, { full_name: '', gender: 'MALE', date_of_birth: '' }];
  }
  function removeDirector(index: number) { if (directors.length > 1) directors = directors.filter((_, i) => i !== index); }
  function addReference() { if (references.length < 5) references = [...references, blankReference()]; }
  function removeReference(index: number) { if (references.length > 1) references = references.filter((_, i) => i !== index); }
  function acceptConsent() { consentAccepted = true; showConsent = false; }
  function declineConsent() { window.location.href = '/'; }
  function scheduleEmailCheck(event: Event) {
    email = (event.currentTarget as HTMLInputElement).value;
    emailCheckStatus = 'idle';
    emailCheckMessage = '';
    lastCheckedEmail = '';
    if (emailCheckTimer) window.clearTimeout(emailCheckTimer);
    if (emailCheckAbort) emailCheckAbort.abort();
    if (emailLooksValid(email)) emailCheckTimer = window.setTimeout(() => checkEmailAvailability(), 450);
  }
  async function checkEmailAvailability() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!emailLooksValid(normalizedEmail)) {
      emailCheckStatus = normalizedEmail ? 'invalid' : 'idle';
      emailCheckMessage = normalizedEmail ? 'Enter a valid business email address.' : '';
      return;
    }
    if (lastCheckedEmail === normalizedEmail) return;
    emailCheckAbort?.abort();
    emailCheckAbort = new AbortController();
    emailCheckStatus = 'checking';
    emailCheckMessage = 'Checking this email address…';
    const body = new FormData();
    body.set('email', normalizedEmail);
    try {
      const response = await fetch('?/checkEmail', { method: 'POST', body, signal: emailCheckAbort.signal });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        const resultData = (result.data || {}) as { emailCheck?: string; message?: string };
        emailCheckStatus = resultData.emailCheck === 'exists' ? 'exists' : 'available';
        emailCheckMessage = String(resultData.message || '');
        lastCheckedEmail = normalizedEmail;
      } else {
        emailCheckStatus = 'error';
        emailCheckMessage = String(result.type === 'failure' ? (result.data as any)?.message : 'We could not verify this email yet. You can continue and we will check it before creating the account.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      emailCheckStatus = 'error';
      emailCheckMessage = 'We could not verify this email yet. You can continue and we will check it before creating the account.';
    }
  }
  function saveDraftSoon() { window.setTimeout(saveDraft); }
  let saveNotice = $state('');
  function saveApplication() {
    saveDraft();
    if (!formElement || !data.hasAccount || data.supplier) {
      saveNotice = 'Application progress saved on this device.';
      window.setTimeout(() => saveNotice = '', 3500);
      return;
    }
    const body = new FormData(formElement);
    body.set('draft_step', String(step));
    fetch('?/saveDraft', { method: 'POST', body })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result?.data?.message || 'We could not save your online draft.');
        saveNotice = 'Application saved securely to your account.';
      })
      .catch((error) => { saveNotice = error instanceof Error ? error.message : 'We could not save your online draft.'; })
      .finally(() => window.setTimeout(() => saveNotice = '', 5000));
  }
  function clearRegistrationDrafts() {
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key?.startsWith('rtg-supplier-registration-draft-')) localStorage.removeItem(key);
    }
  }
  function saveDraft() {
    if (!data.hasAccount || data.supplier || !formElement) return;
    const values: Record<string, string> = {};
    for (const [key, value] of new FormData(formElement).entries()) {
      if (typeof value === 'string' && !key.startsWith('directors[') && !key.startsWith('references[') && key !== 'categories') values[key] = value;
    }
    localStorage.setItem(draftKey, JSON.stringify({ values, selected, country, isFarmer, directors, references, step, savedAt: new Date().toISOString() }));
  }
  async function restoreDraft() {
    const raw = localStorage.getItem(draftKey);
    if (!data.hasAccount || data.supplier || !formElement) return;
    try {
      const localDraft = raw ? JSON.parse(raw) : null;
      const remoteDraft = data.draft;
      const draft = remoteDraft && (!localDraft || new Date(remoteDraft.updated_at || 0) >= new Date(localDraft.savedAt || 0)) ? { ...remoteDraft, values: remoteDraft.payload, savedAt: remoteDraft.updated_at } : localDraft;
      if (!draft) return;
      const values = (draft.values || {}) as Record<string, string | string[]>;
      const value = (name: string) => Array.isArray(values[name]) ? String(values[name][0] || '') : String(values[name] || '');
      const categoryValues = values.categories;
      selected = Array.isArray(draft.selected) ? draft.selected.slice(0, 6) : Array.isArray(categoryValues) ? categoryValues.slice(0, 6) : categoryValues ? [categoryValues] : [];
      country = typeof draft.country === 'string' ? draft.country : value('country');
      isFarmer = country === 'Zimbabwe' && (draft.isFarmer !== undefined ? Boolean(draft.isFarmer) : value('is_farmer') === 'yes');
      if (isFarmer) selected = ['SMALL_SCALE_FARMERS'];
      if (Array.isArray(draft.directors) && draft.directors.length) directors = draft.directors.slice(0, 3);
      else {
        const restoredDirectors: Director[] = [];
        for (let index = 0; index < 3; index += 1) {
          const row = { full_name: value(`directors[${index}].full_name`), gender: value(`directors[${index}].gender`), date_of_birth: value(`directors[${index}].date_of_birth`) };
          if (Object.values(row).some(Boolean)) restoredDirectors.push(row);
        }
        if (restoredDirectors.length) directors = restoredDirectors;
      }
      if (Array.isArray(draft.references) && draft.references.length) references = draft.references.slice(0, 5);
      else {
        const restoredReferences: Reference[] = [];
        for (let index = 0; index < 5; index += 1) {
          const prefix = `references[${index}].`;
          const row = { company_name: value(`${prefix}company_name`), contact_person_name: value(`${prefix}contact_person_name`), email: value(`${prefix}email`), phone: value(`${prefix}phone`), relationship: value(`${prefix}relationship`), service_product: value(`${prefix}service_product`), contract_start_date: value(`${prefix}contract_start_date`), contract_end_date: value(`${prefix}contract_end_date`), annual_spend: value(`${prefix}annual_spend`), permission_granted: value(`${prefix}permission_granted`) === 'yes' };
          if (Object.values(row).some(Boolean)) restoredReferences.push(row);
        }
        if (restoredReferences.length) references = restoredReferences;
      }
      const requestedStep = Number(page.url.searchParams.get('step'));
      step = requestedStep >= 2 && requestedStep <= 4 ? requestedStep : Math.min(3, Math.max(2, Number(draft.step) || 2));
      await tick();
      for (const [name, fieldValue] of Object.entries(values)) {
        const control = formElement?.elements.namedItem(name);
        if (control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement) control.value = Array.isArray(fieldValue) ? String(fieldValue[0] || '') : String(fieldValue);
      }
    } catch { localStorage.removeItem(draftKey); }
  }
  function validateCurrentStep() {
    actionError = '';
    // Intermediate steps are intentionally non-blocking. The final checklist
    // on the Documents step is the single place that enforces completeness.
    return true;
  }
  function collectMissingFields() {
    const required = [
      ['company_name', 'Company name'], ['country', 'Country'], ['contact_person_name', 'Contact person'],
      ['contact_person_title', 'Contact title'], ['phone', 'Phone'], ['street_address', 'Street address'],
      ['city', 'City / town'], ['state_province', 'Province / state'], ['years_in_business', 'Years in business'],
      ['employee_count', 'Number of employees'], ['website', 'Website']
    ] as const;
    const missing: string[] = required.filter(([name]) => {
      const control = formElement?.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;
      return !control?.value.trim();
    }).map(([, label]) => label);
    if (!isFarmer && !selected.length) missing.push('Business category');
    if (!isFarmer && !textValue('registration_number')) missing.push('Registration number');
    if (!isFarmer && !textValue('tax_id')) missing.push(country === 'Zimbabwe' ? 'ZIMRA Tax Identification Number' : 'Tax identification number');
    if (!directors.some((director) => director.full_name && director.gender && director.date_of_birth)) missing.push(isFarmer ? 'Farmer contact' : 'At least one director');
    if (!references.some((reference) => reference.company_name && reference.contact_person_name && reference.email && reference.phone && reference.relationship && reference.permission_granted)) missing.push('At least one trade reference');
    return missing;
  }
  function textValue(name: string) {
    const control = formElement?.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;
    return control?.value.trim() || '';
  }
  function nextStep() { if (validateCurrentStep()) { if (step === 3) missingFields = collectMissingFields(); step += 1; saveDraftSoon(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }
  function previousStep() { if (step > 2) { step -= 1; saveDraftSoon(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }
  function selectedOption(group: DocumentRequirementGroup) {
    const value = documentTypes[group.group_code] || (group.options.length === 1 ? group.options[0].document_type : '');
    return group.options.find((option) => option.document_type === value);
  }
  function chooseDocumentType(code: string, value: string) { documentTypes[code] = value; }
  function chooseFile(code: string, event: Event) { documentFiles[code] = (event.currentTarget as HTMLInputElement).files?.[0] || null; }
  function setFile(code: string, file: File) { documentFiles[code] = file; }
  const quickUploadGroup = $derived(requirements.find((group) => group.group_code === quickUploadCode));
  const quickUploadOption = $derived(quickUploadGroup?.options.find((option) => option.document_type === quickUploadType) || (quickUploadGroup?.options.length === 1 ? quickUploadGroup.options[0] : undefined));
  function chooseQuickGroup(code: string) {
    quickUploadCode = code;
    const group = requirements.find((item) => item.group_code === code);
    quickUploadType = group?.options.length === 1 ? group.options[0].document_type : '';
    quickUploadFile = null;
    quickExpiry = '';
  }
  function setQuickFile(file: File) {
    quickUploadFile = file;
    // For documents without an expiry date, dropping/selecting the file is the
    // complete action. Expiry-controlled documents wait for the date first.
    if (quickUploadOption && !quickUploadOption.requires_expiry) void uploadQuickDocument();
  }
  async function uploadQuickDocument() {
    if (!quickUploadGroup || !quickUploadOption || !quickUploadFile) return alert('Choose a document type and file first.');
    await uploadFile(quickUploadCode, quickUploadOption, quickUploadFile, quickExpiry);
    quickUploadFile = null;
    quickExpiry = '';
  }
  function chooseExpiry(code: string, value: string) { expiryDates[code] = value; }
  async function uploadRequirement(group: DocumentRequirementGroup) {
    const option = selectedOption(group);
    const file = documentFiles[group.group_code];
    if (!option || !file) return alert('Choose an accepted document type and file.');
    await uploadFile(group.group_code, option, file, expiryDates[group.group_code] || '');
  }
  async function uploadOptional(code: string, option: DocumentRequirementOption) {
    const file = documentFiles[code];
    if (!file) return alert('Choose a file first.');
    await uploadFile(code, option, file, expiryDates[code] || '');
  }
  async function uploadCustomDocument(code: string) {
    const file = documentFiles[code];
    const label = (otherDocumentNames[code] || '').trim();
    if (!label) return alert('Enter the certification or document name first.');
    if (!file) return alert('Choose a file first.');
    if (!data.supplier) return;
    if (file.size > 5 * 1024 * 1024) return alert('Files must be 5 MB or smaller.');
    const extension = file.name.toLowerCase().split('.').pop();
    const contentType = file.type || (extension === 'pdf' ? 'application/pdf' : extension === 'png' ? 'image/png' : ['jpg', 'jpeg'].includes(extension || '') ? 'image/jpeg' : '');
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(contentType)) return alert('Only PDF, JPG, and PNG files are accepted.');
    uploadingGroup = code;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${data.supplier.id}/${code}/${crypto.randomUUID()}-${safeName}`;
    const { error: storageError } = await db().storage.from('supplier-documents').upload(path, file, { contentType, upsert: false });
    if (storageError) { uploadingGroup = ''; return alert(storageError.message); }
    const { error } = await db().rpc('add_supplier_custom_document_baas', { p_document_type: code, p_document_label: label, p_s3_key: path, p_file_name: file.name, p_file_size: file.size, p_content_type: contentType });
    if (error) { await db().storage.from('supplier-documents').remove([path]); alert(error.message); }
    else { documentFiles[code] = null; otherDocumentNames[code] = ''; await invalidateAll(); }
    uploadingGroup = '';
  }
  async function uploadFile(code: string, option: DocumentRequirementOption, file: File, expiryDate: string) {
    if (!data.supplier) return;
    if (file.size > 5 * 1024 * 1024) return alert('Files must be 5 MB or smaller.');
    const extension = file.name.toLowerCase().split('.').pop();
    const contentType = file.type || (extension === 'pdf' ? 'application/pdf' : extension === 'png' ? 'image/png' : ['jpg', 'jpeg'].includes(extension || '') ? 'image/jpeg' : '');
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(contentType)) return alert('Only PDF, JPG, and PNG files are accepted.');
    if (option.requires_expiry && !expiryDate) return alert('Enter the expiry date printed on this document.');
    uploadingGroup = code;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${data.supplier.id}/${option.document_type}/${crypto.randomUUID()}-${safeName}`;
    const { error: storageError } = await db().storage.from('supplier-documents').upload(path, file, { contentType, upsert: false });
    if (storageError) { uploadingGroup = ''; return alert(storageError.message); }
    const { error } = await db().rpc('replace_supplier_document_baas', {
      p_document_type: option.document_type, p_s3_key: path, p_file_name: file.name,
      p_file_size: file.size, p_content_type: contentType, p_expiry_date: expiryDate || null
    });
    if (error) { await db().storage.from('supplier-documents').remove([path]); alert(error.message); }
    else { documentFiles[code] = null; expiryDates[code] = ''; await invalidateAll(); }
    uploadingGroup = '';
  }

  onMount(() => {
    const parameters = new URLSearchParams(window.location.search);
    if (parameters.get('fresh') === '1') clearRegistrationDrafts();
    restoreDraft().then(async () => {
      if (step === 4 && !data.supplier) {
        await tick();
        missingFields = collectMissingFields();
      }
    });
  });
</script>

<svelte:head><title>Supplier Registration | RTG</title></svelte:head>

<header class="registration-header">
  <div class="container split">
    <a href="/" class="brand"><img class="brand-logo" src="/RTG%20Logo.png" alt="RTG Logo"/><span>Supplier Registration</span></a>
    {#if data.hasAccount}<button class="btn secondary sm" type="button" onclick={logout}><LogOut size={15}/> Sign out</button>{:else}<a href="/vendor/login" class="small">Already registered? Sign in</a>{/if}
  </div>
</header>

{#if showConsent}<PrivacyConsentModal onAccept={acceptConsent} onDecline={declineConsent}/>{/if}
{#if saveNotice}<div class="feedback-toast success" role="status"><strong>Saved</strong><span>{saveNotice}</span></div>{/if}
{#if actionError || form?.message}<div id="form-error" class:success={form?.success && !actionError} class="feedback-toast" role={form?.success && !actionError ? 'status' : 'alert'}><strong>{form?.success && !actionError ? 'Account verification' : form?.accountExists ? 'Account already exists' : 'Action needed'}</strong><span>{actionError || form?.message}</span>{#if form?.accountExists}<a class="btn secondary sm" href={`/vendor/login?email=${encodeURIComponent(form.email || '')}&reason=account-exists`}>Sign in instead</a>{/if}</div>{/if}

<main class:account-layout={step === 1} class="page">
  {#if step === 1}<aside class="account-branding"><a href="/" class="brand"><img class="brand-logo" src="/RTG%20Logo.png" alt="RTG Logo"/><span>Supplier Registration</span></a><div class="account-brand-copy"><p class="eyebrow">RTG supplier portal</p><h2>Build a trusted supplier relationship.</h2><p>Create your secure portal account to submit documents, track progress, and stay connected with RTG procurement.</p><div class="account-benefits"><span><CheckCircle2 size={17}/> Secure account access</span><span><CheckCircle2 size={17}/> Save and resume your application</span><span><CheckCircle2 size={17}/> Direct procurement communication</span></div></div><small>Rainbow Tourism Group · Supplier governance</small></aside>{/if}
  <div class="container registration-shell">
    <nav class="steps" aria-label="Registration progress">
      {#each stepLabels as label, index}
        <div class:active={step === index + 1} class:done={step > index + 1} class="step"><i>{step > index + 1 ? '✓' : index + 1}</i><span>{label}</span></div>
      {/each}
    </nav>

    <section class="card registration-card">
      <header class="form-head split">
        <div><h1>Supplier Registration</h1><p>Step {step} of 4 — {stepLabels[step - 1]}</p>{#if data.hasAccount && !data.supplier}<small class="muted">Your draft is protected within this browser tab until the registration is saved.</small>{/if}</div>
        {#if data.hasAccount}<form method="POST" action="?/startNew" onsubmit={clearRegistrationDrafts}><button class="link-button" type="submit">Start a new application</button></form>{/if}
      </header>

      {#if step === 1}
        <form class="form-body stack" method="POST" action="?/createAccount" onsubmit={() => localStorage.setItem('rtg:last-authenticated-activity', String(Date.now()))} use:enhance={() => { actionError = ''; submitting = true; return async ({ result, update }) => { if (result.type === 'failure') actionError = String((result.data as any)?.message || 'We could not create your account. Review the highlighted fields and try again.'); else if (result.type === 'error') actionError = String(result.error?.message || 'We could not create your account. Please try again.'); await update({ reset: false }); submitting = false; if (actionError) { await tick(); document.getElementById('form-error')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }; }}>
          <div><h2>Create Your Account</h2><p class="muted">Your login credentials for the RTG Vendor Portal.</p><p class="muted">Already registered? <a class="inline-link" href="/vendor/login">Sign in to resume your application.</a></p></div>
          {#if form?.verificationPending}
            <div class="alert success verification-panel"><CheckCircle2 size={18}/><span><strong>Verify your email to continue.</strong><br/>{form.message}</span><input type="hidden" name="email" value={form.email || email}/><div class="verification-actions"><button class="btn secondary sm" type="submit" formaction="?/resendVerification" formmethod="POST" formnovalidate disabled={submitting}>Resend verification email</button><a class="btn ghost sm" href={`/vendor/login?email=${encodeURIComponent(form.email || email)}`}>Go to sign in</a></div></div>
          {:else}
          {#if consentAccepted}<div class="alert success consent-confirmed"><CheckCircle2 size={18}/> Privacy terms accepted. You can now create your account.</div>{/if}
          <input type="hidden" name="consent" value={consentAccepted ? 'yes' : ''}/>
          <div class="field"><label for="account_email">Email Address *</label><input id="account_email" name="email" type="text" inputmode="email" autocomplete="email" bind:value={email} oninput={scheduleEmailCheck} onblur={checkEmailAvailability} required/>{#if emailCheckStatus === 'checking'}<small class="muted" aria-live="polite">Checking whether this email already has an account…</small>{:else if emailCheckStatus === 'available'}<small class="status-ok" aria-live="polite">{emailCheckMessage}</small>{:else if emailCheckStatus === 'invalid'}<small class="status-error" aria-live="polite">{emailCheckMessage}</small>{:else if emailCheckStatus === 'error'}<small class="muted" aria-live="polite">{emailCheckMessage}</small>{/if}</div>
          {#if emailCheckStatus === 'exists'}
            <div class="alert error email-check-alert" role="alert"><strong>Account already exists</strong><span>{emailCheckMessage}</span><a class="btn secondary sm" href={`/vendor/login?email=${encodeURIComponent(email)}&reason=account-exists`}>Sign in instead</a></div>
          {:else}
            <div class="field"><label for="account_password">Password *</label><div class="password-input-wrap"><input id="account_password" name="password" bind:value={password} type={showPassword ? 'text' : 'password'} minlength="12" maxlength="128" autocomplete="new-password" aria-describedby="password-help password-rules" required/><button class="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onclick={() => showPassword = !showPassword}>{#if showPassword}<EyeOff size={19}/>{:else}<Eye size={19}/>{/if}</button></div><small id="password-help">Use 12–128 characters with uppercase, lowercase, number, and special characters.</small></div>
            <div id="password-rules" class="password-rules" aria-live="polite"><strong>Password requirements</strong>{#each passwordRules as rule}<span class:rule-met={rule.met} class="password-rule">{#if rule.met}<Check size={15}/>{:else}<X size={15}/>{/if}{rule.label}</span>{/each}</div>
            <div class="field"><label for="account_confirm">Confirm Password *</label><div class="password-input-wrap"><input id="account_confirm" name="confirm_password" bind:value={confirmPassword} type={showConfirmPassword ? 'text' : 'password'} minlength="12" maxlength="128" autocomplete="new-password" aria-describedby="confirm-status" required/><button class="password-toggle" type="button" aria-label={showConfirmPassword ? 'Hide confirmed password' : 'Show confirmed password'} aria-pressed={showConfirmPassword} onclick={() => showConfirmPassword = !showConfirmPassword}>{#if showConfirmPassword}<EyeOff size={19}/>{:else}<Eye size={19}/>{/if}</button></div>{#if confirmPassword}<small id="confirm-status" class:status-ok={passwordMatches} class:status-error={!passwordMatches}>{passwordMatches ? 'Passwords match.' : 'Passwords do not match yet.'}</small>{/if}</div>
            <div class="form-actions end"><button class="btn" type="submit" disabled={!consentAccepted || !emailLooksValid(email) || emailCheckStatus === 'checking' || !passwordStrong || !passwordMatches || submitting}>{submitting ? 'Creating account…' : 'Create Account & Continue'} {#if !submitting}<ArrowRight size={17}/>{/if}</button></div>
          {/if}
          {/if}
        </form>
      {:else if step < 4}
        <form bind:this={formElement} class="form-body stack" method="POST" action="?/saveRegistration" oninput={saveDraftSoon} use:enhance={() => { actionError = ''; submitting = true; return async ({ result, update }) => { if (result.type === 'redirect') localStorage.removeItem(draftKey); if (result.type === 'failure') actionError = String((result.data as any)?.message || 'We could not save this section. Review the highlighted information and try again.'); await update({ reset: false }); submitting = false; if (actionError) { await tick(); document.getElementById('form-error')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }; }}>
          <input type="hidden" name="country" value={country}/>
          {#if isFarmer}<input type="hidden" name="is_farmer" value="yes"/>{/if}
          {#each selected as category}<input type="hidden" name="categories" value={category}/>{/each}

          <section class:hidden={step !== 2} class="stack compact-section" data-step="2">
            <div><h2>Location &amp; Supplier Type</h2><p class="muted">Your country determines whether you register as a local, foreign, or small-scale farmer supplier.</p></div>
            <div class="field"><label for="country_select">Country *</label><select id="country_select" bind:value={country} required onchange={() => { if (country !== 'Zimbabwe') isFarmer = false; saveDraftSoon(); }}><option value="">Select a country</option>{#each countries as option}<option value={option}>{option}</option>{/each}</select></div>
            {#if country === 'Zimbabwe'}
              <label class="farmer-toggle"><input type="checkbox" bind:checked={isFarmer} onchange={() => { if (isFarmer) { selected = ['SMALL_SCALE_FARMERS']; directors = directors.slice(0, 1); } saveDraftSoon(); }}/><span><strong>I am a small-scale farmer</strong><small>Select this if you are a local small-scale agricultural producer. A simplified application form applies.</small></span></label>
            {/if}
            {#if country}<div class="supplier-type">Your supplier type: <strong>{isFarmer ? 'Zimbabwean Small-Scale Farmer' : country === 'Zimbabwe' ? 'Local Zimbabwean Supplier' : 'Foreign Supplier'}</strong></div>{/if}
          </section>

          <section class:hidden={step !== 2} class="stack compact-section joined-section" data-step="2">
            <div><h2>Business Information</h2><p class="muted">Tell us about the legal business and the products or services you provide.</p></div>
            <div class="field"><label for="company_name">Company Name *</label><input id="company_name" name="company_name" required/></div>
            {#if isFarmer}
              <div class="farmer-category"><span>Business category is automatically set for small-scale farmers:</span><strong>Small-Scale Farmers</strong></div>
            {:else}
              <div><div class="split"><span class="section-label">Business Categories * <small>(select up to 6)</small></span><span class="small muted">{selected.length}/6 selected</span></div><div class="category-grid">{#each businessCategories as [value, label]}<label class:selected={selected.includes(value)} class="category-option"><input type="checkbox" checked={selected.includes(value)} disabled={selected.length >= 6 && !selected.includes(value)} onchange={() => toggleCategory(value)}/>{label}</label>{/each}</div></div>
              {#if selected.includes('OTHER')}<div class="field"><label for="other_category_name">Please specify your business category *</label><input id="other_category_name" name="other_category_name" required placeholder="e.g. Event Management Services"/><small>Relevant supporting documents can be added in the Documents step.</small></div>{/if}
            <div class="grid-2"><div class="field"><label for="registration_number">Registration Number *</label><input id="registration_number" name="registration_number" required/></div><div class="field"><label for="tax_id">{country === 'Zimbabwe' ? 'ZIMRA Tax Identification Number' : 'Tax Identification Number'} *</label><input id="tax_id" name="tax_id" bind:value={taxIdValue} inputmode="numeric" pattern={country === 'Zimbabwe' ? '\\d{10}' : '\\d+'} minlength={country === 'Zimbabwe' ? 10 : 1} maxlength={country === 'Zimbabwe' ? 10 : 100} oninput={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, ''); taxIdValue = event.currentTarget.value; }} required/>{#if taxIdError}<small class="status-error">{taxIdError}</small>{/if}</div></div>
            {/if}
            <div class="grid-2"><div class="field"><label for="years_in_business">Years in Business *</label><input id="years_in_business" name="years_in_business" type="number" min="0" max="200" required/></div><div class="field"><label for="employee_count">Number of Employees *</label><input id="employee_count" name="employee_count" type="number" min="0" required/></div></div>
            <div class="field"><label for="website">Website</label><input id="website" name="website" type="text" inputmode="url" placeholder="www.rtgafrica.com"/></div>
          </section>

          <section class:hidden={step !== 3} class="stack compact-section" data-step="3">
            <div><h2>Contact &amp; Address</h2><p class="muted">Provide the primary procurement contact and physical business address.</p></div>
            <div class="grid-2"><div class="field"><label for="contact_person_name">Contact Person Name *</label><input id="contact_person_name" name="contact_person_name" required/></div><div class="field"><label for="contact_person_title">Contact Person Title *</label><input id="contact_person_title" name="contact_person_title" required/></div><div class="field"><label for="phone">Phone *</label><input id="phone" name="phone" type="tel" required/></div><div class="field"><label for="email">Account Email</label><input id="email" value={data.accountEmail || ''} readonly/></div><div class="field span-2"><label for="street_address">Street Address *</label><input id="street_address" name="street_address" required/></div><div class="field"><label for="state_province">Province / State *</label>{#if provinceOptions(country).length}<input id="state_province" name="state_province" list={`province-options-${country}`} required placeholder="Select or type a province"/><datalist id={`province-options-${country}`}>{#each provinceOptions(country) as province}<option value={province}>{province}</option>{/each}<option value="Other"></option></datalist>{:else}<input id="state_province" name="state_province" required placeholder="Province / state"/>{/if}</div><div class="field"><label for="city">City / Town *</label><input id="city" name="city" required/></div>{#if country !== 'Zimbabwe'}<div class="field"><label for="postal_code">Postal Code <span class="muted">(optional)</span></label><input id="postal_code" name="postal_code"/></div>{/if}</div>

            <div class="section-divider"></div>
            <div><h2>{isFarmer ? 'Farmer Contact' : 'Director(s)'}</h2><p class="muted">{isFarmer ? 'Provide the farmer’s personal and production details.' : 'Add one to three company directors. Gender and date of birth support RTG ESG ownership reporting.'}</p></div>
            {#each directors as director, index}
              <article class="sub-card stack"><div class="split"><strong>{isFarmer ? 'Farmer Contact' : `Director ${index + 1}`}</strong>{#if !isFarmer && directors.length > 1}<button class="icon-button danger-text" type="button" aria-label="Remove director" onclick={() => removeDirector(index)}><Trash2 size={16}/></button>{/if}</div><div class="grid-3"><div class="field"><label for={`director_name_${index}`}>Full Name *</label><input id={`director_name_${index}`} name={`directors[${index}].full_name`} bind:value={director.full_name} required/></div><div class="field"><label for={`director_gender_${index}`}>Gender *</label><select id={`director_gender_${index}`} name={`directors[${index}].gender`} bind:value={director.gender} required><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></select></div><div class="field"><label for={`director_dob_${index}`}>Date of Birth *</label><input id={`director_dob_${index}`} name={`directors[${index}].date_of_birth`} bind:value={director.date_of_birth} type="date" required/></div></div></article>
            {/each}
            {#if !isFarmer && directors.length < 3}<button class="add-button" type="button" onclick={addDirector}><Plus size={17}/> Add another director</button>{/if}
            {#if !isFarmer}<p class="small muted">Women-owned is set when more than 50% of directors are female. Youth-owned is set when more than 50% are under 35. Director ID/passport evidence is uploaded in the next step.</p>{/if}

            {#if isFarmer}
              <article class="farmer-panel stack"><h3>Small-Scale Farmer Application</h3><div class="grid-2"><div class="field"><label for="farmer_id_number">National ID / Passport Number</label><input id="farmer_id_number" name="farmer_id_number"/></div><div class="field"><label for="farming_activity">Farming Activity *</label><textarea id="farming_activity" name="farming_activity" required></textarea></div><div class="field"><label for="produce_types">Produce / Livestock *</label><input id="produce_types" name="produce_types" required placeholder="e.g. maize, vegetables, poultry"/></div><div class="field"><label for="years_farming">Years Farming</label><input id="years_farming" name="years_farming" type="number" min="0"/></div><div class="field"><label for="estimated_land_size_ha">Estimated Land Size (ha)</label><input id="estimated_land_size_ha" name="estimated_land_size_ha" type="number" min="0" step="0.01"/></div><div class="field"><label for="land_proof_type">Land Proof Type *</label><select id="land_proof_type" name="land_proof_type" required><option value="">Select proof</option><option value="OFFER_LETTER">Offer Letter</option><option value="TITLE_DEEDS">Title Deeds</option><option value="VILLAGE_HEAD_LETTER">Village Head Letter</option></select></div><div class="field"><label for="village_or_farm_name">Village / Farm Name</label><input id="village_or_farm_name" name="village_or_farm_name"/></div><div class="field"><label for="district">District</label><input id="district" name="district"/></div><div class="field"><label for="farmer_province">Province</label><select id="farmer_province" name="farmer_province"><option value="">Select province</option>{#each zimbabweProvinces as province}<option value={province}>{province}</option>{/each}</select></div><div class="field"><label for="bank_name">Bank Name</label><input id="bank_name" name="bank_name"/></div></div><label class="check"><input type="checkbox" name="has_bank_account" value="yes"/> I have a bank account for supplier payments.</label></article>
            {/if}

            <div class="section-divider"></div>
            <div><h2>Trade References</h2><p class="muted">Add at least one trade reference (maximum five). Permission to contact each referee is mandatory.</p></div>
            {#each references as reference, index}
              <article class="sub-card stack"><div class="split"><strong>Trade Reference {index + 1}</strong>{#if references.length > 1}<button class="icon-button danger-text" type="button" aria-label="Remove trade reference" onclick={() => removeReference(index)}><Trash2 size={16}/></button>{/if}</div><div class="grid-2"><div class="field"><label for={`ref_company_${index}`}>Referee Company Name *</label><input id={`ref_company_${index}`} name={`references[${index}].company_name`} bind:value={reference.company_name} required/></div><div class="field"><label for={`ref_contact_${index}`}>Contact Person *</label><input id={`ref_contact_${index}`} name={`references[${index}].contact_person_name`} bind:value={reference.contact_person_name} required/></div><div class="field"><label for={`ref_email_${index}`}>Email *</label><input id={`ref_email_${index}`} name={`references[${index}].email`} bind:value={reference.email} type="email" required/></div><div class="field"><label for={`ref_phone_${index}`}>Phone *</label><input id={`ref_phone_${index}`} name={`references[${index}].phone`} bind:value={reference.phone} type="tel" required/></div><div class="field"><label for={`ref_relationship_${index}`}>Relationship *</label><input id={`ref_relationship_${index}`} name={`references[${index}].relationship`} bind:value={reference.relationship} placeholder="e.g. Client, Buyer, Contractor" required/></div><div class="field"><label for={`ref_service_${index}`}>Service / Product</label><input id={`ref_service_${index}`} name={`references[${index}].service_product`} bind:value={reference.service_product}/></div><div class="field"><label for={`ref_start_${index}`}>Trade Start Date</label><input id={`ref_start_${index}`} name={`references[${index}].contract_start_date`} bind:value={reference.contract_start_date} type="date"/></div><div class="field"><label for={`ref_end_${index}`}>Trade End Date</label><input id={`ref_end_${index}`} name={`references[${index}].contract_end_date`} bind:value={reference.contract_end_date} type="date" min={reference.contract_start_date}/></div><div class="field"><label for={`ref_spend_${index}`}>Approximate Annual Spend</label><input id={`ref_spend_${index}`} name={`references[${index}].annual_spend`} bind:value={reference.annual_spend} placeholder="e.g. USD 10,000"/></div></div><label class="check"><input type="checkbox" name={`references[${index}].permission_granted`} value="yes" bind:checked={reference.permission_granted} required/> I confirm RTG may contact this trade reference for due diligence. *</label></article>
            {/each}
            {#if references.length < 5}<button class="add-button" type="button" onclick={addReference}><Plus size={17}/> Add another trade reference</button>{/if}
          </section>

          <div class="form-actions"><button class="btn secondary" type="button" onclick={previousStep}><ArrowLeft size={17}/> Previous</button><button class="btn ghost" type="button" onclick={saveApplication}>Save Application</button>{#if step < 3}<button class="btn" type="button" onclick={nextStep}>Continue <ArrowRight size={17}/></button>{:else}<button class="btn" type="button" onclick={nextStep}>Continue to Documents <ArrowRight size={17}/></button><button class="btn success" disabled={submitting}>{submitting ? 'Saving details…' : 'Save details & unlock uploads'} <Check size={17}/></button>{/if}</div>
        </form>
      {:else}
        <div class="form-body stack">
          {#if !data.supplier}
            <div class="completion-layout"><aside class="missing-panel"><div class="missing-panel-head"><LockKeyhole size={18}/><div><h2>Finish your application</h2><p class="muted">You can move around freely. Complete the items below before uploads and final submission are unlocked.</p></div></div>{#if missingFields.length}<ul>{#each missingFields as missing}<li><button type="button" onclick={() => { step = missing === 'Country' ? 2 : 3; window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{missing}<ArrowRight size={14}/></button></li>{/each}</ul>{:else}<div class="alert success"><CheckCircle2 size={17}/> Your draft is ready to be saved.</div>{/if}<button class="btn secondary" type="button" onclick={() => { step = 3; window.scrollTo({ top: 0, behavior: 'smooth' }); }}><ArrowLeft size={17}/> Back to details</button></aside><div class="empty-documents"><FileText size={34}/><h2>Documents unlock after details are saved</h2><p class="muted">Save the completed details section to create your supplier record and enable secure document uploads.</p><button class="btn" type="button" onclick={() => { step = 3; window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Return to details <ArrowRight size={17}/></button></div></div>
          {:else}
          <section class="quick-upload card card-pad">
            <div><h3>Quick upload</h3><p class="small muted">Choose a document, then drag and drop the file here. Upload starts in one step—no separate file-picker upload flow.</p></div>
            <div class="quick-upload-fields">
              <div class="field"><label for="quick_upload_group">Document type</label><select id="quick_upload_group" value={quickUploadCode} onchange={(event) => chooseQuickGroup(event.currentTarget.value)}><option value="">Select a document</option>{#each requirements as group}<option value={group.group_code}>{group.label}</option>{/each}</select></div>
              {#if quickUploadGroup && quickUploadGroup.options.length > 1}<div class="field"><label for="quick_upload_option">Accepted document</label><select id="quick_upload_option" bind:value={quickUploadType}><option value="">Select one</option>{#each quickUploadGroup.options as option}<option value={option.document_type}>{option.label}</option>{/each}</select></div>{/if}
              {#if quickUploadOption?.requires_expiry}<div class="field"><label for="quick_upload_expiry">Expiry date *</label><input id="quick_upload_expiry" type="date" bind:value={quickExpiry}/></div>{/if}
            </div>
            <UploadDropzone label="Drop your document here" hint="PDF, JPG or PNG · maximum 5 MB" fileName={quickUploadFile?.name || ''} busy={uploadingGroup === quickUploadCode} onfile={setQuickFile}/>
            {#if quickUploadOption?.requires_expiry || !quickUploadFile}<div class="quick-upload-actions"><button class="btn" type="button" disabled={!quickUploadGroup || !quickUploadOption || !quickUploadFile || Boolean(uploadingGroup)} onclick={uploadQuickDocument}><Upload size={15}/>{uploadingGroup === quickUploadCode ? 'Uploading…' : 'Upload document'}</button></div>{/if}
          </section>
          <div><h2>Required Documents</h2><p class="muted">Upload all mandatory documents for your supplier type (<strong>{supplierTypeLabel}</strong>) and one accepted document from every mandatory category group. PDF, JPG, or PNG; maximum 5 MB per file.</p></div>
          {#if mandatoryRequirements.length}<div class="document-progress"><div><span style={`width:${Math.round(completedRequired / mandatoryRequirements.length * 100)}%`}></span></div><strong>{completedRequired} / {mandatoryRequirements.length} required groups complete</strong></div>{/if}

          <div class="document-section"><div><h3>Statutory Documents</h3><p class="small muted">Required according to your country and supplier type.</p></div>{#each statutoryRequirements as group}<article class:satisfied={group.is_satisfied} class="document-card"><div class="document-title"><span class="doc-icon"><FileText size={19}/></span><div><strong>{group.label}</strong><small>{group.description || (group.is_mandatory ? 'Required' : 'Optional')}</small></div><span class:required={group.is_mandatory} class="requirement-badge">{group.is_satisfied ? 'Uploaded' : group.is_mandatory ? 'Required' : 'Optional'}</span></div>{#if !group.is_satisfied}<div class="upload-row">{#if group.options.length > 1}<div class="field"><span class="field-label">Accepted document</span><select aria-label={`${group.label} accepted document`} value={documentTypes[group.group_code] || ''} onchange={(event) => chooseDocumentType(group.group_code, event.currentTarget.value)}><option value="">Select one</option>{#each group.options as option}<option value={option.document_type}>{option.label}</option>{/each}</select></div>{/if}<div class="field"><span class="field-label">File</span><input aria-label={`${group.label} file`} type="file" accept=".pdf,.jpg,.jpeg,.png" onchange={(event) => chooseFile(group.group_code, event)}/></div>{#if selectedOption(group)?.requires_expiry}<div class="field"><span class="field-label">Expiry date *</span><input aria-label={`${group.label} expiry date`} type="date" value={expiryDates[group.group_code] || ''} onchange={(event) => chooseExpiry(group.group_code, event.currentTarget.value)}/></div>{/if}<button class="btn sm" type="button" disabled={uploadingGroup === group.group_code} onclick={() => uploadRequirement(group)}><Upload size={15}/>{uploadingGroup === group.group_code ? 'Uploading…' : 'Upload'}</button></div>{/if}</article>{/each}</div>

          {#if categoryRequirements.length}<div class="document-section"><div><h3>Preferred Category Certifications</h3><p class="muted">These category-specific documents are optional, but supplying them increases your chances of approval and helps RTG complete its due-diligence review.</p></div>{#each categoryRequirements as group}<article class:satisfied={group.is_satisfied} class="document-card"><div class="document-title"><span class="doc-icon"><FileText size={19}/></span><div><strong>{group.label}</strong><small>{group.description || statusLabel(group.category)}</small></div><span class="requirement-badge">{group.is_satisfied ? 'Uploaded' : 'Preferred'}</span></div>{#if !group.is_satisfied}<div class="upload-row"><div class="field"><span class="field-label">Accepted document</span><select aria-label={`${group.label} accepted document`} value={documentTypes[group.group_code] || ''} onchange={(event) => chooseDocumentType(group.group_code, event.currentTarget.value)}><option value="">Select one</option>{#each group.options as option}<option value={option.document_type}>{option.label}</option>{/each}</select></div><div class="field"><span class="field-label">File</span><input aria-label={`${group.label} file`} type="file" accept=".pdf,.jpg,.jpeg,.png" onchange={(event) => chooseFile(group.group_code, event)}/></div>{#if selectedOption(group)?.requires_expiry}<div class="field"><span class="field-label">Expiry date</span><input aria-label={`${group.label} expiry date`} type="date" value={expiryDates[group.group_code] || ''} onchange={(event) => chooseExpiry(group.group_code, event.currentTarget.value)}/></div>{/if}<button class="btn sm" type="button" disabled={uploadingGroup === group.group_code} onclick={() => uploadRequirement(group)}><Upload size={15}/>{uploadingGroup === group.group_code ? 'Uploading…' : 'Upload'}</button></div>{/if}</article>{/each}</div>{/if}

          <div class="document-section"><div><h3>Additional Optional Documents</h3><p class="small muted">Optional evidence that can strengthen your application.</p></div><article class="document-card"><label class="check"><input type="checkbox" bind:checked={hasExclusiveDealership}/> We have an exclusive dealership arrangement.</label>{#if hasExclusiveDealership}<div class="upload-row"><div class="field"><span class="field-label">Exclusive dealership licence</span><input aria-label="Exclusive dealership licence file" type="file" accept=".pdf,.jpg,.jpeg,.png" onchange={(event) => chooseFile('OPTIONAL_DEALERSHIP', event)}/></div><button class="btn secondary sm" type="button" disabled={uploadingGroup === 'OPTIONAL_DEALERSHIP'} onclick={() => uploadOptional('OPTIONAL_DEALERSHIP', { document_type: 'DEALERSHIP_CERTIFICATE', label: 'Exclusive dealership licence', requires_expiry: false })}><Upload size={15}/> Upload licence</button></div>{/if}</article></div>

          <div class="document-section"><div><h3>Other Certifications or Supporting Documents</h3><p class="small muted">Add certifications or licences that are not listed above. These are optional but may strengthen your application.</p></div>{#each [1, 2, 3, 4, 5] as slot}<article class="document-card"><div class="document-title"><span class="doc-icon"><FileText size={19}/></span><div><strong>Other document {slot}</strong><small>Enter the document name, then upload the evidence.</small></div><span class="requirement-badge">Optional</span></div><div class="upload-row"><div class="field"><label for={`other_document_name_${slot}`}>Certification or document name</label><input id={`other_document_name_${slot}`} bind:value={otherDocumentNames[`ADDITIONAL_SUPPORTING_DOCUMENT_${slot}`]} placeholder="e.g. ISO 14001 certificate"/></div><div class="field"><span class="field-label">File</span><input aria-label={`Other document ${slot} file`} type="file" accept=".pdf,.jpg,.jpeg,.png" onchange={(event) => chooseFile(`ADDITIONAL_SUPPORTING_DOCUMENT_${slot}`, event)}/></div><button class="btn secondary sm" type="button" disabled={uploadingGroup === `ADDITIONAL_SUPPORTING_DOCUMENT_${slot}`} onclick={() => uploadCustomDocument(`ADDITIONAL_SUPPORTING_DOCUMENT_${slot}`)}><Upload size={15}/> Upload</button></div></article>{/each}</div>

          <div class="form-actions end"><button class="btn ghost" type="button" onclick={saveApplication}>Save Application</button><a class="btn secondary" href="/vendor/documents">Save and finish later</a><form method="POST" action="?/submitApplication" use:enhance><button class="btn success" disabled={!allMandatoryComplete}><Check size={17}/> Submit Application</button></form></div>
          {#if !allMandatoryComplete}<div class="alert info"><LockKeyhole size={17}/> Submission unlocks after every mandatory statutory and category requirement is complete.</div>{/if}
          {/if}
        </div>
      {/if}
    </section>
  </div>
</main>

<style>
  .registration-header { background: var(--navy); color: white; padding: 16px 0; }
  :global(main.page) { padding: 18px 0 34px; }
  .registration-shell { width: min(1420px, calc(100% - 28px)); }
  .steps { grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom: 15px; }
  .registration-card { overflow: hidden; }
  .form-head { padding: 18px 24px; border-bottom: 1px solid var(--line); }
  .form-head h1 { font-size: 1.25rem; color: var(--navy); }
  .form-head p { margin: 4px 0 0; }
  .form-body { padding: 21px 24px; gap: 14px; }
  .form-body h2 { color: var(--navy); font-size: 1.2rem; }
  .form-body p { margin: 7px 0 0; }
  .form-actions { display: flex; justify-content: space-between; gap: 12px; padding-top: 22px; border-top: 1px solid var(--line); }
  .form-actions.end { justify-content: flex-end; }
  .completion-layout { display: grid; grid-template-columns: minmax(260px, .8fr) minmax(0, 1.2fr); gap: 18px; align-items: stretch; }
  .missing-panel, .empty-documents { border: 1px solid var(--line); border-radius: 12px; padding: 20px; background: #fff; }
  .missing-panel { background: #fffaf3; }
  .missing-panel-head { display: flex; gap: 10px; align-items: flex-start; }
  .missing-panel h2, .empty-documents h2 { font-size: 1.1rem; color: var(--navy); }
  .missing-panel ul { list-style: none; margin: 16px 0; padding: 0; display: grid; gap: 7px; }
  .missing-panel li button { width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border: 1px solid #eadbc8; border-radius: 8px; background: #fff; color: #704018; cursor: pointer; text-align: left; }
  .empty-documents { display: grid; place-items: center; align-content: center; text-align: center; min-height: 260px; background: linear-gradient(145deg,#f6fbfe,#fff); }
  .empty-documents :global(svg) { color: var(--blue); }
  .compact-section { gap: 14px; }
  .joined-section { padding-top: 18px; margin-top: 2px; border-top: 1px solid var(--line); }
  .inline-link, .link-button, .add-button { color: #704018; text-decoration: underline; }
  .link-button, .add-button, .icon-button { border: 0; background: transparent; cursor: pointer; }
  .add-button { display: inline-flex; align-items: center; gap: 7px; width: max-content; padding: 0; text-decoration: none; font-weight: 700; }
  .password-rules { display: grid; gap: 4px; padding: 14px; border: 1px solid var(--line); border-radius: 8px; background: #f7f9fb; color: var(--muted); font-size: .82rem; }
  .password-rules strong { color: #344154; margin-bottom: 3px; }
  .email-check-alert { display: grid; gap: 8px; margin-top: 2px; }
  .email-check-alert .btn { width: max-content; }
  .verification-panel { display: grid; gap: 10px; }
  .verification-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 3px; }
  .password-rule { display: flex; align-items: center; gap: 8px; color: var(--muted); }
  .password-rule :global(svg) { color: #9aa5b2; }
  .password-rule.rule-met { color: var(--success); font-weight: 600; }
  .password-rule.rule-met :global(svg) { color: var(--success); }
  .password-input-wrap { position: relative; }
  .password-input-wrap input { padding-right: 48px; }
  .password-toggle { position: absolute; right: 8px; top: 50%; display: grid; place-items: center; width: 34px; height: 34px; transform: translateY(-50%); border: 0; border-radius: 7px; background: transparent; color: #687386; cursor: pointer; }
  .password-toggle:hover { background: #edf3f7; color: var(--blue); }
  .status-ok { color: var(--success) !important; font-weight: 600; }
  .status-error { color: var(--danger) !important; }
  .consent-confirmed { display: flex; gap: 8px; align-items: center; }
  .farmer-toggle { display: flex; gap: 13px; align-items: flex-start; padding: 16px; border: 1px solid #b9e4c8; border-radius: 10px; background: #f0fbf4; }
  .farmer-toggle input { margin-top: 3px; accent-color: var(--success); }
  .farmer-toggle span { display: grid; gap: 4px; }
  .farmer-toggle small { color: var(--muted); }
  .supplier-type, .farmer-category { display: flex; gap: 8px; align-items: center; width: max-content; max-width: 100%; padding: 9px 12px; border-radius: 99px; background: #e9f5fb; color: #15577a; font-size: .86rem; }
  .farmer-category { border-radius: 9px; background: #effaf3; color: #21633e; }
  .section-label { font-weight: 700; font-size: .84rem; }
  .field-label { font-weight: 700; font-size: .84rem; color: #344154; }
  .section-label small { color: var(--muted); font-weight: 400; }
  .category-grid { margin-top: 8px; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
  .category-option { display: flex; align-items: center; gap: 8px; min-height: 46px; padding: 9px 10px; font-size: .82rem; }
  .category-option input { accent-color: var(--blue); }
  .section-divider { border-top: 1px solid var(--line); margin: 4px 0; }
  .sub-card { padding: 15px; border: 1px solid var(--line); border-radius: 11px; background: #fff; }
  .farmer-panel { padding: 16px; border: 1px solid #b9e4c8; border-radius: 11px; background: #f2fbf6; }
  .span-2 { grid-column: 1 / -1; }
  .danger-text { color: var(--danger); }
  .document-progress { display: flex; align-items: center; gap: 15px; }
  .document-progress > div { flex: 1; height: 8px; overflow: hidden; border-radius: 99px; background: #e3e8ed; }
  .document-progress span { display: block; height: 100%; background: var(--success); transition: width .25s; }
  .document-progress strong { white-space: nowrap; font-size: .84rem; }
  .document-section { display: grid; gap: 11px; padding-top: 6px; }
  .quick-upload{display:grid;gap:16px;border:1px solid var(--line);background:linear-gradient(180deg,#fff,#fbfaf8)}
  .quick-upload-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
  .quick-upload-actions{display:flex;justify-content:flex-end}
  .document-card { padding: 15px; border: 1px solid var(--line); border-radius: 10px; background: #fff; }
  .document-card.satisfied { border-color: #a9dbc6; background: #f5fff9; }
  .document-title { display: flex; align-items: center; gap: 11px; }
  .document-title > div { display: grid; gap: 3px; flex: 1; }
  .document-title small { color: var(--muted); }
  .doc-icon { width: 37px; height: 37px; display: grid; place-items: center; border-radius: 8px; background: #e9f5fb; color: var(--blue); }
  .requirement-badge { padding: 4px 8px; border-radius: 99px; background: #eef1f4; color: #5b6573; font-size: .7rem; font-weight: 800; }
  .requirement-badge.required { background: #fde8e8; color: #9b2424; }
  .satisfied .requirement-badge { background: #dcf8e9; color: #126b43; }
  .upload-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; align-items: end; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line); }
  .upload-row .btn { margin-bottom: 1px; }
  .alert.info { display: flex; align-items: center; gap: 8px; }
  .feedback-toast { position: fixed; z-index: 900; top: 16px; right: 18px; width: min(470px, calc(100vw - 36px)); display: grid; gap: 4px; padding: 14px 16px; border: 1px solid #e6a4a4; border-left: 5px solid var(--danger); border-radius: 10px; background: #fff5f5; color: #842525; box-shadow: 0 16px 42px rgba(57, 15, 15, .2); }
  .feedback-toast strong { font-family: 'Manrope', sans-serif; }
  .feedback-toast span { font-size: .88rem; line-height: 1.45; }
  .feedback-toast.success { border-color:#9dd9bd;border-left-color:var(--success);background:#effcf5;color:#12613d; }
  :global(.grid-2), :global(.grid-3) { gap: 13px; }
  .form-body[action*="createAccount"] { max-width: 680px; margin-inline: auto; }
  .account-layout{display:grid;grid-template-columns:minmax(280px,34%) minmax(0,1fr);gap:0;max-width:1320px;margin:0 auto;padding:34px 28px 60px}.account-layout .account-branding{min-height:650px;margin:0;border-radius:16px 0 0 16px;padding:42px 36px;background:linear-gradient(145deg,#211d1b 0%,#76502f 68%,#a67643 100%);color:#fff;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}.account-branding::after{content:'';position:absolute;width:360px;height:360px;border:1px solid rgba(255,255,255,.16);border-radius:50%;right:-180px;top:-120px}.account-branding .brand{z-index:1}.account-branding .brand-logo{width:58px;height:44px}.account-brand-copy{position:relative;z-index:1;max-width:310px}.account-brand-copy h2{font-size:clamp(1.8rem,3vw,2.8rem);line-height:1.08;color:#fff;margin:10px 0 16px}.account-brand-copy p:not(.eyebrow){color:#f0e6dc;line-height:1.6}.account-benefits{display:grid;gap:12px;margin-top:26px;color:#fff;font-size:.84rem}.account-benefits span{display:flex;align-items:center;gap:9px}.account-benefits :global(svg){color:var(--gold)}.account-layout .registration-shell{width:100%;margin:0}.account-layout .steps{display:none}.account-layout .registration-card{min-height:650px;border-radius:0 16px 16px 0;box-shadow:var(--shadow)}.account-layout .registration-card>.form-head{display:none}.account-layout .form-body[action*="createAccount"]{max-width:640px;padding:58px 64px;margin:0 auto}.account-layout .form-body[action*="createAccount"] h2{font-size:2rem}
  @media (max-width: 1100px) { .category-grid { grid-template-columns: repeat(3, 1fr); } }
  @media (max-width: 950px) { .category-grid { grid-template-columns: repeat(2, 1fr); } .upload-row { grid-template-columns: 1fr 1fr; } }
  @media (max-width: 900px) { .account-layout{display:block;padding:20px 13px 40px}.account-layout .account-branding{min-height:270px;border-radius:16px 16px 0 0;padding:28px 24px}.account-brand-copy{max-width:520px}.account-brand-copy h2{font-size:2rem}.account-branding>small{display:none}.account-layout .registration-card{min-height:0;border-radius:0 0 16px 16px}.account-layout .form-body[action*="createAccount"]{padding:34px 28px} }
  @media (max-width: 680px) { .registration-shell { width: min(100% - 20px, 1180px); } .form-head, .form-body { padding: 20px 17px; } .account-layout .form-body[action*="createAccount"]{padding:28px 20px}.form-head { align-items: flex-start; } .category-grid, .upload-row, .completion-layout, .quick-upload-fields { grid-template-columns: 1fr; } .document-title { align-items: flex-start; flex-wrap: wrap; } .form-actions { flex-wrap: wrap; } .form-actions .btn { flex: 1; } .document-progress { align-items: flex-start; flex-direction: column; width: 100%; } .document-progress > div { width: 100%; flex: 0 0 8px; } }
</style>
