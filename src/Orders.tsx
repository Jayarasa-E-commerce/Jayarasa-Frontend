import { ArrowRight, ChevronLeft, ChevronRight, ClipboardList } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { date, fulfillment, message, money, statusLabel } from './api';
import type { Order, OrderDetail } from './api';
import { useStore } from './session';

const pageSize = 25;

export function Orders({ scope }: { scope: 'customer' | 'worker' | 'admin' }) {
  const { accountRequest } = useStore();
  const [params, setParams] = useSearchParams();
  const selected = params.get('order') ?? '';
  const [orders, setOrders] = useState<Order[]>();
  const [detail, setDetail] = useState<OrderDetail>();
  const [error, setError] = useState('');
  const [detailError, setDetailError] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const base = scope === 'customer' ? '/orders' : `/${scope}/orders`;

  useEffect(() => {
    const controller = new AbortController();
    setOrders(undefined);
    setError('');
    const query = scope === 'customer' ? '' : `?${new URLSearchParams({ status: filter, page: String(page), limit: String(pageSize) })}`;
    accountRequest<Order[]>(base + query, { signal: controller.signal })
      .then(({ data }) => setOrders(data ?? []))
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [base, filter, page, scope, version, accountRequest]);

  useEffect(() => {
    setDetail(undefined);
    setDetailError('');
    if (!selected) return;
    const controller = new AbortController();
    accountRequest<OrderDetail>(`${base}/${encodeURIComponent(selected)}`, { signal: controller.signal })
      .then(({ data }) => setDetail(data))
      .catch((cause: unknown) => { if (!controller.signal.aborted) setDetailError(message(cause)); });
    return () => controller.abort();
  }, [base, selected, version, accountRequest]);

  async function update(action: 'cancel' | 'status', next?: string) {
    if (action === 'cancel' && !window.confirm('Cancel this order and return the reserved items to stock?')) return;
    setBusy(true);
    setDetailError('');
    try {
      await accountRequest(`${base}/${encodeURIComponent(selected)}/${action}`, { method: action === 'cancel' ? 'POST' : 'PATCH', body: next ? { status: next } : undefined });
      setVersion((value) => value + 1);
    } catch (cause) { setDetailError(message(cause)); }
    finally { setBusy(false); }
  }

  const step = detail && detail.status !== 'CANCELLED' ? fulfillment.indexOf(detail.status) : -1;
  const next = step >= 0 ? fulfillment[step + 1] : undefined;

  return <div className="orders-layout">
    <div className="list-panel">
      {scope !== 'customer' && <label>Filter by status<select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}><option value="">All statuses</option>{[...fulfillment, 'CANCELLED' as const].map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></label>}
      {error ? <p className="notice danger" role="alert">{error} <button type="button" className="text-button" onClick={() => setVersion(version + 1)}>Retry</button></p>
        : !orders ? <p role="status">Loading orders…</p> : !orders.length ? <div className="empty"><ClipboardList /><h3>No orders</h3><p>Orders will appear here when available.</p></div>
        : <ul className="order-list">{orders.map((order) => <li key={order.id}><button type="button" disabled={busy} className={order.id === selected ? 'order-choice selected' : 'order-choice'} aria-pressed={order.id === selected} onClick={() => setParams({ order: order.id })}>
          <div><strong>{order.order_number}</strong><span>{date(order.created_at)}{scope !== 'customer' ? ` · ${order.customer_name}` : ''}</span></div><span className={`status-badge ${order.status.toLowerCase()}`}>{statusLabel(order.status)}</span>
        </button></li>)}</ul>}
      {scope !== 'customer' && (page > 1 || orders?.length === pageSize) && <div className="pagination"><button type="button" className="icon-button" aria-label="Previous page" disabled={page < 2} onClick={() => setPage(page - 1)}><ChevronLeft size={19} /></button><span>Page {page}</span><button type="button" className="icon-button" aria-label="Next page" disabled={orders?.length !== pageSize} onClick={() => setPage(page + 1)}><ChevronRight size={19} /></button></div>}
    </div>
    <div className="list-panel order-detail" aria-live="polite">
      {!selected ? <div className="empty"><ClipboardList /><h3>Select an order</h3><p>Order details and status appear here.</p></div> : !detail && !detailError ? <p role="status">Loading order details…</p> : null}
      {detail && <>
        <p className="eyebrow"><span /> ORDER DETAILS</p><h2>{detail.order_number}</h2><span className={`status-badge ${detail.status.toLowerCase()}`}>{statusLabel(detail.status)}</span>
        <p className="small-note">Placed {date(detail.created_at)}</p>
        <div className="delivery-details"><strong>{detail.customer_name}</strong><span>{detail.customer_phone}</span><span>{detail.delivery_address}</span></div>
        <ul className="order-items">{detail.items.map((item) => <li key={item.id}><span>{item.quantity} × {item.product_name} ({item.package_size_name})</span><strong>{money(item.subtotal)}</strong></li>)}</ul>
        <p className="small-note">Delivery: {Number(detail.delivery_fee) ? money(detail.delivery_fee) : 'Free'}</p>
        <div className="cart-total"><span>Total</span><strong>{money(detail.total)}</strong></div>
        {scope === 'worker' && next && <button className="button button-dark" type="button" disabled={busy} onClick={() => update('status', next)}>Mark as {statusLabel(next)} <ArrowRight size={16} /></button>}
        {scope === 'admin' && step >= 0 && step < 3 && <button className="button button-danger" type="button" disabled={busy} onClick={() => update('cancel')}>Cancel order</button>}
      </>}
      {detailError && <p role="alert" className="notice danger">{detailError} <button type="button" className="text-button" onClick={() => setVersion(version + 1)}>Reload</button></p>}
    </div>
  </div>;
}
