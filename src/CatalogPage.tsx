import { ChevronLeft, ChevronRight, PackageOpen, Search, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { groupMatches, matchCatalogOptions, normalize, normalizeSize, pantryCategories, stockLabels, useCatalog } from './catalog';
import type { Stock } from './catalog';
import { CatalogStatus, ShelfCard, ShelfLoading } from './Storefront';

const pageSize = 8;
const stockOptions = Object.entries(stockLabels) as [Stock, string][];
const sortOptions = { featured: 'Featured', 'price-asc': 'Price: low to high', 'price-desc': 'Price: high to low', name: 'Name: A to Z' };
const sizeOrder = new Intl.Collator('en', { numeric: true });

export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { items, categories, error, preview, loading, retry } = useCatalog();
  const query = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const availability = params.getAll('stock');
  const packs = params.getAll('size');
  const sort = params.get('sort') ?? 'featured';
  const terms = normalize(query).split(' ').filter(Boolean);

  const matchingSearch = items.filter((item) => {
    const haystack = normalize(`${item.name} ${item.category} ${item.product?.description ?? ''}`);
    return terms.every((term) => haystack.includes(term));
  });
  const displayCategories = [
    { value: '', name: 'All products', count: matchingSearch.length },
    ...pantryCategories.map((group) => ({ value: `pantry:${group.key}`, name: group.label ?? group.name, count: matchingSearch.filter((item) => groupMatches(item, group.key)).length })),
    ...categories.filter((entry) => !pantryCategories.some((group) => group.categories.test(normalize(entry.name)) || normalize(group.name) === normalize(entry.name)) || entry.slug === category)
      .map((entry) => ({ value: entry.slug, name: entry.name, count: matchingSearch.filter((item) => item.product?.category_id === entry.id).length })),
  ];
  const selectedCategory = displayCategories.find((entry) => entry.value === category);
  const categoryID = categories.find((entry) => entry.slug === category)?.id;
  const categoryItems = matchingSearch.filter((item) => !category || (category.startsWith('pantry:') ? groupMatches(item, category.slice(7)) : item.product?.category_id === categoryID && Boolean(categoryID)));
  const sizes = [...new Map(categoryItems.flatMap((item) => item.sizes.map((size) => [normalizeSize(size), size] as const))).entries()]
    .sort(([left], [right]) => sizeWeight(left) - sizeWeight(right) || sizeOrder.compare(left, right));
  const filtered = categoryItems.map((item) => matchCatalogOptions(item, availability, packs)).filter((item) => item !== undefined);
  if (sort === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'price-asc') filtered.sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') filtered.sort((a, b) => b.price - a.price);

  const lastPage = Math.max(1, Math.ceil(filtered.length / pageSize));
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(lastPage, Math.max(1, requestedPage)) : 1;
  const firstItem = (page - 1) * pageSize;
  const visible = filtered.slice(firstItem, firstItem + pageSize);
  const firstPageLink = Math.max(1, Math.min(page - 1, lastPage - 3));

  function apply(name: string, values: string[]) {
    const next = new URLSearchParams(params);
    next.delete(name);
    if (name !== 'page') next.delete('page');
    if (name === 'category' || name === 'q') next.delete('size');
    values.filter(Boolean).forEach((value) => next.append(name, value));
    setParams(next);
    if (name === 'page') document.getElementById('catalog-results')?.scrollIntoView();
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply('q', [String(new FormData(event.currentTarget).get('q') ?? '').trim()]);
  }

  function toggle(name: 'stock' | 'size', existing: string[], value: string) {
    apply(name, existing.includes(value) ? existing.filter((entry) => entry !== value) : [...existing, value]);
  }

  return <div className="catalog-shell"><div className="catalog-container">
    <header className="catalog-heading"><h1>{category && selectedCategory ? selectedCategory.name : 'Shop all products'}</h1><p>Freshly packed nuts, spices, dried fruits and baking essentials.</p></header>
    <div className="catalog-toolbar">
      <form className="catalog-search" aria-label="Search catalog" role="search" key={query} onSubmit={search}>
        <button type="submit" className="icon-button" aria-label="Submit catalog search"><Search size={19} /></button>
        <label htmlFor="catalog-query" className="visually-hidden">Search products</label><input id="catalog-query" name="q" type="search" defaultValue={query} placeholder="Search products…" />
      </form>
      <button type="button" className="button button-outline filter-toggle" aria-controls="catalog-filters" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={16} /> Filters</button>
      <label className="catalog-category"><span className="visually-hidden">Choose a category</span><select value={selectedCategory?.value ?? ''} onChange={(event) => apply('category', [event.target.value])}>
        {displayCategories.map(({ value, name }) => <option key={value} value={value}>{value ? name : 'All categories'}</option>)}
      </select></label>
      <label className="catalog-sort"><span className="visually-hidden">Sort products</span><select value={Object.hasOwn(sortOptions, sort) ? sort : 'featured'} onChange={(event) => apply('sort', event.target.value === 'featured' ? [] : [event.target.value])}>
        {Object.entries(sortOptions).map(([key, name]) => <option key={key} value={key}>Sort: {name}</option>)}
      </select></label>
    </div>
    <CatalogStatus preview={preview} error={error} retry={retry} />
    <div className="catalog-layout">
      <aside className={`catalog-filters${filtersOpen ? ' filters-open' : ''}`} id="catalog-filters" aria-label="Product filters">
        <fieldset><legend>Categories</legend>{displayCategories.map((entry) => <label className="filter-option" key={entry.value}>
          <input type="radio" name="category" checked={category === entry.value} onChange={() => apply('category', [entry.value])} /><span>{entry.name}</span><small>{loading ? '–' : entry.count}</small>
        </label>)}</fieldset>
        <fieldset><legend>Availability</legend>{stockOptions.map(([key, label]) => <label className="filter-option" key={key}>
          <input type="checkbox" checked={availability.includes(key)} onChange={() => toggle('stock', availability, key)} /><span>{label}</span>
        </label>)}</fieldset>
        {sizes.length > 0 && <fieldset><legend>Pack size</legend><div className="size-options">{sizes.map(([key, label]) => <button type="button" key={key} className={`chip${packs.includes(key) ? ' selected' : ''}`} aria-pressed={packs.includes(key)} onClick={() => toggle('size', packs, key)}>{label}</button>)}</div></fieldset>}
        {(query || category || availability.length > 0 || packs.length > 0) && <Link to="/products" className="text-button">Clear filters</Link>}
      </aside>
      <section id="catalog-results" className="catalog-results" aria-label="Catalog results">
        {loading ? <ShelfLoading /> : <>
          <p className="result-count" role="status">{visible.length ? `Showing ${firstItem + 1}–${firstItem + visible.length} of ${filtered.length} ${filtered.length === 1 ? 'product' : 'products'}` : 'No matching products'}</p>
          {visible.length ? <div className="shelf-grid">{visible.map((item) => <ShelfCard key={item.id} item={item} />)}</div> : <div className="empty catalog-empty"><PackageOpen /><h2>No products found</h2><p>Try another search or clear the filters.</p><Link to="/products" className="button button-outline">Browse all products</Link></div>}
          {lastPage > 1 && <nav className="pagination shelf-pagination" aria-label="Product pages">
            <button className="icon-button" aria-label="Previous page" type="button" disabled={page <= 1} onClick={() => apply('page', [String(page - 1)])}><ChevronLeft size={18} /></button>
            {Array.from({ length: Math.min(4, lastPage) }, (_, index) => firstPageLink + index).map((value) => <button key={value} className="icon-button" type="button" aria-label={`Page ${value}`} aria-current={value === page ? 'page' : undefined} onClick={() => apply('page', [String(value)])}>{value}</button>)}
            <button className="icon-button" aria-label="Next page" type="button" disabled={page >= lastPage} onClick={() => apply('page', [String(page + 1)])}><ChevronRight size={18} /></button>
          </nav>}
        </>}
      </section>
    </div>
  </div></div>;
}

function sizeWeight(value: string) {
  const match = value.match(/^(\d+(?:\.\d+)?)(kg|g)$/);
  return match ? Number(match[1]) * (match[2] === 'kg' ? 1000 : 1) : Infinity;
}
