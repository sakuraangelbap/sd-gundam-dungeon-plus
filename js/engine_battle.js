// SD Gundam Dungeon+ — Web Audio Synth SFX + Authentic Mamodan ATB Turn-Based Command Battle Engine

window.SFX = (function () {
  let ctx = null;
  let muted = false;
  function getCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(freq, endFreq, dur, type = 'triangle', vol = 0.08) {
    const c = getCtx(); if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  return {
    setMuted(m) { muted = !!m; },
    isMuted() { return muted; },
    beam()   { tone(880, 260, 0.12, 'sawtooth', 0.05); },
    crit()   { tone(1100, 320, 0.18, 'square', 0.07); setTimeout(() => tone(1480, 620, 0.14, 'sawtooth', 0.06), 60); },
    heal()   { tone(523, 784, 0.18, 'sine', 0.07); setTimeout(() => tone(784, 1046, 0.18, 'sine', 0.06), 80); },
    buff()   { tone(440, 880, 0.15, 'triangle', 0.06); },
    hit()    { tone(190, 65, 0.11, 'square', 0.06); },
    win()    { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f * 1.02, 0.18, 'triangle', 0.07), i * 95)); },
    lose()   { [330, 294, 247, 196].forEach((f, i) => setTimeout(() => tone(f, f * 0.96, 0.22, 'sawtooth', 0.05), i * 120)); },
    gacha()  { [440, 554, 659, 880, 1108].forEach((f, i) => setTimeout(() => tone(f, f * 1.05, 0.16, 'sine', 0.07), i * 70)); },
  };
})();

// Elemental advantage helper
window.getAttrMult = function (atkAttr, defAttr) {
  const atkAttrs = Array.isArray(atkAttr) ? atkAttr : [atkAttr];
  const defAttrs = Array.isArray(defAttr) ? defAttr : [defAttr];
  let best = 0.75;
  atkAttrs.forEach(aa=>{ const a=window.ATTRS[aa]; if(!a)return;
    defAttrs.forEach(da=>{ let m=1.0; if(a.beats===da)m=1.35; else if(a.weak===da&&aa!==da)m=0.75; if(m>best)best=m; });
  });
  return best;
};

