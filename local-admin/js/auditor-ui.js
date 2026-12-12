/**
 * CAMPOS TECHNOLOGIES - PRO SEO/GEO AUDITOR & AI TRAINER TAB UI
 * Combines Multi-Page Technical SEO, GEO-AEO, Network Asset Audit & Persistent AI Skill Teaching.
 */

import { showToast, formatINR } from '/public-js/app.js';
import { callOpenRouter } from './ai-team.js';

let currentAudit = null;
let currentSkills = [];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatPlanMarkdownHtml(text) {
  return escapeHtml(text)
    .replace(/^###\s+(.+)$/gm, '<div style="font-weight:700; color:var(--primary); margin:10px 0 4px;">$1</div>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code style="background:rgba(15,23,42,0.06); padding:1px 5px; border-radius:4px;">$1</code>');
}

function scoreColor(val) {
  if (val >= 90) return '#15803d';
  if (val >= 70) return '#b45309';
  return '#b91c1c';
}

export function getAuditorTrainerSectionHtml() {
  return `
    <div id="section-auditor-trainer" style="display: none;">
      <!-- Top Hero -->
      <div style="background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%); color: #fff; border-radius: var(--radius-md); padding: 22px 24px; margin-bottom: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;">
          <div>
            <h3 style="font-size: 1.32rem; margin: 0 0 4px; color: #fff;">🔍 Pro SEO / GEO Auditor &amp; 🎓 Train AI Agent</h3>
            <p style="font-size: 0.86rem; color: #cbd5e1; margin: 0;">
              Full multi-page audit (Technical SEO, Schema, GEO-AEO, Network KB, GSC Keywords) + Permanent AI Skill Teaching saved in <code>store.json</code>.
            </p>
          </div>
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button type="button" id="btn-run-deep-audit" class="btn" style="background: #f39200; color: #fff; font-weight: 700; padding: 10px 18px; border: none;">
              🚀 Run Deep Audit (All Pages)
            </button>
            <button type="button" id="btn-ai-audit-plan" class="btn" style="background: #10b981; color: #fff; font-weight: 700; padding: 10px 18px; border: none;">
              🤖 AI Fix Plan
            </button>
          </div>
        </div>
      </div>

      <!-- 5 Pillar Scorecards -->
      <div id="audit-scorecards-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 14px; margin-bottom: 20px;"></div>

      <!-- AI Action Plan Box -->
      <div id="audit-ai-plan-box" style="display: none; background: #fffbeb; border: 1.5px solid #fbbf24; border-radius: var(--radius-md); padding: 18px; margin-bottom: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <strong style="color: #92400e;">🤖 Trained AI Auditor Recommendations</strong>
          <button type="button" id="btn-close-audit-plan" class="btn btn-outline" style="padding: 3px 10px; font-size: 0.76rem;">✖ Close</button>
        </div>
        <div id="audit-ai-plan-content" style="font-size: 0.86rem; line-height: 1.6; white-space: pre-wrap;"></div>
      </div>

      <!-- Teach AI + Chat Split Grid -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 18px; margin-bottom: 22px;">
        <!-- Teach AI Knowledge Base -->
        <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px;">
          <h4 style="margin: 0 0 10px; color: var(--primary);">🎓 Teach Your AI Agent (Permanent Rules)</h4>
          <p style="font-size: 0.8rem; color: var(--text-sub); margin-bottom: 12px;">
            Jo bhi rule ya jankari yahan sikhayenge, woh <strong>har AI agent</strong> (Auto-Fill, Google Replies, Auditor, WhatsApp Drafts) par automatic apply hogi.
          </p>
          <input type="text" id="teach-skill-title" class="form-control" placeholder="Skill Title (e.g. CCTV Pricing / Repair Discount Rule)" style="font-size: 0.84rem; margin-bottom: 8px;">
          <textarea id="teach-skill-rule" class="form-control" rows="2" placeholder="Rule / Fact AI should remember (e.g. Free laptop checkup at Alfran Plaza; CCTV 4-camera HD setup starts at ₹14,500)..." style="font-size: 0.84rem; margin-bottom: 10px;"></textarea>
          <button type="button" id="btn-add-skill" class="btn btn-primary" style="padding: 8px 16px; font-size: 0.84rem; margin-bottom: 14px;">
            🎓 Teach AI &amp; Save
          </button>

          <div id="taught-skills-list" style="display: flex; flex-direction: column; gap: 8px; max-height: 290px; overflow-y: auto;"></div>
        </div>

        <!-- Chat with Trained AI Agent -->
        <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column;">
          <h4 style="margin: 0 0 10px; color: var(--primary);">💬 Test &amp; Talk to Trained AI Agent</h4>
          <p style="font-size: 0.8rem; color: var(--text-sub); margin-bottom: 12px;">
            Apne sikhaye gaye skills + live stock + latest site audit ke saath AI Agent se koi bhi kaam karwayein.
          </p>
          <textarea id="trained-agent-prompt" class="form-control" rows="3" placeholder="e.g. Write a ChatGPT & Perplexity GEO-optimized FAQ block for our /chip-level-repair-goa page using our trained rules" style="font-size: 0.85rem; margin-bottom: 10px;"></textarea>
          <button type="button" id="btn-ask-trained-agent" class="btn" style="background: #0c2548; color: #fff; font-weight: 700; padding: 10px 16px; font-size: 0.85rem; margin-bottom: 12px;">
            ⚡ Ask Trained AI Agent
          </button>
          <div id="trained-agent-response" style="flex: 1; min-height: 150px; max-height: 280px; overflow-y: auto; background: #f8fafc; border: 1px solid var(--border); border-radius: 8px; padding: 12px; font-size: 0.84rem; white-space: pre-wrap; line-height: 1.55;">
            Ready. Teach a rule on the left or ask a question above!
          </div>
        </div>
      </div>

      <!-- Full Page-by-Page Audit Table + Issues -->
      <div id="audit-details-container"></div>
    </div>
  `;
}

function renderSkillsList() {
  const listEl = document.getElementById('taught-skills-list');
  if (!listEl) return;

  if (!currentSkills.length) {
    listEl.innerHTML = '<div style="font-size:0.82rem; color:var(--text-sub);">No custom rules yet. Teach one above!</div>';
    return;
  }

  listEl.innerHTML = currentSkills.map((sk) => `
    <div style="background: ${sk.enabled ? '#f8fafc' : '#f1f5f9'}; border: 1px solid ${sk.enabled ? '#cbd5e1' : '#e2e8f0'}; border-radius: 8px; padding: 10px 12px; opacity: ${sk.enabled ? '1' : '0.65'};">
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 4px;">
        <strong style="font-size: 0.84rem; color: var(--text-main);">${sk.enabled ? '✅' : '⏸️'} ${escapeHtml(sk.title)}</strong>
        <div style="display: flex; gap: 6px;">
          <button type="button" class="btn btn-outline btn-toggle-skill" data-skill-id="${escapeHtml(sk.id)}" style="padding: 2px 8px; font-size: 0.72rem;">
            ${sk.enabled ? 'Pause' : 'Enable'}
          </button>
          <button type="button" class="btn btn-outline btn-del-skill" data-skill-id="${escapeHtml(sk.id)}" style="padding: 2px 8px; font-size: 0.72rem; color: #b91c1c;">
            ✖
          </button>
        </div>
      </div>
      <div style="font-size: 0.79rem; color: var(--text-muted); line-height: 1.45;">${escapeHtml(sk.rule)}</div>
    </div>
  `).join('');

  listEl.querySelectorAll('.btn-toggle-skill').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const r = await fetch('/api/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle', id: btn.getAttribute('data-skill-id') })
      });
      const data = await r.json();
      currentSkills = data.skills || [];
      renderSkillsList();
      showToast('AI Skill updated!');
    });
  });

  listEl.querySelectorAll('.btn-del-skill').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const r = await fetch('/api/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id: btn.getAttribute('data-skill-id') })
      });
      const data = await r.json();
      currentSkills = data.skills || [];
      renderSkillsList();
      showToast('Skill removed.', 'info');
    });
  });
}

