// SD Gundam Dungeon+ — Main Application Controller
(function () {
  const SAVE_KEY = 'sdgundam_dungeon_plus_v2';
  const SAVE_BACKUP_KEY = SAVE_KEY + '_backup';
  const SAVE_CORRUPT_KEY = SAVE_KEY + '_corrupt';
  const IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const $ = id => document.getElementById(id);

  let S = null;
  let curPage = 'p-patrol';
  let selPatrolSlot = 0;
  let selRaidSlot = 0;
  let selUnitId = 17; // RX-78-2 Gundam
  let growthTab = 'basic';
  let dungeonTab = 'special';
  let forgeTab = 'craft';
  let gachaTab = 'banners';
  let arenaMode = 5; let arenaDiff='normal'; let selAbyssSlot=0; let selAbyssSlotA=0;
  let arenaRivals = [];
  let rerollDraft = null;
  let rerollCount = 0;

  // Patrol runtime state
  let patrolEnemy = null;
  let patrolAttackerIdx = 0;
  let patrolTimer = null;
  let patrolLogs = [];
  let saveDisabled = false;
  let saveTimer = null;
  let lastSaveAt = 0;
  let lastBackupSaveAt = 0;
  let saveFailureWarned = false;
  let baseSavedAt = 0;
  let pendingNewerSave = false;
  let lastAllyGifAt = 0;
  let lastHudRenderAt = 0;
  let lastCbActionKey = '';
  let lastCbCmdKey = '';
  let lastCbLogHtml = '';
  let lastCacheClearAt = 0;

  // Toast helper
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function fmt(n) {
    n = Math.floor(n || 0);
    if (n >= 1e8) return (n / 1e8).toFixed(2) + '億';
    if (n >= 1e5) return (n / 1e4).toFixed(1) + '萬';
    return n.toLocaleString('zh-Hant');
  }

  function attrChipHtml(attrId) {
    const a = window.ATTRS[attrId] || window.ATTRS.fire;
    return `<span class="attr-chip" style="color:${a.color};background:${a.bg};border:1px solid ${a.color}55">${a.icon}${a.name}</span>`;
  }

  function defState() {
    const st = {
      ver: 2,
      gold: 8000,
      dia: 3000,
      stamina: 100,
      medal: 60,
      rank: 1,
      exp: 0,
      pity: 0,
      worldIdx: 0,
      areaIdx: 0,
      unlockedWorld: 0,
      unlockedArea: [0,0,0,0,0,0,0],
      clearedAreas: {},
      areaKills: {},        // kills toward boss summon per areaId
      combo: 0,
      fever: 0,
      autoPatrol: true,
      battleAuto: false,
      battleSpeed: 1,
      towerFloor: 1,
      arenaPts: 100,
      arenaDailyDate: '',
      raidIdx: 0,
      raidHp: window.RAID_BOSSES[0].hp, abyssFloor:1, lubeWeek:'', lubeBought:{}, abyssSquad:[null,null,null,null,null], abyssSquadA:[null,null,null,null,null], abyssAttrs:null, auxParts:[],
      rerollClaimed: false,
      loginDays: 0,
      loginLastDate: '',
      rouletteDate: '',
      claimedMissions: {},
      stats: { kills: 0, bossWins: 0, crafted: 0, evolved: 0, arenaWins: 0, pulls: 0 },
      items: {
        matN: 10, matR: 6, matSR: 2, matUR: 0,
        eqShards: 15, awakenStone: 5, skillChip: 3,
        potCore: 1, engraveStone: 1, ssrTicket: 0, urTicket: 0, stardust:0, lubeR:0,lubeSR:0,lubeSSR:0,
      },
      owned: {},
      squad: [null, null, null, null, null],
      raidSquad: [null, null, null, null, null],
      equips: [],
      tablets: [],
      lastSeen: Date.now(),
    };
    // 5 iconic starter Gundams (one of each attribute!)
    const starters = [17, 48, 112, 154, 58]; // RX-78-2(光), GP01Fb(水), 飛翼(風), Z高達(水)->use 20馬沙渣古(火) & 153 Mk-II(暗)
    const starterIds = [17, 20, 48, 112, 153];
    starterIds.forEach(id => { st.owned[id] = window.Growth.defaultOwned(id); });
    st.squad = [...starterIds];
    st.raidSquad = [...starterIds];
    st.abyssSquadA = [...starterIds];
    return st;
  }

  function normalizeState(raw) {
    const base = defState();
    const s = Object.assign({}, base, raw);
    s.items = Object.assign({}, base.items, raw.items || {});
    s.stats = Object.assign({}, base.stats, raw.stats || {});
    s.clearedAreas = raw.clearedAreas || {};
    s.areaKills = raw.areaKills || {};
    s.claimedMissions = raw.claimedMissions || {};
    s.equips = Array.isArray(raw.equips) ? raw.equips : [];
    s.tablets = Array.isArray(raw.tablets) ? raw.tablets : [];
    if (!Array.isArray(s.unlockedArea)) s.unlockedArea=[]; while(s.unlockedArea.length<window.WORLDS.length)s.unlockedArea.push(0); s.auxParts=Array.isArray(raw.auxParts)?raw.auxParts:[]; s.abyssFloor=Math.max(1,Number(raw.abyssFloor)||1); s.abyssAttrs=Array.isArray(raw.abyssAttrs)?raw.abyssAttrs:null; s.lubeWeek=raw.lubeWeek||''; s.lubeBought=raw.lubeBought||{};

    // Normalize owned units (including migration from v1 saves!)
    const owned = {};
    Object.keys(raw.owned || {}).forEach(k => {
      const id = Number(k);
      if (!window.UNITS[id]) return;
      const v = raw.owned[k] || {};
      const d = window.Growth.defaultOwned(id);
      d.lv = Math.max(1, Math.min(70, Number(v.lv) || 1));
      d.evo = !!v.evo;
      d.pot = Math.max(0, Math.min(5, Number(v.pot !== undefined ? v.pot : v.lb) || 0));
      d.dupes = Number(v.dupes) || 0;
      d.awaken = Math.max(0, Math.min(3, Number(v.awaken) || 0));
      d.skillLv = Math.max(1, Math.min(5, Number(v.skillLv) || 1));
      d.supportId = (v.supportId !== undefined && v.supportId !== null) ? Number(v.supportId) : null;
      d.weaponId = v.weaponId || null;
      d.armorId = v.armorId || null;
      d.auxId=v.auxId||null; d.lr=!!v.lr; d.lrDupes=Number(v.lrDupes)||0; d.lub=v.lub?{hp:Number(v.lub.hp)||0,atk:Number(v.lub.atk)||0,def:Number(v.lub.def)||0,spd:Number(v.lub.spd)||0}:{hp:0,atk:0,def:0,spd:0}; if(window.UNITS[id]&&window.UNITS[id].rarity==='UR'&&d.dupes>0&&!v.lrDupes){d.lrDupes=d.dupes;d.dupes=0;} d.tablets = Array.isArray(v.tablets) ? [v.tablets[0] || null, v.tablets[1] || null, v.tablets[2] || null] : [null, null, null];
      if (v.plus) {
        d.plus = {
          hp: Number(v.plus.hp) || 0,
          atk: Number(v.plus.atk) || 0,
          def: Number(v.plus.def) || 0,
          spd: Number(v.plus.spd) || 0,
        };
      } else if (v.eq) {
        // Migrate old v1 eq parts into +Points
        d.plus.atk = Math.min(40, (v.eq.atk || 0) * 5);
        d.plus.def = Math.min(30, (v.eq.def || 0) * 5);
        d.plus.hp = Math.min(29, (v.eq.hp || 0) * 5);
      }
      owned[id] = d;
    });
    if (Object.keys(owned).length === 0) return base;
    s.owned = owned;

    const normSq = arr => {
      const out = (Array.isArray(arr) ? arr : []).slice(0, 5).map(x => (x !== null && x !== undefined && owned[x]) ? Number(x) : null);
      while (out.length < 5) out.push(null);
      return out;
    };
    s.squad = normSq(raw.squad);
    if (!s.squad.some(x => x !== null)) {
      Object.keys(owned).slice(0, 5).forEach((id, i) => s.squad[i] = Number(id));
    }
    s.raidSquad = normSq(raw.raidSquad && raw.raidSquad.some(x => x !== null) ? raw.raidSquad : s.squad); s.abyssSquad=normSq(raw.abyssSquad); s.abyssSquadA=Array.isArray(raw.abyssSquadA)?normSq(raw.abyssSquadA):normSq(s.squad);
    return s;
  }

  function saveChecksum(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16);
  }

  function parseSaveRecord(str) {
    if (!str) return null;
    try {
      const parsed = JSON.parse(str);
      if (parsed && typeof parsed.body === 'string' && parsed.checksum) {
        if (saveChecksum(parsed.body) !== parsed.checksum) return null;
        const state = JSON.parse(parsed.body);
        if (!state || typeof state !== 'object' || !state.owned) return null;
        return { state, savedAt: Number(parsed.savedAt) || Number(state.lastSeen) || 0 };
      }
      if (parsed && typeof parsed === 'object' && parsed.owned) {
        return { state: parsed, savedAt: Number(parsed.lastSeen) || 0 };
      }
    } catch (e) {}
    return null;
  }

  function readSaveRecord(key) {
    try { return parseSaveRecord(localStorage.getItem(key)); } catch (e) { return null; }
  }

  function loadState() {
    let primaryRaw = null;
    try { primaryRaw = localStorage.getItem(SAVE_KEY); } catch (e) {}
    const primary = parseSaveRecord(primaryRaw);
    const backup = readSaveRecord(SAVE_BACKUP_KEY);
    const candidates = [primary, backup].filter(Boolean).sort((a, b) => b.savedAt - a.savedAt);
    for (const cand of candidates) {
      try {
        S = normalizeState(cand.state);
        baseSavedAt = cand.savedAt || 0;
        if (!primary && backup && cand === backup) {
          setTimeout(() => toast('🛟 主存檔損壞，已自動由備份存檔回復進度'), 300);
        }
        return;
      } catch (e) { console.warn('Save candidate invalid', e); }
    }
    if (primaryRaw) {
      // Keep the unreadable record for manual recovery instead of silently destroying it.
      try { localStorage.setItem(SAVE_CORRUPT_KEY, primaryRaw); } catch (e) {}
    }
    try {
      // Auto-migrate from original v1 localStorage if present!
      const v1 = readSaveRecord('sdgundam_emugif_offline_v1');
      if (v1) {
        S = normalizeState(v1.state);
        baseSavedAt = v1.savedAt || 0;
        S.dia = Math.max(S.dia, 3000);
        S.gold = Math.max(S.gold, 8000);
        toast('✨ 已自動繼承舊版存檔並升級至 SD高達地城＋！');
        return;
      }
    } catch (e) { console.warn('Load failed', e); }
    S = defState();
  }

  function bestStoredSave() {
    const primary = readSaveRecord(SAVE_KEY);
    const backup = readSaveRecord(SAVE_BACKUP_KEY);
    return [primary, backup].filter(Boolean).sort((a, b) => b.savedAt - a.savedAt)[0] || null;
  }

  // Anti-rollback: a stale tab / home-screen instance that was frozen by iOS
  // must never overwrite newer progress written by another instance. If the
  // stored record is newer than the one this instance loaded/last wrote,
  // adopt it instead of saving over it. Returns true when saving must stop.
  function adoptNewerStoredSave() {
    if (saveDisabled || !S) return false;
    const best = bestStoredSave();
    if (!best || best.savedAt <= baseSavedAt) return false;
    const battleOpen = $('battleModal') && $('battleModal').classList.contains('open');
    if (battleOpen) {
      pendingNewerSave = true;
      return true;
    }
    try {
      S = normalizeState(best.state);
    } catch (e) {
      return false;
    }
    baseSavedAt = best.savedAt;
    pendingNewerSave = false;
    renderHud();
    spawnPatrolEnemy();
    if (curPage === 'p-patrol') renderPatrolUI();
    toast('🔄 偵測到較新進度，已自動同步，唔會退回舊存檔');
    return true;
  }

  function packSaveRecord() {
    S.lastSeen = Date.now();
    const body = JSON.stringify(S);
    return {
      packed: JSON.stringify({ v: 3, savedAt: S.lastSeen, checksum: saveChecksum(body), body }),
      savedAt: S.lastSeen,
    };
  }

  function writeSaveRecord(packed, force) {
    let ok = true;
    try {
      localStorage.setItem(SAVE_KEY, packed);
      // Read back: under iOS storage/memory pressure a write can appear to
      // succeed in-session yet never reach disk, rolling progress back to
      // the last durable save after a freeze/kill.
      if (localStorage.getItem(SAVE_KEY) !== packed) ok = false;
    } catch (e) { ok = false; }
    const now = Date.now();
    if (force || now - lastBackupSaveAt > 30000) {
      try {
        localStorage.setItem(SAVE_BACKUP_KEY, packed);
        lastBackupSaveAt = now;
      } catch (e) {
        if (ok) {
          try {
            localStorage.removeItem(SAVE_CORRUPT_KEY);
            localStorage.setItem(SAVE_BACKUP_KEY, packed);
            lastBackupSaveAt = now;
          } catch (e2) {}
        } else {
          ok = false;
        }
      }
    }
    return ok;
  }

  // IndexedDB mirror: a second, transaction-based durable copy. If iOS
  // kills the tab during a freeze and localStorage rolls back to the last
  // flushed state, boot recovers the newer record from here.
  let saveDbPromise = null;
  function openSaveDb() {
    if (!('indexedDB' in window)) return Promise.resolve(null);
    if (!saveDbPromise) {
      saveDbPromise = new Promise(resolve => {
        try {
          const req = indexedDB.open('sdgundam-dungeon-plus', 1);
          req.onupgradeneeded = () => { req.result.createObjectStore('saves'); };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
          req.onblocked = () => resolve(null);
        } catch (e) { resolve(null); }
      });
    }
    return saveDbPromise;
  }
  function idbPutSave(packed) {
    openSaveDb().then(db => {
      if (!db) return;
      try { db.transaction('saves', 'readwrite').objectStore('saves').put(packed, 'main'); } catch (e) {}
    }).catch(() => {});
  }
  function idbGetSave() {
    return openSaveDb().then(db => new Promise(resolve => {
      if (!db) return resolve(null);
      try {
        const req = db.transaction('saves', 'readonly').objectStore('saves').get('main');
        req.onsuccess = () => {
          const rec = parseSaveRecord(req.result);
          resolve(rec ? { rec, packed: req.result } : null);
        };
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    })).catch(() => null);
  }

  function saveState(force) {
    if (saveDisabled || !S) return false;
    if (adoptNewerStoredSave()) return true;
    const now = Date.now();
    if (!force && now - lastSaveAt < 4000) {
      if (!saveTimer) {
        saveTimer = setTimeout(() => { saveTimer = null; saveState(true); }, 4100 - (now - lastSaveAt));
      }
      return true;
    }
    lastSaveAt = now;
    const { packed, savedAt } = packSaveRecord();
    idbPutSave(packed);
    if (writeSaveRecord(packed, force)) {
      baseSavedAt = savedAt;
      saveFailureWarned = false;
      return true;
    }
    // iOS can evict/freeze web data under storage pressure, especially if the old
    // service worker cached over 100MB of GIFs. Free Cache Storage, then retry once.
    if ('caches' in window && now - lastCacheClearAt > 60000) {
      lastCacheClearAt = now;
      caches.keys()
        .then(keys => Promise.all(keys.map(k => caches.delete(k))))
        .then(() => {
          if (writeSaveRecord(packed, true)) {
            baseSavedAt = savedAt;
          } else if (!saveFailureWarned) {
            saveFailureWarned = true;
            toast('⚠️ 存檔空間不足，請立即到「扭蛋活動 → 存檔」匯出備份');
          }
        })
        .catch(() => {});
    } else if (!saveFailureWarned) {
      saveFailureWarned = true;
      toast('⚠️ 存檔失敗，請立即到「扭蛋活動 → 存檔」匯出備份');
    }
    return false;
  }

  function giveBundle(bundle) {
    if (!bundle) return '';
    const parts = [];
    if (bundle.gold) { S.gold += bundle.gold; parts.push(`+${fmt(bundle.gold)} 金幣`); }
    if (bundle.dia) { S.dia += bundle.dia; parts.push(`+${bundle.dia} 鑽石`); }
    if (bundle.medal) { S.medal += bundle.medal; parts.push(`+${bundle.medal} 勳章`); }
    if (bundle.stamina) { S.stamina = Math.min(100, S.stamina + bundle.stamina); parts.push(`+${bundle.stamina} 體力`); }
    const itemLabels = {
      matN: 'N素材核心', matR: 'R素材核心', matSR: 'SR素材核心', matUR: 'UR素材核心',
      eqShards: '裝備碎片', awakenStone: '覺醒石', skillChip: '技能晶片',
      potCore: '潛能核心', engraveStone: '刻印石', ssrTicket: 'SSR召喚券', urTicket: 'UR確定券'
    };
    Object.keys(itemLabels).forEach(k => {
      if (bundle[k]) {
        S.items[k] = (S.items[k] || 0) + bundle[k];
        parts.push(`+${bundle[k]} ${itemLabels[k]}`);
      }
    });
    return parts.join('、');
  }

  function addExp(amount) {
    S.exp += amount;
    let need = 100 + S.rank * 45;
    while (S.exp >= need) {
      S.exp -= need;
      S.rank++;
      S.stamina = 100;
      S.dia += 30;
      toast(`🎉 指揮官等級提升至 Rank ${S.rank}！體力全滿 +30 鑽石`);
      need = 100 + S.rank * 45;
    }
  }

  function grantUnit(unitId) {
    if (S.owned[unitId]) {
      const uu=window.UNITS[unitId];
      if(uu.rarity==='UR'){ S.owned[unitId].lrDupes=(S.owned[unitId].lrDupes||0)+1; }
      else S.owned[unitId].dupes=(S.owned[unitId].dupes||0)+1;
      return { isNew: false, unit: uu, lrReady:!!(window.LR_UNITS[unitId]&&!S.owned[unitId].lr&&S.owned[unitId].lrDupes>=window.LR_FRAGMENT_COST) };
    }
    S.owned[unitId] = window.Growth.defaultOwned(unitId);
    return { isNew: true, unit: window.UNITS[unitId] };
  }

  // ==================== HUD & NAVIGATION ====================
  function renderHud() {
    $('hudLv').textContent = S.rank;
    $('hudGold').textContent = fmt(S.gold);
    $('hudDia').textContent = fmt(S.dia);
    $('hudSt').textContent = Math.floor(S.stamina);
    $('hudMedal').textContent = fmt(S.medal);
    const pow = window.Growth.calcSquadPower(S.squad, S);
    const ownedN = Object.keys(S.owned).length;
    $('hudPowerSub').textContent = `小隊戰力 ${fmt(pow)} · 圖鑑 ${ownedN}/${window.UNITS.length}`;
    $('stKills').textContent = fmt(S.stats.kills);
    $('stSquadPow').textContent = fmt(pow);
    if ($('squadPowInline')) $('squadPowInline').textContent = `戰力 ${fmt(pow)}`;
    $('stDexBonus').textContent = `+${(ownedN * 0.3).toFixed(1)}%`;
    $('btnOpenRerollHero').style.display = S.rerollClaimed ? 'none' : 'inline-flex';
    if ($('btnOpenRerollMob')) $('btnOpenRerollMob').style.display = S.rerollClaimed ? 'none' : 'inline-flex';
    $('pityBadge').textContent = `保底：${S.pity}/50`;
  }

  // Removing src is the only reliable way to stop iOS Safari decoding an
  // animated GIF that is off-screen; display:none alone may keep it alive.
  function stopGif(img) {
    if (!img) return;
    img.removeAttribute('src');
    if (img.dataset) { img.dataset.uid = ''; img.dataset.gif = ''; }
  }
  function stopPatrolGifs() {
    stopGif($('patrolAllyGif'));
    stopGif($('patrolEnemyGif'));
  }

  function switchPage(pageId) {
    curPage = pageId;
    document.querySelectorAll('.page').forEach(p => p.classList.toggle('on', p.id === pageId));
    document.querySelectorAll('[data-page]').forEach(b => b.classList.toggle('on', b.dataset.page === pageId));
    if (pageId !== 'p-patrol') stopPatrolGifs();
    if (pageId !== 'p-units') stopGif($('uDetailGif'));
    if (pageId === 'p-patrol') renderPatrolUI();
    if (pageId === 'p-units') renderUnitsPage();
    if (pageId === 'p-dungeon') renderDungeonPage();
    if (pageId === 'p-forge') renderForgePage();
    if (pageId === 'p-gacha') renderGachaPage();
    if (pageId === 'p-dex') renderDexPage();
    renderHud();
  }

  // ==================== PAGE 1: IDLE + CLICKER PATROL ====================
  function getCurWorld() { return window.WORLDS[S.worldIdx] || window.WORLDS[0]; }
  function getCurArea() {
    const w = getCurWorld();
    return w.areas[S.areaIdx] || w.areas[0];
  }

  function populateWorldSelectors() {
    const ws = $('worldSelect');
    ws.innerHTML = '';
    window.WORLDS.forEach((w, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      const locked = idx > S.unlockedWorld;
      opt.textContent = (locked ? '🔒 ' : '') + w.name;
      opt.disabled = locked;
      ws.appendChild(opt);
    });
    ws.value = S.worldIdx;

    const as = $('areaSelect');
    as.innerHTML = '';
    const w = getCurWorld();
    const maxA = S.unlockedArea[S.worldIdx] || 0;
    w.areas.forEach((a, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      const locked = idx > maxA;
      const cleared = !!S.clearedAreas[a.id];
      opt.textContent = (locked ? '🔒 ' : cleared ? '✅ ' : '⚔️ ') + a.name + ` (建議戰力 ${fmt(a.recPower)})`;
      opt.disabled = locked;
      as.appendChild(opt);
    });
    as.value = S.areaIdx;
  }

  function spawnPatrolEnemy() {
    const w = getCurWorld();
    const a = getCurArea();
    const pool = window.UNITS.filter(u => !u.isCard && a.cats.includes(u.cat));
    const u = (pool.length ? pool : window.UNITS)[Math.floor(Math.random() * (pool.length || window.UNITS.length))];
    const hp = Math.round(a.recPower * 0.55 * (0.85 + Math.random() * 0.35));
    patrolEnemy = { u, hp, maxHp: hp };

    const stage = $('patrolStage');
    if (stage.dataset.bg !== a.bg) {
      stage.style.backgroundImage = `url('${a.bg}')`;
      stage.dataset.bg = a.bg;
    }
    $('patrolWorldTitle').textContent = `${w.name} — ${a.name}`;
    $('enemyRarityBadge').className = 'badge ' + u.rarity;
    $('enemyRarityBadge').textContent = u.rarity;
    const at = window.ATTRS[u.attr];
    $('enemyAttrChip').innerHTML = `${at.icon} ${at.name}`;
    $('enemyAttrChip').style.cssText = `color:${at.color};background:${at.bg};border:1px solid ${at.color}55`;
    $('enemyNameLbl').textContent = `${u.name}`;
    const enemyImg = $('patrolEnemyGif');
    const eBox = $('enemySpriteBox');
    if (curPage === 'p-patrol' && !document.hidden) {
      if (enemyImg.dataset.uid != u.id) {
        enemyImg.src = u.gif;
        enemyImg.dataset.uid = u.id;
      }
      if (eBox) {
        eBox.classList.remove('enemy-enter');
        void eBox.offsetWidth;
        eBox.classList.add('enemy-enter');
      }
    } else {
      // Defer decoding a fresh multi-MB GIF while another page/background is shown.
      enemyImg.dataset.uid = '';
    }
    $('patrolEnemyCap').textContent = `${u.code}・${u.name}`;
    updatePatrolBars();
  }

  function updatePatrolBars() {
    if (!patrolEnemy) return;
    const pct = Math.max(0, patrolEnemy.hp / patrolEnemy.maxHp * 100);
    $('enemyHpBar').style.width = pct + '%';
    $('enemyHpTxt').textContent = `HP ${fmt(Math.max(0, patrolEnemy.hp))} / ${fmt(patrolEnemy.maxHp)}`;
    $('comboBadge').textContent = S.fever >= 100 ? `🔥 FEVER 連擊 ×${S.combo}` : `連擊 ×${S.combo}`;
    $('feverBar').style.width = Math.min(100, S.fever) + '%';
    $('feverTxt').textContent = S.fever >= 100 ? '🔥 FEVER 爆發中 (+80% 傷害 & 掉率UP!)' : `FEVER ${Math.floor(S.fever)}%`;
    const stg = $('patrolStage');
    if (stg) stg.classList.toggle('fever-on', S.fever >= 100);

    const a = getCurArea();
    const kills = S.areaKills[a.id] || 0;
    const ready = kills >= a.killsReq;
    $('bossGaugeTxt').textContent = `${Math.min(kills, a.killsReq)} / ${a.killsReq}`;
    $('bossGaugeBar').style.width = Math.min(100, kills / a.killsReq * 100) + '%';
    $('areaClearedTag').textContent = S.clearedAreas[a.id] ? '✅ 區域已壓制（可重複討伐）' : '擊破雜魚召喚區域頭目';
    const bossBtn = $('btnChallengeAreaBoss');
    bossBtn.disabled = !ready;
    const bu = window.UNITS[a.bossId];
    bossBtn.textContent = ready ? `👑 召喚 BOSS：${bu ? bu.name : '頭目'} (指令戰)` : `👑 召喚頭目 (${kills}/${a.killsReq})`;
  }

  const ATTR_FX_COLORS = {
    fire: '#f97316',
    water: '#38bdf8',
    wind: '#10b981',
    light: '#facc15',
    dark: '#c084fc',
  };

  function isMeleeWeapon(name) {
    return /劍|刀|鐮|斧|爪|牙|鞭|槍|叉|拳|衝|斬|戟|彎刀/.test(name || '');
  }

  function spawnPatrolVfx(kind, attrCol, opts) {
    const layer = $('vfxLayer');
    if (!layer) return;
    while (layer.children.length >= 10) layer.firstChild.remove();
    const el = document.createElement('div');
    const o = opts || {};
    if (kind === 'beam') {
      el.className = 'vfx-beam';
      el.style.setProperty('--fx-col', attrCol || '#38bdf8');
      el.style.setProperty('--fx-ang', (o.ang !== undefined ? o.ang : (-7 + Math.random() * 14)).toFixed(1) + 'deg');
      el.style.top = (42 + Math.random() * 14) + '%';
      layer.appendChild(el);
      setTimeout(() => el.remove(), 290);
    } else if (kind === 'slash') {
      el.className = 'vfx-slash';
      el.style.setProperty('--fx-col', attrCol || '#10b981');
      el.style.left = (68 + Math.random() * 10) + '%';
      el.style.top = (42 + Math.random() * 14) + '%';
      layer.appendChild(el);
      setTimeout(() => el.remove(), 310);
    } else if (kind === 'impact') {
      el.className = 'vfx-impact' + (o.big ? ' big' : '');
      el.style.setProperty('--fx-col', attrCol || '#fde047');
      el.style.left = (68 + Math.random() * 12) + '%';
      el.style.top = (42 + Math.random() * 14) + '%';
      layer.appendChild(el);
      setTimeout(() => el.remove(), 330);
    } else if (kind === 'explode') {
      el.className = 'vfx-explode';
      layer.appendChild(el);
      setTimeout(() => el.remove(), 460);
    } else if (kind === 'tap' && o.xPct !== undefined && o.yPct !== undefined) {
      el.className = 'vfx-tap-ring';
      el.style.left = o.xPct + '%';
      el.style.top = o.yPct + '%';
      layer.appendChild(el);
      setTimeout(() => el.remove(), 350);
    }
  }

  function spawnFloatText(containerId, text, kind, xPct, yPct) {
    const layer = $(containerId);
    if (!layer) return;
    while (layer.children.length >= 10) layer.firstChild.remove();
    const d = document.createElement('div');
    d.className = 'float-num ' + (kind || 'dmg');
    d.textContent = text;
    d.style.left = (xPct !== undefined ? xPct : (55 + Math.random() * 28)) + '%';
    d.style.top = (yPct !== undefined ? yPct : (26 + Math.random() * 34)) + '%';
    layer.appendChild(d);
    setTimeout(() => d.remove(), 740);
  }

  function addPatrolLog(msg) {
    patrolLogs.unshift(msg);
    if (patrolLogs.length > 18) patrolLogs.length = 18;
    const box = $('patrolLog');
    if (box && curPage === 'p-patrol' && !document.hidden) box.innerHTML = patrolLogs.join('<br>');
  }

  function doPatrolAttack(isManual, tapEvent) {
    if (!patrolEnemy) return;
    const activeSquad = S.squad.filter(id => id !== null && S.owned[id]);
    if (activeSquad.length === 0) return;

    const uid = activeSquad[patrolAttackerIdx % activeSquad.length];
    patrolAttackerIdx++;
    const u = window.UNITS[uid];
    const st = window.Growth.calcUnitStats(uid, S);

    S.combo = Math.min(100, S.combo + (isManual ? 2 : 1));
    S.fever = S.fever >= 100 ? Math.max(0, S.fever - 1.5) : Math.min(100, S.fever + (isManual ? 4.5 : 1.4));

    const attrMult = window.getAttrMult(window.Growth.unitAttrs(uid,S), patrolEnemy.u.attr);
    const critRate = st.crit + (st.evo && attrMult > 1 ? 30 : 0) + (isManual ? 10 : 0);
    const isCrit = Math.random() * 100 < critRate;
    const comboMult = 1 + S.combo * 0.008 + (S.fever >= 100 ? 0.8 : 0);
    const tapMult = isManual ? 1.35 : 0.92;
    const squadBonus = 1 + activeSquad.length * 0.14;
    const dmg = Math.max(1, Math.round(st.atk * 0.85 * squadBonus * attrMult * (isCrit ? st.cdmg / 100 : 1) * comboMult * tapMult * (0.92 + Math.random() * 0.16)));

    patrolEnemy.hp -= dmg;

    if (curPage === 'p-patrol' && !document.hidden) {
      const allyImg = $('patrolAllyGif');
      const now = Date.now();
      const gifGap = IS_IOS ? 2600 : 1200;
      if (allyImg.dataset.uid != uid && (isManual || !allyImg.dataset.uid || now - lastAllyGifAt >= gifGap)) {
        allyImg.src = u.gif;
        allyImg.dataset.uid = uid;
        lastAllyGifAt = now;
      }
      $('patrolAllyCap').textContent = `${u.name}・${u.s1}`;

      const aBox = $('allySpriteBox');
      if (aBox) {
        aBox.classList.remove('lunge-ally');
        void aBox.offsetWidth;
        aBox.classList.add('lunge-ally');
      }
      const eBox = $('enemySpriteBox');
      if (eBox) {
        eBox.classList.remove('hit');
        void eBox.offsetWidth;
        eBox.classList.add('hit');
      }

      const fxCol = ATTR_FX_COLORS[u.attr] || '#38bdf8';
      spawnPatrolVfx(isMeleeWeapon(u.s1) ? 'slash' : 'beam', fxCol);
      spawnPatrolVfx('impact', isCrit ? '#fb7185' : attrMult > 1 ? '#38bdf8' : fxCol, { big: isCrit || attrMult > 1 });
      if (tapEvent && tapEvent.currentTarget) {
        const rect = tapEvent.currentTarget.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && tapEvent.clientX) {
          spawnPatrolVfx('tap', fxCol, {
            xPct: ((tapEvent.clientX - rect.left) / rect.width) * 100,
            yPct: ((tapEvent.clientY - rect.top) / rect.height) * 100,
          });
        }
      }

      if (isManual) {
        isCrit ? window.SFX.crit() : window.SFX.beam();
        if (isCrit) {
          $('patrolStage').classList.add('shake');
          setTimeout(() => $('patrolStage').classList.remove('shake'), 180);
        }
      }
      const tag = isCrit ? 'CRIT! ' : attrMult > 1 ? 'WEAK! ' : '';
      spawnFloatText('dmgLayer', `${tag}-${fmt(dmg)}`, isCrit ? 'crit' : attrMult > 1 ? 'weak' : 'dmg');
    }

    if (patrolEnemy.hp <= 0) {
      if (curPage === 'p-patrol' && !document.hidden) {
        spawnPatrolVfx('explode', '#f97316');
      }
      const a = getCurArea();
      const feverMult = S.fever >= 100 ? 1.5 : 1.0;
      const g = Math.round(a.goldBase * (0.85 + Math.random() * 0.35) * feverMult);
      S.gold += g;
      addExp(18 + S.areaIdx * 6 + S.worldIdx * 20);
      S.stats.kills = (S.stats.kills || 0) + 1;
      S.areaKills[a.id] = (S.areaKills[a.id] || 0) + 1;

      let dropTxt = '';
      if (Math.random() < (S.fever >= 100 ? 0.42 : 0.26)) {
        const mk = 'mat' + a.matDrop;
        S.items[mk] = (S.items[mk] || 0) + 1;
        dropTxt += ` +1 ${a.matDrop}素材核心`;
      }
      if (Math.random() < 0.14) {
        S.items.eqShards = (S.items.eqShards || 0) + 1;
        dropTxt += ' +1 裝備碎片';
      }
      if (S.stats.kills % 25 === 0) {
        S.dia += 25;
        dropTxt += ' 💎+25鑽(25殺獎勵)';
      }

      addPatrolLog(`💥 擊破 <b>${patrolEnemy.u.name}</b>！+${fmt(g)} 金幣${dropTxt}`);
      spawnPatrolEnemy();
      if (!document.hidden && Date.now() - lastHudRenderAt >= 1000) {
        lastHudRenderAt = Date.now();
        renderHud();
      }
      saveState();
    } else if (curPage === 'p-patrol' && !document.hidden) {
      updatePatrolBars();
    }
  }

  function renderSquadSlots(containerId, squadArr, selIdx, onSelect, onRemove) {
    const box = $(containerId);
    if (!box) return;
    box.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const id = squadArr[i];
      const div = document.createElement('div');
      if (id === null || id === undefined || !S.owned[id]) {
        div.className = 'ms-slot empty' + (i === selIdx ? ' sel' : '');
        div.innerHTML = `<div class="tiny">第 ${i + 1} 格</div><div class="muted">空位</div>`;
        div.onclick = () => onSelect(i);
        box.appendChild(div);
        continue;
      }
      const u = window.UNITS[id];
      const st = window.Growth.calcUnitStats(id, S);
      div.className = `ms-slot ${u.rarity}` + (i === selIdx ? ' sel' : '');
      div.innerHTML = `
        ${i === 0 ? '<span class="leader-crown">👑隊</span>' : ''}
        <img src="${u.thumb}" alt="${u.name}">
        <div class="ms-name">${u.name}</div>
        <div class="ms-meta">Lv.${st.lv}${st.evo ? '★' : ''} ${window.ATTRS[u.attr].icon}</div>
      `;
      const x = document.createElement('button');
      x.className = 'remove-x';
      x.textContent = '✕';
      x.title = '移出小隊';
      x.onclick = e => { e.stopPropagation(); onRemove(i); };
      div.appendChild(x);
      div.onclick = () => onSelect(i);
      box.appendChild(div);
    }
  }

  function renderPatrolUI() {
    populateWorldSelectors();
    renderSquadSlots('patrolSquadGrid', S.squad, selPatrolSlot,
      idx => { selPatrolSlot = idx; renderPatrolUI(); },
      idx => { S.squad[idx] = null; saveState(); renderPatrolUI(); renderHud(); }
    );
    const leaderId = S.squad[0];
    if (leaderId !== null && S.owned[leaderId]) {
      const lu = window.UNITS[leaderId];
      $('leaderSkillBanner').textContent = `👑 隊長技能（${lu.name}）：${(S.owned[leaderId].lr&&lu.lrLeaderText)?lu.lrLeaderText:lu.leaderText}`;
    } else {
      $('leaderSkillBanner').textContent = '👑 隊長技能：請在第 1 格編入機體';
    }
    $('chkAutoPatrol').checked = S.autoPatrol !== false;
    if ($('chkAutoPatrolMob')) $('chkAutoPatrolMob').checked = S.autoPatrol !== false;
    if (patrolEnemy) {
      const enemyImg = $('patrolEnemyGif');
      if (enemyImg.dataset.uid != patrolEnemy.u.id) {
        enemyImg.src = patrolEnemy.u.gif;
        enemyImg.dataset.uid = patrolEnemy.u.id;
      }
    }
    const firstAllyId = S.squad.find(id => id !== null && S.owned[id]);
    if (firstAllyId !== undefined) {
      const allyImg = $('patrolAllyGif');
      const shownAllyId = Number(allyImg.dataset.uid);
      if (!allyImg.dataset.uid || !S.squad.includes(shownAllyId)) {
        allyImg.src = window.UNITS[firstAllyId].gif;
        allyImg.dataset.uid = firstAllyId;
        lastAllyGifAt = Date.now();
      }
    }
    const logBox = $('patrolLog');
    if (logBox && patrolLogs.length) logBox.innerHTML = patrolLogs.join('<br>');
    updatePatrolBars();
  }

  // ==================== COMMAND BATTLE LAUNCHER & MODAL ====================
  function launchCommandBattle(cfg, onVictoryRewards) {
    lastCbActionKey = '';
    lastCbCmdKey = '';
    lastCbLogHtml = '';
    const ok = window.CommandBattle.start(cfg, S, renderCommandBattleModal, res => {
      const box = $('cbResultBox');
      box.style.display = 'block';
      if (res.won) {
        const rewardSummary = onVictoryRewards ? onVictoryRewards() : '';
        box.innerHTML = `
          <div class="sub-well accent-green" style="margin:0">
            <div style="font-size:16px;font-weight:900;color:#047857">🏆 勝利！作戰大成功！</div>
            <div class="muted" style="margin:6px 0;color:#0f2347;font-weight:700">${rewardSummary}</div>
            <button class="btn green block" id="cbCloseWinBtn">領取戰利品並返回</button>
          </div>`;
        $('cbCloseWinBtn').onclick = closeBattleModal;
      } else {
        box.innerHTML = `
          <div class="sub-well accent-red" style="margin:0">
            <div style="font-size:16px;font-weight:900;color:#be123c">💀 小隊撤退…敵軍火力強大</div>
            <div class="muted" style="margin:6px 0">建議前往「機體養成」提升等級、分配能力值 +99、鍛造裝備或設定同屬性「技能支援」！</div>
            <button class="btn ghost block" id="cbCloseLoseBtn">返回整備</button>
          </div>`;
        $('cbCloseLoseBtn').onclick = closeBattleModal;
      }
      saveState();
      renderHud();
      if (curPage === 'p-patrol') renderPatrolUI();
      if (curPage === 'p-dungeon') renderDungeonPage();
    });
    if (!ok) {
      toast('請先編入至少 1 台機體出擊！');
      return;
    }
    $('cbResultBox').style.display = 'none';
    $('battleModal').classList.add('open');
  }

  function closeBattleModal() {
    window.CommandBattle.stop();
    $('battleModal').classList.remove('open');
    stopGif($('cbActionGif'));
    lastCbActionKey = '';
    lastCbCmdKey = '';
    lastCbLogHtml = '';
    if (pendingNewerSave) adoptNewerStoredSave();
  }

  function playCommandBattleFx(act, st) {
    const fxLayer = $('cbFxLayer');
    const cbStage = $('cbStage');
    if (!fxLayer || !act || !act.actor) return;
    while (fxLayer.children.length >= 12) fxLayer.firstChild.remove();

    const isAllyActor = st.allies.some(a => a.uid === act.actor.uid);
    const fxCol = ATTR_FX_COLORS[act.actor.attr] || '#38bdf8';
    const sType = act.skillType || 'basic';

    // 1. Lunge the acting unit card
    const actorCard = document.querySelector(`.cb-unit[data-uid="${act.actor.uid}"]`);
    if (actorCard) {
      const cls = isAllyActor ? 'cb-lunge-ally' : 'cb-lunge-enemy';
      actorCard.classList.remove('cb-lunge-ally', 'cb-lunge-enemy');
      void actorCard.offsetWidth;
      actorCard.classList.add(cls);
    }

    // 2. Hit flash on affected targets
    const effects = act.effects || [];
    effects.forEach(fx => {
      if (fx.uid && (fx.kind === 'dmg' || fx.kind === 'crit' || fx.kind === 'weak' || fx.kind === 'debuff')) {
        const tgtCard = document.querySelector(`.cb-unit[data-uid="${fx.uid}"]`);
        if (tgtCard) {
          tgtCard.classList.remove('cb-hit');
          void tgtCard.offsetWidth;
          tgtCard.classList.add('cb-hit');
        }
      }
    });

    // 3. Diagonal Gundam G-Generation Cut-in Banner on Skill 2 / Skill 3
    if (act.cmdNum === 2 || act.cmdNum === 3) {
      const cut = document.createElement('div');
      cut.className = 'cb-cutin' + (isAllyActor ? '' : ' enemy-cutin');
      const tagTxt = act.cmdNum === 3 ? 'SUPPORT SKILL' : 'SPECIAL ATTACK';
      cut.innerHTML = `<img src="${act.actor.thumb}" alt=""><div><div class="cutin-tag">${tagTxt} · ${act.actor.name}</div><div class="cutin-name">【${act.skillName}】</div></div>`;
      fxLayer.appendChild(cut);
      setTimeout(() => cut.remove(), 650);
    }

    // 4. Skill-specific visual VFX overlay
    if (sType === 'heal' || sType === 'shield' || sType === 'buff_atk' || sType === 'buff_spd') {
      const aura = document.createElement('div');
      aura.className = 'cb-vfx-aura';
      aura.style.setProperty('--fx-col', sType === 'heal' ? '#34d399' : sType === 'shield' ? '#38bdf8' : '#facc15');
      if (!isAllyActor) { aura.style.bottom = 'auto'; aura.style.top = '8%'; }
      fxLayer.appendChild(aura);
      setTimeout(() => aura.remove(), 500);
    } else if (sType === 'aoe' || sType === 'burn') {
      const aoe = document.createElement('div');
      aoe.className = 'cb-vfx-aoe' + (isAllyActor ? '' : ' on-allies');
      aoe.style.setProperty('--fx-col', fxCol);
      fxLayer.appendChild(aoe);
      setTimeout(() => aoe.remove(), 450);
      if (cbStage) { cbStage.classList.add('shake'); setTimeout(() => cbStage.classList.remove('shake'), 220); }
    } else {
      const hitEl = document.createElement('div');
      hitEl.className = isMeleeWeapon(act.skillName) ? 'vfx-slash' : 'vfx-impact big';
      hitEl.style.setProperty('--fx-col', fxCol);
      hitEl.style.left = '50%';
      hitEl.style.top = isAllyActor ? '24%' : '78%';
      fxLayer.appendChild(hitEl);
      setTimeout(() => hitEl.remove(), 340);
      if (act.cmdNum >= 2 && cbStage) {
        cbStage.classList.add('shake');
        setTimeout(() => cbStage.classList.remove('shake'), 200);
      }
    }
  }

  function renderCommandBattleModal(st) {
    $('cbTitle').textContent = `${st.title}（第 ${st.turnCount} 行動）`;
    $('cbLeaderInfo').textContent = `👑 隊長技能：${st.leaderText}`;
    const cbStage = $('cbStage');
    if (cbStage.dataset.bg !== st.bg) {
      cbStage.style.backgroundImage = `url('${st.bg}')`;
      cbStage.dataset.bg = st.bg;
    }
    $('cbAutoBtn').textContent = `AUTO：${st.auto ? '開' : '關'}`;
    $('cbAutoBtn').className = `btn xs ${st.auto ? 'green' : 'ghost'}`;
    $('cbSpeedBtn').textContent = `速度：${st.speed}×`;

    const tagsHtml = c => {
      const tags = [];
      if (c.shield > 0) tags.push(`<span class="stag b">🛡️${fmt(c.shield)}</span>`);
      if (c.buffs.atkUp > 0) tags.push('<span class="stag b">ATK↑</span>');
      if (c.buffs.defUp > 0) tags.push('<span class="stag b">DEF↑</span>');
      if (c.buffs.spdUp > 0) tags.push('<span class="stag b">SPD↑</span>');
      if (c.debuffs.defDown > 0) tags.push('<span class="stag d">破甲</span>');
      if (c.debuffs.burn > 0) tags.push('<span class="stag d">🔥燃燒</span>');
      if (c.debuffs.stun > 0) tags.push('<span class="stag d">⚡麻痺</span>');
      return tags.join('');
    };

    const renderUnit = (c, isEnemy) => {
      const hpPct = Math.max(0, c.hp / c.maxHp * 100);
      const atbPct = Math.min(100, c.atb);
      const isAct = c.uid === st.activeUid;
      const isTgt = isEnemy && c.uid === st.selectedEnemyUid;
      return `
        <div class="cb-unit ${c.isBoss ? 'boss' : ''} ${isAct ? 'active' : ''} ${isTgt ? 'targeted' : ''} ${c.alive ? '' : 'dead'}"
             data-uid="${c.uid}" ${isEnemy && c.alive ? `data-target="${c.uid}" style="cursor:pointer"` : ''}>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px">
            ${attrChipHtml(c.attr)}
            <span class="tiny cb-hp-txt">${c.alive ? fmt(c.hp) : '擊破'}</span>
          </div>
          <img src="${c.thumb}" alt="${c.name}" decoding="async">
          <div class="cname">${c.name}</div>
          <div class="bar sm" style="margin-top:3px"><div class="bar-fill ${isEnemy ? 'enemy' : 'hp'} cb-hp-bar" style="width:${hpPct}%"></div></div>
          <div class="bar sm" style="margin-top:2px;height:4px"><div class="bar-fill atb cb-atb-bar" style="width:${atbPct}%"></div></div>
          <div class="status-tags">${tagsHtml(c)}</div>
        </div>`;
    };

    const updateRow = (rowId, list, isEnemy) => {
      const row = $(rowId);
      const sig = list.map(c => c.uid).join(',');
      if (row.dataset.sig !== sig) {
        row.dataset.sig = sig;
        row.innerHTML = list.map(c => renderUnit(c, isEnemy)).join('');
        if (isEnemy) {
          row.querySelectorAll('[data-target]').forEach(el => {
            el.onclick = () => window.CommandBattle.selectTarget(el.dataset.target);
          });
        }
        return;
      }
      const byUid = {};
      row.querySelectorAll('.cb-unit').forEach(el => { byUid[el.dataset.uid] = el; });
      list.forEach(c => {
        const el = byUid[c.uid];
        if (!el) return;
        el.classList.toggle('active', c.uid === st.activeUid);
        el.classList.toggle('targeted', isEnemy && c.uid === st.selectedEnemyUid);
        el.classList.toggle('dead', !c.alive);
        const hpTxt = el.querySelector('.cb-hp-txt');
        if (hpTxt) hpTxt.textContent = c.alive ? fmt(c.hp) : '擊破';
        const hpBar = el.querySelector('.cb-hp-bar');
        if (hpBar) hpBar.style.width = Math.max(0, c.hp / c.maxHp * 100) + '%';
        const atbBar = el.querySelector('.cb-atb-bar');
        if (atbBar) atbBar.style.width = Math.min(100, c.atb) + '%';
        const tagsEl = el.querySelector('.status-tags');
        if (tagsEl) {
          const html = tagsHtml(c);
          if (tagsEl.dataset.html !== html) {
            tagsEl.dataset.html = html;
            tagsEl.innerHTML = html;
          }
        }
        if (isEnemy) {
          if (c.alive) { el.dataset.target = c.uid; el.style.cursor = 'pointer'; }
          else { delete el.dataset.target; el.style.cursor = ''; }
        }
      });
    };
    updateRow('cbEnemyRow', st.enemies, true);
    updateRow('cbAllyRow', st.allies, false);

    if (st.lastAction) {
      const actionKey = `${st.turnCount}|${st.lastAction.actor.uid}|${st.lastAction.skillName}|${st.logs[0] || ''}`;
      if (actionKey !== lastCbActionKey) {
        lastCbActionKey = actionKey;
        const img = $('cbActionGif');
        img.style.display = 'block';
        if (img.dataset.gif !== st.lastAction.gif) {
          img.src = st.lastAction.gif;
          img.dataset.gif = st.lastAction.gif;
        }
        $('cbActionTitle').textContent = `${st.lastAction.actor.name} ▶ 【${st.lastAction.skillName}】`;
        $('cbActionDesc').textContent = st.logs[0] || '';
        playCommandBattleFx(st.lastAction, st);
        if (st.lastAction.effects && st.lastAction.effects.length) {
          st.lastAction.effects.slice(0, 4).forEach((fx, i) => {
            spawnFloatText('cbFxLayer', fx.text, fx.kind, 25 + i * 18 + Math.random() * 8, 22 + Math.random() * 35);
          });
        }
      }
    }

    const cmdBar = $('cbCmdBar');
    const cmdActor = st.awaitingCommand ? st.allies.find(a => a.uid === st.activeUid) : null;
    const cmdKey = cmdActor
      ? `cmd|${cmdActor.uid}|${cmdActor.s2Cd}|${cmdActor.s3Cd}|${cmdActor.s3 || ''}`
      : `wait|${st.finished}|${st.auto}`;
    if (cmdKey !== lastCbCmdKey) {
      lastCbCmdKey = cmdKey;
      if (cmdActor) {
        const actor = cmdActor;
        const s2Cfg = window.SKILL_TYPES[actor.s2Type] || window.SKILL_TYPES.burst;
        const s3Cfg = actor.s3Type ? window.SKILL_TYPES[actor.s3Type] : null;
        cmdBar.innerHTML = `
        <button class="cmd-btn" data-cmd="1">
          <div class="ckey">指令 1 · 通常主武裝</div>
          <div class="cname">${actor.s1}</div>
          <div class="cdesc">單體 100% 傷害 · 無冷卻</div>
        </button>
        <button class="cmd-btn" data-cmd="2" ${actor.s2Cd > 0 ? 'disabled' : ''}>
          <div class="ckey">指令 2 · 固有必殺 ${actor.s2Cd > 0 ? `(冷卻 ${actor.s2Cd} 回合)` : '✅ 就緒'}</div>
          <div class="cname">${actor.s2}</div>
          <div class="cdesc">${s2Cfg.desc}</div>
        </button>
        <button class="cmd-btn" data-cmd="3" ${!actor.s3 || actor.s3Cd > 0 ? 'disabled' : ''}>
          <div class="ckey">指令 3 · 支援繼承技 ${!actor.s3 ? '(未裝載支援機)' : actor.s3Cd > 0 ? `(冷卻 ${actor.s3Cd} 回合)` : '✅ 就緒'}</div>
          <div class="cname">${actor.s3 || '未設定同屬性支援機'}</div>
          <div class="cdesc">${s3Cfg ? s3Cfg.desc : '於機體養成設定同屬性技能支援解鎖'}</div>
        </button>`;
        cmdBar.querySelectorAll('[data-cmd]').forEach(b => {
          b.onclick = () => window.CommandBattle.useCommand(Number(b.dataset.cmd));
        });
      } else {
        cmdBar.innerHTML = `<div class="tiny" style="grid-column:1/-1;text-align:center;padding:8px;color:var(--text-sub);font-weight:800">${st.finished ? '戰鬥結束' : st.auto ? '⚡ AUTO 自動指令戰鬥進行中…（點擊「AUTO：開」可切換手動下令）' : '⏳ ATB 行動條蓄力中…'}</div>`;
      }
    }

    const logHtml = st.logs.slice(0, 12).join('<br>');
    if (logHtml !== lastCbLogHtml) {
      lastCbLogHtml = logHtml;
      $('cbLog').innerHTML = logHtml;
    }
  }

  function challengeAreaBoss() {
    const w = getCurWorld();
    const a = getCurArea();
    const kills = S.areaKills[a.id] || 0;
    if (kills < a.killsReq) { toast('區域頭目討伐進度尚未集滿！'); return; }
    const bossU = window.UNITS[a.bossId];
    const enemies = [
      { unitId: a.bossId, power: a.recPower * 1.15, isBoss: true, name: `【區域頭目】${bossU.name}` },
      ...(a.minions || []).map(mid => ({ unitId: mid, power: a.recPower * 0.52, isBoss: false })),
    ];
    launchCommandBattle({
      title: `${a.name} — 頭目決戰`,
      bg: a.bg,
      mode: 'boss',
      enemies,
    }, () => {
      S.stats.bossWins = (S.stats.bossWins || 0) + 1;
      S.areaKills[a.id] = 0;
      const firstClear = !S.clearedAreas[a.id];
      S.clearedAreas[a.id] = true;
      // Unlock next area or Back World!
      if (S.areaIdx + 1 < w.areas.length) {
        S.unlockedArea[S.worldIdx] = Math.max(S.unlockedArea[S.worldIdx], S.areaIdx + 1);
      } else if (S.worldIdx + 1 < window.WORLDS.length) {
        S.unlockedWorld = Math.max(S.unlockedWorld, S.worldIdx + 1);
        if(S.unlockedArea[S.worldIdx+1]===undefined)S.unlockedArea[S.worldIdx+1]=0;
      }
      const reward = {
        gold: Math.round(a.goldBase * 18),
        dia: firstClear ? 220 : 45,
        ['mat' + a.matDrop]: 3,
        awakenStone: 2,
      };
      const txt = giveBundle(reward);
      const tab = window.Growth.createTablet(a.matDrop === 'N' ? 'R' : a.matDrop === 'UR' ? 'SSR' : a.matDrop, S);
      return (firstClear ? '🌟 初次壓制獎勵！解鎖下一區域！\n' : '') + txt + `、掉落石版【${tab.name}】`;
    });
  }

  // ==================== PAGE 2: UNITS & FULL MAMODAN GROWTH ====================
  function renderUnitsPage() {
    if (!S.owned[selUnitId]) selUnitId = Number(Object.keys(S.owned)[0]);
    renderHangarGrid();
    renderSelectedUnit();
  }

  function renderHangarGrid() {
    const attrF = $('hangarAttrFilter').value;
    const search = ($('hangarSearch').value || '').trim().toLowerCase();
    const sortBy = $('hangarSort').value;

    let ids = Object.keys(S.owned).map(Number);
    $('hangarCount').textContent = ids.length;

    ids = ids.filter(id => {
      const u = window.UNITS[id];
      if (attrF && !window.Growth.unitAttrs(id,S).includes(attrF)) return false;
      if (search && !(u.name.toLowerCase().includes(search) || u.code.toLowerCase().includes(search) || u.series.toLowerCase().includes(search))) return false;
      return true;
    });

    ids.sort((a, b) => {
      const ua = window.UNITS[a], ub = window.UNITS[b];
      const sa = window.Growth.calcUnitStats(a, S), sb = window.Growth.calcUnitStats(b, S);
      if (sortBy === 'rarity') return (window.RARITY_ORDER[sb.rarity] - window.RARITY_ORDER[sa.rarity]) || (sb.power - sa.power);
      if (sortBy === 'lv') return (sb.lv - sa.lv) || (sb.power - sa.power);
      if (sortBy === 'attr') return ua.attr.localeCompare(ub.attr) || (sb.power - sa.power);
      return sb.power - sa.power;
    });

    const grid = $('hangarGrid');
    grid.innerHTML = ids.map(id => {
      const u = window.UNITS[id];
      const st = window.Growth.calcUnitStats(id, S);
      const inSq = S.squad.includes(id);
      return `
        <div class="unit-card ${st.rarity} ${id === selUnitId ? 'selected' : ''}" data-uid="${id}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="badge ${st.rarity}" style="padding:1px 4px;font-size:9px">${st.rarity}</span>${window.LR_UNITS[id]&&!st.lr?'<span class="badge LR" style="padding:1px 4px;font-size:9px">可升LR</span>':''}
            <span style="font-size:11px">${st.attrs.map(a=>window.ATTRS[a].icon).join('')}</span>
          </div>
          <img src="${u.thumb}" loading="lazy" alt="${u.name}">
          <div class="u-name">${u.name}</div>
          <div class="u-sub">Lv.${st.lv}${st.evo ? '★' : ''} · ${inSq ? '🚀出擊' : fmt(st.power)}</div>
        </div>`;
    }).join('');

    grid.querySelectorAll('[data-uid]').forEach(el => {
      el.onclick = () => {
        selUnitId = Number(el.dataset.uid);
        renderUnitsPage();
      };
    });
  }

  function renderSelectedUnit() {
    const u = window.UNITS[selUnitId];
    const o = S.owned[selUnitId];
    if (!u || !o) return;
    const st = window.Growth.calcUnitStats(selUnitId, S);

    $('uDetailName').textContent = `${u.name}`;
    $('uDetailBadges').innerHTML = `
      <span class="badge ${st.rarity}">${st.rarity}</span>${window.LR_UNITS[selUnitId]&&!st.lr?'<span class="badge LR">可升LR（雙屬性：'+window.LR_UNITS[selUnitId].attrs.map(a=>window.ATTRS[a].name).join('＋')+'）</span>':''}
      ${st.attrs.map(a=>attrChipHtml(a)).join('')}
      <span class="badge">${window.ROLES[u.role].icon}${window.ROLES[u.role].name}</span>
      ${st.evo ? '<span class="badge evo">★已進化</span>' : ''}
    `;
    const detailGif = $('uDetailGif');
    if (detailGif.dataset.gif !== u.gif) {
      detailGif.src = u.gif;
      detailGif.dataset.gif = u.gif;
    }
    $('uDetailSeries').textContent = `${u.code} · ${u.series} · GIF: ${u.gifName}`;

    $('uStatGrid').innerHTML = `
      <div class="stat-cell"><div class="k">等級</div><div class="v">Lv.${st.lv}/${st.maxLv}</div></div>
      <div class="stat-cell"><div class="k">綜合戰力</div><div class="v gold">${fmt(st.power)}</div></div>
      <div class="stat-cell"><div class="k">能力+值</div><div class="v">+${st.plusTotal}/${st.plusCap}</div></div>
      <div class="stat-cell"><div class="k">HP</div><div class="v">${fmt(st.hp)}</div></div>
      <div class="stat-cell"><div class="k">攻擊力</div><div class="v">${fmt(st.atk)}</div></div>
      <div class="stat-cell"><div class="k">防禦 / 速度</div><div class="v">${fmt(st.def)} / ${st.spd}</div></div>
    `;

    $('btnDeployPatrol').textContent = `編入巡邏隊(第${selPatrolSlot + 1}格)`;
    $('btnDeployRaid').textContent = `編入Raid隊(第${selRaidSlot + 1}格)`; if($('btnDeployAbyss'))$('btnDeployAbyss').textContent=`編入深淵B隊(第${selAbyssSlot+1}格)`; if($('btnDeployAbyssA'))$('btnDeployAbyssA').textContent=`編入深淵A隊(第${selAbyssSlotA+1}格)`;

    document.querySelectorAll('#growthSubtabs button').forEach(b => b.classList.toggle('on', b.dataset.gt === growthTab));
    const body = $('growthTabBody');

    if (growthTab === 'basic') {
      const c1 = window.Growth.lvUpCost(o.lv);
      const canEvo = !o.evo && o.lv >= 50 && st.plusTotal >= 99;
      const pCost = window.Growth.plusCost(st.plusTotal);
      body.innerHTML = `
        <div class="item-row" style="margin-bottom:8px">
          <div class="info">
            <div class="title">⬆️ 等級強化（Lv.${o.lv} / ${st.maxLv}）</div>
            <div class="desc">下一級消耗 ${fmt(c1)} 金幣 · 升至滿等並 +99 即可進行「進化」</div>
          </div>
          <div style="display:flex;gap:5px">
            <button class="btn sm" id="gLv1" ${o.lv >= st.maxLv ? 'disabled' : ''}>+1</button>
            <button class="btn sm blue" id="gLv10" ${o.lv >= st.maxLv ? 'disabled' : ''}>+10</button>
            <button class="btn sm green" id="gLvMax" ${o.lv >= st.maxLv ? 'disabled' : ''}>MAX</button>
          </div>
        </div>

        <div class="sub-well">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:6px">
            <strong style="font-size:13px;color:var(--cobalt-deep)">⚡ 能力值 +強化（+${st.plusTotal} / +${st.plusCap} · 每次 ${fmt(pCost)} 金幣）</strong>
            <button class="btn xs ghost" id="gPlusAuto">✨ 依類型自動配點 (+10)</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:6px">
            ${['hp', 'atk', 'def', 'spd'].map(k => `
              <div style="display:flex;align-items:center;justify-content:space-between;background:#ffffff;padding:6px 8px;border-radius:3px 8px 3px 8px;border:1px solid var(--border-steel)">
                <span class="tiny" style="color:var(--text-main)"><b>${window.STAT_LABELS[k]}</b> +${o.plus[k] || 0}</span>
                <div style="display:flex;gap:4px">
                  <button class="btn xs" data-plus="${k}" data-amt="1">+1</button>
                  <button class="btn xs blue" data-plus="${k}" data-amt="10">+10</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        ${['R','SR','SSR'].includes(u.rarity)?`<div class="sub-well accent-blue"><strong style="font-size:13px;color:var(--cobalt)">🧴 ${u.rarity}屬性點潤滑油（持有 ${S.items['lube'+u.rarity]||0} 支 · 已用 ${st.lubTotal}/${window.LUBE_CAPS[u.rarity]}）</strong><div class="tiny">每支為指定能力 +1 潤滑點（效果等同 2 點能力值；${u.rarity} 額外上限共 +${window.LUBE_CAPS[u.rarity]}，唔佔 +99 上限；目標係追近 UR，但唔會超越 LR）。</div><div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">${['hp','atk','def','spd'].map(k=>`<button class="btn xs blue" data-lube="${k}" ${(S.items['lube'+u.rarity]||0)<1||st.lubTotal>=window.LUBE_CAPS[u.rarity]?'disabled':''}>${window.STAT_LABELS[k]} +1</button>`).join('')}</div></div>`:''}
        <div class="item-row" style="border-left-color:${o.evo ? '#10b981' : '#f59e0b'}">
          <div class="info">
            <div class="title">🌟 機體進化 ${o.evo ? '（已完成 ★）' : '（條件：Lv.50 且 能力+99，消耗 15,000 金幣）'}</div>
            <div class="desc">進化效果：全基礎能力 +28%、等級上限提升至 Lv.70、對有利屬性會心率 +30%、解鎖【${u.evoSkill}】，作為技能支援時可繼承 50% 能力+值！</div>
          </div>
          <button class="btn ${canEvo ? 'red' : 'ghost'} sm" id="gEvoBtn" ${!canEvo ? 'disabled' : ''}>${o.evo ? '★ 已進化' : '進化突破'}</button>
        </div>
        ${window.LR_UNITS[selUnitId] ? `<div class="item-row" style="margin-top:8px;border-left-color:#8b5cf6"><div class="info"><div class="title">🌈 LR 升格 ${o.lr?'（已升格 LR）':`（UR碎片 ${o.lrDupes||0}/${window.LR_FRAGMENT_COST}）`}</div><div class="desc">雙屬性：${window.LR_UNITS[selUnitId].attrs.map(a=>window.ATTRS[a].icon+window.ATTRS[a].name).join('＋')} · 全能力 +18%、等級上限 Lv.80、+強化上限 +20<br>LR隊長技：${u.lrLeaderText||''}<br>條件：已進化 ★ + 同機 UR 碎片 ${window.LR_FRAGMENT_COST} 塊（重覆抽中 UR 自動轉碎片）</div></div><button class="btn ${!o.lr&&o.evo&&(o.lrDupes||0)>=window.LR_FRAGMENT_COST?'red':'ghost'} sm" id="gLrBtn" ${o.lr||!o.evo||(o.lrDupes||0)<window.LR_FRAGMENT_COST?'disabled':''}>${o.lr?'🌈 LR':'升格 LR'}</button></div>` : ''}
      `;

      const doLvUp = count => {
        let done = 0;
        while (done < count && o.lv < st.maxLv) {
          const cost = window.Growth.lvUpCost(o.lv);
          if (S.gold < cost) break;
          S.gold -= cost;
          o.lv++;
          done++;
        }
        if (done === 0) toast('金幣不足或已達等級上限！');
        else { window.SFX.buff(); toast(`${u.name} 升至 Lv.${o.lv}！`); saveState(); renderUnitsPage(); renderHud(); }
      };
      $('gLv1').onclick = () => doLvUp(1);
      $('gLv10').onclick = () => doLvUp(10);
      $('gLvMax').onclick = () => doLvUp(70);

      body.querySelectorAll('[data-plus]').forEach(b => {
        b.onclick = () => {
          const k = b.dataset.plus, amt = Number(b.dataset.amt);
          let done = 0;
          while (done < amt && window.Growth.getPlusTotal(o) < window.Growth.getPlusCap(o)) {
            const cost = window.Growth.plusCost(window.Growth.getPlusTotal(o));
            if (S.gold < cost) break;
            S.gold -= cost;
            o.plus[k] = (o.plus[k] || 0) + 1;
            done++;
          }
          if (done === 0) toast('金幣不足或已達 +強化上限（可透過潛在解放提升上限）！');
          else { window.SFX.buff(); saveState(); renderUnitsPage(); renderHud(); }
        };
      });

      $('gPlusAuto').onclick = () => {
        const rec = window.ROLES[u.role].recPlus;
        const order = Object.keys(rec).sort((a, b) => rec[b] - rec[a]);
        let done = 0;
        for (let step = 0; step < 10; step++) {
          if (window.Growth.getPlusTotal(o) >= window.Growth.getPlusCap(o)) break;
          const cost = window.Growth.plusCost(window.Growth.getPlusTotal(o));
          if (S.gold < cost) break;
          // Pick stat furthest below recommended ratio
          const targetKey = order.find(k => (o.plus[k] || 0) < rec[k]) || order[0];
          S.gold -= cost;
          o.plus[targetKey] = (o.plus[targetKey] || 0) + 1;
          done++;
        }
        if (done === 0) toast('金幣不足或已達 +強化上限！');
        else { window.SFX.buff(); toast(`已依【${window.ROLES[u.role].name}】推薦配點 +${done}`); saveState(); renderUnitsPage(); renderHud(); }
      };

      body.querySelectorAll('[data-lube]').forEach(b=>{b.onclick=()=>{const key='lube'+u.rarity; if((S.items[key]||0)<1)return; if(Object.values(o.lub||{}).reduce((a,x)=>a+(x||0),0)>=window.LUBE_CAPS[u.rarity]){toast('潤滑油額外上限已滿');return;} S.items[key]--; o.lub[b.dataset.lube]=(o.lub[b.dataset.lube]||0)+1; window.SFX.buff(); toast(`🧴 ${window.STAT_LABELS[b.dataset.lube]} +1`); saveState(); renderUnitsPage(); renderHud();};});
      const lrBtn=$('gLrBtn'); if(lrBtn)lrBtn.onclick=()=>{ if(o.lr||!o.evo||(o.lrDupes||0)<window.LR_FRAGMENT_COST)return; o.lrDupes-=window.LR_FRAGMENT_COST; o.lr=true; window.SFX.win(); toast(`🌈 ${u.name} 升格 LR！雙屬性解鎖！`); saveState(); renderUnitsPage(); renderHud(); };
      $('gEvoBtn').onclick = () => {
        if (!canEvo) return;
        if (S.gold < 15000) { toast('進化需要 15,000 金幣！'); return; }
        S.gold -= 15000;
        o.evo = true;
        S.stats.evolved = (S.stats.evolved || 0) + 1;
        window.SFX.win();
        toast(`🌟 ${u.name} 進化成功！！解鎖【${u.evoSkill}】與有利屬性會心+30%！`);
        saveState(); renderUnitsPage(); renderHud();
      };
    } else if (growthTab === 'skill') {
      const s2Cfg = window.SKILL_TYPES[u.s2Type] || window.SKILL_TYPES.burst;
      const sameAttrUnits = Object.keys(S.owned).map(Number).filter(id => id !== selUnitId && window.Growth.unitAttrs(id,S).some(a=>window.Growth.unitAttrs(selUnitId,S).includes(a)));
      const curSup = o.supportId !== null ? window.UNITS[o.supportId] : null;
      const curSupO = o.supportId !== null ? S.owned[o.supportId] : null;
      const chipNeed = o.skillLv;

      body.innerHTML = `
        <div class="list-stack">
          <div class="item-row">
            <div class="info">
              <div class="title">👑 隊長技能：${(o.lr&&u.lrLeaderText)?u.lrLeaderText:u.leaderText}</div>
              <div class="desc">編入出擊小隊「第 1 格」時自動發動</div>
            </div>
          </div>
          <div class="item-row">
            <div class="info">
              <div class="title">⚔️ 技能 1：${u.s1}（無冷卻）</div>
              <div class="desc">單體 100% 屬性傷害，基礎倍率隨技能等級提升</div>
            </div>
          </div>
          <div class="item-row">
            <div class="info">
              <div class="title">💥 技能 2：${u.s2}（Lv.${o.skillLv}/5 · CD ${Math.max(1, s2Cfg.cd - (o.skillLv >= 5 ? 1 : 0))}回合）</div>
              <div class="desc">${s2Cfg.desc}（Lv.5 時冷卻 -1 回合！）</div>
            </div>
            <button class="btn sm" id="gSkillUpBtn" ${o.skillLv >= 5 ? 'disabled' : ''}>
              ${o.skillLv >= 5 ? 'MAX' : `強化 (晶片×${chipNeed})`}
            </button>
          </div>
          <div class="sub-well accent-blue" style="margin:0">
            <div style="font-size:13px;font-weight:900;color:var(--cobalt);margin-bottom:4px">🔗 技能支援／技能繼承（怪物地城＋核心系統！）</div>
            <div class="tiny" style="margin-bottom:8px;color:var(--text-sub)">
              可選擇任一台<b>同屬性（${st.attrs.map(a=>window.ATTRS[a].icon+window.ATTRS[a].name).join('／')}）</b>機體作為支援機！<br>
              ① 主機體在指令戰鬥中獲得支援機的「第 2 技能」作為<b>第 3 指令技</b>！<br>
              ② 若支援機<b>已進化 ★</b>，主機體額外繼承支援機 <b>50% 的能力+值</b>！
            </div>
            <select id="gSupportSel" style="margin-bottom:8px">
              <option value="">— 未裝備支援機 —</option>
              ${sameAttrUnits.map(sid => {
                const su = window.UNITS[sid];
                const so = S.owned[sid];
                return `<option value="${sid}" ${o.supportId === sid ? 'selected' : ''}>${su.name}（${su.s2} · ${so.evo ? '★已進化+值繼承!' : '未進化'}）</option>`;
              }).join('')}
            </select>
            ${curSup ? `<div class="tiny" style="color:#047857;font-weight:800">目前支援中：<b>${curSup.name}</b> ▶ 第 3 技能【${curSup.s2}】${curSupO && curSupO.evo ? '（★ 已觸發 50% 能力+值繼承！）' : ''}</div>` : ''}
          </div>
          <div class="tiny">持有技能強化晶片：<b class="gold-txt">${S.items.skillChip || 0}</b>（異界覺醒宙域／試煉塔掉落）</div>
        </div>
      `;

      $('gSkillUpBtn').onclick = () => {
        if (o.skillLv >= 5) return;
        if ((S.items.skillChip || 0) < chipNeed) { toast(`技能晶片不足（需要 ${chipNeed} 個）`); return; }
        S.items.skillChip -= chipNeed;
        o.skillLv++;
        window.SFX.buff();
        toast(`💥 ${u.name} 技能升至 Lv.${o.skillLv}${o.skillLv === 5 ? '（冷卻 -1 回合！）' : ''}！`);
        saveState(); renderUnitsPage(); renderHud();
      };
      $('gSupportSel').onchange = e => {
        o.supportId = e.target.value === '' ? null : Number(e.target.value);
        window.SFX.buff();
        toast(o.supportId !== null ? `🔗 已裝載支援機【${window.UNITS[o.supportId].name}】！` : '已解除技能支援');
        saveState(); renderUnitsPage(); renderHud();
      };
    } else if (growthTab === 'pot') {
      const awkPassive = window.AWAKEN_PASSIVES[u.role];
      const awkNeed = (o.awaken + 1) * 5;
      body.innerHTML = `
        <div class="list-stack">
          <div class="item-row">
            <div class="info">
              <div class="title">💎 潛在解放（目前 ${o.pot} / 5 階段）</div>
              <div class="desc">每階段全能力 <b>+6%</b>（最高 +30%）、會心傷害 +4%、能力值+強化上限 <b>+10</b>（最高 +149）！</div>
              <div class="tiny" style="margin-top:4px">持有${u.rarity==='UR'?'UR碎片':'重複碎片'}：<b class="gold-txt">${u.rarity==='UR'?(o.lrDupes||0):(o.dupes||0)}</b> · 星塵：<b class="gold-txt">${S.items.stardust||0}</b> · 萬能潛能核心：<b class="gold-txt">${S.items.potCore || 0}</b></div>
            </div>
            <div style="display:flex;gap:5px">
              <button class="btn sm" id="gPotDupe" ${o.pot >= 5 || (o.dupes || 0) < 1 ? 'disabled' : ''}>用碎片解放</button>
              <button class="btn sm blue" id="gPotCore" ${o.pot >= 5 || (S.items.potCore || 0) < 1 ? 'disabled' : ''}>用核心解放</button>
              ${u.rarity!=='UR'?`<button class="btn sm green" id="gToStardust" ${(o.dupes||0)<1?'disabled':''}>重覆碎片轉星塵（每塊 +${window.STARDUST_RATES[u.rarity]||0}）</button>`:''}
            </div>
          </div>

          <div class="item-row">
            <div class="info">
              <div class="title">✨ 異界覺醒（目前 ${o.awaken} / 3 階段）</div>
              <div class="desc">每階段全能力 +5%、速度 +3。覺醒 Lv.1 解鎖被動【<b>${awkPassive.name}</b>】：${awkPassive.desc}</div>
              <div class="tiny" style="margin-top:4px">持有覺醒石：<b class="gold-txt">${S.items.awakenStone || 0}</b>（下一階需 ${awkNeed} 個）</div>
            </div>
            <button class="btn sm green" id="gAwakenBtn" ${o.awaken >= 3 ? 'disabled' : ''}>${o.awaken >= 3 ? 'MAX' : `覺醒 (石×${awkNeed})`}</button>
          </div>
        </div>
      `;
      const sdBtn=$('gToStardust'); if(sdBtn)sdBtn.onclick=()=>{ const n=o.dupes||0; if(n<1)return; const gain=n*(window.STARDUST_RATES[u.rarity]||0); o.dupes=0; S.items.stardust=(S.items.stardust||0)+gain; window.SFX.win(); toast(`✨ ${n} 塊重覆碎片轉化為 ${gain} 星塵`); saveState(); renderUnitsPage(); renderHud(); };
      $('gPotDupe').onclick = () => {
        const have=u.rarity==='UR'?(o.lrDupes||0):(o.dupes||0);
        if (o.pot >= 5 || have < 1) return;
        if(u.rarity==='UR')o.lrDupes--; else o.dupes--; o.pot++;
        window.SFX.win();
        toast(`💎 潛在解放 ${o.pot}/5！全能力 +6% & 能力上限 +10！`);
        saveState(); renderUnitsPage(); renderHud();
      };
      $('gPotCore').onclick = () => {
        if (o.pot >= 5 || (S.items.potCore || 0) < 1) return;
        S.items.potCore--; o.pot++;
        window.SFX.win();
        toast(`💎 使用萬能核心潛在解放 ${o.pot}/5！`);
        saveState(); renderUnitsPage(); renderHud();
      };
      $('gAwakenBtn').onclick = () => {
        if (o.awaken >= 3) return;
        if ((S.items.awakenStone || 0) < awkNeed) { toast(`覺醒石不足（需要 ${awkNeed} 個，請挑戰「異界覺醒宙域」）`); return; }
        S.items.awakenStone -= awkNeed;
        o.awaken++;
        window.SFX.win();
        toast(`✨ ${u.name} 覺醒 Lv.${o.awaken} 達成！`);
        saveState(); renderUnitsPage(); renderHud();
      };
    } else if (growthTab === 'gear') {
      const lubTot=Object.values(o.lub||{}).reduce((a,x)=>a+(x||0),0); const lubNeed=window.LUBE_CAPS[u.rarity]?Math.ceil(window.LUBE_CAPS[u.rarity]*0.75):0; const canLRGear=(u.rarity==='UR'||o.lr||(o.evo&&lubTot>=lubNeed)); const weapons = S.equips.filter(e => (canLRGear||e.rarity!=='LR') && e.slot === 'weapon' && (e.equippedBy === null || e.equippedBy === selUnitId));
      const armors  = S.equips.filter(e => (canLRGear||e.rarity!=='LR') && e.slot === 'armor'  && (e.equippedBy === null || e.equippedBy === selUnitId));
      const freeTabs = slotIdx => S.tablets.filter(t => (canLRGear||t.rarity!=='LR') && ( t.equippedBy === null || (t.equippedBy === selUnitId && o.tablets[slotIdx] === t.id)));

      const eqLabel = eq => {
        const st = window.Growth.getEquipStats(eq, selUnitId);
        const ex = eq.exclusiveUnitId === selUnitId ? '★專用 ' : '';
        return `${ex}${eq.icon}${eq.name} +${eq.lv}${eq.temper ? `[鍛${eq.temper}]` : ''} (${window.STAT_LABELS[eq.mainStat]}+${st[eq.mainStat]})`;
      };

      body.innerHTML = `
        <div class="list-stack">
          <div class="item-row">
            <div class="info">
              <div class="title">⚔️ 主武裝裝備（光束軍刀／步槍／斧）</div>${canLRGear?'<div class="desc" style="color:#7c3aed;font-weight:800">🌈 LR裝備／石板已解鎖</div>':`<div class="desc">LR裝備／石板未解鎖：需進化＋潤滑點 ${lubTot}/${lubNeed}（上限75%）</div>`}
              <select id="gWeaponSel" style="margin-top:5px">
                <option value="">— 未裝備武器 —</option>
                ${weapons.map(e => `<option value="${e.id}" ${o.weaponId === e.id ? 'selected' : ''}>${eqLabel(e)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="item-row">
            <div class="info">
              <div class="title">🛡️ 防禦／推進裝備（推進器／I力場盾／裝甲）</div>
              <select id="gArmorSel" style="margin-top:5px">
                <option value="">— 未裝備防具 —</option>
                ${armors.map(e => `<option value="${e.id}" ${o.armorId === e.id ? 'selected' : ''}>${eqLabel(e)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="sub-well" style="margin:0">
            <div style="font-size:13px;font-weight:900;color:var(--cobalt-deep);margin-bottom:6px">💠 核心石版鑲嵌（最多 3 格 · 魔王石版殿堂掉落）</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
              ${[0, 1, 2].map(si => `
                <select data-tabslot="${si}">
                  <option value="">石版格 ${si + 1}</option>
                  ${freeTabs(si).map(t => `<option value="${t.id}" ${o.tablets[si] === t.id ? 'selected' : ''}>${t.icon}${t.name} (${window.STAT_LABELS[t.stat]}+${t.val})</option>`).join('')}
                </select>
              `).join('')}
            </div>
          </div>
          <div class="item-row"><div class="info"><div class="title">🧩 屬性輔助零件（只限 UR／LR）</div>
          ${(u.rarity==='UR'||o.lr)?`<select id="gAuxSel" style="margin-top:5px"><option value="">— 未裝備輔助零件 —</option>${(S.auxParts||[]).filter(x=>x.equippedBy===null||x.equippedBy===selUnitId).map(x=>`<option value="${x.id}" ${o.auxId===x.id?'selected':''}>${x.icon}${x.name} (${window.STAT_LABELS[x.stat]}+${x.val}${st.attrs.includes(x.attr)?'，同屬×1.5':''})</option>`).join('')}</select>`:'<div class="desc">此機體未達 UR／LR，不能裝備輔助零件。</div>'}
          </div></div>
          <button class="btn sm ghost" id="gGoForge">⚒️ 前往「鍛造商店」打造／強化裝備</button>
        </div>
      `;

      const equipSlot = (slotProp, newEqId) => {
        const oldId = o[slotProp];
        if (oldId) {
          const oldEq = S.equips.find(e => e.id === oldId);
          if (oldEq) oldEq.equippedBy = null;
        }
        o[slotProp] = newEqId || null;
        if (newEqId) {
          const ne = S.equips.find(e => e.id === newEqId);
          if (ne) ne.equippedBy = selUnitId;
        }
        window.SFX.buff();
        saveState(); renderUnitsPage(); renderHud();
      };
      $('gWeaponSel').onchange = e => equipSlot('weaponId', e.target.value);
      $('gArmorSel').onchange  = e => equipSlot('armorId', e.target.value);
      body.querySelectorAll('[data-tabslot]').forEach(sel => {
        sel.onchange = () => {
          const si = Number(sel.dataset.tabslot);
          const oldTid = o.tablets[si];
          if (oldTid) {
            const ot = S.tablets.find(t => t.id === oldTid);
            if (ot) ot.equippedBy = null;
          }
          const ntid = sel.value || null;
          o.tablets[si] = ntid;
          if (ntid) {
            const nt = S.tablets.find(t => t.id === ntid);
            if (nt) nt.equippedBy = selUnitId;
          }
          window.SFX.buff();
          saveState(); renderUnitsPage(); renderHud();
        };
      });
      const auxSel=$('gAuxSel'); if(auxSel)auxSel.onchange=()=>{ const old=(S.auxParts||[]).find(x=>x.id===o.auxId); if(old)old.equippedBy=null; o.auxId=auxSel.value||null; const np=(S.auxParts||[]).find(x=>x.id===o.auxId); if(np)np.equippedBy=selUnitId; window.SFX.buff(); saveState(); renderUnitsPage(); renderHud(); };
      $('gGoForge').onclick = () => switchPage('p-forge');
    }
  }

  // ==================== PAGE 3: DUNGEONS, TOWER, ARENA, CO-OP RAID ====================
  function generateArenaRivals() {
    const squadPow = Math.max(1500, window.Growth.calcSquadPower(S.squad, S));
    const names = ['白狼・松永真', '紅彗星特遣隊', '奧古突擊中隊', 'ZAFT紅衣精銳', '天人武力介入組', '新人類實驗部隊', '月球親衛隊'];
    arenaRivals = [0.78, 1.0, 1.25].map((mult, idx) => {
      const pool = window.UNITS.filter(u => !u.isCard);
      const team = [];
      for (let k = 0; k < arenaMode; k++) {
        team.push(pool[Math.floor(Math.random() * pool.length)].id);
      }
      const diff=window.ARENA_DIFFS.find(d=>d.id===arenaDiff)||window.ARENA_DIFFS[0]; const p = Math.round(squadPow * mult * diff.mult * (arenaMode / 5));
      return {
        name: names[Math.floor(Math.random() * names.length)] + ` #${Math.floor(100 + Math.random() * 899)}`,
        tierLbl: idx === 0 ? '🟢 穩健對手' : idx === 1 ? '🟡 同級勁敵' : '🔴 高額懸賞',
        ptsGain: Math.round((idx === 0 ? 22 : idx === 1 ? 38 : 60)*diff.pts),
        medalBonus: (idx === 0 ? 1.0 : idx === 1 ? 1.35 : 1.85)*diff.medal,
        power: p,
        team,
      };
    });
  }

  function getCurLeague() {
    let lg = window.ARENA_LEAGUES[0];
    window.ARENA_LEAGUES.forEach(l => { if (S.arenaPts >= l.minPts) lg = l; });
    return lg;
  }

  function renderDungeonPage() {
    document.querySelectorAll('#dungeonSubtabs button').forEach(b => b.classList.toggle('on', b.dataset.dt === dungeonTab));
    const body = $('dungeonBody');

    if (dungeonTab === 'special') {
      body.innerHTML = window.SPECIAL_DUNGEONS.map(d => `
        <div class="panel">
          <div class="panel-head">
            <h3>${d.name}</h3>
            <span class="badge">體力 -${d.stamina}</span>
          </div>
          <div class="muted" style="margin-bottom:10px">${d.desc}</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px">
            ${d.tiers.map((t, ti) => {
              const bu = window.UNITS[t.bossId];
              return `
                <div class="item-row" style="flex-direction:column;align-items:stretch">
                  <div style="display:flex;align-items:center;gap:8px">
                    <img src="${bu.thumb}" style="width:48px;height:48px;object-fit:contain">
                    <div class="info">
                      <div class="title">${t.name}</div>
                      <div class="desc">BOSS：${bu.name} · 建議戰力 ${fmt(t.power)}</div>
                    </div>
                  </div>
                  <button class="btn sm blue" data-sd="${d.id}" data-ti="${ti}">⚔️ 指令挑戰 (-${d.stamina}體力)</button>
                </div>`;
            }).join('')}
          </div>
        </div>
      `).join('');

      body.querySelectorAll('[data-sd]').forEach(b => {
        b.onclick = () => {
          const d = window.SPECIAL_DUNGEONS.find(x => x.id === b.dataset.sd);
          const t = d.tiers[Number(b.dataset.ti)];
          if (S.stamina < d.stamina) { toast(`體力不足（需要 ${d.stamina}，可點右上⚡補體）`); return; }
          S.stamina -= d.stamina;
          saveState(); renderHud();
          const enemies = [
            { unitId: t.bossId, power: t.power * 1.1, isBoss: true },
            ...t.minions.map(mid => ({ unitId: mid, power: t.power * 0.48, isBoss: false })),
          ];
          launchCommandBattle({ title: `${d.name} — ${t.name}`, bg: d.bg, mode: 'special', enemies }, () => {
            S.stats.bossWins = (S.stats.bossWins || 0) + 1;
            let txt = giveBundle(t.rewards);
            if (t.tabletRarity) {
              const tb = window.Growth.createTablet(t.tabletRarity, S);
              txt += `、掉落石版【${tb.name}】(${window.STAT_LABELS[tb.stat]}+${tb.val})`;
            }
            if(t.auxAttr){ const rar=(t.auxLRChance&&Math.random()<t.auxLRChance)?'LR':(t.auxRarity||'UR'); const part=window.Growth.createAuxPart(t.auxAttr,rar,S); txt+=`、掉落輔助零件【${part.name}】(${window.STAT_LABELS[part.stat]}+${part.val}，只限UR/LR)`; }
            return txt;
          });
        };
      });
    } else if (dungeonTab === 'tower') {
      const fl = S.towerFloor || 1;
      const bossPool = window.UNITS.filter(u => u.rarity === 'UR' || u.rarity === 'SSR');
      const bu = bossPool[(fl * 7) % bossPool.length];
      const m1 = window.UNITS[(fl * 13) % window.UNITS.length];
      const m2 = window.UNITS[(fl * 29) % window.UNITS.length];
      const floorPow = fl<=50?Math.round(1800*Math.pow(1.24,fl-1)):Math.round(1800*Math.pow(1.24,49)*Math.pow(1.14,fl-50));
      const isMilestone = fl % 5 === 0;

      body.innerHTML = `
        <div class="hero-strip" style="background-image:url('assets/img/bg_trial_tower.webp');min-height:150px">
          <div class="hero-content">
            <div>
              <h2>🗼 高達試煉巨塔 — 第 ${fl} / 100 層</h2>
              <p>每層免費無限挑戰！每 5 層必得大量鑽石、專用化刻印石與技能晶片，第 15/30/50/75/100 層加贈 UR 確定召喚券，51層起難度大幅提升！</p>
            </div>
            <span class="badge UR" style="font-size:14px;padding:6px 12px">目前進度：${fl}F</span>
          </div>
        </div>
        <div class="panel">
          <div class="panel-head">
            <h3>第 ${fl} 層守關強敵${isMilestone ? ' 🌟 里程碑層！' : ''}</h3>
            <span class="tiny">建議戰力：<b class="gold-txt">${fmt(floorPow)}</b></span>
          </div>
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px">
            <img src="${bu.gif}" style="width:165px;height:112px;object-fit:contain;background:var(--surface-portrait);border-radius:4px 10px 4px 10px;border:1.5px solid var(--border-blue)">
            <div style="flex:1;min-width:180px">
              <div style="font-size:15.5px;font-weight:900;color:var(--cobalt-deep)">${bu.name} ${attrChipHtml(bu.attr)}</div>
              <div class="muted" style="margin:4px 0">護衛機體：${m1.name}、${m2.name}</div>
              <div class="tiny" style="color:#047857;font-weight:800">通關獎勵：💎 ${isMilestone ? 300 : 80} 鑽石 + ${fmt(1500 * fl)} 金幣 + ${isMilestone ? '刻印石×2 + 技能晶片×2' : '覺醒石×2'}${fl % 15 === 0 ? ' + 🌟UR確定券×1' : ''}</div>
            </div>
          </div>
          <button class="btn boss-go block" id="btnStartTower" ${fl > 100 ? 'disabled' : ''}>${fl > 100 ? '🏆 全 100 層完全制霸！' : `⚔️ 挑戰試煉塔第 ${fl} 層（不消耗體力）`}</button>
        </div>
      `;

      $('btnStartTower').onclick = () => {
        const enemies = [
          { unitId: bu.id, power: floorPow * 1.1, isBoss: true },
          { unitId: m1.id, power: floorPow * 0.45, isBoss: false },
          { unitId: m2.id, power: floorPow * 0.45, isBoss: false },
        ];
        launchCommandBattle({ title: `高達試煉巨塔 第 ${fl} 層`, bg: 'assets/img/bg_trial_tower.webp', mode: 'tower', enemies }, () => {
          S.towerFloor++;
          S.stats.bossWins = (S.stats.bossWins || 0) + 1;
          const rw = {
            dia: isMilestone ? 300 : 80,
            gold: 1500 * fl,
            engraveStone: isMilestone ? 2 : 0,
            skillChip: isMilestone ? 2 : 0,
            awakenStone: isMilestone ? 0 : 2,
            urTicket: (fl % 15 === 0 || fl === 50 || fl===75 || fl===100) ? 1 : 0,
          };
          return `🎉 突破第 ${fl} 層！` + giveBundle(rw);
        });
      };
    } else if (dungeonTab === 'arena') {
      if (arenaRivals.length === 0) generateArenaRivals();
      const lg = getCurLeague();
      const today = new Date().toDateString();
      const canDaily = S.arenaDailyDate !== today;

      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <h3>🏆 MS 競技場（目前段位：<span style="color:${lg.color}">${lg.name}</span> · ${S.arenaPts} 分）</h3>
            <button class="btn xs green" id="btnArenaDaily" ${!canDaily ? 'disabled' : ''}>${canDaily ? `領取段位日獎 (+${lg.diaDaily}鑽)` : '今日段位獎勵已領'}</button>
          </div>
          <div class="btn-row" style="margin-bottom:10px">
            <button class="btn sm ${arenaMode === 1 ? '' : 'ghost'}" data-am="1">1 vs 1 單挑決鬥</button>
            <button class="btn sm ${arenaMode === 3 ? '' : 'ghost'}" data-am="3">3 vs 3 小隊競技</button>
            <button class="btn sm ${arenaMode === 5 ? '' : 'ghost'}" data-am="5">5 vs 5 全面會戰</button>
            <button class="btn sm blue" id="btnRefreshRivals">🔄 刷新對手</button>
          </div>
          <div class="btn-row" style="margin-bottom:10px">${window.ARENA_DIFFS.map(d=>`<button class="btn sm ${arenaDiff===d.id?'red':'ghost'}" data-ad="${d.id}">${d.name}（${d.desc}）</button>`).join('')}</div>
          <div class="list-stack">
            ${arenaRivals.map((rv, i) => `
              <div class="item-row">
                <div class="info">
                  <div class="title">${rv.tierLbl} · ${rv.name}（戰力 ${fmt(rv.power)}）</div>
                  <div style="display:flex;gap:5px;margin-top:5px;flex-wrap:wrap">
                    ${rv.team.map(id => `<img src="${window.UNITS[id].thumb}" title="${window.UNITS[id].name}" style="width:38px;height:38px;object-fit:contain;background:var(--surface-portrait);border-radius:4px;border:1px solid var(--border-steel);padding:1px">`).join('')}
                  </div>
                </div>
                <button class="btn sm red" data-rival="${i}">⚔️ 開戰 (+${Math.round(lg.medalWin * rv.medalBonus)}勳章)</button>
              </div>
            `).join('')}
          </div>
          <div class="tiny" style="margin-top:8px">競技場採「${arenaMode}v${arenaMode}」規則，自動派出您巡邏小隊前 ${arenaMode} 台機體參戰！贏取「競技場勳章」可於商店兌換 UR 素材核心與 UR 確定券。</div>
        </div>
      `;

      body.querySelectorAll('[data-am]').forEach(b => {
        b.onclick = () => { arenaMode = Number(b.dataset.am); generateArenaRivals(); renderDungeonPage(); };
      });
      $('btnRefreshRivals').onclick = () => { generateArenaRivals(); renderDungeonPage(); };
      body.querySelectorAll('[data-ad]').forEach(b=>{b.onclick=()=>{arenaDiff=b.dataset.ad;generateArenaRivals();renderDungeonPage();};});
      $('btnArenaDaily').onclick = () => {
        S.arenaDailyDate = today;
        S.dia += lg.diaDaily;
        window.SFX.win();
        toast(`🏆 領取【${lg.name}】每日獎勵 +${lg.diaDaily} 鑽石！`);
        saveState(); renderHud(); renderDungeonPage();
      };
      body.querySelectorAll('[data-rival]').forEach(b => {
        b.onclick = () => {
          const rv = arenaRivals[Number(b.dataset.rival)];
          const mySquad = S.squad.filter(id => id !== null && S.owned[id]).slice(0, arenaMode);
          if (mySquad.length === 0) { toast('巡邏小隊為空，請先編入機體！'); return; }
          const enemies = rv.team.map(uid => ({ unitId: uid, power: rv.power / rv.team.length * 1.1, isBoss: false }));
          launchCommandBattle({
            title: `MS 競技場 ${arenaMode}v${arenaMode} vs ${rv.name}`,
            bg: 'assets/img/bg_trial_tower.webp',
            mode: 'arena',
            squadIds: mySquad,
            enemies,
          }, () => {
            S.arenaPts += rv.ptsGain;
            S.stats.arenaWins = (S.stats.arenaWins || 0) + 1;
            const med = Math.round(lg.medalWin * rv.medalBonus);
            const txt = giveBundle({ medal: med, gold: 1800, dia: 15 });
            generateArenaRivals();
            return `🏆 競技場勝利！積分 +${rv.ptsGain}（總分 ${S.arenaPts}）· ${txt}`;
          });
        };
      });

    } else if (dungeonTab === 'abyss') {
      if(!S.abyssAttrs||!S.abyssAttrs.length){ const pool=[...window.ABYSS_ATTRS].sort(()=>Math.random()-0.5); S.abyssAttrs=pool.slice(0,1+Math.floor(Math.random()*3)); }
      const fl=S.abyssFloor||1; const pow=Math.round(700000*Math.pow(1.175,fl-1));
      const bossPool=window.UNITS.filter(u=>u.rarity==='UR');
      const bu=bossPool[(fl*11)%bossPool.length];
      const valid=id=>id!==null&&S.owned[id]&&window.Growth.unitAttrs(id,S).some(a=>S.abyssAttrs.includes(a));
      if(!Array.isArray(S.abyssSquadA))S.abyssSquadA=[...(S.squad||[])]; while(S.abyssSquadA.length<5)S.abyssSquadA.push(null); if(!Array.isArray(S.abyssSquad))S.abyssSquad=[null,null,null,null,null]; const teamA=S.abyssSquadA.filter(valid), teamB=S.abyssSquad.filter(valid);
      body.innerHTML=`<div class="panel"><div class="panel-head"><h3>🌌 深淵模式 — 第 ${fl} 層</h3><span class="badge UR">建議總戰力 ${fmt(pow)}</span></div>
      <div class="muted">雙小隊挑戰：深淵A隊＋深淵B隊共 10 台同時出戰，兩隊都係獨立編隊（唔跟巡邏隊），兩隊隊長技同時生效。本層隨機指定屬性：<b>${S.abyssAttrs.map(a=>window.ATTRS[a].icon+window.ATTRS[a].name).join('／')}</b>，只有符合任一指定屬性的機體可出戰（LR 雙屬性任一符合即可）。</div>
      <div style="display:flex;gap:12px;align-items:center;margin:10px 0"><img src="${bu.gif}" style="width:155px;height:106px;object-fit:contain;background:var(--surface-portrait);border-radius:4px 10px 4px 10px;border:1.5px solid var(--border-blue)"><div><b style="color:var(--cobalt-deep);font-size:14px">深淵守關：${bu.name}</b><div class="tiny">通關獎勵：鑽石 ${250+fl*40}、金幣 ${fmt(80000*fl)}、UR素材核心×${2+Math.floor(fl/3)}，每5層掉落 UR/LR 輔助零件</div><div class="tiny">目前可出戰：A隊 ${teamA.length}/5 · B隊 ${teamB.length}/5</div></div></div>
      <div class="tiny" style="margin-bottom:5px"><b>A隊編隊（獨立編隊，點格位後到機體養成點「編入深淵A隊」）</b></div><div class="squad-grid" id="abyssSquadGridA"></div>
      <div class="tiny" style="margin:8px 0 5px"><b>B隊編隊（獨立編隊，點格位後到機體養成點「編入深淵B隊」）</b></div><div class="squad-grid" id="abyssSquadGrid"></div>
      <div class="btn-row" style="margin-top:10px"><button class="btn sm blue" id="btnAbyssAutoA">✨ 依指定屬性自動編A隊</button><button class="btn sm blue" id="btnAbyssAuto">✨ 依指定屬性自動編B隊</button><button class="btn sm ghost" id="btnAbyssReroll">🎲 重抽本層屬性（100鑽）</button></div>
      <button class="btn boss-go block" id="btnStartAbyss" style="margin-top:10px">🌌 雙小隊挑戰深淵第 ${fl} 層（體力 -15）</button></div>`;
      renderSquadSlots('abyssSquadGridA',S.abyssSquadA,selAbyssSlotA,idx=>{selAbyssSlotA=idx;renderDungeonPage();},idx=>{S.abyssSquadA[idx]=null;saveState();renderDungeonPage();});
      renderSquadSlots('abyssSquadGrid',S.abyssSquad,selAbyssSlot,idx=>{selAbyssSlot=idx;renderDungeonPage();},idx=>{S.abyssSquad[idx]=null;saveState();renderDungeonPage();});
      const abyssAuto=(other)=>{ const cand=Object.keys(S.owned).map(Number).filter(id=>valid(id)&&!other.includes(id)).sort((a,b)=>window.Growth.calcUnitStats(b,S).power-window.Growth.calcUnitStats(a,S).power).slice(0,5); while(cand.length<5)cand.push(null); return cand; };
      $('btnAbyssAutoA').onclick=()=>{ S.abyssSquadA=abyssAuto(S.abyssSquad); saveState(); renderDungeonPage(); toast('已自動編入符合屬性的最強 A 隊'); };
      $('btnAbyssAuto').onclick=()=>{ S.abyssSquad=abyssAuto(S.abyssSquadA); saveState(); renderDungeonPage(); toast('已自動編入符合屬性的最強 B 隊'); };
      $('btnAbyssReroll').onclick=()=>{ if(S.dia<100){toast('鑽石不足');return;} S.dia-=100; S.abyssAttrs=null; saveState(); renderHud(); renderDungeonPage(); };
      $('btnStartAbyss').onclick=()=>{ if(S.stamina<15){toast('體力不足（需要15）');return;} if(teamA.length<1||teamB.length<1){toast('A隊與B隊都至少要有1台符合指定屬性的機體');return;} S.stamina-=15; saveState(); renderHud();
        const enemies=[{unitId:bu.id,power:pow*0.42,isBoss:true,name:`【深淵守關】${bu.name}`},...[0,1,2,3].map(i=>({unitId:bossPool[(fl*7+i*13)%bossPool.length].id,power:pow*0.16,isBoss:false}))];
        launchCommandBattle({title:`深淵模式 第 ${fl} 層（${S.abyssAttrs.map(a=>window.ATTRS[a].name).join('/')}）`,bg:'assets/img/bg_cyber_rift.webp',mode:'abyss',squadIds:[...teamA,...teamB],leaderIds:[teamA[0],teamB[0]],enemies},()=>{ S.abyssFloor++; S.abyssAttrs=null; S.stats.bossWins=(S.stats.bossWins||0)+1; let txt=giveBundle({dia:250+fl*40,gold:80000*fl,matUR:2+Math.floor(fl/3)}); if(fl%5===0){const part=window.Growth.createAuxPart('random',fl>=20?'LR':'UR',S); txt+=`、掉落輔助零件【${part.name}】`;} return `🌌 深淵第 ${fl} 層突破！`+txt; });
      };
    } else if (dungeonTab === 'raid') {
      const rb = window.RAID_BOSSES[S.raidIdx] || window.RAID_BOSSES[0];
      const bu = window.UNITS[rb.unitId];
      if (!S.raidHp || S.raidHp > rb.hp) S.raidHp = rb.hp;
      const pct = Math.max(0, S.raidHp / rb.hp * 100);
      const raidPow = window.Growth.calcSquadPower(S.raidSquad, S);

      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <h3>🤝 5人協力討伐 Raid（你 + 4 名王牌協力機師）</h3>
            <span class="badge UR">Raid 隊戰力 ${fmt(raidPow)}</span>
          </div>
          <div class="btn-row" style="margin-bottom:10px">
            ${window.RAID_BOSSES.map((b, i) => `
              <button class="btn xs ${i === S.raidIdx ? '' : 'ghost'}" data-rbi="${i}">${b.name.split('・')[0]}</button>
            `).join('')}
          </div>
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:url('assets/img/bg_cyber_rift.webp') center/cover;padding:14px;border-radius:12px;border:1px solid var(--border-hi)">
            <img src="${bu.gif}" style="width:190px;height:130px;object-fit:contain;filter:drop-shadow(0 6px 16px #000)">
            <div style="flex:1;min-width:210px;background:rgba(9,14,22,.82);padding:10px;border-radius:10px">
              <div style="font-size:15px;font-weight:900;color:#ffd859">${rb.name}</div>
              <div class="tiny" style="margin:4px 0">共享討伐血量：<b>${fmt(S.raidHp)} / ${fmt(rb.hp)}</b></div>
              <div class="bar"><div class="bar-fill enemy" style="width:${pct}%"></div></div>
              <div class="tiny" style="margin-top:6px;color:#34d399">討伐報酬：${fmt(rb.rewardGold)}金幣 + ${rb.rewardDia}鑽 + ${rb.matQty}×${rb.rewardMat.replace('mat', '')}素材核心</div>
              <button class="btn red block" id="btnRaidStrike" style="margin-top:8px">🔥 5人協力齊射攻擊！（體力 -5）</button>
            </div>
          </div>
          <div style="margin-top:10px">
            <div class="tiny" style="margin-bottom:5px"><b>獨立 Raid 編隊（5 機）</b> — 點選格位再到「機體養成」點「編入Raid隊」：</div>
            <div class="squad-grid" id="raidSquadGrid"></div>
          </div>
          <div class="log-box" id="raidLogBox" style="margin-top:8px">選擇目標並發動 5 人協力攻擊！</div>
        </div>
      `;

      renderSquadSlots('raidSquadGrid', S.raidSquad, selRaidSlot,
        idx => { selRaidSlot = idx; renderDungeonPage(); },
        idx => { S.raidSquad[idx] = null; saveState(); renderDungeonPage(); }
      );

      body.querySelectorAll('[data-rbi]').forEach(b => {
        b.onclick = () => {
          S.raidIdx = Number(b.dataset.rbi);
          S.raidHp = window.RAID_BOSSES[S.raidIdx].hp;
          saveState(); renderDungeonPage();
        };
      });

      $('btnRaidStrike').onclick = () => {
        if (!S.raidSquad.some(id => id !== null && S.owned[id])) { toast('Raid 隊為空，請先編入機體！'); return; }
        if (S.stamina < 5) { toast('體力不足（需要 5）'); return; }
        S.stamina -= 5;
        const myDmg = Math.round(raidPow * (0.95 + Math.random() * 0.35));
        const allyLogs = window.RAID_ALLIES.map(al => {
          const d = Math.round(raidPow * al.powerMult * (0.45 + Math.random() * 0.25));
          return { name: al.name, dmg: d };
        });
        const totalDmg = myDmg + allyLogs.reduce((a, b) => a + b.dmg, 0);
        S.raidHp = Math.max(0, S.raidHp - totalDmg);
        window.SFX.crit();

        let msg = `⚔️ 你的 Raid 隊造成 <b>${fmt(myDmg)}</b> 傷害！<br>` +
          allyLogs.map(x => `🤝 ${x.name} 協力造成 ${fmt(x.dmg)}`).join(' · ') +
          `<br>💥 5人合計傷害 <b>${fmt(totalDmg)}</b>！`;

        if (S.raidHp <= 0) {
          S.stats.bossWins = (S.stats.bossWins || 0) + 1;
          const rw = giveBundle({ gold: rb.rewardGold, dia: rb.rewardDia, [rb.rewardMat]: rb.matQty, medal: 35 });
          S.raidHp = rb.hp;
          window.SFX.win();
          toast(`🏆 協力討伐成功！${rw}`);
          msg += `<br><span style="color:#34d399">🏆 討伐成功！獲得 ${rw}（Boss 已重生可再次挑戰）</span>`;
        }
        saveState(); renderHud(); renderDungeonPage();
        const lb = $('raidLogBox');
        if (lb) lb.innerHTML = msg;
      };
    }
  }

  // ==================== PAGE 4: FORGE / TABLETS / SHOP ====================
  function renderForgePage() {
    document.querySelectorAll('#forgeSubtabs button').forEach(b => b.classList.toggle('on', b.dataset.ft === forgeTab));
    const body = $('forgeBody');

    if (forgeTab === 'craft') {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <h3>⚒️ 高達裝備鍛造廠（消耗 5 個同稀有度素材核心）</h3>
            <span class="tiny">碎片：<b>${S.items.eqShards || 0}</b> · 刻印石：<b>${S.items.engraveStone || 0}</b></span>
          </div>
          <div class="stat-grid" style="grid-template-columns:repeat(4,1fr)">
            <div class="stat-cell"><div class="k">N素材核心</div><div class="v">${S.items.matN || 0}</div></div>
            <div class="stat-cell"><div class="k">R素材核心</div><div class="v" style="color:#60a5fa">${S.items.matR || 0}</div></div>
            <div class="stat-cell"><div class="k">SR素材核心</div><div class="v" style="color:#34d399">${S.items.matSR || 0}</div></div>
            <div class="stat-cell"><div class="k">UR素材核心</div><div class="v gold">${S.items.matUR || 0}</div></div>
          </div>
          <div class="btn-row" style="margin:8px 0">
            <select id="forgeTypeSel" style="flex:1.4">
              <option value="">🎲 隨機類型（6種裝備隨機）</option>
              ${window.EQUIP_TYPES.map(t => `<option value="${t.id}">${t.icon} ${t.name}（主屬性：${window.STAT_LABELS[t.mainStat]}）</option>`).join('')}
            </select>
          </div>
          <div class="btn-row">
            <button class="btn sm ghost" data-craft="N">鍛造 N 裝備</button>
            <button class="btn sm blue" data-craft="R">鍛造 R 裝備</button>
            <button class="btn sm green" data-craft="SR">鍛造 SR 裝備</button>
            <button class="btn sm red" data-craft="UR">鍛造 UR 傳說裝備</button>
            <button class="btn sm" style="background:linear-gradient(90deg,#f59e0b,#ec4899,#8b5cf6);color:#fff" data-craft="LR">鍛造 LR 終焉裝備（12 UR素材＋2刻印石）</button>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h3>🧰 裝備倉庫（${S.equips.length} 件）</h3>
            <span class="tiny">強化(+15) → 鍛鍊(+10) → SR/UR/LR滿等可專用化(+25%!) · LR裝備/石板：UR/LR 直接可用；SSR/SR/R 進化＋潤滑點達上限75%（SSR60/SR75/R90）解鎖</span>
          </div>
          <div class="list-stack">
            ${S.equips.length === 0 ? '<div class="muted">尚未鍛造任何裝備，請點擊上方按鈕鍛造你的第一件高達武裝！</div>' : S.equips.slice().reverse().map(eq => {
              const st = window.Growth.getEquipStats(eq, eq.equippedBy);
              const subTxt = (eq.subs || []).map(s => `${window.STAT_LABELS[s.stat]}+${Math.round(s.val * (1 + (eq.temper || 0) * 0.04))}`).join(' · ');
              const enhCost = 400 + eq.lv * 380;
              const tmpCost = 3 + (eq.temper || 0) * 2;
              const canExcl = (eq.rarity === 'SR' || eq.rarity === 'UR' || eq.rarity === 'LR') && eq.lv >= 10 && eq.exclusiveUnitId === null;
              const holder = eq.equippedBy !== null ? window.UNITS[eq.equippedBy].name : '未裝備';
              const exclName = eq.exclusiveUnitId !== null ? window.UNITS[eq.exclusiveUnitId].name : '';
              return `
                <div class="item-row">
                  <div class="info">
                    <div class="title">
                      <span class="badge ${eq.rarity}">${eq.rarity}</span>
                      ${eq.icon} ${eq.name} <b class="gold-txt">+${eq.lv}</b>${eq.temper ? ` <span class="badge evo">鍛鍊+${eq.temper}</span>` : ''}
                      ${exclName ? `<span class="badge UR">★${exclName}專用</span>` : ''}
                    </div>
                    <div class="desc">主屬性：<b>${window.STAT_LABELS[eq.mainStat]} +${st[eq.mainStat]}</b> · 副詞條：${subTxt} · 裝備中：${holder}</div>
                  </div>
                  <div style="display:flex;gap:5px;flex-wrap:wrap">
                    <button class="btn xs" data-enh="${eq.id}" ${eq.lv >= 15 ? 'disabled' : ''}>${eq.lv >= 15 ? '滿等' : `強化(${fmt(enhCost)}金)`}</button>
                    <button class="btn xs blue" data-tmp="${eq.id}" ${eq.lv < 15 || eq.temper >= 10 ? 'disabled' : ''}>鍛鍊(碎×${tmpCost})</button>
                    ${canExcl ? `<button class="btn xs red" data-excl="${eq.id}">專用化(刻印×1)</button>` : ''}
                    <button class="btn xs ghost" data-dis="${eq.id}" ${eq.equippedBy !== null ? 'disabled' : ''}>分解</button>
                  </div>
                </div>`;
            }).join('')}
          </div>
        </div>
      `;

      body.querySelectorAll('[data-craft]').forEach(b => {
        b.onclick = () => {
          const r = window.Growth.craftEquipment(b.dataset.craft, $('forgeTypeSel').value || null, S);
          if (r.ok) { window.SFX.gacha(); saveState(); }
          toast(r.msg);
          renderHud(); renderForgePage();
        };
      });
      body.querySelectorAll('[data-enh]').forEach(b => {
        b.onclick = () => {
          const eq = S.equips.find(x => x.id === b.dataset.enh);
          if (!eq || eq.lv >= 15) return;
          const cost = 400 + eq.lv * 380;
          if (S.gold < cost) { toast(`金幣不足（需 ${fmt(cost)}）`); return; }
          S.gold -= cost; eq.lv++;
          window.SFX.buff(); saveState(); renderHud(); renderForgePage();
        };
      });
      body.querySelectorAll('[data-tmp]').forEach(b => {
        b.onclick = () => {
          const eq = S.equips.find(x => x.id === b.dataset.tmp);
          if (!eq || eq.lv < 15 || eq.temper >= 10) return;
          const need = 3 + (eq.temper || 0) * 2;
          if ((S.items.eqShards || 0) < need) { toast(`裝備碎片不足（需 ${need}）`); return; }
          S.items.eqShards -= need; eq.temper = (eq.temper || 0) + 1;
          window.SFX.win(); toast(`✨ 鍛鍊成功！${eq.name} 鍛鍊 +${eq.temper}`);
          saveState(); renderHud(); renderForgePage();
        };
      });
      body.querySelectorAll('[data-excl]').forEach(b => {
        b.onclick = () => {
          const eq = S.equips.find(x => x.id === b.dataset.excl);
          if (!eq) return;
          if ((S.items.engraveStone || 0) < 1) { toast('刻印石不足（可由高達試煉塔或競技場商店獲得）'); return; }
          const targetId = eq.equippedBy !== null ? eq.equippedBy : selUnitId;
          S.items.engraveStone--;
          eq.exclusiveUnitId = targetId;
          window.SFX.win();
          toast(`🌟 專用裝備化完成！【${window.UNITS[targetId].name}】裝備時全屬性 +25%！`);
          saveState(); renderHud(); renderForgePage();
        };
      });
      body.querySelectorAll('[data-dis]').forEach(b => {
        b.onclick = () => {
          const idx = S.equips.findIndex(x => x.id === b.dataset.dis);
          if (idx < 0) return;
          const eq = S.equips[idx];
          const yieldN = window.EQUIP_RARITIES[eq.rarity].shardYield + eq.lv;
          S.equips.splice(idx, 1);
          S.items.eqShards = (S.items.eqShards || 0) + yieldN;
          toast(`♻️ 分解 ${eq.name}，獲得 ${yieldN} 個裝備碎片`);
          saveState(); renderForgePage();
        };
      });
    } else if (forgeTab === 'tablets') {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <h3>💠 核心石版倉庫（${S.tablets.length} 枚）</h3>
            <span class="tiny">討伐「魔王石版殿堂」或區域頭目即可掉落石版！</span>
          </div>
          <div class="list-stack">
            ${S.tablets.length === 0 ? '<div class="muted">目前尚未獲得任何石版，快去討伐區域頭目或「魔王石版殿堂」吧！</div>' : S.tablets.slice().reverse().map(tb => `
              <div class="item-row">
                <div class="info">
                  <div class="title"><span class="badge ${tb.rarity}">${tb.rarity}</span> ${tb.icon} ${tb.name}</div>
                  <div class="desc">加成：<b>${window.STAT_LABELS[tb.stat]} +${tb.val}</b> · 裝備中：${tb.equippedBy !== null ? window.UNITS[tb.equippedBy].name : '未鑲嵌'}</div>
                </div>
                <button class="btn xs ghost" data-distab="${tb.id}" ${tb.equippedBy !== null ? 'disabled' : ''}>分解 (+500金)</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
      body.querySelectorAll('[data-distab]').forEach(b => {
        b.onclick = () => {
          const idx = S.tablets.findIndex(x => x.id === b.dataset.distab);
          if (idx < 0) return;
          S.tablets.splice(idx, 1);
          S.gold += 500;
          toast('分解石版 +500 金幣');
          saveState(); renderHud(); renderForgePage();
        };
      });
    } else if (forgeTab === 'aux') {
      body.innerHTML=`<div class="panel"><div class="panel-head"><h3>🧩 屬性輔助零件倉庫（${(S.auxParts||[]).length} 件）</h3><span class="tiny">只限 UR／LR · 同屬性效果 ×1.5 · 來源：裝備極難關／深淵每5層</span></div><div class="list-stack">${(S.auxParts||[]).length===0?'<div class="muted">尚未獲得輔助零件，請挑戰副本「裝備極難關」。</div>':S.auxParts.slice().reverse().map(x=>`<div class="item-row"><div class="info"><div class="title"><span class="badge ${x.rarity}">${x.rarity}</span> ${x.icon}${x.name}</div><div class="desc">${window.ATTRS[x.attr].icon}${window.ATTRS[x.attr].name}屬性 · ${window.STAT_LABELS[x.stat]} +${x.val}（同屬 +${Math.round(x.val*1.5)}）· ${x.equippedBy!==null?'裝備中：'+window.UNITS[x.equippedBy].name:'未裝備'}</div></div><button class="btn xs ghost" data-disaux="${x.id}" ${x.equippedBy!==null?'disabled':''}>分解 (+2000金)</button></div>`).join('')}</div></div>`;
      body.querySelectorAll('[data-disaux]').forEach(b=>{b.onclick=()=>{const i=S.auxParts.findIndex(x=>x.id===b.dataset.disaux);if(i<0)return;S.auxParts.splice(i,1);S.gold+=2000;saveState();renderHud();renderForgePage();};});
    } else if (forgeTab === 'shop') {
      const curLabel = { dia: '💎鑽石', medal: '🏅勳章', gold: '💰金幣' }; const wk=(()=>{const d=new Date();const day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);return d.toISOString().slice(0,10);})(); if(S.lubeWeek!==wk){S.lubeWeek=wk;S.lubeBought={};}
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <h3>🛒 軍需補給商店</h3>
            <span class="tiny">鑽石 ${fmt(S.dia)} · 勳章 ${fmt(S.medal)} · 金幣 ${fmt(S.gold)}</span>
          </div>
          <div class="list-stack">
            ${window.SHOP_ITEMS.map(it => `
              <div class="item-row">
                <div class="info">
                  <div class="title">${it.name}</div>
                  <div class="desc">${it.desc}</div>
                </div>
                <button class="btn sm ${it.currency === 'medal' ? 'red' : it.currency === 'dia' ? 'blue' : ''}" data-buy="${it.id}">
                  ${fmt(it.cost)} ${curLabel[it.currency]}
                </button>
              </div>
            `).join('')}
            <div class="item-row"><div class="info"><div class="title">✨ 星塵兌換（持有 ${S.items.stardust||0} 星塵）</div><div class="desc">重覆 R/SR/SSR 碎片可轉星塵（R+5／SR+15／SSR+45）。潤滑油每支 +1 屬性點，額外上限 R+120／SR+100／SSR+80，可追近 UR 但唔超越 LR；每週一重置兌換上限。</div></div></div>
            ${window.LUBE_SHOP.map(it=>{const bought=(S.lubeBought||{})[it.id]||0;return `<div class="item-row"><div class="info"><div class="title">🧴 ${it.name}（持有 ${S.items['lube'+it.rarity]||0}）</div><div class="desc">${it.cost} 星塵／支 · 本週已換 ${bought}/${it.weeklyCap}</div></div><button class="btn sm blue" data-lube-buy="${it.id}" ${bought>=it.weeklyCap||(S.items.stardust||0)<it.cost?'disabled':''}>兌換</button></div>`;}).join('')}
          </div>
        </div>
      `;
      body.querySelectorAll('[data-lube-buy]').forEach(b=>{b.onclick=()=>{const it=window.LUBE_SHOP.find(x=>x.id===b.dataset.lubeBuy);const bought=(S.lubeBought||{})[it.id]||0;if(bought>=it.weeklyCap||(S.items.stardust||0)<it.cost)return;S.items.stardust-=it.cost;S.items['lube'+it.rarity]=(S.items['lube'+it.rarity]||0)+1;S.lubeBought[it.id]=bought+1;window.SFX.buff();toast(`🧴 兌換 ${it.name} 成功`);saveState();renderHud();renderForgePage();};});
      body.querySelectorAll('[data-buy]').forEach(b => {
        b.onclick = () => {
          const it = window.SHOP_ITEMS.find(x => x.id === b.dataset.buy);
          if (!it) return;
          if ((S[it.currency] || 0) < it.cost) { toast(`${curLabel[it.currency]}不足！`); return; }
          S[it.currency] -= it.cost;
          const got = giveBundle(it.give);
          window.SFX.buff();
          toast(`🛒 購買成功！${got}`);
          saveState(); renderHud(); renderForgePage();
        };
      });
    }
  }

  // ==================== PAGE 5: GACHA, INFINITE REROLL, EVENTS & SAVE ====================
  function rollOneUnit(mode = 'standard') {
    S.pity++;
    S.stats.pulls = (S.stats.pulls || 0) + 1;
    let tier = 'R';
    if (mode === 'ur_ticket') tier = 'UR';
    else if (mode === 'ssr_ticket') tier = Math.random() < 0.25 ? 'UR' : 'SSR';
    else if (S.pity >= 50) {
      tier = Math.random() < 0.35 ? 'UR' : 'SSR';
      S.pity = 0;
    } else {
      const r = Math.random();
      if (mode === 'lightdark') {
        tier = r < 0.06 ? 'UR' : r < 0.24 ? 'SSR' : r < 0.65 ? 'SR' : 'R';
      } else {
        tier = r < 0.04 ? 'UR' : r < 0.18 ? 'SSR' : r < 0.60 ? 'SR' : 'R';
      }
      if (tier === 'UR' || tier === 'SSR') S.pity = 0;
    }
    let pool = window.UNITS.filter(u => u.rarity === tier);
    if (mode === 'lightdark') {
      const ld = pool.filter(u => u.attr === 'light' || u.attr === 'dark');
      if (ld.length) pool = ld;
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function executeGacha(count, costDia, mode, ticketKey) {
    if (ticketKey) {
      if ((S.items[ticketKey] || 0) < 1) { toast('召喚券不足！'); return; }
      S.items[ticketKey]--;
    } else {
      if (S.dia < costDia) { toast(`鑽石不足（需要 ${costDia} 鑽）！`); return; }
      S.dia -= costDia;
    }
    const results = [];
    for (let i = 0; i < count; i++) {
      let u = rollOneUnit(mode);
      // 10-pull guarantees at least SR on last slot
      if (count >= 10 && i === count - 1 && u.rarity === 'R') {
        const srPool = window.UNITS.filter(x => x.rarity === 'SR' || x.rarity === 'SSR');
        u = srPool[Math.floor(Math.random() * srPool.length)];
      }
      results.push(grantUnit(u.id));
    }
    window.SFX.gacha();
    saveState();
    renderHud();
    renderGachaPage();

    const showItems = results.slice(0, 20);
    const urCnt = results.filter(x => x.unit.rarity === 'UR').length;
    const ssrCnt = results.filter(x => x.unit.rarity === 'SSR').length;
    const newCnt = results.filter(x => x.isNew).length;

    openInfoModal(`🎰 召喚結果（${count}連 · UR×${urCnt} SSR×${ssrCnt} NEW×${newCnt}）`, `
      ${count > 20 ? `<div class="muted" style="margin-bottom:8px">90連共獲得 <b>${newCnt}</b> 台新機體（UR×${urCnt}、SSR×${ssrCnt}），以下展示前 20 台與所有高稀有度結果：</div>` : ''}
      <div class="card-grid">
        ${(count > 20 ? results.filter(x => x.unit.rarity === 'UR' || x.unit.rarity === 'SSR').concat(showItems).slice(0, 24) : showItems).map(r => `
          <div class="unit-card ${r.unit.rarity}">
            <div style="display:flex;justify-content:space-between">
              <span class="badge ${r.unit.rarity}" style="font-size:9px">${r.unit.rarity}</span>
              <span class="badge" style="font-size:9px;color:${r.isNew ? '#34d399' : '#94a3b8'}">${r.isNew ? 'NEW!' : '碎片+1'}</span>
            </div>
            <img src="${r.unit.thumb}" alt="${r.unit.name}">
            <div class="u-name">${r.unit.name}</div>
            <div class="u-sub">${window.ATTRS[r.unit.attr].icon} ${r.unit.series.slice(0, 8)}</div>
          </div>
        `).join('')}
      </div>
    `);
  }

  // Signature Mamodan Feature: Free Infinite Reroll 10-Pull!
  function openInfiniteRerollModal() {
    if (S.rerollClaimed) { toast('您已領取過開服無限重抽 10 連！'); return; }
    if (!rerollDraft) rollRerollDraft();

    const urN = rerollDraft.filter(u => u.rarity === 'UR').length;
    const ssrN = rerollDraft.filter(u => u.rarity === 'SSR').length;
    const score = urN * 100 + ssrN * 35 + rerollDraft.filter(u => u.rarity === 'SR').length * 10;

    openInfoModal(`🌟 開服無限重抽 10 連轉蛋（第 ${rerollCount} 次抽取）`, `
      <div class="muted" style="margin-bottom:10px">
        還原《怪物地城＋》最經典福利！不花費任何鑽石，可<b>無限次重新抽取 10 連</b>，直到抽到最滿意的 UR / SSR 開局陣容再按下「確定領取」！<br>
        本次陣容評價：<b class="gold-txt">UR × ${urN} · SSR × ${ssrN}（運氣指數 ${score} 分）</b>
      </div>
      <div class="card-grid" style="margin-bottom:12px">
        ${rerollDraft.map(u => `
          <div class="unit-card ${u.rarity}">
            <div style="display:flex;justify-content:space-between">
              <span class="badge ${u.rarity}" style="font-size:9px">${u.rarity}</span>
              <span>${window.Growth.unitAttrs(u.id,S).map(a=>window.ATTRS[a].icon).join('')}</span>
            </div>
            <img src="${u.thumb}" alt="${u.name}">
            <div class="u-name">${u.name}</div>
            <div class="u-sub">${u.s2}</div>
          </div>
        `).join('')}
      </div>
      <div class="btn-row">
        <button class="btn blue" id="btnDoReroll">🔄 不滿意，再重抽一次（免費）</button>
        <button class="btn green" id="btnConfirmReroll">✅ 確定領取這 10 台機體！</button>
      </div>
    `);

    $('btnDoReroll').onclick = () => { rollRerollDraft(); window.SFX.gacha(); openInfiniteRerollModal(); };
    $('btnConfirmReroll').onclick = () => {
      rerollDraft.forEach(u => grantUnit(u.id));
      S.rerollClaimed = true;
      rerollDraft = null;
      window.SFX.win();
      saveState();
      closeInfoModal();
      toast('🎉 已領取開服無限重抽 10 連陣容！快去編隊吧！');
      renderHud();
      if (curPage === 'p-gacha') renderGachaPage();
      if (curPage === 'p-patrol') renderPatrolUI();
    };
  }

  function rollRerollDraft() {
    rerollCount++;
    rerollDraft = [];
    for (let i = 0; i < 10; i++) {
      const r = Math.random();
      // Last slot guarantees at least SSR!
      let tier = (i === 9) ? (r < 0.35 ? 'UR' : 'SSR') : (r < 0.08 ? 'UR' : r < 0.28 ? 'SSR' : r < 0.70 ? 'SR' : 'R');
      const pool = window.UNITS.filter(u => u.rarity === tier);
      rerollDraft.push(pool[Math.floor(Math.random() * pool.length)]);
    }
  }

  function renderGachaPage() {
    document.querySelectorAll('#gachaSubtabs button').forEach(b => b.classList.toggle('on', b.dataset.ev === gachaTab));
    const body = $('gachaBody');

    if (gachaTab === 'banners') {
      body.innerHTML = `
        <div class="list-stack">
          ${!S.rerollClaimed ? `
            <div class="sub-well accent-gold" style="margin:0">
              <div class="panel-head">
                <h3>🌟 開服限定：無限重抽 10 連轉蛋（免費・必出 SSR/UR！）</h3>
                <span class="badge UR">未領取</span>
              </div>
              <div class="muted" style="margin-bottom:8px">無限次重抽 10 連直到滿意為止，開局直接擁有夢幻 UR 高達陣容！</div>
              <button class="btn block" id="btnStartReroll">🎰 開始免費無限重抽 10 連</button>
            </div>
          ` : ''}

          <div class="panel">
            <div class="panel-head"><h3>🚀 常駐全機體精選轉蛋（含 50 抽保底）</h3><span class="tiny">全 ${window.UNITS.length} 台機體</span></div>
            <div class="btn-row">
              <button class="btn" id="gPull1">單抽（100 鑽）</button>
              <button class="btn blue" id="gPull10">10 連抽（900 鑽 · 保底 SR+）</button>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head"><h3>✨ 光暗限定召喚（新人類 & 巨型MA 機率 UP！）</h3><span class="badge UR">UR 6%</span></div>
            <div class="muted" style="margin-bottom:8px">只會出現「✨光」與「🌑暗」屬性強機（ν高達覺醒、Turn A 月光蝶、沙薩比、露維·捷露、卡碧尼Mk-II、格羅姆林等）！</div>
            <div class="btn-row">
              <button class="btn red" id="gPullLD1">光暗單抽（150 鑽）</button>
              <button class="btn red" id="gPullLD10">光暗 10 連（1,400 鑽）</button>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head"><h3>🎆 90連大祭典 & 確定券召喚</h3></div>
            <div class="btn-row">
              <button class="btn ghost" id="gPull90">🔥 90連大祭典（7,500 鑽）</button>
              <button class="btn green" id="gPullSSR" ${(S.items.ssrTicket || 0) < 1 ? 'disabled' : ''}>SSR召喚券（持有 ${S.items.ssrTicket || 0}）</button>
              <button class="btn" id="gPullUR" ${(S.items.urTicket || 0) < 1 ? 'disabled' : ''}>🌟 UR確定券（持有 ${S.items.urTicket || 0}）</button>
            </div>
          </div>
        </div>
      `;

      if ($('btnStartReroll')) $('btnStartReroll').onclick = openInfiniteRerollModal;
      $('gPull1').onclick = () => executeGacha(1, 100, 'standard');
      $('gPull10').onclick = () => executeGacha(10, 900, 'standard');
      $('gPullLD1').onclick = () => executeGacha(1, 150, 'lightdark');
      $('gPullLD10').onclick = () => executeGacha(10, 1400, 'lightdark');
      $('gPull90').onclick = () => executeGacha(90, 7500, 'standard');
      $('gPullSSR').onclick = () => executeGacha(1, 0, 'ssr_ticket', 'ssrTicket');
      $('gPullUR').onclick = () => executeGacha(1, 0, 'ur_ticket', 'urTicket');
    } else if (gachaTab === 'events') {
      const today = new Date().toDateString();
      const canLogin = S.loginLastDate !== today && S.loginDays < 14;
      const canRoulette = S.rouletteDate !== today;
      const ownedCount = Object.keys(S.owned).length;

      body.innerHTML = `
        <div class="panel">
          <div class="panel-head">
            <h3>🎡 每日鑽石轉盤（免費抽 100 ~ 1,000 鑽！）</h3>
            <button class="btn sm" id="btnRoulette" ${!canRoulette ? 'disabled' : ''}>${canRoulette ? '🎰 啟動每日轉盤' : '今日已轉過'}</button>
          </div>
          <div class="tiny">每天一次免費試手氣，有機會直接中頭獎 1,000 鑽石！</div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h3>📅 14 天累計登入獎勵（已登入 ${S.loginDays} / 14 天）</h3>
            <button class="btn sm green" id="btnDailyLogin" ${!canLogin ? 'disabled' : ''}>${canLogin ? `領取第 ${S.loginDays + 1} 天獎勵` : S.loginDays >= 14 ? '全數領畢' : '今日已簽到'}</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(125px,1fr));gap:6px">
            ${window.LOGIN_REWARDS.map(lr => {
              const done = S.loginDays >= lr.day;
              const next = S.loginDays + 1 === lr.day;
              return `
                <div style="background:${done ? '#ecfdf5' : next ? '#eff6ff' : '#f8fbff'};border:1.5px solid ${done ? '#10b981' : next ? '#2563eb' : 'var(--border-steel)'};border-radius:3px 8px 3px 8px;padding:6px;text-align:center">
                  <div class="tiny" style="font-weight:800">Day ${lr.day} ${done ? '✅' : ''}</div>
                  <div style="font-size:11px;font-weight:900;margin-top:2px;color:${next ? 'var(--cobalt)' : done ? '#047857' : 'var(--text-main)'}">${lr.label}</div>
                </div>`;
            }).join('')}
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><h3>🏅 成就任務</h3></div>
          <div class="list-stack">
            ${window.MISSIONS.map(m => {
              const val = m.key === 'ownedCount' ? ownedCount : m.key === 'towerFloor' ? S.towerFloor : (S.stats[m.key] || 0);
              const claimed = !!S.claimedMissions[m.id];
              const ready = val >= m.target && !claimed;
              return `
                <div class="item-row">
                  <div class="info">
                    <div class="title">${m.title}（${Math.min(val, m.target)} / ${m.target}）</div>
                    <div class="desc">獎勵：${Object.entries(m.reward).map(([k, v]) => `${k}:${v}`).join(' · ')}</div>
                  </div>
                  <button class="btn xs ${ready ? 'green' : 'ghost'}" data-claim="${m.id}" ${!ready ? 'disabled' : ''}>${claimed ? '✅ 已領' : ready ? '領取獎勵' : '進行中'}</button>
                </div>`;
            }).join('')}
          </div>
        </div>
      `;

      $('btnRoulette').onclick = () => {
        if (!canRoulette) return;
        const prizes = [100, 150, 200, 300, 500, 1000];
        const weights = [30, 25, 20, 14, 8, 3];
        let r = Math.random() * 100, won = 100;
        for (let i = 0; i < prizes.length; i++) {
          r -= weights[i];
          if (r <= 0) { won = prizes[i]; break; }
        }
        S.rouletteDate = today;
        S.dia += won;
        window.SFX.win();
        toast(`🎡 鑽石轉盤大獎！獲得 💎 ${won} 鑽石！`);
        saveState(); renderHud(); renderGachaPage();
      };
      $('btnDailyLogin').onclick = () => {
        if (!canLogin) return;
        const lr = window.LOGIN_REWARDS[S.loginDays];
        S.loginDays++;
        S.loginLastDate = today;
        const got = giveBundle(lr.give);
        window.SFX.win();
        toast(`📅 Day ${lr.day} 簽到成功！${got}`);
        saveState(); renderHud(); renderGachaPage();
      };
      body.querySelectorAll('[data-claim]').forEach(b => {
        b.onclick = () => {
          const m = window.MISSIONS.find(x => x.id === b.dataset.claim);
          if (!m || S.claimedMissions[m.id]) return;
          S.claimedMissions[m.id] = true;
          const got = giveBundle(m.reward);
          window.SFX.win();
          toast(`🏅 成就達成！${got}`);
          saveState(); renderHud(); renderGachaPage();
        };
      });
    } else if (gachaTab === 'save') {
      body.innerHTML = `
        <div class="panel">
          <div class="panel-head"><h3>💾 離線存檔管理（支援舊版存檔無縫匯入）</h3></div>
          <div class="muted" style="margin-bottom:10px">
            存檔自動儲存在瀏覽器本機（主檔＋備份檔雙槽），完全離線運作！支援匯出 JSON 備份，亦可直接匯入舊版 <code>sdgundam-emugif-save.json</code> 存檔。Safari 分頁與「加入主畫面」App 的存檔互相獨立，請固定使用同一個入口遊玩。
          </div>
          <div class="tiny" id="saveHealth" style="margin-bottom:10px;line-height:1.7"></div>
          <div class="btn-row" style="margin-bottom:10px">
            <button class="btn blue" id="btnExportSave">📤 匯出存檔 JSON</button>
            <button class="btn red" id="btnResetSave">🗑️ 重置全部進度</button>
          </div>
          <label class="tiny">📥 匯入存檔（JSON）：<input type="file" id="inpImportSave" accept=".json,application/json" style="margin-top:4px"></label>
        </div>
      `;
      const renderSaveHealth = () => {
        const el = $('saveHealth');
        if (!el) return;
        let primaryLen = 0, backupLen = 0;
        try {
          primaryLen = (localStorage.getItem(SAVE_KEY) || '').length;
          backupLen = (localStorage.getItem(SAVE_BACKUP_KEY) || '').length;
        } catch (e) {}
        const lastSaved = S.lastSeen ? new Date(S.lastSeen).toLocaleString('zh-Hant') : '未知';
        const lastExport = S.lastExportAt ? new Date(S.lastExportAt).toLocaleString('zh-Hant') : '從未匯出（建議立即匯出一次）';
        el.innerHTML = `🛟 主存檔：${primaryLen ? Math.round(primaryLen / 1024) + ' KB' : '無'} · 備份存檔：${backupLen ? Math.round(backupLen / 1024) + ' KB' : '無'}<br>🕒 最後存檔：${lastSaved}<br>📤 最後匯出備份：${lastExport}`;
      };
      renderSaveHealth();
      $('btnExportSave').onclick = async () => {
        const filename = `sd-gundam-dungeon-plus-save-${new Date().toISOString().slice(0, 10)}.json`;
        const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
        // iOS Safari often just opens a blob download in a new tab instead of
        // saving it, so the "backup" never lands in Files. Prefer the share
        // sheet (Save to Files) where file sharing is supported.
        let exported = false;
        try {
          const file = new File([blob], filename, { type: 'application/json' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: filename });
            exported = true;
          }
        } catch (e) {
          if (e && e.name === 'AbortError') return; // user cancelled the share sheet
        }
        if (!exported) {
          const a = document.createElement('a');
          const url = URL.createObjectURL(blob);
          a.href = url;
          a.download = filename;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          exported = true;
        }
        if (exported) {
          S.lastExportAt = Date.now();
          saveState(true);
          renderSaveHealth();
        }
      };
      $('btnResetSave').onclick = () => {
        if (!confirm('確定要清除全部存檔重新開始嗎？')) return;
        saveDisabled = true;
        if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
        try {
          localStorage.removeItem(SAVE_KEY);
          localStorage.removeItem(SAVE_BACKUP_KEY);
          localStorage.removeItem(SAVE_CORRUPT_KEY);
        } catch (e) {}
        location.reload();
      };
      $('inpImportSave').onchange = e => {
        const f = e.target.files[0]; if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            const rec = parseSaveRecord(r.result);
            S = normalizeState(rec ? rec.state : JSON.parse(r.result));
            saveState(true);
            toast('✅ 存檔匯入成功！正在重新整理…');
            setTimeout(() => location.reload(), 600);
          } catch (err) { toast('❌ 匯入失敗：檔案格式無效'); }
        };
        r.readAsText(f);
      };
    }
  }

  // ==================== PAGE 6: MS ENCYCLOPEDIA (ALL 180 NAMED GUNDAMS) ====================
  function renderDexPage() {
    const sf = $('dexSeriesFilter');
    if (sf.options.length <= 1) {
      const seriesMap = window.SERIES_MAP || {};
      if (!Object.keys(seriesMap).length) window.UNITS.forEach(u => { if (!seriesMap[u.cat]) seriesMap[u.cat] = u.series; });
      Object.entries(seriesMap).forEach(([k, v]) => {
        const o = document.createElement('option');
        o.value = k; o.textContent = v;
        sf.appendChild(o);
      });
    }
    const ownedN = Object.keys(S.owned).length;
    $('dexProgressBadge').textContent = `${ownedN} / ${window.UNITS.length} (全隊 +${(ownedN * 0.3).toFixed(1)}%)`;

    const sVal = sf.value;
    const aVal = $('dexAttrFilter').value;
    const rVal = $('dexRarityFilter').value;
    const q = ($('dexSearch').value || '').trim().toLowerCase();

    const list = window.UNITS.filter(u => {
      if (sVal && u.cat !== sVal) return false;
      if (aVal && !window.Growth.unitAttrs(u.id,S).includes(aVal)) return false;
      if (rVal==='LRABLE' && !window.LR_UNITS[u.id]) return false; else if (rVal && rVal!=='LRABLE' && window.Growth.effectiveRarity(u.id,S) !== rVal && u.rarity!==rVal) return false;
      if (q && !(u.name.toLowerCase().includes(q) || u.code.toLowerCase().includes(q) || u.gifName.toLowerCase().includes(q) || u.series.toLowerCase().includes(q))) return false;
      return true;
    });

    const grid = $('dexGrid');
    grid.innerHTML = list.map(u => {
      const own = !!S.owned[u.id];
      return `
        <div class="unit-card ${window.Growth.effectiveRarity(u.id,S)} ${own ? '' : 'unowned'}" data-dex="${u.id}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="badge ${window.Growth.effectiveRarity(u.id,S)}" style="font-size:9px;padding:1px 4px">${window.Growth.effectiveRarity(u.id,S)}</span>${window.LR_UNITS[u.id]&&!(S.owned[u.id]&&S.owned[u.id].lr)?'<span class="badge LR" style="font-size:9px;padding:1px 4px">可升LR</span>':''}
            <span>${window.Growth.unitAttrs(u.id,S).map(a=>window.ATTRS[a].icon).join('')}</span>
          </div>
          <img src="${u.thumb}" loading="lazy" alt="${u.name}">
          <div class="u-name">${u.name}</div>
          <div class="u-sub">${u.code} · ${own ? '✅已擁有' : '未獲得'}</div>
        </div>`;
    }).join('');

    grid.querySelectorAll('[data-dex]').forEach(el => {
      el.onclick = () => openDexUnitModal(Number(el.dataset.dex));
    });
  }

  function openDexUnitModal(uid) {
    const u = window.UNITS[uid];
    const s2Cfg = window.SKILL_TYPES[u.s2Type] || window.SKILL_TYPES.burst;
    const own = !!S.owned[uid];
    const modalTitle = u.name.startsWith(u.code) ? u.name : `${u.code}・${u.name}`;
    openInfoModal(modalTitle, `
      <div class="unit-preview-box" style="margin-bottom:10px">
        <img src="${u.gif}" alt="${u.name}">
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
        <span class="badge ${window.Growth.effectiveRarity(uid,S)}">${window.Growth.effectiveRarity(uid,S)}</span>${window.LR_UNITS[uid]?'<span class="badge LR">可升LR（'+window.LR_UNITS[uid].attrs.map(a=>window.ATTRS[a].name).join('＋')+'）</span>':''}
        ${window.Growth.unitAttrs(uid,S).map(a=>attrChipHtml(a)).join('')}
        <span class="badge">${window.ROLES[u.role].icon}${window.ROLES[u.role].name}</span>
        <span class="badge">${u.series}</span>
        <span class="badge">${u.w}×${u.h} · ${u.frames} 幀 HD GIF</span>
      </div>
      <div class="tiny" style="margin-bottom:8px">📁 重新命名 GIF 檔名：<code>${u.gifName}</code></div>
      <div class="stat-grid">
        <div class="stat-cell"><div class="k">基礎 HP</div><div class="v">${u.hp}</div></div>
        <div class="stat-cell"><div class="k">基礎 攻擊</div><div class="v">${u.atk}</div></div>
        <div class="stat-cell"><div class="k">基礎 防禦</div><div class="v">${u.def}</div></div>
        <div class="stat-cell"><div class="k">基礎 速度</div><div class="v">${u.spd}</div></div>
        <div class="stat-cell"><div class="k">基礎 會心</div><div class="v">${u.crit}%</div></div>
        <div class="stat-cell"><div class="k">持有狀態</div><div class="v">${own ? '✅已擁有' : '未擁有'}</div></div>
      </div>
      <div class="list-stack" style="margin:8px 0">
        <div class="item-row"><div class="info"><div class="title">👑 隊長技能：${(own&&S.owned[uid].lr&&u.lrLeaderText)?u.lrLeaderText:u.leaderText}</div></div></div>
        <div class="item-row"><div class="info"><div class="title">⚔️ 主武裝：${u.s1}</div></div></div>
        <div class="item-row"><div class="info"><div class="title">💥 必殺技：${u.s2}（可同屬性支援繼承）</div><div class="desc">${s2Cfg.desc}</div></div></div>
        <div class="item-row"><div class="info"><div class="title">🌟 進化被動：${u.evoSkill}</div><div class="desc">進化後全基礎能力 +28%、有利屬性會心率 +30%</div></div></div>
      </div>
      <div class="btn-row">
        <a class="btn blue" href="${u.gif}" download="${u.gifName}" style="text-decoration:none">⬇️ 下載高清 GIF（${u.gifName}）</a>
        ${own ? `<button class="btn green" id="dexGoGrowBtn">🛠️ 前往培育此機體</button>` : ''}
      </div>
    `);
    if ($('dexGoGrowBtn')) {
      $('dexGoGrowBtn').onclick = () => {
        selUnitId = uid;
        closeInfoModal();
        switchPage('p-units');
      };
    }
  }

  // ==================== GENERIC MODAL ====================
  function openInfoModal(title, html) {
    $('infoModalTitle').textContent = title;
    $('infoModalBody').innerHTML = html;
    $('infoModal').classList.add('open');
  }
  function closeInfoModal() {
    $('infoModal').classList.remove('open');
  }

  // ==================== OFFLINE REWARDS & AUTO-SQUAD ====================
  function checkOfflineRewards() {
    const elapsedMs = Math.min(12 * 3600 * 1000, Date.now() - (S.lastSeen || Date.now()));
    const mins = Math.floor(elapsedMs / 60000);
    // Regenerate stamina (1 per 3 min)
    if (mins >= 3) S.stamina = Math.min(100, S.stamina + Math.floor(mins / 3));
    if (mins >= 5) {
      const a = getCurArea();
      const gold = Math.round(mins * a.goldBase * 0.55);
      const mats = Math.max(1, Math.floor(mins / 15));
      const shards = Math.floor(mins / 25);
      const got = giveBundle({ gold, ['mat' + a.matDrop]: mats, eqShards: shards });
      addExp(mins * 4);
      openInfoModal('📦 離線掛機自動巡邏收益報告', `
        <div class="muted" style="margin-bottom:10px">
          指揮官歡迎歸隊！您離開了 <b>${mins} 分鐘</b>（最高累計 12 小時），您的小隊在【${a.name}】持續自動巡邏並帶回以下戰利品：
        </div>
        <div class="sub-well accent-green" style="color:#047857;font-weight:900">${got}</div>
        <button class="btn green block" id="btnAckOffline">收下離線收益！</button>
      `);
      $('btnAckOffline').onclick = closeInfoModal;
      saveState();
    }
  }

  function autoOptimizeSquad() {
    const sorted = Object.keys(S.owned).map(Number)
      .sort((a, b) => window.Growth.calcUnitStats(b, S).power - window.Growth.calcUnitStats(a, S).power)
      .slice(0, 5);
    S.squad = [null, null, null, null, null];
    sorted.forEach((id, i) => S.squad[i] = id);
    window.SFX.buff();
    toast('✨ 已自動編入戰力最強的 5 台機體！');
    saveState();
    renderPatrolUI();
    renderHud();
  }

  // ==================== EVENT BINDING & BOOT ====================
  function bindEvents() {
    document.querySelectorAll('[data-page]').forEach(b => b.onclick = () => switchPage(b.dataset.page));
    $('btnGoUnits').onclick = () => switchPage('p-units');
    $('btnAutoSquad').onclick = autoOptimizeSquad;
    $('btnOpenRerollHero').onclick = openInfiniteRerollModal;
    if ($('btnOpenRerollMob')) $('btnOpenRerollMob').onclick = openInfiniteRerollModal;
    const showGuideModal = () => {
      openInfoModal('📖 玩法說明', `<div class="list-stack"><div class="item-row"><div class="info"><div class="title">🎯 遊戲目標</div><div class="desc">巡邏掛機打怪收集金幣素材，開發扭蛋抽機體（共 188 台），培育 5 人小隊挑戰區域頭目，逐步開拓 7 個世界；後期挑戰深淵、試驗塔 100 層、Raid 與裝備極難關，養出 LR 機體與 LR 裝備。</div></div></div><div class="item-row"><div class="info"><div class="title">🚀 巡邏與世界</div><div class="desc">小隊自動戰鬥，點擊敵機連打加速並累積連擊／FEVER。討伐數集滿後挑戰區域頭目，勝出解鎖下一區；清完一個世界最後一區解鎖下一個世界（表世界→裏世界→第三至第七世界，建議戰力 72 萬至 1,672 萬）。離線收益最高累計 12 小時。</div></div></div><div class="item-row"><div class="info"><div class="title">🔥💧🌪️✨🌑 屬性相性</div><div class="desc">火克風、風克水、水克火；光暗互克。克制傷害 1.35×、被克 0.75×。進化 ★ 後打克制屬性會心率 +30%。LR 機體有雙屬性，攻防都取較有利相性。</div></div></div><div class="item-row"><div class="info"><div class="title">🛠️ 機體培育</div><div class="desc">升級（進化後 Lv.70、LR Lv.80）、能力 +值（上限 99＋潛能×10、LR 再 +20）、進化 ★（全能力 +28%）、潛能解放（重覆碎片／萬能核心）、覺醒、技能強化、同屬性技能支援繼承（支援機進化後繼承 50% +值）。</div></div></div><div class="item-row"><div class="info"><div class="title">🌈 LR 升格</div><div class="desc">圖鑑／機體頁有「可升LR」徽章嘅 10 部 UR（圖鑑篩選可一鍵列出）：進化 ★ 後消耗同機 UR 碎片 3 塊升 LR。LR 全能力 +18%、雙屬性、雙屬性隊長技＋全隊加成。所有 UR 重覆抽中自動變該機碎片，未開放 LR 嘅先儲起。</div></div></div><div class="item-row"><div class="info"><div class="title">✨ 星塵與潤滑油</div><div class="desc">R／SR／SSR 重覆碎片可轉星塵（+5／+15／+45），喺商店換潤滑油（R 10／SR 25／SSR 60 星塵，每週上限 20／12／6 支，星期一重置）。每支 +1 潤滑點（效果雙倍），上限 R+120／SR+100／SSR+80，養到極限可接近 UR 強度，但唔會超越 LR。</div></div></div><div class="item-row"><div class="info"><div class="title">⚔️ 裝備・石版・輔助零件</div><div class="desc">鍛造 N／R／SR／UR／LR 裝備（LR 需 12 UR 素材＋2 刻印石），強化、鍛鍊、滿等專用化。石版由魔王石版殿堂掉落（第 5 階掉 LR 石版）。LR 裝備／石板：UR／LR 直接可用；SSR／SR／R 進化＋潤滑點達上限 75%（60／75／90）解鎖。屬性輔助零件由裝備極難關掉落，只限 UR／LR，同屬性效果 ×1.5。</div></div></div><div class="item-row"><div class="info"><div class="title">🌌 深淵雙小隊</div><div class="desc">每層隨機指定 1–3 種屬性，只有該屬性機體可出戰；A 隊＋B 隊共 10 台，兩隊都係獨立編隊（唔跟巡邏隊），兩隊隊長技同時生效。可用自動編 A／B 隊，100 鑽重抽指定屬性。每 5 層掉輔助零件。</div></div></div><div class="item-row"><div class="info"><div class="title">🗼 試驗塔・🏟️ 競技場・🤝 Raid</div><div class="desc">試驗塔共 100 層，里程碑送 UR 確定券。競技場有標準／上級／極限／深淵 4 檔難度，難度越高獎勵越多。協力 Raid 共 10 隻 Boss，尾關為創世核心。</div></div></div><div class="item-row"><div class="info"><div class="title">🔩 裝備極難關</div><div class="desc">特殊地城 6 階，按屬性掉輔助零件（各屬性爐保底 UR、25% 升 LR，深淵爐 50%，創世核心保底隨機屬性 LR），係後期養成核心，建議戰力不足唔好硬打。</div></div></div><div class="item-row"><div class="info"><div class="title">💾 存檔與全螢幕</div><div class="desc">進度自動存喺瀏覽器，建議定期喺設定匯出 JSON 備份；更新後請閂晒舊分頁／主畫面舊版再開，避免舊版覆蓋進度。手機可「加入主畫面」全螢幕遊玩。</div></div></div></div>`);
    };
    $('btnOfflineInfo').onclick = showGuideModal;
    if ($('btnMobInfo')) $('btnMobInfo').onclick = showGuideModal;
    if ($('btnMobLogToggle')) {
      $('btnMobLogToggle').onclick = () => {
        const lp = $('patrolLogPanel');
        if (lp) lp.classList.toggle('mob-open');
      };
    }

    // Native Fullscreen API + Immersive Mobile Fallback
    function updateFsBtn() {
      const active = !!(document.fullscreenElement || document.webkitFullscreenElement || document.body.classList.contains('immersive-mode'));
      const btn = $('btnFullscreen');
      if (btn) {
        btn.classList.toggle('active-fs', active);
        btn.textContent = active ? '🗗' : '⛶';
      }
    }
    if ($('btnFullscreen')) {
      $('btnFullscreen').onclick = () => {
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (fsEl) {
          (document.exitFullscreen || document.webkitExitFullscreen || (() => {})).call(document);
          document.body.classList.remove('immersive-mode');
          updateFsBtn();
          return;
        }
        const root = document.documentElement;
        const req = root.requestFullscreen || root.webkitRequestFullscreen;
        if (req) {
          try {
            const p = req.call(root);
            if (p && p.then) {
              p.then(() => { updateFsBtn(); toast('⛶ 已進入全螢幕模式'); })
               .catch(() => {
                 document.body.classList.toggle('immersive-mode');
                 updateFsBtn();
                 toast(document.body.classList.contains('immersive-mode') ? '📱 已切換沉浸全螢幕介面（若在內嵌頁面可點「全螢幕開啟」）' : '已退出沉浸介面');
               });
            } else {
              updateFsBtn();
            }
          } catch (e) {
            document.body.classList.toggle('immersive-mode');
            updateFsBtn();
          }
        } else {
          // iOS Safari fallback: toggle immersive chrome & hint Add to Home Screen
          document.body.classList.toggle('immersive-mode');
          updateFsBtn();
          toast(document.body.classList.contains('immersive-mode') ? '📱 已切換精簡全螢幕！iOS 亦可「加入主畫面」全螢幕遊玩' : '已恢復標準介面');
        }
      };
    }
    document.addEventListener('fullscreenchange', updateFsBtn);
    document.addEventListener('webkitfullscreenchange', updateFsBtn);

    // If embedded inside Hugging Face Space iframe, surface one-tap standalone fullscreen bar
    try {
      if (window.self !== window.top && $('iframeFsBar')) {
        $('iframeFsBar').style.display = 'flex';
        if ($('btnDismissIframeBar')) $('btnDismissIframeBar').onclick = () => { $('iframeFsBar').style.display = 'none'; };
      }
    } catch (e) {
      if ($('iframeFsBar')) $('iframeFsBar').style.display = 'flex';
    }

    $('btnRefillSt').onclick = () => {
      if (S.stamina >= 100) { toast('體力已經是滿的！'); return; }
      if (S.dia < 20) { toast('鑽石不足（補滿體力需要 20 鑽）'); return; }
      S.dia -= 20; S.stamina = 100;
      window.SFX.heal();
      toast('⚡ 已使用 20 鑽補滿體力！');
      saveState(); renderHud();
    };


    // ---- BGM via official YouTube embeds (streamed, not copied) ----
    const BGM_TRACKS=[
      {id:'sNZu7ofxnyU',name:'G Generation ETERNAL · Home / Lobby'},
      {id:'dxZSa66rfjY',name:'FREEDOM (Instrumental) — 西川貴教'},
      {id:'eTDLY0B7z_0',name:'JUST COMMUNICATION (Instrumental) — TWO-MIX'},
    ];
    let bgmPlayer=null,bgmMode=localStorage.getItem('sdg_bgm_mode')||'off',bgmCur=null;
    function bgmEnsureBox(){
      let box=$('bgmBox');
      if(!box){box=document.createElement('div');box.id='bgmBox';
        box.style.cssText='position:fixed;right:10px;bottom:76px;z-index:900;width:200px;background:rgba(10,18,32,.92);border:1px solid rgba(125,211,252,.5);border-radius:12px;padding:6px;display:none';
        box.innerHTML='<div id="bgmTitle" style="font-size:11px;color:#bae6fd;font-weight:700;margin:2px 2px 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div><div id="bgmFrame"></div><div style="display:flex;gap:5px;margin-top:5px"><button class="btn sm" id="bgmNext" style="flex:1">⏭ 下一首</button><button class="btn sm ghost" id="bgmStop" style="flex:1">⏹ 停止</button></div>';
        document.body.appendChild(box);
        $('bgmStop').onclick=()=>bgmSetMode('off');
        $('bgmNext').onclick=()=>bgmPlay(bgmMode==='random'?null:bgmCur);
      }
      return box;
    }
    function bgmPlay(trackId){
      const box=bgmEnsureBox();box.style.display='block';
      let t=BGM_TRACKS.find(x=>x.id===trackId);
      if(!t){const pool=BGM_TRACKS.filter(x=>x.id!==bgmCur);t=pool[Math.floor(Math.random()*pool.length)]||BGM_TRACKS[0];}
      bgmCur=t.id;$('bgmTitle').textContent='🎵 '+t.name;
      const start=()=>{
        if(bgmPlayer&&bgmPlayer.loadVideoById){bgmPlayer.loadVideoById(t.id);return;}
        bgmPlayer=new YT.Player('bgmFrame',{width:'100%',height:'112',videoId:t.id,
          playerVars:{autoplay:1,controls:1,rel:0,playsinline:1},
          events:{onReady:e=>{e.target.setVolume(45);e.target.playVideo();},
                  onStateChange:e=>{if(e.data===YT.PlayerState.ENDED)bgmPlay(bgmMode==='random'?null:bgmCur);}}});
      };
      if(window.YT&&window.YT.Player)start();
      else{window.onYouTubeIframeAPIReady=start;
        if(!document.querySelector('script[src*="youtube.com/iframe_api"]')){
          const sc=document.createElement('script');sc.src='https://www.youtube.com/iframe_api';document.head.appendChild(sc);}}
    }
    function bgmSetMode(mode){
      bgmMode=mode;localStorage.setItem('sdg_bgm_mode',mode);
      if(mode==='off'){const b=$('bgmBox');if(b)b.style.display='none';
        if(bgmPlayer&&bgmPlayer.stopVideo)bgmPlayer.stopVideo();toast('🎵 背景音樂已關閉');return;}
      bgmPlay(mode==='random'?null:mode);
      toast(mode==='random'?'🎵 隨機播放背景音樂':'🎵 播放：'+(BGM_TRACKS.find(x=>x.id===mode)||{}).name);
    }
    $('btnBgm').onclick=()=>{
      const opts=[['off','⏹ 關閉背景音樂'],['random','🔀 隨機播放三首'],...BGM_TRACKS.map(t=>[t.id,'🎵 '+t.name])];
      openInfoModal('🎵 背景音樂（YouTube 串流播放）',
        '<div class="list-stack">'+opts.map(([v,n])=>`<button class="btn ${bgmMode===v?'':'ghost'}" data-bgm="${v}" style="text-align:left">${bgmMode===v?'▶ ':''}${n}</button>`).join('')+
        '<div class="tiny">音樂經 YouTube 官方播放器串流，需要網絡；播放器會顯示喺右下角，可隨時下一首／停止。瀏覽器唔容許自動播放，所以每次開遊戲要撳一次 🎵 先開始。</div></div>');
      document.querySelectorAll('[data-bgm]').forEach(b=>b.onclick=()=>{bgmSetMode(b.dataset.bgm);$('infoModal').classList.remove('open');});
    };

    $('btnMute').onclick = () => {
      const m = !window.SFX.isMuted();
      window.SFX.setMuted(m);
      $('btnMute').textContent = m ? '🔇' : '🔊';
      toast(m ? '已靜音' : '已開啟戰鬥音效');
    };

    $('worldSelect').onchange = e => {
      S.worldIdx = Number(e.target.value);
      S.areaIdx = Math.min(S.areaIdx, S.unlockedArea[S.worldIdx] || 0);
      saveState(); renderPatrolUI(); spawnPatrolEnemy();
    };
    $('areaSelect').onchange = e => {
      S.areaIdx = Number(e.target.value);
      saveState(); renderPatrolUI(); spawnPatrolEnemy();
    };

    $('btnTapAtk').onclick = () => doPatrolAttack(true);
    $('patrolStage').onclick = e => doPatrolAttack(true, e);
    $('btnChallengeAreaBoss').onclick = challengeAreaBoss;
    $('chkAutoPatrol').onchange = e => {
      S.autoPatrol = e.target.checked;
      if ($('chkAutoPatrolMob')) $('chkAutoPatrolMob').checked = S.autoPatrol;
      saveState();
    };
    if ($('chkAutoPatrolMob')) {
      $('chkAutoPatrolMob').onchange = e => {
        S.autoPatrol = e.target.checked;
        $('chkAutoPatrol').checked = S.autoPatrol;
        saveState();
      };
    }

    // Unit page bindings
    $('btnReplayGif').onclick = () => {
      const img = $('uDetailGif');
      const s = img.src; img.src = ''; setTimeout(() => img.src = s, 25);
    };
    $('btnDeployPatrol').onclick = () => {
      const existing = S.squad.indexOf(selUnitId);
      if (existing >= 0) S.squad[existing] = null;
      S.squad[selPatrolSlot] = selUnitId;
      window.SFX.buff();
      toast(`🚀 【${window.UNITS[selUnitId].name}】已編入巡邏小隊第 ${selPatrolSlot + 1} 格！`);
      saveState(); renderUnitsPage(); renderHud();
    };
    const deployAbyssA=$('btnDeployAbyssA'); if(deployAbyssA)deployAbyssA.onclick=()=>{ if(!Array.isArray(S.abyssSquadA))S.abyssSquadA=[null,null,null,null,null]; const exA=S.abyssSquadA.indexOf(selUnitId); if(exA>=0)S.abyssSquadA[exA]=null; if(Array.isArray(S.abyssSquad)){const exB=S.abyssSquad.indexOf(selUnitId); if(exB>=0)S.abyssSquad[exB]=null;} S.abyssSquadA[selAbyssSlotA]=selUnitId; window.SFX.buff(); toast(`🌌 【${window.UNITS[selUnitId].name}】已編入深淵A隊第 ${selAbyssSlotA+1} 格`); saveState(); };
    const deployAbyss=$('btnDeployAbyss'); if(deployAbyss)deployAbyss.onclick=()=>{ if(!Array.isArray(S.abyssSquad))S.abyssSquad=[null,null,null,null,null]; const exB=S.abyssSquad.indexOf(selUnitId); if(exB>=0)S.abyssSquad[exB]=null; if(Array.isArray(S.abyssSquadA)){const exA=S.abyssSquadA.indexOf(selUnitId); if(exA>=0)S.abyssSquadA[exA]=null;} S.abyssSquad[selAbyssSlot]=selUnitId; window.SFX.buff(); toast(`🌌 【${window.UNITS[selUnitId].name}】已編入深淵B隊第 ${selAbyssSlot+1} 格`); saveState(); };
    $('btnDeployRaid').onclick = () => {
      const existing = S.raidSquad.indexOf(selUnitId);
      if (existing >= 0) S.raidSquad[existing] = null;
      S.raidSquad[selRaidSlot] = selUnitId;
      window.SFX.buff();
      toast(`🤝 【${window.UNITS[selUnitId].name}】已編入 Raid 隊第 ${selRaidSlot + 1} 格！`);
      saveState(); renderUnitsPage();
    };

    document.querySelectorAll('#growthSubtabs button').forEach(b => {
      b.onclick = () => { growthTab = b.dataset.gt; renderSelectedUnit(); };
    });
    $('hangarAttrFilter').onchange = renderHangarGrid;
    $('hangarSort').onchange = renderHangarGrid;
    $('hangarSearch').oninput = renderHangarGrid;

    document.querySelectorAll('#dungeonSubtabs button').forEach(b => {
      b.onclick = () => { dungeonTab = b.dataset.dt; renderDungeonPage(); };
    });
    document.querySelectorAll('#forgeSubtabs button').forEach(b => {
      b.onclick = () => { forgeTab = b.dataset.ft; renderForgePage(); };
    });
    document.querySelectorAll('#gachaSubtabs button').forEach(b => {
      b.onclick = () => { gachaTab = b.dataset.ev; renderGachaPage(); };
    });

    $('dexSeriesFilter').onchange = renderDexPage;
    $('dexAttrFilter').onchange = renderDexPage;
    $('dexRarityFilter').onchange = renderDexPage;
    $('dexSearch').oninput = renderDexPage;

    // Battle modal controls
    $('cbAutoBtn').onclick = () => {
      const st = window.CommandBattle.getState();
      if (!st) return;
      S.battleAuto = !st.auto;
      window.CommandBattle.setAuto(S.battleAuto);
      saveState();
    };
    $('cbSpeedBtn').onclick = () => {
      const st = window.CommandBattle.getState();
      if (!st) return;
      S.battleSpeed = st.speed === 1 ? 2 : st.speed === 2 ? 3 : 1;
      window.CommandBattle.setSpeed(S.battleSpeed);
      saveState();
    };
    $('cbExitBtn').onclick = () => {
      if (window.CommandBattle.getState() && !window.CommandBattle.getState().finished) {
        if (!confirm('確定撤退結束本場指令戰鬥？')) return;
      }
      closeBattleModal();
    };

    $('infoModalClose').onclick = closeInfoModal;
    $('infoModal').onclick = e => { if (e.target === $('infoModal')) closeInfoModal(); };
  }

  function boot() {
    loadState();
    bindEvents();
    checkOfflineRewards();
    spawnPatrolEnemy();
    renderPatrolUI();
    renderHud();
    // Recover from the IndexedDB mirror before the first save of this
    // session, so a rolled-back localStorage cannot overwrite newer
    // progress that only survived in IndexedDB.
    Promise.race([
      idbGetSave(),
      new Promise(resolve => setTimeout(() => resolve(null), 1500)),
    ]).then(found => {
      if (found && found.rec.savedAt > baseSavedAt) {
        try {
          S = normalizeState(found.rec.state);
          baseSavedAt = found.rec.savedAt;
          try {
            localStorage.setItem(SAVE_KEY, found.packed);
            localStorage.setItem(SAVE_BACKUP_KEY, found.packed);
          } catch (e) {}
          renderHud();
          spawnPatrolEnemy();
          if (curPage === 'p-patrol') renderPatrolUI();
          toast('🛟 已由備份資料庫回復凍結前嘅最新進度');
        } catch (e) { console.warn('IDB save recovery failed', e); }
      }
      saveState(true);
    }).catch(() => saveState(true));

    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }

    // Save immediately when iOS backgrounds/freezes the page; this is the
    // last reliable moment before Safari may kill the tab.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        saveState(true);
        stopPatrolGifs();
      } else {
        // Sync newer progress first; never let a thawed stale instance
        // settle offline rewards and save over it.
        adoptNewerStoredSave();
        if (!pendingNewerSave && !$('battleModal').classList.contains('open')) checkOfflineRewards();
        saveState(true);
        renderHud();
        if (curPage === 'p-patrol') renderPatrolUI();
      }
    });
    window.addEventListener('pagehide', () => saveState(true));
    window.addEventListener('blur', () => saveState(true));
    window.addEventListener('storage', e => {
      if (e.key === SAVE_KEY || e.key === SAVE_BACKUP_KEY) adoptNewerStoredSave();
    });
    window.addEventListener('pageshow', e => {
      if (e.persisted) adoptNewerStoredSave();
    });

    // Auto patrol tick. Pause while hidden instead of accumulating work and
    // decoding GIFs in the background; offline rewards settle on return.
    patrolTimer = setInterval(() => {
      if (!document.hidden && S.autoPatrol !== false && !$('battleModal').classList.contains('open')) {
        doPatrolAttack(false);
      }
    }, 520);

    // Passive stamina regen (+1 every 3 minutes) & periodic autosave
    setInterval(() => {
      if (!document.hidden && S.stamina < 100) {
        S.stamina = Math.min(100, S.stamina + 1 / 180);
        $('hudSt').textContent = Math.floor(S.stamina);
      }
    }, 1000);
    setInterval(() => saveState(), 8000);

    // Register Service Worker for offline play. updateViaCache:'none' makes
    // iOS pick up the fixed worker instead of keeping the old GIF-hoarding one.
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then(reg => reg.update().catch(() => {}))
        .catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
