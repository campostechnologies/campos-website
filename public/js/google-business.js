/**
 * CAMPOS TECHNOLOGIES - GOOGLE BUSINESS HUB (AI Post & Real Review Auto-Reply)
 * Supports optional Google Business Profile OAuth API + instant zero-setup AI reply/post studio.
 */

import { showToast, formatINR } from './app.js?v=20261128b';

const STORAGE_KEY_GBP_CLIENT_ID = 'campos_gbp_oauth_client_id';
const STORAGE_KEY_GBP_LOCATION = 'campos_gbp_location_path';
const STORAGE_KEY_GBP_HISTORY = 'campos_gbp_reply_history';
const GBP_SCOPE = 'https://www.googleapis.com/auth/business.manage';
const GBP_SEARCH_URL = 'https://www.google.com/search?q=Campos+Technologies+Panaji+Goa';

let gbpAccessToken = '';
let gbpLocationPath = localStorage.getItem(STORAGE_KEY_GBP_LOCATION) || '';
let liveGbpReviews = [];

export function getSavedGbpClientId() {
  return (localStorage.getItem(STORAGE_KEY_GBP_CLIENT_ID) || '').trim();
}

export function saveGbpClientId(clientId) {
  const clean = String(clientId || '').trim();
  if (clean) localStorage.setItem(STORAGE_KEY_GBP_CLIENT_ID, clean);
  else localStorage.removeItem(STORAGE_KEY_GBP_CLIENT_ID);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function copyText(text, label = 'Copied!') {
  navigator.clipboard.writeText(text).then(
    () => showToast(label),
    () => alert(text)
  );
}

function loadGoogleIdentityScript() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-gis-client]');
    if (existing) {
      existing.addEventListener('load', resolve, { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.setAttribute('data-gis-client', '1');
    script.onload = resolve;
    script.onerror = () => reject(new Error('Failed to load Google Sign-In script'));
    document.head.appendChild(script);
  });
}

async function gbpApiFetch(url, options = {}) {
  if (!gbpAccessToken) throw new Error('Google Business account not connected.');
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${gbpAccessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Google API HTTP ${res.status}`;
    if (res.status === 403 || res.status === 429) {
      throw new Error(`${msg} (Tip: Google Cloud requires Google Business Profile API access approval for direct API reads/writes. Use Instant Studio right below!)`);
    }
    throw new Error(msg);
  }
  return data;
}

/** Connect via Google OAuth 2.0 and fetch real reviews if Cloud GBP API is approved */
async function connectAndSyncGoogleBusiness(callOpenRouterFn, autoReplyReviews = false) {
  const clientId = getSavedGbpClientId();
  if (!clientId) {
    throw new Error('Add your Google OAuth Client ID in ⚙️ Setup first (or use Instant Review Reply Studio right below without OAuth).');
  }

  await loadGoogleIdentityScript();
  const token = await new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: GBP_SCOPE,
      callback: (resp) => {
        if (resp?.access_token) resolve(resp.access_token);
        else reject(new Error(resp?.error || 'Google login cancelled.'));
      }
    });
    client.requestAccessToken({ prompt: 'consent' });
  });

  gbpAccessToken = token;
  const accData = await gbpApiFetch('https://mybusinessaccountmanagement.googleapis.com/v1/accounts');
  const accounts = accData.accounts || [];
  if (!accounts.length) throw new Error('No Google Business accounts found for this Google login.');

  const accountName = accounts[0].name; // e.g. accounts/123456
  const locData = await gbpApiFetch(
    `https://mybusinessbusinessinformation.googleapis.com/v1/${accountName}/locations?readMask=name,title`
  );
  const locations = locData.locations || [];
  if (!locations.length) throw new Error('No business locations found on this Google account.');

  // location.name is "locations/98765" -> v4 review path expects "accounts/{id}/locations/{id}"
  gbpLocationPath = `${accountName}/${locations[0].name}`;
  localStorage.setItem(STORAGE_KEY_GBP_LOCATION, gbpLocationPath);

  const revData = await gbpApiFetch(`https://mybusiness.googleapis.com/v4/${gbpLocationPath}/reviews?pageSize=20`);
  liveGbpReviews = revData.reviews || [];

  if (autoReplyReviews && callOpenRouterFn) {
    const unreplied = liveGbpReviews.filter((r) => !r.reviewReply?.comment);
    for (const rev of unreplied.slice(0, 5)) {
      const replyText = await generateRealReviewReplyText(
        callOpenRouterFn,
        rev.reviewer?.displayName || 'Customer',
        rev.starRating || 'FIVE',
        rev.comment || ''
      );
      await gbpApiFetch(`https://mybusiness.googleapis.com/v4/${rev.name}/reply`, {
        method: 'PUT',
        body: JSON.stringify({ comment: replyText })
      });
      rev.reviewReply = { comment: replyText };
    }
  }

  return { locationTitle: locations[0].title || 'Campos Technologies', reviews: liveGbpReviews };
}

