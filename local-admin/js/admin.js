/**
 * CAMPOS TECHNOLOGIES - LOCAL TERMINAL ADMIN SCRIPT
 * Runs strictly on localhost (127.0.0.1:4321) with real-time Firestore sync + Local AI Backend.
 */

import {
  app,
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
  stopAutonomousLoop,
  autoProcessNewEnquiry,
  getAutoDraftForEnquiry
} from './ai-team.js';

import {
  getAuditorTrainerSectionHtml,
  setupAuditorTrainerPanel
} from './auditor-ui.js';

import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const auth = getAuth(app);
const PRODUCT_CATEGORIES = ['Laptops', 'Tiny PCs', 'Desktops', 'Printers', 'CCTV', 'Cameras', 'Accessories'];
const ENQUIRY_STATUSES = ['New', 'Contacted', 'Follow-up', 'Quotation Sent', 'Converted', 'Closed', 'Not Interested'];

let currentInventory = [];
let currentEnquiries = [];
let uploadedImages = [];
let editingProductId = null;
let initialEnquiryLoad = true;
let unsubProducts = null;
let unsubEnquiries = null;
const MAX_PRODUCT_PHOTOS = 10;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeIndianPhone(raw) {
  const s = String(raw || '').trim();
  const digits = s.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `+91${digits.slice(1)}`;
  if (s.startsWith('+') && digits) return `+${digits}`;
  return digits;
}

function whatsappDigits(raw) {
  return normalizeIndianPhone(raw).replace(/^\+/, '');
}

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

function stopRealTimeListeners() {
  if (unsubProducts) { unsubProducts(); unsubProducts = null; }
  if (unsubEnquiries) { unsubEnquiries(); unsubEnquiries = null; }
}

