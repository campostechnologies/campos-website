/**
 * CAMPOS TECHNOLOGIES - CLIENT APPLICATION SCRIPT
 * Real-Time Firestore Synchronization & UI Controllers
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { 
  getFirestore, 
  collection, 
  getDocs, 
  addDoc, 
  onSnapshot,
  serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// Firebase Configuration for campostechnologies
export const firebaseConfig = {
  apiKey: "AIzaSyDt1DIowo673gZ_XVSjESEykmuAbI_9mno",
  authDomain: "campostechnologies-30c28.firebaseapp.com",
  projectId: "campostechnologies-30c28",
  storageBucket: "campostechnologies-30c28.firebasestorage.app",
  messagingSenderId: "372832770207",
  appId: "1:372832770207:web:d845e139d1571838172aaa",
  measurementId: "G-57D8SYB2YB"
};

// Initialize Firebase & Firestore
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// WhatsApp Business Contact
export const WHATSAPP_NUMBER = "918624970855";

// Curated Default Stock (Offline & Fast CDN Fallback)
export const DEFAULT_LAPTOPS = [
  {
    id: "dell-latitude-5430",
    title: "Dell Latitude 5430",
    brand: "Dell",
    category: "Laptops",
    stockQty: 1,
    processor: "Intel Core i5-1235U (12th Gen)",
    ram: "16 GB DDR4",
    storage: "512 GB NVMe SSD",
    display: '14.0" FHD Anti-Glare IPS',
    condition: "Grade A+ Refurbished",
    price: 32500,
    mrp: 78000,
    warranty: "3 Months Testing Warranty",
    status: "available",
    image: "images/dell-latitude.jpg",
    description: "Business-class corporate ultrabook with 12th Gen performance, backlit keyboard, Wi-Fi 6, USB Type-C Thunderbolt."
  },
  {
    id: "hp-elitebook-840-g8",
    title: "HP EliteBook 840 G8",
    brand: "HP",
    category: "Laptops",
    stockQty: 1,
    processor: "Intel Core i5-1145G7 (11th Gen vPro)",
    ram: "16 GB DDR4",
    storage: "256 GB NVMe SSD",
    display: '14.0" FHD Micro-Edge IPS',
    condition: "Grade A+ Corporate",
    price: 29500,
    mrp: 85000,
    warranty: "3 Months Testing Warranty",
    status: "available",
    image: "images/hp-elitebook.jpg",
    description: "Premium aluminum unibody, Bang & Olufsen audio, fast charging, excellent 5-6 hour battery life."
  },
  {
    id: "lenovo-thinkpad-t480",
    title: "Lenovo ThinkPad T480",
    brand: "Lenovo",
    category: "Laptops",
    stockQty: 1,
    processor: "Intel Core i5-8250U Quad Core",
    ram: "16 GB DDR4",
    storage: "512 GB SSD",
    display: '14.0" FHD Matte IPS',
    condition: "Tested Grade A",
    price: 19500,
    mrp: 65000,
    warranty: "1 Month Testing Warranty",
    status: "available",
    image: "images/lenovo-thinkpad.jpg",
    description: "Legendary ThinkPad spill-resistant keyboard, dual battery design, rugged military-grade durability."
  },
  {
    id: "dell-latitude-7490",
    title: "Dell Latitude 7490",
    brand: "Dell",
    category: "Laptops",
    stockQty: 0,
    processor: "Intel Core i7-8650U (8th Gen)",
    ram: "16 GB DDR4",
    storage: "512 GB SSD",
    display: '14.0" FHD Slim Bezel',
    condition: "Grade A Refurbished",
    price: 22000,
    mrp: 75000,
    warranty: "1 Month Testing Warranty",
    status: "sold",
    image: "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=600&auto=format&fit=crop&q=80",
    description: "Powerful Core i7 processor for coding and multitasking, lightweight carbon fiber reinforced chassis."
  },
  {
    id: "lenovo-thinkpad-x1-carbon",
    title: "Lenovo ThinkPad X1 Carbon (Gen 7)",
    brand: "Lenovo",
    category: "Laptops",
    stockQty: 1,
    processor: "Intel Core i7-8565U",
    ram: "16 GB RAM",
    storage: "512 GB NVMe SSD",
    display: '14.0" 2K / FHD Dolby Vision',
    condition: "Grade A+ Ultralight (1.08 kg)",
    price: 36000,
    mrp: 120000,
    warranty: "3 Months Testing Warranty",
    status: "available",
    image: "https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?w=600&auto=format&fit=crop&q=80",
    description: "Ultra-premium flagship corporate laptop weighing just 1.08kg. High durability, exceptional battery backup."
  },
  {
    id: "hp-probook-440-g7",
    title: "HP ProBook 440 G7",
    brand: "HP",
    category: "Laptops",
    stockQty: 1,
    processor: "Intel Core i5-10210U (10th Gen)",
    ram: "8 GB DDR4 (Upgradable to 32GB)",
    storage: "256 GB NVMe SSD + 1TB HDD",
    display: '14.0" FHD Anti-Glare',
    condition: "Grade A Refurbished",
    price: 24500,
    mrp: 62000,
    warranty: "1 Month Testing Warranty",
    status: "available",
    image: "https://images.unsplash.com/photo-1531297484001-80022131f5a1?w=600&auto=format&fit=crop&q=80",
    description: "Dual storage capability with fast NVMe for Windows and 1TB for files. Great for student & office work."
  }
];

// Helper: Format Indian Rupee (INR)
export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
}

// Show Toast Notification
export function showToast(message, type = 'success') {
  let toast = document.getElementById('global-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'global-toast';
    toast.className = 'toast-msg';
    document.body.appendChild(toast);
  }
  toast.innerHTML = (type === 'success' ? '✅ ' : 'ℹ️ ') + message;
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3500);
}

// Generate WhatsApp Enquiry Link
export function createWhatsAppLink(laptopTitle, price) {
  const text = encodeURIComponent(
    `Hello Campos Technologies! I am interested in buying: ${laptopTitle} (Price: ${formatINR(price)}). Is this laptop in stock? Please share delivery and payment details.`
  );
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${text}`;
}

// Generate WhatsApp Repair Link
export function createWhatsAppRepairLink(laptopModel, problem) {
  const text = encodeURIComponent(
    `Hello Campos Technologies! I need laptop repair service for: ${laptopModel}.\nProblem: ${problem}.\nPlease give me an estimate.`
  );
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${text}`;
}

// Safe HTML Escaping for Dynamic Firestore Data
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Helper: Collect Valid Photos (Supports Firebase Storage HTTPS URLs & Legacy Base64 Data URIs)
function getProductPhotos(item) {
  const fromArray = Array.isArray(item?.images)
    ? item.images.filter(src => typeof src === 'string' && src.trim().length > 0).map(s => s.trim())
    : [];
  if (fromArray.length > 0) return fromArray;
  if (typeof item?.image === 'string' && item.image.trim().length > 0) return [item.image.trim()];
  return [];
}

// Sync Live Firestore Products into JSON-LD Product + Offer Schema
function syncLiveProductJsonLd(products) {
  if (typeof document === 'undefined' || !Array.isArray(products) || !products.length) return;
  const availableItems = products.filter(p => p.status === 'available').slice(0, 20);
  if (!availableItems.length) return;

  const schemaObj = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Live Refurbished Laptops & Hardware - Campos Technologies Goa",
    "itemListElement": availableItems.map((p, idx) => {
      const photos = getProductPhotos(p);
      const rawImg = photos[0] || '';
      const schemaImg = /^https?:\/\//i.test(rawImg) ? rawImg : 'https://campostechnologies.com/images/logo.png';
      return {
        "@type": "ListItem",
        "position": idx + 1,
        "item": {
          "@type": "Product",
          "name": p.title || 'Refurbished Laptop',
          "image": schemaImg,
          "description": `${p.description || 'Tested hardware in Goa'}${p.warranty ? ' Warranty: ' + p.warranty : ''}`,
          "brand": { "@type": "Brand", "name": p.brand || 'Campos' },
          "category": p.category || 'Laptops',
          "offers": {
            "@type": "Offer",
            "priceCurrency": "INR",
            "price": String(Number(p.price) || 0),
            "itemCondition": "https://schema.org/RefurbishedCondition",
            "availability": "https://schema.org/InStock",
            "seller": { "@type": "Organization", "name": "Campos Technologies" },
            "url": window.location.href
          }
        }
      };
    })
  };

  let tag = document.getElementById('dynamic-product-jsonld');
  if (!tag) {
    tag = document.createElement('script');
    tag.id = 'dynamic-product-jsonld';
    tag.type = 'application/ld+json';
    document.head.appendChild(tag);
  }
  tag.textContent = JSON.stringify(schemaObj);
}

// Render Products Grid & Multi-Photo Gallery Support
let renderedCatalog = [];

export function renderProducts(laptops, containerId = 'featured-products-grid', activeFilter = 'all', searchTerm = '') {
  const container = document.getElementById(containerId);
  if (!container) return;

  renderedCatalog = laptops;
  const q = (searchTerm || '').trim().toLowerCase();

  const filtered = laptops.filter(laptop => {
    const f = (activeFilter || 'all').toLowerCase();
    const matchesTab =
      f === 'all' ? true :
      f === 'available' ? laptop.status === 'available' :
      (laptop.brand || '').toLowerCase() === f || (laptop.category || '').toLowerCase() === f;

    if (!matchesTab) return false;
    if (!q) return true;

    const hay = `${laptop.title || ''} ${laptop.brand || ''} ${laptop.category || ''} ${laptop.processor || ''} ${laptop.ram || ''} ${laptop.storage || ''} ${laptop.condition || ''} ${laptop.warranty || ''} ${laptop.description || ''}`.toLowerCase();
    return hay.includes(q);
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted);">
        <h3>No products found for this filter</h3>
        <p>Please contact us directly on WhatsApp to check latest offline stock.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(laptop => {
    const isAvailable = laptop.status === 'available';
    const waLink = createWhatsAppLink(laptop.title || 'Product', Number(laptop.price) || 0);
    const photos = getProductPhotos(laptop);
    const coverImg = photos[0] || 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600&auto=format&fit=crop&q=80';
    const priceNum = Number(laptop.price) || 0;
    const mrpNum = Number(laptop.mrp) || 0;
    const discountPct = (mrpNum > priceNum && priceNum > 0) ? Math.round(((mrpNum - priceNum) / mrpNum) * 100) : 0;
    const displayLabel = (laptop.display && laptop.display.trim() !== '.') ? laptop.display.split(' ')[0] : '-';
    const safeId = escapeHtml(laptop.id);
    const safeTitle = escapeHtml(laptop.title || 'Hardware');
    const safeBrand = escapeHtml(laptop.brand || laptop.category || 'Campos');
    const stockNum = Number(laptop.stockQty);
    const stockText = isAvailable
      ? (Number.isFinite(stockNum) && stockNum > 1 ? `Available (${stockNum})` : 'Available')
      : 'Sold Out';

    return `
      <div class="product-card ${isAvailable ? '' : 'sold-out'}" data-id="${safeId}">
        <div class="product-image-box" onclick="window.openProductGallery('${safeId}')">
          <span class="brand-badge">${safeBrand}</span>
          <span class="stock-badge ${isAvailable ? 'badge-available' : 'badge-sold'}">
            ${stockText}
          </span>
          <img src="${escapeHtml(coverImg)}" alt="${safeTitle} - Campos Technologies" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600&auto=format&fit=crop&q=80'">
          <span class="photo-count-badge">
            ${photos.length > 1 ? `📷 ${photos.length} Photos` : '🔍 View Photo'}
          </span>
        </div>
        <div class="product-body">
          <h3 class="product-title" style="cursor:pointer;" onclick="window.openProductGallery('${safeId}')">${safeTitle}</h3>
          <span class="product-condition">${escapeHtml(laptop.condition || '')} ${laptop.warranty ? '• ' + escapeHtml(laptop.warranty) : ''}</span>
          
          <div class="product-specs">
            <div class="spec-item" title="Processor / Type">
              <span class="spec-icon">⚡</span>
              <span>${escapeHtml((laptop.processor || '').split('(')[0] || laptop.category || '-')}</span>
            </div>
            <div class="spec-item" title="RAM / Memory">
              <span class="spec-icon">💾</span>
              <span>${escapeHtml(laptop.ram || '-')}</span>
            </div>
            <div class="spec-item" title="Storage">
              <span class="spec-icon">💽</span>
              <span>${escapeHtml(laptop.storage || '-')}</span>
            </div>
            <div class="spec-item" title="Screen / Spec">
              <span class="spec-icon">🖥️</span>
              <span>${escapeHtml(displayLabel)}</span>
            </div>
          </div>

          <div class="product-footer" style="flex-direction: column; align-items: stretch; gap: 12px;">
            <div class="product-price" style="flex-direction: row; justify-content: space-between; align-items: baseline;">
              <span class="price-val">${formatINR(priceNum)}</span>
              ${discountPct > 0 ? `<span class="price-sub"><s>${formatINR(mrpNum)}</s> (${discountPct}% Off)</span>` : ''}
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              <button type="button" onclick="window.openProductGallery('${safeId}')" class="btn btn-outline" style="padding: 8px 10px; font-size: 0.78rem; width: 100%;">
                👁️ View Details
              </button>
              ${isAvailable ? `
                <a href="${waLink}" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding: 8px 10px; font-size: 0.78rem; width: 100%;">
                  💬 Enquire
                </a>
              ` : `
                <button class="btn btn-outline" disabled style="padding: 8px 10px; font-size: 0.78rem; cursor: not-allowed; width: 100%;">
                  Sold Out
                </button>
              `}
            </div>
            <div style="display: grid; grid-template-columns: 1fr auto; gap: 8px;">
              ${isAvailable ? `
                <button type="button" onclick="window.addToCart('${safeId}', false)" class="btn btn-primary" style="padding: 8px 10px; font-size: 0.78rem; width: 100%;">
                  🛒 Add to Cart
                </button>
              ` : `
                <button type="button" class="btn btn-outline" disabled style="padding: 8px 10px; font-size: 0.78rem; cursor: not-allowed; width: 100%;">
                  Out of Stock
                </button>
              `}
              <button type="button" onclick="window.toggleWishlist('${safeId}')" data-product-id="${safeId}" class="btn btn-outline btn-wish-toggle ${isInWishlist(laptop.id) ? 'saved' : ''}" style="padding: 8px 10px; font-size: 0.78rem; white-space: nowrap;">
                ${isInWishlist(laptop.id) ? '❤️ Saved' : '♡ Save'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  syncLiveProductJsonLd(laptops);
}

// =========================================================================
// SILENT GUEST UID + PERSISTENT CART & WISHLIST (localStorage, Zero Login)
// =========================================================================
const memoryFallback = {};
function safeGetStorage(key) {
  try { return window.localStorage.getItem(key); } catch { return memoryFallback[key] ?? null; }
}
function safeSetStorage(key, val) {
  try { window.localStorage.setItem(key, val); } catch { memoryFallback[key] = val; }
}

export function getGuestUid() {
  let uid = safeGetStorage('campos_guest_uid');
  if (!uid) {
    const rand = (window.crypto?.randomUUID ? window.crypto.randomUUID().replace(/-/g, '').slice(0, 12) : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);
    uid = `guest_${rand}`;
    safeSetStorage('campos_guest_uid', uid);
  }
  return uid;
}

function getCartKey() { return `campos_cart_${getGuestUid()}`; }
function getWishKey() { return `campos_wishlist_${getGuestUid()}`; }

export function getCart() {
  try {
    const raw = JSON.parse(safeGetStorage(getCartKey()) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}

function saveCart(items) {
  safeSetStorage(getCartKey(), JSON.stringify(items));
  updateCartAndWishBadges();
  renderCartDrawerBody();
}

export function getWishlist() {
  try {
    const raw = JSON.parse(safeGetStorage(getWishKey()) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}

function saveWishlist(items) {
  safeSetStorage(getWishKey(), JSON.stringify(items));
  updateCartAndWishBadges();
  renderCartDrawerBody();
  refreshProductCardWishButtons();
}

function findCatalogProduct(productId) {
  return renderedCatalog.find(p => p.id === productId) || DEFAULT_LAPTOPS.find(p => p.id === productId);
}

function isInWishlist(productId) {
  return getWishlist().some(w => w.id === productId);
}

function refreshProductCardWishButtons() {
  document.querySelectorAll('.btn-wish-toggle').forEach(btn => {
    const id = btn.getAttribute('data-product-id');
    const saved = isInWishlist(id);
    btn.classList.toggle('saved', saved);
    btn.innerText = saved ? '❤️ Saved' : '♡ Save';
  });
}

window.addToCart = function(productId, openDrawer = false) {
  const item = findCatalogProduct(productId);
  if (!item) return;
  if (item.status !== 'available') {
    showToast('This product is currently sold out.', 'info');
    return;
  }
  const photos = getProductPhotos(item);
  const cover = photos[0] || 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600&auto=format&fit=crop&q=80';
  const cart = getCart();
  const existing = cart.find(c => c.id === item.id);
  const maxQty = Number(item.stockQty) > 0 ? Number(item.stockQty) : 5;
  if (existing) {
    if (existing.qty < maxQty) existing.qty += 1;
    else showToast(`Max available stock (${maxQty}) already in cart.`, 'info');
  } else {
    cart.push({
      id: item.id,
      title: item.title || 'Hardware',
      brand: item.brand || '',
      price: Number(item.price) || 0,
      image: cover,
      qty: 1
    });
  }
  saveCart(cart);
  showToast(`Added "${item.title}" to cart!`);
  if (openDrawer) window.openCartDrawer('cart');
};

window.toggleWishlist = function(productId) {
  const item = findCatalogProduct(productId);
  if (!item) return;
  const list = getWishlist();
  const idx = list.findIndex(w => w.id === productId);
  if (idx !== -1) {
    list.splice(idx, 1);
    saveWishlist(list);
    showToast('Removed from wishlist.', 'info');
  } else {
    const photos = getProductPhotos(item);
    list.push({
      id: item.id,
      title: item.title || 'Hardware',
      brand: item.brand || '',
      price: Number(item.price) || 0,
      status: item.status || 'available',
      image: photos[0] || 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600&auto=format&fit=crop&q=80'
    });
    saveWishlist(list);
    showToast(`Saved "${item.title}" to wishlist!`);
  }
};

let activeDrawerTab = 'cart';

function updateCartAndWishBadges() {
  const cartCount = getCart().reduce((sum, i) => sum + (Number(i.qty) || 1), 0);
  const wishCount = getWishlist().length;
  const cartBadge = document.getElementById('campos-cart-badge');
  const wishBadge = document.getElementById('campos-wish-badge');
  const tabCartLabel = document.getElementById('drawer-tab-cart');
  const tabWishLabel = document.getElementById('drawer-tab-wish');
  if (cartBadge) cartBadge.innerText = String(cartCount);
  if (wishBadge) wishBadge.innerText = String(wishCount);
  if (tabCartLabel) tabCartLabel.innerText = `🛒 Cart (${cartCount})`;
  if (tabWishLabel) tabWishLabel.innerText = `♡ Wishlist (${wishCount})`;
}

function buildCartSummaryText(cart) {
  return cart.map((c, idx) => `${idx + 1}. ${c.title} x${c.qty} (${formatINR(c.price * c.qty)})`).join('\n');
}

function ensureCartDrawer() {
  let overlay = document.getElementById('campos-cart-overlay');
  if (overlay) return overlay;

  overlay = document.createElement('div');
  overlay.id = 'campos-cart-overlay';
  overlay.className = 'cart-drawer-overlay';
  overlay.innerHTML = `
    <aside class="cart-drawer" role="dialog" aria-label="Shopping Cart and Wishlist">
      <div class="cart-drawer-header">
        <div>
          <h3 style="margin:0; font-size:1.15rem; color:var(--text-main);">Campos Store Bag</h3>
          <span id="cart-guest-uid-label" style="font-size:0.72rem; color:var(--text-sub);"></span>
        </div>
        <button type="button" id="cart-drawer-close" class="modal-close" style="position:static;" aria-label="Close bag">✕</button>
      </div>
      <div class="cart-drawer-tabs">
        <button type="button" id="drawer-tab-cart" class="cart-tab-btn active">🛒 Cart (0)</button>
        <button type="button" id="drawer-tab-wish" class="cart-tab-btn">♡ Wishlist (0)</button>
      </div>
      <div id="cart-drawer-body" class="cart-drawer-body"></div>
    </aside>
  `;
  document.body.appendChild(overlay);

  const close = () => overlay.classList.remove('active');
  document.getElementById('cart-drawer-close').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.getElementById('drawer-tab-cart').addEventListener('click', () => {
    activeDrawerTab = 'cart';
    renderCartDrawerBody();
  });
  document.getElementById('drawer-tab-wish').addEventListener('click', () => {
    activeDrawerTab = 'wish';
    renderCartDrawerBody();
  });
  return overlay;
}

window.openCartDrawer = function(tab = 'cart') {
  activeDrawerTab = tab === 'wish' ? 'wish' : 'cart';
  const overlay = ensureCartDrawer();
  const uidLabel = document.getElementById('cart-guest-uid-label');
  if (uidLabel) uidLabel.innerText = `Session UID: ${getGuestUid()}`;
  updateCartAndWishBadges();
  renderCartDrawerBody();
  overlay.classList.add('active');
};

function renderCartDrawerBody() {
  const body = document.getElementById('cart-drawer-body');
  if (!body) return;

  document.getElementById('drawer-tab-cart')?.classList.toggle('active', activeDrawerTab === 'cart');
  document.getElementById('drawer-tab-wish')?.classList.toggle('active', activeDrawerTab === 'wish');

  if (activeDrawerTab === 'wish') {
    const wish = getWishlist();
    if (!wish.length) {
      body.innerHTML = `<div class="cart-empty">No saved items yet.<br><small>Tap "♡ Save" on any product to bookmark it.</small></div>`;
      return;
    }
    body.innerHTML = wish.map(w => `
      <div class="cart-item-row">
        <img src="${escapeHtml(w.image)}" alt="${escapeHtml(w.title)}" class="cart-item-img">
        <div style="flex:1; min-width:0;">
          <div style="font-weight:700; font-size:0.88rem; color:var(--text-main);">${escapeHtml(w.title)}</div>
          <div style="font-size:0.82rem; font-weight:700; color:var(--primary); margin:3px 0;">${formatINR(w.price)}</div>
          <div style="display:flex; gap:6px; margin-top:6px;">
            <button type="button" class="btn btn-primary cart-wish-move" data-id="${escapeHtml(w.id)}" style="padding:4px 10px; font-size:0.74rem;">🛒 Move to Cart</button>
            <button type="button" class="btn btn-outline cart-wish-del" data-id="${escapeHtml(w.id)}" style="padding:4px 9px; font-size:0.74rem; color:var(--danger);">Remove</button>
          </div>
        </div>
      </div>
    `).join('');

    body.querySelectorAll('.cart-wish-move').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const list = getWishlist();
        const found = list.find(x => x.id === id);
        if (found) {
          const cart = getCart();
          const ex = cart.find(c => c.id === found.id);
          if (ex) ex.qty += 1;
          else cart.push({ id: found.id, title: found.title, brand: found.brand, price: found.price, image: found.image, qty: 1 });
          saveCart(cart);
        }
        saveWishlist(list.filter(x => x.id !== id));
        activeDrawerTab = 'cart';
        renderCartDrawerBody();
        showToast('Moved to cart!');
      });
    });
    body.querySelectorAll('.cart-wish-del').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        saveWishlist(getWishlist().filter(x => x.id !== id));
      });
    });
    return;
  }

  const cart = getCart();
  if (!cart.length) {
    body.innerHTML = `<div class="cart-empty">Your shopping bag is empty.<br><small>Browse laptops &amp; hardware and tap "Add to Cart".</small></div>`;
    return;
  }

  const total = cart.reduce((s, i) => s + (Number(i.price) * (Number(i.qty) || 1)), 0);
  const waMsg = encodeURIComponent(
    `Hello CAMPOS TECHNOLOGIES!\nGuest UID: ${getGuestUid()}\nI would like to order:\n${buildCartSummaryText(cart)}\n\nEstimated Total: ${formatINR(total)}\nPlease confirm availability & pickup/delivery.`
  );
  const waHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${waMsg}`;

  body.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:16px;">
      ${cart.map(c => `
        <div class="cart-item-row">
          <img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.title)}" class="cart-item-img">
          <div style="flex:1; min-width:0;">
            <div style="font-weight:700; font-size:0.86rem; color:var(--text-main);">${escapeHtml(c.title)}</div>
            <div style="font-size:0.82rem; font-weight:700; color:var(--primary); margin:2px 0;">${formatINR(c.price)} each</div>
            <div style="display:flex; align-items:center; gap:8px; margin-top:6px;">
              <button type="button" class="cart-qty-btn" data-id="${escapeHtml(c.id)}" data-delta="-1">−</button>
              <strong style="font-size:0.84rem; min-width:18px; text-align:center;">${c.qty}</strong>
              <button type="button" class="cart-qty-btn" data-id="${escapeHtml(c.id)}" data-delta="1">+</button>
              <button type="button" class="cart-remove-btn" data-id="${escapeHtml(c.id)}" style="margin-left:auto; font-size:0.74rem; color:var(--danger); background:none; border:none; cursor:pointer;">Remove</button>
            </div>
          </div>
        </div>
      `).join('')}
    </div>

    <div class="cart-total-box">
      <span>Estimated Total</span>
      <strong>${formatINR(total)}</strong>
    </div>

    <form id="cart-checkout-form" style="display:flex; flex-direction:column; gap:10px; margin-top:14px;">
      <input type="text" id="cart-cust-name" class="form-control" placeholder="Your Full Name *" required style="padding:10px 12px; font-size:0.86rem;">
      <input type="tel" id="cart-cust-phone" class="form-control" placeholder="Mobile / WhatsApp Number *" required style="padding:10px 12px; font-size:0.86rem;">
      <input type="text" id="cart-cust-address" class="form-control" placeholder="Pickup at Panaji OR Delivery City/PIN (Optional)" style="padding:10px 12px; font-size:0.86rem;">
      <button type="submit" id="btn-cart-checkout" class="btn btn-primary" style="width:100%; padding:11px;">✅ Confirm Order Enquiry</button>
      <a href="${waHref}" target="_blank" rel="noopener" class="btn btn-whatsapp" style="width:100%; padding:10px; text-align:center; justify-content:center;">💬 Checkout via WhatsApp</a>
    </form>
  `;

  body.querySelectorAll('.cart-qty-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const delta = Number(btn.getAttribute('data-delta'));
      const list = getCart();
      const target = list.find(x => x.id === id);
      if (!target) return;
      target.qty = (Number(target.qty) || 1) + delta;
      const next = target.qty <= 0 ? list.filter(x => x.id !== id) : list;
      saveCart(next);
    });
  });

  body.querySelectorAll('.cart-remove-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      saveCart(getCart().filter(x => x.id !== id));
    });
  });

  document.getElementById('cart-checkout-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-cart-checkout');
    if (btn) { btn.disabled = true; btn.innerText = 'Placing Order...'; }

    const name = document.getElementById('cart-cust-name')?.value?.trim() || 'Website Customer';
    const phone = document.getElementById('cart-cust-phone')?.value?.trim() || '';
    const addr = document.getElementById('cart-cust-address')?.value?.trim() || 'Panaji Store Pickup / Goa';
    const guestUid = getGuestUid();
    const summaryTitles = cart.map(c => `${c.title} (x${c.qty})`).join(', ');
    const fullDetails = `Guest UID: ${guestUid}\nItems:\n${buildCartSummaryText(cart)}\nTotal: ${formatINR(total)}\nDelivery/Pickup: ${addr}`;

    const res = await submitEnquiry({
      type: 'Product Order',
      customerName: name,
      phone,
      laptopModel: `${summaryTitles} | ${formatINR(total)}`.slice(0, 180),
      problemDescription: fullDetails,
      guestUid,
      cartItems: cart.map(c => ({ id: c.id, title: c.title, price: c.price, qty: c.qty })),
      cartTotal: total
    });

    if (btn) { btn.disabled = false; btn.innerText = '✅ Confirm Order Enquiry'; }
    if (!res.success) {
      showToast('Could not submit online. Use WhatsApp Checkout below.', 'info');
      return;
    }

    saveCart([]);
    document.getElementById('campos-cart-overlay')?.classList.remove('active');
    showToast(`Order Enquiry #${res.id.slice(0, 6).toUpperCase()} sent! Our team will contact you shortly.`);
    if (confirm('Order received! Open WhatsApp now to share instant confirmation with Campos Technologies?')) {
      window.open(waHref, '_blank');
    }
  });
}

function injectHeaderCartControls() {
  if (document.getElementById('admin-main-panel')) return;
  if (document.getElementById('btn-header-cart')) return;
  getGuestUid();

  const navActions = document.querySelector('.nav-actions');
  if (navActions) {
    const wishBtn = document.createElement('button');
    wishBtn.type = 'button';
    wishBtn.id = 'btn-header-wish';
    wishBtn.className = 'cart-nav-btn';
    wishBtn.setAttribute('aria-label', 'Open Wishlist');
    wishBtn.innerHTML = `♡ <span id="campos-wish-badge">0</span>`;
    wishBtn.addEventListener('click', () => window.openCartDrawer('wish'));

    const cartBtn = document.createElement('button');
    cartBtn.type = 'button';
    cartBtn.id = 'btn-header-cart';
    cartBtn.className = 'cart-nav-btn';
    cartBtn.setAttribute('aria-label', 'Open Shopping Cart');
    cartBtn.innerHTML = `🛒 <span id="campos-cart-badge">0</span>`;
    cartBtn.addEventListener('click', () => window.openCartDrawer('cart'));

    const toggle = navActions.querySelector('.menu-toggle');
    if (toggle) {
      navActions.insertBefore(wishBtn, toggle);
      navActions.insertBefore(cartBtn, toggle);
    } else {
      navActions.appendChild(wishBtn);
      navActions.appendChild(cartBtn);
    }
  }
  updateCartAndWishBadges();
}

// Product Photo Gallery Lightbox Modal (Supports Multi-Photo Swipe/Click)
let galleryState = { images: [], idx: 0 };

function ensureGalleryModal() {
  let overlay = document.getElementById('campos-gallery-modal');
  if (overlay) return overlay;

  overlay = document.createElement('div');
  overlay.id = 'campos-gallery-modal';
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-box">
      <button class="modal-close" aria-label="Close gallery" id="gallery-close-btn">✕</button>
      <h3 id="gallery-title" style="font-size: 1.35rem; color: var(--text-main); margin-bottom: 4px; padding-right: 30px;"></h3>
      <p id="gallery-subtitle" style="font-size: 0.85rem; color: var(--accent); font-weight: 700; margin-bottom: 14px;"></p>

      <div class="gallery-main-wrap">
        <img id="gallery-main-img" src="" alt="Product Photo">
        <button class="gallery-nav-btn" id="gallery-prev-btn" style="left: 10px;">‹</button>
        <button class="gallery-nav-btn" id="gallery-next-btn" style="right: 10px;">›</button>
      </div>

      <div class="gallery-thumbs" id="gallery-thumbs"></div>

      <p id="gallery-desc" style="font-size: 0.88rem; color: var(--text-muted); margin-bottom: 16px; line-height: 1.5;"></p>

      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding-top: 12px; border-top: 1px solid var(--border);">
        <div>
          <span id="gallery-price" style="font-size: 1.4rem; font-weight: 800; color: var(--primary);"></span>
          <span id="gallery-specs" style="display: block; font-size: 0.78rem; color: var(--text-sub);"></span>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" id="gallery-add-cart-btn" class="btn btn-outline" style="padding: 10px 14px;">🛒 Add to Cart</button>
          <button type="button" id="gallery-buy-now-btn" class="btn btn-primary" style="padding: 10px 14px;">⚡ Buy Now</button>
          <a id="gallery-wa-btn" href="#" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding: 10px 16px;">
            💬 WhatsApp
          </a>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const closeModal = () => overlay.classList.remove('active');
  document.getElementById('gallery-close-btn').addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  document.getElementById('gallery-prev-btn').addEventListener('click', () => {
    if (galleryState.images.length <= 1) return;
    galleryState.idx = (galleryState.idx - 1 + galleryState.images.length) % galleryState.images.length;
    updateGallerySlide();
  });

  document.getElementById('gallery-next-btn').addEventListener('click', () => {
    if (galleryState.images.length <= 1) return;
    galleryState.idx = (galleryState.idx + 1) % galleryState.images.length;
    updateGallerySlide();
  });

  return overlay;
}

function updateGallerySlide() {
  const mainImg = document.getElementById('gallery-main-img');
  const thumbsEl = document.getElementById('gallery-thumbs');
  if (!mainImg) return;

  mainImg.src = galleryState.images[galleryState.idx] || '';
  if (thumbsEl) {
    thumbsEl.querySelectorAll('.gallery-thumb-item').forEach((el, i) => {
      el.classList.toggle('active', i === galleryState.idx);
    });
  }
}

window.openProductGallery = function(productId) {
  const item = renderedCatalog.find(p => p.id === productId) || DEFAULT_LAPTOPS.find(p => p.id === productId);
  if (!item) return;

  const overlay = ensureGalleryModal();
  const photos = getProductPhotos(item);
  galleryState = { images: photos, idx: 0 };

  document.getElementById('gallery-title').innerText = item.title || '';
  document.getElementById('gallery-subtitle').innerText = `${item.condition || ''} ${item.warranty ? '• ' + item.warranty : ''}`;
  document.getElementById('gallery-desc').innerText = item.description || 'Tested hardware in stock at Alfran Plaza, Panaji, Goa.';
  const priceNum = Number(item.price) || 0;
  const mrpNum = Number(item.mrp) || 0;
  const discountPct = (mrpNum > priceNum && priceNum > 0) ? Math.round(((mrpNum - priceNum) / mrpNum) * 100) : 0;
  document.getElementById('gallery-price').innerHTML = discountPct > 0
    ? `${formatINR(priceNum)} <span style="font-size: 0.82rem; font-weight: 600; color: var(--text-sub); margin-left: 6px;"><s>${formatINR(mrpNum)}</s> (${discountPct}% Off)</span>`
    : formatINR(priceNum);
  document.getElementById('gallery-specs').innerText = `${item.processor || ''} | ${item.ram || ''} | ${item.storage || ''} | ${item.display || ''}`;

  const waBtn = document.getElementById('gallery-wa-btn');
  waBtn.href = createWhatsAppLink(item.title, item.price);

  const addCartBtn = document.getElementById('gallery-add-cart-btn');
  const buyNowBtn = document.getElementById('gallery-buy-now-btn');
  const avail = item.status === 'available';
  if (addCartBtn) {
    addCartBtn.disabled = !avail;
    addCartBtn.onclick = () => window.addToCart(item.id, false);
  }
  if (buyNowBtn) {
    buyNowBtn.disabled = !avail;
    buyNowBtn.onclick = () => {
      overlay.classList.remove('active');
      window.addToCart(item.id, true);
    };
  }

  const prevBtn = document.getElementById('gallery-prev-btn');
  const nextBtn = document.getElementById('gallery-next-btn');
  const thumbsEl = document.getElementById('gallery-thumbs');

  if (photos.length <= 1) {
    prevBtn.style.display = 'none';
    nextBtn.style.display = 'none';
    thumbsEl.style.display = 'none';
  } else {
    prevBtn.style.display = 'flex';
    nextBtn.style.display = 'flex';
    thumbsEl.style.display = 'flex';
    thumbsEl.innerHTML = photos.map((src, i) => `
      <div class="gallery-thumb-item ${i === 0 ? 'active' : ''}" data-idx="${i}">
        <img src="${escapeHtml(src)}" alt="Thumb ${i + 1}">
      </div>
    `).join('');

    thumbsEl.querySelectorAll('.gallery-thumb-item').forEach(el => {
      el.addEventListener('click', () => {
        galleryState.idx = Number(el.getAttribute('data-idx'));
        updateGallerySlide();
      });
    });
  }

  updateGallerySlide();
  overlay.classList.add('active');
};

// REAL-TIME LISTENER: Listen to Products in Live Sync (No orderBy so docs missing createdAt never get dropped)
export function listenToLaptops(callback) {
  try {
    const colRef = collection(db, "products");
    return onSnapshot(colRef, (snapshot) => {
      if (!snapshot.empty) {
        const liveList = [];
        snapshot.forEach(doc => {
          liveList.push({ id: doc.id, ...doc.data() });
        });
        liveList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        callback(liveList);
      } else {
        callback(DEFAULT_LAPTOPS);
      }
    }, (error) => {
      console.warn("Firestore real-time listener error:", error.message);
      callback(DEFAULT_LAPTOPS);
    });
  } catch (err) {
    console.warn("Real-time listener setup failed, using default:", err);
    callback(DEFAULT_LAPTOPS);
  }
}

// Submit Customer Enquiry to Firestore (Exact Android Enquiry Schema Contract)
export async function submitEnquiry(data) {
  try {
    const payload = {
      type: String(data?.type || 'Repair Booking').trim(),
      customerName: String(data?.customerName || '').trim(),
      phone: String(data?.phone || '').trim(),
      laptopModel: String(data?.laptopModel || '').trim(),
      problemDescription: String(data?.problemDescription || '').trim(),
      createdAt: serverTimestamp(),
      status: "New"
    };
    if (data?.guestUid) payload.guestUid = String(data.guestUid);
    if (Array.isArray(data?.cartItems)) payload.cartItems = data.cartItems;
    if (typeof data?.cartTotal === 'number') payload.cartTotal = data.cartTotal;
    const docRef = await addDoc(collection(db, "enquiries"), payload);
    return { success: true, id: docRef.id };
  } catch (err) {
    console.error("Firestore submission error:", err);
    return { success: false, error: err.message };
  }
}

// Document Ready UI Handlers
document.addEventListener('DOMContentLoaded', () => {
  // Mobile Nav Toggle
  const toggleBtn = document.querySelector('.menu-toggle');
  const navMenu = document.querySelector('.nav-menu');
  if (toggleBtn && navMenu) {
    toggleBtn.addEventListener('click', () => {
      navMenu.classList.toggle('open');
    });
  }

  // FAQ Accordion
  document.querySelectorAll('.faq-question').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.parentElement;
      item.classList.toggle('open');
    });
  });

  // Skip public catalog/form bindings when app.js is imported by Local Admin
  if (document.getElementById('admin-main-panel')) return;

  injectHeaderCartControls();

  const productGrid = document.getElementById('featured-products-grid');
  if (productGrid) {
    let currentFilter = 'all';
    let currentSearch = '';
    let cachedLaptops = DEFAULT_LAPTOPS;

    listenToLaptops((liveLaptops) => {
      cachedLaptops = liveLaptops;
      renderProducts(cachedLaptops, 'featured-products-grid', currentFilter, currentSearch);
    });

    const searchInput = document.getElementById('laptop-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        currentSearch = e.target.value;
        renderProducts(cachedLaptops, 'featured-products-grid', currentFilter, currentSearch);
      });
    }

    const filterBtns = document.querySelectorAll('.tab-btn');
    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.getAttribute('data-filter') || 'all';
        renderProducts(cachedLaptops, 'featured-products-grid', currentFilter, currentSearch);
      });
    });
  }

  // Repair Booking Form Handler
  const repairForm = document.getElementById('repair-booking-form');
  if (repairForm) {
    repairForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = repairForm.querySelector('button[type="submit"]');
      const origBtnText = submitBtn ? submitBtn.innerText : 'Submit';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = "Submitting...";
      }

      const model = document.getElementById('repair-model')?.value || 'Not specified';
      const problem = document.getElementById('repair-problem')?.value || 'No details';
      const name = document.getElementById('repair-name')?.value || 'Anonymous';
      const phone = document.getElementById('repair-phone')?.value || '';

      const res = await submitEnquiry({
        type: 'Repair Booking',
        customerName: name,
        phone: phone,
        laptopModel: model,
        problemDescription: problem
      });

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerText = origBtnText;
      }

      if (!res.success) {
        showToast("Could not save online (" + (res.error || 'network error') + "). Opening WhatsApp...", "info");
        if (confirm("Online submission failed (" + (res.error || 'connection issue') + "). Open WhatsApp to send this directly to our team?")) {
          window.open(createWhatsAppRepairLink(model, problem), '_blank');
        }
        return;
      }

      showToast("Enquiry submitted successfully! We will contact you shortly.");
      repairForm.reset();

      if (confirm("Would you like to open WhatsApp now to speak with our technician directly?")) {
        window.open(createWhatsAppRepairLink(model, problem), '_blank');
      }
    });
  }
});
