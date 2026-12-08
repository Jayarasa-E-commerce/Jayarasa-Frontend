import { ArrowRight, Leaf, Menu, Search, ShoppingBag, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useMatch, useNavigate, useNavigationType } from 'react-router-dom';
import type { Location } from 'react-router-dom';
import { Account, ConfirmAccount } from './Account';
import { CatalogPage } from './CatalogPage';
import { categoryPath, pantryCategories } from './catalog';
import { CartDrawer, CustomerOrders } from './Customer';
import { OrderHelp, ProductPage, Storefront } from './Storefront';
import { Staff } from './Staff';
import { useStore } from './session';
import jayarasaLogo from './assets/Jayarasa Logo.png';

export function App() {
  const { profile, cart } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const lastScrollTarget = useRef('');
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const cartOpen = useMatch('/cart') !== null;
  const cartBackground: Location | undefined = cartOpen ? location.state?.cartBackground : undefined;
  const { pathname, hash, search } = cartBackground ?? location;
  const currentPath = location.pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const params = new URLSearchParams(search);
  const searchQuery = pathname === '/products' ? params.get('q') ?? '' : '';
  const legacyCatalog = hash === '#catalog' || params.has('q') || params.has('category') || params.has('page');
  const count = cart?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;

  useEffect(() => {
    const target = pathname + hash;
    if (lastScrollTarget.current === target) return;
    if (!hash) {
      lastScrollTarget.current = target;
      if (navigationType !== 'POP') window.scrollTo(0, 0);
      return;
    }
    const frame = requestAnimationFrame(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView();
      lastScrollTarget.current = target;
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash, navigationType]);

  useEffect(() => setMenuOpen(false), [location.key]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('search')).trim();
    setMenuOpen(false);
    navigate(`/products${query ? `?${new URLSearchParams({ q: query })}` : ''}`);
  }

  function openCart() {
    if (!cartOpen) navigate('/cart', { state: { cartBackground: location } });
  }

  function closeCart() {
    if (cartBackground) navigate(-1);
    else navigate('/products', { replace: true });
  }

  const staff = profile && profile.role !== 'CUSTOMER';

  return (
    <>
      <a className="skip" href="#main-content" onClick={(event) => {
        const main = document.getElementById('main-content');
        if (!main) return;
        event.preventDefault();
        setMenuOpen(false);
        main.focus({ preventScroll: true });
        main.scrollIntoView();
      }}>Skip to content</a>
      <header className="header" onKeyDown={(event) => {
        if (event.key !== 'Escape' || !menuOpen) return;
        event.preventDefault();
        setMenuOpen(false);
        menuButton.current?.focus();
      }}>
        <div className="container header-inner">
          <button ref={menuButton} className="icon-button mobile-menu" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-controls="main-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X /> : <Menu />}</button>
          <Brand onClick={() => setMenuOpen(false)} />
          <form className="header-search" onSubmit={submitSearch} role="search" aria-label="Site search" key={searchQuery}>
            <button type="submit" className="icon-button" aria-label="Submit site search"><Search size={19} /></button>
            <label className="visually-hidden" htmlFor="site-search">Search the pantry</label>
            <input id="site-search" name="search" type="search" defaultValue={searchQuery} placeholder="Search cashews, cardamom, cake ingredients…" />
          </form>
          <div className="header-actions">
            <Link className="header-action" to="/account" aria-label={profile ? 'My account' : 'Sign in'} aria-current={currentPath === '/account' || currentPath === '/account/confirm' ? 'page' : undefined}><UserRound size={19} /><span>Account</span></Link>
            <Link className="header-action cart-action" to="/cart" state={cartOpen ? location.state : { cartBackground: location }} aria-label={`Open cart (${count} items)`} aria-current={cartOpen ? 'page' : undefined}><ShoppingBag size={19} /><span>Cart ({count})</span><small aria-hidden="true">{count}</small></Link>
          </div>
        </div>
        <div className={`nav-shell${menuOpen ? ' nav-open' : ''}`}><nav id="main-navigation" className="container nav" aria-label="Main navigation" onClick={() => setMenuOpen(false)}>
          <Link to="/products" aria-current={(currentPath === '/products' && !params.has('category')) || /^\/products\/[^/]+$/.test(currentPath) ? 'page' : undefined}>Shop all</Link>
          {pantryCategories.map((category) => <Link key={category.key} aria-current={currentPath === '/products' && params.get('category') === `pantry:${category.key}` ? 'page' : undefined} to={categoryPath(category.key)}>{category.label ?? category.name}</Link>)}
          <Link to="/#bulk" aria-current={currentPath === '/' && hash === '#bulk' ? 'location' : undefined}>Bulk &amp; shop orders</Link>
          {staff ? <Link to="/staff" aria-current={currentPath === '/staff' ? 'page' : undefined}>Staff dashboard</Link> : <Link to="/orders" aria-current={currentPath === '/orders' ? 'page' : undefined}>Track order</Link>}
          <Link to="/help" aria-current={currentPath === '/help' ? 'page' : currentPath === '/' && hash === '#help' ? 'location' : undefined}>Help</Link>
        </nav></div>
      </header>
      <main id="main-content" tabIndex={-1}>
        <Routes location={cartBackground}>
          <Route path="/" element={legacyCatalog ? <Navigate to={`/products${search}`} replace /> : <Storefront />} />
          <Route path="/products" element={<CatalogPage />} />
          <Route path="/products/:id" element={<ProductPage openCart={openCart} />} />
          <Route path="/help" element={<OrderHelp standalone />} />
          <Route path="/cart" element={<CatalogPage />} />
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
      {cartOpen && <CartDrawer key={profile ? `${profile.id}:${profile.role}` : 'guest'} onClose={closeCart} />}
    </>
  );
}

function Brand({ onClick }: { onClick?: () => void }) {
  return <Link to="/" className="brand" aria-label="Jayarasa Mix & Nut home" onClick={onClick}><img className="brand-logo" src={jayarasaLogo} alt="" width="52" height="52" /><span>Jayarasa<span className="brand-caption">MIX &amp; NUT</span></span></Link>;
}
