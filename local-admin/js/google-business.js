/**
 * CAMPOS TECHNOLOGIES - LOCAL GOOGLE BUSINESS DESK
 * Uses local Node OAuth2 refresh tokens (/api/gbp/*) + Instant AI Reply/Post Studio.
 */

import { showToast, formatINR } from '/public-js/app.js';

const GBP_SEARCH_URL = 'https://www.google.com/search?q=Campos+Technologies+Panaji+Goa';
let cachedLiveReviews = [];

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

export async function generateRealReviewReplyText(callAiFn, reviewerName, rating, comment) {
  return callAiFn([
    {
      role: 'system',
      content: 'You are Cliffton Campos, owner of Campos Technologies (F-43, 1st Floor, Alfran Plaza, M.G. Road, opp. Don Bosco High School, Panaji, Goa 403001 | +91 91455 11772). Write genuine, warm, human Google review replies (2-4 sentences). Acknowledge specific customer feedback naturally. For 1-3 star reviews, apologize politely and invite them to call +91 91455 11772 so we resolve it promptly.'
    },
    {
      role: 'user',
      content: `Customer Name: ${reviewerName || 'Customer'}
Star Rating: ${rating}
Customer Review: "${comment || 'Star rating only (no written text).'}"

Write the exact Google Business reply ready to publish.`
    }
  ]);
}

export async function generateGooglePostDraft(callAiFn, topic, inventory = []) {
  const stockSnippet = inventory
    .filter((p) => p.status === 'available')
    .slice(0, 5)
    .map((p) => `${p.title} (${p.processor}, ${p.ram}, ${p.storage}) at ${formatINR(p.price)}`)
    .join('; ');

  const raw = await callAiFn([
    {
      role: 'system',
      content: 'You write high-converting Google Business Profile posts for Campos Technologies, Panaji, Goa. Return valid JSON only.'
    },
    {
      role: 'user',
      content: `Post Topic: ${topic}
Business: Campos Technologies, F-43, 1st Floor, Alfran Plaza, M.G. Road, opp. Don Bosco High School, Panaji, Goa 403001. Phone: +91 91455 11772 / +91 86249 70855.
Live Available Stock: ${stockSnippet || 'Refurbished Laptops & Tiny PCs available'}

Return JSON:
{
  "title": "Punchy headline (max 58 chars)",
  "body": "Engaging 100-140 word Google Post with Goa Panaji keywords, value highlights & Call/Visit CTA"
}`
    }
  ], { expectJson: true });

  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let candidate = fenced ? fenced[1].trim() : raw.trim();
  const fb = candidate.indexOf('{');
  const lb = candidate.lastIndexOf('}');
  if (fb !== -1 && lb > fb) candidate = candidate.slice(fb, lb + 1);
  return JSON.parse(candidate);
}

