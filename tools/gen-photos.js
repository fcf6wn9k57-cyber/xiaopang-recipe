const fs = require('fs');
const path = require('path');
const dataFile = path.join(__dirname, '..', 'data', 'recipes.json');
const recipes = JSON.parse(fs.readFileSync(dataFile, 'utf-8'));

const colors = {
  '猪肉': '#e74c3c', '鸡肉': '#f39c12', '牛肉': '#d35400',
  '海鲜': '#3498db', '豆蛋': '#f1c40f', '蔬菜': '#27ae60',
  '汤品': '#1abc9c', '主食': '#9b59b6', '凉菜': '#2ecc71'
};

function createSvg(name, category) {
  const bg = colors[category] || '#e67e22';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">' +
    '<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">' +
    '<stop offset="0%" style="stop-color:' + bg + ';stop-opacity:0.85"/>' +
    '<stop offset="100%" style="stop-color:' + bg + ';stop-opacity:0.55"/>' +
    '</linearGradient></defs>' +
    '<rect fill="url(#g)" width="400" height="300"/>' +
    '<text x="200" y="120" text-anchor="middle" fill="rgba(255,255,255,0.9)" font-size="64" font-family="sans-serif">🍽️</text>' +
    '<text x="200" y="190" text-anchor="middle" fill="#fff" font-size="24" font-weight="600" font-family="PingFang SC, Microsoft YaHei, sans-serif">' + name + '</text>' +
    '<text x="200" y="225" text-anchor="middle" fill="rgba(255,255,255,0.7)" font-size="14" font-family="PingFang SC, Microsoft YaHei, sans-serif">' + (category || '') + '</text>' +
    '</svg>';
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

recipes.forEach(function(r) {
  var uri = createSvg(r.name, r.category);
  if (!r.photos) r.photos = [];
  var realPhotos = r.photos.filter(function(p) { return p && !p.startsWith('data:'); });
  r.photos = [uri].concat(realPhotos);
});

fs.writeFileSync(dataFile, JSON.stringify(recipes, null, 2), 'utf-8');
console.log('Done: ' + recipes.length + ' recipes with images');