function renderAuditDashboard(audit) {
  const cardsEl = document.getElementById('audit-scorecards-grid');
  const detailsEl = document.getElementById('audit-details-container');
  if (!cardsEl || !detailsEl || !audit) return;

  const s = audit.scores || {};
  const cards = [
    { label: 'OVERALL HEALTH', val: `${s.overall ?? '-'}/100`, color: scoreColor(s.overall || 0) },
    { label: 'TECHNICAL SEO', val: `${s.technicalSeo ?? '-'}%`, color: scoreColor(s.technicalSeo || 0) },
    { label: 'GEO / SCHEMA', val: `${s.geoAndSchema ?? '-'}%`, color: scoreColor(s.geoAndSchema || 0) },
    { label: 'E-E-A-T & LOCAL', val: `${s.eeatLocal ?? '-'}%`, color: scoreColor(s.eeatLocal || 0) },
    { label: 'NETWORK & ASSETS', val: `${s.assetsAndNetwork ?? '-'}%`, color: scoreColor(s.assetsAndNetwork || 0) }
  ];

  cardsEl.innerHTML = cards.map((c) => `
    <div class="admin-stat-card">
      <h5>${c.label}</h5>
      <div class="val" style="color: ${c.color};">${escapeHtml(c.val)}</div>
    </div>
  `).join('');

  detailsEl.innerHTML = `
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 18px; margin-bottom: 18px;">
      <!-- Issues Found -->
      <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 18px;">
        <h4 style="margin: 0 0 10px; color: var(--primary);">⚠️ Issues Found (${audit.criticalCount} Critical, ${audit.warningCount} Warnings)</h4>
        ${audit.issues.length === 0 ? '<p style="color:#15803d; font-size:0.86rem;">✅ Zero critical or warning SEO issues across all pages!</p>' : `
          <div style="max-height: 230px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px;">
            ${audit.issues.map((i) => `
              <div style="font-size: 0.8rem; padding: 7px 10px; border-radius: 6px; background: ${i.severity === 'Critical' ? '#fef2f2' : '#fffbeb'}; border-left: 3px solid ${i.severity === 'Critical' ? '#dc2626' : '#d97706'};">
                <strong>[${escapeHtml(i.severity)}] ${escapeHtml(i.page)}</strong> — ${escapeHtml(i.message)}
              </div>
            `).join('')}
          </div>
        `}
      </div>

      <!-- Search Console Keyword Coverage -->
      <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 18px;">
        <h4 style="margin: 0 0 10px; color: var(--primary);">🔎 Search Console Query Coverage (${audit.sitemapUrls} Sitemap URLs)</h4>
        <div style="display: flex; flex-direction: column; gap: 6px; max-height: 230px; overflow-y: auto;">
          ${(audit.keywordCoverage || []).map((k) => `
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; padding: 6px 10px; background: #f8fafc; border-radius: 6px;">
              <span><strong>${escapeHtml(k.query)}</strong></span>
              <span style="color: ${k.inTitleOrH1 ? '#15803d' : '#b45309'}; font-weight: 600;">
                ${k.inTitleOrH1 ? '✅ In Title/H1' : '⚠️ Expand Target'} (${k.matchingPages.length} pgs)
              </span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>

    <!-- All Pages Technical + Network Matrix -->
    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 18px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <h4 style="margin: 0; color: var(--primary);">📄 Multi-Page Technical SEO, GEO &amp; Network Asset Matrix (${audit.totalPages} Pages)</h4>
        <span style="font-size: 0.75rem; color: var(--text-sub);">Audited: ${escapeHtml(audit.auditedAt)}</span>
      </div>
      <div class="table-responsive">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Page</th>
              <th>Score</th>
              <th>Title / Meta Len</th>
              <th>Words</th>
              <th>Schemas (GEO/Rich)</th>
              <th>Network Weights (HTML / CSS / JS / Img)</th>
            </tr>
          </thead>
          <tbody>
            ${audit.pages.map((p) => `
              <tr>
                <td><strong>${escapeHtml(p.path)}</strong><br><span style="font-size:0.72rem; color:var(--text-sub);">${p.inSitemap ? '✅ Sitemap' : '⚠️ No Sitemap'}</span></td>
                <td><strong style="color:${scoreColor(p.score)};">${p.score}/100</strong></td>
                <td style="font-size:0.78rem;">Title: ${p.titleLen}c<br>Meta: ${p.metaDescLen}c</td>
                <td style="font-size:0.8rem;">${p.wordCount}</td>
                <td style="font-size:0.76rem; max-width:210px;">${p.schemas.length ? p.schemas.map(escapeHtml).join(', ') : '<span style="color:#b91c1c;">None</span>'}</td>
                <td style="font-size:0.76rem; color:var(--text-sub);">
                  ${p.assetsKB.html} KB / ${p.assetsKB.css} KB / ${p.assetsKB.js} KB / ${p.assetsKB.images} KB
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

export async function setupAuditorTrainerPanel(getStateFn) {
  // Load initial skills & cached audit from disk store
  try {
    const [skillsRes, stateRes] = await Promise.all([fetch('/api/skills'), fetch('/api/state')]);
    if (skillsRes.ok) {
      const sd = await skillsRes.json();
      currentSkills = sd.skills || [];
      renderSkillsList();
    }
    if (stateRes.ok) {
      const st = await stateRes.json();
      if (st.lastAudit) {
        currentAudit = st.lastAudit;
        renderAuditDashboard(currentAudit);
      }
    }
  } catch { /* ignore */ }

  document.getElementById('btn-run-deep-audit')?.addEventListener('click', async () => {
    const btn = document.getElementById('btn-run-deep-audit');
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = '⏳ Auditing All Pages...';
    try {
      const r = await fetch('/api/audit/full');
      if (!r.ok) throw new Error('Audit failed');
      currentAudit = await r.json();
      renderAuditDashboard(currentAudit);
      showToast(`✅ Audited ${currentAudit.totalPages} pages! Overall: ${currentAudit.scores.overall}/100`);
    } catch (err) {
      alert('Audit error: ' + err.message);
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  });

  document.getElementById('btn-ai-audit-plan')?.addEventListener('click', async () => {
    const box = document.getElementById('audit-ai-plan-box');
    const content = document.getElementById('audit-ai-plan-content');
    const btn = document.getElementById('btn-ai-audit-plan');
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = '🤖 Analyzing...';
    try {
      if (!currentAudit) {
        const r = await fetch('/api/audit/full');
        currentAudit = await r.json();
        renderAuditDashboard(currentAudit);
      }
      if (box && content) {
        box.style.display = 'block';
        content.innerText = '⏳ Generating AI priority action plan from live audit data...';
      }
      const plan = await callOpenRouter([
        {
          role: 'system',
          content: 'You are a Senior Technical SEO, Schema & GEO Auditor strictly for "Campos Technologies" (NOTE: NEVER spell it "Campus"). Only recommend real missing fixes — do NOT ask to add schemas or keywords that already exist in EXISTING_PAGES_DATA or GSC KEYWORD GAPS. Keep each point concise (2-3 bullets max) so the complete Top 5 finishes cleanly without truncation.'
        },
        {
          role: 'user',
          content: `Analyze this exact live audit of campostechnologies.com (Brand: Campos Technologies, Panaji Goa):
SCORES: ${JSON.stringify(currentAudit.scores)}
ISSUES: ${JSON.stringify(currentAudit.issues)}
EXISTING_PAGES_DATA: ${JSON.stringify(currentAudit.pages.map((p) => ({ path: p.path, titleLen: p.titleLen, metaDescLen: p.metaDescLen, schemas: p.schemas, hasNap: p.hasNap })))}
GSC KEYWORD GAPS: ${JSON.stringify(currentAudit.keywordCoverage)}

List Top 5 real remaining fixes (or high-leverage next growth actions if 100/100) prioritized by Google/AI ranking impact.`
        }
      ], { max_tokens: 2600 });
      if (content) content.innerHTML = formatPlanMarkdownHtml(plan);
    } catch (err) {
      if (content) content.innerText = 'Error: ' + err.message;
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  });

  document.getElementById('btn-close-audit-plan')?.addEventListener('click', () => {
    const box = document.getElementById('audit-ai-plan-box');
    if (box) box.style.display = 'none';
  });

  document.getElementById('btn-add-skill')?.addEventListener('click', async () => {
    const titleEl = document.getElementById('teach-skill-title');
    const ruleEl = document.getElementById('teach-skill-rule');
    const title = titleEl?.value?.trim();
    const rule = ruleEl?.value?.trim();
    if (!title || !rule) {
      return showToast('Enter both Skill Title and Rule to teach the AI.', 'info');
    }
    const r = await fetch('/api/skills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add', title, rule })
    });
    const data = await r.json();
    currentSkills = data.skills || [];
    renderSkillsList();
    titleEl.value = '';
    ruleEl.value = '';
    showToast('🎓 AI Agent learned your new skill!');
  });

  document.getElementById('btn-ask-trained-agent')?.addEventListener('click', async () => {
    const promptEl = document.getElementById('trained-agent-prompt');
    const outEl = document.getElementById('trained-agent-response');
    const q = promptEl?.value?.trim();
    if (!q) return showToast('Type a question or task for your Trained AI Agent.', 'info');

    const btn = document.getElementById('btn-ask-trained-agent');
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = '🤖 Thinking...';
    if (outEl) outEl.innerText = '⏳ Applying your trained skills + live inventory + latest audit...';

    try {
      const { inventory = [] } = getStateFn() || {};
      const stockSummary = inventory.slice(0, 8).map((p) => `${p.title} - ${formatINR(p.price)} (${p.ram}, ${p.storage}) [${p.status}]`).join('\n');
      const reply = await callOpenRouter([
        { role: 'system', content: 'You are the Trained Campos Technologies AI Agent. Always follow your trained skills.' },
        {
          role: 'user',
          content: `LIVE STOCK:\n${stockSummary}\n\nLATEST SITE AUDIT SCORES:\n${JSON.stringify(currentAudit?.scores || 'Not run yet')}\n\nUSER REQUEST:\n${q}`
        }
      ], { max_tokens: 2400 });
      if (outEl) outEl.innerText = reply;
    } catch (err) {
      if (outEl) outEl.innerText = 'Error: ' + err.message;
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  });
}
