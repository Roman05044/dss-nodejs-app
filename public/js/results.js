let currentResults = null;
let currentMethod = 'SAW';
let resultsChart = null;
let sensitivityChart = null;

async function loadResultsData() {
    await loadSensitivityOptions();
    await loadScenarios();
}

document.querySelectorAll('.toggle-btn[data-method]').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.toggle-btn[data-method]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentMethod = btn.dataset.method;
    });
});

document.getElementById('btn-calculate').addEventListener('click', async () => {
    try {
        if (currentMethod === 'ALL') {
            const response = await api('/analysis/calculate-all', { method: 'POST', body: {} });
            renderAppliedRules(response.appliedRules || []);
            renderComparisonResults(response.methods);
            return;
        }
        const response = await api('/analysis/calculate', { method: 'POST', body: { method: currentMethod } });
        const results = response.results;
        const appliedRules = response.appliedRules || [];
        currentResults = results;
        renderAppliedRules(appliedRules);
        renderRanking(results);
        renderChart(results);
        await generateExplanation(results, currentMethod, appliedRules);
        toast(`Обчислення за методом ${currentMethod} завершено`, 'success');
    } catch (err) { toast(err.message, 'error'); }
});

function renderRanking(results) {
    const container = document.getElementById('ranking-table');
    if (!results.length) { container.innerHTML = '<p class="empty-state">Немає результатів</p>'; return; }
    let html = '<table><thead><tr><th>#</th><th>Альтернатива</th><th>Оцінка</th><th>Деталі</th></tr></thead><tbody>';
    results.forEach((r, i) => {
        const rankClass = i === 0 ? 'rank-1' : i === 1 ? 'rank-2' : i === 2 ? 'rank-3' : 'rank-other';
        html += `<tr class="${i === 0 ? 'best-row' : ''}">
            <td><span class="rank-badge ${rankClass}">${r.rank}</span></td>
            <td><strong>${escapeHtml(r.name)}</strong><br><span style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(r.description || '')}</span></td>
            <td><strong style="color:${i === 0 ? 'var(--success)' : 'var(--text-primary)'}">${r.score.toFixed(4)}</strong></td>
            <td>${r.details ? r.details.map(d => `<span style="font-size:0.7rem;color:var(--text-muted)">${escapeHtml(d.criterion)}: ${d.contribution.toFixed(3)}</span>`).join('<br>') : '—'}</td>
        </tr>`;
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

function renderChart(results) {
    const ctx = document.getElementById('results-chart');
    if (resultsChart) resultsChart.destroy();
    const colors = ['#34d399', '#38bdf8', '#fbbf24', '#fb7185', '#60a5fa', '#a78bfa'];
    resultsChart = new Chart(ctx, {
        type: 'bar',
        data: { labels: results.map(r => r.name), datasets: [{ label: `Оцінка (${currentMethod})`, data: results.map(r => r.score), backgroundColor: results.map((_, i) => colors[i % colors.length] + '40'), borderColor: results.map((_, i) => colors[i % colors.length]), borderWidth: 2, borderRadius: 8 }] },
        options: { responsive: true, plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(20, 25, 41, 0.95)', titleColor: '#eef2ff', bodyColor: '#a0aec0', borderColor: 'rgba(68, 76, 106, 0.5)', borderWidth: 1, cornerRadius: 8, padding: 12 } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(68, 76, 106, 0.2)' }, ticks: { color: '#a0aec0' } }, x: { grid: { display: false }, ticks: { color: '#a0aec0' } } } }
    });
}

function renderComparisonResults(allResults) {
    const container = document.getElementById('ranking-table');
    const methods = Object.keys(allResults);
    const altNames = allResults[methods[0]].map(r => r.name);
    let html = '<table><thead><tr><th>Альтернатива</th>';
    methods.forEach(m => html += `<th>${m} (Оцінка)</th><th>${m} (Місце)</th>`);
    html += '</tr></thead><tbody>';
    altNames.forEach(name => {
        html += '<tr>';
        html += `<td><strong>${escapeHtml(name)}</strong></td>`;
        methods.forEach(m => {
            const r = allResults[m].find(x => x.name === name);
            html += `<td>${r ? r.score.toFixed(4) : '—'}</td>`;
            html += `<td><span class="rank-badge ${r && r.rank === 1 ? 'rank-1' : 'rank-other'}">${r ? r.rank : '—'}</span></td>`;
        });
        html += '</tr>';
    });
    html += '</tbody></table>';
    container.innerHTML = html;

    const ctx = document.getElementById('results-chart');
    if (resultsChart) resultsChart.destroy();
    const colors = { SAW: '#34d399', WPM: '#38bdf8', MIN: '#fbbf24' };
    resultsChart = new Chart(ctx, {
        type: 'bar',
        data: { labels: altNames, datasets: methods.map(m => ({ label: m, data: altNames.map(name => { const r = allResults[m].find(x => x.name === name); return r ? r.score : 0; }), backgroundColor: (colors[m] || '#60a5fa') + '40', borderColor: colors[m] || '#60a5fa', borderWidth: 2, borderRadius: 6 })) },
        options: { responsive: true, plugins: { legend: { labels: { color: '#a0aec0' } }, tooltip: { backgroundColor: 'rgba(20,25,41,0.95)', titleColor: '#eef2ff', bodyColor: '#a0aec0', cornerRadius: 8 } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(68,76,106,0.2)' }, ticks: { color: '#a0aec0' } }, x: { grid: { display: false }, ticks: { color: '#a0aec0' } } } }
    });
    document.getElementById('explanation-text').textContent = 'Порівняння всіх методів відображено вище. Перевірте стабільність рейтингу якщо місця збігаються для всіх методів, рішення є надійним.';
}

function renderAppliedRules(appliedRules) {
    const container = document.getElementById('applied-rules-info');
    if (!container) return;
    if (!appliedRules.length) { container.innerHTML = ''; return; }
    let html = `<div class="status-msg" style="background:rgba(251,191,36,0.1);border:1px solid rgba(251,191,36,0.3);border-radius:8px;padding:0.75rem 1rem;margin-bottom:0.5rem">`;
    html += `<strong style="color:#fbbf24">📋 Застосовані правила (${appliedRules.length}):</strong><ul style="margin:0.4rem 0 0 1.2rem;padding:0;list-style:disc">`;
    appliedRules.forEach(r => {
        const affectedText = r.affected === 'adjusted' ? 'коригування' : `відфільтровано: ${r.affected}`;
        html += `<li style="font-size:0.82rem;color:var(--text-secondary);margin:2px 0">${escapeHtml(r.rule)} <span style="opacity:0.7">(${affectedText})</span></li>`;
    });
    html += '</ul></div>';
    container.innerHTML = html;
}

async function generateExplanation(results, method, appliedRules = []) {
    try {
        const data = await api('/analysis/explain', { method: 'POST', body: { results, method, appliedRules } });
        document.getElementById('explanation-text').textContent = data.explanation;
    } catch (err) { document.getElementById('explanation-text').textContent = 'Не вдалося згенерувати пояснення'; }
}

async function loadSensitivityOptions() {
    try {
        const criteria = await api('/criteria');
        const select = document.getElementById('sensitivity-criterion');
        select.innerHTML = criteria.map(c => `<option value="${c.id}">${escapeHtml(c.name)} (${c.weight.toFixed(2)})</option>`).join('');
    } catch (err) { /* silent */ }
}

document.getElementById('btn-sensitivity').addEventListener('click', async () => {
    const critId = document.getElementById('sensitivity-criterion').value;
    if (!critId) { toast('Оберіть критерій', 'error'); return; }
    try {
        const data = await api('/analysis/sensitivity', { method: 'POST', body: { criterion_id: parseInt(critId) } });
        renderSensitivityChart(data);
        toast('Аналіз чутливості завершено', 'success');
    } catch (err) { toast(err.message, 'error'); }
});

function renderSensitivityChart(data) {
    const ctx = document.getElementById('sensitivity-chart');
    if (sensitivityChart) sensitivityChart.destroy();
    const altNames = [...new Set(data.data.flatMap(d => d.rankings.map(r => r.name)))];
    const colors = ['#34d399', '#38bdf8', '#fbbf24', '#fb7185', '#60a5fa'];
    sensitivityChart = new Chart(ctx, {
        type: 'line',
        data: { labels: data.data.map(d => d.weight.toFixed(1)), datasets: altNames.map((name, i) => ({ label: name, data: data.data.map(d => { const r = d.rankings.find(x => x.name === name); return r ? r.score : 0; }), borderColor: colors[i % colors.length], backgroundColor: colors[i % colors.length] + '20', fill: true, tension: 0.4, pointRadius: 3, borderWidth: 2 })) },
        options: { responsive: true, plugins: { title: { display: true, text: `Чутливість до зміни ваги: ${data.criterion}`, color: '#a0aec0', font: { size: 13 } }, legend: { labels: { color: '#a0aec0' } }, tooltip: { backgroundColor: 'rgba(20,25,41,0.95)', titleColor: '#eef2ff', bodyColor: '#a0aec0', cornerRadius: 8 } }, scales: { x: { title: { display: true, text: 'Вага критерію', color: '#5a6788' }, grid: { color: 'rgba(68,76,106,0.2)' }, ticks: { color: '#a0aec0' } }, y: { title: { display: true, text: 'Інтегральна оцінка', color: '#5a6788' }, grid: { color: 'rgba(68,76,106,0.2)' }, ticks: { color: '#a0aec0' } } } }
    });
}

async function loadScenarios() {
    try {
        const scenarios = await api('/scenarios');
        renderScenarios(scenarios);
    } catch (err) { /* silent */ }
}

function renderScenarios(scenarios) {
    const container = document.getElementById('scenarios-list');
    if (!scenarios.length) { container.innerHTML = '<p class="empty-state">Збережених сценаріїв немає</p>'; return; }
    container.innerHTML = scenarios.map(s => `
        <div class="rule-item">
            <input type="checkbox" class="scenario-checkbox" data-id="${s.id}" style="margin-right: 10px; width: 18px; height: 18px; cursor: pointer;">
            <div class="rule-text"><strong>${escapeHtml(s.name)}</strong>
                ${s.description ? `<br><span style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(s.description)}</span>` : ''}
                <br><span style="font-size:0.72rem;color:var(--text-muted)">${s.created_at}</span>
            </div>
            <div class="rule-actions">
                <button class="icon-btn danger" onclick="deleteScenarioItem(${s.id})">🗑️</button>
            </div>
        </div>
    `).join('');
}

document.getElementById('btn-save-scenario').addEventListener('click', async () => {
    openModal('Зберегти сценарій', `
        <label>Назва сценарію</label><input class="input" id="m-scenario-name" placeholder="наприклад: Оптимістичний">
        <label>Опис</label><input class="input" id="m-scenario-desc" placeholder="Короткий опис сценарію">
    `, async () => {
        try {
            const criteria = await api('/criteria');
            const weights = {};
            criteria.forEach(c => weights[c.id] = c.weight);
            await api('/scenarios', { method: 'POST', body: { name: document.getElementById('m-scenario-name').value, description: document.getElementById('m-scenario-desc').value, weights_json: weights } });
            toast('Сценарій збережено', 'success');
            loadScenarios();
        } catch (err) { toast(err.message, 'error'); }
    });
});

document.getElementById('btn-compare-scenarios').addEventListener('click', async () => {
    const selectedIds = Array.from(document.querySelectorAll('.scenario-checkbox:checked')).map(cb => parseInt(cb.dataset.id));
    if (selectedIds.length < 2) {
        toast('Оберіть принаймні 2 сценарії для порівняння', 'warning');
        return;
    }
    try {
        const results = await api('/scenarios/compare', { method: 'POST', body: { ids: selectedIds } });
        renderComparisonResults(results);
        document.getElementById('explanation-text').textContent = 'Порівняння обраних сценаріїв відображено у таблиці рейтингу. Ви можете побачити як змінюються позиції альтернатив залежно від обраного сценарію.';
        toast('Порівняння сценаріїв завершено', 'success');
        document.getElementById('card-ranking').scrollIntoView({ behavior: 'smooth' });
    } catch (err) { toast(err.message, 'error'); }
});

window.deleteScenarioItem = async function(id) {
    if (!confirm('Видалити сценарій?')) return;
    try { await api(`/scenarios/${id}`, { method: 'DELETE' }); toast('Сценарій видалено', 'success'); loadScenarios(); } catch (err) { toast(err.message, 'error'); }
};
