const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', '..', 'dss_system.db');
let db = null;

function getDb() {
    if (!db) throw new Error('Database not initialized. Call initDatabase() first.');
    return db;
}

function saveDb() {
    if (db) {
        const data = db.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(DB_PATH, buffer);
    }
}

async function initDatabase() {
    const SQL = await initSqlJs();
    
    try {
        if (fs.existsSync(DB_PATH)) {
            const fileBuffer = fs.readFileSync(DB_PATH);
            db = new SQL.Database(fileBuffer);
        } else {
            db = new SQL.Database();
        }
    } catch (e) {
        db = new SQL.Database();
    }

    db.run("PRAGMA foreign_keys = ON");

    db.run(`CREATE TABLE IF NOT EXISTS alternatives (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT DEFAULT ''
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS criteria (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT CHECK(type IN ('maximize', 'minimize')) NOT NULL DEFAULT 'maximize',
        weight REAL NOT NULL DEFAULT 0.0,
        description TEXT DEFAULT ''
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS evaluations (
        alternative_id INTEGER NOT NULL,
        criterion_id INTEGER NOT NULL,
        value REAL NOT NULL DEFAULT 0,
        PRIMARY KEY (alternative_id, criterion_id),
        FOREIGN KEY (alternative_id) REFERENCES alternatives(id) ON DELETE CASCADE,
        FOREIGN KEY (criterion_id) REFERENCES criteria(id) ON DELETE CASCADE
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS expert_assessments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        expert_name TEXT NOT NULL,
        criterion_id INTEGER,
        alternative_id INTEGER,
        value REAL NOT NULL,
        source TEXT DEFAULT 'manual',
        FOREIGN KEY (criterion_id) REFERENCES criteria(id) ON DELETE CASCADE,
        FOREIGN KEY (alternative_id) REFERENCES alternatives(id) ON DELETE CASCADE
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS thresholds (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        criterion_id INTEGER NOT NULL UNIQUE,
        min_value REAL,
        max_value REAL,
        FOREIGN KEY (criterion_id) REFERENCES criteria(id) ON DELETE CASCADE
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        condition_field TEXT NOT NULL,
        condition_op TEXT NOT NULL,
        condition_value REAL NOT NULL,
        action_type TEXT NOT NULL CHECK(action_type IN ('filter', 'adjust')),
        action_value REAL DEFAULT 0,
        description TEXT DEFAULT '',
        active INTEGER DEFAULT 1
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS scenarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT DEFAULT '',
        weights_json TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
    )`);

    const count = db.exec("SELECT COUNT(*) as c FROM alternatives");
    const altCount = count.length > 0 ? count[0].values[0][0] : 0;
    
    if (altCount === 0) {
        db.run("INSERT INTO alternatives (name, description) VALUES (?, ?)", ['Microsoft', 'Технологічна корпорація, лідер у хмарних сервісах та ПЗ']);
        db.run("INSERT INTO alternatives (name, description) VALUES (?, ?)", ['Nvidia', 'Лідер ринку GPU та технологій штучного інтелекту']);
        db.run("INSERT INTO alternatives (name, description) VALUES (?, ?)", ['Google (Alphabet)', 'Домінує в пошуку, рекламі та хмарних технологіях']);

        db.run("INSERT INTO criteria (name, type, weight, description) VALUES (?, ?, ?, ?)", ['Вільні фінанси (млрд $)', 'maximize', 0.3, 'Обсяг вільного грошового потоку компанії']);
        db.run("INSERT INTO criteria (name, type, weight, description) VALUES (?, ?, ?, ?)", ['ROE (%)', 'maximize', 0.3, 'Рентабельність власного капіталу']);
        db.run("INSERT INTO criteria (name, type, weight, description) VALUES (?, ?, ?, ?)", ['Унікальність технологій', 'maximize', 0.2, 'Оцінка за шкалою 1-10']);
        db.run("INSERT INTO criteria (name, type, weight, description) VALUES (?, ?, ?, ?)", ['Ризик волатильності', 'minimize', 0.2, 'Оцінка за шкалою 1-10']);

        const evalData = [
            [1, 1, 60], [1, 2, 35], [1, 3, 9], [1, 4, 3],
            [2, 1, 30], [2, 2, 75], [2, 3, 10], [2, 4, 7],
            [3, 1, 70], [3, 2, 25], [3, 3, 8], [3, 4, 4]
        ];
        for (const e of evalData) {
            db.run("INSERT INTO evaluations (alternative_id, criterion_id, value) VALUES (?, ?, ?)", e);
        }
    }

    saveDb();
    console.log('✅ База даних ініціалізована');
    return db;
}


function prepare(sql) {
    return {
        run: (...params) => {
            db.run(sql, params);
            saveDb();
            return { lastInsertRowid: getLastInsertRowid(), changes: db.getRowsModified() };
        },
        get: (...params) => {
            const stmt = db.prepare(sql);
            stmt.bind(params);
            let result = null;
            if (stmt.step()) {
                const cols = stmt.getColumnNames();
                const vals = stmt.get();
                result = {};
                cols.forEach((c, i) => result[c] = vals[i]);
            }
            stmt.free();
            return result;
        },
        all: (...params) => {
            const stmt = db.prepare(sql);
            stmt.bind(params);
            const results = [];
            while (stmt.step()) {
                const cols = stmt.getColumnNames();
                const vals = stmt.get();
                const row = {};
                cols.forEach((c, i) => row[c] = vals[i]);
                results.push(row);
            }
            stmt.free();
            return results;
        }
    };
}

function getLastInsertRowid() {
    const result = db.exec("SELECT last_insert_rowid() as id");
    return result.length > 0 ? result[0].values[0][0] : 0;
}

function execSql(sql, params = []) {
    db.run(sql, params);
    saveDb();
}

function queryAll(sql, params = []) {
    return prepare(sql).all(...params);
}

function queryOne(sql, params = []) {
    return prepare(sql).get(...params);
}

module.exports = { getDb, initDatabase, prepare, execSql, queryAll, queryOne, saveDb };
