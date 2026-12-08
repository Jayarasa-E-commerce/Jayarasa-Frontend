import { useEffect, useState } from 'react';
import { message, request } from './api';
import type { Category, Product, Variant } from './api';
import almonds from './assets/storefront/almonds.webp';
import cardamom from './assets/storefront/cardamom.webp';
import cashews from './assets/storefront/cashews.webp';
import cashewPieces from './assets/storefront/cashew-pieces.webp';
import cloves from './assets/storefront/cloves.webp';
import pistachios from './assets/storefront/pistachios.webp';
import raisins from './assets/storefront/raisins.webp';
import sprinkles from './assets/storefront/sprinkles.webp';
import groupNuts from './assets/storefront/group-nuts.webp';
import groupSpices from './assets/storefront/group-spices.webp';
import groupFruit from './assets/storefront/group-fruit.webp';
import groupBaking from './assets/storefront/group-baking.webp';

type PantryCategory = { key: string; name: string; label?: string; description: string; image: string; categories: RegExp; terms: RegExp };

export const pantryCategories: PantryCategory[] = [
  { key: 'nuts', name: 'Nuts', description: 'Cashews, almonds, pistachios & more', image: groupNuts, categories: /^(?:nuts|nuts snacks)$/, terms: /\b(?:cashews?|almonds?|pistachios?|peanuts?|walnuts?|pecans?|nuts)\b/ },
  { key: 'spices', name: 'Spices', description: 'Ceylon aromas for every kitchen', image: groupSpices, categories: /^spices?(?: seasonings)?$/, terms: /\b(?:cardamom|cloves?|cinnamon|pepper|chilli|turmeric|cumin|anise)\b/ },
  { key: 'dried-fruits', name: 'Dried Fruits', description: 'Naturally sweet pantry staples', image: groupFruit, categories: /^(?:dried|dry) fruits?$/, terms: /\b(?:raisins?|dates?|prunes?|sultanas?|dried fruits?)\b/ },
  { key: 'cake-ingredients', name: 'Cake Essentials', label: 'Cake ingredients', description: 'For bakers, makers & celebrations', image: groupBaking, categories: /^(?:cake (?:ingredients|essentials)|baking(?: essentials)?)$/, terms: /\b(?:sprinkles|cake|baking|cashew pieces)\b/ },
];

const photos = [
  { match: /\bcashew pieces\b/, image: cashewPieces },
  { match: /\bcashews?\b/, image: cashews },
  { match: /\balmonds?\b/, image: almonds },
  { match: /\bpistachios?\b/, image: pistachios },
  { match: /\braisins?\b/, image: raisins },
  { match: /\bcardamom\b/, image: cardamom },
  { match: /\bcloves?\b/, image: cloves },
  { match: /\bsprinkles\b/, image: sprinkles },
];

export const stockLabels = { 'in-stock': 'In stock', 'low-stock': 'Low stock', 'out-of-stock': 'Out of stock' };
export type Stock = keyof typeof stockLabels;
export type CatalogItem = { id: string; name: string; slug: string; category: string; image: string; sizes: string[]; price: number; stock: Stock; product?: Product; priceVariantId?: string };

const previewItems: CatalogItem[] = [
  { id: 'cashews', name: 'Spicy Roasted Cashews', slug: 'cashews', category: 'Nuts', image: cashews, sizes: ['100g', '500g'], price: 620, stock: 'in-stock' },
  { id: 'almonds', name: 'Raw Almonds', slug: 'almonds', category: 'Nuts', image: almonds, sizes: ['100g', '500g', '1kg'], price: 740, stock: 'in-stock' },
  { id: 'pistachios', name: 'Green Pistachios', slug: 'pistachios', category: 'Nuts', image: pistachios, sizes: ['50g', '100g', '500g'], price: 890, stock: 'out-of-stock' },
  { id: 'raisins', name: 'Seedless Raisins', slug: 'raisins', category: 'Dried Fruits', image: raisins, sizes: ['100g', '500g'], price: 390, stock: 'in-stock' },
  { id: 'cardamom', name: 'Ceylon Cardamom', slug: 'cardamom', category: 'Spices', image: cardamom, sizes: ['50g', '100g'], price: 480, stock: 'in-stock' },
  { id: 'cloves', name: 'Whole Cloves', slug: 'cloves', category: 'Spices', image: cloves, sizes: ['50g', '100g'], price: 360, stock: 'out-of-stock' },
  { id: 'cashew-pieces', name: 'Baking Cashew Pieces', slug: 'cashew-pieces', category: 'Cake Essentials', image: cashewPieces, sizes: ['100g', '500g', '1kg'], price: 560, stock: 'low-stock' },
  { id: 'sprinkles', name: 'Rainbow Sprinkles', slug: 'sprinkles', category: 'Cake Essentials', image: sprinkles, sizes: ['50g', '100g'], price: 290, stock: 'in-stock' },
];

