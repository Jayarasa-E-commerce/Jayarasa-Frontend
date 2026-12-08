import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Package,
  Search,
  Truck,
} from 'lucide-react';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';

import {
  date,
  fulfillment,
  message,
  money,
  statusLabel,
} from './api';

import type { Order, OrderDetail } from './api';
import { useStore } from './session';

const pageSize = 25;

const trackingSteps = [
  { status: 'PENDING', label: 'Pending', description: 'Your order has been received.' },
  { status: 'PROCESSING', label: 'Processing', description: 'Your order is being prepared.' },
  { status: 'READY_FOR_DISPATCH', label: 'Ready for Dispatch', description: 'Your order is ready to leave.' },
  { status: 'DISPATCHED', label: 'Dispatched', description: 'Your order is on its way.' },
  { status: 'COMPLETED', label: 'Completed', description: 'Your order has been delivered.' },
] as const;

export function Orders({ scope }: { scope: 'customer' | 'worker' | 'admin' }) {
  const { accountRequest } = useStore();

  const [params, setParams] = useSearchParams();
  const selected = params.get('order') ?? '';

  const [orders, setOrders] = useState<Order[]>();
  const [detail, setDetail] = useState<OrderDetail>();

  const [error, setError] = useState('');
  const [detailError, setDetailError] = useState('');
  const [searchError, setSearchError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);

  const base = scope === 'customer' ? '/orders' : `/${scope}/orders`;

  useEffect(() => {
    const controller = new AbortController();

    setOrders(undefined);
    setError('');

    const query = scope === 'customer'
      ? ''
      : `?${new URLSearchParams({
          status: filter,
          page: String(page),
          limit: String(pageSize),
        })}`;

    accountRequest<Order[]>(base + query, {
      signal: controller.signal,
    })
      .then(({ data }) => setOrders(data ?? []))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(message(cause));
        }
      });

    return () => controller.abort();
  }, [base, filter, page, scope, version, accountRequest]);

  useEffect(() => {
    setDetail(undefined);
    setDetailError('');

    if (!selected) return;

    const controller = new AbortController();

    accountRequest<OrderDetail>(
      `${base}/${encodeURIComponent(selected)}`,
      { signal: controller.signal }
    )
      .then(({ data }) => setDetail(data))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setDetailError(message(cause));
        }
      });

    return () => controller.abort();
  }, [base, selected, version, accountRequest]);

  function searchOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = searchTerm.trim();

    setSearchError('');

    if (!value) {
      setSearchError('Please enter your Order ID or Order Number.');
      return;
    }

    if (!orders) return;

    const found = orders.find((order) =>
      order.id.toLowerCase() === value.toLowerCase() ||
      order.order_number.toLowerCase() === value.toLowerCase()
    );

    if (!found) {
      setSearchError('We could not find an order with that ID. Please check and try again.');
      setParams({});
      return;
    }

    setParams({ order: found.id });
  }

  async function update(action: 'cancel' | 'status', next?: string) {
    if (
      action === 'cancel' &&
      !window.confirm('Cancel this order and return the reserved items to stock?')
    ) {
      return;
    }

    setBusy(true);
    setDetailError('');

    try {
      await accountRequest(
        `${base}/${encodeURIComponent(selected)}/${action}`,
        {
          method: action === 'cancel' ? 'POST' : 'PATCH',
          body: next ? { status: next } : undefined,
        }
      );

      setVersion((value) => value + 1);
    } catch (cause) {
      setDetailError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  const step = detail && detail.status !== 'CANCELLED'
    ? fulfillment.indexOf(detail.status)
    : -1;
  const currentTrackingStep = step >= 0 ? trackingSteps[step] : undefined;

  const next = step >= 0
    ? fulfillment[step + 1]
    : undefined;

  const visibleOrders = scope === 'customer'
    ? orders
    : orders;

  return (
    <div className="tracking-page">

      {scope === 'customer' && (
        <div className="tracking-search-panel">

          <div className="tracking-search-heading">
            <Package size={25} />
            <div>
              <h2>Find your order</h2>
              <p>Enter your Order ID or Order Number to track your delivery.</p>
            </div>
          </div>

          <form className="tracking-search-form" onSubmit={searchOrder}>

            <label htmlFor="order-search">
              Order ID / Order Number

              <input
                id="order-search"
                type="text"
                placeholder="Example: JR-1234…"
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setSearchError('');
                }}
              />
            </label>

            <button
              className="button button-dark"
              type="submit"
              disabled={!orders}
            >
              <Search size={17} />
              Track Order
            </button>

          </form>

          {searchError && (
            <p className="tracking-error" role="alert">
              {searchError}
            </p>
          )}

          {!orders && !error && (
            <p className="small-note" role="status">
              Loading your orders...
            </p>
          )}

        </div>
      )}

      <div className={scope === 'customer' ? 'orders-layout customer-orders-layout' : 'orders-layout'}>

        <div className="list-panel">

          {scope !== 'customer' && (
            <label>
              Filter by status

              <select
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>

                {[...fulfillment, 'CANCELLED' as const].map((status) => (
                  <option key={status} value={status}>
                    {statusLabel(status)}
                  </option>
                ))}

              </select>
            </label>
          )}

          <div className="panel-heading">
            <h2>{scope === 'customer' ? 'My Orders' : 'Orders'}</h2>
          </div>

          {error ? (
            <p className="notice danger" role="alert">
              {error}
              <button
                type="button"
                className="text-button"
                onClick={() => setVersion((value) => value + 1)}
              >
                Retry
              </button>
            </p>
          ) : !orders ? (
            <p role="status">Loading orders...</p>
          ) : !orders.length ? (
            <div className="empty">
              <ClipboardList />
              <h3>No orders yet</h3>
              <p>Your orders will appear here.</p>
            </div>
          ) : (
            <ul className="order-list">

              {visibleOrders!.map((order) => (
                <li key={order.id}>

                  <button
                    type="button"
                    disabled={busy}
                    className={
                      order.id === selected
                        ? 'order-choice selected'
                        : 'order-choice'
                    }
                    aria-pressed={order.id === selected}
                    onClick={() => setParams({ order: order.id })}
                  >

                    <div>
                      <strong>{order.order_number}</strong>

                      <span>
                        {date(order.created_at)}
                        {scope !== 'customer' ? ` · ${order.customer_name}` : ''}
                      </span>
                    </div>

                    <span className={`status-badge ${order.status.toLowerCase()}`}>
                      {statusLabel(order.status)}
                    </span>

                  </button>

                </li>
              ))}

            </ul>
          )}

          {scope !== 'customer' &&
            (page > 1 || orders?.length === pageSize) && (

              <div className="pagination">

                <button
                  type="button"
                  className="icon-button"
                  aria-label="Previous page"
                  disabled={page < 2}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft size={19} />
                </button>

                <span>Page {page}</span>

                <button
                  type="button"
                  className="icon-button"
                  aria-label="Next page"
                  disabled={orders?.length !== pageSize}
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight size={19} />
                </button>

              </div>
            )}

        </div>

        <div className="list-panel order-detail" aria-live="polite">

          {!selected ? (
            <div className="empty">
              <Truck />
              <h3>{scope === 'customer' ? 'Track your order' : 'Select an order'}</h3>
              <p>{scope === 'customer' ? 'Enter an order ID or order number above, or select an order from the list.' : 'Select an order from the list to see its details.'}</p>
            </div>
          ) : !detail && !detailError ? (
            <p role="status">Loading order details...</p>
          ) : null}

          {detail && (

            <>

              <p className="eyebrow">
                <span />
                ORDER DETAILS
              </p>

              <h2>{detail.order_number}</h2>

              <span className={`status-badge ${detail.status.toLowerCase()}`}>
                {statusLabel(detail.status)}
              </span>

              <p className="small-note">
                Order Date: {date(detail.created_at)}
              </p>

              {detail.status === 'CANCELLED' ? (

                <div className="tracking-cancelled">
                  This order has been cancelled.
                </div>

              ) : (

                <section className="tracking-timeline">
                  <h3>Order Status</h3>
                  <div className="timeline-scroll" role="region" aria-label="Order status steps" tabIndex={0}>
                    <ol className="timeline-list" role="list">
                      {trackingSteps.map((item, index) => {
                        const current = index === step;
                        const completed = index < step;
                        const state = current ? 'current' : completed ? 'completed' : 'upcoming';
                        return (
                          <li key={item.status} className={`timeline-step ${state}`} aria-current={current ? 'step' : undefined}>
                            <span className="timeline-icon" aria-hidden="true">
                              {completed || (current && item.status === 'COMPLETED') ? <Check size={15} strokeWidth={2.5} /> : index + 1}
                            </span>
                            <div className="timeline-content">
                              <strong>{item.label}</strong>
                              {state === 'upcoming' && <span className="visually-hidden">Upcoming</span>}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                  {currentTrackingStep && <p className="timeline-description"><strong>Current status: {currentTrackingStep.label}.</strong> {currentTrackingStep.description}</p>}
                </section>

              )}

              <div className="tracking-section">

                <h3>Customer Information</h3>

                <div className="delivery-details">

                  <strong>{detail.customer_name}</strong>

                  <span>{detail.customer_phone}</span>

                  <span>{detail.delivery_address}</span>

                </div>

              </div>

              <div className="tracking-section">

                <h3>Order Items</h3>

                <ul className="order-items">

                  {detail.items.map((item) => (

                    <li key={item.id}>

                      <span>
                        <strong>{item.product_name}</strong>
                        <small>
                          {item.package_size_name} × {item.quantity}
                        </small>
                      </span>

                      <strong>{money(item.subtotal)}</strong>

                    </li>

                  ))}

                </ul>

              </div>

              <div className="tracking-total">

                <div>
                  <span>Subtotal</span>
                  <strong>{money(detail.subtotal)}</strong>
                </div>

                <div>
                  <span>Delivery Fee</span>
                  <strong>
                    {Number(detail.delivery_fee)
                      ? money(detail.delivery_fee)
                      : 'Free'}
                  </strong>
                </div>

                <div className="grand-total">
                  <span>Total Order Amount</span>
                  <strong>{money(detail.total)}</strong>
                </div>

              </div>

              {scope === 'worker' && next && (

                <button
                  className="button button-dark"
                  type="button"
                  disabled={busy}
                  onClick={() => update('status', next)}
                >
                  Mark as {statusLabel(next)}
                  <ArrowRight size={16} />
                </button>

              )}

              {scope === 'admin' && step >= 0 && step < 3 && (

                <button
                  className="button button-danger"
                  type="button"
                  disabled={busy}
                  onClick={() => update('cancel')}
                >
                  Cancel order
                </button>

              )}

            </>

          )}

          {detailError && (

            <p role="alert" className="notice danger">
              {detailError}

              <button
                type="button"
                className="text-button"
                onClick={() => setVersion((value) => value + 1)}
              >
                Reload
              </button>
            </p>

          )}

        </div>

      </div>

    </div>
  );
}
