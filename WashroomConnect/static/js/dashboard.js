/**
 * Washroom Connect - Student Pages Controller
 * Handles Landing Stats, Student Dashboard, Washroom Locator,
 * Washroom Details, Issue Reporting, and Complaint Tracking.
 */

(function () {
  const { apiFetch, escapeHtml, formatDate, showAlert, hideAlert } = window.WashroomApp;

  // 1. Landing page live overview stats
  if (document.getElementById('landing-stats')) {
    apiFetch('/api/dashboard/stats')
      .then((stats) => {
        document.getElementById('home-washrooms').textContent = stats.total_washrooms;
        document.getElementById('home-buildings').textContent = stats.total_buildings;
        document.getElementById('home-pending').textContent = stats.pending_complaints;
        document.getElementById('home-resolved').textContent = stats.resolved_complaints;
      })
      .catch(() => {});
  }

  const pageEl = document.querySelector('[data-page]');
  if (!pageEl) return;
  const page = pageEl.getAttribute('data-page');

  // 2. Student Dashboard
  if (page === 'dashboard') {
    apiFetch('/api/dashboard/stats')
      .then((stats) => {
        document.getElementById('stat-washrooms').textContent = stats.total_washrooms;
        document.getElementById('stat-buildings').textContent = stats.total_buildings;
        document.getElementById('stat-total').textContent = stats.total_complaints;
        document.getElementById('stat-pending').textContent = stats.pending_complaints;
        document.getElementById('stat-resolved').textContent = stats.resolved_complaints;

        const tbody = document.getElementById('recent-complaints-body');
        if (!stats.recent_complaints.length) {
          tbody.innerHTML = '<tr><td colspan="4" class="muted">No complaints submitted yet.</td></tr>';
          return;
        }
        tbody.innerHTML = stats.recent_complaints
          .map(
            (c) => `
          <tr>
            <td class="mono"><a class="text-link" href="/tracking?id=${encodeURIComponent(c.complaint_id)}">${escapeHtml(c.complaint_id)}</a></td>
            <td>
              <strong>${escapeHtml(c.category)}</strong>
              <div class="muted small">${escapeHtml(c.building)} &middot; ${escapeHtml(c.floor)} &middot; ${escapeHtml(formatDate(c.created_at))}</div>
            </td>
            <td>${escapeHtml(c.priority)}</td>
            <td class="text-right">${escapeHtml(c.status)}</td>
          </tr>`
          )
          .join('');
      })
      .catch((err) => {
        document.getElementById('recent-complaints-body').innerHTML = `<tr><td colspan="4" class="critical">${escapeHtml(err.message)}</td></tr>`;
      });
  }

  // 3. Washroom Locator (Building -> Floor -> Washroom)
  if (page === 'locator') {
    const buildingSel = document.getElementById('filter-building');
    const floorSel = document.getElementById('filter-floor');
    const genderSel = document.getElementById('filter-gender');
    const listEl = document.getElementById('washroom-list');
    const countEl = document.getElementById('locator-count');

    function statusBadgeClass(status) {
      if (status === 'Operational') return 'status-badge status-badge-ok';
      if (status === 'Partially Operational') return 'status-badge status-badge-warn';
      if (status === 'Maintenance Scheduled') return 'status-badge status-badge-orange';
      if (status === 'Temporarily Closed') return 'status-badge status-badge-danger';
      return 'status-badge';
    }

    function syncActiveSelectStyles() {
      buildingSel.classList.toggle('select-active', Boolean(buildingSel.value));
      floorSel.classList.toggle('select-active', Boolean(floorSel.value));
      genderSel.classList.toggle('select-active', Boolean(genderSel.value));
    }

    async function loadWashrooms(resetFloor = false) {
      if (resetFloor) floorSel.value = '';
      const params = new URLSearchParams();
      if (buildingSel.value) params.set('building', buildingSel.value);
      if (floorSel.value) params.set('floor', floorSel.value);
      if (genderSel.value) params.set('gender', genderSel.value);

      const data = await apiFetch(`/api/washrooms?${params.toString()}`);

      const currentB = buildingSel.value;
      buildingSel.innerHTML =
        '<option value="">All Buildings</option>' +
        data.buildings.map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
      buildingSel.value = currentB;

      const currentF = floorSel.value;
      floorSel.innerHTML =
        '<option value="">All Floors</option>' +
        data.floors.map((f) => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('');
      floorSel.value = data.floors.includes(currentF) ? currentF : '';
      syncActiveSelectStyles();

      const total = data.washrooms.length;
      countEl.textContent = `Showing ${total} ${total === 1 ? 'washroom' : 'washrooms'}`;
      if (!total) {
        listEl.innerHTML = `
          <div class="card full-width" style="text-align:center;padding:32px;">
            <p><strong>No washrooms match your filters</strong></p>
            <p class="muted small mt-xs">Try adjusting a filter or resetting to view all campus washrooms.</p>
            <button type="button" id="empty-reset-btn" class="btn btn-primary mt-md">Show All Washrooms</button>
          </div>`;
        const emptyBtn = document.getElementById('empty-reset-btn');
        if (emptyBtn) {
          emptyBtn.addEventListener('click', () => {
            buildingSel.value = '';
            floorSel.value = '';
            genderSel.value = '';
            loadWashrooms(true);
          });
        }
        return;
      }

      listEl.innerHTML = data.washrooms
        .map((w) => {
          const facilities = Array.isArray(w.facilities) ? w.facilities : [];
          const facilitiesHtml = facilities.length
            ? `<ul class="facility-chips">${facilities
                .map((f) => `<li class="facility-chip">${escapeHtml(f)}</li>`)
                .join('')}</ul>`
            : '<p class="muted small mt-xs">None listed</p>';
          const openReports = Number(w.unresolved_count || 0);
          const reportsHtml =
            openReports > 0
              ? `<span class="status-badge status-badge-warn">${openReports} open ${openReports === 1 ? 'report' : 'reports'}</span>`
              : '<span class="small" style="color:var(--success);font-weight:500;">No open reports</span>';

          return `
        <article class="card locator-card">
          <div>
            <div class="locator-card-head">
              <div>
                <h3><a class="locator-card-title" href="/washrooms/${encodeURIComponent(w.id)}">${escapeHtml(w.washroom_name)}</a></h3>
                <p class="mono muted small mt-xs">${escapeHtml(w.washroom_code)} &middot; ${escapeHtml(w.floor)} &middot; ${escapeHtml(w.block)}</p>
              </div>
              <span class="${statusBadgeClass(w.operational_status)}">${escapeHtml(w.operational_status)}</span>
            </div>
            <p class="locator-meta">
              <strong>${escapeHtml(w.building)}</strong> &middot; ${escapeHtml(w.gender_category)} &middot; ${escapeHtml(w.accessibility)}
            </p>
            <div class="facility-section">
              <p class="muted small">Facilities</p>
              ${facilitiesHtml}
            </div>
          </div>
          <div class="locator-card-foot">
            <div>${reportsHtml}</div>
            <div class="locator-card-actions">
              <a class="btn btn-secondary btn-xs" href="/report?washroom_id=${encodeURIComponent(w.id)}">Report Issue</a>
              <a class="btn btn-accent-soft btn-xs" href="/washrooms/${encodeURIComponent(w.id)}">View Details &rarr;</a>
            </div>
          </div>
        </article>`;
        })
        .join('');
    }

    buildingSel.addEventListener('change', () => loadWashrooms(true));
    floorSel.addEventListener('change', () => loadWashrooms(false));
    genderSel.addEventListener('change', () => loadWashrooms(false));
    document.getElementById('reset-locator-btn').addEventListener('click', () => {
      buildingSel.value = '';
      floorSel.value = '';
      genderSel.value = '';
      loadWashrooms(true);
    });
    loadWashrooms();
  }

  // 4. Washroom Details
  if (page === 'details') {
    const washroomId = pageEl.getAttribute('data-washroom-id');

    function opBadgeClass(status) {
      if (status === 'Operational') return 'status-badge status-badge-ok';
      if (status === 'Partially Operational') return 'status-badge status-badge-warn';
      if (status === 'Maintenance Scheduled') return 'status-badge status-badge-orange';
      if (status === 'Temporarily Closed') return 'status-badge status-badge-danger';
      return 'status-badge';
    }

    function complaintBadgeClass(status) {
      if (status === 'Resolved') return 'status-badge status-badge-ok';
      if (status === 'In Progress') return 'status-badge status-badge-orange';
      if (status === 'Under Review') return 'status-badge status-badge-warn';
      return 'status-badge';
    }

    const historyCache = {};

    apiFetch(`/api/washrooms/${encodeURIComponent(washroomId)}`)
      .then((data) => {
        const w = data.washroom;
        const facilities = Array.isArray(w.facilities) ? w.facilities : [];
        const facilitiesHtml = facilities.length
          ? `<ul class="facility-chips">${facilities
              .map((f) => `<li class="facility-chip">${escapeHtml(f)}</li>`)
              .join('')}</ul>`
          : '<p class="muted small mt-xs">No facilities listed for this washroom.</p>';
        const notes = (w.maintenance_notes || '').trim();

        document.getElementById('washroom-detail-card').innerHTML = `
          <div class="section-header-row" style="margin-bottom:18px;">
            <div>
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
                <h1>${escapeHtml(w.washroom_name)}</h1>
                <span class="${opBadgeClass(w.operational_status)}">${escapeHtml(w.operational_status)}</span>
              </div>
              <p class="mono muted small mt-xs">${escapeHtml(w.washroom_code)} &middot; ${escapeHtml(w.building)} &middot; ${escapeHtml(w.floor)} &middot; ${escapeHtml(w.block)}</p>
            </div>
            <a href="/report?washroom_id=${encodeURIComponent(w.id)}" class="btn btn-primary">Report an Issue Here</a>
          </div>
          <div class="detail-section detail-meta-grid">
            <div>
              <p class="muted small">Building &amp; Location</p>
              <p class="mt-xs"><strong>${escapeHtml(w.building)}</strong></p>
              <p class="muted small">${escapeHtml(w.floor)} &middot; ${escapeHtml(w.block)}</p>
            </div>
            <div>
              <p class="muted small">Category &amp; Accessibility</p>
              <p class="mt-xs"><strong>${escapeHtml(w.accessibility)}</strong></p>
              <p class="muted small">${escapeHtml(w.gender_category)}</p>
            </div>
          </div>
          <div class="detail-section">
            <p class="small"><strong>Maintenance Notes</strong></p>
            <div class="maintenance-note-box ${notes ? '' : 'muted'}">
              ${escapeHtml(notes || 'No active maintenance notes recorded for this washroom.')}
            </div>
          </div>
          <div class="detail-section" style="padding-bottom:0;">
            <p class="small"><strong>Available Facilities</strong> <span class="muted">(${facilities.length} listed)</span></p>
            ${facilitiesHtml}
          </div>
        `;

        const compEl = document.getElementById('washroom-complaints-list');
        if (!data.unresolved_complaints.length) {
          compEl.innerHTML = '<p class="small" style="padding:24px 22px;color:var(--success);font-weight:500;">No open maintenance reports for this washroom.</p>';
          return;
        }

        compEl.innerHTML = data.unresolved_complaints
          .map(
            (c) => `
          <div class="report-item">
            <button type="button" class="report-trigger" data-complaint-id="${escapeHtml(c.complaint_id)}" aria-expanded="false">
              <div>
                <p class="small">
                  <span class="mono accent"><strong>${escapeHtml(c.complaint_id)}</strong></span>
                  &middot; <strong>${escapeHtml(c.category)}</strong>
                </p>
                <p class="muted small mt-xs">${escapeHtml(c.description)}</p>
                <p class="muted small mt-xs">Reported ${escapeHtml(formatDate(c.created_at))} &middot; <span class="accent" data-toggle-label>View status history &rarr;</span></p>
              </div>
              <div style="text-align:right;flex-shrink:0;">
                <span class="${complaintBadgeClass(c.status)}">${escapeHtml(c.status)}</span>
                <p class="muted small mt-xs">${escapeHtml(c.priority)}</p>
              </div>
            </button>
            <div class="report-history-panel hidden" data-history-panel="${escapeHtml(c.complaint_id)}"></div>
          </div>`
          )
          .join('');

        compEl.querySelectorAll('.report-trigger').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const cid = btn.getAttribute('data-complaint-id');
            const panel = compEl.querySelector(`[data-history-panel="${CSS.escape(cid)}"]`);
            const labelEl = btn.querySelector('[data-toggle-label]');
            const isOpen = btn.getAttribute('aria-expanded') === 'true';

            if (isOpen) {
              btn.setAttribute('aria-expanded', 'false');
              panel.classList.add('hidden');
              if (labelEl) labelEl.innerHTML = 'View status history &rarr;';
              return;
            }

            btn.setAttribute('aria-expanded', 'true');
            panel.classList.remove('hidden');
            if (labelEl) labelEl.textContent = 'Hide status history';

            if (!historyCache[cid]) {
              panel.innerHTML = '<p class="muted small">Loading status history...</p>';
              try {
                const detailRes = await apiFetch(`/api/complaints/${encodeURIComponent(cid)}`);
                historyCache[cid] = detailRes.complaint;
              } catch (err) {
                panel.innerHTML = `<p class="critical small">${escapeHtml(err.message)}</p>`;
                return;
              }
            }

            const comp = historyCache[cid];
            const remarks = (comp.admin_remarks || '').trim();
            const remarksHtml = remarks
              ? `<div class="remarks-box"><p class="small"><strong>Administrator Remarks</strong></p><p class="small mt-xs">${escapeHtml(remarks)}</p></div>`
              : '';
            const items = (comp.history || [])
              .map(
                (h) => `
              <li>
                <strong>${escapeHtml(h.previous_status ? `${h.previous_status} → ${h.new_status}` : h.new_status)}</strong>
                <span class="mono muted small"> &middot; ${escapeHtml(formatDate(h.created_at))}</span>
                ${h.remarks ? `<p class="muted small">${escapeHtml(h.remarks)}</p>` : ''}
                ${h.updated_by ? `<p class="muted small">Updated by ${escapeHtml(h.updated_by)}</p>` : ''}
              </li>`
              )
              .join('');

            panel.innerHTML = `
              ${remarksHtml}
              <p class="small"><strong>Status Updates &amp; History</strong></p>
              ${items ? `<ol class="timeline mt-sm">${items}</ol>` : '<p class="muted small mt-xs">No status updates recorded yet.</p>'}
              <p class="mt-sm"><a class="text-link small" href="/tracking?id=${encodeURIComponent(cid)}">Open full tracking view &rarr;</a></p>
            `;
          });
        });
      })
      .catch((err) => {
        document.getElementById('washroom-detail-card').innerHTML = `<p class="critical">${escapeHtml(err.message)}</p>`;
      });
  }

  // 5. Issue Reporting Form
  if (page === 'report') {
    const urlParams = new URLSearchParams(window.location.search);
    const presetWashroom = urlParams.get('washroom_id') || '';
    const presetCategory = urlParams.get('category') || '';

    const buildingSel = document.getElementById('report_building');
    const floorSel = document.getElementById('report_floor');
    const washroomSel = document.getElementById('washroom_id');
    const categorySel = document.getElementById('category');
    const prioritySel = document.getElementById('priority');
    const safetyNotice = document.getElementById('safety-notice');
    const alertEl = document.getElementById('report-alert');
    const formEl = document.getElementById('issue-report-form');
    const successEl = document.getElementById('report-success');
    const submitBtn = document.getElementById('submit-report-btn');

    let allWashrooms = [];
    let isSubmitting = false;

    function syncPriorityFromCategory() {
      const opt = categorySel.options[categorySel.selectedIndex];
      if (!opt) return;
      const suggested = opt.getAttribute('data-priority');
      const isSafety = opt.getAttribute('data-safety') === '1';
      if (suggested) prioritySel.value = suggested;
      safetyNotice.classList.toggle('hidden', !isSafety);
    }

    function renderFloorOptions() {
      const b = buildingSel.value;
      const prevFloor = floorSel.value;
      const scoped = b ? allWashrooms.filter((w) => w.building === b) : allWashrooms;
      const nextFloors = Array.from(new Set(scoped.map((w) => w.floor))).sort();
      floorSel.innerHTML =
        `<option value="">${b ? `All floors in ${escapeHtml(b)}` : 'All floors'}</option>` +
        nextFloors.map((f) => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('');
      floorSel.value = nextFloors.includes(prevFloor) ? prevFloor : '';
    }

    function renderWashroomOptions() {
      const b = buildingSel.value;
      const f = floorSel.value;
      const prevId = washroomSel.value;
      const filtered = allWashrooms.filter((w) => (!b || w.building === b) && (!f || w.floor === f));
      washroomSel.innerHTML =
        '<option value="">Select washroom...</option>' +
        filtered
          .map((w) => `<option value="${w.id}">${escapeHtml(w.washroom_code)} — ${escapeHtml(w.washroom_name)} (${escapeHtml(w.floor)})</option>`)
          .join('');
      const stillValid = filtered.some((w) => String(w.id) === prevId);
      washroomSel.value = stillValid ? prevId : '';
    }

    apiFetch('/api/washrooms').then((data) => {
      allWashrooms = data.washrooms;
      buildingSel.innerHTML =
        '<option value="">All sample buildings</option>' +
        data.buildings.map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
      renderFloorOptions();
      renderWashroomOptions();

      if (presetWashroom) {
        const match = allWashrooms.find((w) => String(w.id) === presetWashroom);
        if (match) {
          buildingSel.value = match.building;
          renderFloorOptions();
          floorSel.value = match.floor;
          renderWashroomOptions();
          washroomSel.value = String(match.id);
        }
      }
    });

    if (presetCategory) {
      categorySel.value = presetCategory;
      syncPriorityFromCategory();
    }

    buildingSel.addEventListener('change', () => {
      renderFloorOptions();
      renderWashroomOptions();
    });
    floorSel.addEventListener('change', renderWashroomOptions);
    washroomSel.addEventListener('change', () => {
      const found = allWashrooms.find((w) => String(w.id) === washroomSel.value);
      if (found) {
        buildingSel.value = found.building;
        renderFloorOptions();
        floorSel.value = found.floor;
        renderWashroomOptions();
        washroomSel.value = String(found.id);
      }
    });
    categorySel.addEventListener('change', syncPriorityFromCategory);

    document.getElementById('submit-another-btn').addEventListener('click', () => {
      successEl.classList.add('hidden');
      formEl.classList.remove('hidden');
      formEl.reset();
      renderFloorOptions();
      renderWashroomOptions();
      safetyNotice.classList.add('hidden');
    });

    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;
      hideAlert(alertEl);

      const reporterName = document.getElementById('reporter_name').value.trim();
      const selectedId = Number(washroomSel.value);
      const descriptionText = document.getElementById('description').value.trim();

      if (reporterName.length < 2) {
        showAlert(alertEl, 'Please enter your name or display name (at least 2 characters).');
        return;
      }
      if (!selectedId || !allWashrooms.some((w) => w.id === selectedId)) {
        showAlert(alertEl, 'Please select a valid washroom before submitting.');
        return;
      }
      if (!categorySel.value) {
        showAlert(alertEl, 'Please select an issue category.');
        return;
      }
      if (descriptionText.length < 10) {
        showAlert(alertEl, 'Please enter a brief description of at least 10 characters.');
        return;
      }

      isSubmitting = true;
      const originalLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting Report...';

      try {
        const res = await apiFetch('/api/complaints', {
          method: 'POST',
          body: JSON.stringify({
            reporter_name: reporterName,
            washroom_id: selectedId,
            category: categorySel.value,
            priority: prioritySel.value,
            description: descriptionText,
          }),
        });
        const created = res.complaint;
        document.getElementById('created-complaint-id').textContent = created.complaint_id;
        const summaryEl = document.getElementById('created-complaint-summary');
        const locEl = document.getElementById('created-complaint-location');
        if (summaryEl) {
          summaryEl.textContent = `${created.category} · Priority: ${created.priority}`;
        }
        if (locEl) {
          locEl.textContent = `${created.washroom_name} (${created.building} · ${created.floor})`;
        }
        document.getElementById('created-track-link').href = `/tracking?id=${encodeURIComponent(created.complaint_id)}`;
        formEl.classList.add('hidden');
        successEl.classList.remove('hidden');
      } catch (err) {
        showAlert(alertEl, err.message);
      } finally {
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    });
  }

  // 6. Complaint Tracking
  if (page === 'tracking') {
    const inputEl = document.getElementById('track-input');
    const alertEl = document.getElementById('tracking-alert');
    const resultEl = document.getElementById('tracking-result');
    const PIPELINE = ['Submitted', 'Under Review', 'In Progress', 'Resolved'];
    let activeTrackedId = null;

    function statusBadge(status) {
      if (status === 'Resolved') return 'status-badge status-badge-ok';
      if (status === 'In Progress') return 'status-badge status-badge-orange';
      if (status === 'Under Review') return 'status-badge status-badge-warn';
      return 'status-badge';
    }

    function renderProgress(c) {
      if (c.status === 'Rejected') {
        const seen = new Set();
        (c.history || []).forEach((h) => {
          if (h.previous_status && PIPELINE.includes(h.previous_status) && h.previous_status !== 'Resolved') {
            seen.add(h.previous_status);
          }
          if (h.new_status && PIPELINE.includes(h.new_status) && h.new_status !== 'Resolved') {
            seen.add(h.new_status);
          }
        });
        if (!seen.size) seen.add('Submitted');
        const reached = PIPELINE.filter((s) => s !== 'Resolved' && seen.has(s));

        return `
          <div class="maintenance-note-box mt-sm">
            <strong>Closed as Rejected (Alternative Outcome)</strong>
            <p class="muted small mt-xs">This report was closed during review and did not proceed to resolution.</p>
          </div>
          <ol class="progress-grid mt-sm">
            ${reached
              .map(
                (step, i) => `
              <li class="progress-step progress-step-done">
                <div class="progress-step-top"><span class="mono">0${i + 1}</span><span>Completed</span></div>
                <strong>${escapeHtml(step)}</strong>
              </li>`
              )
              .join('')}
            <li class="progress-step progress-step-rejected" aria-current="step">
              <div class="progress-step-top"><span class="mono">Outcome</span><span>Current</span></div>
              <strong>Rejected</strong>
            </li>
          </ol>`;
      }

      const activeIdx = PIPELINE.indexOf(c.status);
      return `
        <ol class="progress-grid mt-sm">
          ${PIPELINE.map((step, i) => {
            const isCurrent = i === activeIdx;
            const isDone = i < activeIdx;
            const cls =
              isCurrent && step === 'Resolved'
                ? 'progress-step progress-step-done-current'
                : isCurrent
                ? 'progress-step progress-step-current'
                : isDone
                ? 'progress-step progress-step-done'
                : 'progress-step progress-step-pending';
            const stateLabel = isCurrent ? 'Current' : isDone ? 'Completed' : 'Pending';
            return `
              <li class="${cls}" ${isCurrent ? 'aria-current="step"' : ''}>
                <div class="progress-step-top"><span class="mono">0${i + 1}</span><span>${stateLabel}</span></div>
                <strong>${escapeHtml(step)}</strong>
              </li>`;
          }).join('')}
        </ol>`;
    }

    async function lookup(rawId, options = {}) {
      hideAlert(alertEl);
      const entered = String(rawId || '').trim();
      if (!entered) {
        showAlert(alertEl, 'Enter a report ID such as WC-2026-1001.');
        return;
      }
      if (options.updateInput) {
        inputEl.value = entered;
      }

      try {
        const { complaint: c } = await apiFetch(`/api/complaints/${encodeURIComponent(entered)}`);
        activeTrackedId = c.complaint_id;
        inputEl.value = c.complaint_id;

        const historyItems = (c.history || [])
          .map(
            (h) => `
          <li>
            <strong>${escapeHtml(h.previous_status ? `${h.previous_status} → ${h.new_status}` : h.new_status)}</strong>
            <span class="mono muted small"> &middot; ${escapeHtml(formatDate(h.created_at))}</span>
            ${h.remarks ? `<p class="muted small">${escapeHtml(h.remarks)}</p>` : ''}
            ${h.updated_by ? `<p class="muted small">Updated by ${escapeHtml(h.updated_by)}</p>` : ''}
          </li>`
          )
          .join('');
        const adminRemarks = (c.admin_remarks || '').trim();

        resultEl.innerHTML = `
          <div class="card">
            <div class="section-header-row">
              <div>
                <p class="mono accent"><strong>${escapeHtml(c.complaint_id)}</strong> &nbsp;<span class="${statusBadge(c.status)}">${escapeHtml(c.status)}</span></p>
                <h2 class="mt-xs">${escapeHtml(c.category)}</h2>
                <p class="muted small mt-xs">${escapeHtml(c.washroom_name)} (${escapeHtml(c.washroom_code || '')}) &middot; ${escapeHtml(c.building)} &middot; ${escapeHtml(c.floor)}</p>
              </div>
              <div style="text-align:right;">
                <p class="small"><strong>Priority:</strong> ${escapeHtml(c.priority)}</p>
                <button type="button" id="refresh-tracking-btn" class="btn btn-secondary btn-xs mt-xs">Refresh Status</button>
              </div>
            </div>
            <div class="detail-section mt-md">
              <p class="small"><strong>Status Progress</strong> &middot; <span class="muted">Current: ${escapeHtml(c.status)}</span></p>
              ${renderProgress(c)}
            </div>
            <div class="detail-section">
              <p class="small"><strong>Issue Description</strong></p>
              <p class="mt-xs">${escapeHtml(c.description)}</p>
              <p class="muted small mono mt-sm">Submitted: ${escapeHtml(formatDate(c.created_at))} &middot; Last Updated: ${escapeHtml(formatDate(c.updated_at))}</p>
            </div>
            ${adminRemarks ? `<div class="remarks-box"><p class="small"><strong>Administrator Remarks</strong></p><p class="small mt-xs">${escapeHtml(adminRemarks)}</p></div>` : ''}
            <div class="detail-section" style="padding-bottom:0;">
              <h3>Status History</h3>
              ${historyItems ? `<ol class="timeline mt-sm">${historyItems}</ol>` : '<p class="muted small mt-xs">No status history entries recorded yet.</p>'}
            </div>
          </div>`;
        resultEl.classList.remove('hidden');

        const refreshBtn = document.getElementById('refresh-tracking-btn');
        if (refreshBtn) {
          refreshBtn.addEventListener('click', () => lookup(c.complaint_id));
        }
      } catch (err) {
        activeTrackedId = null;
        resultEl.classList.add('hidden');
        // Preserve entered ID in inputEl without altering it
        showAlert(alertEl, `Report Not Found: No maintenance report matches "${entered}". Check the report ID (e.g., WC-2026-1001) and try again.`);
      }
    }

    document.getElementById('tracking-form').addEventListener('submit', (e) => {
      e.preventDefault();
      lookup(inputEl.value);
    });

    document.querySelectorAll('.sample-id-btn').forEach((btn) => {
      btn.addEventListener('click', () => lookup(btn.getAttribute('data-id'), { updateInput: true }));
    });

    window.addEventListener('focus', () => {
      if (activeTrackedId) lookup(activeTrackedId);
    });

    const initialId = new URLSearchParams(window.location.search).get('id');
    if (initialId) lookup(initialId, { updateInput: true });
  }
})();
