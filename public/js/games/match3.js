// 消消乐 (Match-3)
(function () {
  var SIZE = 8, BLOCK = 0, GAP = 2;
  var canvas, ctx, onScore, rafId;
  var board, score, running;
  var selected = null, animating = false;

  var GEMS = ['🔴','🟠','🟡','🟢','🔵','🟣'];
  var COLORS = ['#e74c3c','#f39c12','#f1c40f','#2ecc71','#3498db','#9b59b6'];

  function calcBlock() {
    BLOCK = Math.floor((Math.min(canvas.width, canvas.height) - GAP * (SIZE + 1)) / SIZE);
  }

  function resetBoard() {
    board = [];
    for (var y = 0; y < SIZE; y++) {
      board[y] = [];
      for (var x = 0; x < SIZE; x++) {
        var g;
        do {
          g = Math.floor(Math.random() * GEMS.length);
        } while (wouldMatch(x, y, g));
        board[y][x] = g;
      }
    }
  }

  function wouldMatch(x, y, gem) {
    if (x >= 2 && board[y][x - 1] === gem && board[y][x - 2] === gem) return true;
    if (y >= 2 && board[y - 1] && board[y - 1][x] === gem && board[y - 2] && board[y - 2][x] === gem) return true;
    return false;
  }

  function draw() {
    calcBlock();
    var offsetX = (canvas.width - (BLOCK * SIZE + GAP * (SIZE + 1))) / 2;
    var offsetY = (canvas.height - (BLOCK * SIZE + GAP * (SIZE + 1))) / 2;

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (var y = 0; y < SIZE; y++) {
      for (var x = 0; x < SIZE; x++) {
        var cx = offsetX + x * (BLOCK + GAP) + GAP;
        var cy = offsetY + y * (BLOCK + GAP) + GAP;
        ctx.fillStyle = COLORS[board[y][x]] || '#888';
        ctx.beginPath();
        ctx.roundRect(cx, cy, BLOCK, BLOCK, 6);
        ctx.fill();
        if (selected && selected.x === x && selected.y === y) {
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(cx, cy, BLOCK, BLOCK, 6);
          ctx.stroke();
        }
      }
    }
  }

  function swap(x1, y1, x2, y2) {
    var tmp = board[y1][x1];
    board[y1][x1] = board[y2][x2];
    board[y2][x2] = tmp;
  }

  function findMatches() {
    var matched = {};
    // horizontal
    for (var y = 0; y < SIZE; y++) {
      for (var x = 0; x < SIZE - 2; x++) {
        if (board[y][x] === board[y][x+1] && board[y][x] === board[y][x+2]) {
          for (var k = x; k < SIZE && board[y][k] === board[y][x]; k++) {
            matched[y + ',' + k] = true;
          }
        }
      }
    }
    // vertical
    for (var x = 0; x < SIZE; x++) {
      for (var y = 0; y < SIZE - 2; y++) {
        if (board[y][x] === board[y+1][x] && board[y][x] === board[y+2][x]) {
          for (var k = y; k < SIZE && board[k][x] === board[y][x]; k++) {
            matched[k + ',' + x] = true;
          }
        }
      }
    }
    return Object.keys(matched);
  }

  function removeAndFill(matches) {
    var count = matches.length;
    if (count === 0) return 0;
    matches.forEach(function (key) {
      var parts = key.split(',');
      board[parseInt(parts[0])][parseInt(parts[1])] = -1;
    });
    // gravity
    for (var x = 0; x < SIZE; x++) {
      var col = [];
      for (var y = SIZE - 1; y >= 0; y--) {
        if (board[y][x] !== -1) col.push(board[y][x]);
      }
      while (col.length < SIZE) { col.push(Math.floor(Math.random() * GEMS.length)); }
      for (var y = SIZE - 1; y >= 0; y--) {
        board[y][x] = col[SIZE - 1 - y];
      }
    }
    return count;
  }

  function processMatches() {
    var matches = findMatches();
    if (matches.length === 0) { animating = false; return; }
    score += matches.length * 10;
    if (onScore) onScore(score);
    removeAndFill(matches);
    draw();
    setTimeout(function () { processMatches(); }, 200);
  }

  function handleClick(ex, ey) {
    if (!running || animating) return;
    calcBlock();
    var offsetX = (canvas.width - (BLOCK * SIZE + GAP * (SIZE + 1))) / 2;
    var offsetY = (canvas.height - (BLOCK * SIZE + GAP * (SIZE + 1))) / 2;
    var rect = canvas.getBoundingClientRect();
    var scaleX = canvas.width / rect.width;
    var scaleY = canvas.height / rect.height;
    var mx = (ex - rect.left) * scaleX - offsetX;
    var my = (ey - rect.top) * scaleY - offsetY;
    var x = Math.floor(mx / (BLOCK + GAP));
    var y = Math.floor(my / (BLOCK + GAP));
    if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return;

    if (!selected) {
      selected = { x: x, y: y };
      draw();
    } else {
      var dx = Math.abs(selected.x - x), dy = Math.abs(selected.y - y);
      if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1)) {
        animating = true;
        swap(selected.x, selected.y, x, y);
        selected = null;
        draw();
        setTimeout(function () { processMatches(); }, 150);
      } else {
        selected = { x: x, y: y };
        draw();
      }
    }
  }

  window.Game = {
    init: function (c, cb) {
      canvas = c; onScore = cb;
      ctx = canvas.getContext('2d');
      canvas.addEventListener('click', function (e) { handleClick(e.clientX, e.clientY); });
      canvas.addEventListener('touchstart', function (e) {
        e.preventDefault();
        if (e.touches.length > 0) handleClick(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: false });
    },
    start: function () {
      score = 0; running = true;
      if (onScore) onScore(0);
      resetBoard();
      selected = null;
      animating = false;
      draw();
    },
    stop: function () {
      running = false;
      cancelAnimationFrame(rafId);
    },
    handleKey: function () {}
  };
})();
