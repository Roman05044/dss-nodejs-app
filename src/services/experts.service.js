const { queryAll, queryOne, execSql } = require('../repository/db');
const { parse } = require('csv-parse/sync');

class ExpertsService {
    importCSV(csvContent) {
        const records = parse(csvContent, { columns: true, skip_empty_lines: true, trim: true });
        if (!records.length) throw new Error('CSV файл порожній');

        execSql('DELETE FROM expert_assessments', []);

        const columns = Object.keys(records[0]);
        const expertCol = columns[0];
        const dataColumns = columns.slice(1);
        const criteria = queryAll('SELECT * FROM criteria ORDER BY id');
        const alternatives = queryAll('SELECT * FROM alternatives ORDER BY id');

        for (const record of records) {
            const expertName = record[expertCol];
            for (const col of dataColumns) {
                const value = parseFloat(record[col]);
                if (isNaN(value)) continue;
                const crit = criteria.find(c =>
                    c.name.toLowerCase().includes(col.toLowerCase()) ||
                    col.toLowerCase().includes(c.name.toLowerCase())
                );
                if (crit) {
                    execSql('INSERT INTO expert_assessments (expert_name, criterion_id, alternative_id, value, source) VALUES (?, ?, ?, ?, ?)',
                        [expertName, crit.id, null, value, 'csv']);
                }
            }
        }

        const imported = queryOne('SELECT COUNT(*) as c FROM expert_assessments');
        return {
            experts: [...new Set(records.map(r => r[expertCol]))],
            count: imported.c,
            columns: dataColumns,
            records
        };
    }

    getAssessments() {
        return queryAll(`
            SELECT ea.*, c.name as criterion_name
            FROM expert_assessments ea
            LEFT JOIN criteria c ON ea.criterion_id = c.id
            ORDER BY ea.expert_name, ea.criterion_id
        `);
    }

    reconcile(method = 'arithmetic') {
        const assessments = this.getAssessments();
        if (!assessments.length) throw new Error('Немає експертних оцінок для узгодження');

        const grouped = {};
        for (const a of assessments) {
            if (!a.criterion_id) continue;
            if (!grouped[a.criterion_id]) grouped[a.criterion_id] = [];
            grouped[a.criterion_id].push(a.value);
        }

        const results = {};
        for (const [critId, values] of Object.entries(grouped)) {
            switch (method) {
                case 'arithmetic': results[critId] = this._arithmeticMean(values); break;
                case 'median': results[critId] = this._median(values); break;
                case 'delphi': results[critId] = this._delphiMethod(values); break;
                default: throw new Error(`Невідомий метод: ${method}`);
            }
        }

        return {
            method,
            methodName: { arithmetic: 'Середнє арифметичне', median: 'Медіана', delphi: 'Метод Делфі' }[method] || method,
            results: Object.entries(results).map(([critId, value]) => {
                const crit = queryOne('SELECT name FROM criteria WHERE id = ?', [parseInt(critId)]);
                return { criterion_id: parseInt(critId), criterion_name: crit?.name || `Критерій ${critId}`, value: parseFloat(value.toFixed(4)) };
            })
        };
    }

    applyAsWeights(results) {
        const totalSum = results.reduce((sum, r) => sum + r.value, 0);
        for (const r of results) {
            const w = totalSum > 0 ? parseFloat((r.value / totalSum).toFixed(4)) : 0;
            execSql('UPDATE criteria SET weight = ? WHERE id = ?', [w, r.criterion_id]);
        }
        return queryAll('SELECT * FROM criteria ORDER BY id');
    }

    _arithmeticMean(v) { return v.reduce((a, b) => a + b, 0) / v.length; }

    _median(v) {
        const s = [...v].sort((a, b) => a - b);
        const m = Math.floor(s.length / 2);
        return s.length % 2 !== 0 ? s[m] : (s[m - 1] + s[m]) / 2;
    }

    _delphiMethod(values) {
        let f = [...values];
        for (let i = 0; i < 3; i++) {
            if (f.length < 4) break;
            const s = [...f].sort((a, b) => a - b);
            const q1 = s[Math.floor(s.length * 0.25)], q3 = s[Math.floor(s.length * 0.75)];
            const iqr = q3 - q1;
            f = f.filter(v => v >= q1 - 1.5 * iqr && v <= q3 + 1.5 * iqr);
        }
        return f.reduce((a, b) => a + b, 0) / f.length;
    }
}

module.exports = new ExpertsService();
