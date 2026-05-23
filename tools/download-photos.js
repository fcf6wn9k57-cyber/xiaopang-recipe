const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '..', 'data', 'recipes.json');
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

const recipes = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));

// Wikipedia search terms mapping for common Chinese dishes
const searchMap = {
  'hongshao-rou': ['Red braised pork belly', 'Hong shao rou'],
  'xiangla-xianxia': ['Spicy shrimp Chinese', 'Sichuan spicy shrimp'],
  'suanla-tudousi': ['Hot and sour shredded potato', 'Stir fried potato'],
  'fanqie-chao-dan': ['Scrambled eggs with tomato', 'Tomato and egg stir fry'],
  'gongbao-jiding': ['Kung Pao chicken', 'Gong Bao chicken'],
  'mapo-doufu': ['Mapo tofu', 'Mapo doufu'],
  'jiachang-doufu': ['Home style tofu', 'Braised tofu'],
  'xiaren-zhengdan': ['Steamed egg with shrimp', 'Chinese steamed egg'],
  'jiucai-chaodan': ['Scrambled eggs with chives', 'Chinese chive eggs'],
  'congshao-doufu': ['Tofu with scallion', 'Braised tofu with green onion'],
  'pidan-doufu': ['Century egg tofu', 'Cold tofu with century egg'],
  'xiehuang-doufu': ['Crab roe tofu', 'Tofu with salted egg yolk'],
  'ganbian-niurousi': ['Dry fried beef', 'Sichuan dry fried beef'],
  'ziran-yangrou': ['Cumin lamb', 'Xinjiang cumin lamb'],
  'congbao-yangrou': ['Scallion lamb stir fry', 'Mongolian lamb'],
  'suanmiao-larou': ['Stir fried cured pork with garlic sprouts', 'Chinese bacon garlic sprouts'],
  'kele-paigu': ['Cola braised ribs', 'Coca cola pork ribs'],
  'hongshao-jizhua': ['Braised chicken feet', 'Red cooked chicken feet'],
  'suanrong-shanbei': ['Garlic scallop vermicelli', 'Steamed scallop with garlic'],
  'qingchao-doumiao': ['Stir fried pea shoots', 'Chinese pea sprouts'],
  'ganguo-qianye-doufu': ['Dry pot tofu', 'Griddle cooked tofu'],
  'yiner-lianzigeng': ['Tremella lotus seed soup', 'Snow fungus dessert soup'],
  'fanqie-dantang': ['Tomato egg drop soup'],
  'zicai-danhuatang': ['Seaweed egg drop soup', 'Nori egg soup'],
  'donggua-paigutang': ['Winter melon pork rib soup'],
  'suanla-tang': ['Hot and sour soup', 'Chinese hot sour soup'],
  'yumi-paigutang': ['Corn pork rib soup', 'Sweet corn rib soup'],
  'jungu-tang': ['Mushroom soup Chinese', 'Mixed mushroom soup'],
  'luobo-paigutang': ['Radish pork rib soup', 'Daikon rib soup'],
  'sigua-dantang': ['Luffa egg soup', 'Chinese okra egg soup'],
  'doufu-yutoutang': ['Fish head tofu soup'],
  'xihu-niurougeng': ['West Lake beef soup', 'West Lake thick beef soup'],
  'dan-chaofan': ['Egg fried rice', 'Chinese fried rice'],
  'yangzhou-chaofan': ['Yangzhou fried rice', 'Yang chow fried rice'],
  'fanqie-jidanmian': ['Tomato egg noodle soup'],
  'zhajiang-mian': ['Zhajiang noodles', 'Beijing fried sauce noodles'],
  'congyou-banmian': ['Scallion oil noodles', 'Shanghai scallion noodles'],
  'yangchun-mian': ['Yangchun noodles', 'Plain noodles soup'],
  'chao-mifen': ['Stir fried rice noodles', 'Chow mei fun'],
  'jiangyou-chaofan': ['Soy sauce fried rice'],
  'regan-mian': ['Hot dry noodles', 'Wuhan hot dry noodles'],
  'dalu-mian': ['Dalu noodles', 'Chinese gravy noodles'],
  'liangban-huanggua': ['Smashed cucumber salad', 'Chinese cucumber salad'],
  'liangban-muer': ['Wood ear mushroom salad', 'Black fungus salad'],
  'liangban-sansi': ['Chinese three shred salad', 'Cold noodle salad'],
  'pai-huanggua': ['Smacked cucumber Chinese'],
  'suanni-qiezi': ['Garlic eggplant Chinese', 'Steamed eggplant garlic'],
  'liangban-haidaisi': ['Seaweed salad Chinese', 'Kelp salad'],
  'jiangzhi-songhuadan': ['Century egg ginger sauce'],
  'laohu-cai': ['Tiger salad Chinese', 'Chinese pepper salad'],
  'liangban-jinzhengu': ['Enoki mushroom salad', 'Cold enoki mushrooms'],
  'wuxiang-huashengmi': ['Five spice peanuts', 'Chinese spiced peanuts']
};

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    client.get(url, { headers: { 'User-Agent': 'RecipeApp/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        fetchUrl(res.headers.location).then(resolve).catch(reject);
        return;
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

function fetchJson(url) {
  return fetchUrl(url).then(buf => JSON.parse(buf.toString('utf-8')));
}

// Search Wikipedia/Wikimedia Commons for an image
async function searchWikimedia(terms) {
  for (const term of terms) {
    try {
      // Search Wikipedia for the page
      const searchUrl = 'https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=' +
        encodeURIComponent(term) + '&format=json&srlimit=3&origin=*';
      const searchData = await fetchJson(searchUrl);

      if (!searchData.query || !searchData.query.search.length) continue;

      // Get page images
      const pageIds = searchData.query.search.map(s => s.pageid).join('|');
      const imgUrl = 'https://en.wikipedia.org/w/api.php?action=query&pageids=' + pageIds +
        '&prop=pageimages&pithumbsize=800&format=json&origin=*';
      const imgData = await fetchJson(imgUrl);

      for (const pageId of Object.keys(imgData.query.pages)) {
        const page = imgData.query.pages[pageId];
        if (page.thumbnail && page.thumbnail.source) {
          return page.thumbnail.source;
        }
      }
    } catch (e) {
      continue;
    }
  }
  return null;
}

// Search Pixabay for free images
async function searchPixabay(term) {
  try {
    const url = 'https://pixabay.com/api/?key=25513201-163e65e40c0a4763c70a18e40&q=' +
      encodeURIComponent(term) + '&category=food&per_page=3&safesearch=true';
    const data = await fetchJson(url);
    if (data.hits && data.hits.length > 0) {
      return data.hits[0].largeImageURL || data.hits[0].webformatURL;
    }
  } catch (e) {}
  return null;
}

function downloadFile(url, filepath) {
  return fetchUrl(url).then(buf => {
    fs.writeFileSync(filepath, buf);
    return filepath;
  });
}

async function getImageForRecipe(recipe) {
  const terms = searchMap[recipe.id] || [recipe.name];

  // Try Wikipedia first
  console.log('  Searching Wikipedia for:', terms[0]);
  let imgUrl = await searchWikimedia(terms);

  // Fallback to Pixabay
  if (!imgUrl) {
    console.log('  Trying Pixabay for:', terms[0]);
    imgUrl = await searchPixabay(terms[0]);
  }

  // Fallback to broader search
  if (!imgUrl && terms.length > 1) {
    console.log('  Trying broader:', terms[1]);
    imgUrl = await searchPixabay(terms[1] + ' food');
  }

  if (!imgUrl) {
    console.log('  No image found for:', recipe.name);
    return null;
  }

  const ext = imgUrl.match(/\.(jpg|jpeg|png|webp)/i);
  const fileExt = ext ? ext[0] : '.jpg';
  const filename = recipe.id + '-' + Date.now() + fileExt;
  const filepath = path.join(UPLOADS_DIR, filename);

  console.log('  Downloading:', imgUrl.substring(0, 80) + '...');
  await downloadFile(imgUrl, filepath);

  return 'uploads/' + filename;
}

async function main() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  let success = 0;
  let fallback = 0;

  for (let i = 0; i < recipes.length; i++) {
    const r = recipes[i];
    console.log('[' + (i + 1) + '/' + recipes.length + '] ' + r.name + ' (' + r.id + ')');

    try {
      const imgPath = await getImageForRecipe(r);
      if (imgPath) {
        // Remove data URI placeholders
        const realPhotos = (r.photos || []).filter(p => p && !p.startsWith('data:'));
        r.photos = [imgPath, ...realPhotos];
        success++;
        console.log('  OK -> ' + imgPath);
      } else {
        fallback++;
        console.log('  Using SVG placeholder');
      }
    } catch (e) {
      console.log('  Error:', e.message);
      fallback++;
    }

    // Small delay between requests to be polite
    if (i < recipes.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 300));
    }
  }

  fs.writeFileSync(DATA_FILE, JSON.stringify(recipes, null, 2), 'utf-8');
  console.log('\nDone! ' + success + ' downloaded, ' + fallback + ' using SVG placeholder');
}

main().catch(console.error);
