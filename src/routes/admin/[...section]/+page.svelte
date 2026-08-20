<script lang="ts">
  import { enhance } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import AdminShell from '$lib/components/AdminShell.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import SearchableSelect from '$lib/components/SearchableSelect.svelte';
  import { businessCategories, countries, formatDate, formatDateTime, hotelProperties, statusLabel, statuses } from '$lib/constants';
  import { getSupabase } from '$lib/supabase';
  import {
    Building2, Clock3, CheckCircle2, AlertTriangle, Search, Plus, Download,
    FileText, Send, Leaf, Users, RefreshCw, Eye, EyeOff, ShieldBan, Tags,
    BarChart3, MapPin, Database, TrendingUp, Upload, Pencil, ArrowRight, ChevronDown
  } from '@lucide/svelte';

  let { data, form }: { data: any; form?: { message?: string; success?: boolean } } = $props();
  let search = $state('');
  let status = $state('');
  let inboxView = $state<'ALL' | 'READY' | 'UNDER_REVIEW' | 'NEED_MORE_INFO' | 'INCOMPLETE'>('ALL');
  let listPage = $state(1);
  const pageSize = 10;
  let busy = $state('');
  let selectedThread = $state<any>(null);
  const pageCount = (rows: any[]) => Math.max(1, Math.ceil(rows.length / pageSize));
  const pageSlice = (rows: any[], page: number) => rows.slice((page - 1) * pageSize, page * pageSize);
  let messageText = $state('');
  let trendView = $state<'monthly' | 'weekly'>('monthly');
  let locationView = $state<'locations' | 'countries'>('locations');
  let reportSearch = $state('');
  let reportCountry = $state('');
  let reportCategory = $state('');
  let reportSize = $state('');
  let expiryFilter = $state('ALL');
  let sustainabilitySearch = $state('');
  let sustainabilitySize = $state('');
  let sustainabilityOwnership = $state('');
  let sustainabilityCertification = $state('');
  let sustainabilityCategoryPage = $state(1);
  let sustainabilityCertificationPage = $state(1);
  let sustainabilityDetailPage = $state(1);
  const sustainabilityCategoryPageSize = 5;
  const sustainabilityCertificationPageSize = 5;
  const sustainabilityDetailPageSize = 10;
  let reportCategoryPage = $state(1);
  let reportPreviewOpen = $state(false);
  let showAdminCreatePassword = $state(false);
  let showVendorManagePassword = $state(false);
  let openAdminAccount = $state<string | null>(null);
  let benchmarkSearch = $state('');
  let benchmarkCurrency = $state('ALL');
  let benchmarkRegion = $state('ALL');
  let benchmarkView = $state<'comparison' | 'history'>('comparison');
  let benchmarkComparisonPage = $state(1);
  let benchmarkHistoryPage = $state(1);
  let overviewTablePage = $state(1);
  let recentBenchmarkPage = $state(1);
  let highVariancePage = $state(1);
  let savingsPage = $state(1);
  let cataloguePage = $state(1);
  let uploadBatchPage = $state(1);
  let historyTablePage = $state(1);
  let reviewBatchPage = $state(1);
  let invalidLinePage = $state(1);
  let outlierPage = $state(1);
  let matrixDimension = $state<'SUPPLIER' | 'REGION'>('SUPPLIER');
  let historyItemId = $state('');
  let overviewHotel: string = $state(hotelProperties[0]?.[0] || '');
  let overviewCurrency = $state('USD');
  let overviewPeriod = $state('');
  let overviewSearch = $state('');
  let trackingItemId = $state('');
  let trackingItemInitialized = $state(false);
  const allPropertiesValue = 'ALL_PROPERTIES';
  let trackingCurrency = $state('USD');
  let trackingPeriod = $state<'WEEK' | 'MONTH' | 'YEAR'>('MONTH');
  let uploadLineCount = $state(1);
  let entryItemId = $state('');
  let entrySupplierId = $state('');
  const priceLinks = [
    ['/admin/price-tracking', 'Overview'],
    ['/admin/price-tracking/catalogue', 'Item Catalogue'],
    ['/admin/price-tracking/enter-price', 'Enter Price'],
    ['/admin/price-tracking/upload', 'Upload Quotation'],
    ['/admin/price-tracking/matrix', 'Comparison Matrix'],
    ['/admin/price-tracking/history', 'Item History'],
    ['/admin/price-tracking/review', 'Review Queue']
  ] as const;
  const db = () => getSupabase();
  const loadPdfTools = () => Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const suppliers = $derived((data.suppliers || []).filter((s: any) =>
    (!search || `${s.company_name} ${s.email} ${s.registration_number || ''}`.toLowerCase().includes(search.toLowerCase())) &&
    (!status || s.status === status) &&
    (inboxView === 'ALL' || (inboxView === 'READY' && s.status === 'SUBMITTED') || (inboxView === 'UNDER_REVIEW' && s.status === 'UNDER_REVIEW') || (inboxView === 'NEED_MORE_INFO' && s.status === 'NEED_MORE_INFO') || (inboxView === 'INCOMPLETE' && s.status === 'INCOMPLETE'))
  ));
  const inboxCounts = $derived({ all: (data.suppliers || []).length, ready: (data.suppliers || []).filter((s: any) => s.status === 'SUBMITTED').length, underReview: (data.suppliers || []).filter((s: any) => s.status === 'UNDER_REVIEW').length, moreInfo: (data.suppliers || []).filter((s: any) => s.status === 'NEED_MORE_INFO').length, incomplete: (data.suppliers || []).filter((s: any) => s.status === 'INCOMPLETE').length });
  const supplierPageCount = $derived(Math.max(1, Math.ceil(suppliers.length / pageSize)));
  const pagedSuppliers = $derived(suppliers.slice((listPage - 1) * pageSize, listPage * pageSize));
  const expiryRows = $derived(data.documents || []);
  const filteredExpiryRows = $derived(expiryRows.filter((document: any) => { const days = (new Date(document.expiry_date).getTime() - Date.now()) / 86400000; return expiryFilter === 'ALL' || (expiryFilter === 'EXPIRED' && days < 0) || (expiryFilter === '30' && days >= 0 && days <= 30) || (expiryFilter === '60' && days > 30 && days <= 60) || (expiryFilter === '90' && days > 60 && days <= 90); }));
  const auditRows = $derived(data.logs || []);
  const changeRows = $derived(data.changes || []);
  const adminRows = $derived(data.admins || []);
  const threadRows = $derived(data.threads || []);
  const approvedReport = $derived((data.suppliers || []).filter((supplier: any) => supplier.status === 'APPROVED' && (!reportSearch || `${supplier.company_name} ${supplier.email}`.toLowerCase().includes(reportSearch.toLowerCase())) && (!reportCountry || supplier.country === reportCountry) && (!reportCategory || supplier.business_category === reportCategory) && (!reportSize || supplier.business_size === reportSize)));
  const sustainabilityData = $derived(data.sustainability || { suppliers: [], total: 0, local: 0, womenOwned: 0, youthOwned: 0, farmers: 0, directors: 0, femaleDirectors: 0, youthDirectors: 0, categories: [], sizes: [] });
  const sustainabilityRows = $derived((sustainabilityData.suppliers || []).filter((supplier: any) => (!sustainabilitySearch || `${supplier.company_name} ${supplier.country}`.toLowerCase().includes(sustainabilitySearch.toLowerCase())) && (!sustainabilitySize || supplier.business_size === sustainabilitySize) && (!sustainabilityOwnership || (sustainabilityOwnership === 'WOMEN' ? supplier.women_owned : sustainabilityOwnership === 'YOUTH' ? supplier.youth_owned : supplier.is_small_scale_farmer))));
  const sustainabilityCategoryRows = $derived(sustainabilityData.categoryEvidence || []);
  const sustainabilityCertificationRows = $derived((sustainabilityData.certificationEvidence || []).filter((row: any) => !sustainabilityCertification || row.document_type === sustainabilityCertification));
  const sustainabilityDetailRows = $derived(sustainabilityRows.filter((supplier: any) => !sustainabilityCertification || supplier.documents?.some((document: any) => document.document_type === sustainabilityCertification)));
  const sustainabilityCategoryPageCount = $derived(Math.max(1, Math.ceil(sustainabilityCategoryRows.length / sustainabilityCategoryPageSize)));
  const sustainabilityCertificationPageCount = $derived(Math.max(1, Math.ceil(sustainabilityCertificationRows.length / sustainabilityCertificationPageSize)));
  const sustainabilityDetailPageCount = $derived(Math.max(1, Math.ceil(sustainabilityDetailRows.length / sustainabilityDetailPageSize)));
  const pagedSustainabilityCategories = $derived(sustainabilityCategoryRows.slice((sustainabilityCategoryPage - 1) * sustainabilityCategoryPageSize, sustainabilityCategoryPage * sustainabilityCategoryPageSize));
  const pagedSustainabilityCertifications = $derived(sustainabilityCertificationRows.slice((sustainabilityCertificationPage - 1) * sustainabilityCertificationPageSize, sustainabilityCertificationPage * sustainabilityCertificationPageSize));
  const pagedSustainabilityDetails = $derived(sustainabilityDetailRows.slice((sustainabilityDetailPage - 1) * sustainabilityDetailPageSize, sustainabilityDetailPage * sustainabilityDetailPageSize));
  const reportCategorySummary = $derived((([...new Map(approvedReport.map((supplier: any) => [supplier.business_category || 'OTHER', approvedReport.filter((item: any) => (item.business_category || 'OTHER') === (supplier.business_category || 'OTHER')).length])).entries()]) as [string, number][]).sort((a, b) => b[1] - a[1]));
  const reportSizeSummary = $derived((([...new Map(approvedReport.map((supplier: any) => [supplier.business_size || 'UNCLASSIFIED', approvedReport.filter((item: any) => (item.business_size || 'UNCLASSIFIED') === (supplier.business_size || 'UNCLASSIFIED')).length])).entries()]) as [string, number][]));
  const reportCategoryPageCount = $derived(Math.max(1, Math.ceil(reportCategorySummary.length / 5)));
  const pagedReportCategories = $derived(reportCategorySummary.slice((reportCategoryPage - 1) * 5, reportCategoryPage * 5));
  const benchmarkItems = $derived(data.benchmarkItems || []);
  const benchmarkObservations = $derived(data.benchmarkObservations || []);
  const benchmarkSuppliers = $derived(data.benchmarkSuppliers || []);
  const selectedEntryItem = $derived(benchmarkItems.find((item: any) => item.id === entryItemId));
  const relevantEntrySuppliers = $derived(entryItemId ? benchmarkSuppliers.filter((supplier: any) => supplier.business_category === selectedEntryItem?.category) : []);
  const benchmarkItemOptions = $derived(benchmarkItems.map((item: any) => ({
    value: item.id,
    label: `${item.item_code} · ${item.item_name}`,
    description: `Standard unit: ${item.standard_uom}`
  })));
  $effect(() => {
    if (!trackingItemInitialized && benchmarkItems.length) {
      trackingItemId = benchmarkItems[0].id;
      trackingItemInitialized = true;
    }
  });
  const benchmarkRegions = $derived([...new Set(benchmarkObservations.map((row: any) => row.supplier_region).filter(Boolean))].sort());
  const benchmarkFilteredObservations = $derived(benchmarkObservations.filter((row: any) => {
    const item = row.price_benchmark_items || {};
    const searchValue = `${item.item_name || ''} ${item.item_code || ''} ${row.supplier_name || ''}`.toLowerCase();
    return (!benchmarkSearch || searchValue.includes(benchmarkSearch.toLowerCase())) &&
      (benchmarkCurrency === 'ALL' || row.currency === benchmarkCurrency) &&
      (benchmarkRegion === 'ALL' || row.supplier_region === benchmarkRegion);
  }));
  function median(values: number[]) {
    const sorted = [...values].sort((a, b) => a - b);
    if (!sorted.length) return 0;
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  }
  function buildBenchmarkRows(rows: any[]) {
    const groups = new Map<string, any>();
    for (const row of rows) {
      const item = row.price_benchmark_items || {};
      const key = `${row.item_id}:${row.currency}`;
      const current = groups.get(key) || { item, currency: row.currency, observations: [] };
      current.observations.push(row);
      groups.set(key, current);
    }
    return [...groups.values()].map((group) => {
      const observations = group.observations;
      const prices = observations.map((row: any) => Number(row.normalized_price)).filter((price: number) => Number.isFinite(price));
      const reference = median(prices);
      const lowest = observations.reduce((best: any, row: any) => Number(row.normalized_price) < Number(best.normalized_price) ? row : best, observations[0]);
      const supplierCount = new Set(observations.map((row: any) => row.supplier_name)).size;
      const highest = observations.reduce((best: any, row: any) => Number(row.normalized_price) > Number(best.normalized_price) ? row : best, observations[0]);
      const variancePct = reference ? ((Number(highest.normalized_price) - Number(lowest.normalized_price)) / reference) * 100 : 0;
      return { ...group, reference, average: prices.length ? prices.reduce((sum: number, price: number) => sum + price, 0) / prices.length : 0, lowest, highest, variancePct, supplierCount, count: observations.length };
    }).sort((a, b) => a.item.item_name.localeCompare(b.item.item_name));
  }
  const benchmarkRows = $derived(buildBenchmarkRows(benchmarkFilteredObservations));
  const recentBenchmarkObservations = $derived(benchmarkObservations);
  const highVarianceRows = $derived(benchmarkRows.filter((row: any) => row.count > 1 && row.variancePct >= 20));
  const savingsRows = $derived(benchmarkRows.map((row: any) => ({ ...row, potentialSaving: Math.max(0, row.reference - Number(row.lowest.normalized_price)), savingPct: row.reference ? Math.max(0, (row.reference - Number(row.lowest.normalized_price)) / row.reference * 100) : 0 })).filter((row: any) => row.potentialSaving > 0).sort((a: any, b: any) => b.potentialSaving - a.potentialSaving));
  const benchmarkBatches = $derived(data.benchmarkBatches || []);
  const benchmarkUploadLines = $derived(data.benchmarkUploadLines || []);
  const batchById = $derived(new Map<string, any>(benchmarkBatches.map((batch: any) => [batch.id, batch] as [string, any])));
  const uploadLineStats = $derived.by(() => {
    const stats = new Map<string, { total: number; blocked: number }>();
    for (const line of benchmarkUploadLines) {
      const current = stats.get(line.batch_id) || { total: 0, blocked: 0 };
      current.total += 1;
      if (line.validation_status !== 'VALID') current.blocked += 1;
      stats.set(line.batch_id, current);
    }
    return stats;
  });
  const duplicateBenchmarkItems = $derived((() => {
    const groups = new Map<string, any[]>();
    for (const item of benchmarkItems) {
      const key = String(item.item_name || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
      if (!key) continue;
      groups.set(key, [...(groups.get(key) || []), item]);
    }
    return [...groups.values()].filter((group) => group.length > 1);
  })());
  const invalidUploadLines = $derived(benchmarkUploadLines.filter((line: any) => line.validation_status !== 'VALID' && batchById.get(line.batch_id)?.status === 'REVIEW'));
  const outlierBenchmarkObservations = $derived(benchmarkObservations.filter((row: any) => row.quality_flags?.outlier));
  const reviewBatches = $derived(benchmarkBatches.filter((batch: any) => batch.status === 'REVIEW'));
  const matrixHotelCodes: Record<string, string> = {
    'The Rainbow Towers Hotel (Harare)': 'RTH',
    'New Ambassador Hotel (Harare)': 'NAH',
    'Montclair Resort and Conference Centre (Nyanga)': 'MRC',
    'Bulawayo Rainbow Hotel (Bulawayo)': 'BRH',
    'Kadoma Rainbow Hotel (Kadoma)': 'KDH',
    "A'Zambezi River Lodge (Vic Falls)": 'AZRL',
    'Victoria Falls Rainbow Hotel (Victoria Falls)': 'VFRH'
  };
  const matrixHotelColumns = hotelProperties.map(([name, location]) => ({ name, location, code: matrixHotelCodes[name] || name.slice(0, 3).toUpperCase() }));
  const matrixColumns = $derived(matrixHotelColumns.map((hotel) => hotel.name));
  const matrixHotelAliases: Record<string, string> = {
    RTH: matrixHotelColumns[0]?.name,
    NAH: matrixHotelColumns[1]?.name,
    MRC: matrixHotelColumns[2]?.name,
    BRH: matrixHotelColumns[3]?.name,
    KDH: matrixHotelColumns[4]?.name,
    KRH: matrixHotelColumns[4]?.name,
    AZRL: matrixHotelColumns[5]?.name,
    VFRH: matrixHotelColumns[6]?.name,
    KHCC: matrixHotelColumns[2]?.name
  };
  const matrixHotelName = (value: unknown) => {
    const raw = String(value || '').trim();
    return matrixHotelColumns.find((hotel) => hotel.name === raw)?.name || matrixHotelAliases[raw.toUpperCase()] || raw;
  };
  function buildMatrixRows(rows: any[]) {
    const groups = new Map<string, any>();
    for (const row of rows) {
      const item = row.price_benchmark_items || {};
      const key = `${row.item_id}:${row.currency}`;
      const current = groups.get(key) || { item, currency: row.currency, cells: {} as Record<string, any> };
      const column = matrixHotelName(row.destination_property);
      if (!matrixHotelColumns.some((hotel) => hotel.name === column)) continue;
      const existing = current.cells[column];
      if (!existing || Number(row.normalized_price) < Number(existing.normalized_price)) current.cells[column] = row;
      groups.set(key, current);
    }
    return [...groups.values()].map((row) => {
      const available = matrixHotelColumns.map((hotel) => row.cells[hotel.name]).filter(Boolean);
      const cheapest = available.reduce((best: any, observation: any) => !best || Number(observation.normalized_price) < Number(best.normalized_price) ? observation : best, null);
      return { ...row, cheapest, cheapestHotel: cheapest ? matrixHotelName(cheapest.destination_property) : '', availableHotelCount: available.length };
    }).sort((a, b) => a.item.item_name.localeCompare(b.item.item_name) || a.currency.localeCompare(b.currency));
  }
  const matrixRows = $derived(buildMatrixRows(benchmarkFilteredObservations));
  const historyAllRows = $derived(benchmarkObservations.filter((row: any) => !historyItemId || row.item_id === historyItemId).sort((a: any, b: any) => new Date(a.quote_date).getTime() - new Date(b.quote_date).getTime()));
  const historyRows = $derived(pageSlice(historyAllRows, historyTablePage));
  const formatChartValue = (value: number, currency: string) => `${currency === 'ALL' ? '' : `${currency} `}${Number(value || 0).toLocaleString('en-ZW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const historyMaxPrice = $derived(Math.max(1, ...historyAllRows.map((row: any) => Number(row.normalized_price) || 0)));

  type TrackingBucket = { key: string; label: string };
  const trackingAnchorDate = new Date().toISOString().slice(0, 10);
  const trackingHotelNames: string[] = hotelProperties.map(([name]) => name);
  const dateKey = (date: Date) => date.toISOString().slice(0, 10);
  const monthKey = (date: Date) => date.toISOString().slice(0, 7);
  const addUtcDays = (date: Date, days: number) => new Date(date.getTime() + days * 86400000);
  const isLaterObservation = (candidate: any, existing: any) => {
    const candidateDate = String(candidate.quote_date || '');
    const existingDate = String(existing.quote_date || '');
    return candidateDate > existingDate || (candidateDate === existingDate && String(candidate.created_at || '') > String(existing.created_at || ''));
  };
  function buildTrackingBuckets(period: 'WEEK' | 'MONTH' | 'YEAR'): TrackingBucket[] {
    const anchor = new Date(`${trackingAnchorDate}T00:00:00Z`);
    if (period === 'YEAR') {
      return Array.from({ length: 12 }, (_, index) => {
        const date = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - 11 + index, 1));
        return { key: monthKey(date), label: date.toLocaleDateString('en-ZW', { month: 'short', year: '2-digit', timeZone: 'UTC' }) };
      });
    }
    const days = period === 'WEEK' ? 7 : 30;
    return Array.from({ length: days }, (_, index) => {
      const date = addUtcDays(anchor, index - days + 1);
      return { key: dateKey(date), label: date.toLocaleDateString('en-ZW', { day: '2-digit', month: 'short', timeZone: 'UTC' }) };
    });
  }
  const trackingBuckets = $derived(buildTrackingBuckets(trackingPeriod));
  const trackingRows = $derived(benchmarkObservations.filter((row: any) => row.item_id === trackingItemId && row.currency === trackingCurrency));
  const trackingBucketHotelPrices = $derived(trackingBuckets.map((bucket: TrackingBucket) => {
    const latest = new Map<string, any>();
    for (const row of trackingRows) {
      const rowDate = String(row.quote_date || '');
      const rowBucket = trackingPeriod === 'YEAR' ? rowDate.slice(0, 7) : rowDate.slice(0, 10);
      if (rowBucket !== bucket.key) continue;
      const hotel = matrixHotelName(row.destination_property);
      if (!trackingHotelNames.includes(hotel)) continue;
      const normalizedPrice = Number(row.normalized_price);
      if (!Number.isFinite(normalizedPrice)) continue;
      const existing = latest.get(hotel);
      if (!existing || isLaterObservation(row, existing)) latest.set(hotel, row);
    }
    return new Map([...latest.entries()].map(([hotel, row]) => [hotel, Number(row.normalized_price)]));
  }));
  const trackingGroupAverageValues = $derived(trackingBucketHotelPrices.map((prices: Map<string, number>) => {
    const available = [...prices.values()].filter((price) => Number.isFinite(price));
    return available.length ? available.reduce((sum, price) => sum + price, 0) / available.length : null;
  }));
  const trackingShowAll = $derived(overviewHotel === allPropertiesValue);
  const trackingHotelSeries = $derived(trackingHotelNames.map((hotel: string, colorIndex: number) => ({
    hotel,
    colorIndex,
    values: trackingBucketHotelPrices.map((prices: Map<string, number>) => prices.get(hotel) ?? null)
  })).filter((series) => trackingShowAll ? series.values.some((price) => price !== null) : series.hotel === overviewHotel));
  const trackingValues = $derived([
    ...trackingGroupAverageValues.filter((price): price is number => price !== null),
    ...trackingHotelSeries.flatMap((series) => series.values.filter((price): price is number => price !== null))
  ]);
  const trackingChartMax = $derived(Math.max(1, ...trackingValues) * 1.1);
  const trackingChartTicks = $derived(Array.from({ length: 5 }, (_, index) => trackingChartMax * (1 - index / 4)));
  const trackingChartX = (index: number) => trackingBuckets.length <= 1 ? 80 : 80 + (index / (trackingBuckets.length - 1)) * 670;
  const trackingChartY = (price: number) => 230 - (Math.max(0, price) / trackingChartMax) * 190;
  const trackingLineSegments = (values: Array<number | null>) => {
    const segments: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    let previous: { x: number; y: number } | null = null;
    values.forEach((price, index) => {
      if (price === null || !Number.isFinite(price)) {
        previous = null;
        return;
      }
      const point = { x: trackingChartX(index), y: trackingChartY(price) };
      if (previous) segments.push({ x1: previous.x, y1: previous.y, x2: point.x, y2: point.y });
      previous = point;
    });
    return segments;
  };
  const trackingSinglePoints = (values: Array<number | null>) => {
    const points = values.flatMap((price, index) => price === null || !Number.isFinite(price) ? [] : [{ x: trackingChartX(index), y: trackingChartY(price) }]);
    return points.length === 1 ? points : [];
  };
  const trackingHasData = $derived(trackingValues.length > 0);
  const trackingObservationCount = $derived(trackingBucketHotelPrices.reduce((count: number, prices: Map<string, number>) => count + (trackingShowAll ? prices.size : prices.has(overviewHotel) ? 1 : 0), 0));
  const showTrackingLabel = (index: number) => {
    const lastIndex = trackingBuckets.length - 1;
    if (trackingPeriod === 'WEEK') return true;
    if (trackingPeriod === 'YEAR') return index % 2 === 0 || index === lastIndex;
    // Monthly view has daily buckets. Keep the final date, but suppress the
    // scheduled weekly label immediately before it so the two dates cannot
    // overlap on the compact SVG axis.
    return index === 0 || index === lastIndex || (index % 7 === 0 && index < lastIndex - 2);
  };
  const benchmarkStats = $derived({
    items: benchmarkItems.length,
    observations: benchmarkObservations.length,
    suppliers: new Set(benchmarkObservations.map((row: any) => row.supplier_name)).size,
    regions: new Set(benchmarkObservations.map((row: any) => row.supplier_region)).size
  });
  const overviewPeriodOptions = $derived([...new Set(benchmarkObservations.map((row: any) => String(row.quote_date || '').slice(0, 7)).filter(Boolean))].sort().reverse() as string[]);
  const overviewPeriodValue = $derived(overviewPeriod || overviewPeriodOptions[0] || new Date().toISOString().slice(0, 7));
  const overviewPreviousPeriod = $derived((() => {
    const [year, month] = overviewPeriodValue.split('-').map(Number);
    if (!year || !month) return '';
    const previous = new Date(year, month - 2, 1);
    return `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, '0')}`;
  })());
  const overviewPeriodRows = $derived(benchmarkObservations.filter((row: any) => row.currency === overviewCurrency && String(row.quote_date || '').startsWith(overviewPeriodValue)));
  const overviewPreviousRows = $derived(benchmarkObservations.filter((row: any) => row.currency === overviewCurrency && (overviewHotel === allPropertiesValue || matrixHotelName(row.destination_property) === overviewHotel) && String(row.quote_date || '').startsWith(overviewPreviousPeriod)));
  const latestOverviewRow = (rows: any[]) => [...rows].sort((a, b) => new Date(b.quote_date).getTime() - new Date(a.quote_date).getTime())[0];
  const overviewRows = $derived((() => {
    const selectedPeriodRows = overviewPeriodRows.filter((row: any) => overviewHotel === allPropertiesValue || matrixHotelName(row.destination_property) === overviewHotel);
    const itemIds = [...new Set(selectedPeriodRows.map((row: any) => row.item_id))];
    return itemIds.flatMap((itemId) => {
      const groupRows = overviewPeriodRows.filter((row: any) => row.item_id === itemId);
      const latestHotelRows = [...groupRows.reduce((hotels: Map<string, any>, row: any) => {
        const hotel = matrixHotelName(row.destination_property);
        if (!trackingHotelNames.includes(hotel)) return hotels;
        const existing = hotels.get(hotel);
        if (!existing || isLaterObservation(row, existing)) hotels.set(hotel, row);
        return hotels;
      }, new Map<string, any>()).values()] as any[];
      const targets = overviewHotel === allPropertiesValue
        ? latestHotelRows
        : [latestOverviewRow(selectedPeriodRows.filter((row: any) => row.item_id === itemId))].filter(Boolean);
      const prices = latestHotelRows.map((row: any) => Number(row.normalized_price)).filter((price: number) => Number.isFinite(price));
      const cheapest = latestHotelRows.reduce((best: any, row: any) => !best || Number(row.normalized_price) < Number(best.normalized_price) ? row : best, null);
      const highest = latestHotelRows.reduce((best: any, row: any) => !best || Number(row.normalized_price) > Number(best.normalized_price) ? row : best, null);
      const groupAverage = prices.length ? prices.reduce((sum: number, price: number) => sum + price, 0) / prices.length : 0;
      return targets.map((target: any) => {
        const property = matrixHotelName(target.destination_property);
        const previous = latestOverviewRow(overviewPreviousRows.filter((row: any) => row.item_id === itemId && (overviewHotel === allPropertiesValue ? matrixHotelName(row.destination_property) === property : true)));
        const currentPrice = Number(target.normalized_price || 0);
        const momPct = previous && Number(previous.normalized_price) ? ((currentPrice - Number(previous.normalized_price)) / Number(previous.normalized_price)) * 100 : null;
        const cheapestPrice = cheapest ? Number(cheapest.normalized_price) : null;
        const varianceAmount = cheapestPrice !== null && Number.isFinite(cheapestPrice) ? currentPrice - cheapestPrice : null;
        const variancePct = varianceAmount !== null && cheapestPrice !== null && cheapestPrice > 0 ? (varianceAmount / cheapestPrice) * 100 : null;
        return {
          item: target?.price_benchmark_items || {}, target, property, currentPrice, groupAverage, cheapest, highest,
          supplierCount: new Set(latestHotelRows.map((row: any) => row.supplier_name)).size,
          rank: 1 + latestHotelRows.filter((row: any) => Number(row.normalized_price) < currentPrice).length,
          spreadPct: groupAverage && highest && cheapest ? ((Number(highest.normalized_price) - Number(cheapest.normalized_price)) / groupAverage) * 100 : 0,
          momPct,
          varianceAmount,
          variancePct
        };
      });
    }).flat().filter((row: any) => !overviewSearch || `${row.item.item_name || ''} ${row.item.item_code || ''}`.toLowerCase().includes(overviewSearch.toLowerCase())).sort((a: any, b: any) => String(a.item.item_name || '').localeCompare(String(b.item.item_name || '')) || String(a.property || '').localeCompare(String(b.property || '')));
  })());
  const overviewStats = $derived({
    monitored: overviewRows.length,
    anomalies: overviewRows.filter((row: any) => row.spreadPct >= 20 || (row.momPct !== null && Math.abs(row.momPct) >= 10)).length,
    leakage: overviewRows.reduce((sum: number, row: any) => sum + Math.max(0, row.currentPrice - Number(row.cheapest?.normalized_price || row.currentPrice)), 0)
  });
  const benchmarkComparisonPageCount = $derived(pageCount(matrixRows));
  const pagedBenchmarkComparisonRows = $derived(pageSlice(matrixRows, benchmarkComparisonPage));
  const benchmarkHistoryPageCount = $derived(pageCount(benchmarkFilteredObservations));
  const pagedBenchmarkHistoryRows = $derived(pageSlice(benchmarkFilteredObservations, benchmarkHistoryPage));
  const overviewTablePageCount = $derived(pageCount(overviewRows));
  const pagedOverviewRows = $derived(pageSlice(overviewRows, overviewTablePage));
  const recentBenchmarkPageCount = $derived(pageCount(recentBenchmarkObservations));
  const pagedRecentBenchmarkObservations = $derived(pageSlice(recentBenchmarkObservations, recentBenchmarkPage));
  const highVariancePageCount = $derived(pageCount(highVarianceRows));
  const pagedHighVarianceRows = $derived(pageSlice(highVarianceRows, highVariancePage));
  const savingsPageCount = $derived(pageCount(savingsRows));
  const pagedSavingsRows = $derived(pageSlice(savingsRows, savingsPage));
  const cataloguePageCount = $derived(pageCount(benchmarkItems));
  const pagedCatalogueItems = $derived(pageSlice(benchmarkItems, cataloguePage));
  const uploadBatchPageCount = $derived(pageCount(benchmarkBatches));
  const pagedUploadBatches = $derived(pageSlice(benchmarkBatches, uploadBatchPage));
  const historyTablePageCount = $derived(pageCount(historyAllRows));
  const pagedHistoryRows = $derived(pageSlice(historyRows, historyTablePage));
  const reviewBatchPageCount = $derived(pageCount(reviewBatches));
  const pagedReviewBatches = $derived(pageSlice(reviewBatches, reviewBatchPage));
  const invalidLinePageCount = $derived(pageCount(invalidUploadLines));
  const pagedInvalidUploadLines = $derived(pageSlice(invalidUploadLines, invalidLinePage));
  const outlierPageCount = $derived(pageCount(outlierBenchmarkObservations));
  const pagedOutlierObservations = $derived(pageSlice(outlierBenchmarkObservations, outlierPage));
  const hotelNames = $derived(hotelProperties.map(([name]) => name));
  const formatBenchmarkMoney = (value: number, currency: string) => `${currency} ${Number(value || 0).toLocaleString('en-ZW', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  $effect(() => { search; status; reportSearch; reportCountry; reportCategory; reportSize; sustainabilitySearch; sustainabilitySize; sustainabilityOwnership; sustainabilityCertification; benchmarkSearch; benchmarkCurrency; benchmarkRegion; overviewSearch; historyItemId; expiryFilter; listPage = Math.min(listPage, supplierPageCount); reportCategoryPage = Math.min(reportCategoryPage, reportCategoryPageCount); sustainabilityCategoryPage = Math.min(sustainabilityCategoryPage, sustainabilityCategoryPageCount); sustainabilityCertificationPage = Math.min(sustainabilityCertificationPage, sustainabilityCertificationPageCount); sustainabilityDetailPage = Math.min(sustainabilityDetailPage, sustainabilityDetailPageCount); benchmarkComparisonPage = Math.min(benchmarkComparisonPage, benchmarkComparisonPageCount); benchmarkHistoryPage = Math.min(benchmarkHistoryPage, benchmarkHistoryPageCount); overviewTablePage = Math.min(overviewTablePage, overviewTablePageCount); recentBenchmarkPage = Math.min(recentBenchmarkPage, recentBenchmarkPageCount); highVariancePage = Math.min(highVariancePage, highVariancePageCount); savingsPage = Math.min(savingsPage, savingsPageCount); cataloguePage = Math.min(cataloguePage, cataloguePageCount); uploadBatchPage = Math.min(uploadBatchPage, uploadBatchPageCount); historyTablePage = Math.min(historyTablePage, historyTablePageCount); reviewBatchPage = Math.min(reviewBatchPage, reviewBatchPageCount); invalidLinePage = Math.min(invalidLinePage, invalidLinePageCount); outlierPage = Math.min(outlierPage, outlierPageCount); if (!search && !status) listPage = Math.max(1, listPage); });
  const title = $derived((data.section || '').split('/').map((v: string) => statusLabel(v)).join(' · '));

  async function rpc(name: string, args: Record<string, unknown>, key = name) {
    busy = key;
    const { error } = await db().rpc(name, args);
    busy = '';
    if (error) alert(error.message); else await invalidateAll();
  }
  function toggleAdminPanel(event: MouseEvent, userId: string) {
    event.preventDefault();
    const summary = event.currentTarget as HTMLElement;
    const menu = summary.closest('.admin-account-menu');
    const willOpen = openAdminAccount !== userId;
    openAdminAccount = willOpen ? userId : null;
    if (!willOpen) return;
    requestAnimationFrame(() => {
      const panel = menu?.querySelector<HTMLElement>('.account-actions');
      panel?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      panel?.focus({ preventScroll: true });
    });
  }
  function positionVendorPanel(event: MouseEvent) {
    const summary = event.currentTarget as HTMLElement;
    requestAnimationFrame(() => {
      const details = summary.closest('details');
      const panel = details?.querySelector<HTMLElement>('.inline-account-actions');
      if (!details || !panel) return;
      if (!details.open) {
        for (const property of ['position', 'z-index', 'top', 'right', 'bottom', 'left', 'width']) panel.style.removeProperty(property);
        return;
      }
      const compact = window.innerWidth <= 800;
      panel.style.position = 'fixed';
      panel.style.zIndex = '100';
      panel.style.top = '16px';
      panel.style.left = compact ? '18px' : '0px';
      panel.style.right = compact ? '18px' : 'auto';
      panel.style.width = compact ? `${Math.max(0, window.innerWidth - 36)}px` : '310px';
      const anchor = summary.getBoundingClientRect();
      const panelBox = panel.getBoundingClientRect();
      const top = anchor.bottom + 8 + panelBox.height <= window.innerHeight - 16
        ? anchor.bottom + 8
        : Math.max(16, anchor.top - panelBox.height - 8);
      const left = compact
        ? 18
        : Math.min(Math.max(16, anchor.right - panelBox.width), window.innerWidth - panelBox.width - 16);
      panel.style.top = `${top}px`;
      panel.style.left = `${left}px`;
    });
  }
  async function sendMessage() {
    if (!selectedThread || !messageText.trim()) return;
    busy = 'message';
    const { error } = await db().from('messages').insert({
      thread_id: selectedThread.id, message_text: messageText.trim(), sender_type: 'admin',
      sender_id: data.admin.id, sender_name: data.admin.full_name,
      read_by_admin: true, read_by_vendor: false
    });
    busy = '';
    if (error) alert(error.message); else { messageText = ''; await invalidateAll(); }
  }
  async function reviewProfileChange(changeId: string, decision: 'APPROVED' | 'REJECTED') {
    const notes = window.prompt(
      decision === 'APPROVED' ? 'Optional approval note' : 'Explain why these changes are being rejected',
      ''
    );
    if (notes === null) return;
    if (decision === 'REJECTED' && notes.trim().length < 5) return alert('Add a rejection note of at least 5 characters.');
    await rpc('review_profile_change_baas', { p_request_id: changeId, p_decision: decision, p_notes: notes.trim() || null }, changeId);
  }
  function exportSuppliers() {
    const rows = data.section === 'reports' ? approvedReport : data.suppliers || [];
    const fields = ['company_name','email','business_category','status','country','registration_number','tax_id','created_at'];
    const csv = [fields.join(','), ...rows.map((row: any) => fields.map((field) => `"${String(row[field] ?? '').replaceAll('"','""')}"`).join(','))].join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = `rtg-suppliers-${new Date().toISOString().slice(0,10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  function exportSustainability() {
    const rows = sustainabilityData.certificationEvidence || [];
    const fields = ['category', 'label', 'requirement_level', 'is_mandatory', 'total', 'submitted', 'verified', 'missing', 'coverage'];
    const csv = [fields.join(','), ...rows.map((row: any) => fields.map((field) => `"${String(row[field] ?? '').replaceAll('"', '""')}"`).join(','))].join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = `rtg-sustainability-metrics-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  const priceReportDate = () => new Date().toLocaleDateString('en-ZW', { day: '2-digit', month: 'short', year: 'numeric' });
  const priceReportMoney = (value: number | null | undefined, currency: string) => Number.isFinite(Number(value)) ? `${currency} ${Number(value).toFixed(2)}` : '-';
  const priceReportSlug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'report';
  const addPriceReportFooter = (doc: any) => {
    const pageCount = doc.getNumberOfPages();
    const pageHeight = doc.internal.pageSize.getHeight();
    const lineY = pageHeight - 14;
    for (let page = 1; page <= pageCount; page += 1) {
      doc.setPage(page);
      doc.setDrawColor(232, 221, 207);
      doc.line(14, lineY, doc.internal.pageSize.getWidth() - 14, lineY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(116, 107, 99);
      doc.text(`Rainbow Tourism Group | Price tracking | Generated ${priceReportDate()}`, 14, pageHeight - 9);
      doc.text(`Page ${page} of ${pageCount}`, doc.internal.pageSize.getWidth() - 14, pageHeight - 9, { align: 'right' });
    }
  };
  async function exportPriceTrackingHotelPdf() {
    if (busy === 'price-hotel-pdf') return;
    busy = 'price-hotel-pdf';
    try {
      const [{ default: jsPDF }, { default: autoTable }] = await loadPdfTools();
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const ink: [number, number, number] = [45, 31, 22];
      const brown: [number, number, number] = [112, 66, 28];
      const gold: [number, number, number] = [214, 169, 94];
      doc.setFillColor(250, 247, 240); doc.rect(0, 0, 297, 38, 'F');
      doc.setFillColor(...gold); doc.rect(0, 35, 297, 3, 'F');
      doc.setTextColor(...ink); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('Hotel price tracking report', 14, 16);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(`${overviewHotel} | ${overviewCurrency} | Reporting period ${overviewPeriodValue}`, 14, 24);
      doc.setTextColor(...brown); doc.setFontSize(8); doc.text(`${overviewRows.length} products tracked | Variance compares the hotel price with the cheapest available hotel price`, 14, 31);
      autoTable(doc, {
        startY: 45,
        head: [['Product', 'Code', 'UOM', 'Hotel price', 'Group average', 'Variance vs cheapest', 'Variance %', 'MoM %', 'Cheapest group', 'Rank']],
        body: overviewRows.map((row: any) => [
          row.item.item_name || 'Benchmark item', row.item.item_code || '-', row.item.standard_uom || row.target?.standard_uom_snapshot || '-',
          priceReportMoney(row.currentPrice, overviewCurrency), priceReportMoney(row.groupAverage, overviewCurrency),
          priceReportMoney(row.varianceAmount, overviewCurrency), row.variancePct === null ? '-' : `${row.variancePct > 0 ? '+' : ''}${row.variancePct.toFixed(1)}%`,
          row.momPct === null ? '-' : `${row.momPct > 0 ? '+' : ''}${row.momPct.toFixed(1)}%`, priceReportMoney(Number(row.cheapest?.normalized_price), overviewCurrency), String(row.rank)
        ]),
        theme: 'grid', headStyles: { fillColor: brown, textColor: 255, fontStyle: 'bold', fontSize: 7 },
        alternateRowStyles: { fillColor: [243, 248, 252] }, styles: { fontSize: 7, cellPadding: 2, textColor: ink },
        margin: { left: 14, right: 14 },
        didParseCell: (hook: any) => { if (hook.section === 'body' && (hook.column.index === 5 || hook.column.index === 6)) { const variance = overviewRows[hook.row.index]?.varianceAmount; hook.cell.styles.textColor = variance !== null && variance !== undefined && variance > 0 ? [210, 93, 68] : [20, 125, 116]; } }
      });
      addPriceReportFooter(doc);
      doc.save(`rtg-hotel-price-tracking-${priceReportSlug(overviewHotel)}-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (error) {
      console.error('Hotel price report export failed', error);
      alert('The hotel price report could not be downloaded. Please try again.');
    } finally {
      busy = '';
    }
  }
  async function exportPriceTrackingMatrixPdf() {
    if (busy === 'price-matrix-pdf') return;
    busy = 'price-matrix-pdf';
    try {
      const [{ default: jsPDF }, { default: autoTable }] = await loadPdfTools();
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
      const ink: [number, number, number] = [45, 31, 22];
      const brown: [number, number, number] = [112, 66, 28];
      const gold: [number, number, number] = [214, 169, 94];
      const width = doc.internal.pageSize.getWidth();
      doc.setFillColor(250, 247, 240); doc.rect(0, 0, width, 38, 'F');
      doc.setFillColor(...gold); doc.rect(0, 35, width, 3, 'F');
      doc.setTextColor(...ink); doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text('All hotels price comparison report', 14, 16);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(`${matrixRows.length} product lines | ${matrixHotelColumns.length} hotels | Currency filter: ${benchmarkCurrency}`, 14, 24);
      doc.setTextColor(...brown); doc.setFontSize(8); doc.text('Prices show the lowest available normalized observation per hotel for each product.', 14, 31);
      const head = [['Product / code', 'UOM', 'Currency', ...matrixHotelColumns.map((hotel) => hotel.code), 'Cheapest hotel']];
      const body = matrixRows.map((row: any) => [
        `${row.item.item_name || 'Benchmark item'}\n${row.item.item_code || '-'}`,
        row.item.standard_uom || '-', row.currency,
        ...matrixHotelColumns.map((hotel) => row.cells[hotel.name] ? priceReportMoney(Number(row.cells[hotel.name].normalized_price), row.currency) : '-'),
        row.cheapest ? `${row.cheapestHotel}\n${priceReportMoney(Number(row.cheapest.normalized_price), row.currency)}` : '-'
      ]);
      autoTable(doc, {
        startY: 45, head, body, theme: 'grid',
        headStyles: { fillColor: brown, textColor: 255, fontStyle: 'bold', fontSize: 7 },
        alternateRowStyles: { fillColor: [243, 248, 252] }, styles: { fontSize: 7, cellPadding: 2, textColor: ink, overflow: 'linebreak' },
        columnStyles: { 0: { cellWidth: 48 }, 1: { cellWidth: 18 }, 2: { cellWidth: 18 }, [matrixHotelColumns.length + 3]: { cellWidth: 45 } },
        margin: { left: 14, right: 14 }
      });
      addPriceReportFooter(doc);
      doc.save(`rtg-all-hotels-price-matrix-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (error) {
      console.error('All hotels price report export failed', error);
      alert('The all-hotels price report could not be downloaded. Please try again.');
    } finally {
      busy = '';
    }
  }
  /* async function exportPdf() {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const navy: [number, number, number] = [45, 31, 22];
    const blue: [number, number, number] = [112, 66, 28];
    const gold: [number, number, number] = [214, 169, 94];
    const light: [number, number, number] = [250, 247, 240];
    const total = approvedReport.length;
    let logoData: string | null = null;
    try {
      const response = await fetch('/RTG%20Logo.png');
      const blob = await response.blob();
      logoData = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); });
    } catch { logoData = null; }
    doc.setFillColor(255, 255, 255); doc.rect(0, 0, 297, 36, 'F');
    doc.setFillColor(...gold); doc.rect(0, 33, 297, 3, 'F');
    if (logoData) doc.addImage(logoData, 'PNG', 16, 7, 25, 22);
    doc.setFontSize(15); doc.text('Rainbow Tourism Group', 42, 17); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text('Supplier Details Report · Approved supplier population', 42, 25);
    doc.setTextColor(...navy); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('Report snapshot', 16, 50);
    const cards = [['Approved suppliers', String(total)], ['Supply categories', String(reportCategorySummary.length)], ['Countries represented', String(new Set(approvedReport.map((s: any) => s.country).filter(Boolean)).size)], ['Report period', new Date().toLocaleDateString('en-ZW', { month: 'short', year: 'numeric' })]];
    cards.forEach(([label, value], index) => { const x = 16 + index * 66; doc.setFillColor(...light); doc.setDrawColor(...gold); doc.setLineWidth(.35); doc.roundedRect(x, 56, 61, 25, 3, 3, 'FD'); doc.setTextColor(...blue); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(value, x + 5, 68); doc.setTextColor(...navy); doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.text(label, x + 5, 76); });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('Summary', 16, 94); doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text(`Status: APPROVED (${total})`, 16, 102); doc.text(`Countries represented: ${new Set(approvedReport.map((s: any) => s.country).filter(Boolean)).size}`, 16, 109); doc.text(`Zimbabwe suppliers: ${approvedReport.filter((s: any) => s.country === 'Zimbabwe').length}`, 16, 116); doc.text(`Small-scale farmers: ${approvedReport.filter((s: any) => s.is_small_scale_farmer).length}`, 16, 123);
    doc.setFont('helvetica', 'bold'); doc.text('Top categories', 110, 94); doc.setFont('helvetica', 'normal'); reportCategorySummary.slice(0, 6).forEach(([label, count], index) => doc.text(`${statusLabel(label)}  ${count} (${total ? (count / total * 100).toFixed(1) : '0.0'}%)`, 110, 102 + index * 7));
    autoTable(doc, { startY: 139, head: [['Company', 'Category', 'Location', 'Contact', 'Email', 'Status', 'Registered']], body: approvedReport.map((s: any) => [s.company_name || '', statusLabel(s.business_category), `${s.city || ''}, ${s.country || ''}`, s.contact_person_name || '', s.email || '', 'APPROVED', formatDate(s.created_at)]), theme: 'grid', headStyles: { fillColor: blue, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [243, 248, 252] }, styles: { fontSize: 7, cellPadding: 2.5, textColor: navy }, margin: { left: 16, right: 16 } });
    const pageCount = doc.getNumberOfPages(); for (let page = 1; page <= pageCount; page += 1) { doc.setPage(page); doc.setFontSize(8); doc.setTextColor(100, 116, 132); doc.text(`RTG Procurement · Generated ${new Date().toLocaleDateString('en-ZW')} · Page ${page} of ${pageCount}`, 16, 202); }
    doc.save(`rtg-supplier-report-${new Date().toISOString().slice(0, 10)}.pdf`);
  } */
  async function exportPdf() {
    if (busy === 'supplier-report-pdf') return;
    busy = 'supplier-report-pdf';
    try {
      await buildSupplierPdf();
    } catch (error) {
      console.error('Supplier report export failed', error);
      alert(error instanceof Error ? `The supplier report could not be downloaded: ${error.message}` : 'The supplier report could not be downloaded. Please try again.');
    } finally {
      busy = '';
    }
  }
  async function buildSupplierPdf() {
    const [{ default: jsPDF }, { default: autoTable }, { default: html2canvas }] = await Promise.all([
      import('jspdf'), import('jspdf-autotable'), import('html2canvas')
    ]);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const total = approvedReport.length;
    const listPageSize = 18;
    const listPageCount = Math.max(1, Math.ceil(total / listPageSize));
    const pageCount = listPageCount + 2;
    const generatedDate = new Date().toLocaleDateString('en-ZW', { day: '2-digit', month: 'short', year: 'numeric' });
    const colors = { ink: '#2d1f16', brown: '#70421c', gold: '#d6a95e', cream: '#faf7f0', blue: '#eef6fa', teal: '#147d74', green: '#def6e9', muted: '#746b63', border: '#e8ddcf', white: '#ffffff' };
    let logoData: string | null = null;
    try {
      const response = await fetch('/RTG%20Logo.png');
      const blob = await response.blob();
      logoData = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); });
    } catch { logoData = null; }
    const escapeHtml = (value: unknown) => String(value ?? '-').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
    const label = (value: unknown) => statusLabel(String(value || 'OTHER'));
    const shortLabel = (value: unknown, max = 30) => { const text = label(value); return text.length > max ? `${text.slice(0, max - 3)}...` : text; };
    const grouped = (rows: any[], getValue: (row: any) => unknown) => { const map = new Map<string, number>(); rows.forEach((row) => { const value = String(getValue(row) || 'Unclassified'); map.set(value, (map.get(value) || 0) + 1); }); return [...map.entries()].sort((a, b) => b[1] - a[1]); };
    const countriesSummary = grouped(approvedReport, (supplier: any) => supplier.country);
    const sizesSummary = grouped(approvedReport, (supplier: any) => supplier.business_size);
    const filters = [reportCountry ? 'Country: ' + label(reportCountry) : '', reportCategory ? 'Category: ' + label(reportCategory) : '', reportSize ? 'Business size: ' + label(reportSize) : '', reportSearch ? 'Search: ' + reportSearch : ''].filter(Boolean);
    const approvedIds = new Set(approvedReport.map((supplier: any) => supplier.id).filter(Boolean));
    const sustainabilityRows = (sustainabilityData.suppliers || []).filter((supplier: any) => approvedIds.has(supplier.id));
    const reportRows = sustainabilityRows.length ? sustainabilityRows : approvedReport;
    const categoriesFor = (supplier: any) => Array.isArray(supplier.categories) ? supplier.categories : String(supplier.business_category || 'OTHER').split(/[,;|]/).map((value) => value.trim()).filter(Boolean);
    const documentsFor = (supplier: any) => Array.isArray(supplier.documents) ? supplier.documents : [];
    const evidenceSupplierIds = new Set(reportRows.filter((supplier: any) => documentsFor(supplier).some((document: any) => document.document_type && ['VERIFIED', 'PENDING'].includes(document.verification_status))).map((supplier: any) => supplier.id).filter(Boolean));
    const evidenceDocuments = reportRows.reduce((sum: number, supplier: any) => sum + documentsFor(supplier).length, 0);
    const verifiedDocuments = reportRows.reduce((sum: number, supplier: any) => sum + documentsFor(supplier).filter((document: any) => document.verification_status === 'VERIFIED').length, 0);
    const categoryEvidence = (sustainabilityData.categoryEvidence || []).map((source: any) => {
      const eligible = reportRows.filter((supplier: any) => categoriesFor(supplier).includes(source.category));
      const sourceSuppliers = (source.suppliers || []).filter((supplier: any) => approvedIds.has(supplier.id));
      const submitted = sourceSuppliers.length ? sourceSuppliers.filter((supplier: any) => supplier.submitted).length : eligible.filter((supplier: any) => documentsFor(supplier).length > 0).length;
      const verified = sourceSuppliers.filter((supplier: any) => supplier.verified).length;
      return { ...source, total: eligible.length, submitted, verified, missing: Math.max(0, eligible.length - submitted), coverage: eligible.length ? Math.round(verified / eligible.length * 1000) / 10 : 0 };
    }).filter((row: any) => row.total > 0);
    const certifications = (sustainabilityData.certificationEvidence || []).map((source: any) => {
      const eligible = reportRows.filter((supplier: any) => categoriesFor(supplier).includes(source.category));
      const sourceSuppliers = (source.suppliers || []).filter((supplier: any) => approvedIds.has(supplier.id));
      const submitted = sourceSuppliers.filter((supplier: any) => supplier.submitted ?? true).length;
      const verified = sourceSuppliers.filter((supplier: any) => supplier.verified).length;
      return { ...source, total: eligible.length, submitted, verified, coverage: eligible.length ? Math.round(verified / eligible.length * 1000) / 10 : 0 };
    }).filter((row: any) => row.total > 0);
    const certificationGroups = new Map<string, any>();
    for (const row of certifications) {
      const name = String(row.label || row.document_type || 'Certification');
      const key = name.trim().toLowerCase();
      const current = certificationGroups.get(key) || { name, categories: new Set<string>(), eligibleIds: new Set<string>(), submittedIds: new Set<string>(), verifiedIds: new Set<string>(), eligibleFallback: 0, submittedFallback: 0, verifiedFallback: 0 };
      current.categories.add(label(row.category));
      reportRows.filter((supplier: any) => categoriesFor(supplier).includes(row.category)).forEach((supplier: any) => { if (supplier.id) current.eligibleIds.add(supplier.id); });
      const sourceSuppliers = (row.suppliers || []).filter((supplier: any) => approvedIds.has(supplier.id));
      sourceSuppliers.forEach((supplier: any) => { if (supplier.submitted ?? true) current.submittedIds.add(supplier.id); if (supplier.verified) current.verifiedIds.add(supplier.id); });
      current.eligibleFallback += Number(row.total || 0);
      current.submittedFallback += Number(row.submitted || 0);
      current.verifiedFallback += Number(row.verified || 0);
      certificationGroups.set(key, current);
    }
    const certificationOverview = [...certificationGroups.values()].map((group: any) => {
      const eligible = group.eligibleIds.size || group.eligibleFallback;
      const submitted = group.submittedIds.size || group.submittedFallback;
      const verified = group.verifiedIds.size || group.verifiedFallback;
      return { name: group.name, category: [...group.categories].join(', '), eligible, submitted, verified, coverage: eligible ? Math.round(verified / eligible * 1000) / 10 : 0 };
    }).sort((a: any, b: any) => b.verified - a.verified || b.submitted - a.submitted || b.eligible - a.eligible || a.name.localeCompare(b.name));
    const verifiedCertificationCount = certificationOverview.reduce((sum: number, row: any) => sum + row.verified, 0);
    const womenOwned = reportRows.filter((supplier: any) => supplier.women_owned).length;
    const youthOwned = reportRows.filter((supplier: any) => supplier.youth_owned).length;
    const localSuppliers = reportRows.filter((supplier: any) => supplier.country === 'Zimbabwe').length;
    const farmers = reportRows.filter((supplier: any) => supplier.is_small_scale_farmer).length;
    const directors = reportRows.reduce((sum: number, supplier: any) => sum + Number(supplier.director_count || 0), 0);
    const femaleDirectors = reportRows.reduce((sum: number, supplier: any) => sum + Number(supplier.female_directors || 0), 0);
    const youthDirectors = reportRows.reduce((sum: number, supplier: any) => sum + Number(supplier.youth_directors || 0), 0);
    const strongCoverage = categoryEvidence.filter((row: any) => row.coverage >= 80).length;
    const evidenceGaps = categoryEvidence.reduce((sum: number, row: any) => sum + Number(row.missing || 0), 0);
    const percent = (value: number, base: number) => base ? Math.round(value / base * 100) + '%' : '0%';
    const css = [
      `.pdf-page{box-sizing:border-box;width:1120px;height:794px;position:relative;overflow:hidden;padding:28px 58px 42px;background:${colors.white};color:${colors.ink};font-family:"Century Gothic","CenturyGothic",Arial,sans-serif;}`,
      '.pdf-page *{box-sizing:border-box;}.topbar{position:absolute;top:0;left:0;right:0;height:8px;background:' + colors.gold + ';}.header{height:80px;display:flex;align-items:center;border-bottom:1px solid ' + colors.border + ';}.logo{width:72px;height:58px;object-fit:contain;margin-right:16px;}.header-copy{flex:1;min-width:0;}.header-title{font-size:22px;font-weight:700;line-height:1.1;}.header-sub{margin-top:5px;color:' + colors.muted + ';font-size:12px;}.page-mark{flex:0 0 auto;margin-left:18px;color:' + colors.brown + ';font-size:11px;font-weight:700;letter-spacing:1px;}.main{padding-top:18px;}.hero{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;}.hero>div{min-width:0;}.eyebrow{margin:0 0 7px;color:' + colors.brown + ';font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;}.h1{margin:0;font-size:32px;line-height:1.05;letter-spacing:-.8px;}.lead{margin:8px 0 0;color:' + colors.muted + ';font-size:13px;line-height:1.35;}.pill{flex:0 0 auto;padding:9px 14px;border-radius:20px;background:' + colors.green + ';color:' + colors.teal + ';font-size:11px;font-weight:700;white-space:nowrap;}.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:18px;}.kpi{min-width:0;height:78px;padding:14px 16px;border:1px solid ' + colors.border + ';border-top:4px solid var(--accent);border-radius:12px;background:' + colors.cream + ';}.kpi-value{font-size:24px;font-weight:700;line-height:1;color:var(--accent);}.kpi-label{margin-top:8px;font-size:12px;font-weight:700;}.kpi-detail{margin-top:3px;color:' + colors.muted + ';font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.panel{min-width:0;border:1px solid ' + colors.border + ';border-radius:14px;background:' + colors.white + ';padding:17px;}.panel h2{margin:0;font-size:15px;}.note{margin:5px 0 13px;color:' + colors.muted + ';font-size:11px;}.overview-grid{display:grid;grid-template-columns:1.12fr .88fr;gap:16px;margin-top:18px;height:394px;}.bar-row{margin-top:11px;}.bar-label{display:flex;justify-content:space-between;gap:10px;font-size:11px;}.bar-track{height:7px;margin-top:5px;border-radius:8px;background:' + colors.blue + ';overflow:hidden;}.bar-track i{display:block;height:100%;border-radius:8px;}.footprint{display:grid;grid-template-columns:1fr 1fr;gap:16px;}.footprint h3{margin:0 0 8px;color:' + colors.brown + ';font-size:11px;text-transform:uppercase;letter-spacing:1px;}.size-chip{display:flex;justify-content:space-between;padding:8px 10px;border:1px solid ' + colors.border + ';border-radius:8px;margin-top:7px;font-size:11px;}.note-box{margin-top:18px;padding:14px;border-radius:10px;background:' + colors.cream + ';color:' + colors.muted + ';font-size:11px;line-height:1.45;}.compact{gap:8px;margin-top:10px;}.compact .kpi{height:52px;padding:7px 11px;border-top-width:3px;border-radius:9px;}.compact .kpi-value{font-size:17px;}.compact .kpi-label{margin-top:4px;font-size:9px;line-height:1.05;}.compact .kpi-detail{margin-top:2px;font-size:7px;}.sustainability-content .hero{min-height:58px;}.sustainability-content .h1{font-size:27px;}.sustainability-content .lead{margin-top:5px;font-size:11px;}.sustainability-content .pill{padding:7px 11px;font-size:9px;}.insights{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;height:110px;}.insights .panel{padding:9px 12px;}.insights .panel h2{font-size:12px;}.insights .note{margin:3px 0 6px;font-size:8px;}.insights .bar-row{margin-top:4px;}.insights .bar-label{font-size:8px;}.insights .bar-track{height:4px;margin-top:2px;}.cert-panel{margin-top:10px;padding:9px 11px;}.cert-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;}.cert-heading h2{margin:0;font-size:12px;}.cert-heading span{color:' + colors.muted + ';font-size:8px;}.cert-columns{display:grid;grid-template-columns:1fr 1fr;gap:10px;}.cert-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:7px;}.cert-table th{padding:3px 5px;background:' + colors.blue + ';color:' + colors.brown + ';text-align:left;font-size:7px;}.cert-table td{padding:3px 5px;border-bottom:1px solid ' + colors.border + ';line-height:1.05;}.cert-table th:first-child{width:57%;}.cert-name{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.cert-category{margin-top:1px;color:' + colors.muted + ';font-size:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.good{color:' + colors.teal + ';font-weight:700;}.watch{color:' + colors.brown + ';font-weight:700;}.supplier-table{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:16px;font-size:10px;}.supplier-table th{padding:9px 8px;background:' + colors.brown + ';color:' + colors.white + ';text-align:left;font-size:9px;letter-spacing:.7px;text-transform:uppercase;}.supplier-table td{padding:7px 8px;border-bottom:1px solid ' + colors.border + ';vertical-align:top;line-height:1.2;word-break:break-word;}.supplier-table tbody tr:nth-child(even){background:' + colors.blue + ';}.supplier-table th:nth-child(1){width:22%;}.supplier-table th:nth-child(2){width:14%;}.supplier-table th:nth-child(3){width:14%;}.supplier-table th:nth-child(4){width:13%;}.supplier-table th:nth-child(5){width:18%;}.supplier-table th:nth-child(6){width:9%;}.supplier-table th:nth-child(7){width:10%;}.supplier-name{font-weight:700;}.supplier-email{margin-top:3px;color:' + colors.muted + ';font-size:9px;}.empty{padding:22px;border:1px dashed ' + colors.border + ';border-radius:10px;color:' + colors.muted + ';text-align:center;font-size:12px;}.footer{position:absolute;left:58px;right:58px;bottom:18px;display:flex;justify-content:space-between;border-top:1px solid ' + colors.border + ';padding-top:7px;color:' + colors.muted + ';font-size:9px;}',
      '.overview-grid{height:365px}.note-box{margin-top:12px;padding:11px}.sustainability-content .hero{min-height:54px}.sustainability-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:12px}.sustainability-summary .kpi{height:66px;padding:10px 13px}.sustainability-summary .kpi-value{font-size:20px}.sustainability-summary .kpi-label{margin-top:5px;font-size:10px}.sustainability-summary .kpi-detail{font-size:8px}.sustainability-detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}.sustainability-detail-grid .panel{height:126px;padding:13px 15px}.sustainability-detail-grid h2{font-size:13px}.metric-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:9px}.metric-cell{padding:8px 9px;border-radius:8px;background:' + colors.cream + '}.metric-cell strong{display:block;color:' + colors.brown + ';font-size:18px}.metric-cell span{display:block;margin-top:2px;font-size:8px;font-weight:700}.metric-cell small{display:block;margin-top:2px;color:' + colors.muted + ';font-size:7px}.leadership-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}.leadership-stat{padding:11px 8px;border:1px solid ' + colors.border + ';border-radius:9px;text-align:center}.leadership-stat strong{display:block;color:' + colors.teal + ';font-size:21px}.leadership-stat span{display:block;margin-top:4px;color:' + colors.muted + ';font-size:8px}.cert-panel{margin-top:12px;padding:11px 13px}.cert-heading{margin-bottom:8px}.cert-heading h2{font-size:13px}.cert-table{font-size:8px}.cert-table th{padding:5px 7px;font-size:7px}.cert-table td{padding:5px 7px;line-height:1.1}.cert-table th:first-child{width:34%}.cert-table th:nth-child(2){width:28%}.cert-category{font-size:7px}.cert-note{margin-top:6px;color:' + colors.muted + ';font-size:7px}.directory-title{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;height:52px}.directory-title h1{margin:0;font-size:24px}.directory-title p{margin:5px 0 0;color:' + colors.muted + ';font-size:10px}.directory-range{color:' + colors.brown + ';font-size:10px;font-weight:700;white-space:nowrap}.directory-table{margin-top:12px;font-size:8px}.directory-table th{padding:7px 8px;font-size:7px}.directory-table td{height:25px;padding:6px 8px;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;vertical-align:middle;word-break:normal}.directory-table th:nth-child(1){width:21%}.directory-table th:nth-child(2){width:14%}.directory-table th:nth-child(3){width:16%}.directory-table th:nth-child(4){width:14%}.directory-table th:nth-child(5){width:22%}.directory-table th:nth-child(6){width:6%}.directory-table th:nth-child(7){width:7%}.directory-table .supplier-name{display:block;overflow:hidden;text-overflow:ellipsis}.directory-table .status-cell{color:' + colors.teal + ';font-weight:700}.directory-page .footer{bottom:15px}'
    ].join('');
    const kpi = (value: string | number, title: string, detail: string, accent = colors.brown) => `<article class="kpi" style="--accent:${accent}"><div class="kpi-value">${escapeHtml(value)}</div><div class="kpi-label">${escapeHtml(title)}</div><div class="kpi-detail">${escapeHtml(detail)}</div></article>`;
    const bars = (rows: [string, number, string?][], max: number, accent = colors.brown) => rows.map(([name, value, extra]) => `<div class="bar-row"><div class="bar-label"><span>${escapeHtml(name)}${extra ? ' | ' + escapeHtml(extra) : ''}</span><strong>${value}</strong></div><div class="bar-track"><i style="width:${max ? Math.max(3, Math.round(value / max * 100)) : 0}%;background:${accent}"></i></div></div>`).join('');
    const pageHtml = (page: number, title: string, subtitle: string, body: string) => `<div class="pdf-page"><style>${css}</style><div class="topbar"></div><header class="header"><img class="logo" src="${logoData || '/RTG%20Logo.png'}"><div class="header-copy"><div class="header-title">Rainbow Tourism Group</div><div class="header-sub">${escapeHtml(title)} | ${escapeHtml(subtitle)}</div></div><div class="page-mark">PAGE ${page} / ${pageCount}</div></header><main class="main">${body}</main><footer class="footer"><span>Rainbow Tourism Group | Procurement intelligence</span><span>Generated ${escapeHtml(generatedDate)} | Page ${page} of ${pageCount}</span></footer></div>`;
    const categoryBars = bars(reportCategorySummary.slice(0, 7).map(([name, value]) => [shortLabel(name), value]), reportCategorySummary[0]?.[1] || 1);
    const countryBars = bars(countriesSummary.slice(0, 7) as [string, number][], countriesSummary[0]?.[1] || 1, colors.teal);
    const sizeChips = sizesSummary.slice(0, 6).map(([name, value]) => `<div class="size-chip"><span>${escapeHtml(label(name))}</span><strong>${value}</strong></div>`).join('');
    const overview = `<section class="hero"><div><p class="eyebrow">Report overview</p><h1 class="h1">Supplier details report</h1><p class="lead">Visual snapshot of the approved supplier population and the filters applied at export.</p></div><span class="pill">AS AT ${escapeHtml(generatedDate.toUpperCase())}</span></section><section class="kpis">${kpi(total, 'Approved suppliers', 'Current report population')}${kpi(countriesSummary.length, 'Countries represented', 'Distinct supplier countries', colors.teal)}${kpi(reportCategorySummary.length, 'Supply categories', 'Categories represented', colors.gold)}${kpi(localSuppliers, 'Zimbabwe suppliers', percent(localSuppliers, total) + ' of approved base', colors.brown)}</section><section class="overview-grid"><article class="panel"><h2>Category mix</h2><p class="note">Approved suppliers grouped by their registered supply category.</p>${categoryBars || '<div class="empty">No category data is available for this report.</div>'}</article><article class="panel"><h2>Supplier footprint</h2><p class="note">Geographic reach and business-size composition.</p><div class="footprint"><div><h3>Countries</h3>${countryBars || '<div class="empty">No country data</div>'}</div><div><h3>Business size</h3>${sizeChips || '<div class="empty">No size data</div>'}</div></div><div class="note-box"><strong>Export filters</strong><br>${escapeHtml(filters.length ? filters.join(' | ') : 'All approved suppliers')}<br><br>Approved supplier records begin on page 3.</div></article></section>`;
    const certificationRows = certificationOverview.slice(0, 10);
    const certificationTable = (rows: any[]) => rows.length ? `<table class="cert-table"><thead><tr><th>Industry certification</th><th>Applicable categories</th><th>Certified</th><th>Eligible</th><th>Coverage</th></tr></thead><tbody>${rows.map((row: any) => `<tr><td><div class="cert-name">${escapeHtml(row.name)}</div></td><td><div class="cert-category">${escapeHtml(row.category || 'All applicable categories')}</div></td><td>${row.verified}</td><td>${row.eligible}</td><td class="${row.coverage >= 80 ? 'good' : 'watch'}">${row.coverage}%</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No certification requirements are configured for this report population.</div>';
    const sustainability = `<div class="sustainability-content"><section class="hero"><div><p class="eyebrow">Sustainability and ESG metrics</p><h1 class="h1">Evidence &amp; inclusion</h1><p class="lead">A focused view of ownership, leadership, evidence assurance, and certification coverage.</p></div></section><section class="sustainability-summary">${kpi(womenOwned, 'Women-owned', percent(womenOwned, total) + ' of approved suppliers', colors.teal)}${kpi(youthOwned, 'Youth-owned', percent(youthOwned, total) + ' of approved suppliers', colors.teal)}${kpi(farmers, 'Small-scale farmers', percent(farmers, total) + ' of approved suppliers', colors.gold)}${kpi(localSuppliers, 'Zimbabwe suppliers', percent(localSuppliers, total) + ' of approved suppliers', colors.brown)}</section><section class="sustainability-detail-grid"><article class="panel"><h2>Evidence assurance</h2><div class="metric-grid"><div class="metric-cell"><strong>${evidenceSupplierIds.size}</strong><span>Suppliers with evidence</span><small>${percent(evidenceSupplierIds.size, total)} of approved suppliers</small></div><div class="metric-cell"><strong>${verifiedDocuments}</strong><span>Verified documents</span><small>${evidenceDocuments} active submissions</small></div><div class="metric-cell"><strong>${strongCoverage}</strong><span>Strong categories</span><small>At least 80% verified</small></div><div class="metric-cell"><strong>${evidenceGaps}</strong><span>Evidence gaps</span><small>Required submissions missing</small></div></div></article><article class="panel"><h2>Leadership representation</h2><p class="note">Director data recorded across the approved supplier population.</p><div class="leadership-stats"><div class="leadership-stat"><strong>${directors}</strong><span>Directors recorded</span></div><div class="leadership-stat"><strong>${femaleDirectors}</strong><span>Female directors</span></div><div class="leadership-stat"><strong>${youthDirectors}</strong><span>Directors under 35</span></div></div></article></section><section class="panel cert-panel"><div class="cert-heading"><h2>Priority certification overview</h2><span>${certificationOverview.length} controls tracked | ${verifiedCertificationCount} verified company certifications</span></div>${certificationTable(certificationRows)}${certificationOverview.length > certificationRows.length ? `<div class="cert-note">Showing the 10 highest-priority controls. ${certificationOverview.length - certificationRows.length} additional controls remain available in the Sustainability module.</div>` : ''}</section></div>`;
    const renderPage = async (html: string) => {
      const frame = document.createElement('iframe');
      frame.setAttribute('aria-hidden', 'true');
      frame.tabIndex = -1;
      frame.style.cssText = 'position:fixed;left:-12000px;top:0;width:1120px;height:794px;border:0;pointer-events:none;';
      document.body.appendChild(frame);
      try {
        const frameDocument = frame.contentDocument;
        if (!frameDocument) throw new Error('Unable to create the report rendering surface.');
        frameDocument.open();
        frameDocument.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=1120"><style>html,body{width:1120px;height:794px;margin:0;padding:0;overflow:hidden;background:${colors.white};}</style></head><body>${html}</body></html>`);
        frameDocument.close();
        const element = frameDocument.querySelector('.pdf-page') as HTMLElement | null;
        if (!element) throw new Error('The report page could not be prepared.');
        await Promise.all([...element.querySelectorAll('img')].map((image) => image.complete ? Promise.resolve() : new Promise<void>((resolve) => { image.onload = () => resolve(); image.onerror = () => resolve(); })));
        if (frameDocument.fonts?.ready) await frameDocument.fonts.ready;
        const canvas = await html2canvas(element, { width: 1120, height: 794, windowWidth: 1120, windowHeight: 794, scale: 2, backgroundColor: colors.white, useCORS: true, logging: false });
        doc.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
      } finally {
        frame.remove();
      }
    };
    doc.setProperties({ title: 'RTG Supplier Report', subject: 'Approved supplier overview, sustainability metrics, and certification evidence', author: 'Rainbow Tourism Group' });
    await renderPage(pageHtml(1, 'Supplier report', 'Approved supplier population | Main overview', overview));
    doc.addPage('a4', 'landscape');
    await renderPage(pageHtml(2, 'Supplier report', 'Sustainability, ESG metrics, and certifications', sustainability));
    for (let page = 0; page < listPageCount; page += 1) {
      const rows = approvedReport.slice(page * listPageSize, (page + 1) * listPageSize);
      const first = page * listPageSize + 1;
      const last = Math.min((page + 1) * listPageSize, total);
      const tableRows = rows.map((supplier: any) => {
        const location = [supplier.city, supplier.state_province, supplier.country].filter(Boolean).join(', ');
        const company = supplier.company_name || 'Unnamed supplier';
        const category = shortLabel(supplier.business_category, 32);
        const contact = supplier.contact_person_name || '-';
        const email = supplier.email || '-';
        return `<tr><td title="${escapeHtml(company)}"><span class="supplier-name">${escapeHtml(company)}</span></td><td title="${escapeHtml(category)}">${escapeHtml(category)}</td><td title="${escapeHtml(location || '-')}">${escapeHtml(location || '-')}</td><td title="${escapeHtml(contact)}">${escapeHtml(contact)}</td><td title="${escapeHtml(email)}">${escapeHtml(email)}</td><td class="status-cell">APPROVED</td><td>${escapeHtml(formatDate(supplier.created_at))}</td></tr>`;
      }).join('');
      const directory = `<div class="directory-page"><section class="directory-title"><div><p class="eyebrow">Approved supplier directory</p><h1>Approved suppliers</h1></div><div class="directory-range">${total ? 'Records ' + first + '-' + last + ' of ' + total : 'No matching records'}</div></section>${total ? `<table class="supplier-table directory-table"><thead><tr><th>Company</th><th>Category</th><th>Location</th><th>Contact</th><th>Email</th><th>Status</th><th>Registered</th></tr></thead><tbody>${tableRows}</tbody></table>` : '<div class="empty" style="margin-top:24px">No approved suppliers match the selected report filters.</div>'}</div>`;
      doc.addPage('a4', 'landscape');
      await renderPage(pageHtml(page + 3, 'Approved supplier directory', 'Approved supplier list | Supplier details', directory));
    }
    doc.save('rtg-supplier-report-' + new Date().toISOString().slice(0, 10) + '.pdf');
  }
</script>

<AdminShell profile={data.admin}>
  <div class="page" class:price-overview={data.section === 'price-tracking'}>
    <div class="container">
      {#if data.section === 'dashboard'}
        {@const all = data.suppliers || []}
        {@const metrics = data.dashboard || { totalApproved: 0, pendingReview: 0, approvedThisMonth: 0, registrationsThisMonth: 0, trend: [], weeklyTrend: [], categories: [], locations: [], companies: [], expiry: { expired: 0, within30: 0, within60: 0, within90: 0 }, averageReviewDays: null }}
        {@const trendData = trendView === 'weekly' ? (metrics.weeklyTrend || []) : (metrics.trend || [])}
        {@const now = new Date()}
        {@const expiring = (data.documents || []).filter((d: any) => d.expiry_date && new Date(d.expiry_date) <= new Date(now.getTime() + 30*86400000))}
        <div class="page-head"><div><p class="eyebrow">Procurement overview</p><h1>Good day, {data.admin.full_name?.split(' ')[0]}</h1><p class="muted">Here is the current supplier registration picture.</p></div><a class="btn" href="/admin/register-supplier"><Plus size={17}/> Register supplier</a></div>
        <div class="grid-4">
          <article class="card stat"><Building2 size={21}/><strong>{metrics.totalApproved}</strong><span>Approved suppliers</span><small>of {all.length} total records</small></article>
          <article class="card stat"><Clock3 size={21}/><strong>{metrics.pendingReview}</strong><span>Pending review</span><small>Submitted and awaiting first review</small></article>
          <article class="card stat"><CheckCircle2 size={21}/><strong>{metrics.approvedThisMonth}</strong><span>Approved this month</span><small>{metrics.approvedLastMonth > metrics.approvedThisMonth ? 'Down' : 'Up'} versus last month</small></article>
          <article class="card stat"><AlertTriangle size={21}/><strong>{metrics.expiry.expired + metrics.expiry.within30}</strong><span>Urgent document expiry</span><small>{metrics.expiry.expired} expired · {metrics.expiry.within30} within 30 days</small></article>
        </div>
        <div class="dashboard-visuals">
          <section class="card card-pad visual-card trend-card"><div class="split"><div><h2 class="card-title">Application trends</h2><p class="small muted">{trendView === 'weekly' ? 'Eight-week registration and decision activity' : 'Six-month registration and decision activity'}</p></div><div class="trend-toggle" role="group" aria-label="Trend period"><button class:active={trendView === 'weekly'} onclick={() => trendView = 'weekly'}>Weekly</button><button class:active={trendView === 'monthly'} onclick={() => trendView = 'monthly'}>Monthly</button></div></div><div class="trend-chart">{#each trendData as period}<div class="trend-column"><div class="trend-bars"><i class="registration-bar" style={`height:${Math.max(4, period.registrations / Math.max(...trendData.map((item:any) => item.registrations), 1) * 100)}%`}></i><i class="approval-bar" style={`height:${Math.max(4, period.approvals / Math.max(...trendData.map((item:any) => item.approvals), 1) * 100)}%`}></i></div><strong>{period.label}</strong><small>{period.registrations} registrations</small></div>{/each}</div><div class="legend"><span><i class="registration-dot"></i> Registrations</span><span><i class="approval-dot"></i> Approvals</span></div></section>
          <section class="card card-pad visual-card"><h2 class="card-title">Approved suppliers by category</h2><p class="small muted">Top supply categories in the approved base</p><div class="metric-list">{#each metrics.categories as item}<div><div class="split small"><span>{statusLabel(item.label)}</span><strong>{item.count}</strong></div><div class="metric-track"><i style={`width:${item.count / Math.max(...metrics.categories.map((value:any) => value.count), 1) * 100}%`}></i></div></div>{:else}<p class="muted small">No approved category data yet.</p>{/each}</div></section>
          <section class="card card-pad visual-card"><div class="split"><div><h2 class="card-title">{locationView === 'locations' ? 'Supplier locations' : 'Approved countries'}</h2><p class="small muted">Top five {locationView === 'locations' ? 'operating locations' : 'countries in the approved base'}</p></div><div class="mini-toggle"><button class:active={locationView === 'locations'} onclick={() => locationView = 'locations'}>Locations</button><button class:active={locationView === 'countries'} onclick={() => locationView = 'countries'}>Countries</button></div></div><div class="location-list">{#each (locationView === 'locations' ? metrics.locations : metrics.countries) as item}<div class="split"><span>{item.label}</span><strong>{item.count}</strong></div>{:else}<p class="muted small">No data yet.</p>{/each}</div></section>
          <section class="card card-pad visual-card compliance-card"><h2 class="card-title">Compliance watch</h2><p class="small muted">Verified documents belonging to approved suppliers</p><div class="expiry-grid"><div><strong>{metrics.expiry.expired}</strong><span>Expired</span></div><div><strong>{metrics.expiry.within30}</strong><span>30 days</span></div><div><strong>{metrics.expiry.within60}</strong><span>60 days</span></div><div><strong>{metrics.expiry.within90}</strong><span>90 days</span></div></div><div class="review-time"><Clock3 size={18}/><span>Average review time</span><strong>{metrics.averageReviewDays === null ? '—' : `${metrics.averageReviewDays} days`}</strong></div></section>
        </div>
        <div class="grid-2" style="margin-top:18px">
          <section class="card card-pad dashboard-entry-card">
            <div class="section-heading"><div><p class="eyebrow">Daily capture</p><h2 class="card-title">Record hotel standard-unit price</h2><p class="small muted">Select a hotel, product, supplier, and price. The dashboard will show the cheapest product line and group average.</p></div><TrendingUp size={20}/></div>
            <form class="stack" method="POST" action="?/recordBenchmarkPrice" use:enhance><div class="field"><label for="dashboard_hotel_name">RTG hotel *</label><select id="dashboard_hotel_name" name="hotel_name" required><option value="">Select hotel</option>{#each hotelProperties as [name, location]}<option value={name}>{name}</option>{/each}</select></div><div class="field"><label for="dashboard_item_id">Product *</label><select id="dashboard_item_id" name="item_id" required><option value="">Select product</option>{#each benchmarkItems as item}<option value={item.id}>{item.item_name} (per {item.standard_uom})</option>{/each}</select></div><div class="field"><label for="dashboard_supplier_id">Registered supplier</label><select id="dashboard_supplier_id" name="supplier_id"><option value="">Type supplier name instead</option>{#each benchmarkSuppliers as supplier}<option value={supplier.id}>{supplier.company_name}</option>{/each}</select></div><div class="field"><label for="dashboard_supplier_name">Or supplier name</label><input id="dashboard_supplier_name" name="supplier_name" placeholder="Supplier name"/></div><div class="grid-2"><div class="field"><label for="dashboard_price">Standard unit price *</label><input id="dashboard_price" name="standard_unit_price" type="number" min="0.01" step="0.000001" required/></div><div class="field"><label for="dashboard_price_date">Date *</label><input id="dashboard_price_date" name="quote_date" type="date" value={new Date().toISOString().slice(0,10)} required/></div></div><div class="field"><label for="dashboard_currency">Currency</label><select id="dashboard_currency" name="currency"><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div><button class="btn" type="submit" disabled={!benchmarkItems.length}><Plus size={17}/> Record price</button></form>
          </section>
          <section class="card card-pad">
            <div class="split"><div><h2 class="card-title">Application pipeline</h2><p class="small muted">Current records by status</p></div></div>
            <div class="stack" style="margin-top:20px">
              {#each statuses as item}
                {@const count = all.filter((s:any) => s.status === item).length}
                <div><div class="split small"><span>{statusLabel(item)}</span><strong>{count}</strong></div><div class="bar"><i style:width={`${all.length ? count/all.length*100 : 0}%`}></i></div></div>
              {/each}
            </div>
          </section>
          <section class="card">
            <div class="card-pad"><h2 class="card-title">Recent applications</h2><p class="small muted">Newest supplier registrations</p></div>
            <div class="table-wrap"><table><tbody>
              {#each all.slice(0,7) as supplier}
                <tr><td><strong>{supplier.company_name}</strong><div class="small muted">{supplier.email}</div></td><td><StatusBadge value={supplier.status}/></td><td><a class="btn ghost sm" href={`/admin/supplier/${supplier.id}`}>Review</a></td></tr>
              {/each}
            </tbody></table></div>
          </section>
        </div>
      {:else if ['suppliers','users/vendors'].includes(data.section)}
        <div class="page-head"><div><p class="eyebrow">{data.section === 'users/vendors' ? 'User management' : 'Supplier directory'}</p><h1>{data.section === 'users/vendors' ? 'Vendor accounts' : 'All suppliers'}</h1><p class="muted">{data.section === 'users/vendors' ? 'Search vendor identities and manage portal access.' : 'Search, filter, and open complete supplier records.'}</p></div>{#if data.section !== 'users/vendors'}<a class="btn" href="/admin/register-supplier"><Plus size={17}/> Add supplier</a>{/if}</div>
        {#if data.section === 'suppliers'}<section class="card review-inbox"><div class="review-inbox-heading"><div><p class="eyebrow">Workflow queue</p><h2 class="card-title">Review inbox</h2><p class="small muted">Focus on applications that need procurement action.</p></div><span class="inbox-total">{inboxCounts.ready} ready</span></div><div class="inbox-tabs" role="group" aria-label="Supplier review queues"><button class:active={inboxView === 'READY'} onclick={() => { inboxView = 'READY'; listPage = 1; }}>Ready for review <strong>{inboxCounts.ready}</strong></button><button class:active={inboxView === 'UNDER_REVIEW'} onclick={() => { inboxView = 'UNDER_REVIEW'; listPage = 1; }}>Under review <strong>{inboxCounts.underReview}</strong></button><button class:active={inboxView === 'NEED_MORE_INFO'} onclick={() => { inboxView = 'NEED_MORE_INFO'; listPage = 1; }}>Needs information <strong>{inboxCounts.moreInfo}</strong></button><button class:active={inboxView === 'INCOMPLETE'} onclick={() => { inboxView = 'INCOMPLETE'; listPage = 1; }}>Incomplete <strong>{inboxCounts.incomplete}</strong></button><button class:active={inboxView === 'ALL'} onclick={() => { inboxView = 'ALL'; listPage = 1; }}>All suppliers <strong>{inboxCounts.all}</strong></button></div></section>{/if}
        <div class="card">
          <div class="card-pad grid-2 vendor-filters"><div class="field"><label for="search">Search suppliers</label><div class="vendor-search-control"><Search size={18} aria-hidden="true"/><input id="search" bind:value={search} placeholder="Company, email or registration number"/></div></div><div class="field"><label for="status">Application status</label><div class="vendor-select-control"><select id="status" bind:value={status}><option value="">All statuses</option>{#each statuses as item}<option value={item}>{statusLabel(item)}</option>{/each}</select><ChevronDown size={18} aria-hidden="true"/></div></div></div>
          <div class="table-wrap vendor-table-wrap"><table><thead><tr><th>Supplier</th><th>Category</th><th>Location</th><th>Status</th><th>Registered</th><th>Actions</th></tr></thead><tbody>
            {#each pagedSuppliers as supplier}
              {@const isVendorAccounts = data.section === 'users/vendors'}
              <tr><td><strong>{supplier.company_name}</strong><div class="small muted">{supplier.email}</div></td><td>{supplier.business_category ? statusLabel(supplier.business_category) : '—'}</td><td>{supplier.city || '—'}, {supplier.country || '—'}</td><td><StatusBadge value={supplier.status}/></td><td>{formatDate(supplier.created_at)}</td><td><div class="vendor-action-cell">{#if supplier.id}<a class="btn secondary sm" href={`/admin/supplier/${supplier.id}`}><Eye size={15}/> View</a>{:else}<span class="small muted">No application yet</span>{/if}{#if isVendorAccounts}<details><summary class="btn ghost sm" onclick={positionVendorPanel}>Manage account</summary><div class="inline-account-actions">{#if supplier.id}<form method="POST" action="?/updateVendorAccount" use:enhance><input type="hidden" name="auth_user_id" value={supplier.auth_user_id}/><label>Company name<input name="company_name" value={supplier.company_name}/></label><label>Email<input name="email" type="email" value={supplier.email}/></label><label>New password<input name="password" type="password" minlength="12" maxlength="128" placeholder="Optional password"/></label><button class="btn secondary sm" type="submit">Save account</button></form>{/if}<form method="POST" action="?/sendPasswordReset" use:enhance><input type="hidden" name="email" value={supplier.email}/><button class="btn ghost sm" type="submit">Send reset link</button></form><form method="POST" action="?/deleteAccount" use:enhance onsubmit={() => confirm(`Delete ${supplier.company_name}? This cannot be undone.`)}><input type="hidden" name="supplier_id" value={supplier.id || ''}/><input type="hidden" name="auth_user_id" value={supplier.auth_user_id || ''}/><input type="hidden" name="email" value={supplier.email || ''}/><input type="hidden" name="account_type" value="vendor"/><button class="btn ghost sm danger-text" type="submit">Delete account</button></form></div></details>{/if}</div></td></tr>
            {:else}<tr><td colspan="6"><EmptyState title="No matching suppliers"/></td></tr>{/each}
          </tbody></table></div>
          <div class="table-pagination"><span>Showing {suppliers.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, suppliers.length)} of {suppliers.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {supplierPageCount}</span><button class="btn secondary sm" disabled={listPage === supplierPageCount} onclick={() => listPage += 1}>Next</button></div></div>
        </div>
      {:else if data.section === 'register-supplier'}
        <div class="page-head"><div><p class="eyebrow">Administration</p><h1>Register a supplier</h1><p class="muted">Create a supplier profile on behalf of a vendor.</p></div></div>
        <form class="card card-pad stack" method="POST" action="?/registerSupplier" use:enhance>
          {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
          <div class="grid-2">
            <div class="field"><label for="company_name">Company name *</label><input id="company_name" name="company_name" required/></div>
            <div class="field"><label for="business_category">Business category *</label><select id="business_category" name="business_category" required><option value="">Select category</option>{#each businessCategories as [value,label]}<option {value}>{label}</option>{/each}</select></div>
            <div class="field"><label for="registration_number">Registration number *</label><input id="registration_number" name="registration_number" required/></div>
            <div class="field"><label for="tax_id">Tax ID *</label><input id="tax_id" name="tax_id" required/></div>
            <div class="field"><label for="years_in_business">Years in business</label><input id="years_in_business" name="years_in_business" type="number" min="0" value="0"/></div>
            <div class="field"><label for="email">Business email *</label><input id="email" name="email" type="email" required/></div>
            <div class="field"><label for="contact_person_name">Contact person *</label><input id="contact_person_name" name="contact_person_name" required/></div>
            <div class="field"><label for="contact_person_title">Contact title</label><input id="contact_person_title" name="contact_person_title"/></div>
            <div class="field"><label for="phone">Telephone *</label><input id="phone" name="phone" required/></div>
            <div class="field"><label for="street_address">Street address *</label><input id="street_address" name="street_address" required/></div>
            <div class="field"><label for="city">City *</label><input id="city" name="city" required/></div>
            <div class="field"><label for="state_province">Province / state *</label><input id="state_province" name="state_province" required/></div>
            <div class="field"><label for="postal_code">Postal code</label><input id="postal_code" name="postal_code"/></div>
            <div class="field"><label for="country">Country *</label><input id="country" name="country" value="Zimbabwe" required/></div>
          </div>
          <div class="alert info">The supplier will receive an invitation and remain editable until its people, references, and required documents are complete.</div>
          <div><button class="btn"><Plus size={17}/> Create supplier account</button></div>
        </form>
      {:else if data.section === 'expiry'}
        <div class="page-head"><div><p class="eyebrow">Compliance monitoring</p><h1>Document expiry</h1><p class="muted">Renewals and expired documents across the supplier base. Suspended suppliers are shown in the related risk view.</p></div><form method="POST" action="?/runComplianceCheck" use:enhance><button class="btn secondary sm" type="submit">Run compliance check</button></form></div>
        <div class="card card-pad expiry-filter"><div class="field"><label for="expiry_filter">Compliance window</label><select id="expiry_filter" bind:value={expiryFilter}><option value="ALL">All expiry records</option><option value="EXPIRED">Already expired</option><option value="30">Within 30 days</option><option value="60">31–60 days</option><option value="90">61–90 days</option></select></div><div class="compliance-summary"><strong>{filteredExpiryRows.length}</strong><span>matching records</span></div><a class="btn secondary sm" href="/admin/suspended"><ShieldBan size={15}/> View suspended suppliers</a></div>
        <div class="card table-wrap"><table><thead><tr><th>Supplier</th><th>Document</th><th>Expiry date</th><th>State</th><th></th></tr></thead><tbody>
          {#each filteredExpiryRows.slice((listPage - 1) * pageSize, listPage * pageSize) as doc}
            {@const days = Math.ceil((new Date(doc.expiry_date).getTime() - Date.now()) / 86400000)}
            <tr><td><strong>{doc.suppliers?.company_name}</strong><div class="small muted">{doc.suppliers?.email}</div></td><td>{statusLabel(doc.document_type)}</td><td>{formatDate(doc.expiry_date)}<div class="small muted">{days < 0 ? `${Math.abs(days)} days overdue` : `${days} days remaining`}</div></td><td><StatusBadge value={days < 0 ? 'EXPIRED' : days <= 30 ? 'EXPIRING' : 'ACTIVE'}/></td><td><a class="btn secondary sm" href={`/admin/supplier/${doc.supplier_id}`}>Open</a></td></tr>
          {:else}<tr><td colspan="5"><EmptyState title="No expiry records"/></td></tr>{/each}
        </tbody></table></div><div class="table-pagination"><span>Showing {filteredExpiryRows.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, filteredExpiryRows.length)} of {filteredExpiryRows.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {Math.max(1, Math.ceil(filteredExpiryRows.length / pageSize))}</span><button class="btn secondary sm" disabled={listPage >= Math.max(1, Math.ceil(filteredExpiryRows.length / pageSize))} onclick={() => listPage += 1}>Next</button></div></div>
      {:else if data.section === 'suspended'}
        <div class="page-head"><div><p class="eyebrow">Supplier risk</p><h1>Suspended suppliers</h1><p class="muted">Suppliers paused manually or by compliance controls.</p></div></div>
        <div class="grid-3">
          {#each data.suppliers.slice((listPage - 1) * pageSize, listPage * pageSize) as supplier}
            <article class="card card-pad stack"><div class="split"><ShieldBan color="var(--danger)"/><StatusBadge value={supplier.status}/></div><div><h3>{supplier.company_name}</h3><p class="small muted">{supplier.email}</p></div><div class="alert error">{supplier.suspension_reason || 'No reason recorded.'}</div><div class="cluster"><a class="btn secondary" href={`/admin/supplier/${supplier.id}`}>Review suspension</a><form method="POST" action="?/reactivateSupplier" use:enhance><input type="hidden" name="supplier_id" value={supplier.id}/><button class="btn success" type="submit" disabled={busy === supplier.id}>Reactivate</button></form></div></article>
          {:else}<div class="card" style="grid-column:1/-1"><EmptyState title="No suspended suppliers" message="All suppliers are currently clear of suspension."/></div>{/each}
        </div><div class="table-pagination"><span>Showing {data.suppliers.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, data.suppliers.length)} of {data.suppliers.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {Math.max(1, Math.ceil(data.suppliers.length / pageSize))}</span><button class="btn secondary sm" disabled={listPage >= Math.max(1, Math.ceil(data.suppliers.length / pageSize))} onclick={() => listPage += 1}>Next</button></div></div>
      {:else if data.section === 'profile-changes'}
        <div class="page-head"><div><p class="eyebrow">Controlled updates</p><h1>Profile change requests</h1><p class="muted">Review supplier-requested changes before they affect approved records.</p></div></div>
        <div class="card table-wrap"><table><thead><tr><th>Supplier</th><th>Requested changes</th><th>Submitted</th><th>Status</th><th>Decision</th></tr></thead><tbody>
          {#each changeRows.slice((listPage - 1) * pageSize, listPage * pageSize) as change}
            <tr><td><strong>{change.suppliers?.company_name}</strong><div class="small muted">{change.suppliers?.email}</div></td><td><code>{Object.keys(change.requested_changes || {}).join(', ') || 'Profile update'}</code></td><td>{formatDateTime(change.created_at)}</td><td><StatusBadge value={change.status}/></td><td><div class="cluster">{#if change.status === 'PENDING' && ['SYSTEM_ADMIN','PROCUREMENT_MANAGER'].includes(data.admin.role)}<button class="btn success sm" disabled={busy === change.id} onclick={() => reviewProfileChange(change.id,'APPROVED')}>Approve</button><button class="btn danger sm" disabled={busy === change.id} onclick={() => reviewProfileChange(change.id,'REJECTED')}>Reject</button>{/if}</div></td></tr>
          {:else}<tr><td colspan="5"><EmptyState title="No profile change requests"/></td></tr>{/each}
        </tbody></table></div><div class="table-pagination"><span>Showing {changeRows.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, changeRows.length)} of {changeRows.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {Math.max(1, Math.ceil(changeRows.length / pageSize))}</span><button class="btn secondary sm" disabled={listPage >= Math.max(1, Math.ceil(changeRows.length / pageSize))} onclick={() => listPage += 1}>Next</button></div></div>
      {:else if data.section === 'messages'}
        <div class="page-head"><div><p class="eyebrow">Supplier communication</p><h1>Messages</h1><p class="muted">Keep procurement conversations attached to supplier records.</p></div></div>
        <div class="message-grid">
          <aside class="card thread-list">
            {#each threadRows.slice((listPage - 1) * pageSize, listPage * pageSize) as thread}<button class:active={selectedThread?.id === thread.id} onclick={() => selectedThread = thread}><strong>{thread.suppliers?.company_name || thread.subject}</strong><span>{thread.subject || thread.category}</span><small>{formatDateTime(thread.updated_at)}</small></button>{:else}<EmptyState title="No messages"/>{/each}
          </aside>
          <section class="card card-pad">
            {#if selectedThread}
              <div class="split"><div><h2>{selectedThread.subject || 'Supplier conversation'}</h2><p class="small muted">{selectedThread.suppliers?.company_name}</p></div><StatusBadge value={selectedThread.is_archived ? 'ARCHIVED' : 'ACTIVE'}/></div>
              <div class="conversation">
                {#each selectedThread.messages || [] as message}<article class:mine={message.sender_type === 'admin'}><p>{message.message_text}</p><small>{message.sender_type} · {formatDateTime(message.created_at)}</small></article>{/each}
              </div>
              <div class="cluster"><textarea class="control" bind:value={messageText} placeholder="Write a reply…" style="min-height:70px"></textarea><button class="btn" onclick={sendMessage} disabled={busy === 'message'}><Send size={17}/> Send</button></div>
            {:else}<EmptyState title="Choose a conversation" message="Select a supplier thread to read and reply."/>{/if}
          </section>
        </div>
      {:else if data.section === 'audit'}
        <div class="page-head"><div><p class="eyebrow">Governance</p><h1>Audit trail</h1><p class="muted">A chronological record of procurement and supplier activity.</p></div></div>
        <div class="card table-wrap"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Resource</th><th>Detail</th></tr></thead><tbody>
          {#each auditRows.slice((listPage - 1) * pageSize, listPage * pageSize) as log}
            <tr>
              <td>{formatDateTime(log.created_at)}</td>
              <td>{log.user_email || log.admin_email || 'System'}</td>
              <td><StatusBadge value={log.action}/></td>
              <td>{statusLabel(log.resource_type || log.target_type)}<div class="small muted">{log.resource_name || log.resource_id || log.target_id}</div></td>
              <td>{log.action_description || log.description || (log.metadata ? JSON.stringify(log.metadata) : log.details ? JSON.stringify(log.details) : statusLabel(log.action))}</td>
            </tr>
          {:else}<tr><td colspan="5"><EmptyState title="No audit activity"/></td></tr>{/each}
        </tbody></table></div><div class="table-pagination"><span>Showing {auditRows.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, auditRows.length)} of {auditRows.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {Math.max(1, Math.ceil(auditRows.length / pageSize))}</span><button class="btn secondary sm" disabled={listPage >= Math.max(1, Math.ceil(auditRows.length / pageSize))} onclick={() => listPage += 1}>Next</button></div></div>
      {:else if data.section === 'users/admin'}
        <div class="page-head"><div><p class="eyebrow">Access control</p><h1>Internal users</h1><p class="muted">Manage procurement roles and account access.</p></div></div>
        <div class="grid-3 admin-users-layout">
          <form class="card card-pad stack" method="POST" action="?/createAdmin" use:enhance style="align-self:start">
            <h2 class="card-title">Create internal user</h2>
            {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
            <div class="field"><label for="full_name">Full name</label><input id="full_name" name="full_name" required/></div>
            <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" required/></div>
            <div class="field"><label for="role">Role</label><select id="role" name="role"><option>PROCUREMENT_OFFICER</option><option>PROCUREMENT_MANAGER</option><option>SYSTEM_ADMIN</option><option>PRICE_TRACKER</option></select></div>
            <div class="field"><label for="password">Temporary password</label><div class="password-wrap"><input id="password" name="password" type={showAdminCreatePassword ? 'text' : 'password'} minlength="12" maxlength="128" autocomplete="new-password" required/><button class="password-toggle" type="button" aria-label={showAdminCreatePassword ? 'Hide password' : 'Show password'} onclick={() => showAdminCreatePassword = !showAdminCreatePassword}>{#if showAdminCreatePassword}<EyeOff size={17}/>{:else}<Eye size={17}/>{/if}</button></div><small>At least 12 characters with uppercase, lowercase, number, and special characters.</small></div>
            <button class="btn"><Plus size={17}/> Create user</button>
          </form>
          <div class="card table-wrap admin-users-table" style="grid-column:span 2"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Last login</th><th>Actions</th></tr></thead><tbody>
            {#each adminRows.slice((listPage - 1) * pageSize, listPage * pageSize) as user, index}{@const accountKey = String(user.auth_user_id || user.id || user.email || `admin-${index}`)}<tr><td><strong>{user.full_name}</strong><div class="small muted">{user.email}</div></td><td>{statusLabel(user.role)}</td><td><StatusBadge value={user.is_active ? 'ACTIVE' : 'SUSPENDED'}/></td><td>{formatDateTime(user.last_login)}</td><td><div class="admin-account-menu"><button class="btn ghost sm" class:active={openAdminAccount === accountKey} type="button" aria-expanded={openAdminAccount === accountKey} onclick={(event) => toggleAdminPanel(event, accountKey)}>Manage</button>{#if openAdminAccount === accountKey}<div class="account-actions" tabindex="-1"><form method="POST" action="?/updateAdminAccount" use:enhance><input type="hidden" name="auth_user_id" value={user.auth_user_id}/><label>Full name<input name="full_name" value={user.full_name} required/></label><label>Email<input name="email" type="email" value={user.email} required/></label><label>Role<select name="role"><option selected={user.role === 'PROCUREMENT_OFFICER'}>PROCUREMENT_OFFICER</option><option selected={user.role === 'PROCUREMENT_MANAGER'}>PROCUREMENT_MANAGER</option><option selected={user.role === 'SYSTEM_ADMIN'}>SYSTEM_ADMIN</option><option selected={user.role === 'PRICE_TRACKER'}>PRICE_TRACKER</option></select></label><label>Account status<select name="is_active"><option value="true" selected={user.is_active}>Active</option><option value="false" selected={!user.is_active}>Suspended</option></select></label><button class="btn secondary sm" type="submit">Save changes</button></form><form method="POST" action="?/sendPasswordReset" use:enhance><input type="hidden" name="email" value={user.email}/><button class="btn ghost sm" type="submit">Send reset link</button></form><form method="POST" action="?/deleteAccount" use:enhance onsubmit={() => confirm(`Delete ${user.full_name}? This cannot be undone.`)}><input type="hidden" name="auth_user_id" value={user.auth_user_id}/><input type="hidden" name="account_type" value="admin"/><button class="btn ghost sm danger-text" type="submit">Delete account</button></form></div>{/if}</div></td></tr>{/each}
          </tbody></table></div>
        </div>
      {:else if data.section === 'reports'}
        <div class="page-head"><div><p class="eyebrow">Reporting</p><h1>Supplier reports</h1><p class="muted">Filter the approved supplier directory and preview the exact report before downloading.</p></div><div class="cluster"><button class="btn secondary" onclick={() => reportPreviewOpen = true}><Eye size={17}/> Preview report</button><button class="btn secondary" onclick={exportSuppliers}><Download size={17}/> CSV</button><button class="btn" onclick={exportPdf} disabled={busy === 'supplier-report-pdf'}><FileText size={17}/> {busy === 'supplier-report-pdf' ? 'Preparing PDF…' : 'PDF'}</button></div></div>
        <div class="card card-pad report-filters"><div class="field"><label for="report_search">Search approved suppliers</label><input id="report_search" bind:value={reportSearch} placeholder="Company or email"/></div><div class="field"><label for="report_country">Country</label><div class="report-select-control"><select id="report_country" bind:value={reportCountry}><option value="">All countries</option>{#each countries as country}<option value={country}>{country}</option>{/each}</select><ChevronDown size={18} aria-hidden="true"/></div></div><div class="field"><label for="report_category">Category</label><div class="report-select-control"><select id="report_category" bind:value={reportCategory}><option value="">All categories</option>{#each businessCategories as [value,label]}<option value={value}>{label}</option>{/each}</select><ChevronDown size={18} aria-hidden="true"/></div></div><div class="field"><label for="report_size">Business size</label><div class="report-select-control"><select id="report_size" bind:value={reportSize}><option value="">All sizes</option><option value="SMALL">Small</option><option value="MEDIUM">Medium</option><option value="LARGE">Large</option></select><ChevronDown size={18} aria-hidden="true"/></div></div></div>
        <div class="grid-4">
          <article class="card stat"><Users/><strong>{approvedReport.length}</strong><span>Filtered approved suppliers</span><small>Included in export</small></article>
          <article class="card stat"><Building2/><strong>{new Set(approvedReport.map((s:any)=>s.country)).size}</strong><span>Countries</span></article>
          <article class="card stat"><Leaf/><strong>{approvedReport.filter((s:any)=>s.esg_women_owned).length}</strong><span>Women-owned</span></article>
          <article class="card stat"><Clock3/><strong>{approvedReport.filter((s:any)=>s.esg_youth_owned).length}</strong><span>Youth-owned</span></article>
        </div>
        <div class="report-summary grid-2"><section class="card card-pad"><h2 class="card-title">Report summary</h2><p class="small muted">Snapshot of the approved supplier population matching the selected filters.</p><div class="summary-list"><div class="split"><span>Status</span><strong>APPROVED · {approvedReport.length}</strong></div><div class="split"><span>Countries represented</span><strong>{new Set(approvedReport.map((s:any) => s.country).filter(Boolean)).size}</strong></div><div class="split"><span>Local suppliers</span><strong>{approvedReport.filter((s:any) => s.country === 'Zimbabwe').length}</strong></div><div class="split"><span>Small-scale farmers</span><strong>{approvedReport.filter((s:any) => s.is_small_scale_farmer).length}</strong></div></div></section><section class="card card-pad category-summary"><div class="split"><div><h2 class="card-title">Category distribution</h2><p class="small muted">Top five categories per page</p></div><span class="small muted">{reportCategorySummary.length} total</span></div><div class="summary-list">{#each pagedReportCategories as [label,count]}<div class="split"><span>{statusLabel(label)}</span><strong>{count} · {approvedReport.length ? (count / approvedReport.length * 100).toFixed(1) : '0.0'}%</strong></div>{:else}<p class="small muted">No category data.</p>{/each}</div><div class="category-pagination"><button class="btn secondary sm" disabled={reportCategoryPage === 1} onclick={() => reportCategoryPage -= 1}>Previous</button><span>Page {reportCategoryPage} of {reportCategoryPageCount}</span><button class="btn secondary sm" disabled={reportCategoryPage === reportCategoryPageCount} onclick={() => reportCategoryPage += 1}>Next</button></div></section></div>
        <section class="card card-pad report-size-summary"><h2 class="card-title">Business-size distribution</h2><div class="summary-chips">{#each reportSizeSummary as [label,count]}<span><strong>{count}</strong>{statusLabel(label)}</span>{/each}</div></section>
        <div class="card table-wrap" style="margin-top:18px"><table><thead><tr><th>Supplier</th><th>Category</th><th>Country</th><th>Business size</th><th>Approved</th></tr></thead><tbody>{#each approvedReport.slice((listPage - 1) * pageSize, listPage * pageSize) as supplier}<tr><td><strong>{supplier.company_name}</strong><div class="small muted">{supplier.email}</div></td><td>{statusLabel(supplier.business_category)}</td><td>{supplier.country || '—'}</td><td>{supplier.business_size || '—'}</td><td>{formatDate(supplier.reviewed_at)}</td></tr>{:else}<tr><td colspan="5"><EmptyState title="No approved suppliers match these filters"/></td></tr>{/each}</tbody></table></div>
        {#if reportPreviewOpen}<div class="modal-backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) reportPreviewOpen = false; }}><div class="card report-preview" role="dialog" aria-modal="true" aria-labelledby="report-preview-title"><div class="split"><div><p class="eyebrow">Download review</p><h2 id="report-preview-title">Supplier report preview</h2><p class="small muted">This preview uses the current filters and is the exact supplier population sent to CSV or PDF.</p></div><button class="btn ghost sm" aria-label="Close preview" onclick={() => reportPreviewOpen = false}>Close</button></div><div class="preview-meta"><span><strong>{approvedReport.length}</strong> approved suppliers</span><span><strong>{new Set(approvedReport.map((s:any) => s.country).filter(Boolean)).size}</strong> countries</span><span><strong>{reportCategorySummary.length}</strong> categories</span><span>Status: <strong>APPROVED</strong></span></div><div class="preview-filters"><span>Search: {reportSearch || 'All'}</span><span>Country: {reportCountry || 'All'}</span><span>Category: {reportCategory ? statusLabel(reportCategory) : 'All'}</span><span>Business size: {reportSize || 'All'}</span></div><div class="table-wrap preview-table"><table><thead><tr><th>Company</th><th>Category</th><th>Country</th><th>Business size</th><th>Approved</th></tr></thead><tbody>{#each approvedReport.slice(0, 10) as supplier}<tr><td><strong>{supplier.company_name}</strong><div class="small muted">{supplier.email}</div></td><td>{statusLabel(supplier.business_category)}</td><td>{supplier.country || '—'}</td><td>{supplier.business_size || '—'}</td><td>{formatDate(supplier.reviewed_at)}</td></tr>{:else}<tr><td colspan="5"><EmptyState title="No suppliers match the selected filters"/></td></tr>{/each}</tbody></table></div>{#if approvedReport.length > 10}<p class="small muted">Showing the first 10 rows. The download will include all {approvedReport.length} matching suppliers.</p>{/if}<div class="preview-actions"><button class="btn secondary" onclick={exportSuppliers}><Download size={16}/> Download CSV</button><button class="btn" onclick={exportPdf} disabled={busy === 'supplier-report-pdf'}><FileText size={16}/> {busy === 'supplier-report-pdf' ? 'Preparing PDF…' : 'Download PDF'}</button></div></div></div>{/if}
      {:else if data.section === 'price-tracking'}
        <div class="page-head"><div><p class="eyebrow">Cost optimization</p><h1>Price Benchmark</h1><p class="muted">Compare normalized supplier prices across regions so procurement can identify savings opportunities with confidence.</p></div></div>
        <nav class="price-module-nav" aria-label="Price Benchmark pages">{#each priceLinks as [href, label]}<a class:active={data.section === href.replace('/admin/','')} href={href}>{label}</a>{/each}</nav>
        {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
        <section class="overview-command-center">
          <section class="card card-pad overview-workspace">
            <div class="overview-workspace-head">
              <div>
                <p class="eyebrow">Procurement intelligence</p>
                <h2 class="card-title">Active strategy workspace</h2>
                <p class="small muted">One shared property context drives the tiles, chart, and table below.</p>
              </div>
              <div class="overview-control-grid">
                <div class="field"><label for="overview_hotel">Property context</label><select id="overview_hotel" bind:value={overviewHotel}><option value={allPropertiesValue}>All Properties</option>{#each hotelProperties as [name]}<option value={name}>{name}</option>{/each}</select></div>
                <div class="field"><label for="overview_period">Reporting period</label><select id="overview_period" bind:value={overviewPeriod}><option value="">Latest period</option>{#each overviewPeriodOptions as period}<option value={period}>{period}</option>{/each}</select></div>
                <div class="field"><label for="overview_currency">Currency</label><select id="overview_currency" bind:value={overviewCurrency}><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div>
              </div>
            </div>
          </section>

          <div class="overview-kpi-grid">
            <article class="card overview-kpi"><span class="overview-kpi-label">Monitored vectors</span><strong>{overviewStats.monitored}</strong><small>Tracked product lines {overviewHotel === allPropertiesValue ? 'across all properties' : `for ${overviewHotel}`}</small></article>
            <article class="card overview-kpi overview-kpi-alert"><span class="overview-kpi-label">Group price anomalies</span><strong>{overviewStats.anomalies}</strong><small>20% spread or 10% month-on-month movement</small></article>
            <article class="card overview-kpi overview-kpi-good"><span class="overview-kpi-label">Variance floor leakage</span><strong>{formatBenchmarkMoney(overviewStats.leakage, overviewCurrency)}</strong><small>Target price above the cheapest group observation</small></article>
          </div>

          <section class="card card-pad overview-chart-card">
            <div class="section-heading tracking-chart-heading">
              <div><p class="eyebrow">Financial price tracking</p><h2 class="card-title">Product price movement</h2><p class="small muted">Compare one product over time. The group average uses one latest price per hotel in each period and excludes hotels with no price.</p></div>
            </div>
            <div class="tracking-controls">
              <div class="field tracking-product"><label for="overview_chart_item">Product</label><SearchableSelect id="overview_chart_item" options={benchmarkItemOptions} bind:value={trackingItemId} placeholder="Search by product name or code"/></div>
              <div class="field tracking-currency"><label for="overview_chart_currency">Currency</label><select id="overview_chart_currency" bind:value={trackingCurrency}><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div>
              <div class="field"><span class="field-label">Time range</span><div class="tracking-period-toggle"><button type="button" class:active={trackingPeriod === 'WEEK'} aria-pressed={trackingPeriod === 'WEEK'} onclick={() => trackingPeriod = 'WEEK'}>Week</button><button type="button" class:active={trackingPeriod === 'MONTH'} aria-pressed={trackingPeriod === 'MONTH'} onclick={() => trackingPeriod = 'MONTH'}>Month</button><button type="button" class:active={trackingPeriod === 'YEAR'} aria-pressed={trackingPeriod === 'YEAR'} onclick={() => trackingPeriod = 'YEAR'}>12 months</button></div></div>
            </div>
            <div class="overview-chart-meta"><span>Currency: <strong>{trackingCurrency}</strong></span><span>Hotel prices plotted: <strong>{trackingObservationCount}</strong></span><span>Average formula: <strong>available hotel total ÷ hotels with a price</strong></span></div>
            {#if trackingHasData}
              <div class="line-chart-wrap"><svg viewBox="0 0 800 270" role="img" aria-label={trackingShowAll ? 'All property product prices against group average' : `${overviewHotel} product price against group average`}>
                {#each trackingChartTicks as tick}<line x1="80" y1={trackingChartY(tick)} x2="750" y2={trackingChartY(tick)} class="chart-grid-line"/><text x="72" y={trackingChartY(tick) + 4} text-anchor="end" class="chart-axis-label">{formatChartValue(tick, trackingCurrency)}</text>{/each}
                <line x1="80" y1="230" x2="750" y2="230" class="chart-axis"/>
                {#each trackingLineSegments(trackingGroupAverageValues) as segment}<line x1={segment.x1} y1={segment.y1} x2={segment.x2} y2={segment.y2} class="group-average-line"/>{/each}
                {#each trackingSinglePoints(trackingGroupAverageValues) as point}<circle cx={point.x} cy={point.y} r="5" class="group-average-point"/>{/each}
                {#each trackingHotelSeries as series}{#each trackingLineSegments(series.values) as segment}<line x1={segment.x1} y1={segment.y1} x2={segment.x2} y2={segment.y2} class={`hotel-line hotel-line-${series.colorIndex}`}/>{/each}{#each trackingSinglePoints(series.values) as point}<circle cx={point.x} cy={point.y} r="4.5" class={`hotel-point hotel-point-${series.colorIndex}`}/>{/each}{/each}
                {#each trackingBuckets as bucket, index}{#if showTrackingLabel(index)}<text x={trackingChartX(index)} y="258" text-anchor="middle" class="chart-label">{bucket.label}</text>{/if}{/each}
              </svg></div>
              <div class="chart-legend"><span><i class="legend-average"></i> Group average</span>{#each trackingHotelSeries as series}<span><i class={`legend-hotel legend-hotel-${series.colorIndex}`}></i> {series.hotel}</span>{/each}</div>
            {:else}<EmptyState title="No prices in this time range" message="Choose another product, hotel, currency, or time range, or record a new standard-unit price."/>{/if}
          </section>

          <section class="card overview-table-card">
            <div class="overview-table-head"><div><p class="eyebrow">Target analytics pipeline staging</p><h2 class="card-title">{overviewHotel === allPropertiesValue ? 'All properties' : overviewHotel}</h2><p class="small muted">Cheapest standard-unit price, movement, and group position for {overviewPeriodValue}.</p></div><div class="overview-table-actions"><div class="field overview-search"><label for="overview_search">Filter tracked records</label><input id="overview_search" bind:value={overviewSearch} placeholder="Commodity or item code"/></div><div class="cluster overview-report-actions"><button class="btn secondary sm" type="button" onclick={exportPriceTrackingHotelPdf} disabled={busy === 'price-hotel-pdf'}><FileText size={15}/> {busy === 'price-hotel-pdf' ? 'Preparing...' : overviewHotel === allPropertiesValue ? 'Property PDF' : 'Hotel PDF'}</button><button class="btn secondary sm" type="button" onclick={exportPriceTrackingMatrixPdf} disabled={busy === 'price-matrix-pdf'}><FileText size={15}/> {busy === 'price-matrix-pdf' ? 'Preparing...' : 'All hotels PDF'}</button></div></div></div>
            <div class="table-wrap"><table><thead><tr>{#if overviewHotel === allPropertiesValue}<th>Property</th>{/if}<th>Commodity item</th><th>UOM</th><th>Active rate</th><th>MoM delta</th><th>Variance vs cheapest</th><th>Cheapest group price</th><th>Rank no.</th></tr></thead><tbody>
              {#each pagedOverviewRows as row}
                <tr>{#if overviewHotel === allPropertiesValue}<td><strong>{row.property}</strong></td>{/if}<td><strong>{row.item.item_name || '—'}</strong><div class="small muted">{row.item.item_code || 'Benchmark item'}</div></td><td><code>{row.item.standard_uom || row.target?.standard_uom_snapshot || '—'}</code></td><td><strong>{formatBenchmarkMoney(row.currentPrice, overviewCurrency)}</strong></td><td>{#if row.momPct === null}<span class="overview-metric-delta flat">↔ No prior period</span>{:else}<span class:up={row.momPct > 0} class:down={row.momPct < 0} class:flat={row.momPct === 0} class="overview-metric-delta">{row.momPct > 0 ? '↗' : row.momPct < 0 ? '↘' : '↔'} {row.momPct > 0 ? '+' : ''}{row.momPct.toFixed(1)}%</span>{/if}</td><td>{#if row.varianceAmount === null}<span class="overview-metric-delta overview-variance flat">—</span>{:else}<span class:above={row.varianceAmount > 0} class:lowest={row.varianceAmount <= 0} class="overview-metric-delta overview-variance">{row.varianceAmount > 0 ? '↗' : row.varianceAmount < 0 ? '↘' : '↔'} {formatBenchmarkMoney(row.varianceAmount, overviewCurrency)}</span><div class:above={row.varianceAmount > 0} class:lowest={row.varianceAmount <= 0} class="small overview-variance">{row.variancePct > 0 ? '+' : ''}{row.variancePct.toFixed(1)}% vs cheapest price</div>{/if}</td><td><strong>{formatBenchmarkMoney(Number(row.cheapest?.normalized_price || 0), overviewCurrency)}</strong><div class="small muted">{row.cheapest?.destination_property || 'Group observation'}</div></td><td><span class="overview-rank">{row.rank}</span></td></tr>
              {:else}<tr><td colspan={overviewHotel === allPropertiesValue ? 8 : 7}><EmptyState title="No prices for this view" message="Record or upload a standard-unit price for the selected property, currency, and reporting period."/></td></tr>{/each}
            </tbody></table></div><div class="table-pagination compact"><span>Showing {overviewRows.length ? (overviewTablePage - 1) * pageSize + 1 : 0}–{Math.min(overviewTablePage * pageSize, overviewRows.length)} of {overviewRows.length}</span><div><button class="btn secondary sm" disabled={overviewTablePage === 1} onclick={() => overviewTablePage -= 1}>Previous</button><span>Page {overviewTablePage} of {overviewTablePageCount}</span><button class="btn secondary sm" disabled={overviewTablePage >= overviewTablePageCount} onclick={() => overviewTablePage += 1}>Next</button></div></div>
          </section>
        </section>
        <div class="grid-4 benchmark-stats">
          <article class="card stat"><Database/><strong>{benchmarkStats.items}</strong><span>Standardized items</span><small>Controlled catalogue</small></article>
          <article class="card stat"><BarChart3/><strong>{benchmarkStats.observations}</strong><span>Price observations</span><small>Historical records retained</small></article>
          <article class="card stat"><Users/><strong>{benchmarkStats.suppliers}</strong><span>Suppliers compared</span><small>Distinct captured suppliers</small></article>
          <article class="card stat"><MapPin/><strong>{benchmarkStats.regions}</strong><span>Supplier regions</span><small>Regional cost visibility</small></article>
        </div>

        <div class="benchmark-entry-grid">
          <section class="card card-pad">
            <div class="section-heading"><div><p class="eyebrow">Catalogue</p><h2 class="card-title">Add standardized item</h2><p class="small muted">Create the common item definition used for every price comparison.</p></div><Tags size={20}/></div>
            {#if ['SYSTEM_ADMIN','PROCUREMENT_MANAGER'].includes(data.admin.role)}
              <form class="stack" method="POST" action="?/createBenchmarkItem" use:enhance>
                <div class="grid-2"><div class="field"><label for="item_code">Item code *</label><input id="item_code" name="item_code" placeholder="FOOD-SUG-001" required/></div><div class="field"><label for="item_name">Item name *</label><input id="item_name" name="item_name" placeholder="Brown sugar" required/></div></div>
                <div class="grid-2"><div class="field"><label for="item_category">Category</label><select id="item_category" name="category"><option value="OTHER">Other</option>{#each businessCategories as [value,label]}<option {value}>{label}</option>{/each}</select></div><div class="field"><label for="standard_uom">Standard unit *</label><input id="standard_uom" name="standard_uom" placeholder="kg, litre, unit" required/></div></div>
                <div class="field"><label for="item_specification">Specification</label><textarea id="item_specification" name="specification" placeholder="Grade, size, packaging, or accepted quality requirements"></textarea></div>
                <button class="btn" type="submit"><Plus size={17}/> Add catalogue item</button>
              </form>
            {:else}<div class="alert info">Catalogue changes are restricted to procurement managers and system administrators.</div>{/if}
          </section>
          <section class="card card-pad">
            <div class="section-heading"><div><p class="eyebrow">Capture</p><h2 class="card-title">Record supplier price</h2><p class="small muted">Prices are stored as immutable observations and normalized to the item’s standard unit.</p></div><TrendingUp size={20}/></div>
            <form class="stack" method="POST" action="?/recordBenchmarkPrice" use:enhance>
              <div class="field"><label for="benchmark_item_id">Standardized item *</label><select id="benchmark_item_id" name="item_id" required><option value="">Select an item</option>{#each benchmarkItems as item}<option value={item.id}>{item.item_code} · {item.item_name} ({item.standard_uom})</option>{/each}</select></div>
              <div class="grid-2"><div class="field"><label for="benchmark_supplier_id">Registered supplier</label><select id="benchmark_supplier_id" name="supplier_id"><option value="">Not linked / manual supplier</option>{#each benchmarkSuppliers as supplier}<option value={supplier.id}>{supplier.company_name}</option>{/each}</select></div><div class="field"><label for="benchmark_supplier_name">Supplier name *</label><input id="benchmark_supplier_name" name="supplier_name" placeholder="Supplier shown on quote" required/></div></div>
              <div class="grid-2"><div class="field"><label for="benchmark_supplier_region">Supplier region *</label><input id="benchmark_supplier_region" name="supplier_region" placeholder="Harare" required/></div><div class="field"><label for="destination_property">Destination property</label><select id="destination_property" name="destination_property"><option value="">Group / not specified</option><option>RTH</option><option>KHCC</option><option>BRH</option><option>VFRH</option><option>AZRL</option><option>NAH</option><option>MRC</option></select></div></div>
              <div class="grid-3"><div class="field"><label for="quoted_amount">Quoted amount *</label><input id="quoted_amount" name="quoted_amount" type="number" min="0.01" step="0.000001" required/></div><div class="field"><label for="quoted_quantity">Quoted quantity *</label><input id="quoted_quantity" name="quoted_quantity" type="number" min="0.000001" step="0.000001" value="1" required/></div><div class="field"><label for="quoted_uom">Quoted unit *</label><input id="quoted_uom" name="quoted_uom" placeholder="case, box, kg" required/></div></div>
              <div class="grid-3"><div class="field"><label for="conversion_factor">Standard units per quoted unit</label><input id="conversion_factor" name="conversion_factor" type="number" min="0.000001" step="0.000001" value="1" required/><small>Example: 24 units per case.</small></div><div class="field"><label for="benchmark_currency">Currency *</label><select id="benchmark_currency" name="currency"><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div><div class="field"><label for="quote_date">Quote date *</label><input id="quote_date" name="quote_date" type="date" value={new Date().toISOString().slice(0,10)} required/></div></div>
              <div class="grid-2"><div class="field"><label for="valid_until">Valid until</label><input id="valid_until" name="valid_until" type="date"/></div><div class="checkbox-row"><label><input type="checkbox" name="tax_included"/> Tax included</label><label><input type="checkbox" name="delivery_included"/> Delivery included</label></div></div>
              <div class="field"><label for="benchmark_notes">Source / notes</label><textarea id="benchmark_notes" name="notes" placeholder="Quotation reference, brand, delivery terms, or quality notes"></textarea></div>
              <button class="btn" type="submit" disabled={!benchmarkItems.length}><Plus size={17}/> Record price observation</button>
              {#if !benchmarkItems.length}<small class="muted">Add a standardized item before recording its price.</small>{/if}
            </form>
          </section>
        </div>

        <section class="card card-pad benchmark-workspace">
          <div class="section-heading"><div><p class="eyebrow">Decision support</p><h2 class="card-title">Group price benchmark</h2><p class="small muted">The reference price is the median of comparable observations in the selected currency. It is a decision aid, not an automatic award recommendation.</p></div><div class="mini-toggle"><button class:active={benchmarkView === 'comparison'} onclick={() => benchmarkView = 'comparison'}>Comparison</button><button class:active={benchmarkView === 'history'} onclick={() => benchmarkView = 'history'}>History</button></div></div>
          <div class="benchmark-filters"><div class="field"><label for="benchmark_search">Search item or supplier</label><input id="benchmark_search" bind:value={benchmarkSearch} placeholder="Item code, item name, supplier"/></div><div class="field"><label for="benchmark_currency_filter">Currency</label><select id="benchmark_currency_filter" bind:value={benchmarkCurrency}><option value="ALL">All currencies</option><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div><div class="field"><label for="benchmark_region_filter">Supplier region</label><select id="benchmark_region_filter" bind:value={benchmarkRegion}><option value="ALL">All regions</option>{#each benchmarkRegions as region}<option value={region}>{region}</option>{/each}</select></div></div>
          {#if benchmarkView === 'comparison'}
            <div class="matrix-summary"><span><strong>{matrixRows.length}</strong> product lines</span><span><strong>{matrixHotelColumns.length}</strong> RTG hotels</span><span>Lowest available hotel price is highlighted in green</span></div>
            <div class="table-wrap matrix-table-wrap"><table class="hotel-comparison-table"><thead><tr><th>Product / catalogue item</th>{#each matrixHotelColumns as hotel}<th>{hotel.name}<small>{hotel.location}</small></th>{/each}<th class="cheapest-column">Cheapest hotel</th></tr></thead><tbody>
              {#each pagedBenchmarkComparisonRows as row}<tr><td class="matrix-item-cell"><strong>{row.item.item_name}</strong><div class="small muted">{row.item.item_code} &middot; per {row.item.standard_uom}{row.item.specification ? ` &middot; ${row.item.specification}` : ''}</div><span class="matrix-currency">{row.currency}</span></td>{#each matrixHotelColumns as hotel}{@const cell = row.cells[hotel.name]}<td class:matrix-lowest={cell && row.cheapest === cell}>{#if cell}<strong>{formatBenchmarkMoney(Number(cell.normalized_price), row.currency)}</strong><div class="small muted">{cell.supplier_name}</div>{:else}<span class="matrix-missing">-</span>{/if}</td>{/each}<td class="cheapest-column">{#if row.cheapest}<strong class="cheapest-price">{formatBenchmarkMoney(Number(row.cheapest.normalized_price), row.currency)}</strong><div class="cheapest-hotel">{row.cheapestHotel}</div><div class="small muted">{row.cheapest.supplier_name}</div>{:else}<span class="matrix-missing">No price recorded</span>{/if}</td></tr>{:else}<tr><td colspan={matrixHotelColumns.length + 2}><EmptyState title="No benchmark observations yet" message="Add a catalogue item and record a supplier price to start comparing costs."/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {matrixRows.length ? (benchmarkComparisonPage - 1) * pageSize + 1 : 0}–{Math.min(benchmarkComparisonPage * pageSize, matrixRows.length)} of {matrixRows.length}</span><div><button class="btn secondary sm" disabled={benchmarkComparisonPage === 1} onclick={() => benchmarkComparisonPage -= 1}>Previous</button><span>Page {benchmarkComparisonPage} of {benchmarkComparisonPageCount}</span><button class="btn secondary sm" disabled={benchmarkComparisonPage >= benchmarkComparisonPageCount} onclick={() => benchmarkComparisonPage += 1}>Next</button></div></div>
              {#if false}<div><table><tbody>
              {#each benchmarkRows as row}<tr><td><strong>{row.item.item_name}</strong><div class="small muted">{row.item.item_code} · per {row.item.standard_uom}{row.item.specification ? ` · ${row.item.specification}` : ''}</div></td><td><StatusBadge value={row.currency}/></td><td>{row.count}<div class="small muted">{row.supplierCount} suppliers</div></td><td><strong>{formatBenchmarkMoney(row.reference, row.currency)}</strong><div class="small muted">group reference</div></td><td>{formatBenchmarkMoney(row.average, row.currency)}</td><td>{formatBenchmarkMoney(Number(row.lowest.normalized_price), row.currency)}</td><td>{row.lowest.supplier_name}</td><td>{row.lowest.supplier_region}</td></tr>{:else}<tr><td colspan="8"><EmptyState title="No benchmark observations yet" message="Add a catalogue item and record a supplier price to start comparing costs."/></td></tr>{/each}
            </tbody></table></div>
              {/if}
          {:else}
            <div class="table-wrap"><table><thead><tr><th>Date</th><th>Item</th><th>Supplier</th><th>Region</th><th>Quoted price</th><th>Normalized price</th><th>Basis</th><th>Terms</th></tr></thead><tbody>
              {#each pagedBenchmarkHistoryRows as row}<tr><td>{formatDate(row.quote_date)}</td><td><strong>{row.price_benchmark_items?.item_name}</strong><div class="small muted">{row.price_benchmark_items?.item_code}</div></td><td>{row.supplier_name}</td><td>{row.supplier_region}</td><td>{formatBenchmarkMoney(Number(row.quoted_amount), row.currency)} / {row.quoted_quantity} {row.quoted_uom}</td><td><strong>{formatBenchmarkMoney(Number(row.normalized_price), row.currency)}</strong> / {row.standard_uom_snapshot}</td><td>{row.conversion_factor} standard unit(s) per {row.quoted_uom}</td><td>{row.tax_included ? 'Tax included' : 'Tax excluded'} · {row.delivery_included ? 'Delivery included' : 'Delivery excluded'}</td></tr>{:else}<tr><td colspan="8"><EmptyState title="No observations match these filters"/></td></tr>{/each}
            </tbody></table></div><div class="table-pagination compact"><span>Showing {benchmarkFilteredObservations.length ? (benchmarkHistoryPage - 1) * pageSize + 1 : 0}–{Math.min(benchmarkHistoryPage * pageSize, benchmarkFilteredObservations.length)} of {benchmarkFilteredObservations.length}</span><div><button class="btn secondary sm" disabled={benchmarkHistoryPage === 1} onclick={() => benchmarkHistoryPage -= 1}>Previous</button><span>Page {benchmarkHistoryPage} of {benchmarkHistoryPageCount}</span><button class="btn secondary sm" disabled={benchmarkHistoryPage >= benchmarkHistoryPageCount} onclick={() => benchmarkHistoryPage += 1}>Next</button></div></div>
          {/if}
        </section>
        <div class="grid-2 overview-support-grid">
          <section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Recent quotations</h2><p class="small muted">Latest supplier observations entering the benchmark.</p></div><a class="btn secondary sm" href="/admin/price-tracking/history">View history</a></div><div class="table-wrap"><table><thead><tr><th>Date</th><th>Item</th><th>Supplier</th><th>Normalized price</th></tr></thead><tbody>{#each pagedRecentBenchmarkObservations as row}<tr><td>{formatDate(row.quote_date)}</td><td><strong>{row.price_benchmark_items?.item_name}</strong><div class="small muted">{row.price_benchmark_items?.item_code}</div></td><td>{row.supplier_name}<div class="small muted">{row.supplier_region}</div></td><td>{formatBenchmarkMoney(Number(row.normalized_price), row.currency)} / {row.standard_uom_snapshot}</td></tr>{:else}<tr><td colspan="4"><EmptyState title="No quotations recorded"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {recentBenchmarkObservations.length ? (recentBenchmarkPage - 1) * pageSize + 1 : 0}–{Math.min(recentBenchmarkPage * pageSize, recentBenchmarkObservations.length)} of {recentBenchmarkObservations.length}</span><div><button class="btn secondary sm" disabled={recentBenchmarkPage === 1} onclick={() => recentBenchmarkPage -= 1}>Previous</button><span>Page {recentBenchmarkPage} of {recentBenchmarkPageCount}</span><button class="btn secondary sm" disabled={recentBenchmarkPage >= recentBenchmarkPageCount} onclick={() => recentBenchmarkPage += 1}>Next</button></div></div></section>
          <section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Items with high variance</h2><p class="small muted">A spread of 20% or more between comparable observations.</p></div><a class="btn secondary sm" href="/admin/price-tracking/matrix">Open matrix</a></div><div class="table-wrap"><table><thead><tr><th>Item</th><th>Reference</th><th>Lowest</th><th>Spread</th></tr></thead><tbody>{#each pagedHighVarianceRows as row}<tr><td><strong>{row.item.item_name}</strong><div class="small muted">{row.item.item_code}</div></td><td>{formatBenchmarkMoney(row.reference, row.currency)}</td><td>{formatBenchmarkMoney(Number(row.lowest.normalized_price), row.currency)}</td><td><StatusBadge value="HIGH_VARIANCE"/><div class="small muted">{row.variancePct.toFixed(1)}% range</div></td></tr>{:else}<tr><td colspan="4"><EmptyState title="No high-variance items" message="More comparable supplier observations are needed before variance can be assessed."/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {highVarianceRows.length ? (highVariancePage - 1) * pageSize + 1 : 0}–{Math.min(highVariancePage * pageSize, highVarianceRows.length)} of {highVarianceRows.length}</span><div><button class="btn secondary sm" disabled={highVariancePage === 1} onclick={() => highVariancePage -= 1}>Previous</button><span>Page {highVariancePage} of {highVariancePageCount}</span><button class="btn secondary sm" disabled={highVariancePage >= highVariancePageCount} onclick={() => highVariancePage += 1}>Next</button></div></div></section>
        </div>
        <section class="card card-pad overview-support"><div class="section-heading"><div><h2 class="card-title">Regional savings opportunities</h2><p class="small muted">Items where the lowest comparable regional price is below the group reference median.</p></div><a class="btn secondary sm" href="/admin/price-tracking/matrix">Compare regions</a></div><div class="table-wrap"><table><thead><tr><th>Item</th><th>Currency</th><th>Reference median</th><th>Lowest price</th><th>Potential gap</th><th>Lowest supplier / region</th></tr></thead><tbody>{#each pagedSavingsRows as row}<tr><td><strong>{row.item.item_name}</strong><div class="small muted">per {row.item.standard_uom}</div></td><td>{row.currency}</td><td>{formatBenchmarkMoney(row.reference, row.currency)}</td><td>{formatBenchmarkMoney(Number(row.lowest.normalized_price), row.currency)}</td><td><strong>{formatBenchmarkMoney(row.potentialSaving, row.currency)}</strong><div class="small muted">{row.savingPct.toFixed(1)}% below median</div></td><td>{row.lowest.supplier_name}<div class="small muted">{row.lowest.supplier_region}</div></td></tr>{:else}<tr><td colspan="6"><EmptyState title="No savings opportunities identified yet"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {savingsRows.length ? (savingsPage - 1) * pageSize + 1 : 0}–{Math.min(savingsPage * pageSize, savingsRows.length)} of {savingsRows.length}</span><div><button class="btn secondary sm" disabled={savingsPage === 1} onclick={() => savingsPage -= 1}>Previous</button><span>Page {savingsPage} of {savingsPageCount}</span><button class="btn secondary sm" disabled={savingsPage >= savingsPageCount} onclick={() => savingsPage += 1}>Next</button></div></div></section>
      {:else if data.section === 'price-tracking/catalogue'}
        <div class="page-head"><div><p class="eyebrow">Price Benchmark</p><h1>Item Catalogue</h1><p class="muted">Manage the standardized items, units, and specifications used for every group comparison.</p></div></div>
        <nav class="price-module-nav" aria-label="Price Benchmark pages">{#each priceLinks as [href, label]}<a class:active={data.section === href.replace('/admin/','')} href={href}>{label}</a>{/each}</nav>
        {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
        <div class="grid-2 catalogue-layout">
          <section class="card card-pad"><div class="section-heading"><div><p class="eyebrow">Catalogue setup</p><h2 class="card-title">Create standardized item</h2><p class="small muted">Define the common measurement basis before prices are captured.</p></div><Tags size={20}/></div>
            {#if ['SYSTEM_ADMIN','PROCUREMENT_MANAGER'].includes(data.admin.role)}<form class="stack" method="POST" action="?/createBenchmarkItem" use:enhance><div class="grid-2"><div class="field"><label for="catalogue_item_code">Item code *</label><input id="catalogue_item_code" name="item_code" placeholder="FOOD-SUG-001" required/></div><div class="field"><label for="catalogue_item_name">Item name *</label><input id="catalogue_item_name" name="item_name" required/></div></div><div class="grid-2"><div class="field"><label for="catalogue_category">Category</label><select id="catalogue_category" name="category"><option value="OTHER">Other</option>{#each businessCategories as [value,label]}<option {value}>{label}</option>{/each}</select></div><div class="field"><label for="catalogue_uom">Standard unit *</label><input id="catalogue_uom" name="standard_uom" placeholder="kg, litre, unit" required/></div></div><div class="field"><label for="catalogue_specification">Specification</label><textarea id="catalogue_specification" name="specification" placeholder="Grade, size, packaging, or acceptable quality"></textarea></div><button class="btn" type="submit"><Plus size={17}/> Create item</button></form>{:else}<div class="alert info">Only procurement managers and system administrators can change the item catalogue.</div>{/if}
          </section>
          <section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Catalogue guidance</h2><p class="small muted">Use one item for one comparable specification.</p></div><Database size={20}/></div><div class="guidance-list"><div><strong>Stable item code</strong><span>Use the same code across every property and supplier quote.</span></div><div><strong>Explicit UOM</strong><span>Define whether the benchmark is per kg, litre, case, box, or individual unit.</span></div><div><strong>Comparable specification</strong><span>Record grade, size, brand, model, or packaging details that affect price.</span></div></div></section>
        </div>
        <section class="card card-pad catalogue-list"><div class="section-heading"><div><h2 class="card-title">Active items</h2><p class="small muted">Historical observations remain preserved when an item is retired.</p></div><span class="badge active">{benchmarkItems.length} items</span></div><div class="table-wrap"><table><thead><tr><th>Code</th><th>Item</th><th>Category</th><th>Standard unit</th><th>Specification</th><th>Actions</th></tr></thead><tbody>{#each pagedCatalogueItems as item}<tr><td><code>{item.item_code}</code></td><td><strong>{item.item_name}</strong></td><td>{statusLabel(item.category)}</td><td>{item.standard_uom}</td><td>{item.specification || '—'}</td><td>{#if ['SYSTEM_ADMIN','PROCUREMENT_MANAGER'].includes(data.admin.role)}<details><summary class="btn secondary sm"><Pencil size={14}/> Manage</summary><div class="inline-form"><form method="POST" action="?/updateBenchmarkItem" use:enhance><input type="hidden" name="item_id" value={item.id}/><label>Name<input name="item_name" value={item.item_name} required/></label><label>Category<select name="category"><option value="OTHER">Other</option>{#each businessCategories as [value,label]}<option value={value} selected={item.category === value}>{label}</option>{/each}</select></label><label>Standard unit<input name="standard_uom" value={item.standard_uom} required/></label><label>Specification<textarea name="specification">{item.specification || ''}</textarea></label><button class="btn secondary sm" type="submit">Save changes</button></form><form method="POST" action="?/retireBenchmarkItem" use:enhance onsubmit={() => confirm(`Retire ${item.item_name}? Historical prices will be preserved.`)}><input type="hidden" name="item_id" value={item.id}/><button class="btn ghost sm danger-text" type="submit">Retire item</button></form></div></details>{/if}</td></tr>{:else}<tr><td colspan="6"><EmptyState title="No catalogue items yet"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {benchmarkItems.length ? (cataloguePage - 1) * pageSize + 1 : 0}–{Math.min(cataloguePage * pageSize, benchmarkItems.length)} of {benchmarkItems.length}</span><div><button class="btn secondary sm" disabled={cataloguePage === 1} onclick={() => cataloguePage -= 1}>Previous</button><span>Page {cataloguePage} of {cataloguePageCount}</span><button class="btn secondary sm" disabled={cataloguePage >= cataloguePageCount} onclick={() => cataloguePage += 1}>Next</button></div></div></section>
      {:else if data.section === 'price-tracking/enter-price'}
        <section class="card card-pad standalone-form redesigned-price-entry">
          <div class="section-heading"><div><p class="eyebrow">Daily capture</p><h2 class="card-title">Manual standard-unit price</h2><p class="small muted">Choose the hotel, product, supplier, and standard unit price. The hotel location, group average, and cheapest price are calculated automatically.</p></div><TrendingUp size={20}/></div>
          <form class="stack" method="POST" action="?/recordBenchmarkPrice" use:enhance>
            <div class="grid-2 price-entry-row">
              <div class="field"><label for="entry_hotel_name">RTG hotel *</label><select id="entry_hotel_name" name="hotel_name" required><option value="">Select the hotel being represented</option>{#each hotelProperties as [name, location]}<option value={name}>{name}</option>{/each}</select><small>Location is derived from this controlled list.</small></div>
              <div class="field"><label for="entry_item_id_new">Product / catalogue item *</label><SearchableSelect id="entry_item_id_new" name="item_id" options={benchmarkItemOptions} bind:value={entryItemId} placeholder="Type a product name or item code" required onselect={() => entrySupplierId = ''}/><small>Start typing to filter the catalogue. The selected product category determines which registered suppliers are available.</small></div>
            </div>
            <div class="grid-2 price-entry-row">
              <div class="field"><label for="entry_supplier_id_new">Registered supplier</label><select id="entry_supplier_id_new" name="supplier_id" bind:value={entrySupplierId} disabled={!entryItemId || !relevantEntrySuppliers.length}><option value="">{!entryItemId ? 'Select a product first' : relevantEntrySuppliers.length ? 'Type a supplier name instead' : 'No approved suppliers in this category'}</option>{#each relevantEntrySuppliers as supplier}<option value={supplier.id}>{supplier.company_name}</option>{/each}</select>{#if selectedEntryItem}<small>Showing approved suppliers registered in {statusLabel(selectedEntryItem.category)}.</small>{:else}<small>Select a product to filter the supplier list.</small>{/if}</div>
              <div class="field"><label for="entry_supplier_name_new">Or supplier name</label><input id="entry_supplier_name_new" name="supplier_name" placeholder="Used when no registered supplier is selected"/><small>Use this only when the supplier is not yet registered.</small></div>
            </div>
            <div class="grid-3"><div class="field"><label for="entry_amount_new">Standard unit price *</label><input id="entry_amount_new" name="standard_unit_price" type="number" min="0.01" step="0.000001" required placeholder="e.g. 12.50"/></div><div class="field"><label for="entry_currency_new">Currency *</label><select id="entry_currency_new" name="currency"><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div><div class="field"><label for="entry_quote_date_new">Observation date *</label><input id="entry_quote_date_new" name="quote_date" type="date" value={new Date().toISOString().slice(0,10)} required/></div></div>
            <div class="grid-2"><div class="field"><label for="entry_valid_until_new">Valid until</label><input id="entry_valid_until_new" name="valid_until" type="date"/></div><div class="checkbox-row"><label><input type="checkbox" name="tax_included"/> Tax included</label><label><input type="checkbox" name="delivery_included"/> Delivery included</label></div></div>
            <div class="field"><label for="entry_notes_new">Reference / notes</label><textarea id="entry_notes_new" name="notes" placeholder="Brand, grade, or quote reference"></textarea></div>
            <button class="btn" type="submit" disabled={!benchmarkItems.length}><Plus size={17}/> Record standard-unit price</button>
          </form>
        </section>
        <div class="page-head"><div><p class="eyebrow">Price Benchmark</p><h1>Enter Price</h1><p class="muted">Capture one standardized supplier price observation for the group benchmark.</p></div></div>
        <nav class="price-module-nav" aria-label="Price Benchmark pages">{#each priceLinks as [href, label]}<a class:active={data.section === href.replace('/admin/','')} href={href}>{label}</a>{/each}</nav>
        {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
        <section class="card card-pad standalone-form"><div class="section-heading"><div><h2 class="card-title">Manual price entry</h2><p class="small muted">The normalized price is calculated as quoted amount ÷ quoted quantity ÷ conversion factor.</p></div><TrendingUp size={20}/></div><form class="stack" method="POST" action="?/recordBenchmarkPrice" use:enhance><div class="field"><label for="entry_item_id">Standardized item *</label><select id="entry_item_id" name="item_id" required><option value="">Select an item</option>{#each benchmarkItems as item}<option value={item.id}>{item.item_code} · {item.item_name} (per {item.standard_uom})</option>{/each}</select></div><div class="grid-2"><div class="field"><label for="entry_supplier_id">Registered supplier</label><select id="entry_supplier_id" name="supplier_id"><option value="">Not linked / manual supplier</option>{#each benchmarkSuppliers as supplier}<option value={supplier.id}>{supplier.company_name}</option>{/each}</select></div><div class="field"><label for="entry_supplier_name">Supplier name *</label><input id="entry_supplier_name" name="supplier_name" required/></div></div><div class="grid-2"><div class="field"><label for="entry_supplier_region">Supplier region *</label><input id="entry_supplier_region" name="supplier_region" placeholder="Harare" required/></div><div class="field"><label for="entry_destination_property">Destination property</label><select id="entry_destination_property" name="destination_property"><option value="">Group / not specified</option><option>RTH</option><option>KHCC</option><option>BRH</option><option>VFRH</option><option>AZRL</option><option>NAH</option><option>MRC</option></select></div></div><div class="grid-3"><div class="field"><label for="entry_amount">Quoted amount *</label><input id="entry_amount" name="quoted_amount" type="number" min="0.01" step="0.000001" required/></div><div class="field"><label for="entry_quantity">Quoted quantity *</label><input id="entry_quantity" name="quoted_quantity" type="number" min="0.000001" step="0.000001" value="1" required/></div><div class="field"><label for="entry_uom">Quoted unit *</label><input id="entry_uom" name="quoted_uom" placeholder="case, box, kg" required/></div></div><div class="grid-3"><div class="field"><label for="entry_factor">Standard units per quoted unit</label><input id="entry_factor" name="conversion_factor" type="number" min="0.000001" step="0.000001" value="1" required/><small>Example: 24 individual units per case.</small></div><div class="field"><label for="entry_currency">Currency *</label><select id="entry_currency" name="currency"><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div><div class="field"><label for="entry_quote_date">Quote date *</label><input id="entry_quote_date" name="quote_date" type="date" value={new Date().toISOString().slice(0,10)} required/></div></div><div class="grid-2"><div class="field"><label for="entry_valid_until">Valid until</label><input id="entry_valid_until" name="valid_until" type="date"/></div><div class="checkbox-row"><label><input type="checkbox" name="tax_included"/> Tax included</label><label><input type="checkbox" name="delivery_included"/> Delivery included</label></div></div><div class="field"><label for="entry_notes">Quotation reference / notes</label><textarea id="entry_notes" name="notes" placeholder="Brand, grade, delivery terms, or quote reference"></textarea></div><button class="btn" type="submit" disabled={!benchmarkItems.length}><Plus size={17}/> Record price observation</button></form></section>
      {:else if data.section === 'price-tracking/upload'}
        <section class="card card-pad smart-upload-card"><div class="section-heading"><div><p class="eyebrow">Automatic line capture</p><h2 class="card-title">Upload a CSV quotation</h2><p class="small muted">The system matches catalogue codes or names and reads the unit price, then stages every line for review before publishing.</p></div><Upload size={20}/></div><form class="quotation-upload-form smart-quotation-upload" method="POST" action="?/uploadBenchmarkQuotation" use:enhance enctype="multipart/form-data"><div class="field"><label for="smart_quote_file">Quotation CSV/TSV *</label><input id="smart_quote_file" name="quote_file" type="file" accept=".csv,.tsv,text/csv" required/><small>Required columns: <code>item_code</code> (or item/product) and <code>unit_price</code> (or price). Optional: supplier, currency, quote_date, quantity, unit.</small></div><div class="grid-2"><div class="field"><label for="quote_hotel_name">RTG hotel represented *</label><select id="quote_hotel_name" name="quote_hotel_name" required><option value="">Select a hotel</option>{#each hotelProperties as [name, location]}<option value={name}>{name}</option>{/each}</select></div><div class="field"><label for="quote_supplier_id">Registered supplier</label><select id="quote_supplier_id" name="quote_supplier_id"><option value="">Type a supplier name instead</option>{#each benchmarkSuppliers as supplier}<option value={supplier.id}>{supplier.company_name}</option>{/each}</select></div></div><div class="grid-3"><div class="field"><label for="quote_supplier_name">Or supplier name</label><input id="quote_supplier_name" name="quote_supplier_name" placeholder="Used when CSV has no supplier column"/></div><div class="field"><label for="quote_currency">Default currency</label><select id="quote_currency" name="quote_currency"><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div><div class="field"><label for="quote_date">Default quote date</label><input id="quote_date" name="quote_date" type="date" value={new Date().toISOString().slice(0,10)} required/></div></div><button class="btn" type="submit"><Upload size={17}/> Extract prices and stage quotation</button></form></section>
        <div class="page-head"><div><p class="eyebrow">Price Benchmark</p><h1>Upload Quotation</h1><p class="muted">Store the supplier quotation, review its line items, validate the data, and publish the clean rows into the benchmark.</p></div></div>
        <nav class="price-module-nav" aria-label="Price Benchmark pages">{#each priceLinks as [href, label]}<a class:active={data.section === href.replace('/admin/','')} href={href}>{label}</a>{/each}</nav>
        {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <form class="card card-pad quotation-upload-form" method="POST" action="?/uploadBenchmarkQuotation" use:enhance enctype="multipart/form-data"><div class="section-heading"><div><h2 class="card-title">Quotation document and line items</h2><p class="small muted">Uploads are staged as review batches. Invalid or duplicate lines cannot be published.</p></div><Upload size={20}/></div><div class="field"><label for="quote_file">Quotation document *</label><input id="quote_file" name="quote_file" type="file" accept=".pdf,.csv,.xls,.xlsx,.jpg,.jpeg,.png,application/pdf,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required/><small>PDF, CSV, Excel, JPG, or PNG up to 20 MB.</small></div><div class="upload-lines-heading"><h3>Line items</h3><button class="btn secondary sm" type="button" onclick={() => uploadLineCount += 1}><Plus size={14}/> Add line</button></div><div class="upload-lines">{#each Array.from({ length: uploadLineCount }) as _, index}<article class="upload-line"><div class="line-number">{index + 1}</div><div class="line-fields"><div class="grid-3"><div class="field"><label>Catalogue item *</label><select name="line_item_id" required><option value="">Select item</option>{#each benchmarkItems as item}<option value={item.id}>{item.item_code} · {item.item_name}</option>{/each}</select></div><div class="field"><label>Supplier name *</label><input name="line_supplier_name" required/></div><div class="field"><label>Supplier region *</label><input name="line_supplier_region" placeholder="Harare" required/></div></div><div class="grid-4"><div class="field"><label>Amount *</label><input name="line_quoted_amount" type="number" min="0.01" step="0.000001" required/></div><div class="field"><label>Quantity *</label><input name="line_quoted_quantity" type="number" min="0.000001" step="0.000001" value="1" required/></div><div class="field"><label>Quoted unit *</label><input name="line_quoted_uom" placeholder="case, kg" required/></div><div class="field"><label>Units per quoted unit</label><input name="line_conversion_factor" type="number" min="0.000001" step="0.000001" value="1" required/></div></div><div class="grid-4"><div class="field"><label>Currency</label><select name="line_currency"><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div><div class="field"><label>Quote date</label><input name="line_quote_date" type="date" value={new Date().toISOString().slice(0,10)} required/></div><div class="field"><label>Valid until</label><input name="line_valid_until" type="date"/></div><div class="field"><label>Destination property</label><select name="line_destination_property"><option value="">Group</option><option>RTH</option><option>KHCC</option><option>BRH</option><option>VFRH</option><option>AZRL</option><option>NAH</option><option>MRC</option></select></div></div><div class="grid-3"><div class="field"><label>Item reference / raw name</label><input name="line_item_name" placeholder="Optional source line description"/></div><div class="field"><label>Tax treatment</label><select name="line_tax_included"><option value="false">Tax excluded</option><option value="true">Tax included</option></select></div><div class="field"><label>Delivery treatment</label><select name="line_delivery_included"><option value="false">Delivery excluded</option><option value="true">Delivery included</option></select></div></div></div></article>{/each}</div><button class="btn" type="submit"><Upload size={17}/> Upload and validate quotation</button></form>
        <section class="card card-pad upload-batches"><div class="section-heading"><div><h2 class="card-title">Recent upload batches</h2><p class="small muted">Open the review queue to resolve validation issues and publish approved batches.</p></div><a class="btn secondary sm" href="/admin/price-tracking/review">Review queue <ArrowRight size={14}/></a></div><div class="table-wrap"><table><thead><tr><th>Uploaded</th><th>Document</th><th>Size</th><th>Status</th><th></th></tr></thead><tbody>{#each pagedUploadBatches as batch}<tr><td>{formatDateTime(batch.uploaded_at)}</td><td><strong>{batch.file_name}</strong></td><td>{(batch.file_size / 1024).toFixed(0)} KB</td><td><StatusBadge value={batch.status}/></td><td><a class="btn secondary sm" href="/admin/price-tracking/review">Review</a></td></tr>{:else}<tr><td colspan="5"><EmptyState title="No quotation uploads yet"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {benchmarkBatches.length ? (uploadBatchPage - 1) * pageSize + 1 : 0}–{Math.min(uploadBatchPage * pageSize, benchmarkBatches.length)} of {benchmarkBatches.length}</span><div><button class="btn secondary sm" disabled={uploadBatchPage === 1} onclick={() => uploadBatchPage -= 1}>Previous</button><span>Page {uploadBatchPage} of {uploadBatchPageCount}</span><button class="btn secondary sm" disabled={uploadBatchPage >= uploadBatchPageCount} onclick={() => uploadBatchPage += 1}>Next</button></div></div></section>
      {:else if data.section === 'price-tracking/matrix'}
        <div class="page-head"><div><p class="eyebrow">Price Benchmark</p><h1>Comparison Matrix</h1><p class="muted">Compare the lowest normalized price for every product across the RTG hotels and identify the cheapest hotel.</p></div></div>
        <nav class="price-module-nav" aria-label="Price Benchmark pages">{#each priceLinks as [href, label]}<a class:active={data.section === href.replace('/admin/','')} href={href}>{label}</a>{/each}</nav>
        <section class="card card-pad matrix-workspace"><div class="benchmark-filters"><div class="field"><label for="matrix_search_new">Search product or supplier</label><input id="matrix_search_new" bind:value={benchmarkSearch} placeholder="Product, code, supplier"/></div><div class="field"><label for="matrix_currency_new">Currency</label><select id="matrix_currency_new" bind:value={benchmarkCurrency}><option value="ALL">All currencies</option><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div><div class="field"><label for="matrix_region_new">Supplier region</label><select id="matrix_region_new" bind:value={benchmarkRegion}><option value="ALL">All regions</option>{#each benchmarkRegions as region}<option value={region}>{region}</option>{/each}</select></div></div><div class="matrix-toolbar"><p class="small muted">Each row compares the lowest recorded normalized price at every RTG hotel. The final column identifies the cheapest hotel for that product.</p></div><div class="matrix-summary"><span><strong>{matrixRows.length}</strong> product lines</span><span><strong>{matrixHotelColumns.length}</strong> RTG hotels</span><span>Green cells show the lowest available hotel price</span></div><div class="table-wrap matrix-table-wrap"><table class="hotel-comparison-table"><thead><tr><th>Product / item</th>{#each matrixHotelColumns as hotel}<th title={hotel.name}>{hotel.code}<small>{hotel.location}</small></th>{/each}<th class="cheapest-column">Cheapest hotel</th></tr></thead><tbody>{#each pagedBenchmarkComparisonRows as row}<tr><td class="matrix-item-cell"><strong>{row.item.item_name}</strong><div class="small muted">{row.item.item_code} &middot; per {row.item.standard_uom}</div><span class="matrix-currency">{row.currency}</span></td>{#each matrixHotelColumns as hotel}{@const cell = row.cells[hotel.name]}<td class:matrix-lowest={cell && row.cheapest === cell}>{#if cell}<strong>{formatBenchmarkMoney(Number(cell.normalized_price), row.currency)}</strong>{:else}<span class="matrix-missing">-</span>{/if}</td>{/each}<td class="cheapest-column">{#if row.cheapest}<strong class="cheapest-price">{formatBenchmarkMoney(Number(row.cheapest.normalized_price), row.currency)}</strong><div class="cheapest-hotel">{row.cheapestHotel}</div><div class="small muted">{row.cheapest.supplier_name}</div>{:else}<span class="matrix-missing">No price recorded</span>{/if}</td></tr>{:else}<tr><td colspan={matrixHotelColumns.length + 2}><EmptyState title="No matrix data yet" message="Record hotel prices for catalogue items to populate the comparison matrix."/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {matrixRows.length ? (benchmarkComparisonPage - 1) * pageSize + 1 : 0}–{Math.min(benchmarkComparisonPage * pageSize, matrixRows.length)} of {matrixRows.length}</span><div><button class="btn secondary sm" disabled={benchmarkComparisonPage === 1} onclick={() => benchmarkComparisonPage -= 1}>Previous</button><span>Page {benchmarkComparisonPage} of {benchmarkComparisonPageCount}</span><button class="btn secondary sm" disabled={benchmarkComparisonPage >= benchmarkComparisonPageCount} onclick={() => benchmarkComparisonPage += 1}>Next</button></div></div></section>
        {#if false}
        <section class="card card-pad matrix-workspace"><div class="benchmark-filters"><div class="field"><label for="matrix_search">Search item or supplier</label><input id="matrix_search" bind:value={benchmarkSearch} placeholder="Item, code, supplier"/></div><div class="field"><label for="matrix_currency">Currency</label><select id="matrix_currency" bind:value={benchmarkCurrency}><option value="ALL">All currencies</option><option value="USD">USD</option><option value="ZIG">ZiG</option><option value="ZAR">ZAR</option></select></div><div class="field"><label for="matrix_region">Supplier region</label><select id="matrix_region" bind:value={benchmarkRegion}><option value="ALL">All regions</option>{#each benchmarkRegions as region}<option value={region}>{region}</option>{/each}</select></div></div><div class="matrix-toolbar"><p class="small muted">Lowest cell per row is highlighted. Values are normalized to the catalogue unit and are only compared within the same currency.</p><div class="mini-toggle"><button class:active={matrixDimension === 'SUPPLIER'} onclick={() => matrixDimension = 'SUPPLIER'}>Suppliers</button><button class:active={matrixDimension === 'REGION'} onclick={() => matrixDimension = 'REGION'}>Regions</button></div></div><div class="table-wrap"><table class="matrix-table"><thead><tr><th>Item</th><th>Currency</th>{#each matrixColumns as column}<th>{column}</th>{:else}<th>Comparison columns</th>{/each}</tr></thead><tbody>{#each matrixRows as row}{@const values = matrixColumns.map((column) => Number(row.cells[column]?.normalized_price)).filter((value) => Number.isFinite(value))}{@const lowestValue = values.length ? Math.min(...values) : 0}<tr><td><strong>{row.item.item_name}</strong><div class="small muted">{row.item.item_code} · per {row.item.standard_uom}</div></td><td>{row.currency}</td>{#each matrixColumns as column}{#if row.cells[column]}{@const cell = row.cells[column]}<td class:matrix-lowest={Number(cell.normalized_price) === lowestValue}><strong>{formatBenchmarkMoney(Number(cell.normalized_price), row.currency)}</strong><div class="small muted">{cell.supplier_name} · {cell.supplier_region}</div>{#if Number(cell.normalized_price) > lowestValue}<span class="variance-indicator">+{(((Number(cell.normalized_price) - lowestValue) / lowestValue) * 100).toFixed(1)}%</span>{:else}<span class="lowest-indicator">Lowest</span>{/if}</td>{:else}<td class="muted">—</td>{/if}{/each}</tr>{:else}<tr><td colspan={Math.max(3, matrixColumns.length + 2)}><EmptyState title="No matrix data yet" message="Record comparable prices from more than one supplier or region to populate the matrix."/></td></tr>{/each}</tbody></table></div></section>
        {/if}
      {:else if data.section === 'price-tracking/history'}
        <div class="page-head"><div><p class="eyebrow">Price Benchmark</p><h1>Item History</h1><p class="muted">Use this audit ledger to trace every recorded price back to its hotel, supplier, date, terms, and source quotation.</p></div></div>
        <nav class="price-module-nav" aria-label="Price Benchmark pages">{#each priceLinks as [href, label]}<a class:active={data.section === href.replace('/admin/','')} href={href}>{label}</a>{/each}</nav>
        <section class="card card-pad history-workspace"><div class="field history-selector"><label for="history_item">Item</label><select id="history_item" bind:value={historyItemId}><option value="">All benchmark items</option>{#each benchmarkItems as item}<option value={item.id}>{item.item_code} · {item.item_name}</option>{/each}</select></div>{#if historyRows.length}<div class="history-chart"><div class="history-bars">{#each historyRows as row}<div class="history-bar-column" title={`${row.supplier_name} · ${formatBenchmarkMoney(Number(row.normalized_price), row.currency)}`}><i style={`height:${Math.max(5, Number(row.normalized_price) / historyMaxPrice * 100)}%`}></i><small>{formatDate(row.quote_date)}</small></div>{/each}</div></div>{/if}<div class="table-wrap"><table><thead><tr><th>Date</th><th>Item</th><th>Supplier</th><th>Region</th><th>Normalized price</th><th>Quote terms</th><th>Document</th></tr></thead><tbody>{#each historyRows as row}<tr><td>{formatDate(row.quote_date)}</td><td><strong>{row.price_benchmark_items?.item_name}</strong><div class="small muted">{row.price_benchmark_items?.item_code}</div></td><td>{row.supplier_name}</td><td>{row.supplier_region}</td><td><strong>{formatBenchmarkMoney(Number(row.normalized_price), row.currency)}</strong> / {row.standard_uom_snapshot}</td><td>{row.tax_included ? 'Tax included' : 'Tax excluded'} · {row.delivery_included ? 'Delivery included' : 'Delivery excluded'}</td><td>{#if row.source_batch_id}<a class="btn secondary sm" href={`/admin/price-tracking/quote/${row.source_batch_id}`}><FileText size={14}/> {row.source_file_name || 'Open quote'}</a>{:else}<span class="small muted">Manual entry</span>{/if}</td></tr>{:else}<tr><td colspan="7"><EmptyState title="No price history yet"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact history-pagination"><span>Showing {historyAllRows.length ? (historyTablePage - 1) * pageSize + 1 : 0}–{Math.min(historyTablePage * pageSize, historyAllRows.length)} of {historyAllRows.length}</span><div><button class="btn secondary sm" disabled={historyTablePage === 1} onclick={() => historyTablePage -= 1}>Previous</button><span>Page {historyTablePage} of {historyTablePageCount}</span><button class="btn secondary sm" disabled={historyTablePage >= historyTablePageCount} onclick={() => historyTablePage += 1}>Next</button></div></div></section>
      {:else if data.section === 'price-tracking/review'}
        <div class="page-head"><div><p class="eyebrow">Price Benchmark</p><h1>Review Queue</h1><p class="muted">Use this quality-control workspace to validate uploaded quotation lines before they become active prices, and to investigate duplicates or outliers.</p></div></div>
        <nav class="price-module-nav" aria-label="Price Benchmark pages">{#each priceLinks as [href, label]}<a class:active={data.section === href.replace('/admin/','')} href={href}>{label}</a>{/each}</nav>
        <div class="grid-4 review-stats"><article class="card stat"><Tags/><strong>{duplicateBenchmarkItems.length}</strong><span>Duplicate groups</span><small>Catalogue names requiring review</small></article><article class="card stat"><AlertTriangle/><strong>{invalidUploadLines.length}</strong><span>Invalid lines</span><small>Blocked from publication</small></article><article class="card stat"><TrendingUp/><strong>{outlierBenchmarkObservations.length}</strong><span>Suspicious outliers</span><small>Published observations flagged</small></article><article class="card stat"><Upload/><strong>{reviewBatches.length}</strong><span>Unapproved uploads</span><small>Batches awaiting publication</small></article></div>
        <div class="grid-2 review-grid"><section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Unapproved quotation batches</h2><p class="small muted">Only valid and non-duplicate lines can be published.</p></div></div><div class="table-wrap"><table><thead><tr><th>Document</th><th>Uploaded</th><th>Lines</th><th>Action</th></tr></thead><tbody>{#each pagedReviewBatches as batch}{@const lineStats = uploadLineStats.get(batch.id) || { total: 0, blocked: 0 }}<tr><td><strong>{batch.file_name}</strong><div class="small muted">{batch.content_type}</div></td><td>{formatDateTime(batch.uploaded_at)}</td><td>{lineStats.total}<div class="small muted">{lineStats.blocked} blocked</div></td><td>{#if ['SYSTEM_ADMIN','PROCUREMENT_MANAGER'].includes(data.admin.role)}<form method="POST" action="?/publishBenchmarkBatch" use:enhance><input type="hidden" name="batch_id" value={batch.id}/><button class="btn sm" type="submit">Publish batch</button></form>{:else}<span class="small muted">Manager approval required</span>{/if}</td></tr>{:else}<tr><td colspan="4"><EmptyState title="No quotation batches awaiting review"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {reviewBatches.length ? (reviewBatchPage - 1) * pageSize + 1 : 0}–{Math.min(reviewBatchPage * pageSize, reviewBatches.length)} of {reviewBatches.length}</span><div><button class="btn secondary sm" disabled={reviewBatchPage === 1} onclick={() => reviewBatchPage -= 1}>Previous</button><span>Page {reviewBatchPage} of {reviewBatchPageCount}</span><button class="btn secondary sm" disabled={reviewBatchPage >= reviewBatchPageCount} onclick={() => reviewBatchPage += 1}>Next</button></div></div></section><section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Invalid and duplicate lines</h2><p class="small muted">These rows must be corrected and uploaded again before publication.</p></div></div><div class="table-wrap"><table><thead><tr><th>Batch</th><th>Line</th><th>Item</th><th>Status</th><th>Reason</th></tr></thead><tbody>{#each pagedInvalidUploadLines as line}<tr><td>{batchById.get(line.batch_id)?.file_name || 'Quotation'}</td><td>{line.line_number}</td><td>{line.price_benchmark_items?.item_name || line.raw_item_name || 'Unmapped item'}</td><td><StatusBadge value={line.validation_status}/></td><td>{(line.validation_messages || []).join(' ')}</td></tr>{:else}<tr><td colspan="5"><EmptyState title="No blocked lines"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {invalidUploadLines.length ? (invalidLinePage - 1) * pageSize + 1 : 0}–{Math.min(invalidLinePage * pageSize, invalidUploadLines.length)} of {invalidUploadLines.length}</span><div><button class="btn secondary sm" disabled={invalidLinePage === 1} onclick={() => invalidLinePage -= 1}>Previous</button><span>Page {invalidLinePage} of {invalidLinePageCount}</span><button class="btn secondary sm" disabled={invalidLinePage >= invalidLinePageCount} onclick={() => invalidLinePage += 1}>Next</button></div></div></section></div>
        <div class="grid-2 review-grid"><section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Duplicate catalogue items</h2><p class="small muted">Similar names may represent the same benchmark item.</p></div></div>{#each duplicateBenchmarkItems as group}<div class="review-group"><strong>{group[0].item_name}</strong>{#each group as item}<span>{item.item_code} · {item.item_name} · per {item.standard_uom}</span>{/each}</div>{:else}<EmptyState title="No duplicate item groups detected"/>{/each}</section><section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Suspicious price outliers</h2><p class="small muted">Outliers are retained for visibility but should be checked against the source quote.</p></div></div><div class="table-wrap"><table><thead><tr><th>Item</th><th>Supplier</th><th>Price</th><th>Reference</th></tr></thead><tbody>{#each pagedOutlierObservations as row}<tr><td>{row.price_benchmark_items?.item_name}</td><td>{row.supplier_name}<div class="small muted">{row.supplier_region}</div></td><td>{formatBenchmarkMoney(Number(row.normalized_price), row.currency)}</td><td>{formatBenchmarkMoney(Number(row.quality_flags?.reference_price), row.currency)}</td></tr>{:else}<tr><td colspan="4"><EmptyState title="No outlier flags recorded"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {outlierBenchmarkObservations.length ? (outlierPage - 1) * pageSize + 1 : 0}–{Math.min(outlierPage * pageSize, outlierBenchmarkObservations.length)} of {outlierBenchmarkObservations.length}</span><div><button class="btn secondary sm" disabled={outlierPage === 1} onclick={() => outlierPage -= 1}>Previous</button><span>Page {outlierPage} of {outlierPageCount}</span><button class="btn secondary sm" disabled={outlierPage >= outlierPageCount} onclick={() => outlierPage += 1}>Next</button></div></div></section></div>
      {:else if data.section === 'sustainability'}
        {@const approved = sustainabilityRows}
        <div class="page-head"><div><p class="eyebrow">ESG supplier insights</p><h1>Sustainability</h1><p class="muted">Evidence coverage, category certifications, ownership inclusion, and approved-supplier sustainability targets.</p></div><button class="btn secondary" onclick={exportSustainability}><Download size={17}/> Export metrics</button></div>
        <div class="card card-pad sustainability-filters"><div class="field"><label for="sustainability_search">Search</label><input id="sustainability_search" bind:value={sustainabilitySearch} placeholder="Company or country"/></div><div class="field"><label for="sustainability_size">Business size</label><div class="sustainability-select-control"><select id="sustainability_size" bind:value={sustainabilitySize}><option value="">All sizes</option><option value="SMALL">Small</option><option value="MEDIUM">Medium</option><option value="LARGE">Large</option></select><ChevronDown size={18} aria-hidden="true"/></div></div><div class="field"><label for="sustainability_ownership">Inclusion view</label><div class="sustainability-select-control"><select id="sustainability_ownership" bind:value={sustainabilityOwnership}><option value="">All approved suppliers</option><option value="WOMEN">Women-owned</option><option value="YOUTH">Youth-owned</option><option value="FARMER">Small-scale farmers</option></select><ChevronDown size={18} aria-hidden="true"/></div></div><div class="field"><label for="sustainability_certification">Certification evidence</label><div class="sustainability-select-control"><select id="sustainability_certification" bind:value={sustainabilityCertification}><option value="">All certifications</option>{#each sustainabilityData.certificationEvidence || [] as certification}<option value={certification.document_type}>{certification.label} · {statusLabel(certification.category)}</option>{/each}</select><ChevronDown size={18} aria-hidden="true"/></div></div></div>
        <div class="grid-4">
          <article class="card stat"><Leaf/><strong>{sustainabilityData.total}</strong><span>Approved base</span><small>{sustainabilityData.farmers} small-scale farmers</small></article>
          <article class="card stat"><Users/><strong>{sustainabilityData.womenOwned}</strong><span>Women-owned</span><small>{sustainabilityData.femaleDirectors} female directors</small></article>
          <article class="card stat"><Users/><strong>{sustainabilityData.youthOwned}</strong><span>Youth-owned</span><small>{sustainabilityData.youthDirectors} directors under 35</small></article>
          <article class="card stat"><Building2/><strong>{sustainabilityData.local}</strong><span>Local suppliers</span><small>{sustainabilityData.directors} directors recorded</small></article>
        </div>
        <div class="grid-4 sustainability-metrics">
          <article class="card stat"><CheckCircle2/><strong>{sustainabilityData.evidenceSuppliers || 0}</strong><span>Suppliers with evidence</span><small>Approved suppliers with sustainability or quality documents</small></article>
          <article class="card stat"><FileText/><strong>{sustainabilityData.evidenceDocuments || 0}</strong><span>Evidence submitted</span><small>{sustainabilityData.verifiedEvidenceDocuments || 0} verified documents</small></article>
          <article class="card stat"><Leaf/><strong>{sustainabilityData.categoryEvidence?.filter((row: any) => row.coverage >= 80).length || 0}</strong><span>Strong category coverage</span><small>Categories at or above 80% verified coverage</small></article>
          <article class="card stat"><AlertTriangle/><strong>{sustainabilityData.categoryEvidence?.reduce((sum: number, row: any) => sum + row.missing, 0) || 0}</strong><span>Evidence gaps</span><small>Approved suppliers without applicable evidence</small></article>
        </div>
        <div class="grid-2 sustainability-evidence-grid">
          <section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Category evidence coverage</h2><p class="small muted">Verified sustainability and quality evidence across approved suppliers.</p></div></div><div class="table-wrap"><table><thead><tr><th>Category</th><th>Suppliers</th><th>Verified</th><th>Coverage</th></tr></thead><tbody>{#each pagedSustainabilityCategories as row}<tr><td><strong>{statusLabel(row.category)}</strong><div class="small muted">{row.label}</div></td><td>{row.total}</td><td>{row.verified}</td><td><strong>{row.coverage}%</strong><div class="progress"><span style={`width:${Math.min(100, row.coverage)}%`}></span></div></td></tr>{:else}<tr><td colspan="4"><EmptyState title="No category evidence data yet"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {sustainabilityCategoryRows.length ? (sustainabilityCategoryPage - 1) * sustainabilityCategoryPageSize + 1 : 0}–{Math.min(sustainabilityCategoryPage * sustainabilityCategoryPageSize, sustainabilityCategoryRows.length)} of {sustainabilityCategoryRows.length}</span><div><button class="btn secondary sm" disabled={sustainabilityCategoryPage === 1} onclick={() => sustainabilityCategoryPage -= 1}>Previous</button><span>Page {sustainabilityCategoryPage} of {sustainabilityCategoryPageCount}</span><button class="btn secondary sm" disabled={sustainabilityCategoryPage >= sustainabilityCategoryPageCount} onclick={() => sustainabilityCategoryPage += 1}>Next</button></div></div></section>
          <section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Certification coverage</h2><p class="small muted">Category-specific evidence from the supplier evaluation criteria.</p></div></div><div class="table-wrap"><table><thead><tr><th>Certification</th><th>Category</th><th>Submitted</th><th>Verified</th></tr></thead><tbody>{#each pagedSustainabilityCertifications as row}<tr><td><strong>{row.label}</strong><div class="small muted">{row.requirement_level === 'FUTURE_SUSTAINABILITY' ? 'Voluntary sustainability' : row.is_mandatory ? 'Mandatory' : 'Preferred'}</div></td><td>{statusLabel(row.category)}</td><td>{row.submitted}/{row.total}</td><td><strong>{row.verified}</strong> <span class="small muted">({row.coverage}%)</span></td></tr>{:else}<tr><td colspan="4"><EmptyState title="No category certifications configured"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {sustainabilityCertificationRows.length ? (sustainabilityCertificationPage - 1) * sustainabilityCertificationPageSize + 1 : 0}–{Math.min(sustainabilityCertificationPage * sustainabilityCertificationPageSize, sustainabilityCertificationRows.length)} of {sustainabilityCertificationRows.length}</span><div><button class="btn secondary sm" disabled={sustainabilityCertificationPage === 1} onclick={() => sustainabilityCertificationPage -= 1}>Previous</button><span>Page {sustainabilityCertificationPage} of {sustainabilityCertificationPageCount}</span><button class="btn secondary sm" disabled={sustainabilityCertificationPage >= sustainabilityCertificationPageCount} onclick={() => sustainabilityCertificationPage += 1}>Next</button></div></div></section>
        </div>
        {#if sustainabilityCertification}<section class="card card-pad sustainability-detail"><div class="section-heading"><div><h2 class="card-title">Supplier evidence register</h2><p class="small muted">Approved suppliers that submitted the selected certification.</p></div></div><div class="table-wrap"><table><thead><tr><th>Supplier</th><th>Country</th><th>Evidence</th><th>Verification</th></tr></thead><tbody>{#each (sustainabilityData.suppliers || []).filter((supplier: any) => supplier.documents?.some((document: any) => document.document_type === sustainabilityCertification)) as supplier}<tr><td><strong>{supplier.company_name}</strong><div class="small muted">{statusLabel(supplier.business_category)}</div></td><td>{supplier.country || '—'}</td><td>{supplier.documents.filter((document: any) => document.document_type === sustainabilityCertification).map((document: any) => document.file_name || document.document_type).join(', ')}</td><td>{supplier.documents.some((document: any) => document.document_type === sustainabilityCertification && document.verification_status === 'VERIFIED') ? 'Verified' : 'Pending review'}</td></tr>{:else}<tr><td colspan="4"><EmptyState title="No approved suppliers have submitted this certification"/></td></tr>{/each}</tbody></table></div></section>{/if}
        <div class="card table-wrap" style="margin-top:18px"><table><thead><tr><th>Supplier</th><th>Business size</th><th>Women owned</th><th>Youth owned</th><th>Local</th></tr></thead><tbody>
          {#each approved.slice((listPage - 1) * pageSize, listPage * pageSize) as supplier}<tr><td><strong>{supplier.company_name}</strong><div class="small muted">{statusLabel(supplier.business_category)} · {supplier.country || '—'}</div></td><td>{supplier.business_size || 'Not classified'}<div class="small muted">{supplier.employee_count ?? '—'} employees</div></td><td>{supplier.women_owned ? 'Yes' : 'No'}<div class="small muted">{supplier.female_directors}/{supplier.director_count} directors</div></td><td>{supplier.youth_owned ? 'Yes' : 'No'}<div class="small muted">{supplier.youth_directors}/{supplier.director_count} directors</div></td><td>{supplier.country === 'Zimbabwe' ? 'Yes' : 'No'}</td></tr>{:else}<tr><td colspan="5"><EmptyState title="No approved suppliers"/></td></tr>{/each}
        </tbody></table></div><div class="table-pagination"><span>Showing {approved.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, approved.length)} of {approved.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {Math.max(1, Math.ceil(approved.length / pageSize))}</span><button class="btn secondary sm" disabled={listPage >= Math.max(1, Math.ceil(approved.length / pageSize))} onclick={() => listPage += 1}>Next</button></div></div>
      {:else}
        <div class="page-head"><h1>{title}</h1></div>
      {/if}
    </div>
  </div>
</AdminShell>

<style>
  .bar{height:7px;background:#edf1f4;border-radius:99px;overflow:hidden;margin-top:6px}.bar i{display:block;height:100%;background:var(--blue-2);border-radius:inherit}
  .dashboard-visuals{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:18px}.visual-card{min-height:285px}.trend-card{grid-column:span 2}.trend-chart{height:170px;display:flex;align-items:end;gap:clamp(9px,2.5vw,24px);padding:22px 5px 0;border-bottom:1px solid var(--line)}.trend-column{flex:1;min-width:0;display:grid;gap:5px;text-align:center}.trend-column strong{font-size:.75rem}.trend-column small{font-size:.68rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.trend-bars{height:125px;display:flex;align-items:end;justify-content:center;gap:4px}.trend-bars i{display:block;width:13px;min-height:4px;border-radius:4px 4px 0 0}.registration-bar{background:var(--gold)}.approval-bar{background:var(--blue)}.legend{display:flex;gap:16px;margin-top:12px;color:var(--muted);font-size:.75rem}.legend span{display:inline-flex;align-items:center;gap:6px}.legend i{width:9px;height:9px;border-radius:50%;display:inline-block}.registration-dot{background:var(--gold)}.approval-dot{background:var(--blue)}.metric-list,.location-list{display:grid;gap:14px;margin-top:24px}.metric-track{height:8px;background:#eee9e1;border-radius:99px;overflow:hidden;margin-top:6px}.metric-track i{display:block;height:100%;background:var(--blue-2);border-radius:inherit}.location-list div{padding:9px 0;border-bottom:1px solid var(--line)}.location-list div:last-child{border-bottom:0}.expiry-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:23px}.expiry-grid div{display:grid;gap:3px;padding:12px 8px;border-radius:9px;background:#f7f2e9;text-align:center}.expiry-grid strong{font:800 1.45rem 'Manrope';color:var(--navy)}.expiry-grid span{font-size:.68rem;color:var(--muted)}.review-time{display:flex;align-items:center;gap:8px;margin-top:20px;padding-top:15px;border-top:1px solid var(--line);color:var(--muted);font-size:.82rem}.review-time strong{margin-left:auto;color:var(--navy)}
  .benchmark-stats{margin:18px 0}.benchmark-entry-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:18px}.benchmark-entry-grid .card{min-width:0}.benchmark-workspace{margin-top:18px}.benchmark-workspace .section-heading{align-items:center}.benchmark-filters{display:grid;grid-template-columns:2fr 1fr 1fr;gap:14px;margin:18px 0}.benchmark-filters .field{min-width:0}.checkbox-row{display:flex;align-items:center;gap:14px;align-self:end;padding:9px 0;font-size:.78rem;color:var(--muted)}.checkbox-row label{display:flex;align-items:center;gap:6px;white-space:nowrap}.benchmark-workspace table{min-width:1050px}.benchmark-workspace .table-wrap{overflow-x:auto}.benchmark-workspace .small{max-width:280px}.benchmark-entry-grid textarea{min-height:72px}.benchmark-entry-grid .stack{gap:14px}
  .trend-toggle{display:inline-flex;gap:3px;padding:3px;border:1px solid var(--line);border-radius:9px;background:#f8f5ef}.trend-toggle button{border:0;border-radius:6px;padding:7px 12px;background:transparent;color:var(--muted);cursor:pointer;font-size:.76rem;font-weight:800}.trend-toggle button.active{background:var(--blue);color:#fff}
  .mini-toggle{display:inline-flex;gap:3px}.mini-toggle button{border:1px solid var(--line);padding:6px 8px;background:#fff;color:var(--muted);font-size:.68rem;cursor:pointer}.mini-toggle button:first-child{border-radius:7px 0 0 7px}.mini-toggle button:last-child{border-radius:0 7px 7px 0}.mini-toggle button.active{background:var(--blue);border-color:var(--blue);color:#fff}.compliance-card{grid-column:span 2}
  .table-pagination{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 16px;border-top:1px solid var(--line);color:var(--muted);font-size:.78rem}.table-pagination>div{display:flex;align-items:center;gap:10px}.table-pagination .btn{white-space:nowrap}
  .expiry-filter{display:flex;align-items:end;gap:18px;margin-bottom:18px}.expiry-filter .field{min-width:240px}.compliance-summary{display:grid;gap:2px;margin-right:auto}.compliance-summary strong{font:800 1.45rem 'Manrope';color:var(--navy)}.compliance-summary span{font-size:.75rem;color:var(--muted)}
  .message-grid{display:grid;grid-template-columns:330px 1fr;gap:18px}.thread-list{max-height:680px;overflow:auto}.thread-list button{width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);padding:15px;background:white;display:grid;gap:4px;cursor:pointer}.thread-list button.active{background:#edf8fc}.thread-list span,.thread-list small{color:var(--muted);font-size:.78rem}.conversation{height:450px;overflow:auto;padding:20px 0;display:flex;flex-direction:column;gap:10px}.conversation article{background:#eef2f5;padding:10px 13px;border-radius:10px;max-width:75%;align-self:flex-start}.conversation article.mine{align-self:flex-end;background:#dff3fb}.conversation p{margin:0}.conversation small{color:var(--muted)}
  .danger-text{color:var(--danger)!important}
  .vendor-action-cell{display:flex;align-items:center;gap:7px;position:relative}.vendor-action-cell details{position:relative}.vendor-action-cell summary{list-style:none}.vendor-action-cell summary::-webkit-details-marker{display:none}.vendor-action-cell details summary{font-size:0;background:var(--blue);color:#fff;border-color:var(--blue)}.vendor-action-cell details summary::after{content:'Manage';font-size:.85rem}.vendor-action-cell:has(details)>a{display:none}.inline-account-actions{position:absolute;right:0;top:42px;z-index:30;width:290px;display:grid;gap:8px;padding:14px;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow)}.inline-account-actions form{display:grid;gap:7px}.inline-account-actions label{display:grid;gap:4px;font-size:.72rem;font-weight:700;color:var(--muted)}.inline-account-actions input{width:100%;padding:8px;border:1px solid var(--line);border-radius:7px}.inline-account-actions form+form{padding-top:8px;border-top:1px solid var(--line)}
  .password-wrap{position:relative}.password-wrap input{width:100%;padding-right:44px}.password-toggle{position:absolute;right:7px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:32px;height:32px;border:0;border-radius:7px;background:transparent;color:#687386;cursor:pointer}.password-toggle:hover{background:#edf3f7;color:var(--blue)}
  .sustainability-metrics{margin-top:18px}.sustainability-evidence-grid{margin-top:18px;gap:18px}.section-heading{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px}.progress{height:6px;min-width:74px;margin-top:5px;border-radius:99px;background:#edf0f2;overflow:hidden}.progress span{display:block;height:100%;border-radius:inherit;background:var(--blue-2)}
  .review-inbox{margin:18px 0;padding:18px 20px}.review-inbox-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}.review-inbox-heading h2{margin:2px 0 3px}.inbox-total{padding:7px 11px;border-radius:99px;background:#f7f2e9;color:var(--blue);font-size:.76rem;font-weight:800;white-space:nowrap}.inbox-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.inbox-tabs button{border:1px solid var(--line);background:#fff;color:var(--muted);border-radius:9px;padding:10px 13px;cursor:pointer;font:600 .78rem 'DM Sans',sans-serif}.inbox-tabs button strong{margin-left:5px;color:var(--navy)}.inbox-tabs button.active{background:var(--blue);border-color:var(--blue);color:#fff}.inbox-tabs button.active strong{color:#fff}
  .report-filters{margin-bottom:18px}.report-filters + .grid-4{margin-top:18px}.report-summary{margin-top:18px;gap:18px}.summary-list{display:grid;gap:11px;margin-top:14px}.summary-list>div{padding:8px 0;border-bottom:1px solid var(--line)}.summary-list>div:last-child{border-bottom:0}.report-size-summary{margin-top:18px}.summary-chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.summary-chips span{display:grid;gap:3px;min-width:110px;padding:12px;border-radius:10px;background:#f4f8fb;color:var(--muted);font-size:.75rem}.summary-chips strong{font-size:1.25rem;color:var(--navy)}.sustainability-filters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin:18px 0}.sustainability-filters + .grid-4{margin-top:18px}
  .category-summary{min-width:0}.category-pagination{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line);font-size:.75rem;color:var(--muted)}
  .modal-backdrop{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:24px;background:rgba(7,35,65,.46)}.report-preview{width:min(980px,100%);max-height:min(820px,calc(100vh - 48px));overflow:auto;padding:24px}.report-preview h2{margin:3px 0 4px}.preview-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:20px 0 12px}.preview-meta span{padding:12px;border:1px solid var(--line);border-radius:9px;background:#f7fafc;color:var(--muted);font-size:.78rem}.preview-meta strong{display:block;color:var(--navy);font-size:1.15rem}.preview-filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}.preview-filters span{padding:6px 9px;border-radius:99px;background:#edf5fa;color:var(--muted);font-size:.74rem}.preview-table{max-height:370px;overflow:auto}.preview-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:18px}
  .price-module-nav{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 18px;padding:5px;border:1px solid var(--line);border-radius:11px;background:#f7fafc}.price-module-nav a{padding:8px 11px;border-radius:7px;color:var(--muted);font-size:.75rem;font-weight:800;text-decoration:none}.price-module-nav a:hover{background:#eaf3f8;color:var(--blue)}.price-module-nav a.active{background:var(--blue);color:#fff}.overview-support-grid,.review-grid{gap:18px;margin-top:18px}.overview-support{margin-top:18px}.catalogue-layout{gap:18px}.catalogue-list{margin-top:18px}.catalogue-list details{position:relative}.catalogue-list summary{display:inline-flex;align-items:center;gap:5px;list-style:none;cursor:pointer}.catalogue-list summary::-webkit-details-marker{display:none}.inline-form{position:absolute;right:0;top:38px;z-index:20;width:310px;display:grid;gap:9px;padding:14px;background:#fff;border:1px solid var(--line);border-radius:11px;box-shadow:var(--shadow)}.inline-form form{display:grid;gap:8px}.inline-form form+form{padding-top:9px;border-top:1px solid var(--line)}.inline-form label{display:grid;gap:4px;font-size:.72rem;font-weight:800;color:var(--muted)}.inline-form input,.inline-form select,.inline-form textarea{width:100%;padding:8px;border:1px solid var(--line);border-radius:7px;font:inherit}.inline-form textarea{min-height:55px}.guidance-list{display:grid;gap:12px}.guidance-list div{display:grid;gap:4px;padding:12px;border:1px solid var(--line);border-radius:9px;background:#fbfcfd}.guidance-list span{font-size:.78rem;color:var(--muted);line-height:1.45}.standalone-form{max-width:1050px}.standalone-form:not(.redesigned-price-entry),.quotation-upload-form:not(.smart-quotation-upload){display:none}.smart-upload-card{max-width:1050px;margin-top:18px}.quotation-upload-form{display:grid;gap:18px}.upload-lines-heading{display:flex;align-items:center;justify-content:space-between}.upload-lines-heading h3{margin:0}.upload-lines{display:grid;gap:12px}.upload-line{display:grid;grid-template-columns:32px 1fr;gap:12px;padding:14px;border:1px solid var(--line);border-radius:10px;background:#fbfcfd}.line-number{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--blue);color:#fff;font-weight:800;font-size:.75rem}.line-fields{display:grid;gap:12px}.quotation-upload-form small{color:var(--muted)}.upload-batches{margin-top:18px}.matrix-workspace{margin-top:18px}.matrix-toolbar{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:12px 0}.matrix-toolbar p{margin:0}.matrix-table{min-width:900px}.matrix-table td,.matrix-table th{vertical-align:top}.matrix-lowest{background:#edfaf2!important;box-shadow:inset 3px 0 0 #2b9a63}.variance-indicator,.lowest-indicator{display:inline-block;margin-top:5px;font-size:.68rem;font-weight:800}.variance-indicator{color:var(--danger)}.lowest-indicator{color:#25824f}.history-workspace{margin-top:18px}.history-selector{max-width:420px;margin-bottom:18px}.history-chart{height:220px;padding:18px 6px 0;border-bottom:1px solid var(--line);overflow-x:auto}.history-bars{height:180px;display:flex;align-items:end;gap:14px;min-width:max-content}.history-bar-column{height:100%;width:42px;display:flex;flex-direction:column;justify-content:end;align-items:center;gap:7px}.history-bar-column i{display:block;width:24px;min-height:5px;border-radius:5px 5px 0 0;background:var(--blue-2)}.history-bar-column small{font-size:.64rem;color:var(--muted);white-space:nowrap;transform:rotate(-35deg);transform-origin:top left}.review-stats{margin:18px 0}.review-group{display:grid;gap:5px;padding:12px 0;border-bottom:1px solid var(--line)}.review-group span{font-size:.76rem;color:var(--muted)}.benchmark-entry-grid>section:nth-child(2),.dashboard-entry-card{display:none}
  .redesigned-price-entry .price-entry-row{align-items:start}.redesigned-price-entry .price-entry-row>.field{align-content:start}.redesigned-price-entry select:disabled{background:#f3f6f8;color:var(--muted);cursor:not-allowed}
  @media(max-width:800px){.message-grid{grid-template-columns:1fr}.conversation{height:350px}.dashboard-visuals{grid-template-columns:1fr}.trend-card,.compliance-card{grid-column:auto}.expiry-grid{grid-template-columns:repeat(2,1fr)}.preview-meta{grid-template-columns:repeat(2,1fr)}.report-preview{padding:18px}.preview-actions{flex-wrap:wrap}.benchmark-entry-grid{grid-template-columns:1fr}.benchmark-filters{grid-template-columns:1fr}.checkbox-row{align-items:flex-start;flex-direction:column}.price-module-nav{overflow-x:auto;flex-wrap:nowrap}.price-module-nav a{white-space:nowrap}.matrix-toolbar{align-items:flex-start;flex-direction:column}.upload-line{grid-template-columns:1fr}.line-number{margin-bottom:-3px}.inline-form{position:fixed;left:18px;right:18px;top:110px;width:auto}}
  .price-line-chart{margin-top:18px}.chart-currency{min-width:145px}.line-chart-wrap{margin-top:12px;overflow-x:auto;border:1px solid var(--line);border-radius:10px;background:linear-gradient(180deg,#fbfdff,#fff)}.line-chart-wrap svg{display:block;width:100%;min-width:720px;height:270px}.chart-grid-line{stroke:#dfe8ee;stroke-width:1}.chart-axis{stroke:#9aabb7;stroke-width:1}.chart-axis-label{fill:#71849a;font-size:10px;font-weight:700}.chart-label{fill:var(--muted);font-size:10px}.chart-empty-label{fill:#8798a8;font-size:12px;font-weight:700}.group-average-line{stroke:#bd7b2c;stroke-width:4.5;stroke-linecap:round;stroke-linejoin:round}.group-average-point{fill:#bd7b2c;stroke:#fff;stroke-width:2}.hotel-line{stroke-width:3;stroke-linecap:round;stroke-linejoin:round;opacity:.95}.hotel-point{stroke:#fff;stroke-width:1.5}.hotel-line-0,.hotel-point-0{stroke:#1d6f9f;fill:#1d6f9f}.hotel-line-1,.hotel-point-1{stroke:#2d9c72;fill:#2d9c72}.hotel-line-2,.hotel-point-2{stroke:#8d5aa7;fill:#8d5aa7}.hotel-line-3,.hotel-point-3{stroke:#d45d4c;fill:#d45d4c}.hotel-line-4,.hotel-point-4{stroke:#4c7aaf;fill:#4c7aaf}.hotel-line-5,.hotel-point-5{stroke:#7c8d38;fill:#7c8d38}.hotel-line-6,.hotel-point-6{stroke:#9b5b45;fill:#9b5b45}.chart-legend{display:flex;flex-wrap:wrap;gap:10px 16px;margin-top:11px;color:var(--muted);font-size:.74rem}.chart-legend span{display:inline-flex;align-items:center;gap:6px}.chart-legend i{display:inline-block;width:18px;height:3px;border-radius:99px}.legend-average{background:#bd7b2c}.legend-hotel-0{background:#1d6f9f}.legend-hotel-1{background:#2d9c72}.legend-hotel-2{background:#8d5aa7}.legend-hotel-3{background:#d45d4c}.legend-hotel-4{background:#4c7aaf}.legend-hotel-5{background:#7c8d38}.legend-hotel-6{background:#9b5b45}.history-workspace .history-chart{display:none}.container:has(.dashboard-price-series),.container:has(.redesigned-price-entry),.container:has(.smart-upload-card),.container:has(.price-line-chart){display:flex;flex-direction:column}.dashboard-price-series,.redesigned-price-entry,.smart-upload-card,.price-line-chart{order:1}
  .price-overview .dashboard-price-series,.price-overview .benchmark-stats,.price-overview .benchmark-entry-grid,.price-overview .benchmark-workspace,.price-overview .overview-support-grid,.price-overview .overview-support{display:none}
  .overview-command-center{display:grid;gap:18px;margin-top:18px}.overview-workspace{padding:24px}.overview-workspace-head{display:flex;align-items:flex-start;justify-content:space-between;gap:28px}.overview-workspace-head h2{margin:3px 0 5px;text-transform:none}.overview-control-grid{display:grid;grid-template-columns:minmax(240px,1.7fr) minmax(130px,.75fr) minmax(110px,.6fr);gap:10px;min-width:min(58%,720px)}.overview-control-grid .field{min-width:0}.overview-control-grid label,.overview-search label{font-size:.68rem;text-transform:uppercase;letter-spacing:.02em;color:#8498b2}.overview-kpi-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.overview-kpi{display:grid;gap:6px;padding:22px 24px;min-height:118px;border-top:3px solid #d9e1eb}.overview-kpi strong{font:800 1.8rem 'Manrope';color:var(--navy)}.overview-kpi-label{color:#8095b0;font-size:.75rem;font-weight:800;text-transform:uppercase;letter-spacing:.025em}.overview-kpi small{color:var(--muted);font-size:.73rem;line-height:1.35}.overview-kpi-alert{border-top-color:#e24a63}.overview-kpi-alert strong{color:#e7003e}.overview-kpi-good{border-top-color:#36bd8b}.overview-kpi-good strong{color:#008f67}.overview-chart-card{padding-bottom:22px}.tracking-chart-heading{align-items:center}.tracking-view-toggle,.tracking-period-toggle{display:inline-flex;padding:3px;border:1px solid var(--line);border-radius:9px;background:#f8f5ef}.tracking-view-toggle button,.tracking-period-toggle button{border:0;border-radius:6px;padding:8px 12px;background:transparent;color:var(--muted);cursor:pointer;font-family:inherit;font-size:.72rem;font-weight:800;white-space:nowrap}.tracking-view-toggle button.active,.tracking-period-toggle button.active{background:var(--blue);color:#fff}.tracking-controls{display:grid;grid-template-columns:minmax(280px,1.7fr) minmax(210px,1.2fr) minmax(100px,.5fr) auto;align-items:end;gap:12px;margin:20px 0 12px}.tracking-controls>.field{min-width:0}.tracking-controls label,.tracking-controls .field-label{display:block;margin-bottom:7px;color:var(--navy);font-size:.72rem;font-weight:800}.tracking-controls select{min-height:52px}.overview-chart-meta{display:flex;align-items:center;flex-wrap:wrap;gap:10px 18px;margin:2px 0 7px;color:var(--muted);font-size:.75rem}.overview-table-card{overflow:hidden}.overview-table-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;padding:24px 26px 18px}.overview-table-head h2{margin:3px 0 4px;text-transform:none}.overview-search{min-width:280px}.overview-table-card table{min-width:920px}.overview-table-card th{color:#879bb6;font-size:.69rem;text-transform:uppercase;letter-spacing:.03em;white-space:nowrap}.overview-table-card td{vertical-align:middle}.overview-table-card td:nth-child(3),.overview-table-card td:nth-child(5){white-space:nowrap}.overview-metric-delta{font-size:.77rem;font-weight:800;white-space:nowrap}.overview-metric-delta.up{color:#d25d44}.overview-metric-delta.down{color:#258b65}.overview-metric-delta.flat{color:#879bb6}.overview-rank{display:inline-grid;place-items:center;min-width:28px;height:24px;padding:0 7px;border-radius:6px;background:#d9f8e9;color:#008a64;font-weight:800}
  .overview-variance.above{color:#d25d44}.overview-variance.lowest{color:#258b65}.overview-variance.flat{color:#258b65}
  .overview-table-actions{display:flex;align-items:flex-end;gap:10px}.overview-report-actions{align-items:flex-end}
  @media(max-width:1050px){.tracking-controls{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:900px){.overview-workspace-head,.tracking-chart-heading{align-items:stretch;flex-direction:column}.overview-control-grid{width:100%;min-width:0}.overview-kpi-grid{grid-template-columns:1fr}.overview-table-head{align-items:stretch;flex-direction:column}.overview-table-actions{flex-direction:column;align-items:stretch}.overview-report-actions{flex-wrap:wrap}.overview-search{min-width:0}}
  @media(max-width:620px){.tracking-controls{grid-template-columns:1fr}.tracking-view-toggle,.tracking-period-toggle{width:100%}.tracking-view-toggle button,.tracking-period-toggle button{flex:1}}
  .vendor-action-cell { min-width: 220px; justify-content: flex-end; gap: 10px; }
  .vendor-action-cell > .small.muted { display: inline-flex; align-items: center; min-height: 36px; padding: 0 11px; border: 1px solid #eadfd2; border-radius: 999px; background: #fbf8f4; color: #8a7a6c; font-size: .76rem; white-space: nowrap; }
  .vendor-action-cell details summary { display: inline-flex; align-items: center; justify-content: center; min-width: 104px; min-height: 38px; padding: 0 15px; border-radius: 9px; letter-spacing: .01em; box-shadow: 0 4px 10px rgba(112, 64, 24, .12); transition: transform .15s ease, box-shadow .15s ease, background .15s ease; }
  .vendor-action-cell details summary:hover { background: #5f351b; box-shadow: 0 6px 14px rgba(112, 64, 24, .18); transform: translateY(-1px); }
  .vendor-action-cell details[open] summary { background: #211d1b; }
  .inline-account-actions { width: 310px; padding: 16px; border-color: #e8ded3; box-shadow: 0 18px 42px rgba(33, 29, 27, .16); }
  @media (max-width: 900px) { .vendor-action-cell { min-width: 180px; justify-content: flex-start; flex-wrap: wrap; } .inline-account-actions { right: auto; left: 0; } }
  .vendor-filters { align-items: end; gap: 20px; padding: 24px 26px; }
  .vendor-filters .field { min-width: 0; display: grid; gap: 9px; }
  .vendor-filters .field > label { margin: 0; color: var(--navy); font-size: .78rem; font-weight: 800; }
  .vendor-search-control,
  .vendor-select-control { position: relative; width: 100%; min-width: 0; }
  .vendor-search-control { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 14px; border: 1px solid #cbd8e3; border-radius: 10px; background: #fff; color: var(--navy); transition: border-color .15s ease, box-shadow .15s ease; }
  .vendor-search-control:focus-within,
  .vendor-select-control:focus-within { border-color: var(--blue); box-shadow: 0 0 0 3px rgba(29, 111, 159, .12); }
  .vendor-search-control :global(svg) { flex: 0 0 auto; color: var(--muted); }
  .vendor-search-control input { flex: 1; min-width: 0; width: 100%; height: 50px; padding: 0; border: 0; outline: 0; background: transparent; box-shadow: none; color: var(--navy); font: inherit; }
  .vendor-search-control input::placeholder { color: #8b8b8b; opacity: 1; }
  .vendor-select-control { border: 1px solid #cbd8e3; border-radius: 10px; background: #fff; transition: border-color .15s ease, box-shadow .15s ease; }
  .vendor-select-control select { width: 100%; min-height: 50px; padding: 0 42px 0 14px; border: 0; outline: 0; appearance: none; -webkit-appearance: none; background: transparent; color: var(--navy); cursor: pointer; font: inherit; }
  .vendor-select-control :global(svg) { position: absolute; top: 50%; right: 14px; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
  @media (max-width: 800px) { .vendor-filters { padding: 20px; } }
  .report-filters { display: grid; grid-template-columns: minmax(190px, 1.5fr) repeat(3, minmax(150px, 1fr)); align-items: end; gap: 18px; padding: 24px 26px; }
  .report-filters .field { min-width: 0; display: grid; gap: 9px; }
  .report-filters .field > label { margin: 0; color: var(--navy); font-size: .78rem; font-weight: 800; }
  .report-filters > .field > input { width: 100%; height: 52px; min-height: 52px; box-sizing: border-box; padding: 0 14px; border: 1px solid #cbd8e3; border-radius: 10px; background: #fff; color: var(--navy); font: inherit; transition: border-color .15s ease, box-shadow .15s ease; }
  .report-filters > .field > input:focus { border-color: var(--blue); outline: 0; box-shadow: 0 0 0 3px rgba(29, 111, 159, .12); }
  .report-select-control { position: relative; width: 100%; min-width: 0; border: 1px solid #cbd8e3; border-radius: 10px; background: #fff; transition: border-color .15s ease, box-shadow .15s ease; }
  .report-filters > .field > input,
  .report-select-control { height: 52px; }
  .report-select-control:focus-within { border-color: var(--blue); box-shadow: 0 0 0 3px rgba(29, 111, 159, .12); }
  .report-select-control select { width: 100%; min-height: 50px; padding: 0 42px 0 14px; border: 0; outline: 0; appearance: none; -webkit-appearance: none; background: transparent; color: var(--navy); cursor: pointer; font: inherit; }
  .report-select-control :global(svg) { position: absolute; top: 50%; right: 14px; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
  @media (max-width: 1000px) { .report-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 600px) { .report-filters { grid-template-columns: 1fr; padding: 20px; } }
  .sustainability-filters { grid-template-columns: repeat(4, minmax(0, 1fr)); align-items: end; gap: 18px; padding: 24px 26px; }
  .sustainability-filters .field { min-width: 0; display: grid; gap: 9px; }
  .sustainability-filters .field > label { margin: 0; color: var(--navy); font-size: .78rem; font-weight: 800; }
  .sustainability-filters > .field > input { width: 100%; height: 52px; min-height: 52px; box-sizing: border-box; padding: 0 14px; border: 1px solid #cbd8e3; border-radius: 10px; background: #fff; color: var(--navy); font: inherit; transition: border-color .15s ease, box-shadow .15s ease; }
  .sustainability-filters > .field > input:focus { border-color: var(--blue); outline: 0; box-shadow: 0 0 0 3px rgba(29, 111, 159, .12); }
  .sustainability-select-control { position: relative; width: 100%; min-width: 0; height: 52px; border: 1px solid #cbd8e3; border-radius: 10px; background: #fff; transition: border-color .15s ease, box-shadow .15s ease; }
  .sustainability-select-control:focus-within { border-color: var(--blue); box-shadow: 0 0 0 3px rgba(29, 111, 159, .12); }
  .sustainability-select-control select { width: 100%; height: 50px; padding: 0 42px 0 14px; border: 0; outline: 0; appearance: none; -webkit-appearance: none; background: transparent; color: var(--navy); cursor: pointer; font: inherit; }
  .sustainability-select-control :global(svg) { position: absolute; top: 50%; right: 14px; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
  @media (max-width: 1100px) { .sustainability-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 600px) { .sustainability-filters { grid-template-columns: 1fr; padding: 20px; } }
  .admin-users-layout { align-items: start; }
  .admin-users-table { overflow: visible; }
  .admin-users-table td:last-child { min-width: 130px; }
  .admin-account-menu { position: relative; }
  .admin-account-menu > button { cursor: pointer; text-align: center; }
  .admin-account-menu > button.active { background: #211d1b; color: #fff; border-color: #211d1b; }
  .admin-account-menu .account-actions { position: absolute; top: calc(100% + 8px); right: 0; z-index: 40; width: min(320px, calc(100vw - 32px)); display: grid; gap: 10px; padding: 16px; border: 1px solid #e8ded3; border-radius: 12px; background: #fff; box-shadow: 0 18px 42px rgba(33, 29, 27, .16); }
  .admin-account-menu .account-actions form { display: grid; gap: 9px; }
  .admin-account-menu .account-actions form + form { padding-top: 10px; border-top: 1px solid var(--line); }
  .admin-account-menu .account-actions label { display: grid; gap: 5px; color: var(--muted); font-size: .72rem; font-weight: 800; }
  .admin-account-menu .account-actions input,
  .admin-account-menu .account-actions select { width: 100%; min-height: 40px; padding: 8px 10px; border: 1px solid #cbd8e3; border-radius: 8px; background: #fff; color: var(--navy); outline: none; }
  .admin-account-menu .account-actions input:focus,
  .admin-account-menu .account-actions select:focus { border-color: var(--blue); box-shadow: 0 0 0 3px rgba(29, 111, 159, .12); }
  .admin-account-menu .account-actions .btn { width: 100%; }
  .admin-account-menu .account-actions .danger-text { justify-content: flex-start; }
  @media (max-width: 980px) { .admin-users-table { overflow-x: auto; } }
  @media (max-width: 680px) { .admin-account-menu .account-actions { position: fixed; top: 110px; right: 16px; left: 16px; width: auto; max-height: calc(100vh - 130px); overflow-y: auto; } }
  .matrix-summary{display:flex;flex-wrap:wrap;gap:10px 22px;margin:14px 0;color:var(--muted);font-size:.76rem}.matrix-summary strong{color:var(--navy);font-size:.9rem}.matrix-table-wrap{overflow:visible}.hotel-comparison-table{width:100%;table-layout:fixed;font-size:.78rem}.hotel-comparison-table th,.hotel-comparison-table td{vertical-align:top;overflow-wrap:anywhere}.hotel-comparison-table th{min-width:0;padding:10px 7px;line-height:1.15}.hotel-comparison-table th:first-child{width:17%;min-width:0}.hotel-comparison-table th:last-child{width:17%;min-width:0}.hotel-comparison-table th small{display:block;margin-top:4px;color:var(--muted);font-size:.61rem;font-weight:600;text-transform:none;letter-spacing:0}.hotel-comparison-table td{min-height:76px;padding:13px 7px}.matrix-item-cell{position:relative}.matrix-item-cell .small{padding-right:0}.matrix-currency{display:inline-flex;margin-top:8px;padding:3px 7px;border-radius:5px;background:#edf3f7;color:var(--blue);font-size:.68rem;font-weight:800}.hotel-comparison-table td strong{display:block}.matrix-missing{color:#a5afb8}.cheapest-column{background:#fbf8f1}.hotel-comparison-table td.cheapest-column{border-left:2px solid var(--gold)}.cheapest-price{color:#257d54}.cheapest-hotel{margin-top:4px;color:var(--navy);font-size:.7rem;font-weight:800;line-height:1.2}
  /* The top property context controls this chart, so its remaining controls use the full row. */
  .tracking-controls { grid-template-columns: minmax(280px, 1.7fr) minmax(130px, .7fr) auto; }
</style>
