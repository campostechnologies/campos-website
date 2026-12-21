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
    image: "images/dell-latitude.webp",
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
    image: "images/hp-elitebook.webp",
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
    image: "images/lenovo-thinkpad.webp",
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

// Clean Monochrome Enterprise SVG Icons (Zero Cartoon Emojis)
const SVG_ATTR = 'class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  cpu: `<svg ${SVG_ATTR}><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>`,
  ram: `<svg ${SVG_ATTR}><rect x="2" y="6" width="20" height="10" rx="2"/><path d="M6 16v2M10 16v2M14 16v2M18 16v2M6 10h2M11 10h2M16 10h2"/></svg>`,
  ssd: `<svg ${SVG_ATTR}><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/></svg>`,
  display: `<svg ${SVG_ATTR}><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>`,
  camera: `<svg ${SVG_ATTR}><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
  eye: `<svg ${SVG_ATTR}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
  cart: `<svg ${SVG_ATTR}><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`,
  heart: `<svg ${SVG_ATTR}><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  heartFilled: `<svg class="ui-ico" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  chat: `<svg ${SVG_ATTR}><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  search: `<svg ${SVG_ATTR}><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>`,
  compare: `<svg ${SVG_ATTR}><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>`,
  check: `<svg ${SVG_ATTR}><polyline points="20 6 9 17 4 12"/></svg>`,
  checkCircle: `<svg ${SVG_ATTR}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
  user: `<svg ${SVG_ATTR}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  grid: `<svg ${SVG_ATTR}><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>`,
  list: `<svg ${SVG_ATTR}><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
  sliders: `<svg ${SVG_ATTR}><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
  truck: `<svg ${SVG_ATTR}><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
  info: `<svg ${SVG_ATTR}><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>`,
  share: `<svg ${SVG_ATTR}><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
  copy: `<svg ${SVG_ATTR}><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`
};

// Show Toast Notification
export function showToast(message, type = 'success') {
  let toast = document.getElementById('global-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'global-toast';
    toast.className = 'toast-msg';
    document.body.appendChild(toast);
  }
  toast.innerHTML = (type === 'success' ? ICONS.check : ICONS.info) + `<span>${escapeHtml(message)}</span>`;
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3500);
}

// Generate WhatsApp Enquiry Link (PRD Section 9 Exact Format)
export function createWhatsAppLink(laptopTitle, price, modelInfo = '') {
  const text = encodeURIComponent(
    `Hello CAMPOS TECHNOLOGIES,\n\nI am interested in:\n\nProduct Name: ${laptopTitle || 'Hardware'}\nModel: ${modelInfo || laptopTitle || 'Standard Spec'}\nPrice: ${formatINR(Number(price) || 0)}\n\nPlease share more details and availability.`
  );
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${text}`;
}

