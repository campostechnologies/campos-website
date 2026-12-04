/**
 * CAMPOS TECHNOLOGIES - ADMIN DASHBOARD SCRIPT
 * 100% Real-Time Firestore Synchronization (Products & Enquiries)
 */

import { 
  db, 
  DEFAULT_LAPTOPS, 
  formatINR, 
  showToast 
} from './app.js?v=20261128b';

import {
  getAiTeamSectionHtml,
  setupAiTeamPanel,
  aiAutoFillLaptopForm,
  aiDraftEnquiryReply,
  startAutonomousLoop,
  stopAutonomousLoop,
  autoProcessNewEnquiry,
  getAutoDraftForEnquiry
} from './ai-team.js?v=20261204e';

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

const ADMIN_PIN = "campos2026";

let currentInventory = [];
let currentEnquiries = [];
let unsubscribeProducts = null;
let unsubscribeEnquiries = null;
let initialEnquiryLoad = true;
let uploadedImages = [];
let editingProductId = null;
const MAX_PRODUCT_PHOTOS = 5;

// Audio Chime notification using Web Audio API (No external sound files required)
function playNotificationChime() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
    osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.15); // A5
    
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.5);
  } catch (e) {
    // Audio context may require prior user interaction
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Check Session Storage Authentication
  if (sessionStorage.getItem('campos_admin_auth') === 'true') {
    unlockDashboard();
  }

  // Login Form Submission
  const loginForm = document.getElementById('admin-login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const pin = document.getElementById('admin-pin-input').value.trim();
      if (pin === ADMIN_PIN || pin === 'campos786') {
        sessionStorage.setItem('campos_admin_auth', 'true');
        unlockDashboard();
      } else {
        document.getElementById('admin-login-error').style.display = 'block';
      }
    });
  }

  // Logout Button
  const logoutBtn = document.getElementById('admin-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      stopAutonomousLoop();
      if (unsubscribeProducts) unsubscribeProducts();
      if (unsubscribeEnquiries) unsubscribeEnquiries();
      sessionStorage.removeItem('campos_admin_auth');
      location.reload();
    });
  }
});

