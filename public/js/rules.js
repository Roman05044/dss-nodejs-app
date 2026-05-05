async function loadRulesData() {
    await Promise.all([loadThresholds(), loadRulesList(), loadRuleFieldOptions()]);
}

async function loadThresholds() {
    try {
        const criteria = await api('/criteria');
        const thresholds = await api('/thresholds');
        renderThresholdsForm(criteria, thresholds);
    } catch (err) { toast(err.message, 'error'); }
}

function renderThresholdsForm(criteria, thresholds) {
    const container = document.getElementById('thresholds-form');
    if (!criteria.length) { container.innerHTML = '<p class="empty-state">Спочатку додайте критерії</p>'; return; }
    const thMap = {};
    thresholds.forEach(t => thMap[t.criterion_id] = t);
    container.innerHTML = criteria.map(c => {
        const th = thMap[c.id] || {};
        return `<div class="item-row" style="flex-wrap:wrap;gap:0.5rem">
            <div class="item-info" style="min-width:120px"><div class="item-name">${escapeHtml(c.name)}</div><div class="item-meta">${c.type === 'maximize' ? '↑ MAX' : '↓ MIN'}</div></div>
            <div style="display:flex;gap:0.5rem;align-items:center">
                <label style="font-size:0.75rem;color:var(--text-muted)">Мін:</label>
                <input type="number" class="input input-sm threshold-input" data-crit="${c.id}" data-type="min" value="${th.min_value ?? ''}" placeholder="—" step="0.1">
                <label style="font-size:0.75rem;color:var(--text-muted)">Макс:</label>
                <input type="number" class="input input-sm threshold-input" data-crit="${c.id}" data-type="max" value="${th.max_value ?? ''}" placeholder="—" step="0.1">
            </div></div>`;
    }).join('');
}

document.getElementById('btn-save-thresholds').addEventListener('click', async () => {
    const inputs = document.querySelectorAll('.threshold-input');
    const grouped = {};
    inputs.forEach(inp => {
        const critId = inp.dataset.crit;
        if (!grouped[critId]) grouped[critId] = {};
        grouped[critId][inp.dataset.type] = inp.value !== '' ? parseFloat(inp.value) : null;
    });
    try {
        for (const [critId, vals] of Object.entries(grouped)) {
            if (vals.min !== null || vals.max !== null) {
                await api('/thresholds', { method: 'POST', body: { criterion_id: parseInt(critId), min_value: vals.min, max_value: vals.max } });
            }
        }
        toast('Пороги збережено!', 'success');
        await showThresholdPreview();
    } catch (err) { toast(err.message, 'error'); }
});

async function showThresholdPreview() {
    try {
        const result = await api('/thresholds/apply');
        const preview = document.getElementById('threshold-preview');
        let html = '';
        if (result.filtered.length) {
            html += `<div class="status-msg error" style="margin-bottom:0.5rem">⚠️ Відфільтровано: ${result.filtered.length} альтернатив</div>`;
            result.filtered.forEach(f => { html += `<div class="item-row" style="opacity:0.6"><div class="item-info"><div class="item-name">❌ ${escapeHtml(f.name)}</div><div class="item-meta">${f.reasons.join('; ')}</div></div></div>`; });
        }
        if (result.passed.length) { html += `<div class="status-msg success">✅ Пройшли: ${result.passed.map(p => p.name).join(', ')}</div>`; }
        preview.innerHTML = html;
    } catch (err) { toast(err.message, 'error'); }
}

async function loadRuleFieldOptions() {
    try {
        const criteria = await api('/criteria');
        const select = document.getElementById('rule-field');
        select.innerHTML = criteria.map(c => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join('');
    } catch (err) { /* silent */ }
}

document.getElementById('rule-action').addEventListener('change', e => {
    document.getElementById('rule-adjust-val').style.display = e.target.value === 'adjust' ? '' : 'none';
});

document.getElementById('btn-add-rule').addEventListener('click', async () => {
    const field = document.getElementById('rule-field').value;
    const op = document.getElementById('rule-op').value;
    const value = document.getElementById('rule-value').value;
    const action = document.getElementById('rule-action').value;
    const adjustVal = document.getElementById('rule-adjust-val').value;
    const desc = document.getElementById('rule-desc').value;
    if (!field || !value) { toast('Заповніть всі поля', 'error'); return; }
    try {
        await api('/rules', { method: 'POST', body: { condition_field: field, condition_op: op, condition_value: parseFloat(value), action_type: action, action_value: action === 'adjust' ? parseFloat(adjustVal || 0) : 0, description: desc || `IF ${field} ${op} ${value} THEN ${action}` } });
        toast('Правило додано', 'success');
        document.getElementById('rule-value').value = '';
        document.getElementById('rule-desc').value = '';
        loadRulesList();
    } catch (err) { toast(err.message, 'error'); }
});

async function loadRulesList() {
    try {
        const rules = await api('/rules');
        const container = document.getElementById('rules-list');
        if (!rules.length) { container.innerHTML = '<p class="empty-state">Правил поки немає</p>'; return; }
        container.innerHTML = rules.map(r => `
            <div class="rule-item"><div class="rule-text"><span class="rule-status ${r.active ? 'active' : 'inactive'}"></span>
                <strong>IF</strong> ${escapeHtml(r.condition_field)} ${escapeHtml(r.condition_op)} ${r.condition_value}
                <strong>THEN</strong> ${r.action_type === 'filter' ? '🚫 Фільтрувати' : `📝 Корегувати (${r.action_value > 0 ? '+' : ''}${r.action_value})`}
                ${r.description ? `<br><span style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(r.description)}</span>` : ''}
            </div><div class="rule-actions">
                <button class="icon-btn" onclick="toggleRuleActive(${r.id})">${r.active ? '⏸️' : '▶️'}</button>
                <button class="icon-btn danger" onclick="deleteRuleItem(${r.id})">🗑️</button>
            </div></div>`).join('');
    } catch (err) { toast(err.message, 'error'); }
}

window.toggleRuleActive = async function(id) {
    try { await api(`/rules/${id}/toggle`, { method: 'PATCH' }); loadRulesList(); } catch (err) { toast(err.message, 'error'); }
};

window.deleteRuleItem = async function(id) {
    if (!confirm('Видалити правило?')) return;
    try { await api(`/rules/${id}`, { method: 'DELETE' }); toast('Правило видалено', 'success'); loadRulesList(); } catch (err) { toast(err.message, 'error'); }
};
