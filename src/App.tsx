import React, { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, BatteryCharging, Check,
  ChevronDown, Clock3, Headphones, MapPin, Menu,
  MessageCircle, Minus, MonitorSmartphone, Phone, Plus, Search, ShieldCheck,
  ShoppingBag, Smartphone, Sparkles, Star, Wrench, X, Zap,
  type LucideIcon,
} from 'lucide-react'
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { categories as seedCategories, products as seedProducts, services as seedServices, type RepairService } from './data'
import { supabase, type Product } from './lib/supabase'

const waNumber = '233558305668'
const phoneNumber = '0558305668'
const locationText = "Afrancho Krobo, behind Vidash School, Ghana"
const todayIso = new Date().toISOString().slice(0, 10)
const currentYear = new Date().getFullYear()
const money = (amount: number) => new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS', maximumFractionDigits: 2 }).format(amount)
const waLink = (message: string, number = waNumber) => `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
type CartLine = { product: Product; quantity: number }
type CartContextValue = { cart: CartLine[]; add: (product: Product) => void; quantity: (id: string, delta: number) => void; remove: (id: string) => void }
type BusinessInfo = { phone: string; whatsapp: string; location: string; openingHours: string }
type BusinessContextValue = { business: BusinessInfo; setBusiness: (business: BusinessInfo) => void }
const defaultBusiness: BusinessInfo = { phone: phoneNumber, whatsapp: waNumber, location: locationText, openingHours: 'Please call to check' }
const BusinessContext = React.createContext<BusinessContextValue | null>(null)
function useBusiness() { const value = React.useContext(BusinessContext); if (!value) throw new Error('Business context is missing'); return value }
function parseBusinessSettings(value: unknown): Partial<BusinessInfo> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const record = value as Record<string, unknown>
  return {
    ...(typeof record.phone === 'string' ? { phone: record.phone } : {}),
    ...(typeof record.whatsapp === 'string' ? { whatsapp: record.whatsapp } : {}),
    ...(typeof record.location === 'string' ? { location: record.location } : {}),
    ...(typeof record.openingHours === 'string' ? { openingHours: record.openingHours } : {}),
  }
}

function Logo({ small = false }: { small?: boolean }) {
  return <Link className={`brand ${small ? 'brand-small' : ''}`} to="/" aria-label="Tuga's Phone Repair home">
    <span className="brand-mark"><Smartphone size={25} strokeWidth={2.2} /><Wrench className="brand-tool" size={14} /></span>
    <span><strong>TUGA'S</strong><small>PHONE REPAIR <i>•</i> ACCESSORIES</small></span>
  </Link>
}

function App() {
  const [business, setBusiness] = useState<BusinessInfo>(defaultBusiness)
  const [cart, setCart] = useState<CartLine[]>(() => {
    try { return JSON.parse(localStorage.getItem('tugas-cart') ?? '[]') as CartLine[] } catch { return [] }
  })
  const [products, setProducts] = useState<Product[]>(seedProducts)
  const [categories, setCategories] = useState(seedCategories)
  const [serviceList, setServiceList] = useState<RepairService[]>(seedServices)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [search, setSearch] = useState('')
  const totalItems = cart.reduce((sum, line) => sum + line.quantity, 0)
  useEffect(() => { localStorage.setItem('tugas-cart', JSON.stringify(cart)) }, [cart])
  useEffect(() => {
    if (!supabase) return
    void supabase.from('business_settings').select('value').eq('key', 'business_profile').maybeSingle().then(({ data, error }) => {
      if (error) { console.error('Unable to load business settings:', error.message); return }
      if (data?.value) setBusiness({ ...defaultBusiness, ...parseBusinessSettings(data.value) })
    })
  }, [])
  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.from('products').select('*').eq('is_available', true).order('created_at', { ascending: false }).then(({ data, error }) => {
      if (error) { console.error('Unable to load products from Supabase:', error.message); return }
      if (active && data) setProducts(data.map(row => ({ id: row.id, name: row.name, category: row.category_name ?? 'Accessories', price: Number(row.price), description: row.description ?? '', image: row.image_url ?? '', available: row.is_available, stock: row.stock_quantity, isSample: false })))
    })
    void supabase.from('categories').select('name').order('name').then(({ data, error }) => {
      if (error) { console.error('Unable to load categories from Supabase:', error.message); return }
      if (active && data?.length) setCategories(data.map(row => row.name))
    })
    void supabase.from('services').select('*').eq('is_active', true).order('sort_order').then(({ data, error }) => {
      if (error) { console.error('Unable to load repair services from Supabase:', error.message); return }
      if (active && data?.length) setServiceList(data.map(row => ({ id: row.id, title: row.title, description: row.description, icon: Wrench, iconName: 'Wrench', isActive: row.is_active })))
    })
    return () => { active = false }
  }, [])
  const cartValue = useMemo<CartContextValue>(() => ({
    cart,
    add: product => setCart(previous => {
      const current = previous.find(line => line.product.id === product.id)
      return current ? previous.map(line => line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line) : [...previous, { product, quantity: 1 }]
    }),
    quantity: (id, delta) => setCart(previous => previous.map(line => line.product.id === id ? { ...line, quantity: Math.max(1, line.quantity + delta) } : line)),
    remove: id => setCart(previous => previous.filter(line => line.product.id !== id)),
  }), [cart])
  const cartTotal = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0)
  const header = <Header count={totalItems} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} search={search} setSearch={setSearch} />
  return <BusinessContext.Provider value={{ business, setBusiness }}><CartContext.Provider value={cartValue}>
    {header}
    <main>
      <Routes>
        <Route path="/" element={<Home products={products} services={serviceList} />} />
        <Route path="/shop" element={<Shop products={products} categories={categories} search={search} />} />
        <Route path="/repairs" element={<Repairs services={serviceList} />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/cart" element={<CartPage total={cartTotal} />} />
        <Route path="/checkout" element={<Checkout cart={cart} total={cartTotal} onClear={() => setCart([])} />} />
        <Route path="/product/:id" element={<ProductDetail products={products} />} />
        <Route path="/admin" element={<Admin products={products} setProducts={setProducts} categories={categories} setCategories={setCategories} services={serviceList} setServices={setServiceList} />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </main>
    <Footer />
    <WhatsAppFloat />
  </CartContext.Provider></BusinessContext.Provider>
}

const CartContext = React.createContext<CartContextValue | null>(null)
function useCart() { const value = React.useContext(CartContext); if (!value) throw new Error('Cart context is missing'); return value }
function WhatsAppFloat() {
  const { business } = useBusiness()
  return <a className="whatsapp-float" href={waLink("Hi Tuga's! I'd like to make an enquiry.", business.whatsapp)} target="_blank" rel="noreferrer" aria-label="Chat with Tuga's on WhatsApp"><MessageCircle size={22} /><span>Chat with us</span></a>
}

function Header({ count, mobileOpen, setMobileOpen, search, setSearch }: { count: number; mobileOpen: boolean; setMobileOpen: (open: boolean) => void; search: string; setSearch: (value: string) => void }) {
  const { business } = useBusiness()
  const links = [['/', 'Home'], ['/repairs', 'Phone repairs'], ['/shop', 'Accessories shop'], ['/about', 'About us'], ['/contact', 'Contact']] as const
  const location = useNavigate()
  return <>
    <div className="topline"><span><MapPin size={13} /> {business.location.split(',')[0]}, Ghana</span><a href={`tel:${business.phone}`}><Phone size={13} /> {business.phone}</a><span className="topline-note">Repair. Accessorize. Stay Connected.</span></div>
    <header className="site-header">
      <div className="header-inner">
        <Logo />
        <nav className={mobileOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
          {links.map(([href, label]) => <NavLink key={href} to={href} onClick={() => setMobileOpen(false)}>{label}</NavLink>)}
          <a className="mobile-nav-call" href={`tel:${business.phone}`}><Phone size={16} /> Call the shop</a>
        </nav>
        <div className="header-actions">
          <form className="header-search" onSubmit={event => { event.preventDefault(); location('/shop') }}>
            <Search size={16} /><input aria-label="Search accessories" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search accessories" />
          </form>
          <Link className="cart-button" to="/cart" aria-label={`Shopping cart, ${count} items`}><ShoppingBag size={19} /><span>Cart</span><b>{count}</b></Link>
          <button className="menu-toggle" onClick={() => setMobileOpen(!mobileOpen)} aria-label={mobileOpen ? 'Close menu' : 'Open menu'}>{mobileOpen ? <X /> : <Menu />}</button>
        </div>
      </div>
    </header>
  </>
}

function Home({ products, services }: { products: Product[]; services: RepairService[] }) {
  const { business } = useBusiness()
  const popular = products.slice(0, 4)
  return <>
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-dot" /> YOUR LOCAL MOBILE EXPERTS</div>
        <h1>Your phone<br />deserves <em>expert care.</em></h1>
        <p>From professional smartphone repairs to quality mobile accessories, Tuga's is your trusted destination for everything mobile.</p>
        <div className="hero-buttons"><Link to="/shop" className="button button-blue">Explore accessories <ArrowRight size={17} /></Link><Link to="/repairs" className="button button-outline"><Wrench size={16} /> Book a repair</Link></div>
        <div className="hero-proof"><div className="proof-avatars"><span>T</span><span>G</span><span>+</span></div><div><strong>Here when your phone needs us</strong><small>Local care. Straight answers. Reliable work.</small></div></div>
      </div>
      <div className="hero-art" role="img" aria-label="Technician carefully repairing a smartphone">
        <div className="hero-image"></div><div className="hero-image-shade"></div>
        <div className="hero-sticker"><span className="sticker-icon"><Wrench size={19} /></span><span><b>Expert repairs</b><small>Phones fixed with care</small></span></div>
        <div className="hero-counter"><strong>01</strong><span>REPAIR<br />ACCESSORIZE<br />RECONNECT</span></div>
      </div>
    </section>
    <section className="benefit-strip">
      <div><span className="benefit-icon"><Wrench /></span><span><b>Skilled repair service</b><small>Honest diagnosis, careful work</small></span></div>
      <div><span className="benefit-icon"><ShieldCheck /></span><span><b>Quality accessories</b><small>Options for your everyday needs</small></span></div>
      <div><span className="benefit-icon"><MessageCircle /></span><span><b>Talk to a real person</b><small>Quick help on WhatsApp</small></span></div>
      <div><span className="benefit-icon"><MapPin /></span><span><b>Right here in Afrancho</b><small>Find us behind Vidash School</small></span></div>
    </section>
    <section className="section shop-preview">
      <SectionHeading kicker="GOOD GEAR, CLOSE BY" title="Everyday essentials." body="Useful accessories for the way you use your phone. Browse the collection or ask us for help finding the right fit." action={<Link className="text-link" to="/shop">Browse all accessories <ArrowRight size={16} /></Link>} />
      <ProductGrid products={popular} />
    </section>
    <section className="repair-band">
      <div className="repair-band-art"><div className="repair-phone"><Smartphone size={86} strokeWidth={1.2} /><span><Zap size={24} /></span></div><div className="repair-orbit orbit-one"></div><div className="repair-orbit orbit-two"></div><Sparkles className="repair-spark" size={28} /></div>
      <div className="repair-band-copy"><div className="eyebrow eyebrow-light">REPAIRS THAT MAKE SENSE</div><h2>Let's get your<br />phone back to <em>you.</em></h2><p>Cracked screen, stubborn charging port, or a software issue? Tell us what's going on. We'll start with a clear diagnosis and talk you through your options.</p><Link className="button button-white" to="/repairs">Explore repair services <ArrowRight size={17} /></Link><small className="repair-brands">Samsung <i>·</i> iPhone <i>·</i> TECNO <i>·</i> Infinix <i>·</i> and more</small></div>
    </section>
    <section className="section service-preview">
      <SectionHeading kicker="WHAT WE CAN HELP WITH" title="A little help goes a long way." body="Our technicians work across popular Android phones and iPhones, with clear communication at every step." action={<Link className="text-link" to="/repairs">See all repair services <ArrowRight size={16} /></Link>} />
      <div className="service-cards">{services.slice(0, 3).map((service, index) => {
        const Icon = service.icon
        return <article className="service-card" key={service.title}><span className="service-index">0{index + 1}</span><div className="service-icon"><Icon size={22} /></div><h3>{service.title}</h3><p>{service.description}</p><Link to="/repairs" aria-label={`Request ${service.title}`} className="round-arrow"><ArrowUpRight size={17} /></Link></article>
      })}</div>
    </section>
    <section className="why-section">
      <div className="why-intro"><div className="eyebrow">WHY TUGA'S</div><h2>Good service.<br />No guesswork.</h2><p>We know your phone is part of your everyday life. We keep things practical, honest, and focused on getting you reconnected.</p></div>
      <div className="why-points"><article><span>01</span><div><h3>Honest diagnosis</h3><p>We explain what we find and discuss the options before work begins.</p></div><Check size={18} /></article><article><span>02</span><div><h3>Helpful, local service</h3><p>Speak directly with the people who will look after your phone.</p></div><Check size={18} /></article><article><span>03</span><div><h3>Accessories that fit your life</h3><p>From chargers to protection, get help finding what works for your device.</p></div><Check size={18} /></article></div>
    </section>
    <section className="section visit-section"><div className="visit-copy"><div className="eyebrow">COME SAY HELLO</div><h2>We're right around<br />the corner.</h2><p>Drop by Tuga's in Afrancho Krobo. Need directions or want to check something first? Give us a call or message us on WhatsApp.</p><div className="visit-address"><MapPin size={19} /><span><b>Tuga's Phone Repair and Accessories</b><small>{business.location}</small></span></div><div className="visit-actions"><a className="button button-blue" href={`https://maps.google.com/?q=${encodeURIComponent(business.location)}`} target="_blank" rel="noreferrer">Get directions <ArrowUpRight size={16} /></a><a href={`tel:${business.phone}`} className="text-link"><Phone size={16} /> {business.phone}</a></div></div><div className="map-frame"><iframe title="Map showing Afrancho Krobo, Ghana" loading="lazy" src={`https://maps.google.com/maps?q=${encodeURIComponent(business.location)}&t=&z=14&ie=UTF8&iwloc=&output=embed`}></iframe><div className="map-caption"><MapPin size={16} /><span>AFRANCHO KROBO <small>BEHIND VIDASH SCHOOL</small></span></div></div></section>
    <section className="cta-footer"><div><span className="eyebrow eyebrow-light">NEED A HAND?</span><h2>Let's get you connected.</h2></div><a className="button button-white" href={waLink("Hi Tuga's! I need help with my phone.", business.whatsapp)} target="_blank" rel="noreferrer"><MessageCircle size={17} /> Chat with Tuga's</a></section>
  </>
}

