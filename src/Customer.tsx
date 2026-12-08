import { ArrowRight, CheckCircle2, CreditCard, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { message, money } from './api';
import { Orders } from './Orders';
import { useStore } from './session';

export function CartDrawer({ onClose }: { onClose: () => void }) {
  const { profile, loading, cart, cartError, cartBusy, refreshCart, changeCart, checkout, placingOrder, checkoutReceipt: receipt, dismissCheckoutReceipt } = useStore();
  const location = useLocation();
  const [error, setError] = useState('');
  const [checkingOut, setCheckingOut] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const customerID = profile?.role === 'CUSTOMER' ? profile.id : undefined;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  useEffect(() => {
    if (customerID) refreshCart();
  }, [customerID, refreshCart]);

  async function change(path: string, method: string, body?: unknown) {
    setError('');
    try { await changeCart(path, method, body); }
    catch (cause) { setError(message(cause)); }
  }

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError('');
    try {
      await checkout({ customer_name: String(fields.get('name')).trim(), phone: String(fields.get('phone')).trim(), delivery_address: String(fields.get('address')).trim() });
    } catch (cause) { setError(message(cause)); }
  }

  const available = cart?.items.every((item) => item.available);

  return <dialog className="cart-drawer" ref={dialog} aria-labelledby="cart-title" onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <div className="drawer-head"><div><p className="eyebrow"><span /> THE ISLAND PANTRY</p><h2 id="cart-title">{receipt ? 'Order placed' : checkingOut || placingOrder ? 'Checkout' : 'Your cart'}</h2></div><button className="icon-button" type="button" onClick={onClose} aria-label="Close cart"><X /></button></div>
    <div className="drawer-body">
      {!receipt && customerID && cartError && <div className="notice danger" role="alert">{cartError} <button className="text-button" type="button" onClick={refreshCart}>Retry</button></div>}
      {receipt ? <div className="empty"><CheckCircle2 /><h3>Thank you for your order</h3><p role="status">Order <strong>{receipt.order_number}</strong> was received. Pay {money(receipt.total)} when it arrives.</p><Link className="button button-dark" to={`/orders?order=${receipt.id}`} replace>Track my order <ArrowRight size={17} /></Link><button type="button" className="text-button" onClick={() => { setCheckingOut(false); setError(''); dismissCheckoutReceipt(); }}>Back to cart</button></div>
        : placingOrder && !checkingOut ? <p role="status">Placing order…</p>
        : loading ? <p role="status">Loading your account…</p>
        : !profile ? <div className="empty"><ShoppingBag /><h3>Sign in to shop</h3><p>Your cart is saved to your customer account.</p><Link className="button button-dark" to="/account" state={{ returnTo: '/cart', returnState: location.state }} replace>Sign in <ArrowRight size={17} /></Link></div>
        : profile.role !== 'CUSTOMER' ? <div className="empty"><ShoppingBag /><h3>Customer carts only</h3><p>You are signed in with a staff account.</p><Link className="button button-dark" to="/staff" replace>Go to staff dashboard</Link></div>
        : !cart ? !cartError && <p role="status">Loading your cart…</p>
        : !cart.items.length ? <div className="empty"><ShoppingBag /><h3>Your cart is empty</h3><p>Pick something delicious from the pantry.</p><Link className="button button-dark" to="/products" replace>Explore the pantry <ArrowRight size={17} /></Link></div>
        : <>
          {checkingOut ? <>
            <button type="button" className="text-button" disabled={cartBusy} onClick={() => { setError(''); setCheckingOut(false); }}>← Back to your cart</button>
            <form className="stack" id="checkout-form" onSubmit={placeOrder}>
              <label>Full name<input name="name" required maxLength={150} autoComplete="name" defaultValue={profile.full_name ?? ''} /></label>
              <label>Sri Lankan phone number<input name="phone" type="tel" required autoComplete="tel" placeholder="077 123 4567" defaultValue={profile.phone ?? ''} /></label>
              <label>Delivery address<textarea name="address" required rows={3} autoComplete="street-address" /></label>
            </form>
            <p className="small-note"><CreditCard size={18} /> Cash on delivery</p>
          </> : <ul className="cart-lines">{cart.items.map((item) => {
            const shortOnStock = item.stock_quantity > 0 && item.stock_quantity < item.quantity;
            const reducedQuantity = Math.min(item.quantity - 1, item.stock_quantity);
            return <li key={item.id}>
              <div><h3>{item.product_name}</h3><p>{item.package_size_name} · {money(item.unit_price)}</p>
                {!item.available && <p className="field-error">{shortOnStock ? `Only ${item.stock_quantity} in stock. Reduce the quantity to continue.` : 'This size is unavailable. Remove it to continue.'}</p>}
                <div className="quantity"><button className="icon-button" type="button" disabled={cartBusy || reducedQuantity < 1 || (!item.available && !shortOnStock)} aria-label={`Decrease ${item.product_name} quantity`} onClick={() => change(`/cart/items/${item.id}`, 'PATCH', { quantity: reducedQuantity })}><Minus size={15} /></button><span>{item.quantity}</span><button className="icon-button" type="button" disabled={cartBusy || !item.available || item.quantity >= item.stock_quantity} aria-label={`Increase ${item.product_name} quantity`} onClick={() => change(`/cart/items/${item.id}`, 'PATCH', { quantity: item.quantity + 1 })}><Plus size={15} /></button></div>
              </div>
              <div className="cart-line-end"><strong>{money(item.subtotal)}</strong><button className="icon-button" type="button" disabled={cartBusy} aria-label={`Remove ${item.product_name}`} onClick={() => change(`/cart/items/${item.id}`, 'DELETE')}><Trash2 size={17} /></button></div>
            </li>;
          })}</ul>}
          {error && <p role="alert" className="notice danger">{error}</p>}
          <div className="cart-total"><span>Subtotal</span><strong>{money(cart.subtotal)}</strong></div>
          <p className="small-note"><Truck size={17} /> Free delivery across Sri Lanka</p>
          {checkingOut ? <button className="button button-dark wide" type="submit" form="checkout-form" disabled={!available || cartBusy}>{cartBusy ? 'Placing order…' : 'Place order'} <ArrowRight size={17} /></button> : <button className="button button-dark wide" type="button" disabled={!available || cartBusy} onClick={() => { setError(''); setCheckingOut(true); }}>Continue to checkout <ArrowRight size={17} /></button>}
        </>}
    </div>
  </dialog>;
}

export function CustomerOrders() {
  const { profile, loading, accountError } = useStore();
  return <section className="container interior"><div className="page-title"><h1>Track Your Order</h1><p className="eyebrow"><span /> ORDER TRACKING</p><p>Follow your order from our pantry to your door.</p></div>
    {loading ? <p role="status">Loading your account…</p> : profile?.role === 'CUSTOMER' ? <Orders key={profile.id} scope="customer" /> : <div className="notice">{accountError || 'Sign in with a customer account to view your orders.'} <Link to="/account">Go to account</Link></div>}
  </section>;
}
