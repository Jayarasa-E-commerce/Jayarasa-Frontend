import { ArrowRight, Leaf, Menu, Search, ShoppingBag, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Account, ConfirmAccount } from './Account';
import { CatalogPage } from './CatalogPage';
import { categoryPath, pantryCategories } from './catalog';
import { CartDrawer, CustomerOrders } from './Customer';
import { ProductPage, Storefront } from './Storefront';
import { Staff } from './Staff';
import { useStore } from './session';
import jayarasaLogo from './assets/Jayarasa Logo.png';

export function App() {
  const { profile, cart } = useStore();
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname, hash, search } = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(search);
  const searchQuery = pathname === '/products' ? params.get('q') ?? '' : '';
  const legacyCatalog = hash === '#catalog' || params.has('q') || params.has('category') || params.has('page');
  const count = cart?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;

  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return; }
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('search')).trim();
    setMenuOpen(false);
    navigate(`/products${query ? `?${new URLSearchParams({ q: query })}` : ''}`);
  }

  const staff = profile && profile.role !== 'CUSTOMER';

  return (
    <>
      <a className="skip" href="#main-content" onClick={(event) => {
        const main = document.getElementById('main-content');
        if (!main) return;
        event.preventDefault();
        main.focus({ preventScroll: true });
        main.scrollIntoView();
      }}>Skip to content</a>
      <header className="header">
        <div className="container header-inner">
          <button className="icon-button mobile-menu" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-controls="main-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
          <Brand />
          <form className="header-search" onSubmit={submitSearch} role="search" aria-label="Site search" key={searchQuery}>
            <button type="submit" className="icon-button" aria-label="Submit site search"><Search size={19} /></button>
            <label className="visually-hidden" htmlFor="site-search">Search the pantry</label>
            <input id="site-search" name="search" type="search" defaultValue={searchQuery} placeholder="Search cashews, cardamom, cake ingredients…" />
          </form>
          <div className="header-actions">
            <Link className="header-action" to="/account" aria-label={profile ? 'My account' : 'Sign in'} onClick={() => setMenuOpen(false)}><UserRound size={19} /><span>Account</span></Link>
            <button className="header-action cart-action" type="button" aria-label={`Open cart (${count} items)`} onClick={() => { setMenuOpen(false); setCartOpen(true); }}><ShoppingBag size={19} /><span>Cart ({count})</span><small aria-hidden="true">{count}</small></button>
          </div>
        </div>
        <div className={`nav-shell${menuOpen ? ' nav-open' : ''}`}><nav id="main-navigation" className="container nav" aria-label="Main navigation" onClick={() => setMenuOpen(false)}>
          <Link to="/products" aria-current={pathname === '/products' && !params.has('category') ? 'page' : undefined}>Shop all</Link>
          {pantryCategories.map((category) => <Link key={category.key} aria-current={pathname === '/products' && params.get('category') === `pantry:${category.key}` ? 'page' : undefined} to={categoryPath(category.key)}>{category.label ?? category.name}</Link>)}
          <Link to="/#bulk">Bulk &amp; shop orders</Link>
          {staff ? <Link to="/staff">Staff dashboard</Link> : <Link to="/orders">Track order</Link>}
          <Link to="/#help">Help</Link>
        </nav></div>
      </header>
      <main id="main-content" tabIndex={-1}>
        <Routes>
          <Route path="/" element={legacyCatalog ? <Navigate to={`/products${search}`} replace /> : <Storefront />} />
          <Route path="/products" element={<CatalogPage />} />
          <Route path="/products/:id" element={<ProductPage openCart={() => setCartOpen(true)} />} />
          <Route path="/account" element={<Account />} />
          <Route path="/account/confirm" element={<ConfirmAccount />} />
          <Route path="/orders" element={<CustomerOrders />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="*" element={<div className="container interior"><h1>Page not found</h1><Link className="button button-dark" to="/">Back to the pantry <ArrowRight size={17} /></Link></div>} />
        </Routes>
      </main>
      <footer className="footer">
        <div className="container footer-inner">
          <div><Brand /><p>Good things from the island.</p></div>
          <Link to="/products">Shop the pantry <ArrowRight size={15} /></Link>
          <span className="footer-note"><Leaf size={15} aria-hidden="true" /> From Sri Lanka, with love.</span>
        </div>
      </footer>
      {cartOpen && <CartDrawer key={profile ? `${profile.id}:${profile.role}` : 'guest'} onClose={() => setCartOpen(false)} />}
    </>
  );
}

function Brand() {
  return <Link to="/" className="brand" aria-label="Jayarasa Mix & Nut home"><img className="brand-logo" src={jayarasaLogo} alt="" width="52" height="52" /><span>Jayarasa<span className="brand-caption">MIX &amp; NUT</span></span></Link>;
}
