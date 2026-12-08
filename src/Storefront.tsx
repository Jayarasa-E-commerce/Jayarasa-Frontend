import { ArrowLeft, ArrowRight, BadgeCheck, CircleCheck, Leaf, MessageCircle, ShoppingBag, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { managedProductPhotoURL, message, money, request } from './api';
import type { Product } from './api';
import { categoryPath, pantryCategories, productPhoto, shelfPrice, stockLabels, useCatalog } from './catalog';
import type { CatalogItem } from './catalog';
import { useStore } from './session';
import heroPhoto from './assets/storefront/home-hero.webp';

export function Storefront() {
  const { items, error, preview, loading, retry } = useCatalog(true);
  const favourite = items.find((item) => item.product && /cashew/i.test(item.name));

  return <>
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow">Packed fresh in Sri Lanka</p>
        <h1 id="hero-title">Pantry goodness, packed with care.</h1>
        <p>Premium nuts, fragrant spices, dried fruits and baking essentials—freshly packed for your home, café or shop.</p>
        <div className="hero-ctas"><Link to="/products" className="button button-dark"><ArrowRight size={17} aria-hidden="true" /> Shop</Link><Link to="/#bulk" className="button button-outline">Order for your shop</Link></div>
      </div>
      <div className="hero-media">
        <img className="hero-art" src={heroPhoto} alt="A yellow Jayarasa bag surrounded by bowls of nuts, dried fruits and spices" width="1152" height="1152" fetchPriority="high" />
        <Link to={favourite ? `/products/${favourite.id}` : categoryPath('nuts')} className="hero-feature">
          <p className="eyebrow">This week’s favourite</p><h2>{favourite?.name ?? 'Spicy Cashews'}</h2>
          <span>{favourite ? `From ${shelfPrice(favourite.price)}` : 'Explore our nut selection'}</span>
        </Link>
      </div>
    </section>
    <div className="benefits-shell"><section className="container benefits" aria-label="About our store">
      <Benefit icon={<CircleCheck />} title="Packed fresh" text="Food-safe sealed packs" />
      <Benefit icon={<Truck />} title="Islandwide delivery" text="Free delivery across Sri Lanka" />
      <Benefit icon={<BadgeCheck />} title="Quality checked" text="Sourced with care" />
      <Benefit icon={<MessageCircle />} title="Order help" text="Checkout and delivery" href="/help" />
    </section></div>

    <section id="categories" className="home-categories"><div className="container home-section">
      <div className="home-heading"><p className="eyebrow">Explore the pantry</p><h2>Find your everyday favourites</h2><p>Carefully sourced, hygienically packed and ready for kitchens of every size.</p></div>
      <div className="pantry-grid">{pantryCategories.map((category) => <Link className="pantry-card" key={category.key} to={categoryPath(category.key)}>
        <img src={category.image} alt="" loading="lazy" /><div><h3>{category.name}</h3><p>{category.description}</p></div><ArrowRight size={18} aria-hidden="true" />
      </Link>)}</div>
    </div></section>

    <section id="favourites" className="home-featured"><div className="container home-section">
      <div className="home-heading with-action"><div><p className="eyebrow">Most loved</p><h2>{preview ? 'Bestsellers, packed fresh' : 'Pantry favourites, packed fresh'}</h2><p>Popular choices for snacking, gifting and everyday cooking.</p></div><Link to="/products" className="button button-outline">View all products <ArrowRight size={16} /></Link></div>
      <CatalogStatus preview={preview} error={error} retry={retry} />
      {loading ? <ShelfLoading /> : <div className="shelf-grid">{items.slice(0, 4).map((item) => <ShelfCard key={item.id} item={item} showAction />)}</div>}
    </div></section>

    <section id="story" className="story"><div className="container story-inner"><div><p className="eyebrow">Our story</p><h2>A taste of home.</h2></div><div><p>Jayarasa Mix &amp; Nut brings the Sri Lankan pantry to the everyday table. Open a bag, add a pinch, pass the plate. Good food is always better shared.</p><Link to="/products" className="text-button">Shop the pantry <ArrowRight size={16} /></Link></div></div></section>
    <section id="bulk" className="container home-section home-help"><div className="home-heading"><p className="eyebrow">For your business</p><h2>Bulk &amp; shop orders</h2><p>Shopping for a café, shop or event? Browse the available pack sizes on each product and add the quantities you need to your cart.</p></div><Link to="/products" className="button button-dark">Browse pack sizes <ArrowRight size={16} /></Link></section>
    <OrderHelp />
  </>;
}

export function OrderHelp({ standalone = false }: { standalone?: boolean }) {
  const Heading = standalone ? 'h1' : 'h2';
  return <section id={standalone ? undefined : 'help'} className="help-shell" aria-labelledby="order-help-title">
    <div className={`container ${standalone ? 'interior' : 'home-section'} home-help`}>
      <div className="home-heading">
        <p className="eyebrow">Good to know</p>
        <Heading id="order-help-title">Order help</Heading>
        <p>Delivery is free across Sri Lanka. Pay when your order arrives, and sign in to follow its progress.</p>
        {standalone && <p>To place an order, choose a pack size, sign in to add it to your cart, and enter your delivery details at checkout.</p>}
      </div>
      <Link to="/orders" className="button button-outline">Track an order <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
  </section>;
}

function Benefit({ icon, title, text, href }: { icon: ReactNode; title: string; text: string; href?: string }) {
  const content = <><span className="benefit-icon" aria-hidden="true">{icon}</span><div><strong>{title}</strong><p>{text}</p></div></>;
  return href ? <Link className="benefit" to={href}>{content}</Link> : <div className="benefit">{content}</div>;
}

export function CatalogStatus({ preview, error, retry }: { preview: boolean; error: string; retry: () => void }) {
  if (!preview) return null;
  return <div className="notice catalog-notice" role={error ? 'alert' : 'status'}>
    <span><strong>Catalog preview.</strong> {error ? 'The live catalog is temporarily unavailable.' : 'Sample products are shown until the live catalog is stocked.'} Sample items cannot be purchased.</span>
    {error && <button className="text-button" type="button" onClick={retry}>Try again</button>}
  </div>;
}

export function ShelfLoading() {
  return <div className="shelf-grid" role="status" aria-label="Loading products">{[1, 2, 3, 4].map((index) => <div className="skeleton" key={index} />)}</div>;
}

export function ShelfCard({ item, showAction = false }: { item: CatalogItem; showAction?: boolean }) {
  const location = useLocation();
  const variantQuery = item.priceVariantId ? `?${new URLSearchParams({ variant: item.priceVariantId })}` : '';
  const href = `/products/${item.id}${variantQuery}`;
  const back = { back: location.pathname + location.search };
  const photo = <div className={`shelf-photo ${item.stock}`}>
    <ProductImage name={item.name} url={item.product?.image_url} fallback={item.image} />
    <span className={`stock-pill ${item.stock}`}>{stockLabels[item.stock]}</span>
  </div>;

  return <article className="shelf-card">
    {item.product ? <Link className="shelf-photo-link" to={href} state={back} aria-label={`View ${item.name}`}>{photo}</Link> : photo}
    <div className="shelf-copy">
      <p className="eyebrow">{item.category}</p>
      <h3>{item.product ? <Link to={href} state={back}>{item.name}</Link> : item.name}</h3>
      <p className="shelf-sizes">{item.sizes.join(' · ')}</p>
      <p className="shelf-price">from <strong>{shelfPrice(item.price)}</strong></p>
      {showAction && item.product && <Link className="button button-outline" to={href} state={back}>{item.stock === 'out-of-stock' ? 'View details' : 'Choose pack size'}</Link>}
    </div>
  </article>;
}

export function ProductPage({ openCart }: { openCart: () => void }) {
  const { id } = useParams();
  const location = useLocation();
  const [result, setResult] = useState<{ id?: string; product?: Product; error?: string }>({});
  useEffect(() => {
    const controller = new AbortController();
    request<Product>(`/products/${encodeURIComponent(id ?? '')}`, { signal: controller.signal })
      .then(({ data }) => setResult({ id, product: data }))
      .catch((error: unknown) => { if (!controller.signal.aborted) setResult({ id, error: message(error) }); });
    return () => controller.abort();
  }, [id]);

  const product = result.id === id ? result.product : undefined;
  const back = typeof location.state?.back === 'string' && /^\/(?:products(?:\?|$)|$)/.test(location.state.back) ? location.state.back : '/products';
  return <section className="container interior">
    <Link className="back-link" to={back}><ArrowLeft size={16} /> Back to the pantry</Link>
    {product ? <div className="product-detail"><ProductImage key={product.id} name={product.name} url={product.image_url} fallback={productPhoto(product)} /><div className="detail-copy"><p className="eyebrow"><span /> Jayarasa Mix &amp; Nut</p><h1>{product.name}</h1>{product.description && <p>{product.description}</p>}<Purchase key={product.id} product={product} openCart={openCart} /><p className="small-note"><Truck size={17} /> Free delivery · Cash on delivery</p></div></div>
      : result.id === id && result.error ? <p role="alert" className="notice danger">{result.error}</p> : <p role="status">Loading product…</p>}
  </section>;
}

function ProductImage({ name, url, fallback }: { name: string; url?: string | null; fallback: string }) {
  const [failed, setFailed] = useState<string[]>([]);
  const source = [managedProductPhotoURL(url), fallback].find((candidate) => candidate && !failed.includes(candidate));
  return source ? <img className="product-photo" src={source} alt={name} width="480" height="400" loading="lazy" onError={() => setFailed((previous) => [...previous, source])} />
    : <div className="product-photo product-placeholder" aria-hidden="true"><Leaf size={48} strokeWidth={1} /></div>;
}

function Purchase({ product, openCart }: { product: Product; openCart: () => void }) {
  const { profile, loading, cartBusy, changeCart } = useStore();
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const selected = params.get('variant');
  const variant = product.variants.find((item) => item.id === selected) ?? product.variants.find((item) => item.stock_quantity > 0) ?? product.variants[0];

  function variantParams(id: string) {
    const next = new URLSearchParams(params);
    next.set('variant', id);
    return next;
  }

  async function add() {
    if (!variant) return;
    if (!profile) {
      const returnTo = `${location.pathname}?${variantParams(variant.id)}${location.hash}`;
      navigate('/account', { state: { returnTo, returnState: location.state } });
      return;
    }
    setError('');
    try {
      await changeCart('/cart/items', 'POST', { product_variant_id: variant.id, quantity: 1 });
      openCart();
    } catch (cause) { setError(message(cause)); }
  }

  if (!variant) return <p className="small-note">Unavailable</p>;
  return <div className="purchase">
    <div className="purchase-controls"><strong>{money(variant.price)}</strong><select aria-label={`Package size for ${product.name}`} value={variant.id} onChange={(event) => setParams(variantParams(event.target.value), { replace: true, state: location.state })}>
      {product.variants.map((item) => <option key={item.id} value={item.id}>{item.package_size_name}{item.stock_quantity < 1 ? ' · Out of stock' : ''}</option>)}
    </select></div>
    {(!profile || profile.role === 'CUSTOMER') && <button type="button" className="button button-dark" disabled={variant.stock_quantity < 1 || cartBusy || loading} onClick={add}><ShoppingBag size={17} />{variant.stock_quantity < 1 ? 'Out of stock' : profile ? 'Add to cart' : 'Sign in to add'}</button>}
    {error && <p className="field-error" role="alert">{error}</p>}
  </div>;
}
