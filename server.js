const express = require('express');
const path = require('path');
const cors = require('cors');
const { initDatabase } = require('./src/repository/db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

async function start() {
    await initDatabase();
    const apiRoutes = require('./src/routes/api.routes');
    app.use('/api', apiRoutes);
    app.get('*', (req, res) => {
        res.sendFile(path.join(__dirname, 'public', 'index.html'));
    });
    app.listen(PORT, () => {
        console.log(`\n🚀 СППР сервер запущено: http://localhost:${PORT}\n`);
    });
}

start().catch(err => {
    console.error('❌ Помилка запуску:', err);
    process.exit(1);
});
