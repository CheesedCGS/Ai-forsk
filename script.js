// ==================== ГЛОБАЛЬНЫЕ ДАННЫЕ ====================
const tg = window.Telegram.WebApp;
tg.expand();

let user = {
    id: tg.initDataUnsafe?.user?.id || Math.floor(Math.random() * 1000000),
    name: tg.initDataUnsafe?.user?.first_name || 'Игрок',
    balance: 100,
    skins: {
        killer: ['classic'],
        survivor: ['classic']
    },
    stats: {
        winsKiller: 0,
        winsSurvivor: 0,
        gamesPlayed: 0
    }
};

// Скины для убийц (сырок – основной)
const killerSkins = [
    { id: 'classic', name: 'Классический', emoji: '🔪', price: 0 },
    { id: 'syrok', name: '🧀 Сырок', emoji: '🧀', price: 100 },
    { id: 'reider', name: '⚡ Рейдер', emoji: '⚡', price: 150 },
    { id: 'skinwalker', name: '🐺 Скинволкер', emoji: '🐺', price: 200 }
];

// Скины для выживших (пармезан – основной)
const survivorSkins = [
    { id: 'classic', name: 'Классический', emoji: '🏃', price: 0 },
    { id: 'parmezan', name: '🧀 Пармезан', emoji: '🧀', price: 100 }
];

// Текущая комната
let currentRoom = {
    code: '',
    players: [],
    isHost: false
};

// Игровые переменные
let gameActive = false;
let myRole = null;
let generators = [false, false, false, false, false];
let gameTimer = 0;
let timerInterval = null;

// Canvas
let canvas, ctx;
let killer = { x: 100, y: 100 };
let survivor = { x: 300, y: 300, alive: true };
let touchX = 0, touchY = 0;
const keys = {};

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
}

function updateBalanceDisplay() {
    document.getElementById('balanceDisplay').innerText = `💰 ${user.balance}`;
}

// ==================== КОМНАТЫ ====================
function createRoom() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    currentRoom = {
        code: code,
        players: [{
            id: user.id,
            name: user.name,
            role: 'killer',
            status: 'alive',
            isHost: true,
            skin: user.skins.killer[0]
        }],
        isHost: true
    };
    document.getElementById('roomCodeLobby').innerText = code;
    updatePlayersGrid();
    checkStartButton();
    showScreen('lobbyScreen');
}

function joinRoom() {
    const code = document.getElementById('roomCodeInput').value.toUpperCase();
    if (code.length !== 5) {
        alert('Введите 5-символьный код');
        return;
    }
    // Симуляция: создаём комнату с убийцей-ботом
    currentRoom = {
        code: code,
        players: [
            { id: 999, name: 'Сырок', role: 'killer', status: 'alive', isHost: true, skin: 'syrok' },
            { id: user.id, name: user.name, role: 'survivor', status: 'alive', isHost: false, skin: user.skins.survivor[0] }
        ],
        isHost: false
    };
    document.getElementById('roomCodeLobby').innerText = code;
    updatePlayersGrid();
    showScreen('lobbyScreen');
}

function leaveRoom() {
    currentRoom = { code: '', players: [], isHost: false };
    showScreen('menuScreen');
}

function updatePlayersGrid() {
    const grid = document.getElementById('playersGrid');
    grid.innerHTML = '';
    currentRoom.players.forEach(p => {
        const slot = document.createElement('div');
        slot.className = `player-slot ${p.role}`;
        slot.innerHTML = `
            <div class="player-role">${p.role === 'killer' ? '🔪' : '🏃'}</div>
            <div class="player-name">${p.name}</div>
            ${p.isHost ? '<div class="player-host">👑</div>' : ''}
        `;
        grid.appendChild(slot);
    });
    for (let i = currentRoom.players.length; i < 6; i++) {
        const empty = document.createElement('div');
        empty.className = 'player-slot empty';
        empty.innerHTML = '<div class="player-role">❓</div><div class="player-name">Ожидание...</div>';
        grid.appendChild(empty);
    }
    document.getElementById('playerCount').innerText = `${currentRoom.players.length}/6`;
}

function checkStartButton() {
    const btn = document.getElementById('startGameBtn');
    if (currentRoom.isHost && currentRoom.players.length >= 2) {
        btn.disabled = false;
    } else {
        btn.disabled = true;
    }
}

function startGame() {
    if (currentRoom.players.length < 2) return;
    showScreen('gameScreen');
    initGame();
}

// ==================== МАГАЗИН ====================
function loadShop() {
    renderSkins('killer', killerSkins, document.getElementById('killerSkins'));
    renderSkins('survivor', survivorSkins, document.getElementById('survivorSkins'));
    setupTabs();
}

