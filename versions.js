(() => {
  'use strict';
  const product = 'From the board', maxArchive = 256 * 1024 * 1024;
  const list = document.getElementById('download-list'), history = document.getElementById('release-list');
  const status = document.getElementById('download-status'), progress = document.getElementById('download-progress');
  const buttons = [];
  let active = false;
  function show(message, failed = false) {
    status.textContent = message;
    if (failed) status.setAttribute('data-error', '');
    else status.removeAttribute('data-error');
  }
  function el(tag, cls, value) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value) node.textContent = value;
    return node;
  }
  function safeFile(path) {
    if (typeof path !== 'string' || path.length > 200 ||
        !/^[a-z0-9][a-z0-9._/-]*$/i.test(path) ||
        path.split('/').some(s => !s || s === '.' || s === '..')) return null;
    const directory = new URL('./', location.href);
    const url = new URL(path, directory);
    return url.origin === directory.origin && url.href.startsWith(directory.href) ? url : null;
  }
  function transport(row) {
    const size = row.archiveBytes;
    const hash = typeof row.archiveSha256 === 'string' ? row.archiveSha256.toLowerCase() : '';
    const parts = Array.isArray(row.parts) && row.parts.length >= 1 && row.parts.length <= 64
      ? row.parts.map(safeFile) : [];
    return row.status === 'available' && safeFile(row.manifest) &&
      Number.isSafeInteger(size) && size > 0 && size <= maxArchive &&
      /^[a-f0-9]{64}$/.test(hash) && parts.length && parts.every(Boolean) &&
      new Set(parts.map(u => u.href)).size === parts.length ? {size, hash, parts} : null;
  }
  async function save(row, info) {
    if (active) return;
    if (!window.isSecureContext || !window.crypto?.subtle) {
      show('Проверка ZIP недоступна в этом браузере. Открой сайт по HTTPS или используй «Архив версий» в лаунчере.', true);
      return;
    }
    active = true;
    buttons.forEach(b => b.disabled = true);
    progress.hidden = false;
    progress.max = info.size;
    progress.value = 0;
    try {
      const blocks = [];
      let sum = 0;
      for (let i = 0; i < info.parts.length; i++) {
        show('Загрузка ' + row.version + ' · часть ' + (i + 1) + ' из ' + info.parts.length + '…');
        const res = await fetch(info.parts[i], {credentials:'same-origin', redirect:'error'});
        if (!res.ok) throw new Error('Часть ' + (i + 1) + ' недоступна (HTTP ' + res.status + ').');
        const reader = res.body?.getReader();
        if (reader) {
          try {
            for (;;) {
              const chunk = await reader.read();
              if (chunk.done) break;
              sum += chunk.value.byteLength;
              if (sum > info.size) { await reader.cancel(); throw new Error('Размер ZIP больше указанного.'); }
              blocks.push(chunk.value);
              progress.value = sum;
            }
          } finally { reader.releaseLock(); }
        } else {
          const content = await res.arrayBuffer();
          sum += content.byteLength;
          if (sum > info.size) throw new Error('Размер ZIP больше указанного.');
          blocks.push(content);
          progress.value = sum;
        }
      }
      if (sum !== info.size) throw new Error('Размер ZIP не совпадает. Файл скачан не полностью.');
      show('Проверяем целостность ZIP…');
      const archive = new Blob(blocks, {type:'application/zip'});
      const digest = await crypto.subtle.digest('SHA-256', await archive.arrayBuffer());
      const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      if (hex !== info.hash) throw new Error('Контрольная сумма ZIP не совпала. Файл не сохранён.');
      const link = document.createElement('a');
      const uri = URL.createObjectURL(archive);
      link.href = uri;
      link.download = 'From-the-board-' + row.version + '-Windows.zip';
      document.body.append(link);
      try { link.click(); }
      finally { link.remove(); setTimeout(() => URL.revokeObjectURL(uri), 60000); }
      show('ZIP версии ' + row.version + ' проверен и передан браузеру для сохранения.');
    } catch (error) {
      const why = error instanceof Error ? error.message : 'Неизвестная ошибка.';
      show('Не получилось скачать ' + row.version + '. ' + why + ' Повтори загрузку или открой архив в лаунчере.', true);
    } finally {
      progress.hidden = true;
      active = false;
      buttons.forEach(b => b.disabled = false);
    }
  }
  function render(row) {
    const info = transport(row);
    const item = el('article','archive-item');
    const text = el('div');
    text.append(el('strong','archive-name',row.version + ' · ' + (row.name || 'Альфа')),
      el('small','archive-meta',info ? 'Windows x64 · ZIP · ' + new Intl.NumberFormat('ru-RU', {maximumFractionDigits:1}).format(info.size/1048576) + ' МиБ'
        : 'Бинарник пока недоступен'));
    item.append(text);
    if (info) {
      const button = el('button','archive-button','Скачать ZIP ↓');
      button.type = 'button';
      button.setAttribute('aria-label','Скачать ZIP версии ' + row.version);
      button.setAttribute('aria-describedby','download-status');
      button.addEventListener('click', () => save(row, info));
      buttons.push(button);
      item.append(button);
    } else {
      const link = el('a','archive-meta','Смотреть историю');
      link.href = '#release-' + row.version;
      link.addEventListener('click', () => { const release = document.getElementById('release-' + row.version); if (release) release.open = true; });
      item.append(link);
    }
    list.append(item);
    const release = el('details','archive-release');
    release.id = 'release-' + row.version;
    const head = el('summary');
    head.append(el('strong','',row.version + ' · ' + (row.name || 'Альфа')));
    release.append(head);
    const body = el('div','archive-inner');
    for (const [key,label] of [['added','Добавили'],['changed','Изменили'],['removed','Убрали']]) {
      const points = Array.isArray(row.notes?.[key]) ? row.notes[key].filter(x => typeof x === 'string' && x.trim()) : [];
      if (points.length === 0) continue;
      const group = el('details','archive-change');
      group.dataset.group = key;
      group.append(el('summary','',label + ' · ' + points.length));
      const ul = el('ul');
      for (const point of points) ul.append(el('li','',point));
      group.append(ul);
      body.append(group);
    }
    if (!body.children.length) body.append(el('p','archive-nochanges','Описание изменений ещё не добавлено.'));
    release.append(body);
    history.append(release);
  }
  function targetRelease() {
    const hash = location.hash.slice(1);
    if (!/^release-[0-9.]+[a-z]?$/.test(hash)) return;
    const target = document.getElementById(hash);
    if (target) { target.open = true; target.scrollIntoView({block:'start'}); }
  }
  async function load() {
    try {
      const response = await fetch('./versions.json', {cache:'no-cache', credentials:'same-origin', redirect:'error'});
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const db = await response.json();
      if (db.schema !== 1 || db.product !== product || !Array.isArray(db.versions)) throw new Error('Формат списка не поддерживается.');
      const seen = new Set();
      const versions = db.versions.filter(row => row && typeof row.version === 'string' &&
        /^\d{1,2}\.\d{1,3}[a-z]?$/.test(row.version) && !seen.has(row.version) && (seen.add(row.version), true));
      const order = new Intl.Collator('en',{numeric:true});
      versions.sort((a,b) => order.compare(b.version,a.version));
      list.replaceChildren(); history.replaceChildren();
      for (const row of versions) render(row);
      if (!versions.length) show('В архиве пока нет записей.');
      else show('');
      targetRelease();
    } catch (_) {
      list.replaceChildren(); history.replaceChildren();
      show('Список версий недоступен. Обнови страницу или открой архив в лаунчере.', true);
    }
  }
  addEventListener('hashchange', targetRelease);
  load();
})();