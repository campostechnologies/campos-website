/**
 * CAMPOS TECHNOLOGIES - LOCAL TERMINAL ADMIN SCRIPT
 * Runs strictly on localhost (127.0.0.1:4321) with real-time Firestore sync + Local AI Backend.
 */

import {
  db,
  DEFAULT_LAPTOPS,
  formatINR,
  showToast
} from '/public-js/app.js';

import {
  getAiTeamSectionHtml,
  setupAiTeamPanel,
  aiAutoFillLaptopForm,
  aiDraftEnquiryReply,
  refreshServerConfig,
  startAutonomousLoop,
  autoProcessNewEnquiry,
  getAutoDraftForEnquiry
} from './ai-team.js';

import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

let currentInventory = [];
let currentEnquiries = [];
let uploadedImages = [];
let editingProductId = null;
let initialEnquiryLoad = true;
const MAX_PRODUCT_PHOTOS = 5;

function playNotificationChime() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
    osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.5);
  } catch { /* ignore */ }
}

document.addEventListener('DOMContentLoaded', async () => {
  await refreshServerConfig();
  renderAdminDashboardShell();
  startRealTimeListeners();
  startAutonomousLoop(
    () => ({ inventory: currentInventory, enquiries: currentEnquiries }),
    { onAutoStandardizeInventory: standardizeInventorySpecs }
  );

  // Handle Google Business OAuth callback redirect notifications
  const params = new URLSearchParams(window.location.search);
  if (params.get('gbp') === 'connected') {
    switchAdminTab('ai-team');
    showToast('🟢 Google Business connected locally!');
    window.history.replaceState({}, '', '/');
  } else if (params.get('gbp_error')) {
    switchAdminTab('ai-team');
    alert('Google connect error: ' + params.get('gbp_error'));
    window.history.replaceState({}, '', '/');
  }
});

function compressImageFile(file, maxDim = 760, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not read image file'));
      img.src = event.target.result;
    };
    reader.onerror = () => reject(new Error('Failed to load file'));
    reader.readAsDataURL(file);
  });
}

function resetPhotoUploadUI() {
  uploadedImages = [];
  const fileInput = document.getElementById('add-image-file');
  const previewWrap = document.getElementById('add-image-preview-wrap');
  const clearBtn = document.getElementById('btn-clear-photo');
  const statusEl = document.getElementById('add-photo-status');
  if (fileInput) fileInput.value = '';
  if (previewWrap) { previewWrap.style.display = 'none'; previewWrap.innerHTML = ''; }
  if (clearBtn) clearBtn.style.display = 'none';
  if (statusEl) statusEl.innerText = '1st photo = Cover Photo (front card). You can select multiple photos or click "Set Cover" on any photo!';
}

function getUploadedImagesPayloadKB(imgs = uploadedImages) {
  return Math.round(imgs.reduce((sum, src) => sum + (src.startsWith('data:') ? (src.length * 3) / 4 : src.length), 0) / 1024);
}

function renderPhotoGalleryPreview() {
  const previewWrap = document.getElementById('add-image-preview-wrap');
  const clearBtn = document.getElementById('btn-clear-photo');
  const statusEl = document.getElementById('add-photo-status');
  if (!previewWrap) return;

  if (uploadedImages.length === 0) {
    resetPhotoUploadUI();
    return;
  }

  previewWrap.style.display = 'grid';
  if (clearBtn) clearBtn.style.display = 'inline-flex';
  const totalKB = getUploadedImagesPayloadKB();
  if (statusEl) statusEl.innerText = `✅ ${uploadedImages.length}/${MAX_PRODUCT_PHOTOS} photo(s) ready • Total size: ${totalKB} KB`;

  previewWrap.innerHTML = uploadedImages.map((src, idx) => {
    const isCover = idx === 0;
    return `
      <div style="position: relative; background: #ffffff; border: 2px solid ${isCover ? 'var(--accent)' : 'var(--border)'}; border-radius: var(--radius-sm); overflow: hidden; padding: 6px; box-shadow: var(--shadow-sm);">
        <img src="${src}" alt="Photo ${idx + 1}" style="width: 100%; height: 95px; object-fit: cover; border-radius: 4px; display: block;">
        <div style="margin-top: 6px; display: flex; justify-content: space-between; align-items: center; gap: 4px;">
          ${isCover ? '<span style="font-size: 0.68rem; font-weight: 800; color: #fff; background: var(--accent); padding: 2px 7px; border-radius: 999px;">⭐ Cover</span>'
            : `<button type="button" onclick="window.setCoverPhoto(${idx})" style="font-size: 0.68rem; font-weight: 700; color: var(--primary); background: var(--bg-surface); border: 1px solid var(--border); padding: 2px 7px; border-radius: 999px; cursor: pointer;">Set Cover</button>`}
          <button type="button" onclick="window.removeUploadedPhoto(${idx})" style="font-size: 0.72rem; font-weight: 700; color: var(--danger); background: var(--danger-bg); border: none; padding: 2px 7px; border-radius: 999px; cursor: pointer;">✖</button>
        </div>
      </div>
    `;
  }).join('');
}

