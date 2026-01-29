const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('high-score');
const startBtn = document.getElementById('start-btn');
const overlay = document.getElementById('game-overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlaySubtitle = document.querySelector('.overlay-subtitle');
const videoElement = document.getElementById('input-video');
const handCanvas = document.getElementById('hand-canvas');
const handCtx = handCanvas.getContext('2d');
const handStatus = document.getElementById('hand-status');

// Game Constants
const GRID_SIZE = 40;
const TILE_COUNT = canvas.width / GRID_SIZE; // 10 if canvas.width is 400
const INITIAL_SPEED = 300; // Very slow, constant speed for hand control

// Hand Tracking Constants
const NEUTRAL_ZONE = 0.15; // 15% of screen center is neutral
const SMOOTHING = 0.5;

// Game State
let snake = [];
let food = { x: 0, y: 0 };
let dx = 0;
let dy = 0;
let score = 0;
let highScore = localStorage.getItem('snakeHighScore') || 0;
let gameLoop;
let isGameRunning = false;
let lastRenderTime = 0;
let gameSpeed = INITIAL_SPEED;
let lastDirectionChangeTime = 0;
const DIRECTION_COOLDOWN = 150; // ms between direction changes via hand

// Hand Tracking State
let lastHandX = 0.5;
let lastHandY = 0.5;
let handPresent = false;

// Initialize High Score Display
highScoreElement.innerText = highScore.toString().padStart(3, '0');

// Audio (Optional - can be added later, for now visual only)

function initGame() {
    snake = [
        { x: 5, y: 5 },
        { x: 4, y: 5 },
        { x: 3, y: 5 }
    ];
    score = 0;
    dx = 1;
    dy = 0;
    gameSpeed = INITIAL_SPEED;
    scoreElement.innerText = '000';
    spawnFood();
    isGameRunning = true;
    overlay.classList.add('hidden');

    if (gameLoop) clearTimeout(gameLoop);
    gameTick();
}

function gameTick() {
    if (!isGameRunning) return;

    setTimeout(() => {
        if (!isGameRunning) return;
        update();
        draw();
        gameTick();
    }, gameSpeed);
}

function update() {
    // Move Snake
    const head = { x: snake[0].x + dx, y: snake[0].y + dy };

    // Wall Collision (Wrap around or Die? Let's die for classic feel)
    if (head.x < 0 || head.x >= TILE_COUNT || head.y < 0 || head.y >= TILE_COUNT) {
        gameOver();
        return;
    }

    // Self Collision
    for (let i = 0; i < snake.length; i++) {
        if (head.x === snake[i].x && head.y === snake[i].y) {
            gameOver();
            return;
        }
    }

    snake.unshift(head);

    // Eating Food
    if (head.x === food.x && head.y === food.y) {
        score += 10;
        scoreElement.innerText = score.toString().padStart(3, '0');
        // Speed remains constant now

        spawnFood();
        // Don't pop tail
    } else {
        snake.pop();
    }
}

function draw() {
    // Clear Canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Food
    drawFood();

    // Draw Snake
    snake.forEach((segment, index) => {
        drawSnakeSegment(segment, index);
    });
}

function drawSnakeSegment(segment, index) {
    const isHead = index === 0;

    ctx.fillStyle = isHead ? '#fff' : '#00ff88';
    ctx.shadowBlur = isHead ? 20 : 10;
    ctx.shadowColor = '#00ff88';

    // Slight gap between segments for style
    const size = GRID_SIZE - 2;
    const x = segment.x * GRID_SIZE + 1;
    const y = segment.y * GRID_SIZE + 1;

    ctx.fillRect(x, y, size, size);

    // Reset shadow for performance cleanup if needed, but here we want glow
    ctx.shadowBlur = 0;
}

function drawFood() {
    ctx.fillStyle = '#ff0055';
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#ff0055';

    // Draw as a circle or diamond
    const cx = food.x * GRID_SIZE + GRID_SIZE / 2;
    const cy = food.y * GRID_SIZE + GRID_SIZE / 2;
    const r = (GRID_SIZE / 2) - 2;

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
}

function spawnFood() {
    // Random position avoiding snake
    let valid = false;
    while (!valid) {
        food.x = Math.floor(Math.random() * TILE_COUNT);
        food.y = Math.floor(Math.random() * TILE_COUNT); // Fix: was missing definition

        valid = true;
        for (let segment of snake) {
            if (segment.x === food.x && segment.y === food.y) {
                valid = false;
                break;
            }
        }
    }
}

function gameOver() {
    isGameRunning = false;

    if (score > highScore) {
        highScore = score;
        localStorage.setItem('snakeHighScore', highScore);
        highScoreElement.innerText = highScore.toString().padStart(3, '0');
        overlayTitle.innerText = "NEW HIGH SCORE!";
        overlayTitle.style.color = "#00ff88"; // Winner green
    } else {
        overlayTitle.innerText = "GAME OVER";
        overlayTitle.style.color = "#ff0055"; // Loser red
    }

    overlaySubtitle.innerText = `FINAL SCORE: ${score}`;
    startBtn.innerText = "PLAY AGAIN";
    overlay.classList.remove('hidden');
}

// Input Handling
document.addEventListener('keydown', (e) => {
    // Prevent scrolling
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].indexOf(e.code) > -1) {
        e.preventDefault();
    }

    if (!isGameRunning && e.code === 'Space') {
        initGame();
        return;
    }

    switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
            if (dy !== 1) { dx = 0; dy = -1; }
            break;
        case 'ArrowDown':
        case 's':
        case 'S':
            if (dy !== -1) { dx = 0; dy = 1; }
            break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
            if (dx !== 1) { dx = -1; dy = 0; }
            break;
        case 'ArrowRight':
        case 'd':
        case 'D':
            if (dx !== -1) { dx = 1; dy = 0; }
            break;
    }
});

