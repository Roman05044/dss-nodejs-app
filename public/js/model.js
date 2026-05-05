async function loadModelData() {
    await Promise.all([loadAlternatives(), loadCriteria(), loadMatrix()]);
}

async function loadAlternatives() {
    try {
        const alts = await api('/alternatives');
        renderAlternatives(alts);
    } catch (err) { toast(err.message, 'error'); }
}

function renderAlternatives(alts) {
    const list = document.getElementById('alternatives-list');
    if (!alts.length) { list.innerHTML = '<p class="empty-state">Додайте альтернативи</p>'; return; }
    list.innerHTML = alts.map(a => `
        <div class="item-row">
            <div class="item-info">
                <div class="item-name">${escapeHtml(a.name)}</div>
                <div class="item-meta">${escapeHtml(a.description) || '—'}</div>
            </div>
            <div class="item-actions">
                <button class="icon-btn" onclick="editAlternative(${a.id}, '${escapeHtml(a.name)}', '${escapeHtml(a.description)}')">✏️</button>
                <button class="icon-btn danger" onclick="deleteAlternative(${a.id})">🗑️</button>
            </div>
        </div>
    `).join('');
}

document.getElementById('btn-add-alt').addEventListener('click', () => {
    openModal('Нова альтернатива', `
        <label>Назва</label>
        <input class="input" id="m-alt-name" placeholder="Назва альтернативи">
        <label>Опис</label>
        <input class="input" id="m-alt-desc" placeholder="Короткий опис">
    `, async () => {
        const name = document.getElementById('m-alt-name').value;
        const description = document.getElementById('m-alt-desc').value;
        if (!name.trim()) { toast('Введіть назву', 'error'); return; }
        try {
            await api('/alternatives', { method: 'POST', body: { name, description } });
            toast('Альтернативу додано', 'success');
            loadModelData();
        } catch (err) { toast(err.message, 'error'); }
    });
});

window.editAlternative = function(id, name, desc) {
    openModal('Редагувати альтернативу', `
        <label>Назва</label>
        <input class="input" id="m-alt-name" value="${name}">
        <label>Опис</label>
        <input class="input" id="m-alt-desc" value="${desc}">
    `, async () => {
        try {
            await api(`/alternatives/${id}`, { method: 'PUT', body: {
                name: document.getElementById('m-alt-name').value,
                description: document.getElementById('m-alt-desc').value
            }});
            toast('Альтернативу оновлено', 'success');
            loadModelData();
        } catch (err) { toast(err.message, 'error'); }
    });
};

window.deleteAlternative = async function(id) {
    if (!confirm('Видалити цю альтернативу?')) return;
    try {
        await api(`/alternatives/${id}`, { method: 'DELETE' });
        toast('Альтернативу видалено', 'success');
        loadModelData();
    } catch (err) { toast(err.message, 'error'); }
};

async function loadCriteria() {
    try {
        const crits = await api('/criteria');
        renderCriteria(crits);
    } catch (err) { toast(err.message, 'error'); }
}

function renderCriteria(crits) {
    const list = document.getElementById('criteria-list');
    if (!crits.length) { list.innerHTML = '<p class="empty-state">Додайте критерії</p>'; return; }
    list.innerHTML = crits.map(c => `
        <div class="item-row">
            <div class="item-info">
                <div class="item-name">
                    ${escapeHtml(c.name)}
                    <span class="chip ${c.type === 'maximize' ? 'chip-max' : 'chip-min'}">${c.type === 'maximize' ? 'MAX' : 'MIN'}</span>
                </div>
                <div class="item-meta">
                    <div class="weight-slider">
                        <input type="range" min="0" max="100" value="${Math.round(c.weight * 100)}"
                            onchange="updateWeight(${c.id}, this.value)" oninput="this.nextElementSibling.textContent = (this.value/100).toFixed(2)">
                        <span class="weight-value">${c.weight.toFixed(2)}</span>
                    </div>
                </div>
            </div>
            <div class="item-actions">
                <button class="icon-btn" onclick="editCriterion(${c.id}, '${escapeHtml(c.name)}', '${c.type}', ${c.weight}, '${escapeHtml(c.description)}')">✏️</button>
                <button class="icon-btn danger" onclick="deleteCriterion(${c.id})">🗑️</button>
            </div>
        </div>
    `).join('');
}

