// 俄罗斯方块
(function () {
  var COLS = 10, ROWS = 20, BLOCK = 0;
  var canvas, ctx, onScore, rafId;
  var board, current, currentX, currentY, score, level, speed, running;

  var SHAPES = [
    [[1,1,1,1]],
    [[1,1],[1,1]],
    [[0,1,0],[1,1,1]],
    [[1,0,0],[1,1,1]],
    [[0,0,1],[1,1,1]],
    [[0,1,1],[1,1,0]],
    [[1,1,0],[0,1,1]]
  ];

  var COLORS = ['#0ff','#ff0','#a0f','#f00','#0f0','#f80','#08f'];

  function calcBlock() {
    var w = Math.floor(canvas.width / COLS);
    var h = Math.floor(canvas.height / ROWS);
    BLOCK = Math.min(w, h);
  }

  function newPiece() {
    var idx = Math.floor(Math.random() * SHAPES.length);
    current = SHAPES[idx].map(function (r) { return r.slice(); });
    currentX = Math.floor((COLS - current[0].length) / 2);
    currentY = 0;
    if (collision()) { gameOver(); }
  }

  function collision() {
    for (var y = 0; y < current.length; y++) {
      for (var x = 0; x < current[y].length; x++) {
        if (!current[y][x]) continue;
        var bx = currentX + x, by = currentY + y;
        if (bx < 0 || bx >= COLS || by >= ROWS) return true;
        if (by >= 0 && board[by][bx]) return true;
      }
    }
    return false;
  }

  function lock() {
    for (var y = 0; y < current.length; y++) {
      for (var x = 0; x < current[y].length; x++) {
        if (current[y][x]) {
          var by = currentY + y;
          if (by < 0) { gameOver(); return; }
          board[by][currentX + x] = current[y][x];
        }
      }
    }
    clearLines();
    newPiece();
  }

  function clearLines() {
    var lines = 0;
    for (var y = ROWS - 1; y >= 0; y--) {
      if (board[y].every(function (c) { return c; })) {
        board.splice(y, 1);
        board.unshift(new Array(COLS).fill(0));
        lines++;
        y++;
      }
    }
    if (lines > 0) {
      score += lines * 100 * level;
      level = Math.floor(score / 500) + 1;
      speed = Math.max(100, 800 - (level - 1) * 80);
      if (onScore) onScore(score);
    }
  }

  function rotate() {
    var r = current.length, c = current[0].length;
    var rotated = new Array(c);
    for (var i = 0; i < c; i++) { rotated[i] = new Array(r); }
    for (var y = 0; y < r; y++) {
      for (var x = 0; x < c; x++) {
        rotated[x][r - 1 - y] = current[y][x];
      }
    }
    var prev = current;
    current = rotated;
    if (collision()) { current = prev; }
  }

  function move(dx, dy) {
    currentX += dx; currentY += dy;
    if (collision()) { currentX -= dx; currentY -= dy; if (dy > 0) lock(); return false; }
    return true;
  }

  function hardDrop() {
    while (!collision()) { currentY++; }
    currentY--;
    lock();
  }

  function gameOver() {
    running = false;
    cancelAnimationFrame(rafId);
    draw();
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.font = (BLOCK * 1.2) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('游戏结束', canvas.width / 2, canvas.height / 2);
  }

  function draw() {
    calcBlock();
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        if (board[y][x]) {
          ctx.fillStyle = COLORS[board[y][x] - 1] || '#888';
          ctx.fillRect(x * BLOCK, y * BLOCK, BLOCK - 1, BLOCK - 1);
        }
      }
    }

    if (running && current) {
      for (var y = 0; y < current.length; y++) {
        for (var x = 0; x < current[y].length; x++) {
          if (current[y][x]) {
            ctx.fillStyle = COLORS[current[y][x] - 1] || '#888';
            ctx.fillRect((currentX + x) * BLOCK, (currentY + y) * BLOCK, BLOCK - 1, BLOCK - 1);
          }
        }
      }
    }
  }

  function tick() {
    if (!running) return;
    move(0, 1);
    draw();
    rafId = setTimeout(tick, speed);
  }

  function handleKey(key) {
    if (!running) return;
    if (key === 'ArrowLeft') move(-1, 0);
    else if (key === 'ArrowRight') move(1, 0);
    else if (key === 'ArrowDown') move(0, 1);
    else if (key === 'ArrowUp' || key === ' ') rotate();
    else if (key === 'ArrowUp') rotate();
    draw();
  }

  window.Game = {
    init: function (c, cb) {
      canvas = c; onScore = cb;
      ctx = canvas.getContext('2d');
    },
    start: function () {
      board = new Array(ROWS).fill(null).map(function () { return new Array(COLS).fill(0); });
      score = 0; level = 1; speed = 800; running = true;
      calcBlock();
      if (onScore) onScore(0);
      newPiece();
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