startBtn.addEventListener('click', initGame);

// MediaPipe Hands Initialization
const hands = new Hands({
    locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
    }
});

hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
});

hands.onResults(onHandResults);

const camera = new Camera(videoElement, {
    onFrame: async () => {
        await hands.send({ image: videoElement });
    },
    width: 400,
    height: 400
});
camera.start();

function onHandResults(results) {
    handCtx.save();
    handCtx.clearRect(0, 0, handCanvas.width, handCanvas.height);

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        handPresent = true;
        handStatus.innerText = "HAND DETECTED";
        handStatus.style.color = "#00ff88";

        const landmarks = results.multiHandLandmarks[0];

        // Draw landmarks
        drawConnectors(handCtx, landmarks, HAND_CONNECTIONS, { color: '#00ff88', lineWidth: 2 });
        drawLandmarks(handCtx, landmarks, { color: '#fff', lineWidth: 1, radius: 2 });

        // Calculate Position (Index MCP)
        const centerX = landmarks[9].x;
        const centerY = landmarks[9].y;

        handleHandMovement(centerX, centerY);
    } else {
        handPresent = false;
        handStatus.innerText = "NO HAND DETECTED";
        handStatus.style.color = "#ff0055";
        drawDirectionIndicator(0.5, 0.5); // Draw neutral state
    }
    handCtx.restore();
}

function handleHandMovement(x, y) {
    const now = Date.now();

    // Normalized coordinates (0 to 1)
    const diffX = x - 0.5;
    const diffY = y - 0.5;

    if (now - lastDirectionChangeTime > DIRECTION_COOLDOWN) {
        let newDx = dx;
        let newDy = dy;

        if (Math.abs(diffX) > NEUTRAL_ZONE || Math.abs(diffY) > NEUTRAL_ZONE) {
            if (Math.abs(diffX) > Math.abs(diffY)) {
                // Horizontal movement
                if (diffX > NEUTRAL_ZONE) {
                    // Right
                    if (dx !== -1) { newDx = 1; newDy = 0; }
                } else {
                    // Left
                    if (dx !== 1) { newDx = -1; newDy = 0; }
                }
            } else {
                // Vertical movement
                if (diffY > NEUTRAL_ZONE) {
                    // Down
                    if (dy !== -1) { newDx = 0; newDy = 1; }
                } else {
                    // Up
                    if (dy !== 1) { newDx = 0; newDy = -1; }
                }
            }

            if (newDx !== dx || newDy !== dy) {
                dx = newDx;
                dy = newDy;
                lastDirectionChangeTime = now;
            }
        }
    }

    drawDirectionIndicator(diffX, diffY);
}

function drawDirectionIndicator(diffX, diffY) {
    const centerX = handCanvas.width / 2;
    const centerY = handCanvas.height / 2;

    // Draw Neutral Zone Box
    handCtx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    handCtx.setLineDash([5, 5]);
    handCtx.strokeRect(
        centerX - (handCanvas.width * NEUTRAL_ZONE),
        centerY - (handCanvas.height * NEUTRAL_ZONE),
        handCanvas.width * NEUTRAL_ZONE * 2,
        handCanvas.height * NEUTRAL_ZONE * 2
    );
    handCtx.setLineDash([]);

    if (Math.abs(diffX) > NEUTRAL_ZONE || Math.abs(diffY) > NEUTRAL_ZONE) {
        handCtx.fillStyle = 'rgba(0, 255, 136, 0.6)';
        handCtx.beginPath();

        if (Math.abs(diffX) > Math.abs(diffY)) {
            if (diffX > 0) { // Right
                handCtx.moveTo(centerX + 60, centerY);
                handCtx.lineTo(centerX + 30, centerY - 20);
                handCtx.lineTo(centerX + 30, centerY + 20);
            } else { // Left
                handCtx.moveTo(centerX - 60, centerY);
                handCtx.lineTo(centerX - 30, centerY - 20);
                handCtx.lineTo(centerX - 30, centerY + 20);
            }
        } else {
            if (diffY > 0) { // Down
                handCtx.moveTo(centerX, centerY + 60);
                handCtx.lineTo(centerX - 20, centerY + 30);
                handCtx.lineTo(centerX + 20, centerY + 30);
            } else { // Up
                handCtx.moveTo(centerX, centerY - 60);
                handCtx.lineTo(centerX - 20, centerY - 30);
                handCtx.lineTo(centerX + 20, centerY - 30);
            }
        }
        handCtx.fill();
        handCtx.closePath();
    }
}

// Initial Draw
draw();
