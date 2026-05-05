const { queryAll, queryOne, execSql } = require('../repository/db');

class RulesService {
    getThresholds() {
        return queryAll(`
            SELECT t.*, c.name as criterion_name, c.type as criterion_type
            FROM thresholds t JOIN criteria c ON t.criterion_id = c.id
            ORDER BY t.criterion_id
        `);
    }

    upsertThreshold({ criterion_id, min_value, max_value }) {
        const existing = queryOne('SELECT * FROM thresholds WHERE criterion_id = ?', [criterion_id]);
        if (existing) {
            execSql('UPDATE thresholds SET min_value = ?, max_value = ? WHERE criterion_id = ?',
                [min_value ?? null, max_value ?? null, criterion_id]);
        } else {
            execSql('INSERT INTO thresholds (criterion_id, min_value, max_value) VALUES (?, ?, ?)',
                [criterion_id, min_value ?? null, max_value ?? null]);
        }
        return this.getThresholds();
    }

    deleteThreshold(id) { execSql('DELETE FROM thresholds WHERE id = ?', [id]); }

    applyThresholds() {
        const thresholds = this.getThresholds();
        const alternatives = queryAll('SELECT * FROM alternatives ORDER BY id');
        if (!thresholds.length) return { passed: alternatives, filtered: [] };
        const passed = [], filtered = [];
        for (const alt of alternatives) {
            let passes = true; const reasons = [];
            for (const t of thresholds) {
                const ev = queryOne('SELECT value FROM evaluations WHERE alternative_id = ? AND criterion_id = ?', [alt.id, t.criterion_id]);
                if (!ev) continue;
                if (t.min_value !== null && ev.value < t.min_value) { passes = false; reasons.push(`${t.criterion_name}: ${ev.value} < ${t.min_value}`); }
                if (t.max_value !== null && ev.value > t.max_value) { passes = false; reasons.push(`${t.criterion_name}: ${ev.value} > ${t.max_value}`); }
            }
            passes ? passed.push(alt) : filtered.push({ ...alt, reasons });
        }
        return { passed, filtered };
    }

    getRules() { return queryAll('SELECT * FROM rules ORDER BY id'); }

    createRule({ condition_field, condition_op, condition_value, action_type, action_value = 0, description = '' }) {
        const validOps = ['>', '<', '>=', '<=', '==', '!='];
        if (!validOps.includes(condition_op)) throw new Error(`Невірний оператор: ${condition_op}`);
        if (!['filter', 'adjust'].includes(action_type)) throw new Error('action_type: filter або adjust');
        execSql('INSERT INTO rules (condition_field, condition_op, condition_value, action_type, action_value, description) VALUES (?, ?, ?, ?, ?, ?)',
            [condition_field, condition_op, parseFloat(condition_value), action_type, parseFloat(action_value), description]);
        const result = queryOne('SELECT last_insert_rowid() as id');
        return queryOne('SELECT * FROM rules WHERE id = ?', [result.id]);
    }

    deleteRule(id) { execSql('DELETE FROM rules WHERE id = ?', [id]); }

    toggleRule(id) {
        const rule = queryOne('SELECT * FROM rules WHERE id = ?', [id]);
        if (!rule) throw new Error('Правило не знайдено');
        execSql('UPDATE rules SET active = ? WHERE id = ?', [rule.active ? 0 : 1, id]);
        return queryOne('SELECT * FROM rules WHERE id = ?', [id]);
    }

    applyRules(alternativesWithScores) {
        const rules = queryAll('SELECT * FROM rules WHERE active = 1');
        if (!rules.length) return { results: alternativesWithScores, appliedRules: [] };
        const criteria = queryAll('SELECT * FROM criteria ORDER BY id');
        const appliedRules = [];
        let results = [...alternativesWithScores];
        for (const rule of rules) {
            const crit = criteria.find(c => c.name === rule.condition_field || c.id === parseInt(rule.condition_field));
            if (!crit) continue;
            const beforeCount = results.length;
            if (rule.action_type === 'filter') {
                results = results.filter(alt => {
                    const ev = queryOne('SELECT value FROM evaluations WHERE alternative_id = ? AND criterion_id = ?', [alt.id, crit.id]);
                    if (!ev) return true;
                    return !this._eval(ev.value, rule.condition_op, rule.condition_value);
                });
            } else {
                results = results.map(alt => {
                    const ev = queryOne('SELECT value FROM evaluations WHERE alternative_id = ? AND criterion_id = ?', [alt.id, crit.id]);
                    if (!ev) return alt;
                    if (this._eval(ev.value, rule.condition_op, rule.condition_value)) return { ...alt, score: alt.score + rule.action_value };
                    return alt;
                });
            }
            appliedRules.push({ rule: rule.description || `IF ${rule.condition_field} ${rule.condition_op} ${rule.condition_value} THEN ${rule.action_type}`, affected: rule.action_type === 'filter' ? beforeCount - results.length : 'adjusted' });
        }
        return { results, appliedRules };
    }

    _eval(value, op, target) {
        switch (op) {
            case '>': return value > target; case '<': return value < target;
            case '>=': return value >= target; case '<=': return value <= target;
            case '==': return value === target; case '!=': return value !== target;
            default: return false;
        }
    }
}

module.exports = new RulesService();
