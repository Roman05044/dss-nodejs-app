const readline = require('readline');
const DataRepository = require('./repository.js');
const AnalyticsService = require('./analytics.js');
const cTable = require('console.table');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (query) => new Promise(resolve => rl.question(query, resolve));

class AppController {
    constructor() {
        this.repo = new DataRepository('./dss_system.db');
        this.analytics = new AnalyticsService(this.repo);
    }

    async run() {
        await this.repo.init();
        await this.repo.seedData();
        
        while (true) {
            console.log('\n=== ГОЛОВНЕ МЕНЮ СППР ===');
            console.log('1. Управління альтернативами');
            console.log('2. Управління критеріями');
            console.log('3. Введення та редагування оцінок');
            console.log('4. Переглянути матрицю оцінювання');
            console.log('5. Обчислити рішення метод сум(SAW)');
            console.log('6. Обчислити рішення метод добутків(WPM)');
            console.log('0. Вихід');
            
            const choice = await ask('\nВиберіть дію: ');

            if (choice === '1') await this.manageAlternatives();
            else if (choice === '2') await this.manageCriteria();
            else if (choice === '3') await this.manageEvaluations();
            else if (choice === '4') {
                const matrix = await this.repo.getEvaluationMatrix();
                console.log("\n--- Матриця оцінювання ---");
                console.table(matrix.length ? matrix : [{ Дані: 'Матриця порожня' }]);
            }
            else if (choice === '5' || choice === '6') {
                const method = choice === '5' ? 'SAW' : 'WPM';
                const results = await this.analytics.calculate(method);
                
                console.log(`\n=== РЕЗУЛЬТАТИ ${method} ===`);
                console.table(results.map((r, i) => ({ Місце: i + 1, Альтернатива: r.name, Оцінка: r.score })));
                
                this.analytics.drawChart(results);
                console.log(this.analytics.generateExplanation(results[0], method));
            } 
            else if (choice === '0') {
                process.exit();
            }
        }
    }

    async manageAlternatives() {
        console.log('\n1. Додати | 2. Редагувати | 3. Всі');
        const action = await ask('Дія: ');
        if (action === '1') {
            const name = await ask('Назва: '); const desc = await ask('Опис: ');
            await this.repo.run("INSERT INTO alternatives (name, description) VALUES (?, ?)", [name, desc]);
        } else if (action === '2') {
            await this.showTable('alternatives');
            const id = await ask('ID: '); const name = await ask('Нова назва: '); const desc = await ask('Новий опис: ');
            await this.repo.run("UPDATE alternatives SET name = ?, description = ? WHERE id = ?", [name, desc, id]);
        } else if (action === '3') await this.showTable('alternatives');
    }

    async manageCriteria() {
        console.log('\n1. Додати | 2. Редагувати | 3. Всі');
        const action = await ask('Дія: ');
        if (action === '1') {
            const name = await ask('Назва: '); const type = await ask('Тип maximize або minimize: '); const weight = await ask('Вага: '); const desc = await ask('Опис: ');
            await this.repo.run("INSERT INTO criteria (name, type, weight, description) VALUES (?, ?, ?, ?)", [name, type, parseFloat(weight), desc]);
        } else if (action === '2') {
            await this.showTable('criteria');
            const id = await ask('ID: '); const name = await ask('Назва: '); const type = await ask('Тип: '); const weight = await ask('Вага: '); const desc = await ask('Опис: ');
            await this.repo.run("UPDATE criteria SET name = ?, type = ?, weight = ?, description = ? WHERE id = ?", [name, type, parseFloat(weight), desc, id]);
        } else if (action === '3') await this.showTable('criteria');
    }

    async manageEvaluations() {
        await this.showTable('alternatives'); const altId = await ask('ID альтернативи: ');
        await this.showTable('criteria'); const critId = await ask('ID критерію: ');
        const value = await ask('Оцінка: ');
        await this.repo.run("INSERT OR REPLACE INTO evaluations (alternative_id, criterion_id, value) VALUES (?, ?, ?)", [altId, critId, parseFloat(value)]);
    }

    async showTable(tableName) {
        const rows = await this.repo.all(`SELECT * FROM ${tableName}`);
        console.table(rows.length ? rows : [{ Дані: 'Порожньо' }]);
    }
}

const app = new AppController();
app.run();
// Запуск node app.js