function renderAdminLoginScreen() {
  const mainPanel = document.getElementById('admin-main-panel');
  if (!mainPanel) return;
  mainPanel.innerHTML = `
    <div style="max-width: 440px; margin: 45px auto; background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 32px; box-shadow: var(--shadow-md);">
      <div style="text-align: center; margin-bottom: 22px;">
        <span style="display: inline-block; background: rgba(0, 153, 216, 0.1); color: var(--primary); font-weight: 700; font-size: 0.78rem; padding: 4px 12px; border-radius: 99px; margin-bottom: 10px;">
          🔐 Shared Firebase Auth (Web + Android App)
        </span>
        <h2 style="margin: 0 0 6px; font-size: 1.45rem; color: var(--text-main);">Campos Admin Sign-In</h2>
        <p style="margin: 0; font-size: 0.85rem; color: var(--text-muted);">
          Sign in with your authorized Firebase Admin account to manage live inventory, enquiries &amp; AI tools.
        </p>
      </div>
      <form id="admin-login-form">
        <div class="form-group">
          <label class="form-label" for="login-email">Admin Email *</label>
          <input type="email" id="login-email" class="form-control" value="campostechgoa@gmail.com" required autocomplete="username">
        </div>
        <div class="form-group">
          <label class="form-label" for="login-password">Password *</label>
          <input type="password" id="login-password" class="form-control" placeholder="Enter Firebase Admin password" required autocomplete="current-password">
        </div>
        <div id="admin-login-error" style="display: none; background: var(--danger-bg); color: var(--danger); font-size: 0.82rem; padding: 10px 12px; border-radius: var(--radius-sm); margin-bottom: 14px;"></div>
        <button type="submit" id="btn-admin-login" class="btn btn-primary" style="width: 100%; padding: 12px; font-weight: 700;">
          🔓 Sign In to Admin Panel
        </button>
        <button type="button" id="btn-admin-forgot" class="btn btn-outline" style="width: 100%; padding: 9px; margin-top: 10px; font-size: 0.82rem;">
          Send Password Reset Email
        </button>
      </form>
    </div>
  `;

  const errBox = document.getElementById('admin-login-error');
  document.getElementById('admin-login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email')?.value?.trim() || '';
    const pass = document.getElementById('login-password')?.value || '';
    const btn = document.getElementById('btn-admin-login');
    if (errBox) errBox.style.display = 'none';
    if (btn) { btn.disabled = true; btn.innerText = 'Signing in...'; }
    try {
      await signInWithEmailAndPassword(auth, email, pass);
      showToast('🟢 Signed in to Campos Firebase Admin!');
    } catch (err) {
      if (errBox) {
        errBox.innerText = err.message || 'Sign-in failed.';
        errBox.style.display = 'block';
      }
      if (btn) { btn.disabled = false; btn.innerText = '🔓 Sign In to Admin Panel'; }
    }
  });

  document.getElementById('btn-admin-forgot')?.addEventListener('click', async () => {
    const email = document.getElementById('login-email')?.value?.trim() || '';
    if (!email) return showToast('Enter admin email first.', 'info');
    try {
      await sendPasswordResetEmail(auth, email);
      showToast(`📧 Password reset link sent to ${email}`);
    } catch (err) {
      if (errBox) {
        errBox.innerText = err.message || 'Could not send reset email.';
        errBox.style.display = 'block';
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  await refreshServerConfig();

  const logoutBtn = document.getElementById('btn-admin-logout');
  const userBadge = document.getElementById('admin-auth-user');
  logoutBtn?.addEventListener('click', async () => {
    await signOut(auth);
    showToast('Logged out.');
  });

  onAuthStateChanged(auth, (user) => {
    stopRealTimeListeners();
    stopAutonomousLoop();

    if (!user) {
      if (logoutBtn) logoutBtn.style.display = 'none';
      if (userBadge) userBadge.style.display = 'none';
      renderAdminLoginScreen();
      return;
    }

    if (logoutBtn) logoutBtn.style.display = 'inline-flex';
    if (userBadge) {
      userBadge.innerText = `👤 ${user.email || 'Admin'}`;
      userBadge.style.display = 'inline-flex';
    }

    const mainPanel = document.getElementById('admin-main-panel');
    if (mainPanel) mainPanel.innerHTML = '';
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
      <button class="tab-btn" id="tab-btn-auditor">🔍 Pro Auditor &amp; 🎓 Train AI</button>
    </div>

    <div id="section-inventory">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; flex-wrap: wrap; gap: 10px;">
        <h3 style="font-size: 1.3rem; color: var(--text-main);">Live Products &amp; Stock (Synced with Android App)</h3>
        <button id="btn-seed-defaults" class="btn btn-outline" style="font-size: 0.8rem; padding: 8px 14px;">⚡ Sync Default Stock to Firestore</button>
      </div>
      <div class="table-responsive">
        <table class="admin-table">
          <thead><tr><th>Image</th><th>Product / Category</th><th>Brand</th><th>Processor / RAM / SSD</th><th>Selling Price</th><th>Status / Qty</th><th>Actions</th></tr></thead>
          <tbody id="admin-products-table-body"><tr><td colspan="7" style="text-align:center; padding:25px;">Connecting to Firestore...</td></tr></tbody>
        </table>
      </div>
    </div>

    <div id="section-add-laptop" style="display: none;">
      <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 30px; max-width: 750px;">
        <h3 id="add-form-title" style="font-size: 1.3rem; color: var(--text-main); margin: 0 0 14px;">Add New Product To Inventory</h3>
        <div style="background: #fffbeb; border: 1.5px solid #fbbf24; border-radius: var(--radius-md); padding: 14px; margin-bottom: 20px;">
          <label class="form-label" for="ai-raw-product-input" style="color: #92400e; margin-bottom: 6px; font-weight: 700;">✨ Tell AI Product Details (AI automatically fills SEO Title, Category, Brand, Specs, Price &amp; Description below)</label>
          <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: stretch;">
            <textarea id="ai-raw-product-input" class="form-control" rows="2" style="flex: 1; min-width: 240px; background: #fff; font-size: 0.88rem;" placeholder="e.g. Dell i3 10th gen 8gb ram 256gb ssd 15.6 inch rs 17500 fresh condition"></textarea>
            <button type="button" id="btn-ai-autofill" class="btn" style="background: #f39200; color: #fff; font-weight: 700; border: none; padding: 10px 18px; white-space: nowrap;">✨ AI Auto-Fill Form</button>
          </div>
        </div>
        <form id="add-laptop-form">
          <div style="display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 16px;">
            <div class="form-group"><label class="form-label" for="add-title">Product Model Name *</label><input type="text" id="add-title" class="form-control" required></div>
            <div class="form-group"><label class="form-label" for="add-category">Category *</label><select id="add-category" class="form-control" required>${PRODUCT_CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}</select></div>
            <div class="form-group"><label class="form-label" for="add-brand">Brand *</label><select id="add-brand" class="form-control" required><option value="Dell">Dell</option><option value="HP">HP</option><option value="Lenovo">Lenovo</option><option value="Apple">Apple</option><option value="Asus">Asus</option><option value="Acer">Acer</option><option value="CP PLUS">CP PLUS</option><option value="Hikvision">Hikvision</option><option value="Dahua">Dahua</option><option value="TP-Link">TP-Link</option><option value="DJI">DJI</option><option value="GoPro">GoPro</option><option value="Sony">Sony</option><option value="Epson">Epson</option><option value="Canon">Canon</option><option value="Brother">Brother</option><option value="MSI">MSI</option><option value="Samsung">Samsung</option><option value="Logitech">Logitech</option><option value="Other">Other</option></select></div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group"><label id="lbl-add-processor" class="form-label" for="add-processor">Processor (CPU) / Key Spec</label><input type="text" id="add-processor" class="form-control"></div>
            <div class="form-group"><label id="lbl-add-ram" class="form-label" for="add-ram">RAM Memory</label><input type="text" id="add-ram" class="form-control"></div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group"><label id="lbl-add-storage" class="form-label" for="add-storage">Storage SSD/HDD</label><input type="text" id="add-storage" class="form-control"></div>
            <div class="form-group"><label id="lbl-add-display" class="form-label" for="add-display">Display Size &amp; Type</label><input type="text" id="add-display" class="form-control"></div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr 0.8fr 1fr; gap: 16px;">
            <div class="form-group"><label class="form-label" for="add-price">Selling Price (₹) *</label><input type="number" id="add-price" class="form-control" required></div>
            <div class="form-group"><label class="form-label" for="add-mrp">Original MRP (₹)</label><input type="number" id="add-mrp" class="form-control"></div>
            <div class="form-group"><label class="form-label" for="add-stock-qty">Stock Qty</label><input type="number" id="add-stock-qty" class="form-control" min="0" value="1"></div>
            <div class="form-group"><label class="form-label" for="add-status">Stock Availability</label><select id="add-status" class="form-control"><option value="available">Available (In Stock)</option><option value="sold">Sold Out</option></select></div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group"><label class="form-label" for="add-condition">Condition / Grade</label><input type="text" id="add-condition" class="form-control" value="Grade A+ Refurbished"></div>
            <div class="form-group"><label class="form-label" for="add-warranty">Warranty Terms</label><input type="text" id="add-warranty" class="form-control" value="6 Months Replacement Warranty / 1 Month Testing Warranty"></div>
          </div>
          <div class="form-group">
            <label class="form-label">Product Photos (Max 10) *</label>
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
    ${getAuditorTrainerSectionHtml()}
  `;

  setupTabs();
  setupAiTeamPanel(
    () => ({ inventory: currentInventory, enquiries: currentEnquiries }),
    { onAutoStandardizeInventory: standardizeInventorySpecs }
  );
  setupAuditorTrainerPanel(() => ({ inventory: currentInventory, enquiries: currentEnquiries }));
  document.getElementById('btn-ai-autofill')?.addEventListener('click', aiAutoFillLaptopForm);
  document.getElementById('ai-reply-close')?.addEventListener('click', () => {
    const box = document.getElementById('ai-reply-preview-box');
    if (box) box.style.display = 'none';
  });
  document.getElementById('add-laptop-form')?.addEventListener('submit', handleAddLaptop);
  document.getElementById('btn-seed-defaults')?.addEventListener('click', seedDefaultProducts);
  setupPhotoUpload();
  document.getElementById('add-category')?.addEventListener('change', (e) => updateProductSpecLabels(e.target.value));
  document.getElementById('btn-cancel-edit')?.addEventListener('click', () => {
    resetFormToAddMode();
    switchAdminTab('products');
  });
}

function updateProductSpecLabels(category) {
  const presets = {
    CCTV: [
      ['Camera Sensor & Resolution', 'e.g. 2.4MP PS CMOS Full HD (1920x1080)'],
      ['Lens & Night Vision', 'e.g. 3.6mm Fixed Lens • 30m Smart IR'],
      ['Video Output / Channels', 'e.g. CVI / TVI / AHD / CVBS (or 4/8 Ch)'],
      ['Model No. & Mount / Power', 'e.g. CP-URC-DC24PL3C • Dome 12V DC']
    ],
    Printers: [
      ['Printer Type & Technology', 'e.g. Color InkTank / Mono Laser'],
      ['Functions & Print Speed', 'e.g. Print, Scan, Copy • 20 ppm'],
      ['Connectivity', 'e.g. USB 2.0, Wi-Fi, Ethernet'],
      ['Model No. & Paper Size', 'e.g. Epson L3250 • A4 / Legal']
    ],
    Cameras: [
      ['Sensor & Photo Resolution', 'e.g. 1/1.3-inch CMOS • 10MP RAW/JPEG'],
      ['Lens, Aperture & Stabilization', 'e.g. 155° Wide f/2.8 • RockSteady 3.0+'],
      ['Max Video & Frame Rates', 'e.g. 4K/120fps • 10-bit D-Log M'],
      ['Displays, Audio & Mounting', 'e.g. Dual Touchscreens • Magnetic Mount']
    ],
    Accessories: [
      ['Model / Key Specification', 'e.g. 65W Type-C / NVMe Gen4'],
      ['Compatibility', 'e.g. Dell / HP / Lenovo / Universal'],
      ['Capacity / Output', 'e.g. 19.5V 3.34A / 512 GB'],
      ['Build / Connector Type', 'e.g. Original OEM • 4.5mm Pin']
    ]
  };
  const cfg = presets[category] || [
    ['Processor (CPU) / Key Spec', 'e.g. Intel Core i5-1135G7 (11th Gen)'],
    ['RAM Memory', 'e.g. 16 GB DDR4'],
    ['Storage SSD/HDD', 'e.g. 256 GB NVMe SSD'],
    ['Display Size & Type', 'e.g. 14" FHD IPS Anti-Glare']
  ];
  const ids = ['processor', 'ram', 'storage', 'display'];
  ids.forEach((field, i) => {
    const lbl = document.getElementById(`lbl-add-${field}`);
    const inp = document.getElementById(`add-${field}`);
    if (lbl) lbl.innerText = cfg[i][0];
    if (inp) inp.placeholder = cfg[i][1];
  });
}

function switchAdminTab(tab) {
  const map = {
    products: ['tab-btn-products', 'section-inventory'],
    add: ['tab-btn-add', 'section-add-laptop'],
    enquiries: ['tab-btn-enquiries', 'section-enquiries'],
    'ai-team': ['tab-btn-ai-team', 'section-ai-team'],
    auditor: ['tab-btn-auditor', 'section-auditor-trainer']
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
  const catEl = document.getElementById('add-category');
  const qtyEl = document.getElementById('add-stock-qty');
  if (catEl) catEl.value = 'Laptops';
  updateProductSpecLabels('Laptops');
  if (qtyEl) qtyEl.value = 1;
  const rawAiInput = document.getElementById('ai-raw-product-input');
  if (rawAiInput) rawAiInput.value = '';
  resetPhotoUploadUI();
  const h = document.getElementById('add-form-title');
  const s = document.getElementById('btn-submit-laptop');
  const c = document.getElementById('btn-cancel-edit');
  const t = document.getElementById('tab-btn-add');
  if (h) h.innerText = 'Add New Product To Inventory';
  if (s) s.innerText = 'Save & Add Live To Website';
  if (c) c.style.display = 'none';
  if (t) t.innerText = '➕ Add New Laptop';
}

function setupTabs() {
  document.getElementById('tab-btn-products')?.addEventListener('click', () => { resetFormToAddMode(); switchAdminTab('products'); });
  document.getElementById('tab-btn-add')?.addEventListener('click', () => { resetFormToAddMode(); switchAdminTab('add'); });
  document.getElementById('tab-btn-enquiries')?.addEventListener('click', () => { resetFormToAddMode(); switchAdminTab('enquiries'); });
  document.getElementById('tab-btn-ai-team')?.addEventListener('click', () => { resetFormToAddMode(); switchAdminTab('ai-team'); });
  document.getElementById('tab-btn-auditor')?.addEventListener('click', () => { resetFormToAddMode(); switchAdminTab('auditor'); });
}

function startRealTimeListeners() {
  initialEnquiryLoad = true;

  unsubProducts = onSnapshot(collection(db, "products"), (snapshot) => {
    currentInventory = [];
    if (!snapshot.empty) {
      snapshot.forEach(d => currentInventory.push({ id: d.id, ...d.data() }));
      currentInventory.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    } else {
      currentInventory = [...DEFAULT_LAPTOPS];
    }
    updateStats();
    renderProductsTable();
  }, (err) => {
    showToast(`Products sync error: ${err.message}`, 'info');
  });

  unsubEnquiries = onSnapshot(collection(db, "enquiries"), (snapshot) => {
    currentEnquiries = [];
    snapshot.forEach(d => currentEnquiries.push({ id: d.id, ...d.data() }));
    currentEnquiries.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const statEl = document.getElementById('stat-total-enquiries');
    if (statEl) statEl.innerText = currentEnquiries.length;
    renderEnquiriesTable();

    if (!initialEnquiryLoad) {
      const addedNew = snapshot.docChanges()
        .filter((ch) => ch.type === 'added')
        .map((ch) => ({ id: ch.doc.id, ...ch.doc.data() }))
        .filter((e) => String(e.status || 'New').toLowerCase() === 'new');

      if (addedNew.length > 0) {
        playNotificationChime();
        showToast("🔔 New Customer Enquiry / Booking Received!", "info");
        for (const lead of addedNew) {
          autoProcessNewEnquiry(lead, currentInventory, () => renderEnquiriesTable());
          fetch('/api/fcm/notify-enquiry', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enquiryId: lead.id, enquiry: lead })
          }).catch(() => {});
        }
      }
    }
    initialEnquiryLoad = false;
  }, (err) => {
    showToast(`Enquiries sync error: ${err.message}`, 'info');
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
    const photos = Array.isArray(item.images) ? item.images.filter(s => typeof s === 'string' && s.trim()) : [];
    const cover = photos[0] || item.image || 'https://via.placeholder.com/80';
    const photoCount = photos.length > 0 ? photos.length : (item.image ? 1 : 0);
    const cat = item.category || 'Laptops';
    const qty = Number.isFinite(Number(item.stockQty)) ? Number(item.stockQty) : 1;
    return `
      <tr>
        <td><div style="position:relative; width:54px; height:42px;"><img src="${escapeHtml(cover)}" alt="" style="width:100%; height:100%; object-fit:cover; border-radius:6px; border:1px solid var(--border);">${photoCount > 1 ? `<span style="position:absolute; bottom:-4px; right:-4px; background:var(--primary); color:#fff; font-size:0.62rem; font-weight:700; padding:1px 5px; border-radius:99px;">+${photoCount - 1}</span>` : ''}</div></td>
        <td><strong>${escapeHtml(item.title)}</strong><div style="font-size:0.72rem; color:var(--text-sub);">${escapeHtml(cat)}</div></td>
        <td><span class="brand-badge" style="position:static;">${escapeHtml(item.brand || 'Other')}</span></td>
        <td style="font-size:0.8rem; color:var(--text-sub);">${escapeHtml(item.processor || '-')} | ${escapeHtml(item.ram || '-')} | ${escapeHtml(item.storage || '-')}</td>
        <td><strong>${formatINR(Number(item.price) || 0)}</strong></td>
        <td><span class="stock-badge ${isAvail ? 'badge-available' : 'badge-sold'}" style="position:static;">${isAvail ? `Available (${qty})` : 'Sold Out'}</span></td>
        <td>
          <button class="btn btn-primary" onclick="window.startEditProduct('${escapeHtml(item.id)}')" style="padding:4px 10px; font-size:0.75rem; margin-right:6px;">✏️ Edit</button>
          <button class="btn btn-outline" onclick="window.toggleProductStatus('${escapeHtml(item.id)}', '${escapeHtml(item.status)}')" style="padding:4px 8px; font-size:0.75rem; margin-right:6px;">${isAvail ? 'Mark Sold' : 'Mark Available'}</button>
          <button class="btn btn-outline" onclick="window.deleteProduct('${escapeHtml(item.id)}')" style="padding:4px 8px; font-size:0.75rem; color:var(--danger); border-color:rgba(239,68,68,0.3);">Delete</button>
        </td>
      </tr>`;
  }).join('');
}

window.toggleProductStatus = async function(id, currentStatus) {
  try {
    const newStatus = currentStatus === 'available' ? 'sold' : 'available';
    await updateDoc(doc(db, "products", id), { status: newStatus, updatedAt: serverTimestamp() });
    showToast(`Stock updated to ${newStatus.toUpperCase()}`);
  } catch (err) {
    showToast(`Update failed: ${err.message}`, 'info');
  }
};

window.deleteProduct = async function(id) {
  if (!confirm("Remove this product?")) return;
  try {
    await deleteDoc(doc(db, "products", id));
    showToast("Product deleted");
  } catch (err) {
    showToast(`Delete failed: ${err.message}`, 'info');
  }
};

window.startEditProduct = function(id) {
  const item = currentInventory.find(p => p.id === id);
  if (!item) return;
  editingProductId = id;
  switchAdminTab('add');
  document.getElementById('add-title').value = item.title || '';
  const resolvedCat = PRODUCT_CATEGORIES.includes(item.category) ? item.category : 'Laptops';
  document.getElementById('add-category').value = resolvedCat;
  updateProductSpecLabels(resolvedCat);
  const brandSel = document.getElementById('add-brand');
  const brandVal = item.brand || 'Dell';
  if (brandSel && ![...brandSel.options].some(o => o.value === brandVal)) {
    brandSel.add(new Option(brandVal, brandVal));
  }
  if (brandSel) brandSel.value = brandVal;
  document.getElementById('add-processor').value = item.processor || '';
  document.getElementById('add-ram').value = item.ram || '';
  document.getElementById('add-storage').value = item.storage || '';
  document.getElementById('add-display').value = item.display || '';
  document.getElementById('add-price').value = item.price || '';
  document.getElementById('add-mrp').value = item.mrp || '';
  document.getElementById('add-stock-qty').value = Number.isFinite(Number(item.stockQty)) ? Number(item.stockQty) : 1;
  document.getElementById('add-status').value = item.status || 'available';
  document.getElementById('add-condition').value = item.condition || '';
  document.getElementById('add-warranty').value = item.warranty || '';
  document.getElementById('add-description').value = item.description || '';
  resetPhotoUploadUI();
  uploadedImages = Array.isArray(item.images) && item.images.length
    ? item.images.filter(s => typeof s === 'string' && s.trim())
    : (item.image ? [item.image] : []);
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
  const category = document.getElementById('add-category').value || 'Laptops';
  const brand = document.getElementById('add-brand').value;
  const processor = document.getElementById('add-processor').value.trim();
  const ram = document.getElementById('add-ram').value.trim();
  const storage = document.getElementById('add-storage').value.trim();
  const display = document.getElementById('add-display').value.trim();
  const price = Number(document.getElementById('add-price').value);
  const mrp = Number(document.getElementById('add-mrp').value) || (price * 2);
  const stockQtyRaw = Number(document.getElementById('add-stock-qty').value);
  const stockQty = Number.isFinite(stockQtyRaw) && stockQtyRaw >= 0 ? Math.floor(stockQtyRaw) : 1;
  const status = document.getElementById('add-status').value;
  const condition = document.getElementById('add-condition').value.trim();
  const warranty = document.getElementById('add-warranty').value.trim();
  const imageInputVal = document.getElementById('add-image').value.trim();
  const finalImages = [...uploadedImages];
  if (imageInputVal && !finalImages.includes(imageInputVal) && finalImages.length < MAX_PRODUCT_PHOTOS) finalImages.push(imageInputVal);
  if (!finalImages.length) finalImages.push('https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600&auto=format&fit=crop&q=80');

  const productData = {
    title, category, brand, processor, ram, storage, display,
    price, mrp, stockQty, status, condition, warranty,
    image: finalImages[0], images: finalImages,
    description: document.getElementById('add-description').value.trim()
  };

  try {
    if (editingProductId) {
      await updateDoc(doc(db, "products", editingProductId), { ...productData, updatedAt: serverTimestamp() });
      showToast("✅ Product updated live!");
    } else {
      await addDoc(collection(db, "products"), { ...productData, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      showToast("✅ Product added live & synced to Android!");
    }
    resetFormToAddMode();
    switchAdminTab('products');
  } catch (err) {
    showToast(`Save failed: ${err.message}`, 'info');
  }
}

async function seedDefaultProducts() {
  if (!confirm("Upload standard certified laptops into Firestore?")) return;
  try {
    for (const lap of DEFAULT_LAPTOPS) {
      const { id, ...data } = lap;
      await addDoc(collection(db, "products"), {
        ...data,
        category: data.category || 'Laptops',
        stockQty: data.stockQty ?? 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    showToast("Default laptops synced!");
  } catch (err) {
    showToast(`Seed failed: ${err.message}`, 'info');
  }
}

function getStatusBadgeStyle(status) {
  const s = String(status || 'New');
  if (s === 'New') return 'background:#fff7ed; color:#c2410c; border:1px solid #fdba74;';
  if (s === 'Converted') return 'background:#dcfce7; color:#15803d; border:1px solid #86efac;';
  if (s === 'Closed' || s === 'Not Interested') return 'background:#f1f5f9; color:#475569; border:1px solid #cbd5e1;';
  return 'background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc;';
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
    const waDigits = whatsappDigits(phone);
    const telHref = normalizeIndianPhone(phone) || phone;
    const waChat = `https://wa.me/${waDigits}?text=Hello%20${encodeURIComponent(enq.customerName || '')},%20regarding%20your%20enquiry%20at%20Campos%20Technologies...`;
    const status = enq.status || 'New';
    const metaExtras = [
      enq.type ? `<span style="font-weight:600; color:var(--primary);">${escapeHtml(enq.type)}</span>` : '',
      enq.location ? `📍 ${escapeHtml(enq.location)}` : '',
      enq.email ? `✉️ ${escapeHtml(enq.email)}` : ''
    ].filter(Boolean).join(' • ');
    const notesLine = enq.adminNotes
      ? `<div style="margin-top:4px; font-size:0.75rem; color:#0369a1; background:#f0f9ff; padding:3px 6px; border-radius:4px;">📝 ${escapeHtml(enq.adminNotes)}</div>`
      : '';

    return `
      <tr>
        <td style="font-size:0.78rem; color:var(--text-sub);">${enq.createdAt?.toDate ? enq.createdAt.toDate().toLocaleDateString() : 'Just now'}</td>
        <td>
          <strong>${escapeHtml(enq.customerName || 'Anonymous')}</strong>
          ${metaExtras ? `<div style="font-size:0.72rem; color:var(--text-sub); margin-top:2px;">${metaExtras}</div>` : ''}
        </td>
        <td><a href="tel:${escapeHtml(telHref)}" style="color:var(--secondary);">${escapeHtml(phone)}</a></td>
        <td>${escapeHtml(enq.laptopModel || '-')}</td>
        <td style="max-width:250px; font-size:0.82rem; color:var(--text-muted);">${escapeHtml(enq.problemDescription || '-')}${notesLine}</td>
        <td>
          <select class="enq-status-select" data-enq-id="${escapeHtml(enq.id)}" style="font-size:0.74rem; font-weight:700; padding:4px 8px; border-radius:99px; cursor:pointer; ${getStatusBadgeStyle(status)}">
            ${ENQUIRY_STATUSES.map(st => `<option value="${st}" ${st === status ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </td>
        <td>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${waDigits ? `<a href="${waChat}" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding:4px 10px; font-size:0.75rem;">💬 Reply</a>` : ''}
            <button type="button" class="btn btn-outline btn-ai-draft-enq" data-enq-id="${escapeHtml(enq.id)}" style="padding:4px 9px; font-size:0.75rem; ${getAutoDraftForEnquiry(enq.id) ? 'border-color:#15803d; color:#15803d; font-weight:600;' : ''}">
              ${getAutoDraftForEnquiry(enq.id) ? '✅ AI Reply Ready' : '🤖 AI Draft'}
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');

  tbody.querySelectorAll('.enq-status-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const id = sel.getAttribute('data-enq-id');
      const nextStatus = sel.value;
      try {
        await updateDoc(doc(db, "enquiries", id), { status: nextStatus, updatedAt: serverTimestamp() });
        showToast(`Status updated to ${nextStatus}`);
      } catch (err) {
        showToast(`Status update failed: ${err.message}`, 'info');
      }
    });
  });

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
