(function () {
  if (window.__patched) return;
  window.__patched = true;

  /* ---------- 1. Style: solid arrows under avatars & compact items gap ---------- */
  var st = document.createElement('style');
  st.textContent =
    '.mark-ico{position:absolute;left:50%;bottom:-17px;width:24px;height:28px;' +
    'transform:translateX(-50%);pointer-events:none;z-index:3;filter:drop-shadow(0 1px 1px #000a)}' +
    '.mark-ico svg{width:100%;height:100%;display:block}' +
    '.avatar.has-mark{margin-bottom:18px}' +
    '.items{gap:5px}' +
    '@media(max-width:480px){.mark-ico{width:20px;height:24px;bottom:-15px}.items{gap:4px}}';
  document.head.appendChild(st);

  var BLUE = '#0040ff', RED = '#ff3131';
  var ARROW = {
    up: '<svg viewBox="0 0 32 36"><polygon points="16,2 30,17 21,17 21,34 11,34 11,17 2,17" ' +
        'fill="' + BLUE + '" stroke="' + BLUE + '" stroke-width="3" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 32 36"><polygon points="16,34 30,19 21,19 21,2 11,2 11,19 2,19" ' +
        'fill="' + RED + '" stroke="' + RED + '" stroke-width="3" stroke-linejoin="round"/></svg>'
  };

  /* ---------- 2. Add images: crop to a square, shrink to 256px ---------- */
  window.addImages = function (files) {
    Array.prototype.slice.call(files)
      .filter(function (f) { return f.type.indexOf('image/') === 0; })
      .forEach(function (f) {
        var u = URL.createObjectURL(f), img = new Image();
        img.onload = function () {
          var m = Math.min(img.naturalWidth, img.naturalHeight);
          var sx = (img.naturalWidth - m) / 2, sy = (img.naturalHeight - m) / 2;
          var c = document.createElement('canvas');
          c.width = 256; c.height = 256;
          c.getContext('2d').drawImage(img, sx, sy, m, m, 0, 0, 256, 256);
          URL.revokeObjectURL(u);
          pool.push({ src: c.toDataURL('image/jpeg', 0.88), mark: '' });
          render();
        };
        img.onerror = function () { URL.revokeObjectURL(u); };
        img.src = u;
      });
  };

  /* ---------- 3. Avatar with arrow + tap-to-cycle ---------- */
  var origStart = window.startDrag, origEnd = window.endDrag;
  var sx0 = 0, sy0 = 0;

  window.makeAvatar = function (item, zone, index) {
    var el = document.createElement('div');
    el.className = 'avatar' + (item.mark ? ' has-mark' : '');
    el.dataset.zone = zone;
    el.dataset.index = index;
    var im = document.createElement('img');
    im.src = item.src;
    el.appendChild(im);
    if (item.mark) {
      var m = document.createElement('div');
      m.className = 'mark-ico';
      m.innerHTML = ARROW[item.mark] || '';
      el.appendChild(m);
    }
    if (zone === 'pool') {
      var rm = document.createElement('button');
      rm.className = 'remove';
      rm.textContent = '\u00d7';
      rm.title = 'X\u00f3a \u1ea3nh kh\u1ecfi kho';
      rm.onpointerdown = function (e) { e.stopPropagation(); };
      rm.onclick = function (e) { e.stopPropagation(); pool.splice(index, 1); render(); };
      el.appendChild(rm);
    }
    el.addEventListener('pointerdown', function (e) {
      sx0 = e.clientX; sy0 = e.clientY;
      origStart.call(this, e);
    });
    return el;
  };

  window.endDrag = function (e) {
    var moved = Math.sqrt(Math.pow(e.clientX - sx0, 2) + Math.pow(e.clientY - sy0, 2)) > 10;
    if (dragState && !moved && e.type === 'pointerup') {
      /* a tap, not a drag: cycle none -> up -> down -> none (rows only) */
      document.removeEventListener('pointermove', onDragMove);
      var g = document.getElementById('dragGhost');
      if (g) g.remove();
      var all = document.querySelectorAll('.dragging,.over');
      for (var i = 0; i < all.length; i++) all[i].classList.remove('dragging', 'over');
      if (dragState.zone === 'tier') {
        var it = tiers[dragState.fromIndex.tier].items[dragState.fromIndex.index];
        if (it) it.mark = !it.mark ? 'up' : (it.mark === 'up' ? 'down' : '');
      }
      dragState = null;
      render();
      return;
    }
    origEnd(e);
  };

  /* ---------- 4. Autosave / auto-restore + default colours ---------- */
  var KEY = 'dan_alice_auto';
  function norm(x) { return typeof x === 'string' ? { src: x, mark: '' } : x; }
  try {
    var d = localStorage.getItem(KEY);
    if (d) {
      var v = JSON.parse(d);
      if (v.title) title = v.title;
      if (v.tiers) tiers = v.tiers.map(function (t) {
        t.items = (t.items || []).map(norm);
        return t;
      });
      pool = (v.pool || []).map(norm);
    }
  } catch (e) {}

  var COLOR_MAP = {
    '#37d4e6': '#4ae0f2', '#08d414': '#00c900', '#ffe52e': '#ffe533',
    '#ffa600': '#ffa800', '#ff1717': '#ff0000'
  };
  tiers.forEach(function (t) {
    var k = String(t.color || '').toLowerCase();
    if (COLOR_MAP[k]) t.color = COLOR_MAP[k];
  });

  var origRender = window.render, timer = null;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ title: title, tiers: tiers, pool: pool })); } catch (e) {}
  }
  window.__save = save;
  window.render = function () {
    origRender();
    clearTimeout(timer);
    timer = setTimeout(save, 300);
  };
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);

  /* ---------- 5. Export: Flexible width & layout adjustments ---------- */
  function loadImg(src) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { res(null); };
      im.src = src;
    });
  }
  function getLogo() {
    try {
      if (window.Android && Android.getLogo) {
        var b = Android.getLogo();
        if (b) return loadImg('data:image/png;base64,' + b);
      }
    } catch (e) {}
    return Promise.resolve(null);
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function arrow(ctx, cx, top, w, h, up, color) {
    var l = cx - w / 2, r = cx + w / 2, hw = w * 0.16, hh = h * 0.47;
    ctx.beginPath();
    if (up) {
      ctx.moveTo(cx, top); ctx.lineTo(r, top + hh); ctx.lineTo(cx + hw, top + hh);
      ctx.lineTo(cx + hw, top + h); ctx.lineTo(cx - hw, top + h);
      ctx.lineTo(cx - hw, top + hh); ctx.lineTo(l, top + hh);
    } else {
      ctx.moveTo(cx, top + h); ctx.lineTo(r, top + h - hh); ctx.lineTo(cx + hw, top + h - hh);
      ctx.lineTo(cx + hw, top); ctx.lineTo(cx - hw, top);
      ctx.lineTo(cx - hw, top + h - hh); ctx.lineTo(l, top + h - hh);
    }
    ctx.closePath();
    ctx.fillStyle = color; ctx.strokeStyle = color;
    ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.fill(); ctx.stroke();
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  window.exportBoard = async function () {
    var H = 1080, n = tiers.length;
    var top = 22, gap = 14;
    var rowH = (H - 2 * top - (n - 1) * gap) / n;
    var labX = 22, labW = 191, panX = 238, rad = 28;
    var STEP_FACTOR = 1.12;

    var logo = await getLogo();
    var now = new Date();
    var dateStr = pad2(now.getDate()) + '/' + pad2(now.getMonth() + 1) + '/' + pad2(now.getFullYear() % 100);

    var maxPanelNeedW = 1546;
    for (var i = 0; i < n; i++) {
      var t = tiers[i];
      var d = rowH * 0.685, step = d * STEP_FACTOR;
      var cnt = t.items.length;
      var rightExtra = 24;
      if (i === 0 && logo) {
        var lh = rowH * 0.6;
        var lwid = lh * logo.naturalWidth / logo.naturalHeight;
        rightExtra = Math.max(24, lwid + 24);
      }
            var needed = (cnt === 0) ? 200 : (18 + (cnt - 1) * step + d + rightExtra);
      if (needed > maxPanelNeedW) maxPanelNeedW = needed;
 > maxPanelNeedW) maxPanelNeedW = needed;
    }

    var W = Math.max(1920, panX + maxPanelNeedW + 136);
    if (W > 8000) W = 8000;
    var panW = W - panX - 136;

    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var x = c.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H);

    for (var i = 0; i < n; i++) {
      var t = tiers[i], y = top + i * (rowH + gap);
      /* label */
      x.fillStyle = t.color; rr(x, labX, y, labW, rowH, rad); x.fill();
      x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle';
      var FONT = "'Arial Black', Arial, Helvetica, sans-serif";
      var sSize = Math.round(rowH * 0.36);
      x.font = '900 ' + sSize + 'px ' + FONT;
      while (sSize > 12 && x.measureText(t.name).width > labW - 30) {
        sSize -= 2;
        x.font = '900 ' + sSize + 'px ' + FONT;
      }
      x.fillText(t.name, labX + labW / 2, y + rowH / 2 + 2);
      
      /* panel */
      x.fillStyle = '#201c1c'; rr(x, panX, y, panW, rowH, rad); x.fill();

      /* avatars */
      var d = rowH * 0.685, step = d * STEP_FACTOR, startX = panX + 18;
      var cnt = t.items.length, limit = panX + panW - 24 - d;
      if (cnt > 1 && startX + (cnt - 1) * step > limit) step = (limit - startX) / (cnt - 1);
      var iy = y + (rowH - d) / 2 - 1;
      for (var j = 0; j < cnt; j++) {
        var it = t.items[j], ix = startX + j * step;
        var img = await loadImg(it.src);
        if (img) {
          var m = Math.min(img.naturalWidth, img.naturalHeight);
          var sx = (img.naturalWidth - m) / 2, sy = (img.naturalHeight - m) / 2;
          x.save();
          x.beginPath(); x.arc(ix + d / 2, iy + d / 2, d / 2, 0, Math.PI * 2); x.clip();
          x.drawImage(img, sx, sy, m, m, ix, iy, d, d);
          x.restore();
        }
        var lw = Math.max(3, d * 0.035);
        x.strokeStyle = '#c2b596'; x.lineWidth = lw;
        x.beginPath(); x.arc(ix + d / 2, iy + d / 2, d / 2 - lw / 2, 0, Math.PI * 2); x.stroke();
        if (it.mark) {
          var aw = d * 0.23, ah = d * 0.26;
          arrow(x, ix + d / 2, iy + d - ah * 0.38, aw, ah, it.mark === 'up',
                it.mark === 'up' ? BLUE : RED);
        }
      }

      /* logo on the first row (Bỏ chữ tiêu đề DAN ALICE) */
      if (i === 0) {
        if (logo) {
          var lh = rowH * 0.6;
          var lwid = lh * logo.naturalWidth / logo.naturalHeight;
          var lx = panX + panW - 24;
          x.drawImage(logo, lx - lwid, y + rowH / 2 - lh / 2 - 6, lwid, lh);
        }
      }
      /* date on the last row */
      if (i === n - 1) {
        x.fillStyle = '#000'; x.textAlign = 'right'; x.textBaseline = 'middle';
        x.font = "bold 34px Georgia, 'Times New Roman', serif";
        x.fillText(dateStr, panX + panW - 24, y + rowH - 34);
      }
    }

    var url = c.toDataURL('image/png');
    var name = 'tierlist-' + now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) +
               '-' + pad2(now.getHours()) + pad2(now.getMinutes()) + pad2(now.getSeconds()) + '.png';
    if (window.Android && Android.savePng) {
      Android.savePng(url.split(',')[1], name);
    } else {
      var a = document.createElement('a');
      a.download = name; a.href = url; a.click();
    }
  };

  render();
})();
