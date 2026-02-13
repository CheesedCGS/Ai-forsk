// ==================== script.js ====================
const tg = window.Telegram.WebApp;
tg.expand();

let user = {
    id: 0,
    name: 'Сырок',
    balance: 100,
    skins: { killer: 'classic', survivor: 'classic' },
    stats: { winsKiller: 0, winsSurvivor: 0, gamesPlayed: 0 }
};

let currentRoom = {
    code: '',
    players: [],
    isHost: false
};

let gameActive = false;
let myRole = 'survivor'; // 'killer' или 'survivor'
let cheeses = [false, false, false, false, false];
let gameTimer = 0;
let timerInterval = null;

let canvas, ctx;
let killer = { x: 100, y: 100 };
let survivor = { x: 300, y: 300, alive: true };
let touchX = 0, touchY = 0;
const keys = {};

// ========== ВСПОМОГАТЕЛЬНЫЕ ==========
function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

function updateBalanceDisplay() {
    document.getElementById('balanceDisplay').innerText = `💰 ${user.balance}`;
}

// ========== ЗАГРУЗКА ПОЛЬЗОВАТЕЛЯ ==========
tg.sendData(JSON.stringify({ action: 'get_user' }));
tg.onEvent('webAppData', (data) => {
    const res = JSON.parse(data.data);
    if (res.id) {
        user = res;
        updateBalanceDisplay();
        document.getElementById('winsKiller').innerText = user.stats.winsKiller;
        document.getElementById('winsSurvivor').innerText = user.stats.winsSurvivor;
        document.getElementById('gamesPlayed').innerText = user.stats.gamesPlayed;
    }
});

// ========== КОМНАТЫ ==========
function createRoom() {
    tg.sendData(JSON.stringify({ action: 'create_room' }));
    tg.onEvent('webAppData', function handler(e) {
        const res = JSON.parse(e.data);
        if (res.code) {
            currentRoom.code = res.code;
            document.getElementById('roomCodeLobby').innerText = res.code;
            currentRoom.players = [user.id];
            currentRoom.isHost = true;
            updatePlayersGrid();
            showScreen('lobbyScreen');
            tg.offEvent('webAppData', handler);
        }
    });
}

function joinRoom() {
    const code = document.getElementById('roomCodeInput').value.toUpperCase();
    if (code.length !== 5) { alert('введи код из 5 букав'); return; }
    tg.sendData(JSON.stringify({ action: 'join_room', code }));
    tg.onEvent('webAppData', function handler(e) {
        const res = JSON.parse(e.data);
        if (res.error) { alert(res.error); tg.offEvent('webAppData', handler); return; }
        if (res.code) {
            currentRoom.code = res.code;
            currentRoom.players = res.players;
            currentRoom.isHost = res.isHost;
            document.getElementById('roomCodeLobby').innerText = res.code;
            updatePlayersGrid();
            showScreen('lobbyScreen');
            tg.offEvent('webAppData', handler);
        }
    });
}

function updatePlayersGrid() {
    const grid = document.getElementById('playersGrid');
    grid.innerHTML = '';
    for (let i = 0; i < 6; i++) {
        const pid = currentRoom.players[i];
        const slot = document.createElement('div');
        slot.className = 'player-slot empty';
        if (pid) {
            // определяем роль: первый игрок — убийца, остальные — выжившие
            const role = (i === 0) ? 'killer' : 'survivor';
            slot.className = `player-slot ${role}`;
            slot.innerHTML = `<div class="player-role">${role==='killer'?'🔪':'🧀'}</div>
                              <div class="player-name">${pid===user.id?'ты':'игрок'}</div>
                              ${pid===user.id?'<div class="player-host">👑</div>':''}`;
        } else {
            slot.innerHTML = '<div class="player-role">❓</div><div class="player-name">ждём</div>';
        }
        grid.appendChild(slot);
    }
    document.getElementById('playerCount').innerText = `${currentRoom.players.length}/6`;
    document.getElementById('startGameBtn').disabled = !(currentRoom.isHost && currentRoom.players.length >= 2);
}

function leaveRoom() {
    tg.sendData(JSON.stringify({ action: 'leave_room', code: currentRoom.code }));
    currentRoom = { code: '', players: [], isHost: false };
    showScreen('menuScreen');
}

function startGame() {
    if (!currentRoom.isHost || currentRoom.players.length < 2) return;
    tg.sendData(JSON.stringify({ action: 'start_game', code: currentRoom.code }));
    showScreen('gameScreen');
    initGame();
}

// ========== МАГАЗИН ==========
function loadShop() {
    renderSkins('killer', killerSkins, document.getElementById('killerSkins'));
    renderSkins('survivor', survivorSkins, document.getElementById('survivorSkins'));
    setupTabs();
}

