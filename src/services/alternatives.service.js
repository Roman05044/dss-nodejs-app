const { queryAll, queryOne, execSql, prepare, saveDb } = require('../repository/db');

class AlternativesService {
    getAll() {
        return queryAll('SELECT * FROM alternatives ORDER BY id');
    }

    getById(id) {
        return queryOne('SELECT * FROM alternatives WHERE id = ?', [id]);
    }

    create({ name, description = '' }) {
        if (!name || !name.trim()) throw new Error('Назва альтернативи обов\'язкова');
        execSql('INSERT INTO alternatives (name, description) VALUES (?, ?)', [name.trim(), description.trim()]);
        const result = queryOne('SELECT last_insert_rowid() as id');
        return this.getById(result.id);
    }

    update(id, { name, description }) {
        const existing = this.getById(id);
        if (!existing) throw new Error('Альтернативу не знайдено');
        execSql('UPDATE alternatives SET name = ?, description = ? WHERE id = ?',
            [name || existing.name, description ?? existing.description, id]);
        return this.getById(id);
    }

    delete(id) {
        const existing = this.getById(id);
        if (!existing) throw new Error('Альтернативу не знайдено');
        execSql('DELETE FROM evaluations WHERE alternative_id = ?', [id]);
        execSql('DELETE FROM alternatives WHERE id = ?', [id]);
        return existing;
    }
}

module.exports = new AlternativesService();