window.setCoverPhoto = function(index) {
  if (index <= 0 || index >= uploadedImages.length) return;
  const [selected] = uploadedImages.splice(index, 1);
  uploadedImages.unshift(selected);
  renderPhotoGalleryPreview();
};

window.removeUploadedPhoto = function(index) {
  if (index < 0 || index >= uploadedImages.length) return;
  uploadedImages.splice(index, 1);
  renderPhotoGalleryPreview();
};

function setupPhotoUpload() {
  const triggerBtn = document.getElementById('btn-trigger-photo');
  const clearBtn = document.getElementById('btn-clear-photo');
  const fileInput = document.getElementById('add-image-file');
  const statusEl = document.getElementById('add-photo-status');
  const addUrlBtn = document.getElementById('btn-add-image-url');
  const urlInput = document.getElementById('add-image');

  triggerBtn?.addEventListener('click', () => {
    if (uploadedImages.length >= MAX_PRODUCT_PHOTOS) return showToast(`Max ${MAX_PRODUCT_PHOTOS} photos allowed.`);
    fileInput?.click();
  });
  clearBtn?.addEventListener('click', resetPhotoUploadUI);
  addUrlBtn?.addEventListener('click', () => {
    const val = urlInput?.value.trim();
    if (!val) return showToast('Paste image URL first.');
    if (uploadedImages.length >= MAX_PRODUCT_PHOTOS) return showToast(`Max ${MAX_PRODUCT_PHOTOS} photos allowed.`);
    uploadedImages.push(val);
    urlInput.value = '';
    renderPhotoGalleryPreview();
  });

  fileInput?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const filesToProcess = files.slice(0, MAX_PRODUCT_PHOTOS - uploadedImages.length);
    try {
      if (statusEl) statusEl.innerText = 'Compressing photo(s)...';
      for (const file of filesToProcess) {
        const compressed = await compressImageFile(file);
        if (getUploadedImagesPayloadKB([...uploadedImages, compressed]) > 850) {
          showToast('Firestore 1MB limit reached — skipped oversized photo.');
          break;
        }
        uploadedImages.push(compressed);
      }
      fileInput.value = '';
      renderPhotoGalleryPreview();
    } catch {
      showToast('Could not read image file.');
      renderPhotoGalleryPreview();
    }
  });
}

