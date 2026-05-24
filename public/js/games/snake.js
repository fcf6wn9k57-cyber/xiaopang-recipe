// 贪吃蛇
(function () {
  var COLS = 20, ROWS = 20, BLOCK = 0;
  var canvas, ctx, onScore, rafId;
  var snake, food, dir, nextDir, score, speed, running;

  function calcBlock() {
    var w = Math.floor(canvas.width / COLS);
    var h = Math.floor(canvas.height / ROWS);
    BLOCK = Math.min(w, h);
  }

  function spawnFood() {
    var free = [];
    var set = {};
    snake.forEach(function (p) { set[p.x + ',' + p.y] = true; });
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        if (!set[x + ',' + y]) free.push({ x: x, y: y });
      }
    }
    if (free.length === 0) return;
    food = free[Math.floor(Math.random() * free.length)];
  }

  function moveSnake() {
    dir = nextDir;
    var head = snake[0];
    var nx = head.x, ny = head.y;
    if (dir === 'ArrowUp') ny--;
    else if (dir === 'ArrowDown') ny++;
    else if (dir === 'ArrowLeft') nx--;
    else if (dir === 'ArrowRight') nx++;

    if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) { gameOver(); return; }
    if (snake.some(function (p) { return p.x === nx && p.y === ny; })) { gameOver(); return; }

    snake.unshift({ x: nx, y: ny });
    if (nx === food.x && ny === food.y) {
      score += 10;
      speed = Math.max(60, speed - 3);
      if (onScore) onScore(score);
      spawnFood();
    } else {
      snake.pop();
    }
  }

  function draw() {
    calcBlock();
    var ox = (canvas.width - BLOCK * COLS) / 2;
    var oy = (canvas.height - BLOCK * ROWS) / 2;

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // snake
    snake.forEach(function (p, i) {
      ctx.fillStyle = i === 0 ? '#2ecc71' : '#27ae60';
      ctx.fillRect(ox + p.x * BLOCK + 1, oy + p.y * BLOCK + 1, BLOCK - 2, BLOCK - 2);
    });

    // food
    if (food) {
      ctx.fillStyle = '#e74c3c';
      ctx.beginPath();
      ctx.arc(ox + food.x * BLOCK + BLOCK / 2, oy + food.y * BLOCK + BLOCK / 2, BLOCK / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function gameOver() {
    running = false;
    clearTimeout(rafId);
    draw();
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.font = (BLOCK * 1.2) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('游戏结束', canvas.width / 2, canvas.height / 2);
  }

  function tick() {
    if (!running) return;
    moveSnake();
    if (!running) return;
    draw();
    rafId = setTimeout(tick, speed);
  }

  function handleKey(key) {
    if (!running) return;
    var opposites = { ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };
    if (key !== opposites[dir]) {
      nextDir = key;
    }
  }

  window.Game = {
    init: function (c, cb) {
      canvas = c; onScore = cb;
      ctx = canvas.getContext('2d');
    },
    start: function () {
      calcBlock();
      var cx = Math.floor(COLS / 2);
      snake = [{ x: cx, y: 10 }, { x: cx, y: 9 }, { x: cx, y: 8 }];
      dir = 'ArrowDown';
      nextDir = 'ArrowDown';
      score = 0;
      speed = 150;
      running = true;
      if (onScore) onScore(0);
      spawnFood();
      draw();
      tick();
    },
    stop: function () {
      running = false;
      clearTimeout(rafId);
    },
    handleKey: handleKey
  };
})();
