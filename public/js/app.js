// ===== 小胖馋嘴店 — 点菜 + 厨房双模式 =====

var socket = io();
var recipes = [];
var cart = {};
var currentCategory = null;
var orders = [];          // 厨房模式：收到的订单列表
var currentMode = 'order';

var catIcons = {
  '凉菜': '🥒', '猪肉': '🥩', '鸡肉': '🐔', '牛肉': '🐂',
  '海鲜': '🦐', '豆蛋': '🥚', '蔬菜': '🥬', '汤品': '🍲', '主食': '🍚'
};


// ===== 工具函数 =====

function getTodayStr() {
  var now = new Date();
  return now.getFullYear() + '-' + (now.getMonth() + 1).toString().padStart(2, '0') + '-' + now.getDate().toString().padStart(2, '0');
}

var pendingOrders = [];
var todayOrders = [];

async function loadKitchenOrders() {
  var today = getTodayStr();
  // 加载待处理订单
  var pRes = await fetch('/api/orders?status=pending&date=' + today + '&limit=100');
  var pResult = await pRes.json();
  pendingOrders = pResult.data || [];
  // 兼容老数据（无 status 字段）
  if (pendingOrders.length === 0) {
    var resAll = await fetch('/api/orders?date=' + today + '&limit=200');
    var resultAll = await resAll.json();
    pendingOrders = (resultAll.data || []).filter(function (o) { return !o.status || o.status === 'pending'; });
  }
  // 加载今日全部订单
  var tRes = await fetch('/api/orders?date=' + today + '&limit=200');
  var tResult = await tRes.json();
  todayOrders = tResult.data || [];
  // 兼容老数据（无 status 的也算已确认）
  todayOrders = todayOrders.map(function (o) {
    if (!o.status) o.status = 'confirmed';
    return o;
  });

  updateKitchenBadge();
  if (currentMode === 'kitchen') {
    renderPendingOrders();
    renderTodayOrders();
  }
}

async function confirmKitchenOrder(id) {
  await fetch('/api/orders/' + id, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'confirmed' })
  });
  // 从待处理移到今日下单
  var order = pendingOrders.find(function (o) { return o.id === id; });
  if (order) {
    order.status = 'confirmed';
    todayOrders.unshift(order);
  }
  pendingOrders = pendingOrders.filter(function (o) { return o.id !== id; });
  updateKitchenBadge();
  renderPendingOrders();
  renderTodayOrders();
}

async function rejectKitchenOrder(id) {
  if (!confirm('确定拒绝该订单？将从记录中删除')) return;
  await fetch('/api/orders/' + id, { method: 'DELETE' });
  pendingOrders = pendingOrders.filter(function (o) { return o.id !== id; });
  todayOrders = todayOrders.filter(function (o) { return o.id !== id; });
  updateKitchenBadge();
  renderPendingOrders();
  renderTodayOrders();
}
// ===== 模式切换 =====

function switchMode(mode) {
  currentMode = mode;
  document.getElementById('navOrder').classList.toggle('active', mode === 'order');
  document.getElementById('navKitchen').classList.toggle('active', mode === 'kitchen');
  document.getElementById('navGames').classList.toggle('active', mode === 'games');
  document.getElementById('orderMode').classList.toggle('active', mode === 'order');
  document.getElementById('kitchenMode').classList.toggle('active', mode === 'kitchen');
  document.getElementById('gamesMode').classList.toggle('active', mode === 'games');
  if (mode === 'kitchen') {
    loadKitchenOrders();
  }
  if (mode !== 'games') {
    stopCurrentGame();
    backToGameMenu();
  }
}

// ===== Socket.IO — 厨房接单 =====

socket.on('new-order', function (ordered) {
  loadKitchenOrders();
  if (currentMode === 'kitchen') {
    flashStatus('🟢 新订单！');
  } else {
    showToast('📨 新订单已送达厨房！');
  }
});