/** Generate authentic, non-robotic reply grounded in the exact customer review */
export async function generateRealReviewReplyText(callOpenRouterFn, reviewerName, rating, comment) {
  return callOpenRouterFn([
    {
      role: 'system',
      content: `You are Cliffton Campos, owner of Campos Technologies (F-43, 1st Floor, Alfran Plaza, M.G. Road, opp. Don Bosco High School, Panaji, Goa 403001 | +91 91455 11772). Write genuine, warm, human Google review replies (2-4 sentences). Acknowledge specific details the customer mentioned (never sound robotic). If rating is low (1-3 stars), stay polite, apologize, and invite them to call +91 91455 11772 so we can resolve it quickly.`
    },
    {
      role: 'user',
      content: `Customer Name: ${reviewerName || 'Customer'}
Star Rating: ${rating}
Customer Review: "${comment || 'Rated us with stars only (no written comment).'}"

Write the exact Google Business reply ready to publish.`
    }
  ]);
}

/** Generate a fresh Google Business Update / Offer Post */
export async function generateGooglePostDraft(callOpenRouterFn, topic, inventory = []) {
  const stockSnippet = inventory
    .filter((p) => p.status === 'available')
    .slice(0, 5)
    .map((p) => `${p.title} (${p.processor}, ${p.ram}, ${p.storage}) at ${formatINR(p.price)}`)
    .join('; ');

  const raw = await callOpenRouterFn([
    {
      role: 'system',
      content: 'You write high-converting Google Business Profile posts for Campos Technologies, Panaji, Goa. Return valid JSON only.'
    },
    {
      role: 'user',
      content: `Post Topic / Focus: ${topic}
Business: Campos Technologies, F-43, 1st Floor, Alfran Plaza, M.G. Road, opp. Don Bosco High School, Panaji, Goa 403001. Phone: +91 91455 11772 / +91 86249 70855.
Live Available Stock: ${stockSnippet || 'Refurbished Laptops & Tiny PCs available'}

Return JSON:
{
  "title": "Punchy headline (max 58 chars)",
  "body": "Engaging 100-140 word Google Post ready to publish with Goa Panaji keywords, value points & clear Call/Visit CTA",
  "ctaType": "CALL or LEARN_MORE"
}`
    }
  ]);

  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let candidate = fenced ? fenced[1].trim() : raw.trim();
  const fb = candidate.indexOf('{');
  const lb = candidate.lastIndexOf('}');
  if (fb !== -1 && lb > fb) candidate = candidate.slice(fb, lb + 1);
  return JSON.parse(candidate);
}

