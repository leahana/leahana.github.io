const $ = id => document.getElementById(id);
const labels = { all: '全部', cdn: 'GitHub 图床', theme: '主题素材' };
let library;
let scope = 'all';
let toastTimer;
let selected;
let special = '';
let publishing = false;
const size = bytes => bytes < 1024 * 1024 ? Math.ceil(bytes / 1024) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB';
const imageURL = item => '/image?' + new URLSearchParams({ key: item.key });
const basename = item => item.name.split('/').pop();

function toast(message) {
  const el = $('toast');
  (document.querySelector('dialog[open]') || document.body).append(el);
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2300);
}

async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    toast('已复制到剪贴板');
  } catch {
    window.prompt('请手动复制', value);
  }
}

function details(item) {
  if (publishing) return;
  $('publish').disabled = false;
  const img = $('large');
  $('same').replaceChildren();
  if (item.duplicates) {
    const heading = document.createElement('h3');
    heading.textContent = '相同文件';
    $('same').append(heading);
    for (const other of library.items.filter(i => i.hash === item.hash && i.key !== item.key)) {
      const link = document.createElement('button');
      link.textContent = labels[other.source] + ' · ' + other.name;
      link.onclick = () => details(other);
      $('same').append(link);
    }
  }
  $('release').hidden = !item.pending;
  $('result').textContent = '';
  $('publish').onclick = () => publishImage(item);
  $('name').textContent = basename(item);
  $('meta').textContent = labels[item.source] + ' · ' + size(item.size);
  img.onload = () => { $('meta').textContent += ' · ' + img.naturalWidth + ' × ' + img.naturalHeight; };
  img.src = imageURL(item);
  $('location').textContent = (item.source === 'cdn' ? '../blog-images/' : 'source/images/theme/') + item.name;
  const alt = item.used.find(r => r.alt)?.alt || item.title || basename(item).replace(/\.[^.]+$/, '');
  $('markdown').onclick = () => copy('![' + alt.replace(/[[\]\\]/g, '\\$&') + '](' + item.url + ')');
  $('link').onclick = () => copy(item.url);
  $('references').replaceChildren();
  if (!item.used.length) $('references').textContent = '未找到引用';
  for (const ref of item.used) {
    const row = document.createElement('div');
    row.textContent = ref.alt || ref.title;
    const line = document.createElement('small');
    line.textContent = ref.file + ' · 第 ' + ref.line + ' 行';
    row.append(line);
    $('references').append(row);
  }
  if (!$('details').open) $('details').showModal();
  $('details').scrollTop = 0;
}

async function publishImage(item) {
  if (publishing) return;
  publishing = true;
  $('publish').disabled = true;
  $('details').querySelector('.close').disabled = true;
  $('result').classList.remove('failed');
  $('result').textContent = '正在核对分支并推送图片…';
  let commit;
  try {
    const params = new URLSearchParams({ key: item.key, hash: item.hash });
    const data = await request('/publish?' + params, {
      method: 'POST', headers: { 'X-Gallery-Action': 'publish' }
    });
    commit = data.commit.slice(0, 8);
    $('result').textContent = '已发布 ' + commit + '，CDN 刷新可能稍有延迟。';
    await reload();
  } catch (error) {
    $('result').classList.add('failed');
    $('result').textContent = commit ? '已发布 ' + commit + '，请刷新图库' : error.message;
  } finally {
    publishing = false;
    $('publish').disabled = Boolean(commit);
    $('details').querySelector('.close').disabled = false;
  }
}
$('details').oncancel = e => { if (publishing) e.preventDefault(); };

