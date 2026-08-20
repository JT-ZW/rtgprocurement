import fs from 'node:fs';

const env = Object.fromEntries(fs.readFileSync('.env', 'utf8').split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith('#')).map((line) => {
  const separator = line.indexOf('=');
  const key = line.slice(0, separator).trim();
  const value = line.slice(separator + 1).trim().replace(/^['"]|['"]$/g, '');
  return [key, value];
}));

const baseUrl = env.PUBLIC_SUPABASE_URL;
const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
if (!baseUrl || !serviceRoleKey) throw new Error('PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in .env');

const headers = {
  apikey: serviceRoleKey,
  Authorization: `Bearer ${serviceRoleKey}`,
  'Content-Type': 'application/json'
};

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}/rest/v1/${path}`, { ...options, headers: { ...headers, ...(options.headers || {}) } });
  const body = await response.text();
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path} failed (${response.status}): ${body}`);
  return body ? JSON.parse(body) : null;
}

const demoNote = '[DEMO_PRICE_TRACKING]';
const hotels = [
  ['The Rainbow Towers Hotel (Harare)', 'Harare', 1.00],
  ['New Ambassador Hotel (Harare)', 'Harare', 1.04],
  ['Montclair Resort and Conference Centre (Nyanga)', 'Nyanga', 0.96],
  ['Bulawayo Rainbow Hotel (Bulawayo)', 'Bulawayo', 1.12],
  ['Kadoma Rainbow Hotel (Kadoma)', 'Kadoma', 0.89],
  ["A'Zambezi River Lodge (Vic Falls)", 'Vic Falls', 1.08],
  ['Victoria Falls Rainbow Hotel (Victoria Falls)', 'Victoria Falls', 1.15]
];
const products = [
  ['FOOD', 'Brown Sugar', 'kg'], ['FOOD', 'Self-Raising Flour', 'kg'], ['FOOD', 'Long Grain Rice', 'kg'],
  ['FOOD', 'White Maize Meal', 'kg'], ['FOOD', 'Cooking Oil', 'litre'], ['FOOD', 'Table Salt', 'kg'],
  ['FOOD', 'Black Tea', 'box'], ['FOOD', 'Instant Coffee', 'kg'], ['FOOD', 'Baking Margarine', 'kg'],
  ['BEVERAGES', 'Still Water 500ml', 'case'], ['BEVERAGES', 'Sparkling Water 500ml', 'case'],
  ['BEVERAGES', 'Orange Juice', 'litre'], ['BEVERAGES', 'Apple Juice', 'litre'], ['BEVERAGES', 'Full Cream Milk', 'litre'],
  ['BEVERAGES', 'Plain Yoghurt', 'litre'], ['BEVERAGES', 'Cola Soft Drink', 'case'],
  ['CLEANING', 'Dishwashing Liquid', 'litre'], ['CLEANING', 'Laundry Powder', 'kg'], ['CLEANING', 'Chlorine Bleach', 'litre'],
  ['CLEANING', 'Hand Soap Refill', 'litre'], ['CLEANING', 'Surface Sanitiser', 'litre'], ['CLEANING', 'Glass Cleaner', 'litre'],
  ['CLEANING', 'Bin Liners', 'roll'], ['CLEANING', 'Kitchen Sponges', 'pack'],
  ['AMENITIES', 'Toilet Paper', 'pack'], ['AMENITIES', 'Facial Tissue', 'box'], ['AMENITIES', 'Hotel Shampoo', 'litre'],
  ['AMENITIES', 'Hotel Conditioner', 'litre'], ['AMENITIES', 'Body Lotion', 'litre'], ['AMENITIES', 'Toothbrush Kit', 'pack'],
  ['AMENITIES', 'Shower Cap', 'pack'], ['AMENITIES', 'Guest Soap', 'pack'],
  ['LINEN', 'King Bed Sheet', 'unit'], ['LINEN', 'Duvet Cover', 'unit'], ['LINEN', 'Pillowcase', 'unit'],
  ['LINEN', 'Bath Towel', 'unit'], ['LINEN', 'Hand Towel', 'unit'], ['LINEN', 'Bath Mat', 'unit'],
  ['MAINTENANCE', 'LED Bulb 12W', 'unit'], ['MAINTENANCE', 'AA Batteries', 'pack']
];

async function clearDemoData() {
  await request(`price_benchmark_observations?notes=ilike.*${encodeURIComponent(demoNote)}*`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  const demoItems = await request('price_benchmark_items?select=id&item_code=like.DEMO-PT-*');
  const ids = (demoItems || []).map((item) => item.id);
  if (ids.length) await request(`price_benchmark_items?id=in.(${ids.join(',')})`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  return ids.length;
}

async function seedDemoData() {
  await clearDemoData();
  const itemRows = products.map(([category, itemName, standardUom], index) => ({
    item_code: `DEMO-PT-${String(index + 1).padStart(3, '0')}`,
    item_name: itemName,
    category,
    specification: `${demoNote} Demonstration catalogue item`,
    standard_uom: standardUom,
    is_active: true
  }));
  const insertedItems = await request('price_benchmark_items?on_conflict=item_code', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(itemRows)
  });
  const itemByCode = new Map(insertedItems.map((item) => [item.item_code, item]));
  const today = new Date();
  const observations = [];
  for (let itemIndex = 0; itemIndex < products.length; itemIndex += 1) {
    const [category] = products[itemIndex];
    const item = itemByCode.get(`DEMO-PT-${String(itemIndex + 1).padStart(3, '0')}`);
    const basePrice = 3.5 + itemIndex * 1.85;
    for (let day = 60; day >= 0; day -= 1) {
      const quoteDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - day)).toISOString().slice(0, 10);
      const elapsedDays = 60 - day;
      const marketMovement = 1 + elapsedDays * 0.002 + Math.sin(elapsedDays / 1.7) * 0.045 + Math.cos(elapsedDays / 4.2) * 0.025;
      for (const [hotel, region, propertyMultiplier] of hotels) {
        observations.push({
          item_id: item.id,
          supplier_name: `Demo ${category} Supplier`,
          supplier_region: region,
          destination_property: hotel,
          quoted_amount: Number((basePrice * propertyMultiplier * marketMovement).toFixed(2)),
          quoted_quantity: 1,
          quoted_uom: products[itemIndex][2],
          conversion_factor: 1,
          standard_uom_snapshot: products[itemIndex][2],
          currency: 'USD',
          quote_date: quoteDate,
          tax_included: true,
          delivery_included: false,
          source_type: 'MANUAL',
          source_file_name: 'DEMO_PRICE_TRACKING',
          notes: `${demoNote} Generated daily test observation`
        });
      }
    }
  }
  for (let offset = 0; offset < observations.length; offset += 500) {
    await request('price_benchmark_observations', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(observations.slice(offset, offset + 500))
    });
  }
  return { items: itemRows.length, observations: observations.length, hotels: hotels.length };
}

const command = process.argv[2] || 'seed';
if (command === 'clear') {
  const removed = await clearDemoData();
  console.log(`Removed ${removed} demo catalogue item(s) and their tagged observations.`);
} else if (command === 'seed') {
  const result = await seedDemoData();
  console.log(`Seeded ${result.items} demo products and ${result.observations} observations across ${result.hotels} hotels.`);
} else {
  throw new Error('Use "seed" or "clear".');
}