function renderAdminDashboardShell() {
  const mainPanel = document.getElementById('admin-main-panel');
  if (!mainPanel || mainPanel.hasChildNodes()) return;

  mainPanel.innerHTML = `
    <div class="admin-grid">
      <div class="admin-stat-card"><h5>Total Products</h5><div class="val" id="stat-total-products">0</div></div>
      <div class="admin-stat-card"><h5>Available Stock</h5><div class="val" id="stat-available-stock" style="color: var(--success);">0</div></div>
      <div class="admin-stat-card"><h5>Sold Out</h5><div class="val" id="stat-sold-stock" style="color: var(--danger);">0</div></div>
      <div class="admin-stat-card"><h5>Customer Inquiries</h5><div class="val" id="stat-total-enquiries" style="color: var(--secondary);">0</div></div>
    </div>

    <div class="filter-tabs" style="justify-content: flex-start; margin-bottom: 25px; flex-wrap: wrap;">
      <button class="tab-btn active" id="tab-btn-products">📦 Laptop Inventory</button>
      <button class="tab-btn" id="tab-btn-add">➕ Add New Laptop</button>
      <button class="tab-btn" id="tab-btn-enquiries">📩 Customer Enquiries &amp; Bookings</button>
      <button class="tab-btn" id="tab-btn-ai-team">🤖 Autonomous AI &amp; Google Business</button>
    </div>

    <div id="section-inventory">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px;">
        <h3 style="font-size: 1.3rem; color: var(--text-main);">Live Products &amp; Stock (Real-Time)</h3>
        <button id="btn-seed-defaults" class="btn btn-outline" style="font-size: 0.8rem; padding: 8px 14px;">⚡ Sync Default Stock to Firestore</button>
      </div>
      <div class="table-responsive">
        <table class="admin-table">
          <thead><tr><th>Image</th><th>Laptop Model</th><th>Brand</th><th>Processor / RAM / SSD</th><th>Selling Price</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody id="admin-products-table-body"><tr><td colspan="7" style="text-align:center; padding:25px;">Connecting to Firestore...</td></tr></tbody>
        </table>
      </div>
    </div>

    <div id="section-add-laptop" style="display: none;">
      <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 30px; max-width: 750px;">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 20px;">
          <h3 id="add-form-title" style="font-size: 1.3rem; color: var(--text-main); margin: 0;">Add New Laptop To Inventory</h3>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <select id="add-config-dropdown" class="form-control" style="width: auto; min-width: 215px; font-size: 0.82rem; padding: 8px 12px; border-color: #f39200; font-weight: 600;">
              <option value="">⚙️ Quick Configure...</option>
              <optgroup label="Instant Config Presets">
                <option value="preset-i3-budget">💻 Budget i3 (8 GB • 256 GB SSD • ₹17,500)</option>
                <option value="preset-i5-pro">💼 Corporate i5 11th (16 GB • 512 GB • ₹28,500)</option>
                <option value="preset-i5-12">🚀 Ultra i5 12th (16 GB • 512 GB NVMe • ₹34,500)</option>
                <option value="preset-tiny">🖥️ Tiny Mini PC (i3/i5 • 8 GB • 256 GB • ₹15,500)</option>
                <option value="preset-mac">🍎 MacBook Air M1/M2 (8 GB • 256 GB • ₹48,500)</option>
              </optgroup>
              <optgroup label="AI Configure Actions">
                <option value="ai-all">✨ AI Auto-Fill All Specs &amp; Price</option>
                <option value="ai-desc">📝 AI Generate SEO Description Only</option>
                <option value="ai-price">💰 AI Suggest Market Price Only</option>
              </optgroup>
            </select>
            <button type="button" id="btn-ai-autofill" class="btn btn-outline" style="font-size: 0.82rem; padding: 8px 14px; border-color: #f39200; color: #b45309;">✨ AI Auto-Fill Specs &amp; SEO</button>
          </div>
        </div>
        <form id="add-laptop-form">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group"><label class="form-label" for="add-title">Laptop Model Name *</label><input type="text" id="add-title" class="form-control" required></div>
            <div class="form-group"><label class="form-label" for="add-brand">Brand *</label><select id="add-brand" class="form-control" required><option value="Dell">Dell</option><option value="HP">HP</option><option value="Lenovo">Lenovo</option><option value="Apple">Apple</option><option value="Asus">Asus</option><option value="Acer">Acer</option><option value="Other">Other</option></select></div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group"><label class="form-label" for="add-processor">Processor (CPU) *</label><input type="text" id="add-processor" class="form-control" required></div>
            <div class="form-group"><label class="form-label" for="add-ram">RAM Memory *</label><input type="text" id="add-ram" class="form-control" required></div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group"><label class="form-label" for="add-storage">Storage SSD/HDD *</label><input type="text" id="add-storage" class="form-control" required></div>
            <div class="form-group"><label class="form-label" for="add-display">Display Size &amp; Type *</label><input type="text" id="add-display" class="form-control" required></div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px;">
            <div class="form-group"><label class="form-label" for="add-price">Selling Price (₹) *</label><input type="number" id="add-price" class="form-control" required></div>
            <div class="form-group"><label class="form-label" for="add-mrp">Original MRP (₹)</label><input type="number" id="add-mrp" class="form-control"></div>
            <div class="form-group"><label class="form-label" for="add-status">Stock Availability</label><select id="add-status" class="form-control"><option value="available">Available (In Stock)</option><option value="sold">Sold Out</option></select></div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group"><label class="form-label" for="add-condition">Condition / Grade</label><input type="text" id="add-condition" class="form-control" value="Grade A+ Refurbished"></div>
            <div class="form-group"><label class="form-label" for="add-warranty">Warranty Terms</label><input type="text" id="add-warranty" class="form-control" value="3 Months Testing Warranty"></div>
          </div>
          <div class="form-group">
            <label class="form-label">Product Photos (Max 5) *</label>
            <div style="border: 2px dashed var(--secondary); background: var(--bg-surface); border-radius: var(--radius-md); padding: 18px; text-align: center;">
              <input type="file" id="add-image-file" accept="image/*" multiple style="display: none;">
              <div style="display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap;">
                <button type="button" id="btn-trigger-photo" class="btn btn-primary" style="padding: 10px 18px;">📷 Add Cover / Multiple Photos</button>
                <button type="button" id="btn-clear-photo" class="btn btn-outline" style="padding: 8px 14px; font-size: 0.8rem; display: none;">✖ Clear All Photos</button>
              </div>
              <p id="add-photo-status" style="font-size: 0.8rem; color: var(--text-muted); margin-top: 8px;">1st photo = Cover Photo (front card).</p>
              <div id="add-image-preview-wrap" style="display: none; margin-top: 14px; grid-template-columns: repeat(auto-fill, minmax(125px, 1fr)); gap: 12px;"></div>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="add-image">Or Paste Photo Link (Optional)</label>
            <div style="display: flex; gap: 8px;">
              <input type="text" id="add-image" class="form-control" placeholder="https://...">
              <button type="button" id="btn-add-image-url" class="btn btn-outline" style="white-space: nowrap; padding: 0 14px;">+ Add URL</button>
            </div>
          </div>
          <div class="form-group"><label class="form-label" for="add-description">Description / Notes</label><textarea id="add-description" class="form-control"></textarea></div>
          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
            <button type="submit" id="btn-submit-laptop" class="btn btn-primary" style="padding: 12px 24px;">Save &amp; Add Live To Website</button>
            <button type="button" id="btn-cancel-edit" class="btn btn-outline" style="padding: 12px 20px; display: none;">✖ Cancel Edit</button>
          </div>
        </form>
      </div>
    </div>

    <div id="section-enquiries" style="display: none;">
      <h3 style="font-size: 1.3rem; color: var(--text-main); margin-bottom: 18px;">Customer Leads &amp; Service Bookings (Live Stream)</h3>
      <div id="ai-reply-preview-box" style="display: none; background: #fff7ed; border: 1px solid #fdba74; border-radius: var(--radius-md); padding: 16px; margin-bottom: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <strong style="color: #9a3412;">🤖 AI Drafted WhatsApp Reply (Editable)</strong>
          <button type="button" id="ai-reply-close" class="btn btn-outline" style="padding: 3px 10px; font-size: 0.78rem;">✖ Close</button>
        </div>
        <textarea id="ai-reply-textarea" class="form-control" rows="4" style="margin-bottom: 10px;"></textarea>
        <a id="ai-reply-send-wa" href="#" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding: 8px 16px; font-size: 0.85rem;">💬 Send on WhatsApp</a>
      </div>
      <div class="table-responsive">
        <table class="admin-table">
          <thead><tr><th>Date</th><th>Customer Name</th><th>Phone</th><th>Laptop Model</th><th>Issue / Inquiry Message</th><th>Status</th><th>Reply</th></tr></thead>
          <tbody id="admin-enquiries-table-body"><tr><td colspan="7" style="text-align:center; padding:25px;">Connecting...</td></tr></tbody>
        </table>
      </div>
    </div>

    ${getAiTeamSectionHtml()}
  `;

  setupTabs();
  setupAiTeamPanel(
    () => ({ inventory: currentInventory, enquiries: currentEnquiries }),
    { onAutoStandardizeInventory: standardizeInventorySpecs }
  );
  document.getElementById('btn-ai-autofill')?.addEventListener('click', () => aiAutoFillLaptopForm('all'));
  document.getElementById('add-config-dropdown')?.addEventListener('change', (e) => {
    const val = e.target.value;
    if (!val) return;
    if (val === 'ai-all') aiAutoFillLaptopForm('all');
    else if (val === 'ai-desc') aiAutoFillLaptopForm('desc');
    else if (val === 'ai-price') aiAutoFillLaptopForm('price');
    else applyLaptopConfigPreset(val);
    e.target.value = '';
  });
  document.getElementById('ai-reply-close')?.addEventListener('click', () => {
    const box = document.getElementById('ai-reply-preview-box');
    if (box) box.style.display = 'none';
  });
  document.getElementById('add-laptop-form')?.addEventListener('submit', handleAddLaptop);
  document.getElementById('btn-seed-defaults')?.addEventListener('click', seedDefaultProducts);
  setupPhotoUpload();
  document.getElementById('btn-cancel-edit')?.addEventListener('click', () => {
    resetFormToAddMode();
    switchAdminTab('products');
  });
}

