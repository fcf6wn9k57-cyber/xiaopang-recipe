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

// ===== 模式切换 =====

function switchMode(mode) {
  currentMode = mode;
  document.getElementById('tabOrder').classList.toggle('active', mode === 'order');
  document.getElementById('tabKitchen').classList.toggle('active', mode === 'kitchen');
  document.getElementById('orderMode').classList.toggle('active', mode === 'order');
  document.getElementById('kitchenMode').classList.toggle('active', mode === 'kitchen');
  if (mode === 'kitchen') {
    renderKitchenOrders();
  }
}

// ===== Socket.IO — 厨房接单 =====

socket.on('new-order', function (ordered) {
  // 记录订单
  var now = new Date();
  var time = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
  orders.unshift({
    id: Date.now(),
    time: time,
    dishes: ordered
  });

  // 更新厨房状态
  updateKitchenBadge();

  // 如果当前在厨房模式，实时刷新列表
  if (currentMode === 'kitchen') {
    renderKitchenOrders();
    flashStatus('🟢 新订单！');
  } else {
    // 在点菜模式，提示切换到厨房查看
    showToast('📨 新订单已送达厨房！');
    document.getElementById('tabKitchen').style.animation = 'pulse 0.5s ease 3';
    setTimeout(function () {
      document.getElementById('tabKitchen').style.animation = '';
    }, 1500);
  }
});

function updateKitchenBadge() {
  document.getElementById('kitchenStatus').textContent = '🟢 有待处理订单';
  document.getElementById('kitchenCount').textContent = '今日 ' + orders.length + ' 单';
}

function flashStatus(msg) {
  var el = document.getElementById('kitchenStatus');
  el.textContent = msg;
  setTimeout(function () {
    el.textContent = orders.length > 0 ? '🟢 有待处理订单' : '🟡 等待接单中...';
  }, 2000);
}

// ===== 厨房模式渲染 =====

function renderKitchenOrders() {
  var list = document.getElementById('kitchenOrderList');
  if (orders.length === 0) {
    list.innerHTML = '<div class="empty">还没有新订单</div>';
    document.getElementById('kitchenStatus').textContent = '🟡 等待接单中...';
    document.getElementById('kitchenCount').textContent = '今日 0 单';
    return;
  }

  updateKitchenBadge();

  var html = '';
  orders.forEach(function (order, idx) {
    html += '<div class="order-card' + (idx === 0 ? ' order-new' : '') + '">';
    html += '<div class="order-card-head">';
    html += '<span class="order-time">' + order.time + '</span>';
    html += '<span class="order-label">#' + (orders.length - idx) + '</span>';
    html += '</div>';
    html += '<div class="order-card-dishes">';
    order.dishes.forEach(function (r) {
      html += '<div class="order-dish-chip">' + r.name + '</div>';
    });
    html += '</div>';
    html += '<button class="btn-view-order" onclick="viewOrderDetail(' + idx + ')">📋 查看做法与用料</button>';
    html += '</div>';
  });

  list.innerHTML = html;
}

function viewOrderDetail(idx) {
  var order = orders[idx];
  if (!order) return;
  var dishes = order.dishes;

  var html = '<p style="color:#999;font-size:0.85rem;margin-bottom:12px">下单时间：' + order.time + '</p>';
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
      html += '<span class="ctrl-qty">' + qty + '</span>';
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

  // 本地也记录订单（同设备切到厨房模式也能看到）
  var now = new Date();
  var time = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
  var orderedDishes = ids.map(function (id) { return recipes.find(function (r) { return r.id === id; }); }).filter(Boolean);
  orders.unshift({ id: Date.now(), time: time, dishes: orderedDishes });
  updateKitchenBadge();
  if (currentMode === 'kitchen') renderKitchenOrders();

  socket.emit('order-recipes', ids);
  showToast('已下单！厨房已收到通知 📨');
  clearCart();
}

// ===== 工具函数 =====

function showToast(msg) {
  var el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(function () { el.remove(); }, 2500);
}

// ===== 初始化 =====
loadRecipes();
