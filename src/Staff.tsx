import { ChevronLeft, ChevronRight, ClipboardList, PackagePlus, Pencil, Plus } from 'lucide-react';
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { FormEvent, Ref } from 'react';
import { Link, useBlocker } from 'react-router-dom';
import type { BlockerFunction, Location } from 'react-router-dom';
import { date, managedProductPhotoURL, message, money, retryKey } from './api';
import type { Product, Variant } from './api';
import { Orders } from './Orders';
import { useStore } from './session';

type Field = { name: string; label: string; type?: 'number' | 'email' | 'textarea'; optional?: boolean; source?: string; immutable?: boolean };
const catalog = {
  categories: { title: 'Categories', fields: [{ name: 'name', label: 'Name' }, { name: 'slug', label: 'Slug' }, { name: 'description', label: 'Description', optional: true, type: 'textarea' }] },
  'package-sizes': { title: 'Package sizes', fields: [{ name: 'name', label: 'Name' }, { name: 'weight_grams', label: 'Weight (grams)', type: 'number' }] },
  products: { title: 'Products', fields: [{ name: 'category_id', label: 'Category ID', source: 'categories' }, { name: 'name', label: 'Name' }, { name: 'slug', label: 'Slug' }, { name: 'description', label: 'Description', optional: true, type: 'textarea' }] },
  'product-variants': { title: 'Variants', fields: [{ name: 'product_id', label: 'Product ID', source: 'products', immutable: true }, { name: 'package_size_id', label: 'Package size ID', source: 'package-sizes', immutable: true }, { name: 'price', label: 'Price (LKR)' }] },
  suppliers: { title: 'Suppliers', fields: [{ name: 'name', label: 'Name' }, { name: 'phone', label: 'Phone', optional: true }, { name: 'email', label: 'Email', optional: true, type: 'email' }, { name: 'materials', label: 'Materials', optional: true, type: 'textarea' }] },
} satisfies Record<string, { title: string; fields: Field[] }>;

type Resource = keyof typeof catalog;
type StaffTab = Resource | 'orders' | 'inventory';
type CatalogEditor = { canLeave: () => boolean };
type AdminRecord = Record<string, unknown> & { id: string; name?: string; is_active?: boolean };
const resourceNames = Object.keys(catalog) as Resource[];
const rowsPerPage = 25;

