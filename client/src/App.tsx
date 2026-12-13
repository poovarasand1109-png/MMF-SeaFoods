import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Anchor, Fish, ShoppingBasket, UserRound, LogOut, Search, Plus, Pencil, Trash2, RefreshCw, X, ShieldCheck, Users, Upload, CheckCircle2, Check, ArrowLeft } from 'lucide-react';

type Role = 'admin' | 'customer';
type User = { id: string; username: string; displayName: string; role: Role };
type Product = { _id: string; name: string; localName?: string; description?: string; category: string; price: number; priceType: 'per-kg' | 'fixed'; imageUrl?: string; available: boolean; isSample?: boolean };
type OrderItem = { name: string; quantity: number; unitPrice: number; priceType: string; lineTotal: number };
type Order = { _id: string; orderNumber: string; customerName: string; phone: string; items: OrderItem[]; total: number; status: string; paymentStatus: string; paymentReference?: string; notes?: string; createdAt: string };
type Customer = { _id: string; username: string; displayName: string; active: boolean };
const categories = ['All', 'Sea Fish', 'Freshwater Fish', 'Prawns & Shellfish', 'Other Seafood'];
const money = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const priceLabel = (p: Product) => `${money(p.price)}${p.priceType === 'per-kg' ? ' / kg' : ' / item'}`;