function switchAdminTab(tab) {
  const map = {
    products: ['tab-btn-products', 'section-inventory'],
    add: ['tab-btn-add', 'section-add-laptop'],
    enquiries: ['tab-btn-enquiries', 'section-enquiries'],
    'ai-team': ['tab-btn-ai-team', 'section-ai-team']
  };
  Object.values(map).forEach(([btnId, secId]) => {
    document.getElementById(btnId)?.classList.remove('active');
    const sec = document.getElementById(secId);
    if (sec) sec.style.display = 'none';
  });
  if (map[tab]) {
    document.getElementById(map[tab][0])?.classList.add('active');
    const sec = document.getElementById(map[tab][1]);
    if (sec) sec.style.display = 'block';
  }
}

function resetFormToAddMode() {
  editingProductId = null;
  document.getElementById('add-laptop-form')?.reset();
  resetPhotoUploadUI();
  const h = document.getElementById('add-form-title');
  const s = document.getElementById('btn-submit-laptop');
  const c = document.getElementById('btn-cancel-edit');
  const t = document.getElementById('tab-btn-add');
  if (h) h.innerText = 'Add New Laptop To Inventory';
  if (s) s.innerText = 'Save & Add Live To Website';
  if (c) c.style.display = 'none';
  if (t) t.innerText = '➕ Add New Laptop';
}