export const categoryPath = (key: string) => `/products?${new URLSearchParams({ category: `pantry:${key}` })}`;
export const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const normalizeSize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, '');

export function groupMatches(item: CatalogItem, key: string) {
  const group = pantryCategories.find((entry) => entry.key === key);
  if (!group) return false;
  const actual = normalize(item.category);
  const exact = pantryCategories.find((entry) => entry.categories.test(actual) || normalize(entry.name) === actual);
  return exact ? exact.key === key : group.terms.test(normalize(`${item.slug} ${item.name}`));
}

export function productPhoto(product: Product) {
  return photos.find((photo) => photo.match.test(normalize(`${product.slug} ${product.name}`)))?.image ?? '';
}

function stockForQuantity(quantity: number): Stock {
  return quantity < 1 ? 'out-of-stock' : quantity <= 5 ? 'low-stock' : 'in-stock';
}

function variantSummary(variants: Variant[]): Pick<CatalogItem, 'sizes' | 'price' | 'stock' | 'priceVariantId'> {
  const available = variants.filter((variant) => variant.stock_quantity > 0);
  const priceOptions = available.length ? available : variants;
  const pricedVariant = priceOptions.reduce<Variant | undefined>((best, variant) => !best || Number(variant.price) < Number(best.price) ? variant : best, undefined);
  return {
    sizes: [...new Set(variants.map((variant) => variant.package_size_name))],
    price: pricedVariant ? Number(pricedVariant.price) : Infinity,
    priceVariantId: pricedVariant?.id,
    stock: stockForQuantity(Math.max(0, ...variants.map((variant) => variant.stock_quantity))),
  };
}

function liveItem(product: Product, category: string): CatalogItem {
  return { id: product.id, name: product.name, slug: product.slug, category, image: productPhoto(product), product, ...variantSummary(product.variants) };
}

export function matchCatalogOptions(item: CatalogItem, availability: string[], packs: string[]): CatalogItem | undefined {
  if (!item.product) {
    return (!availability.length || availability.includes(item.stock)) && (!packs.length || item.sizes.some((size) => packs.includes(normalizeSize(size))))
      ? item : undefined;
  }
  if (!packs.length && !availability.length) return item;

  const matches = item.product.variants.filter((variant) => (!packs.length || packs.includes(normalizeSize(variant.package_size_name))) &&
    (!availability.length || availability.includes(stockForQuantity(variant.stock_quantity))));
  return matches.length ? { ...item, ...variantSummary(matches) } : undefined;
}

const priceFormat = new Intl.NumberFormat('en-LK', { maximumFractionDigits: 2 });
export const shelfPrice = (price: number) => `Rs. ${priceFormat.format(price)}`;

async function loadCatalog(signal: AbortSignal, featured: boolean) {
  const limit = featured ? 4 : 100;
  const [first, categories] = await Promise.all([
    request<Product[]>(`/products?limit=${limit}`, { signal }),
    request<Category[]>('/categories', { signal }).then(({ data }) => data ?? []).catch(() => [] as Category[]),
  ]);
  const products = [...(first.data ?? [])];
  if (!featured) {
    for (let page = 2; page <= (first.pagination?.total_pages ?? 1); page++) {
      const { data } = await request<Product[]>(`/products?page=${page}&limit=${limit}`, { signal });
      products.push(...(data ?? []));
    }
  }
  const names = new Map(categories.map((category) => [category.id, category.name]));
  return { items: [...new Map(products.map((product) => [product.id, liveItem(product, names.get(product.category_id) ?? 'Pantry')])).values()], categories };
}

export function useCatalog(featured = false) {
  const [result, setResult] = useState<{ items: CatalogItem[]; categories: Category[] }>();
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setResult(undefined);
    loadCatalog(controller.signal, featured).then((catalog) => {
      if (!controller.signal.aborted) setResult(catalog);
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(message(cause));
    });
    return () => controller.abort();
  }, [featured, version]);
  const preview = Boolean(error) || Boolean(result && !result.items.length);
  return {
    items: preview ? previewItems : result?.items ?? [], categories: result?.categories ?? [],
    error, preview, loading: !error && !result, retry: () => setVersion((value) => value + 1),
  };
}
