const express = require('express');
const http = require('http');
const https = require('https');
const { Server } = require('socket.io');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const DATA_FILE = path.join(__dirname, 'data', 'recipes.json');
const CONFIG_FILE = path.join(__dirname, 'data', 'config.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOADS_DIR));

const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1e9) + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp|bmp/;
    cb(null, allowed.test(path.extname(file.originalname).toLowerCase()));
  }
});

function readRecipes() {
  if (!fs.existsSync(DATA_FILE)) return [];
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
}

function writeRecipes(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function readConfig() {
  if (!fs.existsSync(CONFIG_FILE)) return {};
  return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
}

function writeConfig(data) {
  if (!fs.existsSync(path.dirname(CONFIG_FILE))) {
    fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// 微信推送（Server酱 Turbo 版）
function pushWeChat(title, content) {
  var config = readConfig();
  var sendKey = config.pushKey || process.env.PUSH_KEY;
  if (!sendKey) return Promise.resolve(false);

  return new Promise(function (resolve) {
    var body = 'title=' + encodeURIComponent(title) + '&desp=' + encodeURIComponent(content);
    var url = 'https://sctapi.ftqq.com/' + sendKey + '.send';
    var req = https.request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    }, function (res) {
      var chunks = [];
      res.on('data', function (c) { chunks.push(c); });
      res.on('end', function () {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString())); } catch (e) { resolve(true); }
      });
    });
    req.on('error', function () { resolve(false); });
    req.write(body);
    req.end();
  });
}

// ---------- REST API ----------

app.get('/api/recipes', (req, res) => {
  res.json(readRecipes());
});

app.get('/api/recipes/:id', (req, res) => {
  const recipes = readRecipes();
  const recipe = recipes.find(r => r.id === req.params.id);
  if (!recipe) return res.status(404).json({ error: '菜谱不存在' });
  res.json(recipe);
});

app.post('/api/recipes', (req, res) => {
  const recipes = readRecipes();
  const recipe = { ...req.body, createdAt: new Date().toISOString().slice(0, 10) };
  recipes.push(recipe);
  writeRecipes(recipes);
  res.json(recipe);
});

app.put('/api/recipes/:id', (req, res) => {
  const recipes = readRecipes();
  const idx = recipes.findIndex(r => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: '菜谱不存在' });
  recipes[idx] = { ...recipes[idx], ...req.body, id: recipes[idx].id };
  writeRecipes(recipes);
  res.json(recipes[idx]);
});

app.delete('/api/recipes/:id', (req, res) => {
  let recipes = readRecipes();
  const recipe = recipes.find(r => r.id === req.params.id);
  if (!recipe) return res.status(404).json({ error: '菜谱不存在' });
  // 删除关联的图片文件
  recipe.photos?.forEach(p => {
    try { fs.unlinkSync(path.join(__dirname, p)); } catch {}
  });
  recipe.steps?.forEach(s => {
    if (s.photo) try { fs.unlinkSync(path.join(__dirname, s.photo)); } catch {}
  });
  recipes = recipes.filter(r => r.id !== req.params.id);
  writeRecipes(recipes);
  res.json({ ok: true });
});

app.post('/api/upload', upload.array('photos', 10), (req, res) => {
  const urls = req.files.map(f => 'uploads/' + f.filename);
  res.json({ urls });
});

// ---------- 配置 API ----------

app.get('/api/config', (req, res) => {
  var config = readConfig();
  res.json({ pushKey: config.pushKey ? '***' : '', hasPushKey: !!config.pushKey });
});

app.post('/api/config', (req, res) => {
  var config = readConfig();
  if (req.body.pushKey) config.pushKey = req.body.pushKey;
  writeConfig(config);
  res.json({ ok: true, hasPushKey: !!config.pushKey });
});

// ---------- Socket.IO ----------

io.on('connection', (socket) => {
  console.log('客户端已连接:', socket.id);

  socket.on('order-recipes', (recipeIds) => {
    const recipes = readRecipes();
    const ordered = recipeIds.map(id => recipes.find(r => r.id === id)).filter(Boolean);

    // 广播到其他设备（厨房端）
    socket.broadcast.emit('new-order', ordered);

    // 微信推送通知
    var dishNames = ordered.map(function (r) { return r.name; }).join('、');
    var ingSummary = ordered.map(function (r) {
      var ings = (r.ingredients || []).map(function (i) { return i.name + ' ' + i.amount; }).join(', ');
      return '【' + r.name + '】' + ings;
    }).join('\n');
    pushWeChat('🔔 新订单：' + dishNames, '## 备菜清单\n\n' + ingSummary + '\n\n> 来自小胖馋嘴店');
  });

  socket.on('disconnect', () => {
    console.log('客户端断开:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`菜谱服务器已启动: http://localhost:${PORT}`);
  // 打印本机局域网 IP
  const os = require('os');
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`局域网地址:    http://${net.address}:${PORT}`);
      }
    }
  }
});
