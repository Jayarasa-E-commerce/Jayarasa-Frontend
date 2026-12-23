import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, ClipboardList, Package } from 'lucide-react';
import { date, message, statusLabel } from './api';
import type { Order, Product, Variant } from './api';
import { useStore } from './session';

export function AdminDashboard({ onNavigate }: { onNavigate: (tab: 'orders' | 'products' | 'inventory') => void }) {
  const { accountRequest } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      accountRequest<Order[]>('/admin/orders?page=1&limit=25', { signal: controller.signal }),
      accountRequest<Product[]>('/admin/products?page=1&limit=100', { signal: controller.signal }),
      accountRequest<Variant[]>('/admin/product-variants?page=1&limit=100', { signal: controller.signal }),
    ])
      .then(([orderResult, productResult, variantResult]) => {
        setOrders(orderResult.data ?? []);
        setProducts(productResult.data ?? []);
        setVariants(variantResult.data ?? []);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(message(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [accountRequest]);

  const pending = orders.filter((order) => order.status === 'PENDING').length;
  const lowStock = variants.filter((variant) => variant.is_active && variant.stock_quantity <= 5);

  return <div className="admin-dashboard">
    <div className="admin-welcome">
      <div><p className="eyebrow">STORE OVERVIEW</p><h2>Dashboard overview</h2><p>Monitor recent orders, products and stock levels.</p></div>
      <Activity size={30} />
    </div>

    {error && <p className="notice danger" role="alert">{error}</p>}
    {loading ? <p role="status">Loading dashboard...</p> : <>
      <div className="admin-stat-grid">
        <article className="admin-stat-card"><ClipboardList /><span>Orders loaded</span><strong>{orders.length}</strong><small>Latest 25 orders</small></article>
        <article className="admin-stat-card"><Activity /><span>Pending orders</span><strong>{pending}</strong><small>In the loaded orders</small></article>
        <article className="admin-stat-card"><Package /><span>Products loaded</span><strong>{products.length}</strong><small>From the product list</small></article>
        <article className="admin-stat-card"><AlertTriangle /><span>Low-stock variants</span><strong>{lowStock.length}</strong><small>5 or fewer units in stock</small></article>
      </div>

      <div className="orders-layout admin-layout">
        <section className="list-panel">
          <div className="panel-heading"><h2>Recent orders</h2><button className="text-button" onClick={() => onNavigate('orders')}>View all</button></div>
          {orders.length ? <ul className="admin-list">{orders.slice(0, 5).map((order) => <li key={order.id}><div><strong>{order.order_number}</strong><span>{order.customer_name} · {date(order.created_at)}</span><span>{statusLabel(order.status)}</span></div><strong>LKR {order.total}</strong></li>)}</ul> : <p className="empty">No orders found.</p>}
        </section>

        <section className="list-panel">
          <div className="panel-heading"><h2>Low stock alerts</h2><button className="text-button" onClick={() => onNavigate('inventory')}>Manage stock</button></div>
          {lowStock.length ? <ul className="admin-list">{lowStock.slice(0, 6).map((variant) => <li key={variant.id}><div><strong>{variant.package_size_name}</strong><span>{variant.id}</span></div><strong>{variant.stock_quantity} left</strong></li>)}</ul> : <p className="empty">No low-stock variants found in the loaded records.</p>}
        </section>
      </div>
    </>}
  </div>;
}