// Authentic Turn-Based ATB Command Battle Engine (used for Stage Bosses, Special Dungeons, Trial Tower, Arena 1v1/3v3/5v5)
window.CommandBattle = (function () {
  let state = null;
  let timer = null;
  let onUpdateCb = null;
  let onFinishCb = null;

  function applyLeaderEffects(team,effects){
    (effects||[]).forEach(L=>{
      team.forEach(c=>{
        const attrs=c.attrs||[c.attr];
        if(!L.all && !(L.attrs||[L.attr]).some(a=>attrs.includes(a)))return;
        const pct=L.pct/100;
        if(L.stat==='atk')c.atk=Math.round(c.atk*(1+pct));
        else if(L.stat==='hp'){c.maxHp=Math.round(c.maxHp*(1+pct));c.hp=c.maxHp;}
        else if(L.stat==='def')c.def=Math.round(c.def*(1+pct));
        else if(L.stat==='hpdef'){c.maxHp=Math.round(c.maxHp*(1+pct));c.hp=c.maxHp;c.def=Math.round(c.def*(1+pct));}
        else if(L.stat==='spd')c.spd=Math.round(c.spd*(1+pct));
        else if(L.stat==='cdmg')c.cdmg+=L.pct;
        else if(L.stat==='crit')c.crit=Math.min(98,c.crit+L.pct);
        else if(L.stat==='atkcrit'){c.atk=Math.round(c.atk*(1+pct));c.crit=Math.min(98,c.crit+Math.round(L.pct*0.6));}
      });
    });
  }
  function leaderEffectsFor(unitId,S){
    const u=window.UNITS[unitId]; if(!u)return[];
    const o=S&&S.owned?S.owned[unitId]:null;
    if(o&&o.lr&&u.lrLeaderEffects)return u.lrLeaderEffects;
    if(u.leaderEffects)return u.leaderEffects;
    return u.leader?[u.leader]:[];
  }
  function leaderTextFor(unitId,S){
    const u=window.UNITS[unitId]; if(!u)return'無';
    const o=S&&S.owned?S.owned[unitId]:null;
    return (o&&o.lr&&u.lrLeaderText)?u.lrLeaderText:u.leaderText;
  }

  function makeCombatantFromOwned(unitId, side, slotIdx, S) {
    const u = window.UNITS[unitId];
    const st = window.Growth.calcUnitStats(unitId, S);
    const c = {
      uid: `${side}_${slotIdx}_${unitId}`,
      unitId: u.id,
      side,
      slotIdx,
      name: u.name,
      code: u.code,
      attr: u.attr, attrs: st.attrs||[u.attr],
      role: u.role,
      rarity: st.rarity||u.rarity,
      gif: u.gif,
      thumb: u.thumb,
      maxHp: st.hp,
      hp: st.hp,
      atk: st.atk,
      def: st.def,
      spd: st.spd,
      crit: st.crit,
      cdmg: st.cdmg,
      evo: st.evo,
      awaken: st.awaken,
      skillLv: st.skillLv,
      s1: u.s1,
      s2: u.s2,
      s2Type: u.s2Type,
      s2Cd: 0,
      s3: st.supportSkill ? st.supportSkill.name : null,
      s3Type: st.supportSkill ? st.supportSkill.type : null,
      s3SkillLv: st.supportSkill ? st.supportSkill.skillLv : 1,
      s3Cd: 0,
      atb: (st.awaken >= 1 && u.role === 'speed') ? 35 : Math.floor(Math.random() * 14),
      shield: (st.awaken >= 1 && u.role === 'tank') ? Math.round(st.hp * 0.2) : 0,
      buffs: { atkUp: 0, defUp: 0, spdUp: 0 },
      debuffs: { defDown: 0, burn: 0, stun: 0 },
      alive: true,
    };
    return c;
  }

  function makeEnemyCombatant(unitId, powerTarget, isBoss, slotIdx, customName) {
    const u = window.UNITS[unitId] || window.UNITS[0];
    // Scale stats smoothly from target power
    const scale = Math.max(0.7, powerTarget / (isBoss ? 1400 : 2800));
    const maxHp = Math.round((isBoss ? 5200 : 2100) * Math.pow(scale,0.45) * (u.role === 'tank' ? 1.2 : 1.0));
    const atk   = Math.round((isBoss ? 220 : 145) * Math.pow(scale, 0.42));
    const def   = Math.round((isBoss ? 105 : 75)  * Math.pow(scale, 0.22));
    const spd   = Math.round(u.spd * (isBoss ? 1.04 : 0.94));
    return {
      uid: `enemy_${slotIdx}_${unitId}`,
      unitId: u.id,
      side: 'enemy',
      slotIdx,
      name: customName || (isBoss ? `【BOSS】${u.name}` : u.name),
      code: u.code,
      attr: u.attr, attrs:[u.attr],
      role: u.role,
      rarity: isBoss ? 'UR' : u.rarity,
      gif: u.gif,
      thumb: u.thumb,
      isBoss: !!isBoss,
      maxHp,
      hp: maxHp,
      atk,
      def,
      spd,
      crit: isBoss ? 18 : 10,
      cdmg: 150,
      evo: !!isBoss,
      awaken: isBoss ? 1 : 0,
      skillLv: isBoss ? 3 : 1,
      s1: u.s1,
      s2: u.s2,
      s2Type: u.s2Type,
      s2Cd: isBoss ? 1 : 2,
      s3: null,
      s3Type: null,
      s3Cd: 0,
      atb: Math.floor(Math.random() * 18),
      shield: 0,
      buffs: { atkUp: 0, defUp: 0, spdUp: 0 },
      debuffs: { defDown: 0, burn: 0, stun: 0 },
      alive: true,
    };
  }

  function start(cfg, S, onUpdate, onFinish) {
    stop();
    onUpdateCb = onUpdate;
    onFinishCb = onFinish;

    const squadIds = (cfg.squadIds || S.squad).filter(id => id !== null && id !== undefined && S.owned[id]);
    if (squadIds.length === 0) return false;

    const allies = squadIds.map((id, i) => makeCombatantFromOwned(id, 'ally', i, S));
    const leaderIds = cfg.leaderIds && cfg.leaderIds.length ? cfg.leaderIds : [squadIds[0]];
    leaderIds.forEach(lid=>applyLeaderEffects(allies,leaderEffectsFor(lid,S)));
    const leaderUnit = window.UNITS[leaderIds[0]];

    const enemies = cfg.enemies.map((e, i) =>
      makeEnemyCombatant(e.unitId, e.power, e.isBoss, i, e.name)
    );

    state = {
      title: cfg.title,
      subtitle: cfg.subtitle || '',
      bg: cfg.bg || 'assets/img/bg_space_fortress.webp',
      mode: cfg.mode || 'boss', // boss | special | tower | arena
      meta: cfg.meta || {},
      allies,
      enemies,
      leaderText: leaderIds.map(lid=>`${window.UNITS[lid].name}：${leaderTextFor(lid,S)}`).join(' ＋ '),
      selectedEnemyUid: enemies[0].uid,
      activeUid: null,
      awaitingCommand: false,
      auto: cfg.auto !== undefined ? cfg.auto : (S.battleAuto !== false),
      speed: S.battleSpeed || 1,
      turnCount: 0,
      finished: false,
      won: false,
      logs: [`⚔️ 戰鬥開始！${cfg.title}`, `👑 隊長技能發動：${leaderIds.map(lid=>leaderTextFor(lid,S)).join(' ＋ ')}`],
      lastAction: null, // { actor, skillName, gif, text, effects: [{uid, text, kind}] }
    };

    if (onUpdateCb) onUpdateCb(state);
    scheduleTick();
    return true;
  }

  function stop() {
    if (timer) { clearTimeout(timer); timer = null; }
  }

  function setAuto(flag) {
    if (!state) return;
    state.auto = !!flag;
    if (state.awaitingCommand && state.auto) {
      const actor = findByUid(state.activeUid);
      if (actor) executeAutoAction(actor);
    }
    if (onUpdateCb) onUpdateCb(state);
  }

  function setSpeed(spd) {
    if (!state) return;
    state.speed = spd;
    if (onUpdateCb) onUpdateCb(state);
  }

  function selectTarget(uid) {
    if (!state) return;
    const target = state.enemies.find(e => e.uid === uid && e.alive);
    if (target) {
      state.selectedEnemyUid = uid;
      if (onUpdateCb) onUpdateCb(state);
    }
  }

  function findByUid(uid) {
    if (!state) return null;
    return state.allies.find(c => c.uid === uid) || state.enemies.find(c => c.uid === uid);
  }

  function addLog(msg) {
    if (!state) return;
    state.logs.unshift(msg);
    if (state.logs.length > 30) state.logs.length = 30;
  }

  function scheduleTick() {
    stop();
    if (!state || state.finished) return;
    const delay = state.speed === 3 ? 65 : state.speed === 2 ? 120 : 210;
    timer = setTimeout(tickATB, delay);
  }

  function tickATB() {
    if (!state || state.finished || state.awaitingCommand) return;
    const allAlive = [...state.allies, ...state.enemies].filter(c => c.alive);
    if (allAlive.length === 0) return;

    // Advance ATB gauges until at least one unit hits 100
    let ready = null;
    for (let step = 0; step < 20; step++) {
      allAlive.forEach(c => {
        const effSpd = c.spd * (c.buffs.spdUp > 0 ? 1.25 : 1.0);
        c.atb += effSpd * 0.14;
      });
      const candidates = allAlive.filter(c => c.atb >= 100).sort((a, b) => b.atb - a.atb);
      if (candidates.length > 0) {
        ready = candidates[0];
        break;
      }
    }
    if (!ready) {
      if (onUpdateCb) onUpdateCb(state);
      scheduleTick();
      return;
    }

    ready.atb = Math.max(0, ready.atb - 100);
    state.turnCount++;
    state.activeUid = ready.uid;

    // Start-of-turn passives & DOTs
    if (ready.awaken >= 1 && ready.role === 'support') {
      const team = ready.side === 'ally' ? state.allies : state.enemies;
      team.filter(a => a.alive).forEach(a => {
        const healAmt = Math.round(a.maxHp * 0.06);
        a.hp = Math.min(a.maxHp, a.hp + healAmt);
      });
    }

    if (ready.debuffs.burn > 0) {
      const burnDmg = Math.max(1, Math.round(ready.maxHp * 0.08));
      ready.hp = Math.max(1, ready.hp - burnDmg);
      ready.debuffs.burn--;
      addLog(`🔥 ${ready.name} 受到高熱燃燒 -${burnDmg} HP`);
    }

    // Check stun
    if (ready.debuffs.stun > 0) {
      ready.debuffs.stun--;
      decrementTimers(ready);
      addLog(`⚡ ${ready.name} 處於電磁麻痺狀態，無法行動！`);
      state.lastAction = { actor: ready, skillName: '麻痺中', gif: ready.gif, effects: [{ uid: ready.uid, text: 'STUN!', kind: 'debuff' }] };
      if (onUpdateCb) onUpdateCb(state);
      timer = setTimeout(scheduleTick, state.speed === 3 ? 250 : state.speed === 2 ? 420 : 650);
      return;
    }

    if (ready.side === 'ally' && !state.auto) {
      // Ensure valid target selected
      if (!state.enemies.some(e => e.uid === state.selectedEnemyUid && e.alive)) {
        const first = state.enemies.find(e => e.alive);
        if (first) state.selectedEnemyUid = first.uid;
      }
      state.awaitingCommand = true;
      if (onUpdateCb) onUpdateCb(state);
    } else {
      executeAutoAction(ready);
    }
  }

  function decrementTimers(c) {
    if (c.s2Cd > 0) c.s2Cd--;
    if (c.s3Cd > 0) c.s3Cd--;
    if (c.buffs.atkUp > 0) c.buffs.atkUp--;
    if (c.buffs.defUp > 0) c.buffs.defUp--;
    if (c.buffs.spdUp > 0) c.buffs.spdUp--;
    if (c.debuffs.defDown > 0) c.debuffs.defDown--;
  }

  function executeAutoAction(actor) {
    const friends = actor.side === 'ally' ? state.allies.filter(c => c.alive) : state.enemies.filter(c => c.alive);
    const foes = actor.side === 'ally' ? state.enemies.filter(c => c.alive) : state.allies.filter(c => c.alive);
    if (foes.length === 0) return checkEnd();

    // Smart AI chooses skill 3 or 2 when off cooldown (prioritize heal when ally < 65% HP)
    let chosenSlot = 1;
    const needHeal = friends.some(f => f.hp / f.maxHp < 0.65);
    if (actor.s3 && actor.s3Cd === 0 && (actor.s3Type !== 'heal' || needHeal)) {
      chosenSlot = 3;
    } else if (actor.s2Cd === 0 && (actor.s2Type !== 'heal' || needHeal)) {
      chosenSlot = 2;
    }

    // Target lowest HP% or selected enemy
    let target = foes[0];
    if (actor.side === 'ally') {
      const sel = foes.find(e => e.uid === state.selectedEnemyUid);
      target = sel || foes.sort((a, b) => a.hp - b.hp)[0];
    } else {
      target = foes[Math.floor(Math.random() * foes.length)];
    }
    performSkill(actor, chosenSlot, target);
  }

  function useCommand(slot) {
    if (!state || !state.awaitingCommand || state.finished) return;
    const actor = findByUid(state.activeUid);
    if (!actor || actor.side !== 'ally') return;
    if (slot === 2 && actor.s2Cd > 0) return;
    if (slot === 3 && (!actor.s3 || actor.s3Cd > 0)) return;
    const target = state.enemies.find(e => e.uid === state.selectedEnemyUid && e.alive) || state.enemies.find(e => e.alive);
    state.awaitingCommand = false;
    performSkill(actor, slot, target);
  }

  function computeDamage(actor, target, mult, skillLv, extra) {
    const effAtk = actor.atk * (actor.buffs.atkUp > 0 ? 1.30 : 1.0);
    let effDef = target.def * (target.buffs.defUp > 0 ? 1.35 : 1.0) * (target.debuffs.defDown > 0 ? 0.70 : 1.0);
    if (extra && extra.pierce) effDef *= (1 - extra.pierce);

    const attrMult = window.getAttrMult(actor.attrs||actor.attr, target.attrs||target.attr);
    const lvMult = 1 + ((skillLv || 1) - 1) * 0.12;
    // Mamodan Evolution passive: +30% Crit Rate against advantaged attribute!
    let critRate = actor.crit + ((extra && extra.critBonus) || 0) + (actor.evo && attrMult > 1 ? 30 : 0);
    const isCrit = Math.random() * 100 < critRate;
    const critMult = isCrit ? (actor.cdmg / 100) : 1.0;

    let raw = (effAtk * mult * lvMult) * (240 / (240 + effDef)) * attrMult * critMult * (0.93 + Math.random() * 0.14);
    if (target.awaken >= 1 && target.role === 'tank') raw *= 0.88;
    const dmg = Math.max(1, Math.round(raw));
    return { dmg, isCrit, attrMult };
  }

  function applyDamage(target, dmg) {
    let rem = dmg;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, rem);
      target.shield -= absorbed;
      rem -= absorbed;
    }
    target.hp = Math.max(0, target.hp - rem);
    if (target.hp <= 0) {
      target.alive = false;
      target.atb = 0;
    }
    return rem;
  }

  function performSkill(actor, slot, mainTarget) {
    const friends = actor.side === 'ally' ? state.allies.filter(c => c.alive) : state.enemies.filter(c => c.alive);
    const foes = actor.side === 'ally' ? state.enemies.filter(c => c.alive) : state.allies.filter(c => c.alive);
    const effects = [];

    let skillName = actor.s1;
    let skillTypeKey = null;
    let skillLv = actor.skillLv || 1;

    if (slot === 2) {
      skillName = actor.s2;
      skillTypeKey = actor.s2Type;
      const cfg = window.SKILL_TYPES[skillTypeKey] || window.SKILL_TYPES.burst;
      actor.s2Cd = Math.max(1, cfg.cd - (skillLv >= 5 ? 1 : 0)) + 1; // +1 because decrementTimers runs at end
    } else if (slot === 3) {
      skillName = `[支援] ${actor.s3}`;
      skillTypeKey = actor.s3Type;
      skillLv = actor.s3SkillLv || 1;
      const cfg = window.SKILL_TYPES[skillTypeKey] || window.SKILL_TYPES.burst;
      actor.s3Cd = Math.max(1, cfg.cd - (skillLv >= 5 ? 1 : 0)) + 1;
    }

    if (!skillTypeKey) {
      // Skill 1 basic attack
      const t = mainTarget || foes[0];
      if (t) {
        const { dmg, isCrit, attrMult } = computeDamage(actor, t, 1.0, skillLv, null);
        applyDamage(t, dmg);
        isCrit ? window.SFX.crit() : window.SFX.beam();
        const tag = isCrit ? 'CRIT! ' : attrMult > 1 ? 'WEAK! ' : '';
        effects.push({ uid: t.uid, text: `${tag}-${dmg}`, kind: isCrit ? 'crit' : attrMult > 1 ? 'weak' : 'dmg' });
        addLog(`${actor.side === 'ally' ? '🟦' : '🟥'} ${actor.name} 使用【${skillName}】對 ${t.name} 造成 ${dmg}${isCrit ? ' (會心!)' : ''}${attrMult > 1 ? ' (克制!)' : ''} 傷害`);
      }
    } else {
      const cfg = window.SKILL_TYPES[skillTypeKey] || window.SKILL_TYPES.burst;
      if (cfg.target === 'all_ally') {
        if (skillTypeKey === 'heal') {
          window.SFX.heal();
          friends.forEach(f => {
            const h = Math.round(f.maxHp * cfg.mult * (1 + (skillLv - 1) * 0.08));
            f.hp = Math.min(f.maxHp, f.hp + h);
            f.debuffs.burn = 0; f.debuffs.defDown = 0;
            f.buffs.atkUp = Math.max(f.buffs.atkUp, 2);
            effects.push({ uid: f.uid, text: `+${h} HP`, kind: 'heal' });
          });
          addLog(`💚 ${actor.name} 發動【${skillName}】全體大幅修復並強化攻擊！`);
        } else if (skillTypeKey === 'shield') {
          window.SFX.buff();
          friends.forEach(f => {
            const sh = Math.round(f.maxHp * cfg.mult * (1 + (skillLv - 1) * 0.08));
            f.shield = Math.max(f.shield, sh);
            f.buffs.defUp = Math.max(f.buffs.defUp, 3);
            effects.push({ uid: f.uid, text: `🛡️+${sh}`, kind: 'buff' });
          });
          addLog(`🛡️ ${actor.name} 發動【${skillName}】展開全體 I力場護盾！`);
        } else if (skillTypeKey === 'buff_atk') {
          window.SFX.buff();
          friends.forEach(f => {
            f.buffs.atkUp = Math.max(f.buffs.atkUp, 3);
            f.atb = Math.min(99, f.atb + 20);
            effects.push({ uid: f.uid, text: 'ATK↑', kind: 'buff' });
          });
          addLog(`🔥 ${actor.name} 發動【${skillName}】全體攻擊力大幅提升！`);
        } else if (skillTypeKey === 'buff_spd') {
          window.SFX.buff();
          friends.forEach(f => {
            f.buffs.spdUp = Math.max(f.buffs.spdUp, 3);
            f.atb = Math.min(99, f.atb + 30);
            effects.push({ uid: f.uid, text: 'SPD↑', kind: 'buff' });
          });
          addLog(`⚡ ${actor.name} 發動【${skillName}】全體高速推進加速！`);
        }
      } else {
        const targets = cfg.target === 'all_enemy' ? foes : [mainTarget || foes[0]].filter(Boolean);
        let totalDealt = 0;
        let anyCrit = false;
        targets.forEach(t => {
          const { dmg, isCrit, attrMult } = computeDamage(actor, t, cfg.mult, skillLv, cfg);
          applyDamage(t, dmg);
          totalDealt += dmg;
          if (isCrit) anyCrit = true;
          const tag = isCrit ? 'CRIT! ' : attrMult > 1 ? 'WEAK! ' : '';
          effects.push({ uid: t.uid, text: `${tag}-${dmg}`, kind: isCrit ? 'crit' : attrMult > 1 ? 'weak' : 'dmg' });

          if (t.alive) {
            if (skillTypeKey === 'debuff_def') { t.debuffs.defDown = 2; effects.push({ uid: t.uid, text: 'DEF↓', kind: 'debuff' }); }
            if (skillTypeKey === 'burn') { t.debuffs.burn = 2; effects.push({ uid: t.uid, text: '🔥燃燒', kind: 'debuff' }); }
            if (skillTypeKey === 'stun' && Math.random() < 0.70) {
              t.debuffs.stun = 1;
              t.atb = Math.max(0, t.atb - 40);
              effects.push({ uid: t.uid, text: '⚡麻痺', kind: 'debuff' });
            }
          }
        });
        if (skillTypeKey === 'vamp' && totalDealt > 0) {
          const heal = Math.round(totalDealt * 0.45);
          actor.hp = Math.min(actor.maxHp, actor.hp + heal);
          effects.push({ uid: actor.uid, text: `+${heal}`, kind: 'heal' });
        }
        anyCrit ? window.SFX.crit() : window.SFX.beam();
        addLog(`💥 ${actor.name} 釋放必殺【${skillName}】合計造成 ${totalDealt} 傷害！`);
      }
    }

    // Attacker Awakening passive: 25% chance to gain +25% ATB after acting!
    if (actor.alive && actor.awaken >= 1 && actor.role === 'attacker' && Math.random() < 0.25) {
      actor.atb = Math.min(95, actor.atb + 25);
      addLog(`⚡ ${actor.name} 觸發覺醒【王牌追擊】行動條 +25%！`);
    }

    decrementTimers(actor);

    state.lastAction = {
      actor,
      skillName,
      cmdNum: slot,
      skillType: skillTypeKey || 'basic',
      gif: actor.gif,
      effects,
      ts: Date.now(),
    };

    if (checkEnd()) return;
    if (onUpdateCb) onUpdateCb(state);
    const pause = state.speed === 3 ? 280 : state.speed === 2 ? 520 : 880;
    timer = setTimeout(scheduleTick, pause);
  }

  function checkEnd() {
    if (!state) return true;
    const alliesAlive = state.allies.some(c => c.alive);
    const enemiesAlive = state.enemies.some(c => c.alive);
    if (!alliesAlive || !enemiesAlive) {
      stop();
      state.finished = true;
      state.won = enemiesAlive === false;
      state.awaitingCommand = false;
      state.won ? window.SFX.win() : window.SFX.lose();
      addLog(state.won ? '🏆 戰鬥勝利！！目標全數殲滅！' : '💀 小隊全滅…請先強化機體與裝備後再戰！');
      if (onUpdateCb) onUpdateCb(state);
      if (onFinishCb) onFinishCb(state);
      return true;
    }
    return false;
  }

  return {
    start,
    stop,
    setAuto,
    setSpeed,
    selectTarget,
    useCommand,
    getState: () => state,
  };
})();