/** Dedicated Google Business Box UI HTML (Real Auto-Reply + AI Post Studio) */
export function getGoogleBusinessBoxHtml() {
  const clientId = getSavedGbpClientId();
  return `
    <div id="gbp-hub-box" style="background: var(--bg-card); border: 2px solid #bfdbfe; border-radius: var(--radius-md); padding: 20px; margin-bottom: 18px;">
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid var(--border);">
        <div>
          <h4 style="margin: 0 0 3px; color: var(--primary); font-size: 1.12rem;">📍 Google Business Live Desk — AI Post &amp; Real Review Auto-Reply</h4>
          <p style="margin: 0; font-size: 0.8rem; color: var(--text-sub);" id="gbp-connection-status">
            ${gbpAccessToken ? `🟢 Live Connected (${escapeHtml(gbpLocationPath)})` : (clientId ? '🟡 OAuth Ready — Click Connect Google to sync live reviews' : '⚡ Instant AI Mode Active (Paste any Google review for real human-like reply or connect Google OAuth in ⚙️ Setup)')}
          </p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" id="btn-gbp-connect" class="btn btn-outline" style="padding: 7px 12px; font-size: 0.78rem; border-color: #2563eb; color: #1d4ed8;">
            🔗 Connect Google Business
          </button>
          <a href="${GBP_SEARCH_URL}" target="_blank" rel="noopener" class="btn btn-outline" style="padding: 7px 12px; font-size: 0.78rem;">
            ↗ Open Google Profile
          </a>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 18px;">
        <!-- LEFT: Real Review Auto-Reply Box -->
        <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 10px; padding: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <strong style="color: var(--primary); font-size: 0.94rem;">⭐ Real Customer Review Auto-Reply</strong>
            <span style="font-size: 0.74rem; color: #15803d; font-weight: 600;">AI Auto-Draft Ready</span>
          </div>

          <div id="gbp-live-reviews-list" style="display: none; margin-bottom: 12px; max-height: 220px; overflow-y: auto;"></div>

          <div style="display: grid; grid-template-columns: 1.4fr 1fr; gap: 8px; margin-bottom: 8px;">
            <input type="text" id="gbp-rev-name" class="form-control" placeholder="Customer Name (e.g. Rohan)" style="font-size: 0.82rem;">
            <select id="gbp-rev-stars" class="form-control" style="font-size: 0.82rem;">
              <option value="5 Stars">⭐⭐⭐⭐⭐ (5 Stars)</option>
              <option value="4 Stars">⭐⭐⭐⭐ (4 Stars)</option>
              <option value="3 Stars">⭐⭐⭐ (3 Stars)</option>
              <option value="2 Stars">⭐⭐ (2 Stars)</option>
              <option value="1 Star">⭐ (1 Star)</option>
            </select>
          </div>
          <textarea id="gbp-rev-comment" class="form-control" rows="2" placeholder="Paste customer's actual Google review here (or leave empty for star-only rating)..." style="font-size: 0.82rem; margin-bottom: 10px;"></textarea>
          <button type="button" id="btn-gbp-gen-reply" class="btn btn-primary" style="width: 100%; padding: 9px; font-size: 0.84rem;">
            🤖 Generate Real AI Reply
          </button>

          <div id="gbp-reply-output-wrap" style="display: none; margin-top: 10px;">
            <textarea id="gbp-reply-output" class="form-control" rows="3" style="font-size: 0.82rem; background: #fff; margin-bottom: 8px;"></textarea>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" id="btn-gbp-copy-reply" class="btn btn-outline" style="padding: 6px 12px; font-size: 0.78rem;">📋 Copy Reply</button>
              <a href="${GBP_SEARCH_URL}" target="_blank" rel="noopener" id="btn-gbp-copy-open-rev" class="btn btn-whatsapp" style="padding: 6px 12px; font-size: 0.78rem;">📋 Copy &amp; Reply on Google</a>
            </div>
          </div>
        </div>

        <!-- RIGHT: AI Post Studio -->
        <div id="gbp-ai-post-studio" style="background: #f8fafc; border: 1px solid var(--border); border-radius: 10px; padding: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <strong style="color: var(--primary); font-size: 0.94rem;">📢 AI Google Post Generator</strong>
            <span style="font-size: 0.74rem; color: #b45309; font-weight: 600;">Goa SEO Optimized</span>
          </div>

          <div style="display: flex; gap: 8px; margin-bottom: 8px;">
            <select id="gbp-post-preset" class="form-control" style="font-size: 0.82rem; flex: 1;">
              <option value="Weekly Refurbished Laptop Stock Deal at Alfran Plaza Panaji">💻 Live Laptop Stock Deal</option>
              <option value="Same-Day Laptop Chip-Level Motherboard & Screen Repair in Panaji">🔧 Laptop Chip-Level Repair</option>
              <option value="CCTV Installation & Security Camera Service in Panaji & Goa">📹 CCTV &amp; Security Service Goa</option>
              <option value="Corporate & Student Bulk Laptop Rentals across Goa">🏢 Laptop Rental Goa</option>
            </select>
            <button type="button" id="btn-gbp-gen-post" class="btn" style="background: #f39200; color: #fff; border: none; font-weight: 700; padding: 8px 14px; font-size: 0.82rem;">
              ✨ AI Post
            </button>
          </div>
          <input type="text" id="gbp-post-title" class="form-control" placeholder="Google Post Headline..." style="font-size: 0.82rem; margin-bottom: 8px; font-weight: 600;">
          <textarea id="gbp-post-body" class="form-control" rows="4" placeholder="Click ✨ AI Post to generate a fresh Google Business update from your live stock..." style="font-size: 0.82rem; margin-bottom: 8px;"></textarea>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" id="btn-gbp-copy-post" class="btn btn-outline" style="padding: 6px 12px; font-size: 0.78rem;">📋 Copy Post</button>
            <button type="button" id="btn-gbp-publish-post" class="btn btn-primary" style="padding: 6px 12px; font-size: 0.78rem; display: none;">🚀 Publish Direct to Google</button>
            <a href="${GBP_SEARCH_URL}" target="_blank" rel="noopener" id="btn-gbp-copy-open-post" class="btn btn-whatsapp" style="padding: 6px 12px; font-size: 0.78rem;">📋 Copy &amp; Post on Google</a>
          </div>
        </div>
      </div>
    </div>
  `;
}