function updateKitchenBadge() {
  if (pendingOrders.length > 0) {
    document.getElementById('kitchenStatus').textContent = '🟢 有 ' + pendingOrders.length + ' 个待处理订单';
  } else {
    document.getElementById('kitchenStatus').textContent = '🟡 等待接单中...';
  }
  document.getElementById('kitchenCount').textContent = '今日共 ' + todayOrders.length + ' 单，' + pendingOrders.length + ' 单待处理';
  var badge = document.getElementById('navKitchenBadge');
  if (badge) {
    if (pendingOrders.length > 0) {
      badge.style.display = 'block';
      badge.textContent = pendingOrders.length;
    } else {
      badge.style.display = 'none';
    }
  }
}

function flashStatus(msg) {
  var el = document.getElementById('kitchenStatus');
  el.textContent = msg;
  setTimeout(function () {
    el.textContent = pendingOrders.length > 0 ? '🟢 有待处理订单' : '🟡 等待接单中...';
  }, 2000);
}

// ===== 厨房模式渲染 =====

function renderPendingOrders() {
  var list = document.getElementById('pendingOrderList');
  if (pendingOrders.length === 0) {
    list.innerHTML = '<div class="empty">暂无待处理订单</div>';
    return;
  }
  var html = '';
  pendingOrders.forEach(function (order, idx) {
    html += '<div class="order-card">';
    html += '<div class="order-card-head">';
    html += '<span class="order-time">' + order.time + '</span>';
    html += '<span class="order-label">#' + order.id.toString().slice(-6) + '</span>';
    html += '</div>';
    html += '<div class="order-card-dishes">';
    (order.dishes || []).forEach(function (d) {
      html += '<div class="order-dish-chip">' + d.name + (d.quantity > 1 ? ' x' + d.quantity : '') + '</div>';
    });
    html += '</div>';
    html += '<button class="btn-view-order" onclick="viewOrderDetail(\'' + order.id + '\')">📋 查看用料与做法</button>';
    html += '<div class="order-card-actions">';
    html += '<button class="btn-kitchen-confirm" onclick="confirmKitchenOrder(' + order.id + ')">✅ 确认</button>';
    html += '<button class="btn-kitchen-reject" onclick="rejectKitchenOrder(' + order.id + ')">❌ 拒绝</button>';
    html += '</div>';
    html += '</div>';
  });
  list.innerHTML = html;
}

function renderTodayOrders() {
  var list = document.getElementById('todayOrderList');
  if (todayOrders.length === 0) {
    list.innerHTML = '<div class="empty">今日暂无订单</div>';
    return;
  }
  var html = '';
  todayOrders.forEach(function (order) {
    var statusLabel = order.status === 'pending' ? ' <span class="status-pending">待处理</span>' : ' <span class="status-confirmed">已确认</span>';
    html += '<div class="order-card order-today">';
    html += '<div class="order-card-head">';
    html += '<span class="order-time">' + order.time + '</span>';
    html += '<span class="order-label">#' + order.id.toString().slice(-6) + statusLabel + '</span>';
    html += '</div>';
    html += '<div class="order-card-dishes">';
    (order.dishes || []).forEach(function (d) {
      html += '<div class="order-dish-chip">' + d.name + (d.quantity > 1 ? ' x' + d.quantity : '') + '</div>';
    });
    html += '</div>';
    html += '</div>';
  });
  list.innerHTML = html;
}
function viewOrderDetail(orderId) {
  var order = pendingOrders.find(function(o) { return o.id == orderId; }) || todayOrders.find(function(o) { return o.id == orderId; });
  if (!order) return;
  var dishes = order.dishes;

  var html = '<p style="color:#999;font-size:0.85rem;margin-bottom:12px">下单时间：' + order.time + ' 订单号：#' + order.id.toString().slice(-6) + '</p>';
  dishes.forEach(function (r) {
    html += '<div class="kitchen-dish">';
    html += '<div class="kitchen-dish-name">' + r.name + '</div>';

    if (r.ingredients && r.ingredients.length > 0) {
      html += '<h4>🛒 食材</h4><ul class="ing-list">';
      r.ingredients.forEach(function (ing) {
        html += '<li><span>' + ing.name + '</span><span style="color:#e67e22;font-weight:500">' + ing.amount + '</span></li>';
      });
      html += '</ul>';
    }

    if (r.steps && r.steps.length > 0) {
      html += '<h4>📝 做法</h4><ul class="step-list-k">';
      r.steps.forEach(function (step, i) {
        html += '<li><span class="step-num-k">' + (i + 1) + '</span><span>' + step.text + '</span></li>';
      });
      html += '</ul>';
    }

    html += '</div>';
  });

  document.getElementById('orderDetailContent').innerHTML = html;
  document.getElementById('orderDetailModal').classList.add('show');
}