function renderSkins(role, skins, container) {
    container.innerHTML = '';
    skins.forEach(skin => {
        const owned = user.skins[role].includes(skin.id);
        const card = document.createElement('div');
        card.className = `skin-card ${owned ? 'owned' : ''}`;
        card.innerHTML = `
            <div class="skin-emoji">${skin.emoji}</div>
            <div class="skin-name">${skin.name}</div>
            <div class="skin-price">${skin.price > 0 ? skin.price + '💰' : 'Бесплатно'}</div>
        `;
        if (!owned && skin.price > 0) {
            card.onclick = () => buySkin(role, skin.id, skin.price);
        } else if (owned) {
            card.onclick = () => alert('Уже есть!');
        }
        container.appendChild(card);
    });
}

function buySkin(role, skinId, price) {
    if (user.balance >= price && !user.skins[role].includes(skinId)) {
        user.balance -= price;
        user.skins[role].push(skinId);
        updateBalanceDisplay();
        loadShop(); // перезагрузить вкладку
        alert(`✅ Скин ${skinId} куплен!`);
    } else if (user.skins[role].includes(skinId)) {
        alert('Уже есть');
    } else {
        alert('Недостаточно монет');
    }
}

function setupTabs() {
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(t => {
        t.addEventListener('click', () => {
            tabs.forEach(tab => tab.classList.remove('active'));
            t.classList.add('active');
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            document.getElementById(t.dataset.tab + 'Tab').classList.add('active');
        });
    });
}

// ==================== ИГРОВАЯ ЛОГИКА ====================
function initGame() {
    gameActive = true;
    myRole = currentRoom.players.find(p => p.id === user.id)?.role || 'survivor';
    generators = [false, false, false, false, false];
    gameTimer = 0;
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(updateTimer, 1000);

    document.getElementById('gameRoomCode').innerText = currentRoom.code;
    document.getElementById('genCount').innerText = '0/5';
    document.getElementById('genProgress').style.width = '0%';
    document.getElementById('escapeBtn').disabled = true;

    // Показываем нужные кнопки
    document.getElementById('repairBtn').style.display = myRole === 'survivor' ? 'block' : 'none';
    document.getElementById('escapeBtn').style.display = myRole === 'survivor' ? 'block' : 'none';

    initCanvas();
    updatePlayersStatus();
}