// Generate WhatsApp Repair Link
export function createWhatsAppRepairLink(laptopModel, problem, serviceName = 'Chip-Level Laptop Repair') {
  const text = encodeURIComponent(
    `Hello CAMPOS TECHNOLOGIES,\n\nI need ${serviceName} service:\nDevice / Model: ${laptopModel}\nIssue: ${problem}\n\nPlease share estimate and turnaround time.`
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

// Render Products Grid & Multi-Faceted Shop Filter Support
let renderedCatalog = [];

function normalizeText(v) {
  return String(v || '').toLowerCase();
}

function matchesProductCategory(laptop, cat) {
  const c = normalizeText(cat).trim();
  if (!c || c === 'all') return true;
  const prodCat = normalizeText(laptop.category);
  const title = normalizeText(laptop.title);
  const brand = normalizeText(laptop.brand);
  const cond = normalizeText(laptop.condition);

  if (c === 'refurbished laptops' || c === 'business laptops') {
    return prodCat.includes('laptop') && (cond.includes('refurb') || prodCat === 'laptops');
  }
  if (c === 'mini pcs' || c === 'tiny pcs') {
    return prodCat.includes('tiny') || prodCat.includes('mini') || title.includes('tiny') || title.includes('optiplex');
  }
  if (c === 'desktops' || c === 'gaming pcs') {
    return prodCat.includes('desktop') || prodCat.includes('gaming') || title.includes('desktop') || title.includes('workstation') || title.includes('gaming pc');
  }
  if (c === 'cctv' || c === 'cctv camera' || c === 'cctv cameras') {
    return prodCat.includes('cctv') || title.includes('cctv') || title.includes('dome camera') || title.includes('bullet camera') || title.includes('dvr') || title.includes('nvr') || ['cp plus', 'hikvision', 'dahua'].includes(brand);
  }
  if (c === 'cameras' || c === 'camera' || c === 'action cameras') {
    return prodCat.includes('camera') && !prodCat.includes('cctv') || title.includes('osmo') || title.includes('gopro') || title.includes('action cam') || ['dji', 'gopro', 'sony'].includes(brand);
  }
  if (c === 'printers' || c === 'printer') {
    return prodCat.includes('printer') || title.includes('printer') || title.includes('laserjet') || title.includes('ecotank') || ['epson', 'canon', 'brother'].includes(brand);
  }
  if (c === 'accessories' || c === 'laptop accessories') {
    return prodCat.includes('accessor') || title.includes('charger') || title.includes('battery') || title.includes('ssd') || title.includes('ram') || title.includes('keyboard');
  }
  if (c === 'projectors') {
    return prodCat.includes('projector') || title.includes('projector');
  }
  return prodCat.includes(c) || title.includes(c);
}

function matchFacetFilters(laptop, state) {
  if (!state || typeof state === 'string') {
    const f = (state || 'all').toLowerCase();
    if (f === 'all') return true;
    if (f === 'available') return laptop.status === 'available';
    if (['dell', 'hp', 'lenovo', 'apple', 'asus', 'acer', 'cp plus', 'hikvision', 'dahua', 'dji', 'gopro', 'sony', 'epson', 'canon', 'brother'].includes(f)) {
      return normalizeText(laptop.brand) === f || normalizeText(laptop.title).includes(f);
    }
    return matchesProductCategory(laptop, f);
  }

  const hay = `${laptop.title || ''} ${laptop.brand || ''} ${laptop.category || ''} ${laptop.processor || ''} ${laptop.ram || ''} ${laptop.storage || ''} ${laptop.display || ''} ${laptop.condition || ''} ${laptop.warranty || ''} ${laptop.description || ''}`.toLowerCase();
  const priceNum = Number(laptop.price) || 0;

  if (state.minPrice && priceNum < state.minPrice) return false;
  if (state.maxPrice && priceNum > state.maxPrice) return false;
  if (state.availableOnly && laptop.status !== 'available') return false;

  if (state.categories?.size) {
    const catOk = [...state.categories].some(cat => matchesProductCategory(laptop, cat));
    if (!catOk) return false;
  }

  if (state.brands?.size) {
    const b = normalizeText(laptop.brand);
    const t = normalizeText(laptop.title);
    const brandOk = [...state.brands].some(br => b === br.toLowerCase() || t.includes(br.toLowerCase()));
    if (!brandOk) return false;
  }

  if (state.processors?.size) {
    const cpuOk = [...state.processors].some(cpu => hay.includes(cpu.toLowerCase()));
    if (!cpuOk) return false;
  }

  if (state.rams?.size) {
    const ramStr = normalizeText(laptop.ram);
    const ramOk = [...state.rams].some(r => ramStr.includes(r.toLowerCase()));
    if (!ramOk) return false;
  }

  if (state.ssds?.size) {
    const ssdStr = normalizeText(laptop.storage);
    const ssdOk = [...state.ssds].some(s => ssdStr.includes(s.toLowerCase()));
    if (!ssdOk) return false;
  }

  return true;
}

export function renderProducts(laptops, containerId = 'featured-products-grid', activeFilter = 'all', searchTerm = '') {
  const container = document.getElementById(containerId);
  if (!container) return;

  renderedCatalog = laptops;
  const isStateObj = activeFilter && typeof activeFilter === 'object';
  const q = ((isStateObj ? activeFilter.q : searchTerm) || '').trim().toLowerCase();

  let filtered = laptops.filter(laptop => {
    if (!matchFacetFilters(laptop, activeFilter)) return false;
    if (!q) return true;
    const hay = `${laptop.title || ''} ${laptop.brand || ''} ${laptop.category || ''} ${laptop.processor || ''} ${laptop.ram || ''} ${laptop.storage || ''} ${laptop.display || ''} ${laptop.condition || ''} ${laptop.warranty || ''} ${laptop.description || ''}`.toLowerCase();
    return hay.includes(q);
  });

  if (isStateObj) {
    const sort = activeFilter.sortBy || 'featured';
    filtered = [...filtered].sort((a, b) => {
      if (sort === 'price-asc') return (Number(a.price) || 0) - (Number(b.price) || 0);
      if (sort === 'price-desc') return (Number(b.price) || 0) - (Number(a.price) || 0);
      if (sort === 'discount') {
        const dA = (Number(a.mrp) || 0) - (Number(a.price) || 0);
        const dB = (Number(b.mrp) || 0) - (Number(b.price) || 0);
        return dB - dA;
      }
      if (a.status !== b.status) return a.status === 'available' ? -1 : 1;
      return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
    });
  }

  const countEl = document.getElementById('shop-product-count');
  if (countEl) {
    countEl.innerText = `${filtered.length} product${filtered.length === 1 ? '' : 's'} found`;
  }

  if (isStateObj && activeFilter.viewMode === 'list') {
    container.classList.add('list-view');
  } else {
    container.classList.remove('list-view');
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: var(--bg-surface); border: 1px dashed var(--border-strong); border-radius: var(--radius-md); color: var(--text-muted);">
        <h3 style="margin-bottom:6px; color:var(--primary);">No products match your filters</h3>
        <p style="margin-bottom:16px; color:var(--text-sub);">Clear some filters or message our Panaji store directly on WhatsApp for offline stock.</p>
        <a href="https://wa.me/${WHATSAPP_NUMBER}?text=Hello%20CAMPOS%20TECHNOLOGIES,%20please%20share%20today's%20available%20stock." target="_blank" rel="noopener" class="btn btn-whatsapp">${ICONS.chat} Ask Offline Stock on WhatsApp</a>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map((laptop, cardIdx) => {
    const isAvailable = laptop.status === 'available';
    const modelLine = [laptop.processor, laptop.ram, laptop.storage].filter(Boolean).join(' / ');
    const waLink = createWhatsAppLink(laptop.title || 'Product', Number(laptop.price) || 0, modelLine);
    const photos = getProductPhotos(laptop);
    const coverImg = photos[0] || 'images/dell-latitude.webp';
    const priceNum = Number(laptop.price) || 0;
    const mrpNum = Number(laptop.mrp) || 0;
    const discountPct = (mrpNum > priceNum && priceNum > 0) ? Math.round(((mrpNum - priceNum) / mrpNum) * 100) : 0;
    const displayLabel = (laptop.display && laptop.display.trim() !== '.') ? laptop.display.split(' ')[0] : 'Standard';
    const safeId = escapeHtml(laptop.id);
    const safeTitle = escapeHtml(laptop.title || 'Hardware');
    const safeBrand = escapeHtml(laptop.brand || laptop.category || 'Campos');
    const warrantyText = escapeHtml(laptop.warranty || '6 Months Replacement / 1 Month Testing Warranty');
    const stockNum = Number(laptop.stockQty);
    const stockText = isAvailable
      ? (Number.isFinite(stockNum) && stockNum > 1 ? `In Stock (${stockNum})` : 'In Stock')
      : 'Sold Out';

    const specSummary = [(laptop.processor || '').split('(')[0], laptop.ram, laptop.storage]
      .map(s => String(s || '').trim())
      .filter(s => s && !/^(-|n\/a|na|none)$/i.test(s))
      .join(' • ') || '-';
    const condLine = displayLabel && !/^(-|n\/a|na)$/i.test(String(displayLabel).trim())
      ? `${laptop.condition || '40-Point Lab Tested'} (${displayLabel})`
      : (laptop.condition || '40-Point Lab Tested');

    return `
      <article class="product-card ${isAvailable ? '' : 'sold-out'}" data-id="${safeId}" onclick="window.openProductGallery('${safeId}')" style="cursor:pointer;">
        <div class="product-image-box">
          ${discountPct > 0 ? `<span class="discount-pill">${discountPct}% OFF</span>` : ''}
          <span class="stock-badge ${isAvailable ? 'badge-available' : 'badge-sold'}">
            ${stockText}
          </span>
          <img src="${escapeHtml(coverImg)}" alt="${safeTitle} - Campos Technologies" width="480" height="358" ${cardIdx === 0 ? '' : 'loading="lazy"'} onerror="this.src='images/dell-latitude.webp'">
          <span class="photo-count-badge">
            ${ICONS.camera} ${photos.length > 1 ? `${photos.length}` : 'View'}
          </span>
        </div>
        <div class="product-body">
          <div class="product-brand-row">
            <span>${safeBrand}</span>
            <span>${escapeHtml(laptop.category || 'Laptops')}</span>
          </div>
          <h3 class="product-title">${safeTitle}</h3>

          <div class="product-price-row">
            <span class="price-val">${formatINR(priceNum)}</span>
            ${discountPct > 0 ? `<span class="price-mrp"><s>${formatINR(mrpNum)}</s></span>` : ''}
          </div>

          <ul class="product-check-list" style="margin-bottom:0;">
            <li><span class="chk-ico">${ICONS.checkCircle}</span><span>${warrantyText}</span></li>
            <li><span class="chk-ico">${ICONS.checkCircle}</span><span>${escapeHtml(specSummary)}</span></li>
            <li><span class="chk-ico">${ICONS.checkCircle}</span><span>${escapeHtml(condLine)}</span></li>
          </ul>

          <div class="product-card-footer">
            <button type="button" class="btn-card-view" onclick="event.stopPropagation(); window.openProductGallery('${safeId}')">
              ${ICONS.eye} View Product
            </button>
            <button type="button" class="btn-card-share" onclick="event.stopPropagation(); window.shareProduct('${safeId}')" aria-label="Share ${safeTitle}" title="Share product link">
              ${ICONS.share} <span>Share</span>
            </button>
          </div>
        </div>
      </article>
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
    btn.innerHTML = saved ? ICONS.heartFilled : ICONS.heart;
  });
}

// Product Comparison Tool (Up to 3 items side-by-side)
let compareIds = [];
function isInCompare(id) { return compareIds.includes(id); }

window.toggleCompare = function(productId) {
  const idx = compareIds.indexOf(productId);
  if (idx !== -1) {
    compareIds.splice(idx, 1);
  } else {
    if (compareIds.length >= 3) {
      showToast('Select up to 3 products to compare.', 'info');
      return;
    }
    compareIds.push(productId);
  }
  document.querySelectorAll('.btn-compare-toggle').forEach(btn => {
    btn.classList.toggle('active', isInCompare(btn.getAttribute('data-compare-id')));
  });
  renderCompareBar();
};

function renderCompareBar() {
  let bar = document.getElementById('campos-compare-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'campos-compare-bar';
    bar.className = 'compare-bar';
    document.body.appendChild(bar);
  }
  if (compareIds.length === 0) {
    bar.classList.remove('active');
    return;
  }
  bar.classList.add('active');
  bar.innerHTML = `
    <span>${ICONS.compare} Compare (${compareIds.length}/3)</span>
    <button type="button" id="btn-open-compare-modal" class="btn btn-primary" style="padding:5px 12px; font-size:0.76rem; border-radius:999px;">Compare Specs</button>
    <button type="button" id="btn-clear-compare" style="background:none; border:none; color:#cbd5e1; cursor:pointer; font-size:0.78rem;">Clear</button>
  `;
  document.getElementById('btn-open-compare-modal').addEventListener('click', openCompareModal);
  document.getElementById('btn-clear-compare').addEventListener('click', () => {
    compareIds = [];
    document.querySelectorAll('.btn-compare-toggle').forEach(btn => btn.classList.remove('active'));
    renderCompareBar();
  });
}

function openCompareModal() {
  const items = compareIds.map(id => findCatalogProduct(id)).filter(Boolean);
  if (items.length < 2) {
    showToast('Select at least 2 products to compare specs.', 'info');
    return;
  }
  let overlay = document.getElementById('campos-compare-modal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'campos-compare-modal';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-box" style="max-width: 820px;">
        <button class="modal-close" id="compare-close-btn" aria-label="Close comparison">✕</button>
        <h3 style="font-size: 1.25rem; color: var(--primary); margin-bottom: 6px;">Specification Comparison</h3>
        <div id="compare-table-wrap" style="overflow-x: auto;"></div>
      </div>
    `;
    document.body.appendChild(overlay);
    document.getElementById('compare-close-btn').addEventListener('click', () => overlay.classList.remove('active'));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('active'); });
  }
  const wrap = document.getElementById('compare-table-wrap');
  const rows = [
    ['Price', (p) => `<strong>${formatINR(Number(p.price) || 0)}</strong>`],
    ['Brand', (p) => escapeHtml(p.brand || '-')],
    ['Processor', (p) => escapeHtml(p.processor || '-')],
    ['RAM', (p) => escapeHtml(p.ram || '-')],
    ['Storage', (p) => escapeHtml(p.storage || '-')],
    ['Display', (p) => escapeHtml(p.display || '-')],
    ['Condition', (p) => escapeHtml(p.condition || '-')],
    ['Warranty', (p) => escapeHtml(p.warranty || '-')]
  ];
  wrap.innerHTML = `
    <table class="compare-table">
      <thead><tr><th>Spec</th>${items.map(p => `<th>${escapeHtml(p.title)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(([label, fn]) => `<tr><th>${label}</th>${items.map(p => `<td>${fn(p)}</td>`).join('')}</tbody>`).join('')}</tbody>
    </table>
  `;
  overlay.classList.add('active');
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
  if (tabCartLabel) tabCartLabel.innerHTML = `${ICONS.cart} Cart (${cartCount})`;
  if (tabWishLabel) tabWishLabel.innerHTML = `${ICONS.heart} Wishlist (${wishCount})`;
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
        <button type="button" id="drawer-tab-cart" class="cart-tab-btn active">Cart (0)</button>
        <button type="button" id="drawer-tab-wish" class="cart-tab-btn">Wishlist (0)</button>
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
  if (uidLabel) uidLabel.style.display = 'none';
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
      body.innerHTML = `<div class="cart-empty">No saved items yet.<br><small>Select the heart button on any product to bookmark it.</small></div>`;
      return;
    }
    body.innerHTML = wish.map(w => `
      <div class="cart-item-row">
        <img src="${escapeHtml(w.image)}" alt="${escapeHtml(w.title)}" class="cart-item-img">
        <div style="flex:1; min-width:0;">
          <div style="font-weight:700; font-size:0.88rem; color:var(--text-main);">${escapeHtml(w.title)}</div>
          <div style="font-size:0.82rem; font-weight:700; color:var(--primary); margin:3px 0;">${formatINR(w.price)}</div>
          <div style="display:flex; gap:6px; margin-top:6px;">
            <button type="button" class="btn btn-primary cart-wish-move" data-id="${escapeHtml(w.id)}" style="padding:4px 10px; font-size:0.74rem;">Move to Cart</button>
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
      <input type="text" id="cart-cust-name" aria-label="Full Name" class="form-control" placeholder="Your Full Name *" required style="padding:10px 12px; font-size:0.86rem;">
      <input type="tel" id="cart-cust-phone" aria-label="Mobile or WhatsApp Number" class="form-control" placeholder="Mobile / WhatsApp Number *" required style="padding:10px 12px; font-size:0.86rem;">
      <input type="text" id="cart-cust-address" aria-label="Delivery Address or Store Pickup" class="form-control" placeholder="Pickup at Panaji OR Delivery City/PIN (Optional)" style="padding:10px 12px; font-size:0.86rem;">
      <button type="submit" id="btn-cart-checkout" class="btn btn-primary" style="width:100%; padding:11px;">Confirm Order Enquiry</button>
      <a href="${waHref}" target="_blank" rel="noopener" class="btn btn-whatsapp" style="width:100%; padding:10px; text-align:center; justify-content:center;">${ICONS.chat} Checkout via WhatsApp</a>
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

    if (btn) { btn.disabled = false; btn.innerText = 'Confirm Order Enquiry'; }
    if (!res.success) {
      showToast('Could not submit online. Use WhatsApp Checkout below.', 'info');
      return;
    }

    if (window.__camposRecordOrder) {
      window.__camposRecordOrder({
        id: res.id,
        type: 'Product Order',
        summary: `${summaryTitles} (${formatINR(total)})`,
        date: new Date().toLocaleDateString()
      });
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

  const ordersKey = () => `campos_orders_${getGuestUid()}`;
  function getGuestOrders() {
    try {
      const r = JSON.parse(safeGetStorage(ordersKey()) || '[]');
      return Array.isArray(r) ? r : [];
    } catch { return []; }
  }
  function recordGuestOrder(entry) {
    const list = [entry, ...getGuestOrders()].slice(0, 15);
    safeSetStorage(ordersKey(), JSON.stringify(list));
  }

  // Upgrade floating WhatsApp pill from emoji to crisp SVG + accessible text
  document.querySelectorAll('.floating-whatsapp').forEach(el => {
    el.innerHTML = `<svg class="ui-ico" aria-hidden="true" style="width:24px;height:24px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg><span class="sr-only">Chat with Campos Technologies on WhatsApp</span>`;
  });

  const navActions = document.querySelector('.nav-actions');
  if (navActions) {
    const searchForm = document.createElement('form');
    searchForm.className = 'nav-search-form';
    searchForm.setAttribute('role', 'search');
    searchForm.innerHTML = `
      <label for="nav-quick-search" class="sr-only">Search laptops, desktops, and accessories</label>
      <input type="search" id="nav-quick-search" aria-label="Search products" placeholder="Search products..." autocomplete="off">
      <button type="submit" aria-label="Submit product search">${ICONS.search}</button>
    `;
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = document.getElementById('nav-quick-search')?.value?.trim() || '';
      const shopSearch = document.getElementById('laptop-search-input');
      if (shopSearch) {
        shopSearch.value = q;
        shopSearch.dispatchEvent(new Event('input'));
        shopSearch.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        window.location.href = q ? `/shop?q=${encodeURIComponent(q)}` : '/shop';
      }
    });

    const searchLinkMob = document.createElement('a');
    searchLinkMob.href = '/shop#laptop-search-input';
    searchLinkMob.className = 'cart-nav-btn nav-search-mob';
    searchLinkMob.setAttribute('aria-label', 'Search Products');
    searchLinkMob.title = 'Search Products';
    searchLinkMob.innerHTML = ICONS.search;

    const cartBtn = document.createElement('button');
    cartBtn.type = 'button';
    cartBtn.id = 'btn-header-cart';
    cartBtn.className = 'cart-nav-btn';
    cartBtn.setAttribute('aria-label', 'Open Shopping Cart');
    cartBtn.innerHTML = `${ICONS.cart} <span id="campos-cart-badge" class="nav-badge-count">0</span>`;
    cartBtn.addEventListener('click', () => window.openCartDrawer('cart'));

    const acctBtn = document.createElement('button');
    acctBtn.type = 'button';
    acctBtn.id = 'btn-header-account';
    acctBtn.className = 'btn btn-navy nav-account-btn';
    acctBtn.setAttribute('aria-label', 'My Account — Guest Account and Saved Orders');
    acctBtn.innerHTML = `${ICONS.user} <span class="nav-account-label">My Account</span>`;
    acctBtn.addEventListener('click', () => window.openGuestAccountModal());

    const toggle = navActions.querySelector('.menu-toggle');
    const nodes = [searchForm, searchLinkMob, cartBtn, acctBtn];
    nodes.forEach(n => toggle ? navActions.insertBefore(n, toggle) : navActions.appendChild(n));
  }
  window.__camposRecordOrder = recordGuestOrder;
  window.__camposGetOrders = getGuestOrders;
  updateCartAndWishBadges();
}

window.openGuestAccountModal = function() {
  let overlay = document.getElementById('campos-account-modal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'campos-account-modal';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-box" style="max-width:560px;">
        <button type="button" class="modal-close" id="acct-modal-close" aria-label="Close account modal">✕</button>
        <h3 style="font-size:1.25rem; color:var(--primary); margin-bottom:12px;">My Account &amp; Enquiries</h3>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:16px;">
          <button type="button" id="acct-open-cart" class="btn btn-primary" style="padding:8px 14px; font-size:0.8rem;">${ICONS.cart} Open Cart</button>
          <button type="button" id="acct-open-wish" class="btn btn-outline" style="padding:8px 14px; font-size:0.8rem;">${ICONS.heart} Saved Wishlist</button>
          <a href="https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Hello CAMPOS TECHNOLOGIES, I am following up on my order/enquiry.')}" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding:8px 14px; font-size:0.8rem;">${ICONS.chat} Support</a>
        </div>
        <h4 style="font-size:0.92rem; color:var(--primary); margin-bottom:8px;">Recent Enquiries &amp; Orders (Saved Locally)</h4>
        <div id="acct-orders-list" style="max-height:280px; overflow-y:auto; display:flex; flex-direction:column; gap:8px;"></div>
      </div>
    `;
    document.body.appendChild(overlay);
    document.getElementById('acct-modal-close').addEventListener('click', () => overlay.classList.remove('active'));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('active'); });
    document.getElementById('acct-open-cart').addEventListener('click', () => {
      overlay.classList.remove('active');
      window.openCartDrawer('cart');
    });
    document.getElementById('acct-open-wish').addEventListener('click', () => {
      overlay.classList.remove('active');
      window.openCartDrawer('wish');
    });
  }
  const uidTextEl = document.getElementById('acct-uid-text');
  if (uidTextEl) uidTextEl.style.display = 'none';
  const list = (window.__camposGetOrders ? window.__camposGetOrders() : []);
  const box = document.getElementById('acct-orders-list');
  box.innerHTML = list.length ? list.map(o => `
    <div style="border:1px solid var(--border); background:var(--bg-surface); border-radius:var(--radius-sm); padding:10px 12px; font-size:0.82rem;">
      <div style="display:flex; justify-content:space-between; font-weight:700; color:var(--primary); margin-bottom:3px;">
        <span>${escapeHtml(o.type || 'Enquiry')} (#${escapeHtml((o.id || '').slice(0, 6).toUpperCase())})</span>
        <span style="color:var(--secondary);">${escapeHtml(o.date || '')}</span>
      </div>
      <div style="color:var(--text-muted);">${escapeHtml(o.summary || '')}</div>
    </div>
  `).join('') : '<p style="font-size:0.84rem; color:var(--text-sub); padding:14px; background:var(--bg-surface); border-radius:var(--radius-sm);">No orders or repair enquiries submitted from this browser yet.</p>';
  overlay.classList.add('active');
};

// Product Photo Gallery Lightbox + Full Product Details & Related Items (PRD Section 4)
let galleryState = { images: [], idx: 0 };

function ensureGalleryModal() {
  let overlay = document.getElementById('campos-gallery-modal');
  if (overlay) return overlay;

  overlay = document.createElement('div');
  overlay.id = 'campos-gallery-modal';
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-box" style="max-width:760px;">
      <button class="modal-close" aria-label="Close gallery" id="gallery-close-btn">✕</button>
      <h3 id="gallery-title" style="font-size: 1.35rem; color: var(--primary); margin-bottom: 4px; padding-right: 30px;"></h3>
      <p id="gallery-subtitle" style="font-size: 0.84rem; color: var(--secondary); font-weight: 700; margin-bottom: 14px;"></p>

      <div class="gallery-main-wrap">
        <img id="gallery-main-img" src="" alt="Product Photo">
        <button class="gallery-nav-btn" id="gallery-prev-btn" style="left: 10px;" aria-label="Previous photo">‹</button>
        <button class="gallery-nav-btn" id="gallery-next-btn" style="right: 10px;" aria-label="Next photo">›</button>
      </div>

      <div class="gallery-thumbs" id="gallery-thumbs"></div>

      <div id="gallery-spec-table" class="detail-spec-grid"></div>

      <p id="gallery-desc" style="font-size: 0.88rem; color: var(--text-muted); margin-bottom: 10px; line-height: 1.55;"></p>
      <div style="font-size: 0.82rem; color: var(--success); font-weight: 600; display:flex; align-items:center; gap:6px; margin-bottom: 14px;">
        ${ICONS.truck} <span>Panaji Store Pickup (Alfran Plaza) or Tracked Insured Shipping Across India.</span>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding-top: 12px; border-top: 1px solid var(--border);">
        <div>
          <span id="gallery-price" style="font-size: 1.45rem; font-weight: 800; color: var(--primary);"></span>
          <span id="gallery-specs" style="display: block; font-size: 0.78rem; color: var(--text-sub);"></span>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
          <button type="button" id="gallery-wish-btn" class="btn btn-outline" style="padding: 9px 11px;" aria-label="Save to Wishlist" title="Save to Wishlist">${ICONS.heart}</button>
          <button type="button" id="gallery-compare-btn" class="btn btn-outline" style="padding: 9px 11px;" aria-label="Compare Product" title="Add to Compare">${ICONS.compare}</button>
          <button type="button" id="gallery-share-btn" class="btn btn-outline" style="padding: 9px 13px;">${ICONS.share} Share</button>
          <button type="button" id="gallery-add-cart-btn" class="btn btn-outline" style="padding: 10px 14px;">${ICONS.cart} Add to Cart</button>
          <button type="button" id="gallery-buy-now-btn" class="btn btn-primary" style="padding: 10px 14px;">Buy Now</button>
          <a id="gallery-wa-btn" href="#" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding: 10px 16px;">
            ${ICONS.chat} WhatsApp Enquiry
          </a>
        </div>
      </div>

      <div id="gallery-share-bar" class="modal-share-bar">
        <span style="font-size:0.8rem; font-weight:600; color:var(--primary);">Share this product:</span>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" id="gallery-copy-link-btn" class="btn btn-outline" style="padding:6px 12px; font-size:0.78rem;">${ICONS.copy} Copy Product Link</button>
          <a id="gallery-share-wa-btn" href="#" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding:6px 12px; font-size:0.78rem;">${ICONS.chat} Share on WhatsApp</a>
        </div>
      </div>

      <div id="gallery-related-wrap" style="margin-top:18px; padding-top:16px; border-top:1px solid var(--border);">
        <h4 style="font-size:0.9rem; color:var(--primary); margin-bottom:10px;">Related Hardware in Stock</h4>
        <div id="gallery-related" class="related-mini-grid"></div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const closeModal = () => {
    overlay.classList.remove('active');
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.has('product')) {
        u.searchParams.delete('product');
        const nextUrl = u.pathname + (u.searchParams.toString() ? `?${u.searchParams.toString()}` : '') + u.hash;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {}
  };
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

function getProductShareUrl(productId) {
  return `https://campostechnologies.com/shop?product=${encodeURIComponent(productId)}`;
}

window.shareProduct = async function(productId) {
  const catalog = renderedCatalog.length ? renderedCatalog : DEFAULT_LAPTOPS;
  const item = catalog.find(p => p.id === productId) || DEFAULT_LAPTOPS.find(p => p.id === productId);
  if (!item) return;

  const shareUrl = getProductShareUrl(item.id);
  const priceText = formatINR(Number(item.price) || 0);
  const shareText = `${item.title} (${priceText}) — Tested & available at Campos Technologies, Panaji, Goa.`;

  const modalOpen = document.getElementById('campos-gallery-modal')?.classList.contains('active');
  const shareBar = document.getElementById('gallery-share-bar');
  if (modalOpen && shareBar) shareBar.classList.toggle('open');

  if (navigator.share) {
    try {
      await navigator.share({ title: item.title, text: shareText, url: shareUrl });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
    } else {
      const ta = document.createElement('textarea');
      ta.value = `${shareText} ${shareUrl}`;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast('Product link copied! Share on WhatsApp or anywhere.');
  } catch {
    showToast(`Share link: ${shareUrl}`);
  }
};

window.openProductGallery = function(productId) {
  const catalog = renderedCatalog.length ? renderedCatalog : DEFAULT_LAPTOPS;
  const item = catalog.find(p => p.id === productId) || DEFAULT_LAPTOPS.find(p => p.id === productId);
  if (!item) return;

  try {
    const u = new URL(window.location.href);
    u.searchParams.set('product', item.id);
    window.history.replaceState({}, '', u.pathname + '?' + u.searchParams.toString() + u.hash);
  } catch {}

  const overlay = ensureGalleryModal();
  const photos = getProductPhotos(item);
  galleryState = { images: photos.length ? photos : ['images/dell-latitude.webp'], idx: 0 };

  const warrantyStr = item.warranty || '6 Months Replacement Warranty / 1 Month Testing Warranty';
  document.getElementById('gallery-title').innerText = item.title || '';
  document.getElementById('gallery-subtitle').innerText = `${item.condition || 'Grade A+ Refurbished'} • ${warrantyStr}`;
  document.getElementById('gallery-desc').innerText = item.description || '40-point lab tested hardware in stock at Alfran Plaza, Panaji, Goa.';
  const priceNum = Number(item.price) || 0;
  const mrpNum = Number(item.mrp) || 0;
  const discountPct = (mrpNum > priceNum && priceNum > 0) ? Math.round(((mrpNum - priceNum) / mrpNum) * 100) : 0;
  document.getElementById('gallery-price').innerHTML = discountPct > 0
    ? `${formatINR(priceNum)} <span style="font-size: 0.82rem; font-weight: 600; color: var(--text-sub); margin-left: 6px;"><s>${formatINR(mrpNum)}</s> (${discountPct}% Off)</span>`
    : formatINR(priceNum);
  document.getElementById('gallery-specs').innerText = `${item.status === 'available' ? 'In Stock (Ready for Pickup / Dispatch)' : 'Sold Out'}`;

  const specGrid = document.getElementById('gallery-spec-table');
  if (specGrid) {
    const cat = String(item.category || 'Laptops').toLowerCase();
    const specLabels = cat === 'cctv'
      ? ['Sensor / Resolution', 'Lens & Night Vision', 'Video Output', 'Model & Mount']
      : cat === 'cameras'
        ? ['Sensor & Photo', 'Lens & Stabilization', 'Video & Frame Rates', 'Displays & Mount']
        : cat === 'printers'
          ? ['Printer Type', 'Functions / Speed', 'Connectivity', 'Model / Paper Size']
          : ['Processor', 'RAM / Memory', 'Storage / SSD', 'Display'];
    const pairs = [
      ['Brand', item.brand || 'Campos'],
      ['Category', item.category || 'Laptops'],
      [specLabels[0], item.processor || '-'],
      [specLabels[1], item.ram || '-'],
      [specLabels[2], item.storage || '-'],
      [specLabels[3], item.display || '-'],
      ['Condition', item.condition || 'Grade A+'],
      ['Warranty', warrantyStr]
    ];
    specGrid.innerHTML = pairs.map(([k, v]) => `
      <div class="detail-spec-cell"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>
    `).join('');
  }

  const waBtn = document.getElementById('gallery-wa-btn');
  waBtn.href = createWhatsAppLink(item.title, item.price, `${item.processor || ''} ${item.ram || ''} ${item.storage || ''}`.trim());

  const shareBar = document.getElementById('gallery-share-bar');
  if (shareBar) shareBar.classList.remove('open');

  const shareBtn = document.getElementById('gallery-share-btn');
  if (shareBtn) shareBtn.onclick = () => window.shareProduct(item.id);

  const copyLinkBtn = document.getElementById('gallery-copy-link-btn');
  if (copyLinkBtn) {
    copyLinkBtn.onclick = async () => {
      const url = getProductShareUrl(item.id);
      try { await navigator.clipboard.writeText(url); showToast('Direct product link copied!'); }
      catch { showToast(url); }
    };
  }

  const shareWaBtn = document.getElementById('gallery-share-wa-btn');
  if (shareWaBtn) {
    const waMsg = encodeURIComponent(`Check out ${item.title} (${formatINR(priceNum)}) at Campos Technologies, Panaji Goa:\n${getProductShareUrl(item.id)}`);
    shareWaBtn.href = `https://wa.me/?text=${waMsg}`;
  }

  const wishBtn = document.getElementById('gallery-wish-btn');
  if (wishBtn) {
    const syncWishIcon = () => {
      const saved = isInWishlist(item.id);
      wishBtn.innerHTML = saved ? ICONS.heartFilled : ICONS.heart;
      wishBtn.style.color = saved ? '#b91c1c' : '';
    };
    syncWishIcon();
    wishBtn.onclick = () => { window.toggleWishlist(item.id); syncWishIcon(); };
  }

  const cmpBtn = document.getElementById('gallery-compare-btn');
  if (cmpBtn) {
    cmpBtn.onclick = () => window.toggleCompare(item.id);
  }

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

  if (galleryState.images.length <= 1) {
    prevBtn.style.display = 'none';
    nextBtn.style.display = 'none';
    thumbsEl.style.display = 'none';
  } else {
    prevBtn.style.display = 'flex';
    nextBtn.style.display = 'flex';
    thumbsEl.style.display = 'flex';
    thumbsEl.innerHTML = galleryState.images.map((src, i) => `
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

  const relatedEl = document.getElementById('gallery-related');
  if (relatedEl) {
    const rel = catalog
      .filter(p => p.id !== item.id && p.status === 'available')
      .sort((a, b) => {
        const catScore = (x) => ((x.category || '') === (item.category || '') ? -2 : 0) + (x.brand === item.brand ? -1 : 0);
        return catScore(a) - catScore(b);
      })
      .slice(0, 3);
    relatedEl.innerHTML = rel.map(r => {
      const rImg = getProductPhotos(r)[0] || 'images/dell-latitude.webp';
      return `
        <button type="button" class="related-mini-card" onclick="window.openProductGallery('${escapeHtml(r.id)}')">
          <img src="${escapeHtml(rImg)}" alt="${escapeHtml(r.title)}">
          <div>
            <strong>${escapeHtml(r.title)}</strong>
            <span>${formatINR(Number(r.price) || 0)}</span>
          </div>
        </button>
      `;
    }).join('');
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

window.openServicePickerModal = function() {
  let overlay = document.getElementById('campos-service-picker-modal');
  if (!overlay) {
    const services = [
      {
        title: 'Refurbished Laptops & Tiny PCs',
        sub: 'Tested stock • Goa & All-India Delivery',
        icon: ICONS.display,
        msg: 'Hello CAMPOS TECHNOLOGIES, I am interested in Refurbished Laptops / Tiny PCs (All-India Shipping). Please share available models and prices.'
      },
      {
        title: 'Laptop Repair (All Over India & Goa)',
        sub: 'Chip-level motherboard, dead laptop & IC fix',
        icon: ICONS.cpu,
        msg: 'Hello CAMPOS TECHNOLOGIES, I need Laptop / Chip-Level Motherboard Repair service (Goa Store / All-India Courier). Please share inspection and estimate details.'
      },
      {
        title: 'CCTV Camera Repair',
        sub: 'DVR/NVR, no-signal, HDD & wiring fix',
        icon: ICONS.camera,
        msg: 'Hello CAMPOS TECHNOLOGIES, I need CCTV Camera / DVR / NVR Repair service. Please share technician availability and charges.'
      },
      {
        title: 'New CCTV Installation',
        sub: 'Home, shop, office & villa HD/IP setup',
        icon: ICONS.checkCircle,
        msg: 'Hello CAMPOS TECHNOLOGIES, I need a New CCTV Camera Installation quote (Home / Office / Shop / Villa). Please share packages and site survey details.'
      },
      {
        title: 'Printer Repair & Service',
        sub: 'HP, Epson, Canon, Brother, Barcode & POS',
        icon: ICONS.ram,
        msg: 'Hello CAMPOS TECHNOLOGIES, I need Printer Repair & Service (Laser / Inkjet / Thermal / Barcode). Please share service details.'
      },
      {
        title: 'MacBook, Screen, Battery & SSD',
        sub: 'Logic board, display, keyboard & upgrades',
        icon: ICONS.ssd,
        msg: 'Hello CAMPOS TECHNOLOGIES, I need MacBook / Screen / Battery / Keyboard replacement or SSD & RAM upgrade. Please share pricing.'
      },
      {
        title: 'Laptop & Desktop Rentals',
        sub: 'Weekly & monthly business / student hire',
        icon: ICONS.truck,
        msg: 'Hello CAMPOS TECHNOLOGIES, I want to enquire about Laptop / Desktop Rentals (short-term / monthly). Please share available plans.'
      },
      {
        title: 'Desktop, Projector & Other IT Support',
        sub: 'Data recovery, custom PCs & networking',
        icon: ICONS.info,
        msg: 'Hello CAMPOS TECHNOLOGIES, I need Desktop Repair / Projector Service / Data Recovery / IT Support. Please assist.'
      }
    ];

    overlay = document.createElement('div');
    overlay.id = 'campos-service-picker-modal';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-box" style="max-width:680px;">
        <button type="button" class="modal-close" id="service-picker-close" aria-label="Close service options">✕</button>
        <h3 style="font-size:1.25rem; color:var(--primary); margin-bottom:4px; padding-right:30px;">Select a Service — Instant WhatsApp Support</h3>
        <p style="font-size:0.84rem; color:var(--text-sub); margin-bottom:4px;">Choose what you need below to open WhatsApp directly with pre-filled details:</p>
        <div class="service-picker-grid">
          ${services.map(s => `
            <a href="https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(s.msg)}" target="_blank" rel="noopener" class="service-picker-item">
              <span class="service-picker-ico">${s.icon}</span>
              <div>
                <strong>${escapeHtml(s.title)}</strong>
                <span>${escapeHtml(s.sub)}</span>
              </div>
            </a>
          `).join('')}
        </div>
        <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; font-size:0.8rem;">
          <span style="color:var(--text-sub);">Prefer submitting an online repair form?</span>
          <a href="#contact-form-section" id="service-picker-form-link" style="color:var(--secondary); font-weight:700; text-decoration:underline;">Fill Online Booking Form ↓</a>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    document.getElementById('service-picker-close').addEventListener('click', () => overlay.classList.remove('active'));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('active'); });
    document.getElementById('service-picker-form-link').addEventListener('click', () => overlay.classList.remove('active'));
  }
  overlay.classList.add('active');
};

// Render Proportional SVG Golden Stars (Real Google Rating Logic — Zero Emojis)
function renderGoogleStarsSvg(rating = 4.7, size = 14) {
  const r = Math.max(0, Math.min(5, Number(rating) || 4.7));
  let out = '';
  for (let i = 1; i <= 5; i++) {
    const fillPct = r >= i ? 100 : r > i - 1 ? Math.round((r - (i - 1)) * 100) : 0;
    const gradId = `gstar-${Math.round(r * 10)}-${i}`;
    if (fillPct === 100) {
      out += `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="#FBBF24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    } else if (fillPct === 0) {
      out += `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="#E2E8F0" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    } else {
      out += `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="${gradId}"><stop offset="${fillPct}%" stop-color="#FBBF24"/><stop offset="${fillPct}%" stop-color="#E2E8F0"/></linearGradient></defs><polygon fill="url(#${gradId})" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    }
  }
  return out;
}

// Live Google Reviews Hydration (/data/google-reviews.json synced from Real GBP API in Local Admin)
async function initGoogleReviewsWidget() {
  const heroStars = document.getElementById('hero-google-stars');
  const heroText = document.getElementById('hero-google-rating-text');
  const secHeading = document.getElementById('google-reviews-heading');
  const secSummary = document.getElementById('google-reviews-summary');
  const cardsBox = document.getElementById('google-reviews-cards');
  if (!heroStars && !secHeading) return;

  let data = { averageRating: 4.7, totalReviewCount: 63, location: 'Panaji, Goa', reviews: [] };
  try {
    const resp = await fetch(`/data/google-reviews.json?t=${Date.now()}`, { cache: 'no-store' });
    if (resp.ok) {
      const parsed = await resp.json();
      if (parsed && typeof parsed === 'object') data = { ...data, ...parsed };
    }
  } catch { /* keep verified fallback 4.7 / 63+ */ }

  const rating = Number(data.averageRating) || 4.7;
  const count = Number(data.totalReviewCount) || 63;
  const loc = String(data.location || 'Panaji, Goa').toUpperCase();

  if (heroText) heroText.innerText = `RATED ${rating.toFixed(1)} / 5.0 ON GOOGLE • ${loc}`;
  if (heroStars) {
    heroStars.innerHTML = renderGoogleStarsSvg(rating, 14);
    heroStars.setAttribute('aria-label', `${rating.toFixed(1)} out of 5 stars from ${count}+ Google reviews`);
  }
  if (secHeading) secHeading.innerText = `${rating.toFixed(1)} / 5.0 Rated on Google (${count}+ Customer Reviews)`;

  const realReviews = Array.isArray(data.reviews) ? data.reviews.filter(r => r && r.comment) : [];
  if (cardsBox && realReviews.length > 0) {
    if (secSummary) secSummary.innerText = `Live verified reviews synced from our official Google Business Profile in ${data.location || 'Panaji, Goa'}.`;
    cardsBox.style.display = 'grid';
    cardsBox.innerHTML = realReviews.slice(0, 6).map(r => `
      <article class="g-review-card">
        <div class="g-review-card-head">
          <span class="g-review-author">${escapeHtml(r.author || 'Google Customer')}</span>
          <span class="g-stars-row">${renderGoogleStarsSvg(r.rating || 5, 13)}</span>
        </div>
        ${r.date ? `<div class="g-review-date">${escapeHtml(r.date)} • Verified Google Review</div>` : ''}
        <p class="g-review-comment">${escapeHtml(r.comment)}</p>
      </article>
    `).join('');
  }
}

// Document Ready UI Handlers
document.addEventListener('DOMContentLoaded', () => {
  initGoogleReviewsWidget();
  document.getElementById('hero-book-service-btn')?.addEventListener('click', () => window.openServicePickerModal());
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

  const syncActiveNavLink = () => {
    const links = document.querySelectorAll('.nav-menu .nav-link');
    if (!links.length) return;
    links.forEach(l => l.classList.remove('active'));
    const path = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
    const cat = (new URLSearchParams(window.location.search).get('category') || '').toLowerCase();
    let targetHref = path;
    if (path === '/shop' || path === '/laptops') {
      if (cat === 'cctv') targetHref = '/shop?category=CCTV';
      else if (cat === 'printers') targetHref = '/shop?category=Printers';
      else if (path === '/laptops' || cat === 'laptops' || cat === 'refurbished laptops') targetHref = '/laptops';
      else targetHref = '/shop';
    } else if (path === '/refurbished-laptops-goa' || path === '/second-hand-laptops-panaji') {
      targetHref = '/laptops';
    } else if (path === '/cctv-camera-repair-installation-goa' || path === '/cctv-installation-calangute') {
      targetHref = '/shop?category=CCTV';
    } else if (path === '/printer-repair-service-goa') {
      targetHref = '/shop?category=Printers';
    } else if (path === '/chip-level-repair-goa' || path === '/laptop-repair-panaji' || path === '/laptop-repair-margao') {
      targetHref = '/repair';
    }
    const activeEl = [...links].find(l => l.getAttribute('href') === targetHref);
    if (activeEl) activeEl.classList.add('active');
  };
  syncActiveNavLink();

  injectHeaderCartControls();

  const productGrid = document.getElementById('featured-products-grid');
  if (productGrid) {
    const params = new URLSearchParams(window.location.search);
    const hasSidebar = Boolean(document.getElementById('shop-sidebar'));
    let cachedLaptops = DEFAULT_LAPTOPS;
    const requestedProductId = params.get('product') || '';
    let deepLinkOpened = false;

    const SHOP_CATS = [
      { id: 'all', label: 'All Hardware', title: 'Shop Laptops, Desktops & Hardware', sub: 'Tested corporate machines, Tiny PCs, printers, and CCTV gear checked in our Panaji lab with 6 Months Replacement / 1 Month Testing Warranty.' },
      { id: 'Laptops', label: 'Laptops', title: 'Shop Business & Refurbished Laptops', sub: '40-point certified Dell Latitude, HP EliteBook, Lenovo ThinkPad & MacBooks with testing warranty.' },
      { id: 'Refurbished Laptops', label: 'Refurbished', title: 'Shop Refurbished Laptops in Goa', sub: 'Grade A+ corporate laptops tested for battery, display & motherboard stability at Alfran Plaza.' },
      { id: 'Tiny PCs', label: 'Tiny PCs', title: 'Shop Mini & Tiny Desktop PCs', sub: 'Compact Dell OptiPlex & Lenovo ThinkCentre Tiny PCs for office, billing & home setups.' },
      { id: 'Desktops', label: 'Desktops', title: 'Shop Desktops & Custom PCs', sub: 'Office desktops, workstations & custom GPU builds tested in Panaji, Goa.' },
      { id: 'CCTV', label: 'CCTV Camera', title: 'Shop CCTV Cameras, DVRs & Kits', sub: 'CP PLUS, Hikvision & Dahua HD/IP dome cameras, NVRs & installation packages across Goa.' },
      { id: 'Cameras', label: 'Cameras', title: 'Shop Action & Digital Cameras', sub: 'DJI Osmo Action, GoPro & creator cameras tested and available at Campos Technologies, Panaji.' },
      { id: 'Printers', label: 'Printers', title: 'Shop Printers & POS Hardware', sub: 'HP, Epson, Canon, Brother laser, inkjet & thermal barcode printers with service support.' },
      { id: 'Accessories', label: 'Accessories', title: 'Shop Chargers, Batteries & Parts', sub: 'Original adapters, laptop batteries, NVMe SSDs, DDR4/DDR5 RAM & bags.' }
    ];

    const filterState = {
      q: params.get('q') || '',
      minPrice: 0,
      maxPrice: 200000,
      categories: new Set(params.get('category') ? [params.get('category')] : []),
      brands: new Set(params.get('brand') ? [params.get('brand')] : []),
      processors: new Set(),
      rams: new Set(),
      ssds: new Set(),
      availableOnly: false,
      sortBy: 'featured',
      viewMode: 'grid'
    };
    let legacyTabFilter = 'all';

    const syncShopHeaderAndUrl = () => {
      if (!hasSidebar) return;
      const activeCats = [...filterState.categories];
      const primaryCat = activeCats.length === 1 ? activeCats[0] : (activeCats.length === 0 ? 'all' : null);
      const meta = SHOP_CATS.find(c => c.id.toLowerCase() === String(primaryCat || '').toLowerCase()) || SHOP_CATS[0];
      const hTitle = document.getElementById('shop-header-title');
      const hSub = document.getElementById('shop-header-sub');
      const hBadge = document.getElementById('shop-header-badge');
      if (hTitle) hTitle.innerText = activeCats.length > 1 ? `Shop ${activeCats.join(' & ')}` : meta.title;
      if (hSub && activeCats.length <= 1) hSub.innerText = meta.sub;
      if (hBadge) hBadge.innerText = primaryCat && primaryCat !== 'all' ? `${meta.label} Catalogue` : 'In-Stock Hardware Catalogue';

      try {
        const u = new URL(window.location.href);
        if (activeCats.length === 1) u.searchParams.set('category', activeCats[0]);
        else u.searchParams.delete('category');
        window.history.replaceState({}, '', u.pathname + (u.searchParams.toString() ? `?${u.searchParams.toString()}` : '') + u.hash);
      } catch {}
      syncActiveNavLink();
    };

    const renderShopCategoryPills = () => {
      const pillsEl = document.getElementById('shop-category-pills');
      if (!pillsEl) return;
      const activeCats = [...filterState.categories].map(c => c.toLowerCase());
      pillsEl.innerHTML = SHOP_CATS.map(c => {
        const count = c.id === 'all'
          ? cachedLaptops.length
          : cachedLaptops.filter(item => matchesProductCategory(item, c.id)).length;
        const isActive = c.id === 'all'
          ? activeCats.length === 0
          : activeCats.includes(c.id.toLowerCase());
        return `<button type="button" class="shop-cat-pill${isActive ? ' active' : ''}" data-cat="${escapeHtml(c.id)}">${escapeHtml(c.label)} <span class="cat-cnt">(${count})</span></button>`;
      }).join('');

      pillsEl.querySelectorAll('.shop-cat-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          const cat = btn.getAttribute('data-cat') || 'all';
          filterState.categories.clear();
          if (cat !== 'all') filterState.categories.add(cat);
          document.querySelectorAll('input[name="filter-cat"]').forEach(cb => {
            cb.checked = cat !== 'all' && cb.value.toLowerCase() === cat.toLowerCase();
          });
          applyShopRender();
        });
      });
    };

    const syncActiveChips = () => {
      const chipsEl = document.getElementById('shop-active-chips');
      if (!chipsEl) return;
      const items = [];
      if (filterState.q) items.push({ key: 'q', val: filterState.q, label: `Search: "${filterState.q}"` });
      if (filterState.minPrice > 0) items.push({ key: 'minPrice', val: '', label: `Min ₹${filterState.minPrice}` });
      if (filterState.maxPrice < 200000) items.push({ key: 'maxPrice', val: '', label: `Max ₹${filterState.maxPrice}` });
      filterState.categories.forEach(v => items.push({ key: 'categories', val: v, label: v }));
      filterState.brands.forEach(v => items.push({ key: 'brands', val: v, label: v }));
      filterState.processors.forEach(v => items.push({ key: 'processors', val: v, label: v }));
      filterState.rams.forEach(v => items.push({ key: 'rams', val: v, label: `${v} RAM` }));
      filterState.ssds.forEach(v => items.push({ key: 'ssds', val: v, label: `${v} SSD` }));
      if (filterState.availableOnly) items.push({ key: 'availableOnly', val: '', label: 'In Stock Only' });

      chipsEl.innerHTML = items.map(c => `
        <button type="button" class="filter-chip-btn" data-key="${escapeHtml(c.key)}" data-val="${escapeHtml(c.val)}">${escapeHtml(c.label)} ✕</button>
      `).join('');

      chipsEl.querySelectorAll('.filter-chip-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-key');
          const v = btn.getAttribute('data-val');
          if (k === 'q') { filterState.q = ''; const si = document.getElementById('laptop-search-input'); if (si) si.value = ''; }
          else if (k === 'minPrice') { filterState.minPrice = 0; const el = document.getElementById('filter-min-price'); if (el) el.value = ''; }
          else if (k === 'maxPrice') { filterState.maxPrice = 200000; const el = document.getElementById('filter-max-price'); if (el) el.value = ''; }
          else if (k === 'availableOnly') { filterState.availableOnly = false; const el = document.getElementById('filter-in-stock'); if (el) el.checked = false; }
          else if (filterState[k] instanceof Set) {
            filterState[k].delete(v);
            document.querySelectorAll(`input[value="${CSS.escape(v)}"]`).forEach(cb => { cb.checked = false; });
          }
          applyShopRender();
        });
      });
    };

    const applyShopRender = () => {
      if (hasSidebar) {
        renderProducts(cachedLaptops, 'featured-products-grid', filterState);
        renderShopCategoryPills();
        syncShopHeaderAndUrl();
        syncActiveChips();
      } else {
        renderProducts(cachedLaptops, 'featured-products-grid', legacyTabFilter, filterState.q);
      }
      if (requestedProductId && !deepLinkOpened) {
        const match = cachedLaptops.find(p => p.id === requestedProductId);
        if (match) {
          deepLinkOpened = true;
          window.openProductGallery(match.id);
        }
      }
    };

    const searchInput = document.getElementById('laptop-search-input');
    if (searchInput) {
      if (filterState.q) searchInput.value = filterState.q;
      searchInput.addEventListener('input', (e) => {
        filterState.q = e.target.value;
        applyShopRender();
      });
    }

    if (hasSidebar) {
      const preCheck = (selector, set) => {
        document.querySelectorAll(selector).forEach(cb => {
          if (set.has(cb.value)) cb.checked = true;
          cb.addEventListener('change', () => {
            if (cb.checked) set.add(cb.value);
            else set.delete(cb.value);
            applyShopRender();
          });
        });
      };
      preCheck('input[name="filter-cat"]', filterState.categories);
      preCheck('input[name="filter-brand"]', filterState.brands);
      preCheck('input[name="filter-cpu"]', filterState.processors);
      preCheck('input[name="filter-ram"]', filterState.rams);
      preCheck('input[name="filter-ssd"]', filterState.ssds);

      const minEl = document.getElementById('filter-min-price');
      const maxEl = document.getElementById('filter-max-price');
      const sliderEl = document.getElementById('filter-price-slider');
      minEl?.addEventListener('input', () => { filterState.minPrice = Number(minEl.value) || 0; applyShopRender(); });
      maxEl?.addEventListener('input', () => {
        const val = Number(maxEl.value) || 200000;
        filterState.maxPrice = val;
        if (sliderEl) sliderEl.value = String(Math.min(100000, val));
        applyShopRender();
      });
      sliderEl?.addEventListener('input', () => {
        const val = Number(sliderEl.value) || 100000;
        filterState.maxPrice = val >= 100000 ? 200000 : val;
        if (maxEl) maxEl.value = val >= 100000 ? '' : String(val);
        applyShopRender();
      });

      const inStockEl = document.getElementById('filter-in-stock');
      inStockEl?.addEventListener('change', () => {
        filterState.availableOnly = inStockEl.checked;
        applyShopRender();
      });

      const sortEl = document.getElementById('shop-sort-select');
      sortEl?.addEventListener('change', () => {
        filterState.sortBy = sortEl.value;
        applyShopRender();
      });

      const gridBtn = document.getElementById('btn-view-grid');
      const listBtn = document.getElementById('btn-view-list');
      gridBtn?.addEventListener('click', () => {
        filterState.viewMode = 'grid';
        gridBtn.classList.add('active');
        listBtn?.classList.remove('active');
        applyShopRender();
      });
      listBtn?.addEventListener('click', () => {
        filterState.viewMode = 'list';
        listBtn.classList.add('active');
        gridBtn?.classList.remove('active');
        applyShopRender();
      });

      document.getElementById('btn-clear-filters')?.addEventListener('click', () => {
        filterState.q = '';
        filterState.minPrice = 0;
        filterState.maxPrice = 200000;
        filterState.categories.clear();
        filterState.brands.clear();
        filterState.processors.clear();
        filterState.rams.clear();
        filterState.ssds.clear();
        filterState.availableOnly = false;
        if (searchInput) searchInput.value = '';
        if (minEl) minEl.value = '';
        if (maxEl) maxEl.value = '';
        if (sliderEl) sliderEl.value = '100000';
        if (inStockEl) inStockEl.checked = false;
        document.querySelectorAll('#shop-sidebar input[type="checkbox"]').forEach(c => { c.checked = false; });
        applyShopRender();
      });

      const sidebar = document.getElementById('shop-sidebar');
      document.getElementById('btn-mobile-filters')?.addEventListener('click', () => {
        sidebar?.classList.toggle('open');
      });
      document.getElementById('btn-close-mobile-filters')?.addEventListener('click', () => {
        sidebar?.classList.remove('open');
      });
    }

    listenToLaptops((liveLaptops) => {
      cachedLaptops = liveLaptops;
      applyShopRender();
    });

    const filterBtns = document.querySelectorAll('.tab-btn');
    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        legacyTabFilter = btn.getAttribute('data-filter') || 'all';
        applyShopRender();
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
      if (window.__camposRecordOrder) {
        window.__camposRecordOrder({
          id: res.id,
          type: 'Repair Booking',
          summary: `${model} — ${problem.slice(0, 60)}`,
          date: new Date().toLocaleDateString()
        });
      }
      repairForm.reset();

      if (confirm("Would you like to open WhatsApp now to speak with our technician directly?")) {
        window.open(createWhatsAppRepairLink(model, problem), '_blank');
      }
    });
  }

  // Dedicated Rental Enquiry Form Handler (/laptop-rental-goa)
  const rentalForm = document.getElementById('rental-booking-form');
  if (rentalForm) {
    rentalForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = rentalForm.querySelector('button[type="submit"]');
      const origText = submitBtn ? submitBtn.innerText : 'Submit Rental Enquiry';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.innerText = 'Submitting...'; }

      const name = document.getElementById('rental-name')?.value?.trim() || 'Anonymous';
      const phone = document.getElementById('rental-phone')?.value?.trim() || '';
      const device = document.getElementById('rental-device')?.value?.trim() || 'Business Laptop';
      const duration = document.getElementById('rental-duration')?.value?.trim() || 'Monthly';
      const qty = document.getElementById('rental-qty')?.value?.trim() || '1';
      const startDate = document.getElementById('rental-start')?.value?.trim() || 'Flexible';
      const notes = document.getElementById('rental-notes')?.value?.trim() || 'None';

      const summary = `${device} x${qty} (${duration})`;
      const desc = `Duration: ${duration} | Qty: ${qty} | Start Date: ${startDate}\nRequirements: ${notes}`;

      const res = await submitEnquiry({
        type: 'Rental Enquiry',
        customerName: name,
        phone,
        laptopModel: summary,
        problemDescription: desc
      });

      if (submitBtn) { submitBtn.disabled = false; submitBtn.innerText = origText; }
      if (!res.success) {
        showToast('Could not save online. Opening WhatsApp...', 'info');
        window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hello CAMPOS TECHNOLOGIES! Rental Enquiry:\nName: ${name}\nDevice: ${summary}\nStart: ${startDate}\nNotes: ${notes}`)}`, '_blank');
        return;
      }

      showToast('Rental enquiry submitted! Our team will contact you shortly.');
      if (window.__camposRecordOrder) {
        window.__camposRecordOrder({
          id: res.id,
          type: 'Rental Enquiry',
          summary: summary,
          date: new Date().toLocaleDateString()
        });
      }
      rentalForm.reset();
    });
  }
});