function closeOrderDetail() {
  document.getElementById('orderDetailModal').classList.remove('show');
}

// ===== 数据加载 =====

async function loadRecipes() {
  var res = await fetch('/api/recipes');
  recipes = await res.json();
  renderCategories();
}

// ===== 分类侧边栏 =====

function renderCategories() {
  var cats = [];
  var seen = {};
  recipes.forEach(function (r) {
    var cat = r.category || '其他';
    if (!seen[cat]) {
      seen[cat] = true;
      cats.push(cat);
    }
  });

  var html = '';
  cats.forEach(function (c) {
    var isActive = currentCategory === c || (!currentCategory && cats.indexOf(c) === 0);
    html += '<div class="cat-item' + (isActive ? ' active' : '') + '" data-cat="' + c + '" onclick="selectCategory(\'' + c + '\')">';
    html += '<span class="cat-icon">' + (catIcons[c] || '🍽️') + '</span>';
    html += '<span>' + c + '</span>';
    html += '</div>';
  });
  document.getElementById('catSidebar').innerHTML = html;

  if (!currentCategory && cats.length > 0) {
    currentCategory = cats[0];
  }
  renderDishes();
}

function selectCategory(cat) {
  currentCategory = cat;
  var items = document.querySelectorAll('#catSidebar .cat-item');
  items.forEach(function (item) {
    item.classList.toggle('active', item.getAttribute('data-cat') === cat);
  });
  renderDishes();
}

// ===== 菜品列表 =====

function renderDishes() {
  var cat = currentCategory;
  var filtered = recipes.filter(function (r) { return (r.category || '其他') === cat; });
  var panel = document.getElementById('dishPanel');

  if (filtered.length === 0) {
    panel.innerHTML = '<div class="empty">暂无菜品</div>';
    return;
  }

  var html = '<div class="dish-cat-title">' + cat + ' · ' + filtered.length + '道</div>';
  filtered.forEach(function (r) {
    var qty = cart[r.id] || 0;
    var photo = (r.photos && r.photos.length > 0) ? r.photos[0] : '';
    var desc = r.description || '';
    var tags = r.tags || [];

    html += '<div class="dish-item' + (qty > 0 ? ' selected' : '') + '">';
    html += '<img class="dish-img" src="' + photo + '" alt="' + r.name + '" onerror="this.style.display=\'none\'">';
    html += '<div class="dish-info">';
    html += '<div class="dish-name">' + r.name + '</div>';
    if (desc) html += '<div class="dish-desc">' + desc + '</div>';
    if (tags.length > 0) {
      html += '<div class="dish-tags">';
      tags.forEach(function (t) { html += '<span class="dish-tag">' + t + '</span>'; });
      html += '</div>';
    }
    html += '</div>';
    html += '<div class="dish-ctrl">';
    if (qty > 0) {
      html += '<button class="ctrl-btn ctrl-minus" onclick="event.stopPropagation();removeOne(\'' + r.id + '\')">−</button>';
    }
    html += '<button class="ctrl-btn ctrl-plus" onclick="event.stopPropagation();addOne(\'' + r.id + '\')">+</button>';
    html += '</div>';
    html += '</div>';
  });

  panel.innerHTML = html;
}

// ===== 购物车操作 =====

function addOne(id) {
  cart[id] = (cart[id] || 0) + 1;
  updateCartBar();
  renderDishes();
}

function removeOne(id) {
  if (cart[id] > 1) {
    cart[id]--;
  } else {
    delete cart[id];
  }
  updateCartBar();
  renderDishes();
}