function SectionHeading({ kicker, title, body, action }: { kicker: string; title: string; body: string; action?: React.ReactNode }) {
  return <div className="section-heading"><div><div className="eyebrow">{kicker}</div><h2>{title}</h2><p>{body}</p></div>{action}</div>
}

function ProductGrid({ products }: { products: Product[] }) {
  const { add } = useCart()
  if (!products.length) return <div className="empty-state"><ShoppingBag size={26} /><h3>No products to show yet</h3><p>Check back soon or message us and we'll help you find what you need.</p><a className="text-link" href={waLink("Hi Tuga's! I'm looking for a mobile accessory.")} target="_blank" rel="noreferrer">Ask us on WhatsApp <ArrowUpRight size={15} /></a></div>
  return <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} onAdd={() => add(product)} />)}</div>
}

function ProductCard({ product, onAdd }: { product: Product; onAdd: () => void }) {
  const { business } = useBusiness()
  const orderMessage = `Hi Tuga's! I'd like to order:\n• ${product.name}\n• Quantity: 1\n• Price: ${money(product.price)}${product.isSample ? ' (sample price—please confirm)' : ''}\n• Preference: Please let me choose delivery or collection.`
  return <article className="product-card">
    <Link to={`/product/${product.id}`} className="product-photo"><img src={product.image || '/product-placeholder.svg'} alt={product.name} loading="lazy" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = '/product-placeholder.svg' }} /><span className="product-tag">{product.isSample ? 'Sample item' : product.available ? 'Available' : 'Unavailable'}</span><span className="product-view"><ArrowUpRight size={17} /></span></Link>
    <div className="product-info"><small>{product.category}</small><Link to={`/product/${product.id}`}><h3>{product.name}</h3></Link><p>{product.description}</p><div className="product-price"><b>{money(product.price)}</b>{product.isSample && <span>sample</span>}</div><div className="product-actions"><button className="button button-blue button-small" disabled={!product.available} onClick={onAdd}><Plus size={15} /> Add to cart</button><a className="wa-mini" href={waLink(orderMessage, business.whatsapp)} target="_blank" rel="noreferrer" aria-label={`Order ${product.name} on WhatsApp`}><MessageCircle size={17} /></a></div></div>
  </article>
}