function setupTabs() {
  document.getElementById('tab-btn-products')?.addEventListener('click', () => { resetFormToAddMode(); switchAdminTab('products'); });
  document.getElementById('tab-btn-add')?.addEventListener('click', () => { resetFormToAddMode(); switchAdminTab('add'); });
  document.getElementById('tab-btn-enquiries')?.addEventListener('click', () => { resetFormToAddMode(); switchAdminTab('enquiries'); });
  document.getElementById('tab-btn-ai-team')?.addEventListener('click', () => { resetFormToAddMode(); switchAdminTab('ai-team'); });
}

function startRealTimeListeners() {
  onSnapshot(collection(db, "products"), (snapshot) => {
    currentInventory = [];
    if (!snapshot.empty) snapshot.forEach(d => currentInventory.push({ id: d.id, ...d.data() }));
    else currentInventory = [...DEFAULT_LAPTOPS];
    updateStats();
    renderProductsTable();
  });

  onSnapshot(query(collection(db, "enquiries"), orderBy("createdAt", "desc")), (snapshot) => {
    const prevCount = currentEnquiries.length;
    currentEnquiries = [];
    snapshot.forEach(d => currentEnquiries.push({ id: d.id, ...d.data() }));
    document.getElementById('stat-total-enquiries').innerText = currentEnquiries.length;
    renderEnquiriesTable();

    if (!initialEnquiryLoad && currentEnquiries.length > prevCount) {
      playNotificationChime();
      showToast("🔔 New Customer Enquiry / Booking Received!", "info");
      if (currentEnquiries[0]) {
        autoProcessNewEnquiry(currentEnquiries[0], currentInventory, () => renderEnquiriesTable());
      }
    }
    initialEnquiryLoad = false;
  });
}

function updateStats() {
  const total = currentInventory.length;
  const available = currentInventory.filter(p => p.status === 'available').length;
  document.getElementById('stat-total-products').innerText = total;
  document.getElementById('stat-available-stock').innerText = available;
  document.getElementById('stat-sold-stock').innerText = total - available;
}