function removeFromCart(id) {
  delete cart[id];
  updateCartBar();
  renderDishes();
  if (document.getElementById('cartModal').classList.contains('show')) {
    renderCartModal();
  }
}

function clearCart() {
  cart = {};
  updateCartBar();
  renderDishes();
  document.getElementById('cartModal').classList.remove('show');
}

// ===== 购物车弹窗 =====

function showCartModal() {
  var ids = Object.keys(cart);
  if (ids.length === 0) return;
  renderCartModal();
  document.getElementById('cartModal').classList.add('show');
}

function closeCartModal() {
  document.getElementById('cartModal').classList.remove('show');
}

function renderCartModal() {
  var ids = Object.keys(cart);
  var html = '';
  ids.forEach(function (id) {
    var r = recipes.find(function (r) { return r.id === id; });
    if (!r) return;
    var qty = cart[id] || 1;
    html += '<li>';
    html += '<div class="cart-item-info"><strong>' + r.name + '</strong><span class="cart-item-qty">x' + qty + '</span></div>';
    html += '<button class="cart-item-del" onclick="removeFromCart(\'' + id + '\')">删除</button>';
    html += '</li>';
  });
  document.getElementById('cartModalList').innerHTML = html || '<li style="color:#999;text-align:center;padding:20px">购物车为空</li>';
}

// ===== 底部栏状态 =====

function updateCartBar() {
  var ids = Object.keys(cart);
  var count = ids.length;

  var badge = document.getElementById('cartBadge');
  badge.textContent = count;
  badge.setAttribute('data-count', count);

  var btn = document.getElementById('btnOrder');
  if (count === 0) {
    document.getElementById('cartInfo').textContent = '未选择菜品';
    btn.disabled = true;
    btn.textContent = '一键下单';
  } else {
    document.getElementById('cartInfo').textContent = '已选 ' + count + ' 道菜';
    btn.disabled = false;
    btn.textContent = '一键下单 (' + count + ')';
  }
}

// ===== 下单流程 =====

function submitOrder() {
  var ids = Object.keys(cart);
  if (ids.length === 0) return;

  var html = '';
  ids.forEach(function (id) {
    var r = recipes.find(function (r) { return r.id === id; });
    if (!r) return;
    var qty = cart[id] || 1;
    html += '<div class="prep-dish">';
    html += '<div class="prep-dish-name">' + r.name + (qty > 1 ? ' x' + qty : '') + '</div>';
    if (r.ingredients && r.ingredients.length > 0) {
      html += '<ul>';
      r.ingredients.forEach(function (ing) {
        html += '<li><span>' + ing.name + '</span><span class="amount">' + ing.amount + '</span></li>';
      });
      html += '</ul>';
    } else {
      html += '<p style="color:#999;font-size:0.85rem">暂无食材信息</p>';
    }
    html += '</div>';
  });

  document.getElementById('prepContent').innerHTML = html;
  document.getElementById('prepModal').classList.add('show');
}

function closePrepModal() {
  document.getElementById('prepModal').classList.remove('show');
}

function confirmOrder() {
  var ids = Object.keys(cart);
  if (ids.length === 0) return;
  document.getElementById('prepModal').classList.remove('show');

  socket.emit('order-recipes', { cart: cart });
  showToast('已下单！厨房已收到通知 📨');
  clearCart();
  // 延迟刷新厨房订单列表
  setTimeout(function () {
    loadKitchenOrders();
  }, 500);
}

// ===== 工具函数 =====

function showToast(msg) {
  var el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(function () { el.remove(); }, 2500);
}

// ===== 小游戏 =====
var currentGame = null;
var currentGameName = null;
var gameScriptEl = null;