function Shop({ products, categories, search }: { products: Product[]; categories: string[]; search: string }) {
  const [category, setCategory] = useState('All accessories')
  const [sort, setSort] = useState('featured')
  const filtered = products.filter(product => (category === 'All accessories' || product.category === category) && `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(search.toLowerCase()))
  const sorted = [...filtered].sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : 0)
  return <div className="page-wrap">
    <PageIntro kicker="THE ACCESSORIES SHOP" title={<>Small things.<br /><em>Big difference.</em></>} description="Browse chargers, audio, phone protection, and more. Prices shown on sample products are for demonstration only; please confirm current prices and availability with us." />
    <div className="sample-notice"><Sparkles size={16} /><span><b>Sample catalogue:</b> Product names, prices, and stock shown here are examples—not live inventory. Contact Tuga's to confirm current availability and pricing.</span></div>
    <div className="shop-tools"><div className="category-pills"><button className={category === 'All accessories' ? 'active' : ''} onClick={() => setCategory('All accessories')}>All accessories</button>{categories.map(item => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div><label className="sort-control">Sort by <select value={sort} onChange={event => setSort(event.target.value)}><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select><ChevronDown size={14} /></label></div>
    <p className="results-note">{sorted.length} {sorted.length === 1 ? 'product' : 'products'}{search ? ` matching “${search}”` : ''}</p>
    <ProductGrid products={sorted} />
  </div>
}

function PageIntro({ kicker, title, description }: { kicker: string; title: React.ReactNode; description: string }) {
  return <div className="page-intro"><div className="eyebrow">{kicker}</div><h1>{title}</h1><p>{description}</p></div>
}

function Repairs({ services }: { services: RepairService[] }) {
  const { business } = useBusiness()
  const iconMap: Record<string, LucideIcon> = { MonitorSmartphone, BatteryCharging, Zap, Headphones, Smartphone, Wrench, ShieldCheck, Clock3 }
  return <div className="page-wrap repairs-page">
    <PageIntro kicker="PHONE REPAIR SERVICES" title={<>Back to your<br /><em>best connection.</em></>} description="From a cracked screen to software troubleshooting, tell us what your phone is doing and our team will help you find the next step." />
    <div className="repair-banner"><Wrench size={20} /><span>Not sure what's wrong? Start with a diagnostic request—there's no need to know the technical name of the problem.</span><Link to="#repair-request">Request help <ArrowRight size={15} /></Link></div>
    <div className="repair-service-grid">{services.map((service, index) => {
      const Icon = iconMap[service.iconName] ?? Wrench
      return <article className="repair-service-card" key={service.title}><div className="repair-service-top"><span className="service-icon"><Icon size={22} /></span><span className="service-index">0{index + 1}</span></div><h3>{service.title}</h3><p>{service.description}</p><a href={waLink(`Hi Tuga's! I'd like to ask about ${service.title.toLowerCase()} for my phone. Please let me know what details you need.`, business.whatsapp)} target="_blank" rel="noreferrer" className="text-link">Ask about this service <ArrowUpRight size={15} /></a></article>
    })}</div>
    <section className="repair-brands-box"><div><div className="eyebrow">DEVICES WE WORK WITH</div><h2>Popular brands.<br />And others too.</h2><p>Tell us the brand and model when you request a repair so we can guide you better.</p></div><div className="brand-cloud">{['Samsung', 'Apple iPhone', 'TECNO', 'Infinix', 'itel', 'Huawei', 'Redmi', 'Xiaomi', 'OPPO', 'Vivo', 'Nokia', 'Google Pixel', 'Other Android'].map(brand => <span key={brand}>{brand}</span>)}</div></section>
    <RepairForm />
  </div>
}

function RepairForm() {
  const { business } = useBusiness()
  const [submitted, setSubmitted] = useState<{ message: string; whatsapp: string } | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setSubmitted(null)
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form.entries())
    const message = `Hi Tuga's! I'd like to request a repair quotation.\nName: ${values.name}\nContact: ${values.phone}\nPhone brand: ${values.brand}\nModel: ${values.model}\nFault: ${values.fault}\nPreferred date: ${values.date || 'To be discussed'}\nAdditional information: ${values.notes || 'None'}`
    if (!supabase) { setSubmitted({ message: 'Your request has not been saved because Supabase is not configured. You can still send these details to Tuga’s on WhatsApp.', whatsapp: waLink(message, business.whatsapp) }); setBusy(false); return }
    const { error } = await supabase.from('repair_bookings').insert({ customer_name: values.name, contact_number: values.phone, phone_brand: values.brand, phone_model: values.model, fault_description: values.fault, preferred_date: values.date || null, additional_information: values.notes || null })
    if (error) { setSubmitted({ message: `We couldn't save the request: ${error.message}. You can still send it through WhatsApp.`, whatsapp: waLink(message, business.whatsapp) }) }
    else setSubmitted({ message: 'Your repair request was saved. You can also send the details to Tuga’s on WhatsApp.', whatsapp: waLink(message, business.whatsapp) })
    setBusy(false)
  }
  return <section className="booking-section" id="repair-request"><div className="booking-copy"><div className="eyebrow">TELL US WHAT'S GOING ON</div><h2>Request a repair<br />quotation.</h2><p>Share a few details and we’ll get back to you. A request is not a confirmed booking or a final quote.</p><div className="booking-note"><ShieldCheck size={18} /><span>Your phone details are only used to respond to your repair request.</span></div></div><form className="form-card" onSubmit={submit}><div className="form-grid"><label>Your name<input name="name" required placeholder="Full name" autoComplete="name" /></label><label>Contact number<input name="phone" required type="tel" placeholder="e.g. 055 000 0000" autoComplete="tel" /></label><label>Phone brand<select name="brand" required defaultValue=""><option value="" disabled>Select brand</option>{['Samsung', 'Apple iPhone', 'TECNO', 'Infinix', 'itel', 'Huawei', 'Redmi / Xiaomi', 'OPPO', 'Vivo', 'Nokia', 'Google Pixel', 'Other'].map(brand => <option key={brand}>{brand}</option>)}</select></label><label>Phone model<input name="model" required placeholder="e.g. Samsung Galaxy A14" /></label><label className="form-wide">What's the problem?<textarea name="fault" required rows={3} placeholder="Describe the issue in your own words" /></label><label>Preferred date<input type="date" name="date" min={todayIso} /></label><label>Anything else?<input name="notes" placeholder="Optional details" /></label></div>{submitted && <div className="form-result" role="status">{submitted.message}<a href={submitted.whatsapp} target="_blank" rel="noreferrer" className="text-link"><MessageCircle size={15} /> Continue on WhatsApp</a></div>}<button className="button button-blue form-submit" type="submit" disabled={busy}>{busy ? 'Sending request…' : 'Send repair request'} <ArrowRight size={16} /></button></form></section>
}

