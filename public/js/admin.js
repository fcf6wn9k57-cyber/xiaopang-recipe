// ===== 后台管理 =====

let editMode = false;
let editingId = null;

async function loadRecipeList() {
  const res = await fetch('/api/recipes');
  const recipes = await res.json();
  const list = document.getElementById('adminRecipeList');
  if (recipes.length === 0) {
    list.innerHTML = '<li style="color:#999;text-align:center;padding:20px">暂无菜谱</li>';
    return;
  }
  list.innerHTML = recipes.map(r =>
    '<li>' +
      '<span class="name">' + r.name + ' <span style="color:#999;font-size:0.8rem">(' + r.id + ')</span></span>' +
      '<span class="actions">' +
        '<button class="btn-primary" style="padding:6px 12px;font-size:0.8rem;width:auto" onclick="editRecipe(\'' + r.id + '\')">编辑</button>' +
        '<button class="btn-danger" onclick="deleteRecipe(\'' + r.id + '\')">删除</button>' +
      '</span>' +
    '</li>'
  ).join('');
}

function addIngredient() {
  const li = document.createElement('li');
  li.innerHTML = '<input type="text" placeholder="食材名称" class="ing-name"><input type="text" placeholder="用量" class="ing-amount"><button class="btn-remove" onclick="removeItem(this)">✕</button>';
  document.getElementById('ingredientList').appendChild(li);
}

function addStep() {
  const li = document.createElement('li');
  li.innerHTML = '<input type="text" placeholder="步骤描述" class="step-text" style="flex:3"><input type="file" class="step-photo-file" accept="image/*"><button class="btn-remove" onclick="removeItem(this)">✕</button>';
  document.getElementById('stepList').appendChild(li);
}

function removeItem(btn) {
  const list = btn.closest('ul');
  if (list.children.length > 1) {
    btn.closest('li').remove();
  }
}

async function saveRecipe() {
  const id = document.getElementById('recipeId').value.trim();
  const name = document.getElementById('recipeName').value.trim();
  if (!id || !name) {
    alert('请填写菜谱 ID 和菜名');
    return;
  }

  const photoFiles = document.getElementById('recipePhotos').files;
  const existingPhotos = JSON.parse(document.getElementById('existingPhotos').value);
  let photoUrls = [...existingPhotos];

  if (photoFiles.length > 0) {
    const formData = new FormData();
    for (const f of photoFiles) { formData.append('photos', f); }
    const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData });
    const data = await uploadRes.json();
    photoUrls = photoUrls.concat(data.urls);
  }

  const ingredients = [];
  document.querySelectorAll('#ingredientList li').forEach(li => {
    const nameEl = li.querySelector('.ing-name');
    const amountEl = li.querySelector('.ing-amount');
    if (nameEl && amountEl && nameEl.value.trim()) {
      ingredients.push({ name: nameEl.value.trim(), amount: amountEl.value.trim() });
    }
  });

  const steps = [];
  const stepItems = document.querySelectorAll('#stepList li');
  for (const li of stepItems) {
    const textEl = li.querySelector('.step-text');
    const fileEl = li.querySelector('.step-photo-file');
    const text = textEl ? textEl.value.trim() : '';
    if (!text) continue;
    let photoUrl = '';
    if (fileEl && fileEl.files.length > 0) {
      const fd = new FormData();
      fd.append('photos', fileEl.files[0]);
      const uploadRes = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await uploadRes.json();
      photoUrl = data.urls[0] || '';
    }
    steps.push({ text, photo: photoUrl });
  }

  const recipe = {
    id,
    name,
    description: document.getElementById('recipeDesc').value.trim(),
    category: document.getElementById('recipeCategory').value.trim(),
    tags: document.getElementById('recipeTags').value.split(',').map(t => t.trim()).filter(Boolean),
    photos: photoUrls,
    ingredients,
    steps
  };

  const res = await fetch('/api/recipes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(recipe)
  });

  if (res.ok) {
    alert('菜谱已保存！');
    clearForm();
    loadRecipeList();
  } else {
    const err = await res.json();
    alert('保存失败：' + err.error);
  }
}

