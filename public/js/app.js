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
          </div>
        </div>
      </div>
    `;
  }).join('');

  syncLiveProductJsonLd(laptops);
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
        <a id="gallery-wa-btn" href="#" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding: 10px 20px;">
          💬 Enquire on WhatsApp
        </a>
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
