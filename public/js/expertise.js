let importedData = null;
let reconciledResults = null;

const dropZone = document.getElementById('drop-zone');
const csvInput = document.getElementById('csv-input');

dropZone.addEventListener('click', () => csvInput.click());

dropZone.addEventListener('dragover', e => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));

dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    if (e.dataTransfer.files.length) handleCSVFile(e.dataTransfer.files[0]);
});

csvInput.addEventListener('change', e => {
    if (e.target.files.length) handleCSVFile(e.target.files[0]);
});

async function handleCSVFile(file) {
    if (!file.name.endsWith('.csv')) {
        toast('Підтримуються лише CSV файли', 'error');
        return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
        const result = await fetch(`${API}/experts/import`, {
            method: 'POST',
            body: formData
        }).then(r => r.json());

        if (result.error) throw new Error(result.error);

        importedData = result;
        showImportStatus(`✅ Імпортовано: ${result.count} оцінок від ${result.experts.length} експертів`, 'success');
        renderPreviewTable(result.records);
        document.getElementById('btn-reconcile').disabled = false;
        toast('CSV файл успішно імпортовано', 'success');
    } catch (err) {
        showImportStatus(`❌ ${err.message}`, 'error');
        toast(err.message, 'error');
    }
}

function showImportStatus(msg, type) {
    const el = document.getElementById('import-status');
    el.textContent = msg;
    el.className = `status-msg ${type}`;
    el.classList.remove('hidden');
}

function renderPreviewTable(records) {
    const wrap = document.getElementById('preview-table-wrap');
    if (!records || !records.length) {
        wrap.innerHTML = '<p class="empty-state">Немає даних</p>';
        return;
    }

    const cols = Object.keys(records[0]);
    let html = '<table><thead><tr>';
    cols.forEach(c => html += `<th>${escapeHtml(c)}</th>`);
    html += '</tr></thead><tbody>';
    records.forEach(row => {
        html += '<tr>';
        cols.forEach(c => html += `<td>${escapeHtml(String(row[c]))}</td>`);
        html += '</tr>';
    });
    html += '</tbody></table>';
    wrap.innerHTML = html;
}

document.getElementById('btn-reconcile').addEventListener('click', async () => {
    const method = document.querySelector('input[name="reconcile-method"]:checked').value;

    try {
        const result = await api('/experts/reconcile', {
            method: 'POST',
            body: { method }
        });

        reconciledResults = result.results;

        let html = `<h4 style="margin-bottom:0.75rem;color:var(--accent-hover)">Результат узгодження: ${escapeHtml(result.methodName)}</h4>`;
        html += '<table><thead><tr><th>Критерій</th><th>Узгоджена оцінка</th></tr></thead><tbody>';
        result.results.forEach(r => {
            html += `<tr><td>${escapeHtml(r.criterion_name)}</td><td>${r.value}</td></tr>`;
        });
        html += '</tbody></table>';

        document.getElementById('preview-table-wrap').innerHTML = html;
        document.getElementById('btn-apply-weights').disabled = false;
        toast(`Оцінки узгоджено методом "${result.methodName}"`, 'success');
    } catch (err) {
        toast(err.message, 'error');
    }
});

document.getElementById('btn-apply-weights').addEventListener('click', async () => {
    if (!reconciledResults) return;

    try {
        await api('/experts/apply-weights', {
            method: 'POST',
            body: { results: reconciledResults }
        });
        toast('Ваги критеріїв оновлено!', 'success');
    } catch (err) {
        toast(err.message, 'error');
    }
});