function renderProductsTable() {
  const tbody = document.getElementById('admin-products-table-body');
  if (!tbody) return;
  if (!currentInventory.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:20px;">No laptops yet.</td></tr>';
    return;
  }
  tbody.innerHTML = currentInventory.map(item => {
    const isAvail = item.status === 'available';
    const photoCount = Array.isArray(item.images) && item.images.length > 0 ? item.images.length : (item.image ? 1 : 0);
    return `
      <tr>
        <td><div style="position:relative; width:54px; height:42px;"><img src="${item.image || 'https://via.placeholder.com/80'}" alt="" style="width:100%; height:100%; object-fit:cover; border-radius:6px; border:1px solid var(--border);">${photoCount > 1 ? `<span style="position:absolute; bottom:-4px; right:-4px; background:var(--primary); color:#fff; font-size:0.62rem; font-weight:700; padding:1px 5px; border-radius:99px;">+${photoCount - 1}</span>` : ''}</div></td>
        <td><strong>${item.title}</strong></td>
        <td><span class="brand-badge" style="position:static;">${item.brand}</span></td>
        <td style="font-size:0.8rem; color:var(--text-sub);">${item.processor} | ${item.ram} | ${item.storage}</td>
        <td><strong>${formatINR(item.price)}</strong></td>
        <td><span class="stock-badge ${isAvail ? 'badge-available' : 'badge-sold'}" style="position:static;">${isAvail ? 'Available' : 'Sold Out'}</span></td>
        <td>
          <button class="btn btn-primary" onclick="window.startEditProduct('${item.id}')" style="padding:4px 10px; font-size:0.75rem; margin-right:6px;">✏️ Edit</button>
          <button class="btn btn-outline" onclick="window.toggleProductStatus('${item.id}', '${item.status}')" style="padding:4px 8px; font-size:0.75rem; margin-right:6px;">${isAvail ? 'Mark Sold' : 'Mark Available'}</button>
          <button class="btn btn-outline" onclick="window.deleteProduct('${item.id}')" style="padding:4px 8px; font-size:0.75rem; color:var(--danger); border-color:rgba(239,68,68,0.3);">Delete</button>
        </td>
      </tr>`;
  }).join('');
}

window.toggleProductStatus = async function(id, currentStatus) {
  const newStatus = currentStatus === 'available' ? 'sold' : 'available';
  await updateDoc(doc(db, "products", id), { status: newStatus });
  showToast(`Stock updated to ${newStatus.toUpperCase()}`);
};

window.deleteProduct = async function(id) {
  if (!confirm("Remove this laptop?")) return;
  await deleteDoc(doc(db, "products", id));
  showToast("Product deleted");
};