export function getGoogleBusinessBoxHtml(config = {}) {
  const connected = Boolean(config.gbpConnected);
  const statusText = connected
    ? `🟢 Connected via Local OAuth (${escapeHtml(config.gbpLocationPath || 'Google Business')})`
    : '⚡ Instant AI Mode Ready (or click Connect Google Business once http://localhost:4321 is added to OAuth origins)';

  return `
    <div id="gbp-hub-box" style="background: var(--bg-card); border: 2px solid #bfdbfe; border-radius: var(--radius-md); padding: 20px; margin-bottom: 18px;">
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid var(--border);">
        <div>
          <h4 style="margin: 0 0 3px; color: var(--primary); font-size: 1.12rem;">📍 Google Business Live Desk — AI Post &amp; Real Review Auto-Reply</h4>
          <p style="margin: 0; font-size: 0.8rem; color: var(--text-sub);" id="gbp-connection-status">${statusText}</p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <a href="/api/gbp/auth" id="btn-gbp-connect" class="btn btn-outline" style="padding: 7px 12px; font-size: 0.78rem; border-color: #2563eb; color: #1d4ed8;">
            ${connected ? '🔄 Reconnect Google' : '🔗 Connect Google Business'}
          </a>
          ${connected ? `<button type="button" id="btn-gbp-sync-reviews" class="btn btn-primary" style="padding: 7px 12px; font-size: 0.78rem;">📥 Sync &amp; Auto-Reply Reviews</button>` : ''}
          <a href="${GBP_SEARCH_URL}" target="_blank" rel="noopener" class="btn btn-outline" style="padding: 7px 12px; font-size: 0.78rem;">
            ↗ Open Google Profile
          </a>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 18px;">
        <!-- LEFT: Real Review Auto-Reply -->
        <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 10px; padding: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <strong style="color: var(--primary); font-size: 0.94rem;">⭐ Real Customer Review Auto-Reply</strong>
            <span style="font-size: 0.74rem; color: #15803d; font-weight: 600;">Local AI Ready</span>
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
        <div style="background: #f8fafc; border: 1px solid var(--border); border-radius: 10px; padding: 16px;">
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
          <textarea id="gbp-post-body" class="form-control" rows="4" placeholder="Click ✨ AI Post to generate a fresh Google Business update from live stock..." style="font-size: 0.82rem; margin-bottom: 8px;"></textarea>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" id="btn-gbp-copy-post" class="btn btn-outline" style="padding: 6px 12px; font-size: 0.78rem;">📋 Copy Post</button>
            ${connected ? `<button type="button" id="btn-gbp-publish-post" class="btn btn-primary" style="padding: 6px 12px; font-size: 0.78rem;">🚀 Publish Live to Google</button>` : ''}
            <a href="${GBP_SEARCH_URL}" target="_blank" rel="noopener" id="btn-gbp-copy-open-post" class="btn btn-whatsapp" style="padding: 6px 12px; font-size: 0.78rem;">📋 Copy &amp; Post on Google</a>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function setupGoogleBusinessHub({ callAiFn, getInventoryFn }) {
  const statusEl = document.getElementById('gbp-connection-status');
  const reviewsListEl = document.getElementById('gbp-live-reviews-list');

  const triggerAiPostGeneration = async () => {
    document.getElementById('gbp-hub-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const genBtn = document.getElementById('btn-gbp-gen-post');
    const topBtn = document.getElementById('btn-header-ai-post');
    const preset = document.getElementById('gbp-post-preset')?.value || 'Refurbished Laptop Deal Panaji Goa';

    if (genBtn) { genBtn.disabled = true; genBtn.innerText = '⏳...'; }
    if (topBtn) { topBtn.disabled = true; topBtn.innerText = '⏳ Generating...'; }

    try {
      const post = await generateGooglePostDraft(callAiFn, preset, getInventoryFn());
      const titleEl = document.getElementById('gbp-post-title');
      const bodyEl = document.getElementById('gbp-post-body');
      if (titleEl) titleEl.value = post.title || '';
      if (bodyEl) bodyEl.value = post.body || '';
      showToast('📢 AI Google Post ready!');
    } catch (err) {
      alert('AI Post error: ' + err.message);
    } finally {
      if (genBtn) { genBtn.disabled = false; genBtn.innerText = '✨ AI Post'; }
      if (topBtn) { topBtn.disabled = false; topBtn.innerText = '📢 AI Post'; }
    }
  };

  document.getElementById('btn-header-ai-post')?.addEventListener('click', triggerAiPostGeneration);
  document.getElementById('btn-gbp-gen-post')?.addEventListener('click', triggerAiPostGeneration);

  document.getElementById('btn-gbp-gen-reply')?.addEventListener('click', async () => {
    const name = document.getElementById('gbp-rev-name')?.value?.trim() || 'Customer';
    const stars = document.getElementById('gbp-rev-stars')?.value || '5 Stars';
    const comment = document.getElementById('gbp-rev-comment')?.value?.trim() || '';
    const btn = document.getElementById('btn-gbp-gen-reply');
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = '🤖 Writing Real Reply...';

    try {
      const reply = await generateRealReviewReplyText(callAiFn, name, stars, comment);
      const wrap = document.getElementById('gbp-reply-output-wrap');
      const out = document.getElementById('gbp-reply-output');
      if (wrap && out) {
        wrap.style.display = 'block';
        out.value = reply;
      }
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
    if (val) copyText(val, 'Reply copied! Paste on Google Reviews.');
  });
  document.getElementById('btn-gbp-copy-post')?.addEventListener('click', () => {
    const t = document.getElementById('gbp-post-title')?.value || '';
    const b = document.getElementById('gbp-post-body')?.value || '';
    if (b) copyText(t ? `${t}\n\n${b}` : b, 'Post copied!');
  });
  document.getElementById('btn-gbp-copy-open-post')?.addEventListener('click', () => {
    const t = document.getElementById('gbp-post-title')?.value || '';
    const b = document.getElementById('gbp-post-body')?.value || '';
    if (b) copyText(t ? `${t}\n\n${b}` : b, 'Post copied! Paste in Google Business Posts.');
  });

  document.getElementById('btn-gbp-sync-reviews')?.addEventListener('click', async () => {
    const btn = document.getElementById('btn-gbp-sync-reviews');
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = '⏳ Syncing Google...';

    try {
      const r = await fetch('/api/gbp/reviews');
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Sync failed');

      cachedLiveReviews = data.reviews || [];
      if (statusEl) statusEl.innerText = `🟢 Synced ${data.locationTitle} (${cachedLiveReviews.length} reviews)`;
      if (reviewsListEl) {
        reviewsListEl.style.display = 'block';
        reviewsListEl.innerHTML = cachedLiveReviews.length === 0
          ? '<div style="font-size:0.8rem; color:var(--text-sub);">No reviews found yet.</div>'
          : cachedLiveReviews.map((rev, i) => `
              <div style="background:#fff; border:1px solid var(--border); border-radius:6px; padding:8px; margin-bottom:6px; font-size:0.78rem;">
                <div style="display:flex; justify-content:space-between;">
                  <strong>${escapeHtml(rev.reviewer?.displayName || 'Google User')} (${escapeHtml(rev.starRating)})</strong>
                  ${rev.reviewReply?.comment ? '<span style="color:#15803d;">✅ Replied</span>' : `<button type="button" class="btn btn-outline btn-gbp-auto-one" data-rev-idx="${i}" style="padding:2px 7px; font-size:0.7rem;">🤖 Auto-Reply &amp; Publish</button>`}
                </div>
                <div style="color:var(--text-muted); margin-top:3px;">${escapeHtml(rev.comment || '(Star rating only)')}</div>
              </div>
            `).join('');

        reviewsListEl.querySelectorAll('.btn-gbp-auto-one').forEach((b) => {
          b.addEventListener('click', async () => {
            const rev = cachedLiveReviews[Number(b.getAttribute('data-rev-idx'))];
            if (!rev) return;
            b.disabled = true;
            b.innerText = '⏳...';
            try {
              const replyText = await generateRealReviewReplyText(
                callAiFn,
                rev.reviewer?.displayName || 'Customer',
                rev.starRating || 'FIVE',
                rev.comment || ''
              );
              const pr = await fetch('/api/gbp/reply', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reviewName: rev.name, comment: replyText })
              });
              const pdata = await pr.json();
              if (!pr.ok) throw new Error(pdata.error || 'Publish failed');
              b.outerHTML = '<span style="color:#15803d;">✅ Published Live!</span>';
              showToast('✅ Real reply published to Google!');
            } catch (e) {
              b.disabled = false;
              b.innerText = '🤖 Auto-Reply & Publish';
              alert(e.message);
            }
          });
        });
      }
      showToast('📥 Synced Google Reviews!');
    } catch (err) {
      alert(err.message);
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  });

  document.getElementById('btn-gbp-publish-post')?.addEventListener('click', async () => {
    const body = document.getElementById('gbp-post-body')?.value?.trim();
    if (!body) return alert('Generate an AI Post first.');
    const btn = document.getElementById('btn-gbp-publish-post');
    btn.disabled = true;
    try {
      const r = await fetch('/api/gbp/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: body })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Publish failed');
      showToast('🚀 Google Post published LIVE!');
    } catch (err) {
      alert(err.message);
    } finally {
      btn.disabled = false;
    }
  });
}