function ProductDetail({ products }: { products: Product[] }) {
  const { business } = useBusiness()
  const { id } = useParams()
  const product = products.find(item => item.id === id)
  const { add } = useCart()
  if (!product) return <div className="page-wrap"><div className="empty-state"><ShoppingBag size={28} /><h2>Product not found</h2><Link to="/shop" className="text-link">Back to accessories <ArrowRight size={15} /></Link></div></div>
  return <div className="page-wrap product-detail"><Link to="/shop" className="back-link"><ArrowLeft size={15} /> Back to accessories</Link><div className="detail-layout"><div className="detail-image"><img src={product.image || '/product-placeholder.svg'} alt={product.name} onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = '/product-placeholder.svg' }} /></div><div className="detail-copy"><div className="eyebrow">{product.category}</div><h1>{product.name}</h1><p>{product.description}</p><div className="detail-price">{money(product.price)} {product.isSample && <span>sample price</span>}</div><p className="detail-stock">{product.isSample ? 'Sample listing — please confirm current availability.' : product.available ? 'Availability: Please confirm before ordering.' : 'Currently unavailable'}</p><div className="sample-notice"><Sparkles size={16} /><span>This product display is not a confirmed order. We’ll confirm availability and price with you directly.</span></div><button className="button button-blue" disabled={!product.available} onClick={() => add(product)}><ShoppingBag size={17} /> Add to cart</button><a className="button button-outline" href={waLink(`Hi Tuga's! I'm interested in ${product.name}.\nPlease confirm the current price and availability.`, business.whatsapp)} target="_blank" rel="noreferrer"><MessageCircle size={17} /> Ask on WhatsApp</a></div></div></div>
}

function CartPage({ total }: { total: number }) {
  const { cart, quantity, remove } = useCart()
  return <div className="page-wrap cart-page"><PageIntro kicker="YOUR SHOPPING BAG" title={<>Good choices.<br /><em>All together.</em></>} description="Review your sample catalogue selections here. Prices and availability are confirmed with Tuga's before an order is accepted." />
    {cart.length === 0 ? <div className="empty-state"><ShoppingBag size={28} /><h2>Your cart is waiting</h2><p>Explore the accessories shop to find something useful for your phone.</p><Link className="button button-blue" to="/shop">Explore accessories <ArrowRight size={16} /></Link></div> : <div className="cart-layout"><div className="cart-items">{cart.map(({ product, quantity: count }) => <article className="cart-line" key={product.id}><Link to={`/product/${product.id}`} className="cart-thumb"><img src={product.image || '/product-placeholder.svg'} alt="" /></Link><div className="cart-line-main"><small>{product.category}{product.isSample ? ' · sample' : ''}</small><Link to={`/product/${product.id}`}><h3>{product.name}</h3></Link><p>{money(product.price)} each</p><div className="qty-control"><button aria-label={`Decrease ${product.name} quantity`} onClick={() => quantity(product.id, -1)}><Minus size={13} /></button><span>{count}</span><button aria-label={`Increase ${product.name} quantity`} onClick={() => quantity(product.id, 1)}><Plus size={13} /></button></div></div><div className="cart-line-end"><b>{money(product.price * count)}</b><button className="remove-link" onClick={() => remove(product.id)}>Remove</button></div></article>)}</div><aside className="order-summary"><h2>Order summary</h2><div><span>Subtotal</span><b>{money(total)}</b></div><div><span>Delivery</span><span>Choose at checkout</span></div><div className="summary-total"><span>Estimated total</span><b>{money(total)}</b></div><p>Prices shown are sample catalogue values—not a confirmed quote or payment.</p><Link className="button button-blue" to="/checkout">Continue to checkout <ArrowRight size={16} /></Link><Link className="summary-back" to="/shop">Continue shopping</Link></aside></div>}
  </div>
}

