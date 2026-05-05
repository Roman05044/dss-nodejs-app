const { queryAll, queryOne, execSql } = require('../repository/db');

class CriteriaService {
    getAll() {
        return queryAll('SELECT * FROM criteria ORDER BY id');
    }

    getById(id) {
        return queryOne('SELECT * FROM criteria WHERE id = ?', [id]);
    }

    create({ name, type = 'maximize', weight = 0, description = '' }) {
        if (!name || !name.trim()) throw new Error('Назва критерію обов\'язкова');
        if (!['maximize', 'minimize'].includes(type)) throw new Error('Тип має бути maximize або minimize');
        execSql('INSERT INTO criteria (name, type, weight, description) VALUES (?, ?, ?, ?)',
            [name.trim(), type, parseFloat(weight), description.trim()]);
        const result = queryOne('SELECT last_insert_rowid() as id');
        return this.getById(result.id);
    }

    update(id, { name, type, weight, description }) {
        const existing = this.getById(id);
        if (!existing) throw new Error('Критерій не знайдено');
        execSql('UPDATE criteria SET name = ?, type = ?, weight = ?, description = ? WHERE id = ?',
            [name || existing.name, type || existing.type,
             weight !== undefined ? parseFloat(weight) : existing.weight,
             description ?? existing.description, id]);
        return this.getById(id);
    }

    delete(id) {
        const existing = this.getById(id);
        if (!existing) throw new Error('Критерій не знайдено');
        execSql('DELETE FROM evaluations WHERE criterion_id = ?', [id]);
        execSql('DELETE FROM criteria WHERE id = ?', [id]);
        return existing;
    }

    normalizeWeights() {
        const criteria = this.getAll();
        const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
        if (totalWeight === 0) return criteria;
        for (const c of criteria) {
            const norm = parseFloat((c.weight / totalWeight).toFixed(4));
            execSql('UPDATE criteria SET weight = ? WHERE id = ?', [norm, c.id]);
        }
        return this.getAll();
    }
}

module.exports = new CriteriaService();