function showsStaff(location: Location) {
  const path = /^\/cart\/*$/i.test(location.pathname) ? location.state?.cartBackground?.pathname : location.pathname;
  return typeof path === 'string' && /^\/staff\/*$/i.test(path);
}

export function Staff() {
  const { profile, loading, accountError } = useStore();
  const [tab, setTab] = useState<StaffTab>('orders');
  const editor = useRef<CatalogEditor>(null);
  const admin = profile?.role === 'ADMIN';
  const activeTab = admin ? tab : 'orders';

  function selectTab(next: StaffTab) {
    if (next !== tab && (editor.current?.canLeave() ?? true)) setTab(next);
  }

  return <section className="container interior"><div className="page-title"><p className="eyebrow"><span /> STORE OPERATIONS</p><h1>Staff dashboard</h1><p>{admin ? 'Manage orders, your catalog, and inventory.' : 'Review incoming orders and update fulfillment.'}</p></div>
    {loading ? <p role="status">Loading your account…</p> : !profile || profile.role === 'CUSTOMER' ? <div className="notice">{accountError || 'A staff account is required.'} <Link to="/account">Go to account</Link></div> : <>
      {admin && <nav className="category-list staff-tabs" aria-label="Staff tools">
        <button type="button" aria-pressed={tab === 'orders'} className={tab === 'orders' ? 'chip selected' : 'chip'} onClick={() => selectTab('orders')}>Orders</button>
        {resourceNames.map((resource) => <button type="button" key={resource} aria-pressed={tab === resource} className={tab === resource ? 'chip selected' : 'chip'} onClick={() => selectTab(resource)}>{catalog[resource].title}</button>)}
        <button type="button" aria-pressed={tab === 'inventory'} className={tab === 'inventory' ? 'chip selected' : 'chip'} onClick={() => selectTab('inventory')}>Inventory</button>
      </nav>}
      {activeTab === 'orders' ? <Orders key={profile.id} scope={admin ? 'admin' : 'worker'} /> : activeTab === 'inventory' ? <Inventory key={profile.id} /> : <CatalogManager key={`${profile.id}:${activeTab}`} resource={activeTab} editorRef={editor} />}
    </>}
  </section>;
}

function useAdminRows<T>(resource: string, page: number, version: number) {
  const { accountRequest } = useStore();
  const [state, setState] = useState<{ rows?: T[]; error?: string }>({});
  useEffect(() => {
    const controller = new AbortController();
    setState({});
    accountRequest<T[]>(`/admin/${resource}?page=${page}&limit=${rowsPerPage}`, { signal: controller.signal })
      .then(({ data }) => setState({ rows: data ?? [] }))
      .catch((cause: unknown) => { if (!controller.signal.aborted) setState({ error: message(cause) }); });
    return () => controller.abort();
  }, [resource, page, version, accountRequest]);
  return state;
}

function CatalogManager({ resource, editorRef }: { resource: Resource; editorRef: Ref<CatalogEditor> }) {
  const { accountRequest } = useStore();
  const { title, fields }: { title: string; fields: Field[] } = catalog[resource];
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [record, setRecord] = useState<AdminRecord | null>();
  const [choices, setChoices] = useState<Record<string, AdminRecord[]>>({});
  const [feedback, setFeedback] = useState<{ error?: string; success?: string }>({});
  const [busy, setBusy] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const { rows, error } = useAdminRows<AdminRecord>(resource, page, version);
  const photoPath = resource === 'products' ? managedProductPhotoURL(record?.image_url) : null;
  const canLeave = useCallback(() => !busy && (!hasDraft || window.confirm('Discard unsaved changes?')), [busy, hasDraft]);
  const blocker = useBlocker(useCallback<BlockerFunction>(({ nextLocation }) => (busy || hasDraft) && !showsStaff(nextLocation), [busy, hasDraft]));
  useImperativeHandle(editorRef, () => ({ canLeave }), [canLeave]);

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (canLeave()) {
      setHasDraft(false);
      blocker.proceed();
    } else blocker.reset();
  }, [blocker, canLeave]);

  useEffect(() => {
    if (!hasDraft && !busy) return;
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [hasDraft, busy]);

  function selectRecord(next: typeof record) {
    if (next === record || (next && record && next.id === record.id) || !canLeave()) return;
    setHasDraft(false);
    setRecord(next);
    setFeedback({});
  }

  useEffect(() => {
    const controller = new AbortController();
    for (const field of fields) {
      if (!field.source) continue;
      accountRequest<AdminRecord[]>(`/admin/${field.source}?limit=100`, { signal: controller.signal })
        .then(({ data }) => setChoices((current) => ({ ...current, [field.name]: data ?? [] })))
        .catch(() => {});
    }
    return () => controller.abort();
  }, [fields, accountRequest]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = new FormData(event.currentTarget);
    const body: Record<string, string | number | boolean | null> = { is_active: input.has('is_active') };
    for (const field of fields) {
      const value = String(input.get(field.name) ?? '').trim();
      body[field.name] = field.type === 'number' ? Number(value) : field.optional && !value ? null : value;
    }
    setBusy(true);
    setFeedback({});
    try {
      if (resource === 'products') {
        const photo = input.get('photo');
        if (photo instanceof File && photo.name) {
          if (!photo.size || photo.size > 5 * 1024 * 1024) throw new Error('Choose a non-empty JPEG or PNG photo up to 5 MB.');
          const upload = new FormData();
          upload.set('photo', photo);
          const { data } = await accountRequest<{ image_url: string }>('/admin/product-photos', { method: 'POST', body: upload });
          const path = managedProductPhotoURL(data.image_url);
          if (!path) throw new Error('The server did not return a product photo path.');
          body.image_url = path;
        } else if (input.has('remove_photo')) {
          body.image_url = null;
        }
      }
      await accountRequest(`/admin/${resource}${record ? `/${record.id}` : ''}`, { method: record ? 'PUT' : 'POST', body });
      setHasDraft(false);
      setFeedback({ success: record ? 'Changes saved.' : 'Entry created.' });
      if (!record) setPage(1);
      setRecord(undefined);
      setVersion(version + 1);
    } catch (cause) { setFeedback({ error: message(cause) }); }
    finally { setBusy(false); }
  }

  return <div className="orders-layout admin-layout">
    <section className="list-panel">
      <div className="panel-heading"><h2>{title}</h2><button className="button button-dark" type="button" disabled={busy} onClick={() => selectRecord(null)}><Plus size={16} /> New entry</button></div>
      <AdminRowsState rows={rows} error={error} retry={() => setVersion(version + 1)} />
      {!!rows?.length && <ul className="admin-list">{rows.map((row) => <li key={row.id}>
        <div><strong>{recordTitle(row)}</strong><span>{row.is_active ? 'Active' : 'Archived'}{typeof row.stock_quantity === 'number' && ` · ${row.stock_quantity} in stock`}</span><span className="record-id">{row.id}</span></div>
        <button className="icon-button" type="button" aria-label={`Edit ${recordTitle(row)}`} disabled={busy} onClick={() => selectRecord(row)}><Pencil size={17} /></button>
      </li>)}</ul>}
      <AdminPager page={page} setPage={setPage} full={rows?.length === rowsPerPage} />
    </section>
    <section className="list-panel admin-form">
      {feedback.success && <p className="notice" role="status">{feedback.success}</p>}
      {record === undefined ? <div className="empty"><ClipboardList /><h3>Manage {title.toLowerCase()}</h3><p>Create an entry or select an existing one to edit.</p></div> : <>
        <h2>{record ? 'Edit entry' : 'New entry'}</h2>
        <form className="stack" onSubmit={save} onChange={() => setHasDraft(true)} key={record?.id ?? 'new'}>
          {fields.map((field) => {
            const value = String(record?.[field.name] ?? '');
            return <label key={field.name}>{field.label}{field.type === 'textarea' ? <textarea rows={3} name={field.name} defaultValue={value} disabled={busy} /> : <input name={field.name} type={field.type ?? 'text'} required={!field.optional} min={field.type === 'number' ? 1 : undefined} readOnly={Boolean(record && field.immutable)} defaultValue={value} disabled={busy} list={field.source ? `choices-${field.name}` : undefined} pattern={field.name === 'slug' ? '[a-z0-9]+(?:-[a-z0-9]+)*' : field.name === 'price' ? '[0-9]{1,10}(?:\\.[0-9]{1,2})?' : undefined} />}
              {field.source && <datalist id={`choices-${field.name}`}>{choices[field.name]?.map((choice) => <option value={choice.id} key={choice.id}>{recordTitle(choice)}</option>)}</datalist>}
            </label>;
          })}
          {resource === 'products' && <>
            {photoPath && <img className="admin-product-photo" src={photoPath} alt="Current product photo" width="192" height="192" />}
            <label>{photoPath ? 'Replace product photo' : 'Product photo'}<input name="photo" type="file" accept="image/jpeg,image/png" disabled={busy} /><small>JPEG or PNG, up to 5 MB.</small></label>
            {photoPath && <label className="checkbox"><input name="remove_photo" type="checkbox" disabled={busy} /> Remove current photo</label>}
          </>}
          <label className="checkbox"><input name="is_active" type="checkbox" defaultChecked={record?.is_active ?? true} disabled={busy} /> Active (uncheck to archive)</label>
          {feedback.error && <p className="notice danger" role="alert">{feedback.error}</p>}
          <div className="form-actions"><button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save entry'}</button><button className="text-button" type="button" disabled={busy} onClick={() => selectRecord(undefined)}>Cancel</button></div>
        </form>
      </>}
    </section>
  </div>;
}

function recordTitle(row: AdminRecord) {
  if (row.name) return row.name;
  if (typeof row.price === 'string') return `${row.package_size_name ?? 'Variant'} · ${money(row.price)}`;
  return row.id;
}

type Adjustment = { id: string; product_variant_id: string; quantity: number; adjustment_type: string; reason: string | null; created_at: string };
type InventoryVariant = Variant & { productName: string };
type ProductName = Pick<Product, 'id' | 'name'>;

function Inventory() {
  const { accountRequest } = useStore();
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [variants, setVariants] = useState<InventoryVariant[]>([]);
  const [variantError, setVariantError] = useState('');
  const [feedback, setFeedback] = useState<{ error?: string; success?: string }>({});
  const [busy, setBusy] = useState(false);
  const previous = useRef<{ signature: string; key: string } | null>(null);
  const { rows, error } = useAdminRows<Adjustment>('inventory-adjustments', page, version);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setVariantError('');

    async function loadVariants() {
      const [{ data: variantRows }, { data: products }] = await Promise.all([
        accountRequest<Variant[]>('/admin/product-variants?limit=100', options),
        accountRequest<ProductName[]>('/admin/products?limit=100', options),
      ]);
      const variants = variantRows ?? [];
      const productNames = new Map((products ?? []).map((product) => [product.id, product.name]));
      const missing = new Set(variants.map((variant) => variant.product_id).filter((id) => !productNames.has(id)));
      await Promise.all([...missing].map(async (id) => {
        const { data } = await accountRequest<ProductName>(`/admin/products/${encodeURIComponent(id)}`, options);
        productNames.set(id, data.name);
      }));
      if (!controller.signal.aborted) {
        setVariants(variants.map((variant) => ({ ...variant, productName: productNames.get(variant.product_id) ?? 'Unnamed product' })));
      }
    }

    loadVariants().catch((cause: unknown) => {
      if (!controller.signal.aborted) setVariantError(message(cause));
    });
    return () => controller.abort();
  }, [version, accountRequest]);

  async function adjust(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const body = { product_variant_id: String(fields.get('variant')).trim(), quantity: Number(fields.get('quantity')), adjustment_type: String(fields.get('type')), reason: String(fields.get('reason')).trim() };
    setFeedback({});
    setBusy(true);
    try {
      previous.current = retryKey(previous.current, body);
      await accountRequest('/admin/inventory-adjustments', { method: 'POST', body, key: previous.current.key });
      previous.current = null;
      form.reset();
      setFeedback({ success: 'Stock adjustment recorded.' });
      setPage(1);
      setVersion(version + 1);
    } catch (cause) { setFeedback({ error: message(cause) }); }
    finally { setBusy(false); }
  }

  return <div className="orders-layout admin-layout">
    <section className="list-panel"><div className="panel-heading"><h2>Stock history</h2></div><AdminRowsState rows={rows} error={error} retry={() => setVersion(version + 1)} />
      {!!rows?.length && <ul className="admin-list">{rows.map((item) => <li key={item.id}><div><strong>{item.adjustment_type.toLowerCase()} · {item.quantity > 0 ? '+' : ''}{item.quantity}</strong><span>{date(item.created_at)}{item.reason && ` · ${item.reason}`}</span><span className="record-id">{item.product_variant_id}</span></div></li>)}</ul>}
      <AdminPager page={page} setPage={setPage} full={rows?.length === rowsPerPage} />
    </section>
    <section className="list-panel admin-form"><div className="panel-heading"><h2>Adjust stock</h2><PackagePlus size={22} /></div>
      {variantError && <p className="notice danger" role="alert">Could not load inventory choices. {variantError} <button type="button" className="text-button" onClick={() => setVersion((value) => value + 1)}>Retry</button></p>}
      <form className="stack" onSubmit={adjust}>
        <label>Product variant<input name="variant" required list="stock-variants" placeholder="Choose a product and pack size…" /><datalist id="stock-variants">{variants.map((variant) => <option value={variant.id} key={variant.id}>{variant.productName} · {variant.package_size_name} · {money(variant.price)} · {variant.stock_quantity} in stock</option>)}</datalist></label>
        <label>Adjustment type<select name="type"><option value="RESTOCK">Restock (+)</option><option value="ADJUSTMENT">Adjustment (+/−)</option><option value="DAMAGED">Damaged (−)</option><option value="EXPIRED">Expired (−)</option></select></label>
        <label>Quantity<input name="quantity" type="number" step="1" min={-2147483648} max={2147483647} required /></label>
        <label>Reason<textarea name="reason" maxLength={1000} rows={3} /></label>
        <button type="submit" className="button button-dark" disabled={busy}>{busy ? 'Recording…' : 'Record adjustment'}</button>
      </form>
      {feedback.error && <p className="notice danger" role="alert">{feedback.error}</p>}
      {feedback.success && <p className="notice" role="status">{feedback.success}</p>}
    </section>
  </div>;
}

function AdminRowsState({ rows, error, retry }: { rows?: unknown[]; error?: string; retry: () => void }) {
  if (error) return <p className="notice danger" role="alert">{error} <button type="button" className="text-button" onClick={retry}>Retry</button></p>;
  if (!rows) return <p role="status">Loading records…</p>;
  if (!rows.length) return <div className="empty"><ClipboardList /><h3>No records</h3><p>New entries will appear here.</p></div>;
  return null;
}

function AdminPager({ page, setPage, full }: { page: number; setPage: (value: number) => void; full: boolean }) {
  if (page === 1 && !full) return null;
  return <div className="pagination"><button type="button" className="icon-button" aria-label="Previous page" disabled={page < 2} onClick={() => setPage(page - 1)}><ChevronLeft size={19} /></button><span>Page {page}</span><button type="button" className="icon-button" aria-label="Next page" disabled={!full} onClick={() => setPage(page + 1)}><ChevronRight size={19} /></button></div>;
}
