import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError, message, request, retryKey } from './api';
import type { Cart, Credentials, Delivery, OrderDetail, Profile, RequestOptions } from './api';

type CheckoutState = { owner: string; status: 'placing' } | { owner: string; status: 'placed'; receipt: OrderDetail };

type Store = {
  profile: Profile | null; loading: boolean; accountError: string;
  signIn: (credentials: Credentials) => Promise<void>; signOut: () => Promise<void>;
  accountRequest: typeof request;
  refreshProfile: () => void; cart: Cart | null; cartError: string; cartBusy: boolean; refreshCart: () => void;
  changeCart: (path: string, method: string, body?: unknown) => Promise<void>;
  checkout: (delivery: Delivery) => Promise<void>;
  placingOrder: boolean; checkoutReceipt: OrderDetail | null; dismissCheckoutReceipt: () => void;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<{ profile: Profile | null; error?: string }>();
  const [cartState, setCartState] = useState<{ owner: string; cart?: Cart; error?: string }>();
  const [cartBusy, setCartBusy] = useState(false);
  const [checkoutState, setCheckoutState] = useState<CheckoutState>();
  const [accountVersion, setAccountVersion] = useState(0);
  const [cartVersion, setCartVersion] = useState(0);
  const accountRead = useRef<AbortController | null>(null);
  const cartRead = useRef<AbortController | null>(null);
  const sessionOwner = useRef<string | undefined>(undefined);
  const sessionVersion = useRef(0);
  const checkoutKey = useRef<{ owner: string; signature: string; key: string } | null>(null);
  const profile = account?.profile ?? null;
  const owner = profile?.id;
  const activeCart = cartState?.owner === owner ? cartState : undefined;
  const customer = profile?.role === 'CUSTOMER';
  const activeCheckout = customer && checkoutState?.owner === owner ? checkoutState : undefined;

  const refreshProfile = useCallback(() => setAccountVersion((version) => version + 1), []);

  const applyProfile = useCallback((next: Profile | null, newSession = false) => {
    if (newSession || sessionOwner.current !== next?.id) {
      sessionOwner.current = next?.id;
      sessionVersion.current++;
      cartRead.current?.abort();
      checkoutKey.current = null;
      setCartState(undefined);
      setCartBusy(false);
      setCheckoutState(undefined);
      setCartVersion((version) => version + 1);
    }
    setAccount({ profile: next });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    accountRead.current = controller;
    request<Profile>('/me', { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) applyProfile(data); })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) applyProfile(null);
        else setAccount((current) => ({ profile: current?.profile ?? null, error: message(error) }));
      });
    return () => controller.abort();
  }, [accountVersion, applyProfile]);

  useEffect(() => {
    window.addEventListener('focus', refreshProfile);
    return () => window.removeEventListener('focus', refreshProfile);
  }, [refreshProfile]);

  const accountRequest = useCallback(async <T,>(path: string, options: RequestOptions = {}) => {
    if (!owner) throw new Error('Sign in to continue.');
    const version = sessionVersion.current;
    try {
      return await request<T>(path, { ...options, accountID: owner });
    } catch (error) {
      if (version === sessionVersion.current && sessionOwner.current === owner && !options.signal?.aborted &&
          error instanceof ApiError && (error.status === 401 || error.status === 412)) {
        accountRead.current?.abort();
        applyProfile(null);
        refreshProfile();
      }
      throw error;
    }
  }, [owner, applyProfile, refreshProfile]);

  async function signIn(credentials: Credentials) {
    const { data } = await request<Profile>('/auth/signin', { method: 'POST', body: credentials });
    accountRead.current?.abort();
    applyProfile(data, true);
  }

  async function signOut() {
    await request('/auth/signout', { method: 'POST' });
    accountRead.current?.abort();
    applyProfile(null, true);
  }

  const refreshCart = useCallback(() => setCartVersion((version) => version + 1), []);

  const showCartError = useCallback((owner: string, error: unknown) => {
    setCartState((current) => ({ owner, cart: current?.owner === owner ? current.cart : undefined, error: message(error) }));
  }, []);

  function dismissCheckoutReceipt() {
    setCheckoutState((current) => current?.status === 'placed' ? undefined : current);
  }

  useEffect(() => {
    if (!owner || !customer) return;
    const controller = new AbortController();
    cartRead.current = controller;
    accountRequest<Cart>('/cart', { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setCartState({ owner, cart: data }); })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) showCartError(owner, error);
      });
    return () => controller.abort();
  }, [owner, customer, cartVersion, accountRequest, showCartError]);

  async function changeCart(path: string, method: string, body?: unknown) {
    if (!owner || !customer) throw new Error('Sign in with a customer account to change your cart.');
    const version = sessionVersion.current;
    cartRead.current?.abort();
    setCartBusy(true);
    try {
      await accountRequest(path, { method, body });
      if (method === 'POST' && version === sessionVersion.current) dismissCheckoutReceipt();
    } finally {
      if (version === sessionVersion.current) {
        try {
          const { data } = await accountRequest<Cart>('/cart');
          if (version === sessionVersion.current) setCartState({ owner, cart: data });
        } catch (error) {
          if (version === sessionVersion.current) showCartError(owner, error);
        }
        if (version === sessionVersion.current) setCartBusy(false);
      }
    }
  }

  async function checkout(delivery: Delivery) {
    if (!owner || !customer) throw new Error('Sign in with a customer account to place an order.');
    const version = sessionVersion.current;
    const key = retryKey(checkoutKey.current?.owner === owner ? checkoutKey.current : null, delivery);
    checkoutKey.current = { owner, ...key };
    setCartBusy(true);
    setCheckoutState({ owner, status: 'placing' });
    try {
      const { data } = await accountRequest<OrderDetail>('/orders', { method: 'POST', body: delivery, key: key.key });
      if (version !== sessionVersion.current) throw new Error('Your signed-in account changed.');
      checkoutKey.current = null;
      setCartState({ owner, cart: { items: [], subtotal: '0.00' } });
      setCheckoutState({ owner, status: 'placed', receipt: data });
    } finally {
      if (version === sessionVersion.current) {
        setCheckoutState((current) => current?.status === 'placing' ? undefined : current);
        refreshCart();
        setCartBusy(false);
      }
    }
  }

  return (
    <StoreContext.Provider value={{
      profile, loading: account === undefined, signIn, signOut, accountRequest,
      accountError: account?.error ?? '', refreshProfile,
      cart: customer ? activeCart?.cart ?? null : null, cartError: activeCart?.error ?? '', cartBusy, refreshCart, changeCart, checkout,
      placingOrder: activeCheckout?.status === 'placing',
      checkoutReceipt: activeCheckout?.status === 'placed' ? activeCheckout.receipt : null, dismissCheckoutReceipt,
    }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('StoreProvider is required');
  return store;
}