function updateTimer() {
    gameTimer++;
    const mins = Math.floor(gameTimer / 60);
    const secs = gameTimer % 60;
    document.getElementById('gameTimer').innerText = `⏱️ ${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function updatePlayersStatus() {
    const container = document.getElementById('playersStatus');
    container.innerHTML = '';
    currentRoom.players.forEach(p => {
        const card = document.createElement('div');
        card.className = `player-status-card ${p.role}`;
        card.innerHTML = `
            <div>${p.role === 'killer' ? '🔪' : '🏃'}</div>
            <div>${p.name}</div>
            <div>${p.status === 'alive' ? '❤️' : '💀'}</div>
        `;
        container.appendChild(card);
    });
}

// ==================== CANVAS И УПРАВЛЕНИЕ ====================
function initCanvas() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');

    // Сброс позиций
    killer = { x: 100, y: 100 };
    survivor = { x: 300, y: 300, alive: true };

    // Клавиатура
    document.addEventListener('keydown', (e) => keys[e.key.toLowerCase()] = true);
    document.addEventListener('keyup', (e) => keys[e.key.toLowerCase()] = false);

    // Тач-управление
    canvas.addEventListener('touchstart', handleTouchStart);
    canvas.addEventListener('touchmove', handleTouchMove);
    canvas.addEventListener('touchend', () => { touchX = 0; touchY = 0; });

    // Клик по генератору
    canvas.addEventListener('click', handleCanvasClick);

    gameLoop();
}

function handleTouchStart(e) {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    touchX = (e.touches[0].clientX - rect.left) * scale;
    touchY = (e.touches[0].clientY - rect.top) * scale;
}

function handleTouchMove(e) {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    touchX = (e.touches[0].clientX - rect.left) * scale;
    touchY = (e.touches[0].clientY - rect.top) * scale;
}

function handleCanvasClick(e) {
    if (myRole !== 'survivor') return;
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    const x = (e.clientX - rect.left) * scale;
    const y = (e.clientY - rect.top) * scale;

    for (let i = 0; i < 5; i++) {
        const gx = 50 + (i % 3) * 150;
        const gy = 50 + Math.floor(i / 3) * 150;
        if (Math.hypot(x - gx, y - gy) < 30 && !generators[i]) {
            repairGenerator(i);
        }
    }
}

function repairGenerator(index) {
    if (myRole === 'survivor' && !generators[index]) {
        generators[index] = true;
        const completed = generators.filter(g => g).length;
        document.getElementById('genCount').innerText = `${completed}/5`;
        document.getElementById('genProgress').style.width = `${(completed/5)*100}%`;
        if (completed === 5) {
            document.getElementById('escapeBtn').disabled = false;
        }
    }
}

function gameLoop() {
    if (!gameActive) return;

    // Движение
    if (myRole === 'killer') {
        if (keys['w'] || keys['arrowup']) killer.y -= 3;
        if (keys['s'] || keys['arrowdown']) killer.y += 3;
        if (keys['a'] || keys['arrowleft']) killer.x -= 3;
        if (keys['d'] || keys['arrowright']) killer.x += 3;
    } else {
        let moveX = 0, moveY = 0;
        if (keys['w'] || keys['arrowup']) moveY -= 3;
        if (keys['s'] || keys['arrowdown']) moveY += 3;
        if (keys['a'] || keys['arrowleft']) moveX -= 3;
        if (keys['d'] || keys['arrowright']) moveX += 3;

        if (touchX && touchY) {
            const dx = touchX - survivor.x;
            const dy = touchY - survivor.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 5) {
                survivor.x += (dx / dist) * 3;
                survivor.y += (dy / dist) * 3;
            }
        }
        survivor.x += moveX;
        survivor.y += moveY;
    }

    // Границы
    killer.x = Math.max(20, Math.min(380, killer.x));
    killer.y = Math.max(20, Math.min(380, killer.y));
    survivor.x = Math.max(20, Math.min(380, survivor.x));
    survivor.y = Math.max(20, Math.min(380, survivor.y));

    // Проверка столкновения
    if (myRole === 'killer' && survivor.alive && Math.hypot(killer.x - survivor.x, killer.y - survivor.y) < 30) {
        survivor.alive = false;
        currentRoom.players.find(p => p.role === 'survivor').status = 'dead';
        updatePlayersStatus();
        alert('💀 Выживший пойман!');
        gameActive = false;
        clearInterval(timerInterval);
        // Отправка результата
        tg.sendData(JSON.stringify({ result: 'killer_win', room: currentRoom.code }));
        // Можно вернуться в меню
        setTimeout(() => showScreen('menuScreen'), 2000);
    }

    draw();
    requestAnimationFrame(gameLoop);
}

function draw() {
    ctx.clearRect(0, 0, 400, 400);

    // Генераторы
    for (let i = 0; i < 5; i++) {
        const x = 50 + (i % 3) * 150;
        const y = 50 + Math.floor(i / 3) * 150;
        ctx.fillStyle = generators[i] ? '#5fcf5f' : '#ffaa00';
        ctx.shadowColor = generators[i] ? '#5fcf5f' : '#ffaa00';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(x, y, 20, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.shadowBlur = 0;
        ctx.font = 'bold 14px Arial';
        ctx.fillText(i + 1, x - 7, y + 5);
    }

    // Убийца (сырок)
    ctx.fillStyle = '#ff9900';
    ctx.shadowColor = '#ff5500';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(killer.x, killer.y, 18, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = '#663300';
    ctx.font = '20px Arial';
    ctx.fillText('🧀', killer.x - 12, killer.y - 15);

    // Выживший (пармезан)
    if (survivor.alive) {
        ctx.fillStyle = '#ffffcc';
        ctx.shadowColor = '#ffff00';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(survivor.x, survivor.y, 15, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = '#886622';
        ctx.font = '20px Arial';
        ctx.fillText('🧀', survivor.x - 10, survivor.y - 12);
    }

    // Стулья
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#8B4513';
    for (let i = 0; i < 3; i++) {
        ctx.fillRect(320, 50 + i * 40, 30, 30);
        ctx.fillStyle = '#A0522D';
        ctx.font = '20px Arial';
        ctx.fillText('💀', 325, 75 + i * 40);
    }
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
document.addEventListener('DOMContentLoaded', () => {
    updateBalanceDisplay();
    // Загружаем статистику из localStorage (для теста)
    const saved = localStorage.getItem('forsakenStats');
    if (saved) {
        user.stats = JSON.parse(saved);
        document.getElementById('winsKiller').innerText = user.stats.winsKiller;
        document.getElementById('winsSurvivor').innerText = user.stats.winsSurvivor;
        document.getElementById('gamesPlayed').innerText = user.stats.gamesPlayed;
    }
});

// Кнопки действий
document.getElementById('repairBtn').addEventListener('click', () => {
    if (myRole !== 'survivor') return;
    // Найти ближайший непочиненный генератор
    let minDist = Infinity;
    let nearest = -1;
    for (let i = 0; i < 5; i++) {
        if (!generators[i]) {
            const gx = 50 + (i % 3) * 150;
            const gy = 50 + Math.floor(i / 3) * 150;
            const dist = Math.hypot(survivor.x - gx, survivor.y - gy);
            if (dist < minDist) {
                minDist = dist;
                nearest = i;
            }
        }
    }
    if (nearest !== -1 && minDist < 50) {
        repairGenerator(nearest);
    } else {
        alert('Подойди ближе к генератору');
    }
});

document.getElementById('escapeBtn').addEventListener('click', () => {
    if (generators.filter(g => g).length === 5 && myRole === 'survivor') {
        alert('🚪 Вы сбежали! Победа выживших!');
        gameActive = false;
        clearInterval(timerInterval);
        tg.sendData(JSON.stringify({ result: 'survivor_win', room: currentRoom.code }));
        setTimeout(() => showScreen('menuScreen'), 2000);
    }
});