function startGame(name) {
  currentGameName = name;
  document.getElementById('gamesMenu').style.display = 'none';
  document.getElementById('gamePlayArea').style.display = 'flex';
  var titles = { tetris: '俄罗斯方块', match3: '消消乐', snake: '贪吃蛇' };
  document.getElementById('gameTitle').textContent = titles[name] || name;
  document.getElementById('gameScore').textContent = '得分: 0';

  if (gameScriptEl) { gameScriptEl.remove(); }

  gameScriptEl = document.createElement('script');
  gameScriptEl.src = 'js/games/' + name + '.js';
  gameScriptEl.onload = function () {
    var canvas = document.getElementById('gameCanvas');
    currentGame = window.Game;
    currentGame.init(canvas, setGameScore);
    renderDpad(name);
    currentGame.start();
  };
  document.body.appendChild(gameScriptEl);
}

function backToGameMenu() {
  stopCurrentGame();
  document.getElementById('gamesMenu').style.display = 'flex';
  document.getElementById('gamePlayArea').style.display = 'none';
  document.getElementById('gameControls').innerHTML = '';
  if (gameScriptEl) { gameScriptEl.remove(); gameScriptEl = null; }
  currentGameName = null;
}

function stopCurrentGame() {
  if (currentGame && currentGame.stop) { currentGame.stop(); }
  currentGame = null;
}

function setGameScore(score) {
  document.getElementById('gameScore').textContent = '得分: ' + score;
}

function renderDpad(gameName) {
  if (gameName === 'tetris') {
    document.getElementById('gameControls').innerHTML =
      '<div class="game-controls-row"><button class="btn-dpad placeholder"></button><button class="btn-dpad" ontouchstart="handleGameBtn(event,\'ArrowUp\')" onmousedown="handleGameBtn(event,\'ArrowUp\')">▲</button><button class="btn-dpad placeholder"></button></div>' +
      '<div class="game-controls-row"><button class="btn-dpad" ontouchstart="handleGameBtn(event,\'ArrowLeft\')" onmousedown="handleGameBtn(event,\'ArrowLeft\')">◀</button><button class="btn-dpad" ontouchstart="handleGameBtn(event,\'ArrowDown\')" onmousedown="handleGameBtn(event,\'ArrowDown\')">▼</button><button class="btn-dpad" ontouchstart="handleGameBtn(event,\'ArrowRight\')" onmousedown="handleGameBtn(event,\'ArrowRight\')">▶</button></div>' +
      '<div style="margin-top:4px"><button class="btn-dpad" style="width:auto;padding:0 20px;font-size:0.85rem;font-weight:600" ontouchstart="handleGameBtn(event,\' \')" onmousedown="handleGameBtn(event,\' \')">旋转</button></div>';
  } else if (gameName === 'match3') {
    document.getElementById('gameControls').innerHTML = '<p style="color:#999;font-size:0.8rem">点击相邻两个宝石交换位置，三连消即可得分</p>';
  } else if (gameName === 'snake') {
    document.getElementById('gameControls').innerHTML =
      '<div class="game-controls-row"><button class="btn-dpad placeholder"></button><button class="btn-dpad" ontouchstart="handleGameBtn(event,\'ArrowUp\')" onmousedown="handleGameBtn(event,\'ArrowUp\')">▲</button><button class="btn-dpad placeholder"></button></div>' +
      '<div class="game-controls-row"><button class="btn-dpad" ontouchstart="handleGameBtn(event,\'ArrowLeft\')" onmousedown="handleGameBtn(event,\'ArrowLeft\')">◀</button><button class="btn-dpad" ontouchstart="handleGameBtn(event,\'ArrowDown\')" onmousedown="handleGameBtn(event,\'ArrowDown\')">▼</button><button class="btn-dpad" ontouchstart="handleGameBtn(event,\'ArrowRight\')" onmousedown="handleGameBtn(event,\'ArrowRight\')">▶</button></div>';
  }
}

function handleGameBtn(e, key) {
  e.preventDefault();
  if (currentGame && currentGame.handleKey) {
    currentGame.handleKey(key);
  }
}

document.addEventListener('keydown', function (e) {
  if (currentMode !== 'games' || !currentGame || !currentGame.handleKey) return;
  e.preventDefault();
  currentGame.handleKey(e.key);
});

// ===== 初始化 =====
loadRecipes();