const killerSkins = [
    { id: 'classic', name: 'простой', emoji: '🔪', price: 0 },
    { id: 'сырок', name: 'сырок', emoji: '🧀', price: 100 },
    { id: 'рейдер', name: 'рейдер', emoji: '⚡', price: 150 },
    { id: 'скинволкер', name: 'скинволкер', emoji: '🐺', price: 200 }
];
const survivorSkins = [
    { id: 'classic', name: 'простой', emoji: '🧀', price: 0 },
    { id: 'пармезан', name: 'пармезан', emoji: '🧀', price: 100 }
];

function renderSkins(role, skins, container) {
    container.innerHTML = '';
    skins.forEach(s => {
        const owned = (role==='killer' ? user.skins.killer : user.skins.survivor) === s.id;
        const card = document.createElement('div');
        card.className = `skin-card ${owned ? 'owned' : ''}`;
        card.innerHTML = `<div class="skin-emoji">${s.emoji}</div>
                          <div class="skin-name">${s.name}</div>
                          <div class="skin-price">${s.price>0 ? s.price+'💰' : 'беспл'}</div>`;
        if (!owned && s.price > 0) {
            card.onclick = () => buySkin(role, s.id, s.price);
        }
        container.appendChild(card);
    });
}

function buySkin(role, skinId, price) {
    tg.sendData(JSON.stringify({ action: 'buy_skin', role, skin: skinId, price }));
    tg.onEvent('webAppData', function handler(e) {
        const res = JSON.parse(e.data);
        if (res.success) {
            user.balance = res.balance;
            if (role === 'killer') user.skins.killer = skinId;
            else user.skins.survivor = skinId;
            updateBalanceDisplay();
            loadShop();
            tg.offEvent('webAppData', handler);
        } else {
            alert(res.error);
            tg.offEvent('webAppData', handler);
        }
    });
}

function setupTabs() {
    document.querySelectorAll('.tab').forEach(t => {
        t.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
            t.classList.add('active');
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            document.getElementById(t.dataset.tab + 'Tab').classList.add('active');
        });
    });
}