async function api<T>(url: string, token = '', options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Request failed.');
  return data as T;
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('tjm-token') || '');
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [tab, setTab] = useState<'shop' | 'login' | 'cart' | 'admin' | 'orders' | 'customers'>(() => localStorage.getItem('tjm-token') ? 'admin' : 'shop');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<Record<string, number>>(() => { try { return JSON.parse(localStorage.getItem('tjm-cart') || '{}'); } catch { return {}; } });
  const [notice, setNotice] = useState('');
  const [addedProductId, setAddedProductId] = useState('');
  const [cartPulse, setCartPulse] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(() => { try { const saved = localStorage.getItem('tjm-current-order'); return saved ? JSON.parse(saved) as Order : null; } catch { return null; } });
  const [paymentRef, setPaymentRef] = useState('');
  const [isEditingOrderDetails, setIsEditingOrderDetails] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({ name: '', localName: '', description: '', category: 'Sea Fish', price: '0', priceType: 'per-kg', imageUrl: '', available: true });
  const [customerForm, setCustomerForm] = useState({ username: '', displayName: '', password: '' });
  const [login, setLogin] = useState({ username: '', password: '' });

  const loadProducts = useCallback(async () => { const data = await api<Product[]>('/api/products'); setProducts(data); }, []);
  const loadAdminData = useCallback(async (auth: string) => {
    const [o, c] = await Promise.all([api<Order[]>('/api/orders', auth), api<Customer[]>('/api/auth/customers', auth)]);
    setOrders(o); setCustomers(c);
  }, []);

  useEffect(() => { loadProducts().catch(e => setError(e.message)); }, [loadProducts]);
  useEffect(() => { localStorage.setItem('tjm-cart', JSON.stringify(cart)); }, [cart]);
  useEffect(() => { if (currentOrder) localStorage.setItem('tjm-current-order', JSON.stringify(currentOrder)); else localStorage.removeItem('tjm-current-order'); }, [currentOrder]);
  useEffect(() => {
    if (!token) { setUser(null); return; }
    api<{ user: User }>('/api/auth/me', token).then(r => { setUser(r.user); if (r.user.role === 'admin') setTab('admin'); }).catch(() => { localStorage.removeItem('tjm-token'); setToken(''); setUser(null); setTab('shop'); });
  }, [token]);
  useEffect(() => {
    if (!user) return;
    if (user.role === 'admin') loadAdminData(token).catch(e => setError(e.message));
    else api<{ user: User }>('/api/auth/me', token).then(r => setUser(r.user)).catch(() => undefined);
  }, [user?.id, token, user?.role, loadAdminData]);
  useEffect(() => {
    const timer = window.setInterval(() => { loadProducts().catch(() => undefined); if (user?.role === 'admin') loadAdminData(token).catch(() => undefined); }, 5000);
    return () => window.clearInterval(timer);
  }, [loadProducts, user?.role, loadAdminData, token]);

  const visibleProducts = useMemo(() => products.filter(p => (category === 'All' || p.category === category) && `${p.name} ${p.localName || ''}`.toLowerCase().includes(search.toLowerCase())), [products, category, search]);
  const cartItems = products.filter(p => cart[p._id] && p.available);
  const cartTotal = cartItems.reduce((sum, p) => sum + p.price * cart[p._id], 0);
  const addToCart = (id: string) => {
    // Starting a fresh cart after a completed order must show the new cart,
    // not the previous order's payment confirmation.
    if (currentOrder && !Object.values(cart).some(quantity => quantity > 0)) {
      setCustomerName('');
      setPhone('');
      setNotes('');
    }
    setIsEditingOrderDetails(false);
    setCart(old => ({ ...old, [id]: (old[id] || 0) + 1 }));
    setAddedProductId(id);
    setCartPulse(true);
    const productName = products.find(product => product._id === id)?.name || 'Product';
    flash(`${productName} added to your cart.`);
    window.setTimeout(() => setAddedProductId(current => current === id ? '' : current), 1400);
    window.setTimeout(() => setCartPulse(false), 650);
  };
  const updateQty = (id: string, qty: number) => setCart(old => { const next = { ...old }; if (qty <= 0) delete next[id]; else next[id] = qty; return next; });
  const logout = () => { localStorage.removeItem('tjm-token'); setToken(''); setUser(null); setTab('shop'); setCurrentOrder(null); };
  const flash = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 3500); };

  async function doLogin(e: FormEvent) {
    e.preventDefault(); setError(''); setLoading(true);
    try { const result = await api<{ token: string; user: User }>('/api/auth/login', '', { method: 'POST', body: JSON.stringify(login) }); localStorage.setItem('tjm-token', result.token); setToken(result.token); setUser(result.user); setTab(result.user.role === 'admin' ? 'admin' : 'shop'); setLogin({ username: '', password: '' }); }
    catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }
  function resetProductForm() { setEditing(null); setProductForm({ name: '', localName: '', description: '', category: 'Sea Fish', price: '0', priceType: 'per-kg', imageUrl: '', available: true }); }
  function startEdit(p: Product) { setEditing(p); setProductForm({ name: p.name, localName: p.localName || '', description: p.description || '', category: p.category, price: String(p.price), priceType: p.priceType, imageUrl: p.imageUrl || '', available: p.available }); setTab('admin'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  async function uploadImage(file?: File) {
    if (!file) return;
    const form = new FormData(); form.append('image', file);
    try { const result = await api<{ imageUrl: string }>('/api/products/upload', token, { method: 'POST', body: form }); setProductForm(f => ({ ...f, imageUrl: result.imageUrl })); flash('Image uploaded. Save the product to publish it.'); }
    catch (e) { setError((e as Error).message); }
  }
  async function saveProduct(e: FormEvent) {
    e.preventDefault(); setError('');
    const payload = { ...productForm, price: Number(productForm.price) };
    try {
      if (editing) await api(`/api/products/${editing._id}`, token, { method: 'PUT', body: JSON.stringify(payload) });
      else await api('/api/products', token, { method: 'POST', body: JSON.stringify(payload) });
      await loadProducts(); resetProductForm(); flash('Product saved. Customer catalogue is updated.');
    } catch (e) { setError((e as Error).message); }
  }
  async function deleteProduct(p: Product) {
    if (!window.confirm(`Delete ${p.name}?`)) return;
    try { await api(`/api/products/${p._id}`, token, { method: 'DELETE' }); await loadProducts(); flash('Product deleted.'); }
    catch (e) { setError((e as Error).message); }
  }
  async function createCustomer(e: FormEvent) {
    e.preventDefault();
    try { await api('/api/auth/customers', token, { method: 'POST', body: JSON.stringify(customerForm) }); setCustomerForm({ username: '', displayName: '', password: '' }); await loadAdminData(token); flash('Customer account created. Share the login details securely.'); }
    catch (e) { setError((e as Error).message); }
  }
  async function toggleCustomer(c: Customer) {
    try { await api(`/api/auth/customers/${c._id}/active`, token, { method: 'PATCH', body: JSON.stringify({ active: !c.active }) }); await loadAdminData(token); }
    catch (e) { setError((e as Error).message); }
  }
  async function placeOrder(e: FormEvent) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      if (currentOrder && isEditingOrderDetails) {
        const updated = await api<Order>(`/api/orders/${currentOrder._id}/customer-details`, '', { method: 'PATCH', body: JSON.stringify({ customerName, phone, notes }) });
        setCurrentOrder(updated); setIsEditingOrderDetails(false); setTab('cart'); flash('Customer details updated. Your existing order number is unchanged.');
      } else {
        const order = await api<Order>('/api/orders', '', { method: 'POST', body: JSON.stringify({ customerName, phone, notes, items: cartItems.map(p => ({ productId: p._id, quantity: cart[p._id] })) }) });
        setCurrentOrder(order); setPaymentRef(''); setCart({}); setTab('cart'); flash('Order placed. Complete the payment step below.');
      }
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }
  function editCurrentOrderDetails() {
    if (!currentOrder) return;
    setCustomerName(currentOrder.customerName); setPhone(currentOrder.phone); setNotes(currentOrder.notes || '');
    setIsEditingOrderDetails(true); setTab('cart'); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function submitPaymentReference(e: FormEvent) {
    e.preventDefault(); if (!currentOrder) return;
    try { const updated = await api<Order>(`/api/orders/${currentOrder._id}/payment-reference`, token, { method: 'PATCH', body: JSON.stringify({ reference: paymentRef }) }); setCurrentOrder(updated); flash('Payment reference submitted for admin verification.'); }
    catch (e) { setError((e as Error).message); }
  }
  async function updateOrder(order: Order, patch: { status?: string; paymentStatus?: string }) {
    try { await api(`/api/orders/${order._id}/admin`, token, { method: 'PATCH', body: JSON.stringify(patch) }); await loadAdminData(token); flash('Order updated.'); }
    catch (e) { setError((e as Error).message); }
  }

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#home" onClick={() => setTab('shop')}><span className="brand-mark"><Fish size={26}/></span><span><b>MMF</b><small>SEA FOODS</small></span></a><nav><button className={tab === 'shop' ? 'nav-active' : ''} onClick={() => setTab('shop')}>Shop</button>{user?.role === 'admin' && <><button onClick={() => setTab('admin')}>Products</button><button onClick={() => setTab('orders')}>Orders</button></>}</nav><div className="top-actions">{user?.role === 'admin' ? <><span className="welcome"><UserRound size={15}/> {user.displayName}</span><button className="icon-btn" title="Log out" onClick={logout}><LogOut size={18}/></button></> : <button className="login-link" onClick={() => setTab('login')}><ShieldCheck size={16}/> Admin</button>}<button className={`cart-pill ${cartPulse ? 'cart-pulse' : ''}`} onClick={() => setTab('cart')} aria-label={`Open cart, ${Object.values(cart).reduce((a, b) => a + b, 0)} items`}>
        <ShoppingBasket size={17} className={cartPulse ? 'cart-icon-bounce' : ''}/> Cart
        <b key={Object.values(cart).reduce((a, b) => a + b, 0)} className="cart-count">{Object.values(cart).reduce((a, b) => a + b, 0)}</b>
      </button></div></header>

    {tab === 'login' && <main className="login-wrap"><form className="login-card" onSubmit={doLogin}><div className="round-icon"><ShieldCheck/></div><p className="eyebrow">SECURE ACCESS</p><h1>Welcome back</h1><p className="muted">Administrator access only. Sign in with the admin credentials.</p><label>Username<input required autoComplete="username" value={login.username} onChange={e => setLogin({ ...login, username: e.target.value })}/></label><label>Password<input required type="password" autoComplete="current-password" value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })}/></label><button className="primary full" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button><button type="button" className="text-btn" onClick={() => setTab('shop')}>Back to shop</button></form></main>}

    {tab === 'shop' && <><section className="hero"><div className="hero-wash"/><div className="hero-copy"><p className="eyebrow light">FRESH FROM THE COAST</p><h1>Good seafood.<br/><em>Good food.</em></h1><p>Explore the MMF Sea Foods collection. Browse today's catalogue and place your order with ease.</p><button className="hero-cta" onClick={() => document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' })}>Explore seafood <span>→</span></button></div><div className="hero-art"><div className="bubble b1"/><div className="bubble b2"/><div className="bubble b3"/><div className="fish-illustration">🐟</div><div className="fish-illustration fish-two">🐠</div><div className="wave wave-one"/><div className="wave wave-two"/></div><div className="hero-stamp"><Anchor size={16}/> COIMBATORE · Ukkadam Fish Market</div></section><main className="content" id="catalogue"><div className="section-heading"><div><p className="eyebrow">OUR COLLECTION</p><h2>Fish & Seafood</h2><p className="muted">Browse today's catalogue. Confirm final price and availability with the shop.</p></div><div className="searchbox"><Search size={17}/><input placeholder="Search fish…" value={search} onChange={e => setSearch(e.target.value)}/></div></div><div className="filters">{categories.map(c => <button key={c} className={category === c ? 'filter-active' : ''} onClick={() => setCategory(c)}>{c}</button>)}<button className="refresh-btn" onClick={() => loadProducts()}><RefreshCw size={14}/> Refresh</button></div><div className="product-grid">{visibleProducts.map((p, i) => <article className={`product-card ${!p.available ? 'sold-out' : ''}`} key={p._id}><div className="product-photo">{p.imageUrl ? <img src={p.imageUrl.startsWith('http') ? p.imageUrl : p.imageUrl} alt={p.name}/> : <div className={`fish-placeholder fish-${i % 4}`}>🐟</div>}<span className="category-tag">{p.category}</span>{!p.available && <span className="stock-tag">Out of stock</span>}</div><div className="product-info"><h3>{p.name}</h3>{p.localName && <p className="local-name">{p.localName}</p>}<p className="price">{priceLabel(p)}</p>{p.description && <p className="product-desc">{p.description}</p>}<button className={`add-btn ${addedProductId === p._id ? 'added' : ''}`} disabled={!p.available} onClick={() => addToCart(p._id)}>
                {!p.available ? 'Unavailable' : addedProductId === p._id ? 'Added to cart' : 'Add to cart'}
                {addedProductId === p._id ? <Check size={16}/> : <Plus size={16}/>}
              </button>{user?.role === 'admin' && <button className="text-btn" onClick={() => startEdit(p)}>Edit product</button>}</div></article>)}</div>{visibleProducts.length === 0 && <div className="empty-state">No seafood found. Try another search or category.</div>}{!user && <div className="login-nudge"><ShoppingBasket size={20}/><span>Browse freely and place your order. No customer account is required.</span></div>}</main></>}

    {tab === 'cart' && <main className="content page-content"><p className="eyebrow">YOUR SELECTION</p><h2>Shopping cart</h2>{currentOrder && !isEditingOrderDetails && !Object.values(cart).some(quantity => quantity > 0) ? <section className="payment-panel"><button type="button" className="secondary" onClick={editCurrentOrderDetails} aria-label="Back to customer details"><ArrowLeft size={16}/> Edit customer details</button><div className="success-heading"><CheckCircle2/><div><h3>Order {currentOrder.orderNumber} placed</h3><p className="muted">Your order has been received. You can pay using the QR below; MMF Sea Foods will confirm your order.</p><p className="tiny-note"><b>Customer:</b> {currentOrder.customerName} · <b>Phone:</b> {currentOrder.phone}</p></div></div><div className="payment-grid"><div className="qr-card"><p className="eyebrow">SCAN & PAY</p><img src="/upi-qr.jpg" alt="MMF Sea Foods UPI payment QR code"/><strong>THAHSIF SUBAIR MOHAMED ALI</strong><span>UPI ID: 919342077044@federal</span><small>Pay the order total: {money(currentOrder.total)}</small></div><div className="payment-instructions"><h3>Payment instructions</h3><ol><li>Open GPay, PhonePe or any UPI app.</li><li>Scan the QR code and enter <b>{money(currentOrder.total)}</b>.</li><li>Complete payment and copy the UPI transaction reference (UTR).</li><li>Submit the reference below. Admin will verify it manually.</li></ol><div className="status-note"><CheckCircle2/> Your order has been sent to MMF Sea Foods. The admin will confirm your order and payment directly.</div><p className="tiny-note">Please share your payment confirmation with MMF Sea Foods. The admin will verify the payment.</p></div></div><button className="secondary" onClick={() => { setCurrentOrder(null); setIsEditingOrderDetails(false); setTab('orders'); }}>View my orders</button></section> : <div className="cart-layout">{currentOrder && isEditingOrderDetails ? <section className="cart-list"><h3>Order summary · {currentOrder.orderNumber}</h3>{currentOrder.items.map((item, index) => <div className="cart-row" key={`${item.name}-${index}`}><div className="mini-fish">🐟</div><div className="cart-detail"><b>{item.name}</b><span>{money(item.unitPrice)} · Qty {item.quantity}</span></div><strong>{money(item.lineTotal)}</strong></div>)}<div className="total-line"><span>Order total</span><b>{money(currentOrder.total)}</b></div><button type="button" className="text-btn" onClick={() => setIsEditingOrderDetails(false)}><ArrowLeft size={14}/> Back to payment</button></section> : <section className="cart-list">{cartItems.length ? cartItems.map(p => <div className="cart-row" key={p._id}><div className="mini-fish">🐟</div><div className="cart-detail"><b>{p.name}</b><span>{priceLabel(p)}</span></div><div className="quantity"><button onClick={() => updateQty(p._id, cart[p._id] - 1)}>−</button><b>{cart[p._id]}</b><button onClick={() => updateQty(p._id, cart[p._id] + 1)}>+</button></div><strong>{money(p.price * cart[p._id])}</strong></div>) : <div className="empty-state">Your cart is empty. <button className="text-btn" onClick={() => setTab('shop')}>Browse seafood</button></div>}</section>}<form className="checkout-card" onSubmit={placeOrder}><h3>{isEditingOrderDetails ? 'Edit customer details' : 'Order details'}</h3><label>Customer name<input required value={customerName} onChange={e => setCustomerName(e.target.value)} /></label><label>Phone number<input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} /></label><label>Order notes (optional)<textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Pickup / delivery details or special request"/></label>{!currentOrder && <><div className="total-line"><span>Estimated total</span><b>{money(cartTotal)}</b></div><p className="tiny-note">Final price and availability may be confirmed by the shop before fulfilment.</p></>}<button className="primary full" disabled={loading || (!currentOrder && !cartItems.length)}>{loading ? 'Saving…' : isEditingOrderDetails ? 'Save customer details' : 'Place order'}</button>{isEditingOrderDetails && <p className="tiny-note">Your existing order will be updated. A duplicate order will not be created.</p>}</form></div>}</main>}

    {tab === 'admin' && user?.role === 'admin' && <main className="content page-content"><div className="section-heading"><div><p className="eyebrow">ADMIN CONTROL</p><h2>Product management</h2><p className="muted">Changes saved here appear in the customer catalogue.</p></div><button className="secondary" onClick={resetProductForm}><Plus size={16}/> Add product</button></div><div className="admin-layout"><form className="editor-card" onSubmit={saveProduct}><h3>{editing ? 'Edit product' : 'Add a product'}</h3><label>Product name<input required value={productForm.name} onChange={e => setProductForm({ ...productForm, name: e.target.value })}/></label><label>Local name (optional)<input value={productForm.localName} onChange={e => setProductForm({ ...productForm, localName: e.target.value })}/></label><label>Category<select value={productForm.category} onChange={e => setProductForm({ ...productForm, category: e.target.value })}>{categories.slice(1).map(c => <option key={c}>{c}</option>)}</select></label><div className="form-split"><label>Price (₹)<input required type="number" min="0" step="0.01" value={productForm.price} onChange={e => setProductForm({ ...productForm, price: e.target.value })}/></label><label>Price type<select value={productForm.priceType} onChange={e => setProductForm({ ...productForm, priceType: e.target.value })}><option value="per-kg">Per kg</option><option value="fixed">Fixed per item</option></select></label></div><label>Description<textarea value={productForm.description} onChange={e => setProductForm({ ...productForm, description: e.target.value })}/></label><label className="upload-box"><Upload size={18}/> Upload product photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => uploadImage(e.target.files?.[0])}/><small>JPG, PNG or WebP · maximum 5 MB</small></label>{productForm.imageUrl && <img className="image-preview" src={productForm.imageUrl} alt="Product preview"/>}<label className="checkbox-label"><input type="checkbox" checked={productForm.available} onChange={e => setProductForm({ ...productForm, available: e.target.checked })}/> Available for customers</label><div className="form-actions"><button className="primary">{editing ? 'Save changes' : 'Add product'}</button>{editing && <button type="button" className="secondary" onClick={resetProductForm}>Cancel</button>}</div></form><section className="manage-list"><div className="list-title"><h3>Current catalogue</h3><span>{products.length} products</span></div>{products.map(p => <div className="manage-row" key={p._id}><div className="manage-thumb">{p.imageUrl ? <img src={p.imageUrl} alt=""/> : '🐟'}</div><div className="manage-meta"><b>{p.name} {p.isSample && <small className="sample-label">SAMPLE</small>}</b><span>{priceLabel(p)} · {p.available ? 'Available' : 'Out of stock'}</span></div><button className="icon-btn" title="Edit" onClick={() => startEdit(p)}><Pencil size={16}/></button><button className="icon-btn danger" title="Delete" onClick={() => deleteProduct(p)}><Trash2 size={16}/></button></div>)}</section></div></main>}

    {tab === 'orders' && user && <main className="content page-content"><p className="eyebrow">ORDER MANAGEMENT</p><h2>{user.role === 'admin' ? 'Customer orders' : 'My orders'}</h2><div className="orders-list">{(user.role === 'admin' ? orders : []).map(o => <OrderCard key={o._id} order={o} admin onUpdate={updateOrder}/>) }{user.role === 'customer' && <CustomerOrders token={token}/ >}{user.role === 'admin' && !orders.length && <div className="empty-state">No orders received yet.</div>}</div></main>}

    {false && tab === 'customers' && user?.role === 'admin' && <main className="content page-content"><p className="eyebrow">ACCOUNT ACCESS</p><h2>Customer accounts</h2><div className="admin-layout customer-layout"><form className="editor-card" onSubmit={createCustomer}><h3>Create customer login</h3><label>Customer name<input required value={customerForm.displayName} onChange={e => setCustomerForm({ ...customerForm, displayName: e.target.value })}/></label><label>Username<input required minLength={3} value={customerForm.username} onChange={e => setCustomerForm({ ...customerForm, username: e.target.value })}/></label><label>Temporary password<input required minLength={10} type="password" value={customerForm.password} onChange={e => setCustomerForm({ ...customerForm, password: e.target.value })}/></label><button className="primary full">Create account</button><p className="tiny-note">Share the credentials privately with the customer. Passwords are stored as secure hashes.</p></form><section className="manage-list"><h3>Registered customers</h3>{customers.map(c => <div className="manage-row" key={c._id}><div className="manage-thumb"><Users size={18}/></div><div className="manage-meta"><b>{c.displayName}</b><span>@{c.username} · {c.active ? 'Active' : 'Disabled'}</span></div><button className="secondary small" onClick={() => toggleCustomer(c)}>{c.active ? 'Disable' : 'Enable'}</button></div>)}</section></div></main>}

    {tab !== 'login' && <footer className="footer"><div className="footer-brand"><Fish size={22}/><b>MMF SEA FOODS</b></div><span>PE-9 Wholesale Fish Market · Ukkadam Lorry Pettai · Shop No. 29, MMF Ali · Subair: 9342077044 · Ali: 9751201446</span><span>Fresh seafood, local service.</span></footer>}
    {notice && <div className="toast"><CheckCircle2 size={17}/>{notice}<button onClick={() => setNotice('')}><X size={15}/></button></div>}{error && <div className="error-toast">{error}<button onClick={() => setError('')}><X size={15}/></button></div>}
  </div>;
}

