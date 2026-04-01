const sqlite3 = require('sqlite3').verbose();

class DataRepository {
    constructor(dbFilePath) {
        this.db = new sqlite3.Database(dbFilePath);
    }

    run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, err => err ? reject(err) : resolve(this));
        });
    }

    all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows));
        });
    }

    async init() {
        await this.run("CREATE TABLE IF NOT EXISTS alternatives (id INTEGER PRIMARY KEY, name TEXT, description TEXT)");
        await this.run("CREATE TABLE IF NOT EXISTS criteria (id INTEGER PRIMARY KEY, name TEXT, type TEXT CHECK(type IN ('maximize', 'minimize')), weight REAL, description TEXT)");
        await this.run("CREATE TABLE IF NOT EXISTS evaluations (alternative_id INTEGER, criterion_id INTEGER, value REAL, PRIMARY KEY (alternative_id, criterion_id))");
    }

    async seedData() {
        const count = await this.all("SELECT COUNT(*) as c FROM alternatives");
        if (count[0].c === 0) {
            await this.run("INSERT INTO alternatives (name, description) VALUES ('Microsoft', 'Tech'), ('Nvidia', 'GPU/AI'), ('Google', 'Search/Ads')");
            await this.run("INSERT INTO criteria (name, type, weight, description) VALUES ('Вільні фінанси', 'maximize', 0.4, ''), ('ROE (%)', 'maximize', 0.4, ''), ('Унікальність', 'maximize', 0.2, '')");
            
            const evals = [
                [1, 1, 60], [1, 2, 35], [1, 3, 9],
                [2, 1, 30], [2, 2, 75], [2, 3, 10],
                [3, 1, 70], [3, 2, 25], [3, 3, 8]
            ];
            for (let e of evals) await this.run("INSERT INTO evaluations VALUES (?, ?, ?)", e);
        }
    }

    async getEvaluationMatrix() {
        const query = `
            SELECT a.name AS Alternative, c.name AS Criterion, e.value AS Value
            FROM evaluations e
            JOIN alternatives a ON e.alternative_id = a.id
            JOIN criteria c ON e.criterion_id = c.id
        `;
        const data = await this.all(query);
        const matrixObj = {};
        const criteriaSet = new Set();

        data.forEach(row => {
            if (!matrixObj[row.Alternative]) matrixObj[row.Alternative] = {};
            matrixObj[row.Alternative][row.Criterion] = row.Value;
            criteriaSet.add(row.Criterion);
        });

        return Object.keys(matrixObj).map(alt => {
            const row = { 'Альтернатива': alt };
            criteriaSet.forEach(crit => { row[crit] = matrixObj[alt][crit] || '-'; });
            return row;
        });
    }
}

module.exports = DataRepository;