// ========== ИГРОВАЯ ЛОГИКА ==========
function initGame() {
    gameActive = true;
    // роль: первый игрок в списке — убийца
    myRole = (currentRoom.players[0] === user.id) ? 'killer' : 'survivor';
    cheeses = [false, false, false, false, false];
    gameTimer = 0;
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        gameTimer++;
        const m = Math.floor(gameTimer/60);
        const s = gameTimer%60;
        document.getElementById('gameTimer').innerText = `${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
    }, 1000);

    document.getElementById('gameRoomCode').innerText = currentRoom.code;
    document.getElementById('cheeseCount').innerText = `0/5`;
    document.getElementById('actionBtn').style.display = myRole === 'survivor' ? 'block' : 'none';
    initCanvas();
    updatePlayersStatus();
}

function updatePlayersStatus() {
    const container = document.getElementById('playersStatus');
    container.innerHTML = '';
    currentRoom.players.forEach((pid, idx) => {
        const role = idx === 0 ? 'killer' : 'survivor';
        const card = document.createElement('div');
        card.className = `player-status-card ${role}`;
        card.innerHTML = `<div>${role==='killer'?'🔪':'🧀'}</div>
                          <div>${pid===user.id?'ты':'чугун'}</div>
                          <div>❤️</div>`;
        container.appendChild(card);
    });
}

// ========== CANVAS ==========
function initCanvas() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    killer = { x: 80, y: 80 };
    survivor = { x: 280, y: 280, alive: true };

    document.addEventListener('keydown', (e) => keys[e.key.toLowerCase()] = true);
    document.addEventListener('keyup', (e) => keys[e.key.toLowerCase()] = false);

    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const scale = canvas.width / rect.width;
        touchX = (e.touches[0].clientX - rect.left) * scale;
        touchY = (e.touches[0].clientY - rect.top) * scale;
    });
    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const scale = canvas.width / rect.width;
        touchX = (e.touches[0].clientX - rect.left) * scale;
        touchY = (e.touches[0].clientY - rect.top) * scale;
    });
    canvas.addEventListener('touchend', () => { touchX=0; touchY=0; });

    canvas.addEventListener('click', (e) => {
        if (myRole !== 'survivor') return;
        const rect = canvas.getBoundingClientRect();
        const scale = canvas.width / rect.width;
        const x = (e.clientX - rect.left) * scale;
        const y = (e.clientY - rect.top) * scale;
        for (let i=0; i<5; i++) {
            const gx = 50 + (i%3)*120;
            const gy = 50 + Math.floor(i/3)*120;
            if (Math.hypot(x-gx, y-gy) < 30 && !cheeses[i]) {
                collectCheese(i);
            }
        }
    });

    gameLoop();
}

function collectCheese(idx) {
    if (!gameActive || myRole !== 'survivor' || cheeses[idx]) return;
    cheeses[idx] = true;
    const collected = cheeses.filter(c=>c).length;
    document.getElementById('cheeseCount').innerText = `${collected}/5`;
    if (collected === 5) {
        alert('🧀 ВСЕ СЫРЫ СОБРАНЫ! ПОБЕДА!');
        tg.sendData(JSON.stringify({ action: 'game_result', win_as: 'survivor' }));
        gameActive = false;
        clearInterval(timerInterval);
    }
}

function gameLoop() {
    if (!gameActive) return;

    // движение
    if (myRole === 'killer') {
        if (keys['w']) killer.y -= 3;
        if (keys['s']) killer.y += 3;
        if (keys['a']) killer.x -= 3;
        if (keys['d']) killer.x += 3;
    } else {
        let mx=0, my=0;
        if (keys['w']||keys['arrowup']) my -= 3;
        if (keys['s']||keys['arrowdown']) my += 3;
        if (keys['a']||keys['arrowleft']) mx -= 3;
        if (keys['d']||keys['arrowright']) mx += 3;
        if (touchX && touchY) {
            const dx = touchX - survivor.x;
            const dy = touchY - survivor.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 5) {
                survivor.x += (dx/dist)*3;
                survivor.y += (dy/dist)*3;
            }
        }
        survivor.x += mx;
        survivor.y += my;
    }

    // границы
    killer.x = Math.max(20, Math.min(380, killer.x));
    killer.y = Math.max(20, Math.min(380, killer.y));
    survivor.x = Math.max(20, Math.min(380, survivor.x));
    survivor.y = Math.max(20, Math.min(380, survivor.y));

    // столкновение
    if (myRole === 'killer' && survivor.alive && Math.hypot(killer.x-survivor.x, killer.y-survivor.y) < 30) {
        survivor.alive = false;
        alert('🔪 СЫРОК ПОЙМАН! ПОБЕДА УБИЙЦЫ');
        tg.sendData(JSON.stringify({ action: 'game_result', win_as: 'killer' }));
        gameActive = false;
        clearInterval(timerInterval);
    }

    draw();
    requestAnimationFrame(gameLoop);
}

function draw() {
    ctx.clearRect(0, 0, 400, 400);

    // сыры (генераторы)
    for (let i=0; i<5; i++) {
        const x = 50 + (i%3)*120;
        const y = 50 + Math.floor(i/3)*120;
        ctx.fillStyle = cheeses[i] ? '#8b6f4a' : '#f4d03f';
        ctx.shadowColor = '#ffd966';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(x, y, 20, 0, 2*Math.PI);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#000';
        ctx.font = '20px Arial';
        ctx.fillText('🧀', x-10, y-15);
    }

    // убийца (скинволкер)
    ctx.fillStyle = '#aa44aa';
    ctx.shadowColor = '#ff00ff';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(killer.x, killer.y, 20, 0, 2*Math.PI);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px Arial';
    ctx.fillText('🐺', killer.x-15, killer.y-20);

    // выживший (сырок)
    if (survivor.alive) {
        ctx.fillStyle = '#ffee88';
        ctx.shadowColor = '#ffff00';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(survivor.x, survivor.y, 16, 0, 2*Math.PI);
        ctx.fill();
        ctx.fillStyle = '#663300';
        ctx.font = '20px Arial';
        ctx.fillText('🧀', survivor.x-10, survivor.y-15);
    }

    // стулья (ловушки)
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#8B4513';
    for (let i=0; i<3; i++) {
        ctx.fillRect(320, 50 + i*40, 30, 30);
        ctx.fillStyle = '#A0522D';
        ctx.font = '20px Arial';
        ctx.fillText('💀', 325, 75 + i*40);
    }
}

// ========== КНОПКА ДЕЙСТВИЯ (не используется, но пусть будет) ==========
document.getElementById('actionBtn').addEventListener('click', () => {
    // для теста: собрать ближайший сыр
    if (myRole !== 'survivor') return;
    let minDist = Infinity, nearest = -1;
    for (let i=0; i<5; i++) {
        if (!cheeses[i]) {
            const gx = 50 + (i%3)*120;
            const gy = 50 + Math.floor(i/3)*120;
            const dist = Math.hypot(survivor.x - gx, survivor.y - gy);
            if (dist < minDist) { minDist = dist; nearest = i; }
        }
    }
    if (nearest !== -1 && minDist < 50) collectCheese(nearest);
    else alert('подойди ближе к сыру');
});

// ========== ИНИЦИАЛИЗАЦИЯ ==========
showScreen('menuScreen');