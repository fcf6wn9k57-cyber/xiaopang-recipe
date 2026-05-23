// ===== 菜谱详情页 =====

const params = new URLSearchParams(window.location.search);
const recipeId = params.get('id');

async function loadRecipe() {
  if (!recipeId) {
    document.getElementById('recipeDetail').innerHTML = '<div class="empty">未指定菜谱</div>';
    return;
  }

  const res = await fetch('/api/recipes/' + recipeId);
  if (!res.ok) {
    document.getElementById('recipeDetail').innerHTML = '<div class="empty">菜谱不存在</div>';
    return;
  }
  const r = await res.json();
  document.getElementById('recipeTitle').textContent = r.name;
  document.title = r.name + ' - 家常菜谱';
  renderRecipe(r);
}

function renderRecipe(r) {
  let html = '';

  // 图片区
  if (r.photos && r.photos.length > 0) {
    html += '<div class="photo-section">';
    html += '<div class="photo-swiper" id="photoSwiper">';
    r.photos.forEach((p, i) => {
      html += '<img src="' + p + '" alt="' + r.name + ' ' + (i + 1) + '" onerror="this.style.display=\'none\'">';
    });
    html += '</div>';
    if (r.photos.length > 1) {
      html += '<div class="photo-dots">';
      r.photos.forEach((_, i) => {
        html += '<span' + (i === 0 ? ' class="active"' : '') + '></span>';
      });
      html += '</div>';
    }
    html += '</div>';
  }

  // 分类 + 标签
  if (r.category || (r.tags && r.tags.length > 0)) {
    html += '<div class="section"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">';
    if (r.category) {
      html += '<span style="background:#e67e22;color:#fff;padding:4px 12px;border-radius:14px;font-size:0.85rem;font-weight:500">' + r.category + '</span>';
    }
    if (r.tags && r.tags.length > 0) {
      r.tags.forEach(t => {
        html += '<span style="background:#f0f0f0;color:#666;padding:4px 10px;border-radius:14px;font-size:0.8rem">' + t + '</span>';
      });
    }
    html += '</div></div>';
  }

  // 简介
  if (r.description) {
    html += '<div class="section"><p style="font-size:0.95rem;color:#666;line-height:1.6">' + r.description + '</p></div>';
  }

  // 备菜清单
  if (r.ingredients && r.ingredients.length > 0) {
    html += '<div class="section"><h2>🛒 备菜清单</h2><ul class="ingredient-list">';
    r.ingredients.forEach(ing => {
      html += '<li><span>' + ing.name + '</span><span class="amount">' + ing.amount + '</span></li>';
    });
    html += '</ul></div>';
  }

  // 做法步骤
  if (r.steps && r.steps.length > 0) {
    html += '<div class="section"><h2>📝 详细做法</h2><ul class="step-list">';
    r.steps.forEach((step, i) => {
      html += '<li class="step-item">';
      html += '<div class="step-num">' + (i + 1) + '</div>';
      html += '<div class="step-content">';
      html += '<p>' + step.text + '</p>';
      if (step.photo) {
        html += '<img src="' + step.photo + '" alt="步骤' + (i + 1) + '" onerror="this.style.display=\'none\'">';
      }
      html += '</div>';
      html += '<div class="step-done" onclick="toggleStep(this)">✓</div>';
      html += '</li>';
    });
    html += '</ul></div>';
  }

  document.getElementById('recipeDetail').innerHTML = html;

  // 图片滑动指示器
  const swiper = document.getElementById('photoSwiper');
  if (swiper) {
    const dots = document.querySelectorAll('.photo-dots span');
    swiper.addEventListener('scroll', () => {
      const idx = Math.round(swiper.scrollLeft / swiper.clientWidth);
      dots.forEach((d, i) => { d.classList.toggle('active', i === idx); });
    });
  }
}

function toggleStep(el) {
  el.classList.toggle('checked');
}

loadRecipe();