window.startEditProduct = function(id) {
  const item = currentInventory.find(p => p.id === id);
  if (!item) return;
  editingProductId = id;
  switchAdminTab('add');
  document.getElementById('add-title').value = item.title || '';
  document.getElementById('add-brand').value = item.brand || 'Dell';
  document.getElementById('add-processor').value = item.processor || '';
  document.getElementById('add-ram').value = item.ram || '';
  document.getElementById('add-storage').value = item.storage || '';
  document.getElementById('add-display').value = item.display || '';
  document.getElementById('add-price').value = item.price || '';
  document.getElementById('add-mrp').value = item.mrp || '';
  document.getElementById('add-status').value = item.status || 'available';
  document.getElementById('add-condition').value = item.condition || '';
  document.getElementById('add-warranty').value = item.warranty || '';
  document.getElementById('add-description').value = item.description || '';
  resetPhotoUploadUI();
  uploadedImages = Array.isArray(item.images) && item.images.length ? [...item.images] : (item.image ? [item.image] : []);
  renderPhotoGalleryPreview();
  document.getElementById('add-form-title').innerText = `✏️ Edit Product: ${item.title}`;
  document.getElementById('btn-submit-laptop').innerText = '💾 Update Product Live';
  document.getElementById('btn-cancel-edit').style.display = 'inline-flex';
  document.getElementById('tab-btn-add').innerText = '✏️ Editing Product';
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

async function handleAddLaptop(e) {
  e.preventDefault();
  const title = document.getElementById('add-title').value.trim();
  const brand = document.getElementById('add-brand').value;
  const processor = document.getElementById('add-processor').value.trim();
  const ram = document.getElementById('add-ram').value.trim();
  const storage = document.getElementById('add-storage').value.trim();
  const display = document.getElementById('add-display').value.trim();
  const price = Number(document.getElementById('add-price').value);
  const mrp = Number(document.getElementById('add-mrp').value) || (price * 2);
  const status = document.getElementById('add-status').value;
  const condition = document.getElementById('add-condition').value.trim();
  const warranty = document.getElementById('add-warranty').value.trim();
  const imageInputVal = document.getElementById('add-image').value.trim();
  const finalImages = [...uploadedImages];
  if (imageInputVal && !finalImages.includes(imageInputVal) && finalImages.length < MAX_PRODUCT_PHOTOS) finalImages.push(imageInputVal);
  if (!finalImages.length) finalImages.push('https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600&auto=format&fit=crop&q=80');

  const productData = {
    title, brand, processor, ram, storage, display,
    price, mrp, status, condition, warranty,
    image: finalImages[0], images: finalImages,
    description: document.getElementById('add-description').value.trim()
  };

  if (editingProductId) {
    await updateDoc(doc(db, "products", editingProductId), { ...productData, updatedAt: serverTimestamp() });
    showToast("✅ Product updated live!");
  } else {
    await addDoc(collection(db, "products"), { ...productData, createdAt: serverTimestamp() });
    showToast("Laptop added live!");
  }
  resetFormToAddMode();
  switchAdminTab('products');
}

async function seedDefaultProducts() {
  if (!confirm("Upload standard certified laptops into Firestore?")) return;
  for (const lap of DEFAULT_LAPTOPS) {
    const { id, ...data } = lap;
    await addDoc(collection(db, "products"), { ...data, createdAt: serverTimestamp() });
  }
  showToast("Default laptops synced!");
}

function renderEnquiriesTable() {
  const tbody = document.getElementById('admin-enquiries-table-body');
  if (!tbody) return;
  if (!currentEnquiries.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:20px;">No enquiries yet.</td></tr>';
    return;
  }
  tbody.innerHTML = currentEnquiries.map(enq => {
    const phone = enq.phone || '';
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const waChat = `https://wa.me/91${cleanPhone}?text=Hello%20${encodeURIComponent(enq.customerName || '')},%20regarding%20your%20laptop%20enquiry%20at%20Campos%20Technologies...`;
    return `
      <tr>
        <td style="font-size:0.78rem; color:var(--text-sub);">${enq.createdAt?.toDate ? enq.createdAt.toDate().toLocaleDateString() : 'Just now'}</td>
        <td><strong>${enq.customerName || 'Anonymous'}</strong></td>
        <td><a href="tel:${phone}" style="color:var(--secondary);">${phone}</a></td>
        <td>${enq.laptopModel || '-'}</td>
        <td style="max-width:250px; font-size:0.82rem; color:var(--text-muted);">${enq.problemDescription || '-'}</td>
        <td><span class="stock-badge badge-available" style="position:static;">${enq.status || 'New'}</span></td>
        <td>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${cleanPhone ? `<a href="${waChat}" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding:4px 10px; font-size:0.75rem;">💬 Reply</a>` : ''}
            <button type="button" class="btn btn-outline btn-ai-draft-enq" data-enq-id="${enq.id}" style="padding:4px 9px; font-size:0.75rem; ${getAutoDraftForEnquiry(enq.id) ? 'border-color:#15803d; color:#15803d; font-weight:600;' : ''}">
              ${getAutoDraftForEnquiry(enq.id) ? '✅ AI Reply Ready' : '🤖 AI Draft'}
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');

  tbody.querySelectorAll('.btn-ai-draft-enq').forEach((btn) => {
    btn.addEventListener('click', () => {
      const enq = currentEnquiries.find((e) => e.id === btn.getAttribute('data-enq-id'));
      if (enq) aiDraftEnquiryReply(enq, currentInventory);
    });
  });
}

async function standardizeInventorySpecs(silent = false) {
  const formatRam = (val) => {
    const s = String(val || '').trim();
    if (!s) return s;
    if (/^\d+$/.test(s)) return `${s} GB`;
    if (/^\d+\s*gb$/i.test(s)) return s.replace(/\s*gb$/i, ' GB');
    return s;
  };
  const formatStorage = (val) => {
    const s = String(val || '').trim();
    if (!s) return s;
    if (/^\d+$/.test(s)) return `${s} GB SSD`;
    if (/^\d+\s*gb$/i.test(s)) return s.replace(/\s*gb$/i, ' GB SSD');
    return s;
  };

  const pendingPatches = [];
  for (const p of currentInventory) {
    if (!p.id || p.id.startsWith('temp-')) continue;
    const nextRam = formatRam(p.ram);
    const nextStorage = formatStorage(p.storage);
    if (nextRam !== p.ram || nextStorage !== p.storage) {
      pendingPatches.push({ id: p.id, title: p.title, ram: nextRam, storage: nextStorage });
    }
  }
  if (!pendingPatches.length) return 0;

  if (!silent && !confirm(`Standardize ${pendingPatches.length} product(s) in Firestore?`)) return 0;

  try {
    for (const patch of pendingPatches) {
      await updateDoc(doc(db, "products", patch.id), { ram: patch.ram, storage: patch.storage });
    }
    return pendingPatches.length;
  } catch {
    return 0;
  }
}

const LAPTOP_CONFIG_PRESETS = {
  'preset-i3-budget': {
    brand: 'Dell',
    processor: 'Intel Core i3-1005G1 (10th Gen)',
    ram: '8 GB DDR4',
    storage: '256 GB NVMe SSD',
    display: '15.6" FHD Anti-Glare',
    price: 17500,
    mrp: 45000,
    description: 'Clean Grade-A refurbished office & student laptop inspected at Campos Technologies, Panaji. Includes original charger and 3 months testing warranty.'
  },
  'preset-i5-pro': {
    brand: 'HP',
    processor: 'Intel Core i5-1145G7 (11th Gen)',
    ram: '16 GB DDR4',
    storage: '512 GB NVMe SSD',
    display: '14.0" FHD IPS Anti-Glare',
    price: 28500,
    mrp: 72000,
    description: 'Corporate-series ultrabook ideal for multitasking, coding, and business travel in Goa. Verified battery health with 3 months warranty at Alfran Plaza, Panaji.'
  },
  'preset-i5-12': {
    brand: 'Dell',
    processor: 'Intel Core i5-1235U (12th Gen)',
    ram: '16 GB DDR4',
    storage: '512 GB NVMe SSD',
    display: '14.0" FHD IPS Anti-Glare',
    price: 34500,
    mrp: 82000,
    description: 'Latest 12th Gen Intel business ultrabook in Grade A+ mint condition with backlit keyboard and USB-C fast charging. Available for Panaji store pickup & Goa delivery.'
  },
  'preset-tiny': {
    brand: 'Dell',
    processor: 'Intel Core i3-8100T / i5',
    ram: '8 GB DDR4',
    storage: '256 GB NVMe SSD',
    display: 'Desktop Tiny Mini PC (HDMI / DP)',
    price: 15500,
    mrp: 38000,
    description: 'Ultra-compact commercial Tiny Mini PC ideal for billing counters, offices, and home workstations in Goa. Low power consumption with original adapter & warranty.'
  },
  'preset-mac': {
    brand: 'Apple',
    processor: 'Apple Silicon M1 / M2',
    ram: '8 GB Unified Memory',
    storage: '256 GB NVMe SSD',
    display: '13.3" Retina Display',
    price: 48500,
    mrp: 99900,
    description: 'Genuine Apple MacBook Air with all-day battery life and pristine Retina display. Tested & certified at Campos Technologies, M.G. Road, Panaji.'
  }
};

function applyLaptopConfigPreset(presetKey) {
  const cfg = LAPTOP_CONFIG_PRESETS[presetKey];
  if (!cfg) return;
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el && val !== undefined) el.value = val;
  };
  if (!document.getElementById('add-title')?.value.trim()) {
    setVal('add-title', `${cfg.brand} ${cfg.processor.split('(')[0].trim()}`);
  }
  setVal('add-brand', cfg.brand);
  setVal('add-processor', cfg.processor);
  setVal('add-ram', cfg.ram);
  setVal('add-storage', cfg.storage);
  setVal('add-display', cfg.display);
  setVal('add-price', cfg.price);
  setVal('add-mrp', cfg.mrp);
  setVal('add-description', cfg.description);
  showToast('⚙️ Quick configuration applied!');
}