/** Wire Google Business Hub controls & top bar "📢 AI Post" trigger */
export function setupGoogleBusinessHub({ callOpenRouterFn, getInventoryFn, hasApiKeyFn, openSetupFn }) {
  const statusEl = document.getElementById('gbp-connection-status');
  const reviewsListEl = document.getElementById('gbp-live-reviews-list');
  const publishPostBtn = document.getElementById('btn-gbp-publish-post');

  const triggerAiPostGeneration = async () => {
    if (!hasApiKeyFn()) {
      openSetupFn?.();
      showToast('Add your OpenRouter key in ⚙️ Setup first.', 'info');
      return;
    }

    const hubBox = document.getElementById('gbp-hub-box');
    hubBox?.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const genBtn = document.getElementById('btn-gbp-gen-post');
    const topBtn = document.getElementById('btn-header-ai-post');
    const preset = document.getElementById('gbp-post-preset')?.value || 'Refurbished Laptop Deal in Panaji Goa';

    if (genBtn) { genBtn.disabled = true; genBtn.innerText = '⏳...'; }
    if (topBtn) { topBtn.disabled = true; topBtn.innerText = '⏳ Generating Post...'; }

    try {
      const post = await generateGooglePostDraft(callOpenRouterFn, preset, getInventoryFn());
      const titleEl = document.getElementById('gbp-post-title');
      const bodyEl = document.getElementById('gbp-post-body');
      if (titleEl) titleEl.value = post.title || '';
      if (bodyEl) bodyEl.value = post.body || '';
      showToast('📢 AI Google Post generated & ready!');
    } catch (err) {
      alert('AI Post error: ' + err.message);
    } finally {
      if (genBtn) { genBtn.disabled = false; genBtn.innerText = '✨ AI Post'; }
      if (topBtn) { topBtn.disabled = false; topBtn.innerText = '📢 AI Post'; }
    }
  };

  // Top Header Bar "📢 AI Post" button + Studio "✨ AI Post" button
  document.getElementById('btn-header-ai-post')?.addEventListener('click', triggerAiPostGeneration);
  document.getElementById('btn-gbp-gen-post')?.addEventListener('click', triggerAiPostGeneration);

  // Instant Review Auto-Reply button
  document.getElementById('btn-gbp-gen-reply')?.addEventListener('click', async () => {
    if (!hasApiKeyFn()) {
      openSetupFn?.();
      showToast('Add your OpenRouter key in ⚙️ Setup first.', 'info');
      return;
    }
    const name = document.getElementById('gbp-rev-name')?.value?.trim() || 'Customer';
    const stars = document.getElementById('gbp-rev-stars')?.value || '5 Stars';
    const comment = document.getElementById('gbp-rev-comment')?.value?.trim() || '';
    const btn = document.getElementById('btn-gbp-gen-reply');
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = '🤖 Writing Real Reply...';

    try {
      const reply = await generateRealReviewReplyText(callOpenRouterFn, name, stars, comment);
      const wrap = document.getElementById('gbp-reply-output-wrap');
      const out = document.getElementById('gbp-reply-output');
      if (wrap && out) {
        wrap.style.display = 'block';
        out.value = reply;
      }
      // Save brief local history
      try {
        const hist = JSON.parse(localStorage.getItem(STORAGE_KEY_GBP_HISTORY) || '[]');
        hist.unshift({ name, stars, comment, reply, at: new Date().toLocaleTimeString() });
        localStorage.setItem(STORAGE_KEY_GBP_HISTORY, JSON.stringify(hist.slice(0, 10)));
      } catch { /* ignore */ }
      showToast('✅ Real Google Review Reply ready!');
    } catch (err) {
      alert('AI Reply error: ' + err.message);
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  });

  document.getElementById('btn-gbp-copy-reply')?.addEventListener('click', () => {
    const val = document.getElementById('gbp-reply-output')?.value || '';
    if (val) copyText(val, 'Review reply copied!');
  });
  document.getElementById('btn-gbp-copy-open-rev')?.addEventListener('click', () => {
    const val = document.getElementById('gbp-reply-output')?.value || '';
    if (val) copyText(val, 'Reply copied! Paste on Google Business Reviews.');
  });

  document.getElementById('btn-gbp-copy-post')?.addEventListener('click', () => {
    const t = document.getElementById('gbp-post-title')?.value || '';
    const b = document.getElementById('gbp-post-body')?.value || '';
    if (b) copyText(t ? `${t}\n\n${b}` : b, 'Google Post copied!');
  });
  document.getElementById('btn-gbp-copy-open-post')?.addEventListener('click', () => {
    const t = document.getElementById('gbp-post-title')?.value || '';
    const b = document.getElementById('gbp-post-body')?.value || '';
    if (b) copyText(t ? `${t}\n\n${b}` : b, 'Post copied! Click Add Update on Google Business.');
  });

  // Optional Real Google OAuth Connect
  document.getElementById('btn-gbp-connect')?.addEventListener('click', async () => {
    const btn = document.getElementById('btn-gbp-connect');
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = '⏳ Connecting Google...';
    try {
      const result = await connectAndSyncGoogleBusiness(callOpenRouterFn, false);
      if (statusEl) {
        statusEl.innerText = `🟢 Connected to ${result.locationTitle} (${result.reviews.length} live reviews synced)`;
      }
      if (publishPostBtn) publishPostBtn.style.display = 'inline-flex';
      if (reviewsListEl) {
        reviewsListEl.style.display = 'block';
        reviewsListEl.innerHTML = result.reviews.length === 0
          ? '<div style="font-size:0.8rem; color:var(--text-sub);">No reviews returned yet.</div>'
          : result.reviews.map((rev, i) => `
              <div style="background:#fff; border:1px solid var(--border); border-radius:6px; padding:8px; margin-bottom:6px; font-size:0.78rem;">
                <div style="display:flex; justify-content:space-between;">
                  <strong>${escapeHtml(rev.reviewer?.displayName || 'Google User')} (${escapeHtml(rev.starRating)})</strong>
                  ${rev.reviewReply?.comment ? '<span style="color:#15803d;">✅ Replied</span>' : `<button type="button" class="btn btn-outline btn-gbp-auto-one" data-rev-idx="${i}" style="padding:2px 7px; font-size:0.7rem;">🤖 AI Auto-Reply</button>`}
                </div>
                <div style="color:var(--text-muted); margin-top:3px;">${escapeHtml(rev.comment || '(Star rating only)')}</div>
              </div>
            `).join('');

        reviewsListEl.querySelectorAll('.btn-gbp-auto-one').forEach((b) => {
          b.addEventListener('click', async () => {
            const rev = liveGbpReviews[Number(b.getAttribute('data-rev-idx'))];
            if (!rev) return;
            b.disabled = true;
            b.innerText = '⏳...';
            try {
              const replyText = await generateRealReviewReplyText(
                callOpenRouterFn,
                rev.reviewer?.displayName || 'Customer',
                rev.starRating || 'FIVE',
                rev.comment || ''
              );
              await gbpApiFetch(`https://mybusiness.googleapis.com/v4/${rev.name}/reply`, {
                method: 'PUT',
                body: JSON.stringify({ comment: replyText })
              });
              b.outerHTML = '<span style="color:#15803d;">✅ Published!</span>';
              showToast('✅ Real reply published straight to Google!');
            } catch (e) {
              b.disabled = false;
              b.innerText = '🤖 AI Auto-Reply';
              alert(e.message);
            }
          });
        });
      }
      showToast('🟢 Google Business connected!');
    } catch (err) {
      alert(err.message);
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  });

  publishPostBtn?.addEventListener('click', async () => {
    const body = document.getElementById('gbp-post-body')?.value?.trim();
    if (!body || !gbpAccessToken || !gbpLocationPath) {
      alert('Generate post & connect Google Business first.');
      return;
    }
    publishPostBtn.disabled = true;
    try {
      await gbpApiFetch(`https://mybusiness.googleapis.com/v4/${gbpLocationPath}/localPosts`, {
        method: 'POST',
        body: JSON.stringify({
          languageCode: 'en-IN',
          summary: body.slice(0, 1450),
          topicType: 'STANDARD',
          callToAction: { actionType: 'CALL' }
        })
      });
      showToast('🚀 Google Business Post published LIVE!');
    } catch (err) {
      alert(err.message);
    } finally {
      publishPostBtn.disabled = false;
    }
  });
}