function Checkout({ cart, total, onClear }: { cart: CartLine[]; total: number; onClear: () => void }) {
  const { business } = useBusiness()
  const [result, setResult] = useState<{ message: string; url?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!cart.length) return
    setBusy(true); setResult(null)
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form.entries())
    const preference = values.fulfillment === 'delivery' ? `Delivery to: ${values.address}` : 'Shop collection'
    const itemText = cart.map(line => `• ${line.product.name} × ${line.quantity} — ${money(line.product.price * line.quantity)}${line.product.isSample ? ' (sample price)' : ''}`).join('\n')
    const message = `Hi Tuga's! I'd like to enquire about this order.\nName: ${values.name}\nPhone: ${values.phone}\n${preference}\nOrder notes: ${values.notes || 'None'}\n\n${itemText}\nEstimated total: ${money(total)}\n\nI understand prices and availability need to be confirmed. This is not a payment or confirmed order.`
    if (!supabase) { setResult({ message: 'Supabase is not configured, so this order has not been saved. You can still send your order details to Tuga’s on WhatsApp.', url: waLink(message, business.whatsapp) }); setBusy(false); return }
    const { data, error } = await supabase.rpc('create_customer_order', {
      p_customer_name: values.name, p_phone: values.phone, p_address: values.address || null,
      p_notes: values.notes || null, p_fulfillment: values.fulfillment,
      p_items: cart.map(line => ({ product_id: line.product.id, quantity: line.quantity })),
    })
    if (error) { setResult({ message: `We couldn't save the order: ${error.message}. No payment was taken. You can still message us on WhatsApp.`, url: waLink(message, business.whatsapp) }) }
    else { setResult({ message: `Order request ${String(data).slice(0, 8)} was saved as pending. This is not payment confirmation. Send the details to Tuga’s to confirm availability and collection or delivery.`, url: waLink(message, business.whatsapp) }); onClear() }
    setBusy(false)
  }
  return <div className="page-wrap checkout-page"><Link to="/cart" className="back-link"><ArrowLeft size={15} /> Back to cart</Link><PageIntro kicker="CHECKOUT" title={<>One last step.<br /><em>No payment here.</em></>} description="Share your contact and fulfilment preference. We'll confirm the details with you directly; this site does not accept online payments." />
    {result ? <div className="checkout-result"><span className="success-icon"><Check size={22} /></span><h2>Request status</h2><p>{result.message}</p>{result.url && <a className="button button-green" target="_blank" rel="noreferrer" href={result.url}><MessageCircle size={17} /> Send order on WhatsApp</a>}<Link className="text-link" to="/shop">Back to the shop <ArrowRight size={15} /></Link></div> : !cart.length ? <div className="empty-state"><ShoppingBag size={28} /><h2>Your cart is empty</h2><Link className="button button-blue" to="/shop">Browse accessories</Link></div> : <div className="checkout-layout"><form className="form-card checkout-form" onSubmit={submit}><h2>Contact & fulfilment</h2><div className="form-grid"><label className="form-wide">Full name<input name="name" required autoComplete="name" placeholder="Your full name" /></label><label className="form-wide">Phone number<input name="phone" type="tel" required autoComplete="tel" placeholder="055 000 0000" /></label><fieldset className="form-wide fulfillment"><legend>How would you like to receive your order?</legend><label><input type="radio" name="fulfillment" value="collection" defaultChecked /> Shop collection</label><label><input type="radio" name="fulfillment" value="delivery" /> Delivery (confirm availability)</label></fieldset><label className="form-wide">Delivery address <small>(if delivery selected)</small><input name="address" placeholder="Town, area, directions" /></label><label className="form-wide">Order notes<textarea name="notes" rows={3} placeholder="Anything else we should know?" /></label></div><div className="sample-notice"><ShieldCheck size={16} /><span>Submitting creates a request only. No payment is taken and your order is not confirmed until Tuga's responds.</span></div><button className="button button-blue form-submit" disabled={busy}>{busy ? 'Sending request…' : 'Submit order request'} <ArrowRight size={16} /></button></form><aside className="order-summary"><h2>Your items</h2>{cart.map(line => <div key={line.product.id}><span>{line.product.name} × {line.quantity}</span><b>{money(line.product.price * line.quantity)}</b></div>)}<div className="summary-total"><span>Estimated total</span><b>{money(total)}</b></div><p>Sample prices only. No online payment is enabled.</p></aside></div>}
  </div>
}

function About() {
  return <div className="page-wrap about-page"><PageIntro kicker="ABOUT TUGA'S" title={<>Your mobile life,<br /><em>looked after.</em></>} description="Tuga's Phone Repair and Accessories is a local destination for professional smartphone repair services and a wide selection of mobile accessories." /><div className="about-feature"><div className="about-image"><div className="about-image-label"><span>LOCAL CARE</span><b>Built on trust<br />and good work.</b></div></div><div className="about-story"><div className="eyebrow">HERE IN AFRANCHO KROBO</div><h2>Practical help for the devices you depend on.</h2><p>Phones keep us connected to work, family, and everything in between. At Tuga's, we bring technical knowledge and thoughtful service together to help keep those connections going.</p><p>Whether your phone needs troubleshooting or you're looking for a charger, case, or a better way to listen on the go, our team is here to help you choose with confidence.</p><div className="about-points"><span><Check size={15} /> Honest diagnosis</span><span><Check size={15} /> Quality accessories</span><span><Check size={15} /> Reliable local service</span><span><Check size={15} /> Affordable options</span></div><Link className="button button-blue" to="/contact">Visit or contact us <ArrowRight size={16} /></Link></div></div><section className="about-values"><div><div className="eyebrow">WHAT MATTERS TO US</div><h2>Good work should feel good.</h2></div><div className="value-grid">{[['Technical knowledge', 'Careful troubleshooting and practical repair experience.'], ['Fair, clear guidance', 'Understand your options before deciding what works for you.'], ['Customer satisfaction', 'Friendly support that keeps your needs at the centre.']].map(([title, body]) => <article key={title}><Star size={18} /><h3>{title}</h3><p>{body}</p></article>)}</div></section></div>
}