function OrderCard({ order, admin, onUpdate }: { order: Order; admin: boolean; onUpdate: (order: Order, patch: { status?: string; paymentStatus?: string }) => void }) {
  return <article className="order-card"><div className="order-top"><div><b>{order.orderNumber}</b><span>{new Date(order.createdAt).toLocaleString('en-IN')}</span></div><strong>{money(order.total)}</strong></div><p>{order.customerName} · {order.phone}</p><div className="order-items">{order.items.map((i, n) => <span key={n}>{i.name} × {i.quantity} — {money(i.lineTotal)}</span>)}</div><div className="order-status"><span className="status-chip">Order: {order.status}</span><span className="status-chip">Payment: {order.paymentStatus}</span>{order.paymentReference && <span className="status-chip">UTR: {order.paymentReference}</span>}</div>{admin && <div className="order-controls"><label>Order status<select value={order.status} onChange={e => onUpdate(order, { status: e.target.value })}><option value="placed">Placed</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label><label>Payment<select value={order.paymentStatus} onChange={e => onUpdate(order, { paymentStatus: e.target.value })}><option value="awaiting-reference">Awaiting reference</option><option value="pending-verification">Pending verification</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select></label></div>}</article>;
}
function CustomerOrders({ token }: { token: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState('');
  useEffect(() => { api<Order[]>('/api/orders/mine', token).then(setOrders).catch(e => setError(e.message)); }, [token]);
  if (error) return <div className="empty-state">{error}</div>;
  return <>{orders.map(o => <OrderCard key={o._id} order={o} admin={false} onUpdate={() => undefined}/>) }{!orders.length && <div className="empty-state">You haven't placed any orders yet.</div>}</>;
}