function render() {
  if (!library) return;
  const query = $('search').value.trim().toLowerCase();
  const usage = $('usage').value;
  for (const type of ['pending', 'duplicates']) {
    const count = library.items.filter(i => i[type]).length;
    $(type).textContent = (type === 'pending' ? '待发布 ' : '重复图片 ') + count;
    $(type).setAttribute('aria-pressed', special === type);
  }
  const matches = library.items.filter(item => {
    if (special && !item[special]) return false;
    if (usage !== 'all' && Boolean(item.used.length) !== (usage === 'linked')) return false;
    const terms = [item.name, item.title, item.url, ...item.used.flatMap(r => [r.title, r.alt, r.url])];
    return !query || terms.join(' ').toLowerCase().includes(query);
  });
  for (const tab of document.querySelectorAll('[data-scope]')) {
    const key = tab.dataset.scope;
    tab.setAttribute('aria-pressed', key === scope);
    tab.textContent = labels[key];
    const count = document.createElement('span');
    count.textContent = matches.filter(i => key === 'all' || i.source === key).length;
    tab.append(count);
  }
  const items = matches.filter(i => scope === 'all' || scope === i.source);
  if ($('sort').value === 'size') items.sort((a,b) => b.size - a.size);
  if (special === 'duplicates') items.sort((a,b) => a.hash.localeCompare(b.hash));
  if ($('sort').value === 'name') items.sort((a,b) => a.name.localeCompare(b.name));
  $('total').textContent = items.length;
  $('empty').hidden = items.length > 0;
  const grid = document.createDocumentFragment();
  for (const item of items) {
    const card = $('card').content.firstElementChild.cloneNode(true);
    const title = item.used.find(r => r.alt)?.alt || item.title || basename(item);
    card.querySelector('img').src = imageURL(item);
    const badges = [item.pending && '待发布', item.duplicates && '重复'].filter(Boolean);
    if (badges.length) card.querySelector('.preview').dataset.label = badges.join(' · ');
    card.querySelector('.preview').setAttribute('aria-label', '查看 ' + title);
    card.querySelector('strong').textContent = title;
    card.querySelector('.info').title = item.name;
    card.querySelector('small').textContent = [labels[item.source],size(item.size),
      item.used.length ? item.used.length + ' 处引用' : '未找到引用'].join(' · ');
    card.querySelector('.info').onclick = card.querySelector('.preview').onclick = () => details(item);
    card.querySelector('.copy').onclick = () => copy(item.url);
    grid.append(card);
  }
  $('grid').replaceChildren(grid);
}

async function request(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '请求失败');
  return data;
}

async function reload() {
  library = await request('/catalog');
  const { connected, branch, missing, articles } = library;
  $('status').textContent = connected ? 'blog-images / ' + (branch || '未切换分支') + '  ·  本地' : '仅本地主题';
  $('add').disabled = branch !== 'dev';
  const notes = [];
  if (!connected) notes.push('未找到 ../blog-images，请按 README 克隆图床后刷新。');
  else if (branch !== 'dev') notes.push('仅 dev 分支支持导入。');
  if (missing.length) notes.push('本地缺少 ' + missing.length + ' 个引用文件：' + missing.map(([key]) => key).join('、'));
  $('notice').textContent = notes.join(' ');
  $('notice').hidden = !notes.length;
  $('post').replaceChildren(new Option('请选择文章', ''), ...articles.map(a => new Option(a.title, a.folder)));
  render();
}

function refresh() {
  reload().catch(e => { $('notice').textContent = e.message; $('notice').hidden = false; });
}
for (const tab of document.querySelectorAll('[data-scope]')) {
  tab.onclick = () => { scope = tab.dataset.scope; render(); };
}
$('refresh').onclick = refresh;
for (const type of ['pending', 'duplicates']) {
  $(type).onclick = () => {
    special = special === type ? '' : type;
    scope = 'all';
    $('usage').value = 'all';
    $('search').value = '';
    render();
  };
}
$('search').oninput = $('sort').onchange = $('usage').onchange = render;
$('clear').onclick = () => {
  special = '';
  $('search').value = '';
  $('usage').value = 'all';
  scope = 'all';
  render();
};
document.addEventListener('keydown', e => {
  if (e.key === '/' && !document.querySelector('dialog[open]') && document.activeElement !== $('search')) {
    e.preventDefault();
    $('search').focus();
  }
});

function showTarget() {
  $('target').textContent = $('post').value && $('filename').value
    ? '../blog-images/' + $('post').value + '/' + $('filename').value : '';
}
let original;
let revision = 0;
let saving = false;

async function sha256(blob) {
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
}

// 不用静态画布处理动画 PNG，避免只留下第一帧。
async function animatedPNG(file) {
  const bytes = new DataView(await file.arrayBuffer());
  for (let i = 8; i + 12 <= bytes.byteLength; i += 12 + bytes.getUint32(i)) {
    const tag = bytes.getUint32(i + 4);
    if (tag === 0x6163544c) return true; // acTL
    if (tag === 0x49444154) return false; // IDAT
  }
  return true;
}

