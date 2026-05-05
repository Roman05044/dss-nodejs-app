const { queryAll, queryOne, execSql } = require('../repository/db');

class EvaluationsService {
    getAll() {
        return queryAll(`
            SELECT e.alternative_id, e.criterion_id, e.value,
                   a.name as alt_name, c.name as crit_name
            FROM evaluations e
            JOIN alternatives a ON e.alternative_id = a.id
            JOIN criteria c ON e.criterion_id = c.id
            ORDER BY e.alternative_id, e.criterion_id
        `);
    }

    getMatrix() {
        const data = this.getAll();
        const alternatives = queryAll('SELECT * FROM alternatives ORDER BY id');
        const criteria = queryAll('SELECT * FROM criteria ORDER BY id');

        const evalMap = {};
        data.forEach(row => {
            evalMap[`${row.alternative_id}_${row.criterion_id}`] = row.value;
        });

        return {
            alternatives,
            criteria,
            matrix: alternatives.map(alt => ({
                alternative: alt,
                values: criteria.map(crit => ({
                    criterion_id: crit.id,
                    value: evalMap[`${alt.id}_${crit.id}`] ?? null
                }))
            }))
        };
    }

    upsert({ alternative_id, criterion_id, value }) {
        if (value === null || value === undefined || isNaN(value)) {
            throw new Error('Значення оцінки має бути числом');
        }
        const existing = queryOne('SELECT * FROM evaluations WHERE alternative_id = ? AND criterion_id = ?', [alternative_id, criterion_id]);
        if (existing) {
            execSql('UPDATE evaluations SET value = ? WHERE alternative_id = ? AND criterion_id = ?', [parseFloat(value), alternative_id, criterion_id]);
        } else {
            execSql('INSERT INTO evaluations (alternative_id, criterion_id, value) VALUES (?, ?, ?)', [alternative_id, criterion_id, parseFloat(value)]);
        }
        return { alternative_id, criterion_id, value: parseFloat(value) };
    }

    bulkUpsert(evaluations) {
        for (const e of evaluations) {
            this.upsert(e);
        }
        return { updated: evaluations.length };
    }
}

module.exports = new EvaluationsService();