function Contact() {
  const { business } = useBusiness()
  const [sent, setSent] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); const msg = `Hi Tuga's! ${data.get('message')}\n\nName: ${data.get('name')}\nContact: ${data.get('phone')}`; window.open(waLink(msg, business.whatsapp), '_blank', 'noopener,noreferrer'); setSent(true) }
  return <div className="page-wrap contact-page"><PageIntro kicker="CONTACT US" title={<>A friendly voice<br /><em>is close by.</em></>} description="Questions about a repair, looking for an accessory, or just need directions? Reach out—we'd be glad to help." /><div className="contact-grid"><div className="contact-info"><div className="contact-detail"><span><MapPin /></span><div><small>FIND THE SHOP</small><b>Tuga's Phone Repair and Accessories</b><p>{business.location}</p></div></div><div className="contact-detail"><span><Phone /></span><div><small>CALL US</small><a href={`tel:${business.phone}`}>{business.phone}</a><p>Tap to call from your phone</p></div></div><div className="contact-detail"><span><MessageCircle /></span><div><small>WHATSAPP</small><a href={waLink("Hi Tuga's! I'd like to ask a question.", business.whatsapp)} target="_blank" rel="noreferrer">{business.phone}</a><p>Message us with your question</p></div></div><div className="contact-detail"><span><Clock3 /></span><div><small>OPENING HOURS</small><b>{business.openingHours}</b><p>Hours may vary. Contact us before your visit.</p></div></div><a href={`https://maps.google.com/?q=${encodeURIComponent(business.location)}`} target="_blank" rel="noreferrer" className="button button-blue">Get directions <ArrowUpRight size={16} /></a></div><div className="contact-form-wrap"><h2>Send us a message.</h2><p>Your message opens in WhatsApp so you can send it directly to the shop.</p><form className="form-card contact-form" onSubmit={submit}><label>Your name<input name="name" required placeholder="Full name" /></label><label>Phone number<input name="phone" type="tel" required placeholder="055 000 0000" /></label><label>How can we help?<textarea name="message" rows={5} required placeholder="Ask us a question or tell us what you need" /></label>{sent && <p className="form-result" role="status">WhatsApp opened with your message. It has not been sent until you press send there.</p>}<button className="button button-blue">Continue to WhatsApp <MessageCircle size={16} /></button></form></div></div><div className="contact-map"><iframe title="Map of Afrancho Krobo, Ghana" loading="lazy" src={`https://maps.google.com/maps?q=${encodeURIComponent(business.location)}&t=&z=14&ie=UTF8&iwloc=&output=embed`}></iframe></div></div>
}

