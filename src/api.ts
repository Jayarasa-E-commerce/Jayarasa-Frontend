export type Credentials = { email: string; password: string };

export type Role = 'CUSTOMER' | 'WORKER' | 'ADMIN';
export type Profile = { id: string; email: string; full_name: string | null; phone: string | null; role: Role };
export type Category = { id: string; name: string; slug: string };
export type Variant = {
  id: string; product_id: string; package_size_id: string; package_size_name: string;
  price: string; stock_quantity: number; is_active: boolean;
};
export type Product = {
  id: string; category_id: string; name: string; slug: string; description: string | null;
  image_url: string | null; variants: Variant[];
};

export function managedProductPhotoURL(value: unknown): string | null {
  return typeof value === 'string' && /^\/api\/product-photos\/[0-9a-f]{64}\.(?:jpg|png)$/.test(value) ? value : null;
}

export type CartLine = {
  id: string; product_variant_id: string; quantity: number; product_name: string; package_size_name: string;
  unit_price: string; subtotal: string; stock_quantity: number; available: boolean;
};
export type Cart = { items: CartLine[]; subtotal: string };
export const fulfillment = ['PENDING', 'PROCESSING', 'READY_FOR_DISPATCH', 'DISPATCHED', 'COMPLETED'] as const;
export type OrderStatus = (typeof fulfillment)[number] | 'CANCELLED';
export type Order = {
  id: string; order_number: string; status: OrderStatus; customer_name: string; customer_phone: string;
  delivery_address: string; subtotal: string; delivery_fee: string; total: string; created_at: string;
};
export type OrderDetail = Order & {
  items: { id: string; product_name: string; package_size_name: string; quantity: number; subtotal: string }[];
};
export type Delivery = { customer_name: string; phone: string; delivery_address: string };
export type Pagination = { page: number; limit: number; total: number; total_pages: number };

export type RequestOptions = { method?: string; body?: unknown; key?: string; signal?: AbortSignal; accountID?: string };
type Envelope<T> = { data: T; error?: string; pagination?: Pagination };

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  const { method, body, key, signal, accountID } = options;
  const headers = new Headers({ Accept: 'application/json' });
  const form = body instanceof FormData ? body : null;
  if (body !== undefined && !form) headers.set('Content-Type', 'application/json');
  if (accountID) headers.set('X-Account-ID', accountID);
  if (key) headers.set('Idempotency-Key', key);
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, headers, signal, credentials: 'same-origin', body: form ?? (body === undefined ? undefined : JSON.stringify(body)) });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (!navigator.onLine) throw new ApiError('You appear to be offline. Please check your internet connection.', 0);
    if (error instanceof TypeError) throw new ApiError('Unable to connect to the store. Please try again.', 0);
    throw error;
  }
  if (response.status === 204) return { data: undefined as T };
  const result = response.headers.get('content-type')?.includes('application/json') ? await response.json() as Envelope<T> : null;
  if (!response.ok || !result) {
    const fallback = response.status === 401 ? 'Your session has expired. Please sign in again.' : response.status === 403 ? 'You do not have permission to perform this action.' : response.status === 404 ? 'The requested information could not be found.' : response.status >= 500 ? 'The store is temporarily unavailable.' : 'The request could not be completed.';
    throw new ApiError(result?.error || fallback, response.status);
  }
  return result;
}

export function message(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export function retryKey(previous: { signature: string; key: string } | null, body: unknown) {
  const signature = JSON.stringify(body);
  return previous?.signature === signature ? previous : { signature, key: crypto.randomUUID() };
}

const amounts = new Intl.NumberFormat('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (amount: string) => `Rs. ${amounts.format(Number(amount))}`;
export const date = (value: string) => new Intl.DateTimeFormat('en-LK', { dateStyle: 'medium' }).format(new Date(value));
export const statusLabel = (status: OrderStatus) => status.toLowerCase().replaceAll('_', ' ');