async function editRecipe(id) {
  const res = await fetch('/api/recipes/' + id);
  const r = await res.json();
  editMode = true;
  editingId = id;

  document.getElementById('formTitle').textContent = '编辑菜谱：' + r.name;
  document.getElementById('recipeId').value = r.id;
  document.getElementById('recipeId').disabled = true;
  document.getElementById('recipeName').value = r.name;
  document.getElementById('recipeDesc').value = r.description || '';
  document.getElementById('recipeCategory').value = r.category || '';
  document.getElementById('recipeTags').value = (r.tags || []).join(', ');
  document.getElementById('existingPhotos').value = JSON.stringify(r.photos || []);
  document.getElementById('saveBtn').style.display = 'none';
  document.getElementById('editBtn').style.display = 'block';
  document.getElementById('cancelEditBtn').style.display = 'block';

  // 预览已有图片
  const previews = document.getElementById('photoPreviews');
  previews.innerHTML = (r.photos || []).map(p => '<img src="' + p + '" onerror="this.remove()">').join('');

  // 填充食材
  const ingList = document.getElementById('ingredientList');
  ingList.innerHTML = '';
  if (r.ingredients && r.ingredients.length > 0) {
    r.ingredients.forEach(ing => {
      const li = document.createElement('li');
      li.innerHTML = '<input type="text" placeholder="食材名称" class="ing-name" value="' + ing.name + '"><input type="text" placeholder="用量" class="ing-amount" value="' + ing.amount + '"><button class="btn-remove" onclick="removeItem(this)">✕</button>';
      ingList.appendChild(li);
    });
  } else {
    addIngredient();
  }

  // 填充步骤
  const stepList = document.getElementById('stepList');
  stepList.innerHTML = '';
  if (r.steps && r.steps.length > 0) {
    r.steps.forEach(step => {
      const li = document.createElement('li');
      li.innerHTML = '<input type="text" placeholder="步骤描述" class="step-text" style="flex:3" value="' + step.text + '"><input type="file" class="step-photo-file" accept="image/*"><button class="btn-remove" onclick="removeItem(this)">✕</button>';
      stepList.appendChild(li);
    });
  } else {
    addStep();
  }

  window.scrollTo({ top: document.getElementById('formTitle').offsetTop, behavior: 'smooth' });
}

async function updateRecipe() {
  const id = editingId;
  const name = document.getElementById('recipeName').value.trim();
  if (!name) { alert('请填写菜名'); return; }

  const photoFiles = document.getElementById('recipePhotos').files;
  const existingPhotos = JSON.parse(document.getElementById('existingPhotos').value);
  let photoUrls = [...existingPhotos];

  if (photoFiles.length > 0) {
    const formData = new FormData();
    for (const f of photoFiles) { formData.append('photos', f); }
    const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData });
    const data = await uploadRes.json();
    photoUrls = photoUrls.concat(data.urls);
  }

  const ingredients = [];
  document.querySelectorAll('#ingredientList li').forEach(li => {
    const nameEl = li.querySelector('.ing-name');
    const amountEl = li.querySelector('.ing-amount');
    if (nameEl && amountEl && nameEl.value.trim()) {
      ingredients.push({ name: nameEl.value.trim(), amount: amountEl.value.trim() });
    }
  });

  const steps = [];
  const stepItems = document.querySelectorAll('#stepList li');
  for (const li of stepItems) {
    const textEl = li.querySelector('.step-text');
    const fileEl = li.querySelector('.step-photo-file');
    const text = textEl ? textEl.value.trim() : '';
    if (!text) continue;
    let photoUrl = '';
    if (fileEl && fileEl.files.length > 0) {
      const fd = new FormData();
      fd.append('photos', fileEl.files[0]);
      const uploadRes = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await uploadRes.json();
      photoUrl = data.urls[0] || '';
    }
    steps.push({ text, photo: photoUrl });
  }

  const recipe = {
    id,
    name,
    description: document.getElementById('recipeDesc').value.trim(),
    category: document.getElementById('recipeCategory').value.trim(),
    tags: document.getElementById('recipeTags').value.split(',').map(t => t.trim()).filter(Boolean),
    photos: photoUrls,
    ingredients,
    steps
  };

  const res = await fetch('/api/recipes/' + id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(recipe)
  });

  if (res.ok) {
    alert('菜谱已更新！');
    cancelEdit();
    loadRecipeList();
  }
}

function cancelEdit() {
  editMode = false;
  editingId = null;
  document.getElementById('formTitle').textContent = '新增菜谱';
  document.getElementById('saveBtn').style.display = 'block';
  document.getElementById('editBtn').style.display = 'none';
  document.getElementById('cancelEditBtn').style.display = 'none';
  document.getElementById('recipeId').disabled = false;
  clearForm();
}