document.getElementById('btn-add-crit').addEventListener('click', () => {
    openModal('Новий критерій', `
        <label>Назва</label>
        <input class="input" id="m-crit-name" placeholder="Назва критерію">
        <label>Тип</label>
        <select class="input" id="m-crit-type">
            <option value="maximize">Maximize (більше — краще)</option>
            <option value="minimize">Minimize (менше — краще)</option>
        </select>
        <label>Вага (0-1)</label>
        <input class="input" id="m-crit-weight" type="number" min="0" max="1" step="0.1" value="0.25">
        <label>Опис</label>
        <input class="input" id="m-crit-desc" placeholder="Опис критерію">
    `, async () => {
        try {
            await api('/criteria', { method: 'POST', body: {
                name: document.getElementById('m-crit-name').value,
                type: document.getElementById('m-crit-type').value,
                weight: document.getElementById('m-crit-weight').value,
                description: document.getElementById('m-crit-desc').value
            }});
            toast('Критерій додано', 'success');
            loadModelData();
        } catch (err) { toast(err.message, 'error'); }
    });
});

window.editCriterion = function(id, name, type, weight, desc) {
    openModal('Редагувати критерій', `
        <label>Назва</label>
        <input class="input" id="m-crit-name" value="${name}">
        <label>Тип</label>
        <select class="input" id="m-crit-type">
            <option value="maximize" ${type === 'maximize' ? 'selected' : ''}>Maximize</option>
            <option value="minimize" ${type === 'minimize' ? 'selected' : ''}>Minimize</option>
        </select>
        <label>Вага (0-1)</label>
        <input class="input" id="m-crit-weight" type="number" min="0" max="1" step="0.05" value="${weight}">
        <label>Опис</label>
        <input class="input" id="m-crit-desc" value="${desc}">
    `, async () => {
        try {
            await api(`/criteria/${id}`, { method: 'PUT', body: {
                name: document.getElementById('m-crit-name').value,
                type: document.getElementById('m-crit-type').value,
                weight: document.getElementById('m-crit-weight').value,
                description: document.getElementById('m-crit-desc').value
            }});
            toast('Критерій оновлено', 'success');
            loadModelData();
        } catch (err) { toast(err.message, 'error'); }
    });
};

window.deleteCriterion = async function(id) {
    if (!confirm('Видалити цей критерій?')) return;
    try {
        await api(`/criteria/${id}`, { method: 'DELETE' });
        toast('Критерій видалено', 'success');
        loadModelData();
    } catch (err) { toast(err.message, 'error'); }
};

window.updateWeight = async function(id, val) {
    try {
        await api(`/criteria/${id}`, { method: 'PUT', body: { weight: val / 100 } });
    } catch (err) { toast(err.message, 'error'); }
};

async function loadMatrix() {
    try {
        const data = await api('/evaluations/matrix');
        renderMatrix(data);
    } catch (err) { toast(err.message, 'error'); }
}

function renderMatrix(data) {
    const wrap = document.getElementById('matrix-table-wrap');
    const { alternatives, criteria, matrix } = data;
    if (!alternatives.length || !criteria.length) {
        wrap.innerHTML = '<p class="empty-state">Додайте альтернативи та критерії</p>';
        return;
    }

    let html = '<table><thead><tr><th>Альтернатива</th>';
    criteria.forEach(c => html += `<th>${escapeHtml(c.name)} <span class="chip ${c.type === 'maximize' ? 'chip-max' : 'chip-min'}">${c.type === 'maximize' ? '↑' : '↓'}</span></th>`);
    html += '</tr></thead><tbody>';

    matrix.forEach(row => {
        html += `<tr><td><strong>${escapeHtml(row.alternative.name)}</strong></td>`;
        row.values.forEach(v => {
            html += `<td><input type="number" step="0.01" value="${v.value ?? ''}" data-alt="${row.alternative.id}" data-crit="${v.criterion_id}"></td>`;
        });
        html += '</tr>';
    });
    html += '</tbody></table>';
    wrap.innerHTML = html;
}

document.getElementById('btn-save-matrix').addEventListener('click', async () => {
    const inputs = document.querySelectorAll('#matrix-table-wrap input[type="number"]');
    const evaluations = [];
    inputs.forEach(inp => {
        if (inp.value !== '') {
            evaluations.push({
                alternative_id: parseInt(inp.dataset.alt),
                criterion_id: parseInt(inp.dataset.crit),
                value: parseFloat(inp.value)
            });
        }
    });

    try {
        await api('/evaluations/bulk', { method: 'POST', body: { evaluations } });
        toast('Матрицю збережено!', 'success');
    } catch (err) { toast(err.message, 'error'); }
});