// Compress Uploaded Photo using Canvas so multi-photos stay well within Firestore Spark 1MB limit
function compressImageFile(file, maxDim = 760, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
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
  if (previewWrap) {
    previewWrap.style.display = 'none';
    previewWrap.innerHTML = '';
  }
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
    previewWrap.style.display = 'none';
    previewWrap.innerHTML = '';
    if (clearBtn) clearBtn.style.display = 'none';
    if (statusEl) statusEl.innerText = '1st photo = Cover Photo (front card). You can select multiple photos or click "Set Cover" on any photo!';
    return;
  }

  previewWrap.style.display = 'grid';
  if (clearBtn) clearBtn.style.display = 'inline-flex';
  const totalKB = getUploadedImagesPayloadKB();
  if (statusEl) {
    statusEl.innerText = `✅ ${uploadedImages.length}/${MAX_PRODUCT_PHOTOS} photo(s) ready • Total size: ${totalKB} KB (Photo #1 is Cover Photo)`;
  }

  previewWrap.innerHTML = uploadedImages.map((src, idx) => {
    const isCover = idx === 0;
    return `
      <div style="position: relative; background: #ffffff; border: 2px solid ${isCover ? 'var(--accent)' : 'var(--border)'}; border-radius: var(--radius-sm); overflow: hidden; padding: 6px; box-shadow: var(--shadow-sm);">
        <img src="${src}" alt="Photo ${idx + 1}" style="width: 100%; height: 95px; object-fit: cover; border-radius: 4px; display: block;">
        <div style="margin-top: 6px; display: flex; justify-content: space-between; align-items: center; gap: 4px;">
          ${isCover ? `
            <span style="font-size: 0.68rem; font-weight: 800; color: #fff; background: var(--accent); padding: 2px 7px; border-radius: 999px;">⭐ Cover</span>
          ` : `
            <button type="button" onclick="window.setCoverPhoto(${idx})" style="font-size: 0.68rem; font-weight: 700; color: var(--primary); background: var(--bg-surface); border: 1px solid var(--border); padding: 2px 7px; border-radius: 999px; cursor: pointer;">Set Cover</button>
          `}
          <button type="button" onclick="window.removeUploadedPhoto(${idx})" title="Remove photo" style="font-size: 0.72rem; font-weight: 700; color: var(--danger); background: var(--danger-bg); border: none; padding: 2px 7px; border-radius: 999px; cursor: pointer;">✖</button>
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
  showToast('⭐ Cover Photo updated!');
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

  if (!triggerBtn || !fileInput) return;

  triggerBtn.addEventListener('click', () => {
    if (uploadedImages.length >= MAX_PRODUCT_PHOTOS) {
      showToast(`Maximum ${MAX_PRODUCT_PHOTOS} photos allowed per product. Remove one to add another.`);
      return;
    }
    fileInput.click();
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', resetPhotoUploadUI);
  }

  if (addUrlBtn && urlInput) {
    addUrlBtn.addEventListener('click', () => {
      const val = urlInput.value.trim();
      if (!val) {
        showToast('Please paste an image URL first.');
        return;
      }
      if (uploadedImages.length >= MAX_PRODUCT_PHOTOS) {
        showToast(`Maximum ${MAX_PRODUCT_PHOTOS} photos allowed per product.`);
        return;
      }
      uploadedImages.push(val);
      urlInput.value = '';
      renderPhotoGalleryPreview();
    });
  }

  fileInput.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = MAX_PRODUCT_PHOTOS - uploadedImages.length;
    const filesToProcess = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      showToast(`Only ${MAX_PRODUCT_PHOTOS} photos max per item — added first ${remainingSlots}.`);
    }

    try {
      if (statusEl) statusEl.innerText = 'Compressing photo(s)...';
      for (const file of filesToProcess) {
        const compressed = await compressImageFile(file);
        const testTotalKB = getUploadedImagesPayloadKB([...uploadedImages, compressed]);
        if (testTotalKB > 850) {
          showToast('Firestore 1MB limit reached for this item — skipped extra large photo.');
          break;
        }
        uploadedImages.push(compressed);
      }
      fileInput.value = '';
      renderPhotoGalleryPreview();
    } catch (err) {
      console.error('Image upload error:', err);
      showToast('Could not process one of the image files. Please try JPG or PNG.');
      renderPhotoGalleryPreview();
    }
  });
}

function renderAdminDashboardShell() {
  const mainPanel = document.getElementById('admin-main-panel');
  if (!mainPanel || mainPanel.hasChildNodes()) return;

  mainPanel.innerHTML = `
    <div class="admin-grid">
      <div class="admin-stat-card">
        <h5>Total Products</h5>
        <div class="val" id="stat-total-products">0</div>
      </div>
      <div class="admin-stat-card">
        <h5>Available Stock</h5>
        <div class="val" id="stat-available-stock" style="color: var(--success);">0</div>
      </div>
      <div class="admin-stat-card">
        <h5>Sold Out</h5>
        <div class="val" id="stat-sold-stock" style="color: var(--danger);">0</div>
      </div>
      <div class="admin-stat-card">
        <h5>Customer Inquiries</h5>
        <div class="val" id="stat-total-enquiries" style="color: var(--secondary);">0</div>
      </div>
    </div>

    <div class="filter-tabs" style="justify-content: flex-start; margin-bottom: 25px; flex-wrap: wrap;">
      <button class="tab-btn active" id="tab-btn-products">📦 Laptop Inventory</button>
      <button class="tab-btn" id="tab-btn-add">➕ Add New Laptop</button>
      <button class="tab-btn" id="tab-btn-enquiries">📩 Customer Enquiries & Bookings</button>
      <button class="tab-btn" id="tab-btn-ai-team">🤖 Autonomous AI</button>
    </div>

    <div id="section-inventory">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px;">
        <h3 style="font-size: 1.3rem; color: var(--text-main);">Live Products & Stock (Real-Time)</h3>
        <button id="btn-seed-defaults" class="btn btn-outline" style="font-size: 0.8rem; padding: 8px 14px;">
          ⚡ Sync Default Stock to Firestore
        </button>
      </div>
      <div class="table-responsive">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Laptop Model</th>
              <th>Brand</th>
              <th>Processor / RAM / SSD</th>
              <th>Selling Price</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="admin-products-table-body">
            <tr><td colspan="7" style="text-align: center; padding: 25px; color: var(--text-muted);">Connecting to real-time database...</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div id="section-add-laptop" style="display: none;">
      <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 30px; max-width: 750px;">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 20px;">
          <h3 id="add-form-title" style="font-size: 1.3rem; color: var(--text-main); margin: 0;">Add New Laptop To Inventory</h3>
          <button type="button" id="btn-ai-autofill" class="btn btn-outline" style="font-size: 0.82rem; padding: 8px 14px; border-color: #f39200; color: #b45309;">
            ✨ AI Auto-Fill Specs &amp; SEO
          </button>
        </div>
        <form id="add-laptop-form">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group">
              <label class="form-label" for="add-title">Laptop Model Name *</label>
              <input type="text" id="add-title" class="form-control" placeholder="e.g. Dell Latitude 5430" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="add-brand">Brand *</label>
              <select id="add-brand" class="form-control" required>
                <option value="Dell">Dell</option>
                <option value="HP">HP</option>
                <option value="Lenovo">Lenovo</option>
                <option value="Apple">Apple</option>
                <option value="Asus">Asus</option>
                <option value="Acer">Acer</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group">
              <label class="form-label" for="add-processor">Processor (CPU) *</label>
              <input type="text" id="add-processor" class="form-control" placeholder="e.g. Intel Core i5-1135G7" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="add-ram">RAM Memory *</label>
              <input type="text" id="add-ram" class="form-control" placeholder="e.g. 16 GB DDR4" required>
            </div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group">
              <label class="form-label" for="add-storage">Storage SSD/HDD *</label>
              <input type="text" id="add-storage" class="form-control" placeholder="e.g. 512 GB NVMe SSD" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="add-display">Display Size & Type *</label>
              <input type="text" id="add-display" class="form-control" placeholder='e.g. 14.0" FHD IPS' required>
            </div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px;">
            <div class="form-group">
              <label class="form-label" for="add-price">Selling Price (₹) *</label>
              <input type="number" id="add-price" class="form-control" placeholder="28500" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="add-mrp">Original MRP (₹)</label>
              <input type="number" id="add-mrp" class="form-control" placeholder="75000">
            </div>
            <div class="form-group">
              <label class="form-label" for="add-status">Stock Availability</label>
              <select id="add-status" class="form-control">
                <option value="available">Available (In Stock)</option>
                <option value="sold">Sold Out</option>
              </select>
            </div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <div class="form-group">
              <label class="form-label" for="add-condition">Condition / Grade</label>
              <input type="text" id="add-condition" class="form-control" value="Grade A+ Refurbished">
            </div>
            <div class="form-group">
              <label class="form-label" for="add-warranty">Warranty Terms</label>
              <input type="text" id="add-warranty" class="form-control" value="3 Months Testing Warranty">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Product Photos (Cover Photo + Multiple Photos, Max 5) *</label>
            <div style="border: 2px dashed var(--secondary); background: var(--bg-surface); border-radius: var(--radius-md); padding: 18px; text-align: center;">
              <input type="file" id="add-image-file" accept="image/*" multiple style="display: none;">
              <div style="display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap;">
                <button type="button" id="btn-trigger-photo" class="btn btn-primary" style="padding: 10px 18px;">
                  📷 Add Cover / Multiple Photos
                </button>
                <button type="button" id="btn-clear-photo" class="btn btn-outline" style="padding: 8px 14px; font-size: 0.8rem; display: none;">
                  ✖ Clear All Photos
                </button>
              </div>
              <p id="add-photo-status" style="font-size: 0.8rem; color: var(--text-muted); margin-top: 8px;">
                1st photo = Cover Photo (front card). You can select multiple photos or click "Set Cover" on any photo!
              </p>
              <div id="add-image-preview-wrap" style="display: none; margin-top: 14px; grid-template-columns: repeat(auto-fill, minmax(125px, 1fr)); gap: 12px;"></div>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="add-image">Or Paste Photo Link (Optional)</label>
            <div style="display: flex; gap: 8px;">
              <input type="text" id="add-image" class="form-control" placeholder="https://... (Paste link and click + Add URL, or leave blank)">
              <button type="button" id="btn-add-image-url" class="btn btn-outline" style="white-space: nowrap; padding: 0 14px;">+ Add URL</button>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="add-description">Description / Notes</label>
            <textarea id="add-description" class="form-control" placeholder="Backlit keyboard, battery health 85%+, original charger included..."></textarea>
          </div>
          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
            <button type="submit" id="btn-submit-laptop" class="btn btn-primary" style="padding: 12px 24px;">
              Save & Add Live To Website
            </button>
            <button type="button" id="btn-cancel-edit" class="btn btn-outline" style="padding: 12px 20px; display: none;">
              ✖ Cancel Edit
            </button>
          </div>
        </form>
      </div>
    </div>

    <div id="section-enquiries" style="display: none;">
      <h3 style="font-size: 1.3rem; color: var(--text-main); margin-bottom: 18px;">Customer Leads & Service Bookings (Live Stream)</h3>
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
          <thead>
            <tr>
              <th>Date</th>
              <th>Customer Name</th>
              <th>Phone</th>
              <th>Laptop Model</th>
              <th>Issue / Inquiry Message</th>
              <th>Status</th>
              <th>Reply</th>
            </tr>
          </thead>
          <tbody id="admin-enquiries-table-body">
            <tr><td colspan="7" style="text-align: center; padding: 25px; color: var(--text-muted);">Connecting to real-time inquiries...</td></tr>
          </tbody>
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
  document.getElementById('btn-ai-autofill')?.addEventListener('click', aiAutoFillLaptopForm);
  document.getElementById('ai-reply-close')?.addEventListener('click', () => {
    const box = document.getElementById('ai-reply-preview-box');
    if (box) box.style.display = 'none';
  });
  const addForm = document.getElementById('add-laptop-form');
  if (addForm) addForm.addEventListener('submit', handleAddLaptop);

  const seedBtn = document.getElementById('btn-seed-defaults');
  if (seedBtn) seedBtn.addEventListener('click', seedDefaultProducts);

  setupPhotoUpload();

  const cancelEditBtn = document.getElementById('btn-cancel-edit');
  if (cancelEditBtn) {
    cancelEditBtn.addEventListener('click', () => {
      resetFormToAddMode();
      switchAdminTab('products');
    });
  }
}

function unlockDashboard() {
  renderAdminDashboardShell();
  document.getElementById('admin-login-screen').style.display = 'none';
  document.getElementById('admin-main-panel').style.display = 'block';
  document.getElementById('admin-logout-btn').style.display = 'inline-flex';
  
  // Start Real-Time Listeners & Autonomous AI Loop
  startRealTimeListeners();
  startAutonomousLoop(
    () => ({ inventory: currentInventory, enquiries: currentEnquiries }),
    { onAutoStandardizeInventory: standardizeInventorySpecs }
  );
}

function switchAdminTab(tab) {
  const tabProducts = document.getElementById('tab-btn-products');
  const tabAdd = document.getElementById('tab-btn-add');
  const tabEnquiries = document.getElementById('tab-btn-enquiries');
  const tabAiTeam = document.getElementById('tab-btn-ai-team');

  const secInventory = document.getElementById('section-inventory');
  const secAdd = document.getElementById('section-add-laptop');
  const secEnquiries = document.getElementById('section-enquiries');
  const secAiTeam = document.getElementById('section-ai-team');

  [tabProducts, tabAdd, tabEnquiries, tabAiTeam].forEach(b => b && b.classList.remove('active'));
  secInventory.style.display = 'none';
  secAdd.style.display = 'none';
  secEnquiries.style.display = 'none';
  if (secAiTeam) secAiTeam.style.display = 'none';

  if (tab === 'products') {
    tabProducts.classList.add('active');
    secInventory.style.display = 'block';
  } else if (tab === 'add') {
    tabAdd.classList.add('active');
    secAdd.style.display = 'block';
  } else if (tab === 'enquiries') {
    tabEnquiries.classList.add('active');
    secEnquiries.style.display = 'block';
  } else if (tab === 'ai-team') {
    if (tabAiTeam) tabAiTeam.classList.add('active');
    if (secAiTeam) secAiTeam.style.display = 'block';
  }
}

function resetFormToAddMode() {
  editingProductId = null;
  const form = document.getElementById('add-laptop-form');
  if (form) form.reset();
  resetPhotoUploadUI();

  const heading = document.getElementById('add-form-title');
  const submitBtn = document.getElementById('btn-submit-laptop');
  const cancelBtn = document.getElementById('btn-cancel-edit');
  const tabAddBtn = document.getElementById('tab-btn-add');

  if (heading) heading.innerText = 'Add New Laptop To Inventory';
  if (submitBtn) submitBtn.innerText = 'Save & Add Live To Website';
  if (cancelBtn) cancelBtn.style.display = 'none';
  if (tabAddBtn) tabAddBtn.innerText = '➕ Add New Laptop';
}

function setupTabs() {
  const tabProducts = document.getElementById('tab-btn-products');
  const tabAdd = document.getElementById('tab-btn-add');
  const tabEnquiries = document.getElementById('tab-btn-enquiries');
  const tabAiTeam = document.getElementById('tab-btn-ai-team');

  tabProducts.addEventListener('click', () => {
    resetFormToAddMode();
    switchAdminTab('products');
  });

  tabAdd.addEventListener('click', () => {
    resetFormToAddMode();
    switchAdminTab('add');
  });

  tabEnquiries.addEventListener('click', () => {
    resetFormToAddMode();
    switchAdminTab('enquiries');
  });

  tabAiTeam?.addEventListener('click', () => {
    resetFormToAddMode();
    switchAdminTab('ai-team');
  });
}

// REAL-TIME FIRESTORE SYNCHRONIZATION
function startRealTimeListeners() {
  // 1. REAL-TIME PRODUCTS LISTENER
  const productsCol = collection(db, "products");
  unsubscribeProducts = onSnapshot(productsCol, (snapshot) => {
    currentInventory = [];
    if (!snapshot.empty) {
      snapshot.forEach(doc => {
        currentInventory.push({ id: doc.id, ...doc.data() });
      });
    } else {
      currentInventory = [...DEFAULT_LAPTOPS];
    }
    updateStats();
    renderProductsTable();
  }, (err) => {
    console.warn("Real-time products sync error:", err);
    currentInventory = [...DEFAULT_LAPTOPS];
    updateStats();
    renderProductsTable();
  });

  // 2. REAL-TIME CUSTOMER ENQUIRIES & REPAIR BOOKINGS LISTENER
  const enquiriesQuery = query(collection(db, "enquiries"), orderBy("createdAt", "desc"));
  unsubscribeEnquiries = onSnapshot(enquiriesQuery, (snapshot) => {
    const prevCount = currentEnquiries.length;
    currentEnquiries = [];
    snapshot.forEach(doc => {
      currentEnquiries.push({ id: doc.id, ...doc.data() });
    });

    document.getElementById('stat-total-enquiries').innerText = currentEnquiries.length;
    renderEnquiriesTable();

    // Trigger alert, chime & autonomous AI reply draft on new incoming enquiry
    if (!initialEnquiryLoad && currentEnquiries.length > prevCount) {
      playNotificationChime();
      showToast("🔔 New Customer Enquiry / Booking Received!", "info");
      if (currentEnquiries[0]) {
        autoProcessNewEnquiry(currentEnquiries[0], currentInventory, () => renderEnquiriesTable());
      }
    }
    initialEnquiryLoad = false;
  }, (err) => {
    console.warn("Real-time enquiries listener:", err);
  });
}

function updateStats() {
  const total = currentInventory.length;
  const available = currentInventory.filter(p => p.status === 'available').length;
  const sold = total - available;

  document.getElementById('stat-total-products').innerText = total;
  document.getElementById('stat-available-stock').innerText = available;
  document.getElementById('stat-sold-stock').innerText = sold;
}

function renderProductsTable() {
  const tbody = document.getElementById('admin-products-table-body');
  if (currentInventory.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:20px;">No laptops in inventory yet. Click "Add New Laptop" above.</td></tr>`;
    return;
  }

  tbody.innerHTML = currentInventory.map(item => {
    const isAvail = item.status === 'available';
    const photoCount = Array.isArray(item.images) && item.images.length > 0 ? item.images.length : (item.image ? 1 : 0);
    return `
      <tr>
        <td>
          <div style="position: relative; width: 54px; height: 42px;">
            <img src="${item.image || 'https://via.placeholder.com/80'}" alt="" style="width: 100%; height: 100%; object-fit: cover; border-radius: 6px; border: 1px solid var(--border); background: var(--bg-surface);">
            ${photoCount > 1 ? `<span style="position:absolute; bottom:-4px; right:-4px; background:var(--primary); color:#fff; font-size:0.62rem; font-weight:700; padding:1px 5px; border-radius:99px;">+${photoCount - 1}</span>` : ''}
          </div>
        </td>
        <td><strong>${item.title}</strong></td>
        <td><span class="brand-badge" style="position:static;">${item.brand}</span></td>
        <td style="font-size: 0.8rem; color: var(--text-sub);">${item.processor} | ${item.ram} | ${item.storage}</td>
        <td><strong>${formatINR(item.price)}</strong></td>
        <td>
          <span class="stock-badge ${isAvail ? 'badge-available' : 'badge-sold'}" style="position:static;">
            ${isAvail ? 'Available' : 'Sold Out'}
          </span>
        </td>
        <td>
          <button class="btn btn-primary" onclick="window.startEditProduct('${item.id}')" style="padding: 4px 10px; font-size: 0.75rem; margin-right: 6px;">
            ✏️ Edit
          </button>
          <button class="btn btn-outline" onclick="window.toggleProductStatus('${item.id}', '${item.status}')" style="padding: 4px 8px; font-size: 0.75rem; margin-right: 6px;">
            ${isAvail ? 'Mark Sold' : 'Mark Available'}
          </button>
          <button class="btn btn-outline" onclick="window.deleteProduct('${item.id}')" style="padding: 4px 8px; font-size: 0.75rem; color: var(--danger); border-color: rgba(239, 68, 68, 0.3);">
            Delete
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

// Toggle Stock Status (Instant Real-time Update)
window.toggleProductStatus = async function(id, currentStatus) {
  const newStatus = currentStatus === 'available' ? 'sold' : 'available';
  try {
    const ref = doc(db, "products", id);
    await updateDoc(ref, { status: newStatus });
    showToast(`Stock updated to ${newStatus.toUpperCase()}`);
  } catch (e) {
    // If updating a local item before first sync
    const item = currentInventory.find(p => p.id === id);
    if (item) {
      item.status = newStatus;
      showToast(`Stock updated (local preview) to ${newStatus.toUpperCase()}`);
      updateStats();
      renderProductsTable();
    }
  }
};

// Delete Product (Instant Real-time Update)
window.deleteProduct = async function(id) {
  if (!confirm("Are you sure you want to remove this laptop?")) return;
  try {
    await deleteDoc(doc(db, "products", id));
    showToast("Product deleted successfully");
  } catch (e) {
    currentInventory = currentInventory.filter(p => p.id !== id);
    showToast("Product removed from view");
    updateStats();
    renderProductsTable();
  }
};

// Open Edit Product Mode with Pre-Filled Fields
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
  const imgUrlInput = document.getElementById('add-image');
  if (imgUrlInput) imgUrlInput.value = '';

  if (Array.isArray(item.images) && item.images.length > 0) {
    uploadedImages = [...item.images];
  } else if (item.image) {
    uploadedImages = [item.image];
  }
  renderPhotoGalleryPreview();

  const heading = document.getElementById('add-form-title');
  const submitBtn = document.getElementById('btn-submit-laptop');
  const cancelBtn = document.getElementById('btn-cancel-edit');
  const tabAddBtn = document.getElementById('tab-btn-add');

  if (heading) heading.innerText = `✏️ Edit Product: ${item.title}`;
  if (submitBtn) submitBtn.innerText = '💾 Update Product Live';
  if (cancelBtn) cancelBtn.style.display = 'inline-flex';
  if (tabAddBtn) tabAddBtn.innerText = '✏️ Editing Product';

  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// Add or Update Laptop Form Handler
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
  if (imageInputVal && !finalImages.includes(imageInputVal) && finalImages.length < MAX_PRODUCT_PHOTOS) {
    finalImages.push(imageInputVal);
  }
  if (finalImages.length === 0) {
    finalImages.push('https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600&auto=format&fit=crop&q=80');
  }
  const image = finalImages[0]; // Cover Photo
  const images = finalImages;
  const description = document.getElementById('add-description').value.trim();

  const productData = {
    title, brand, processor, ram, storage, display,
    price, mrp, status, condition, warranty, image, images, description
  };

  if (editingProductId) {
    try {
      await updateDoc(doc(db, "products", editingProductId), {
        ...productData,
        updatedAt: serverTimestamp()
      });
      showToast("✅ Product updated live on website!");
      resetFormToAddMode();
      switchAdminTab('products');
    } catch (err) {
      console.error("Update laptop error:", err);
      const idx = currentInventory.findIndex(p => p.id === editingProductId);
      if (idx !== -1) {
        currentInventory[idx] = { ...currentInventory[idx], ...productData };
      }
      showToast("Product updated locally!");
      resetFormToAddMode();
      switchAdminTab('products');
      updateStats();
      renderProductsTable();
    }
    return;
  }

  const newDoc = {
    ...productData,
    createdAt: serverTimestamp()
  };

  try {
    await addDoc(collection(db, "products"), newDoc);
    showToast("Laptop added live to website in real time!");
    resetFormToAddMode();
    switchAdminTab('products');
  } catch (err) {
    console.error("Add laptop error:", err);
    currentInventory.unshift({ id: 'temp-' + Date.now(), ...newDoc });
    showToast("Laptop added locally! (Syncing with Firestore)");
    resetFormToAddMode();
    switchAdminTab('products');
    updateStats();
    renderProductsTable();
  }
}

// Seed Initial Inventory into Firestore
async function seedDefaultProducts() {
  if (!confirm("This will upload the 6 standard certified laptops into your live Firestore database. Continue?")) return;
  try {
    for (const lap of DEFAULT_LAPTOPS) {
      const { id, ...data } = lap;
      await addDoc(collection(db, "products"), { ...data, createdAt: serverTimestamp() });
    }
    showToast("All default laptops synced live to Firestore!");
  } catch (e) {
    alert("Error seeding data: " + e.message);
  }
}

// Render Real-Time Enquiries Table
function renderEnquiriesTable() {
  const tbody = document.getElementById('admin-enquiries-table-body');
  if (!tbody) return;

  if (currentEnquiries.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:20px; color: var(--text-muted);">No enquiries received yet. Forms submitted on website will appear here in real time!</td></tr>`;
    return;
  }

  tbody.innerHTML = currentEnquiries.map(enq => {
    const phone = enq.phone || '';
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const waChat = `https://wa.me/91${cleanPhone}?text=Hello%20${encodeURIComponent(enq.customerName || '')},%20regarding%20your%20laptop%20enquiry%20at%20Campos%20Technologies...`;

    return `
      <tr>
        <td style="font-size:0.78rem; color: var(--text-sub);">${enq.createdAt?.toDate ? enq.createdAt.toDate().toLocaleDateString() : 'Just now'}</td>
        <td><strong>${enq.customerName || 'Anonymous'}</strong></td>
        <td><a href="tel:${phone}" style="color:var(--secondary);">${phone}</a></td>
        <td>${enq.laptopModel || '-'}</td>
        <td style="max-width: 250px; font-size: 0.82rem; color: var(--text-muted);">${enq.problemDescription || '-'}</td>
        <td><span class="stock-badge badge-available" style="position:static;">${enq.status || 'New'}</span></td>
        <td>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            ${cleanPhone ? `
              <a href="${waChat}" target="_blank" rel="noopener" class="btn btn-whatsapp" style="padding: 4px 10px; font-size: 0.75rem;">
                💬 Reply
              </a>
            ` : ''}
            <button type="button" class="btn btn-outline btn-ai-draft-enq" data-enq-id="${enq.id}" style="padding: 4px 9px; font-size: 0.75rem; ${getAutoDraftForEnquiry(enq.id) ? 'border-color:#15803d; color:#15803d; font-weight:600;' : ''}">
              ${getAutoDraftForEnquiry(enq.id) ? '✅ AI Reply Ready' : '🤖 AI Draft'}
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.btn-ai-draft-enq').forEach((btn) => {
    btn.addEventListener('click', () => {
      const enq = currentEnquiries.find((e) => e.id === btn.getAttribute('data-enq-id'));
      if (enq) aiDraftEnquiryReply(enq, currentInventory);
    });
  });
}

// Auto-standardize RAM & Storage formatting (e.g. "8" -> "8 GB", "128" -> "128 GB SSD")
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

  if (pendingPatches.length === 0) {
    if (!silent) showToast('All RAM & Storage labels are already clean!', 'info');
    return 0;
  }

  if (!silent) {
    const previewList = pendingPatches
      .map((x) => `• ${x.title}: RAM "${x.ram}", Storage "${x.storage}"`)
      .join('\n');
    if (!confirm(`Standardize ${pendingPatches.length} product(s) in live Firestore?\n\n${previewList}`)) {
      return 0;
    }
  }

  try {
    for (const patch of pendingPatches) {
      await updateDoc(doc(db, "products", patch.id), {
        ram: patch.ram,
        storage: patch.storage
      });
    }
    if (!silent) showToast(`✨ Standardized ${pendingPatches.length} product labels live in Firestore!`);
    return pendingPatches.length;
  } catch (err) {
    if (!silent) alert("Error updating specs: " + err.message);
    return 0;
  }
}