function Admin({ products, setProducts, categories, setCategories, services, setServices }: { products: Product[]; setProducts: (products: Product[]) => void; categories: string[]; setCategories: (categories: string[]) => void; services: RepairService[]; setServices: (services: RepairService[]) => void }) {
  const { business, setBusiness } = useBusiness()
  const [session, setSession] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tab, setTab] = useState('products')
  const [orders, setOrders] = useState<Record<string, unknown>[]>([])
  const [repairs, setRepairs] = useState<Record<string, unknown>[]>([])
  const [categoriesInput, setCategoriesInput] = useState('')
  const [editing, setEditing] = useState<Product | null>(null)
  const [editingService, setEditingService] = useState<RepairService | null>(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    const client = supabase
    if (!client) return
    void client.auth.getSession().then(async ({ data }) => {
      if (!data.session) return
      setSession(true)
      const { data: profile } = await client.from('profiles').select('role').eq('id', data.session.user.id).maybeSingle()
      setIsAdmin(profile?.role === 'admin')
    })
  }, [])
  useEffect(() => {
    const client = supabase
    if (!client || !isAdmin) return
    void client.from('products').select('*').order('created_at', { ascending: false }).then(({ data, error: err }) => {
      if (err) setError(err.message)
      else if (data) setProducts(data.map(row => ({ id: row.id, name: row.name, category: row.category_name ?? 'Accessories', price: Number(row.price), description: row.description ?? '', image: row.image_url ?? '', available: row.is_available, stock: row.stock_quantity, isSample: false })))
    })
    void client.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).then(({ data, error: err }) => { if (err) setError(err.message); else setOrders(data ?? []) })
    void client.from('repair_bookings').select('*').order('created_at', { ascending: false }).then(({ data, error: err }) => { if (err) setError(err.message); else setRepairs(data ?? []) })
    void client.from('services').select('*').order('sort_order').then(({ data, error: err }) => {
      if (err) setError(err.message)
      else if (data) setServices(data.map(row => ({ id: row.id, title: row.title, description: row.description, icon: Wrench, iconName: 'Wrench', isActive: row.is_active })))
    })
  }, [isAdmin, setProducts, setServices])
  async function signIn(event: FormEvent) {
    event.preventDefault(); setError('')
    if (!supabase) { setError('Supabase is not configured. Add the public URL and anon key to .env.local, then restart the dev server.'); return }
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) { setError(authError.message); return }
    setSession(true)
    const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle()
    if (profileError) setError(profileError.message)
    else if (profile?.role !== 'admin') { setError('This account is not authorized as an administrator. Ask the owner to grant the admin role.'); await supabase.auth.signOut(); setSession(false) }
    else setIsAdmin(true)
  }
  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return
    setSaving(true); setError('')
    const form = new FormData(event.currentTarget)
    const file = form.get('photo')
    let imageUrl = String(form.get('image_url') ?? '')
    if (file instanceof File && file.size > 0) {
      const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`
      const { error: uploadError } = await supabase.storage.from('product-images').upload(path, file, { upsert: false })
      if (uploadError) { setError(uploadError.message); setSaving(false); return }
      imageUrl = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
    }
    const payload = { name: form.get('name'), category_name: form.get('category'), price: Number(form.get('price')), description: form.get('description'), image_url: imageUrl || null, stock_quantity: Number(form.get('stock')), is_available: form.get('available') === 'on' }
    const query = editing ? supabase.from('products').update(payload).eq('id', editing.id) : supabase.from('products').insert(payload)
    const { error: saveError } = await query
    if (saveError) setError(saveError.message)
    else { const { data } = await supabase.from('products').select('*').order('created_at', { ascending: false }); if (data) setProducts(data.map(row => ({ id: row.id, name: row.name, category: row.category_name ?? 'Accessories', price: Number(row.price), description: row.description ?? '', image: row.image_url ?? '', available: row.is_available, stock: row.stock_quantity, isSample: false }))); setEditing(null); event.currentTarget.reset() }
    setSaving(false)
  }
  async function deleteProduct(product: Product) {
    if (!supabase || !window.confirm(`Delete ${product.name}?`)) return
    const { error: deleteError } = await supabase.from('products').delete().eq('id', product.id)
    if (deleteError) setError(deleteError.message)
    else setProducts(products.filter(item => item.id !== product.id))
  }
  async function changeStatus(table: 'orders' | 'repair_bookings', id: string, status: string, extra?: Record<string, string>) {
    if (!supabase) return
    const { error: updateError } = await supabase.from(table).update({ status, ...extra }).eq('id', id)
    if (updateError) setError(updateError.message)
    else if (table === 'orders') setOrders(orders.map(row => row.id === id ? { ...row, status } : row))
    else setRepairs(repairs.map(row => row.id === id ? { ...row, status, ...extra } : row))
  }
  async function addCategory(event: FormEvent) {
    event.preventDefault(); if (!supabase) return
    const name = categoriesInput.trim()
    if (!name) return
    const { error: categoryError } = await supabase.from('categories').insert({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') })
    if (categoryError) setError(categoryError.message)
    else { setCategories([...categories, name]); setCategoriesInput('') }
  }
  async function renameCategory(oldName: string) {
    if (!supabase) return
    const name = window.prompt('Edit category name', oldName)?.trim()
    if (!name || name === oldName) return
    const { error: renameError } = await supabase.from('categories').update({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') }).eq('name', oldName)
    if (renameError) setError(renameError.message)
    else {
      setCategories(categories.map(item => item === oldName ? name : item))
      setProducts(products.map(product => product.category === oldName ? { ...product, category: name } : product))
    }
  }
  async function deleteCategory(name: string) {
    if (!supabase || !window.confirm(`Delete the "${name}" category?`)) return
    const { count, error: countError } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('category_name', name)
    if (countError) { setError(countError.message); return }
    if (count) { setError('Move or delete this category’s products before deleting the category.'); return }
    const { error: deleteError } = await supabase.from('categories').delete().eq('name', name)
    if (deleteError) setError(deleteError.message)
    else setCategories(categories.filter(item => item !== name))
  }
  async function saveBusinessSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    const form = new FormData(event.currentTarget)
    const updated: BusinessInfo = {
      phone: String(form.get('phone')).trim(),
      whatsapp: String(form.get('whatsapp')).trim(),
      location: String(form.get('location')).trim(),
      openingHours: String(form.get('openingHours')).trim(),
    }
    const { error: saveError } = await supabase.from('business_settings').upsert({ key: 'business_profile', value: updated }, { onConflict: 'key' })
    if (saveError) setError(saveError.message)
    else setBusiness(updated)
  }
  async function saveService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    const form = new FormData(event.currentTarget)
    const payload = { title: String(form.get('title')).trim(), description: String(form.get('description')).trim(), is_active: form.get('is_active') === 'on', sort_order: Number(form.get('sort_order') || 0) }
    const query = editingService?.id
      ? supabase.from('services').update(payload).eq('id', editingService.id)
      : supabase.from('services').insert(payload)
    const { error: saveError } = await query
    if (saveError) { setError(saveError.message); return }
    const { data, error: loadError } = await supabase.from('services').select('*').order('sort_order')
    if (loadError) setError(loadError.message)
    else if (data) { setServices(data.map(row => ({ id: row.id, title: row.title, description: row.description, icon: Wrench, iconName: 'Wrench', isActive: row.is_active }))); setEditingService(null); event.currentTarget.reset() }
  }
  async function deleteService(service: RepairService) {
    if (!supabase || !service.id || !window.confirm(`Delete "${service.title}"?`)) return
    const { error: deleteError } = await supabase.from('services').delete().eq('id', service.id)
    if (deleteError) setError(deleteError.message)
    else setServices(services.filter(item => item.id !== service.id))
  }
  if (!session || !isAdmin) return <div className="page-wrap admin-login"><PageIntro kicker="OWNER ACCESS" title={<>Tuga's<br /><em>dashboard.</em></>} description="Sign in with the administrator account configured in Supabase. Customer accounts cannot access business management." /><form className="form-card login-form" onSubmit={signIn}><h2>Administrator sign in</h2><label>Email<input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} /></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-blue">Sign in <ArrowRight size={16} /></button>{!supabase && <p className="muted-small">Admin is unavailable until Supabase is configured. See the README for setup.</p>}</form></div>
  return <div className="page-wrap admin-page"><div className="admin-head"><div><div className="eyebrow">TUGA'S BUSINESS TOOLS</div><h1>Dashboard</h1></div><button className="button button-outline button-small" onClick={async () => { await supabase?.auth.signOut(); setSession(false); setIsAdmin(false) }}>Sign out</button></div>{error && <p className="form-error" role="alert">{error}</p>}<div className="stats-grid">{[['Products', products.length], ['Orders', orders.length], ['Pending orders', orders.filter(row => row.status === 'pending').length], ['Repair requests', repairs.length], ['Low stock', products.filter(product => product.stock < 5).length]].map(([label, count]) => <div className="stat-card" key={label}><span>{label}</span><b>{count}</b></div>)}</div><div className="admin-tabs">{[['products', 'Products'], ['orders', 'Orders'], ['repairs', 'Repairs'], ['services', 'Repair services'], ['categories', 'Categories'], ['settings', 'Business settings']].map(([value, label]) => <button key={value} onClick={() => setTab(value)} className={tab === value ? 'active' : ''}>{label}</button>)}</div>
    {tab === 'products' && <div className="admin-panel"><form className="form-card admin-product-form" onSubmit={saveProduct}><h2>{editing ? 'Edit product' : 'Add a product'}</h2><div className="form-grid"><label>Product name<input name="name" required defaultValue={editing?.name ?? ''} /></label><label>Category<select name="category" required defaultValue={editing?.category ?? ''}><option value="" disabled>Select category</option>{categories.map(item => <option key={item}>{item}</option>)}</select></label><label>Price (GHS)<input name="price" type="number" min="0" step="0.01" required defaultValue={editing?.price ?? ''} /></label><label>Stock quantity<input name="stock" type="number" min="0" required defaultValue={editing?.stock ?? 0} /></label><label>Image URL<input name="image_url" type="url" defaultValue={editing?.image ?? ''} /></label><label>Upload photo<input name="photo" type="file" accept="image/*" /></label><label className="form-wide">Description<textarea name="description" rows={2} defaultValue={editing?.description ?? ''} /></label><label className="check-label"><input name="available" type="checkbox" defaultChecked={editing?.available ?? true} /> Available to customers</label></div><div className="admin-form-actions"><button disabled={saving} className="button button-blue">{saving ? 'Saving…' : editing ? 'Save changes' : 'Add product'}</button>{editing && <button type="button" className="button button-outline" onClick={() => setEditing(null)}>Cancel edit</button>}</div></form><div className="admin-table-wrap"><h2>Current products</h2><table><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Actions</th></tr></thead><tbody>{products.map(product => <tr key={product.id}><td>{product.name}<small>{product.category}</small></td><td>{money(product.price)}</td><td>{product.stock}</td><td><button className="table-action" onClick={() => { setEditing(product); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Edit</button><button className="table-action danger" onClick={() => void deleteProduct(product)}>Delete</button></td></tr>)}</tbody></table></div></div>}
    {tab === 'orders' && <AdminRecords title="Customer orders" rows={orders} type="orders" onStatus={changeStatus} />}
    {tab === 'repairs' && <AdminRecords title="Repair requests" rows={repairs} type="repair_bookings" onStatus={changeStatus} />}
    {tab === 'services' && <div className="admin-panel"><form key={editingService?.id ?? 'new'} className="form-card admin-product-form" onSubmit={saveService}><h2>{editingService ? 'Edit repair service' : 'Add a repair service'}</h2><div className="form-grid"><label className="form-wide">Service name<input name="title" required defaultValue={editingService?.title ?? ''} /></label><label className="form-wide">Description<textarea name="description" rows={3} defaultValue={editingService?.description ?? ''} /></label><label>Display order<input name="sort_order" type="number" defaultValue={0} /></label><label className="check-label"><input name="is_active" type="checkbox" defaultChecked={editingService?.isActive ?? true} /> Show on website</label></div><div className="admin-form-actions"><button className="button button-blue">{editingService ? 'Save service' : 'Add service'}</button>{editingService && <button type="button" className="button button-outline" onClick={() => setEditingService(null)}>Cancel</button>}</div></form><div className="admin-table-wrap"><h2>Repair services</h2><table><thead><tr><th>Service</th><th>Status</th><th>Actions</th></tr></thead><tbody>{services.map(service => <tr key={service.id ?? service.title}><td>{service.title}<small>{service.description}</small></td><td>{service.isActive === false ? 'Hidden' : 'Visible'}</td><td><button className="table-action" onClick={() => setEditingService(service)}>Edit</button>{service.id && <button className="table-action danger" onClick={() => void deleteService(service)}>Delete</button>}</td></tr>)}</tbody></table></div></div>}
    {tab === 'categories' && <div className="form-card category-admin"><h2>Shop categories</h2><p>Categories are managed here and appear automatically in the Accessories shop.</p><form onSubmit={addCategory}><input value={categoriesInput} onChange={event => setCategoriesInput(event.target.value)} placeholder="New category name" required /><button className="button button-blue button-small">Add category</button></form><div className="admin-category-list">{categories.map(item => <span key={item}>{item}<button className="table-action" onClick={() => void renameCategory(item)}>Edit</button><button className="table-action danger" onClick={() => void deleteCategory(item)}>Delete</button></span>)}</div></div>}
    {tab === 'settings' && <form key={JSON.stringify(business)} className="form-card category-admin" onSubmit={saveBusinessSettings}><h2>Business contact details</h2><p>These details appear on the website and are used for telephone and WhatsApp links.</p><div className="form-grid"><label>Business telephone<input name="phone" type="tel" required defaultValue={business.phone} /></label><label>WhatsApp number<input name="whatsapp" required defaultValue={business.whatsapp} /><small>Use international format, e.g. 233558305668</small></label><label className="form-wide">Shop location<input name="location" required defaultValue={business.location} /></label><label className="form-wide">Opening hours<input name="openingHours" required defaultValue={business.openingHours} /></label></div><button className="button button-blue form-submit">Save business details</button></form>}
  </div>
}

function AdminRecords({ title, rows, type, onStatus }: { title: string; rows: Record<string, unknown>[]; type: 'orders' | 'repair_bookings'; onStatus: (table: 'orders' | 'repair_bookings', id: string, status: string, extra?: Record<string, string>) => Promise<void> }) {
  const states = type === 'orders' ? ['pending', 'processing', 'ready_for_collection', 'completed', 'cancelled'] : ['pending', 'diagnosing', 'in_progress', 'ready', 'completed', 'cancelled']
  return <div className="admin-records"><h2>{title}</h2>{rows.length === 0 ? <div className="empty-state"><p>No {type === 'orders' ? 'orders' : 'repair requests'} yet.</p></div> : rows.map(row => <article className="record-card" key={String(row.id)}><div className="record-main"><div><b>{String(row.customer_name ?? 'Customer')}</b><a href={`tel:${String(row.phone ?? row.contact_number ?? '')}`}>{String(row.phone ?? row.contact_number ?? '')}</a></div><span className="record-date">{new Date(String(row.created_at)).toLocaleDateString('en-GH')}</span><select aria-label={`Update status for ${String(row.id)}`} value={String(row.status)} onChange={event => void onStatus(type, String(row.id), event.target.value)}>{states.map(state => <option key={state} value={state}>{state.replaceAll('_', ' ')}</option>)}</select></div>{type === 'orders' ? <><div className="record-details"><b>{money(Number(row.total_amount ?? 0))}</b> · {String(row.fulfillment ?? 'collection')} · {String(row.address ?? 'No address')}</div><AdminOrderItems value={row.order_items} /></> : <><p className="record-details">{String(row.phone_brand)} {String(row.phone_model)} — {String(row.fault_description)}</p><RepairNote row={row} onSave={note => onStatus('repair_bookings', String(row.id), String(row.status), { internal_notes: note })} /></>}</article>)}</div>
}

function AdminOrderItems({ value }: { value: unknown }) {
  if (!Array.isArray(value)) return null
  const items = value.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
  if (!items.length) return null
  return <ul className="record-items">{items.map((item, index) => <li key={String(item.id ?? index)}>{String(item.product_name)} × {String(item.quantity)} — {money(Number(item.subtotal))}</li>)}</ul>
}

function RepairNote({ row, onSave }: { row: Record<string, unknown>; onSave: (note: string) => Promise<void> }) {
  const [note, setNote] = useState(String(row.internal_notes ?? ''))
  return <div className="repair-note"><input value={note} onChange={event => setNote(event.target.value)} placeholder="Internal repair note (staff only)" /><button className="table-action" onClick={() => void onSave(note)}>Save note</button></div>
}

function NotFound() { return <div className="page-wrap not-found"><div className="eyebrow">NOT FOUND</div><h1>This page has<br /><em>lost its signal.</em></h1><Link className="button button-blue" to="/">Back to home <ArrowRight size={16} /></Link></div> }

function Footer() {
  const { business } = useBusiness()
  return <footer className="site-footer"><div className="footer-main"><div className="footer-brand"><Logo /><p>Repair. Accessorize.<br />Stay Connected.</p><a href={waLink("Hi Tuga's!", business.whatsapp)} className="footer-wa" target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp Tuga's</a></div><div className="footer-links"><div><b>EXPLORE</b><Link to="/shop">Accessories shop</Link><Link to="/repairs">Phone repairs</Link><Link to="/about">About Tuga's</Link><Link to="/contact">Contact us</Link></div><div><b>GET IN TOUCH</b><a href={`tel:${business.phone}`}>{business.phone}</a><p>{business.location}</p><Link to="/admin">Admin access</Link></div></div></div><div className="footer-bottom"><span>© {currentYear} Tuga's Phone Repair and Accessories</span><span>Sample catalogue products are for demonstration only.</span><a href="#top" onClick={event => { event.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Back to top <ArrowUpRight size={13} /></a></div></footer>
}

export default App