function clearForm() {
  document.getElementById('recipeId').value = '';
  document.getElementById('recipeName').value = '';
  document.getElementById('recipeDesc').value = '';
  document.getElementById('recipeCategory').value = '';
  document.getElementById('recipeTags').value = '';
  document.getElementById('existingPhotos').value = '[]';
  document.getElementById('photoPreviews').innerHTML = '';
  document.getElementById('recipePhotos').value = '';

  const ingList = document.getElementById('ingredientList');
  ingList.innerHTML = '<li><input type="text" placeholder="食材名称" class="ing-name"><input type="text" placeholder="用量" class="ing-amount"><button class="btn-remove" onclick="removeItem(this)">✕</button></li>';

  const stepList = document.getElementById('stepList');
  stepList.innerHTML = '<li><input type="text" placeholder="步骤描述" class="step-text" style="flex:3"><input type="file" class="step-photo-file" accept="image/*"><button class="btn-remove" onclick="removeItem(this)">✕</button></li>';
}

async function deleteRecipe(id) {
  if (!confirm('确定要删除这个菜谱吗？关联的图片也会被删除。')) return;
  const res = await fetch('/api/recipes/' + id, { method: 'DELETE' });
  if (res.ok) {
    loadRecipeList();
  }
}

// 图片预览
document.getElementById('recipePhotos').addEventListener('change', function() {
  const previews = document.getElementById('photoPreviews');
  for (const file of this.files) {
    const reader = new FileReader();
    reader.onload = e => {
      const img = document.createElement('img');
      img.src = e.target.result;
      previews.appendChild(img);
    };
    reader.readAsDataURL(file);
  }
});

// ===== 微信推送配置 =====

async function loadPushConfig() {
  var res = await fetch('/api/config');
  var config = await res.json();
  if (config.hasPushKey) {
    document.getElementById('pushKeyInput').placeholder = '已配置 (隐藏)';
    document.getElementById('pushStatus').textContent = '✅ 微信推送已配置';
  }
}

async function savePushKey() {
  var key = document.getElementById('pushKeyInput').value.trim();
  if (!key) { alert('请输入 SendKey'); return; }
  var res = await fetch('/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pushKey: key })
  });
  if (res.ok) {
    document.getElementById('pushStatus').textContent = '✅ 微信推送已配置';
    document.getElementById('pushKeyInput').value = '';
    document.getElementById('pushKeyInput').placeholder = '已保存';
  }
}

// ===== 订单记录 =====

var orderPage = 1;
var orderPageSize = 5;

async function loadOrders(page) {
  if (page) orderPage = page;
  var res = await fetch('/api/orders?status=confirmed&page=' + orderPage + '&limit=' + orderPageSize);
  var result = await res.json();
  var orders = result.data || [];
  var total = result.total || 0;
  var totalPages = Math.ceil(total / orderPageSize) || 1;
  var container = document.getElementById('orderRecords');
  document.getElementById('orderTotal').textContent = '(共 ' + total + ' 单)';

  if (orders.length === 0) {
    container.innerHTML = '<p style="color:#999;text-align:center;padding:20px">暂无订单记录</p>';
    document.getElementById('orderPager').style.display = 'none';
    return;
  }

  var html = '';
  orders.forEach(function (order) {
    html += '<div class="order-record-item">';
    html += '<div class="order-record-head">';
    html += '<span class="order-record-date">' + order.date + '</span>';
    html += '<span class="order-record-time">' + order.time + '</span>';
    html += '<span class="order-record-id">#' + order.id + '</span>';
    html += '</div>';
    html += '<div class="order-record-dishes">';
    order.dishes.forEach(function (d) {
      html += '<span class="order-record-dish">' + d.name + (d.quantity > 1 ? ' x' + d.quantity : '') + '</span>';
    });
    html += '</div>';
    html += '</div>';
  });

  container.innerHTML = html;

  var pager = document.getElementById('orderPager');
  pager.style.display = 'flex';
  var prevDisabled = orderPage <= 1 ? ' disabled' : '';
  var nextDisabled = orderPage >= totalPages ? ' disabled' : '';
  pager.innerHTML = '<button class="btn-page"' + prevDisabled + ' onclick="loadOrders(' + (orderPage - 1) + ')">← 上一页</button>' +
    '<span class="page-info">' + orderPage + ' / ' + totalPages + '</span>' +
    '<button class="btn-page"' + nextDisabled + ' onclick="loadOrders(' + (orderPage + 1) + ')">下一页 →</button>';
}

// 初始化
loadRecipeList();
loadPushConfig();
loadOrders();