async function compress(file) {
  if (file.type === 'image/webp') return [file, '已是 WebP，保留原文件'];
  if (file.type === 'image/png' && await animatedPNG(file)) return [file, '保留动画原图'];
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 32000000) return [file, '超大图片保留原文件'];
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    const output = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.85));
    if (output?.type !== 'image/webp') return [file, '浏览器不支持 WebP 编码，保留原文件'];
    if (output.size >= file.size) return [file, '原文件更小，已保留'];
    return [output, 'WebP · ' + size(file.size) + ' → ' + size(output.size) +
      ' · 节省 ' + Math.round((1 - output.size / file.size) * 100) + '%'];
  } finally { bitmap.close(); }
}

function updateSave() {
  $('save').disabled = saving || !selected || (!$('matches').hidden && !$('allow').checked);
}

async function prepare() {
  if (!original) return;
  const token = ++revision;
  const file = original;
  selected = null;
  $('matches').hidden = true;
  $('allow').checked = false;
  $('error').textContent = '';
  $('savings').textContent = '正在处理图片…';
  updateSave();
  try {
    const [output, message] = $('compress').checked ? await compress(file) : [file, '保留原文件'];
    const hashes = await Promise.all([...new Set([file, output])].map(sha256));
    if (token !== revision) return;
    const matches = library.items.filter(item => hashes.includes(item.hash));
    $('matches').hidden = !matches.length;
    $('reuse').replaceChildren();
    for (const item of matches) {
      const link = document.createElement('button');
      link.type = 'button';
      link.textContent = '复制链接 · ' + labels[item.source] + ' / ' + item.name;
      link.onclick = () => copy(item.url);
      $('reuse').append(link);
    }
    selected = output;
    const ext = output.type === 'image/jpeg' ? 'jpg' : output.type.split('/')[1];
    $('filename').value = $('filename').value.replace(/\.[^.]*$/, '') + '.' + ext;
    $('savings').textContent = message;
    showTarget();
    updateSave();
  } catch {
    if (token !== revision) return;
    $('savings').textContent = '';
    $('error').textContent = '无法处理图片，请检查文件是否损坏。';
  }
}
$('compress').onchange = prepare;
$('allow').onchange = updateSave;
$('post').onchange = $('filename').oninput = showTarget;
$('add').onclick = () => {
  $('upload').reset();
  $('target').textContent = $('error').textContent = '';
  updateSave();
  $('importer').showModal();
};
function resetFile() {
  revision++;
  if (original) URL.revokeObjectURL($('sample').src);
  original = selected = null;
  $('savings').textContent = '';
  $('matches').hidden = true;
  updateSave();
  $('sample').hidden = true;
  $('sample').removeAttribute('src');
}
$('importer').onclose = resetFile;
function pick(file) {
  if (saving) return;
  resetFile();
  $('error').textContent = '';
  if (!file || !['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 10485760) {
    $('error').textContent = '请选择 10 MB 以内的 PNG、JPEG 或 WebP 图片';
    return;
  }
  original = file;
  $('sample').src = URL.createObjectURL(file);
  $('sample').hidden = false;
  $('filename').value = /^[a-z0-9][\w-]*\.(png|webp|jpe?g)$/i.test(file.name)
    ? file.name : 'overview.' + file.type.split('/')[1];
  prepare();
}
$('file').onchange = e => pick(e.target.files[0]);
$('drop').ondragover = e => { e.preventDefault(); $('drop').classList.add('over'); };
$('drop').ondragleave = () => $('drop').classList.remove('over');
$('drop').ondrop = e => {
  e.preventDefault();
  $('drop').classList.remove('over');
  pick(e.dataTransfer.files[0]);
};
document.addEventListener('paste', e => {
  const file = e.clipboardData.files[0];
  if (!file || $('details').open || $('add').disabled) return;
  e.preventDefault();
  if (!$('importer').open) $('add').click();
  pick(file);
});
$('upload').onsubmit = async e => {
  e.preventDefault();
  if (!selected || $('save').disabled) return;
  saving = true;
  updateSave();
  try {
    const params = new URLSearchParams({ folder: $('post').value, name: $('filename').value });
    if (!$('matches').hidden && $('allow').checked) params.set('duplicate', 'allow');
    const result = await request('/import?' + params, {
      method:'POST', headers:{ 'Content-Type':'application/octet-stream' }, body:selected
    });
    $('importer').close();
    await reload();
    const item = library.items.find(i => i.key === result.key);
    if (item) details(item);
    toast('已保存到本地，尚未推送');
  } catch (error) {
    if ($('importer').open) $('error').textContent = error.message;
    else toast('已写入本地，请刷新图库');
  } finally { saving = false; updateSave(); }
};
refresh();
