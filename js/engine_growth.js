// SD Gundam Dungeon+ — Mamodan-Faithful Unit Growth, Support Inheritance, Gear & Tablet Engine

window.Growth = (function () {
  function defaultOwned(unitId) {
    return {
      lv: 1,
      plus: { hp: 0, atk: 0, def: 0, spd: 0 }, // Max total 99 + pot*10
      evo: false,
      pot: 0,        // 潛在解放 0..5
      dupes: 0,      // 重複機體碎片
      awaken: 0,     // 覺醒 0..3
      skillLv: 1,    // 技能等級 1..5
      supportId: null, // 同屬性技能支援機體ID
      weaponId: null,  // 裝備ID (weapon slot)
      armorId: null,   // 裝備ID (armor slot)
      tablets: [null, null, null], // 石版 3格
      auxId: null, lr:false, lrDupes:0, lub:{hp:0,atk:0,def:0,spd:0},
    };
  }

  function getPlusTotal(o) {
    if (!o || !o.plus) return 0;
    return (o.plus.hp || 0) + (o.plus.atk || 0) + (o.plus.def || 0) + (o.plus.spd || 0);
  }

  function getPlusCap(o) {
    return 99 + ((o && o.pot) ? o.pot * 10 : 0) + ((o && o.lr) ? 20 : 0);
  }

  function getMaxLv(o) {
    return (o && o.lr) ? 80 : (o && o.evo) ? 70 : 50;
  }

  function lvUpCost(lv) {
    return Math.round(90 + lv * lv * 14);
  }

  function plusCost(curTotal) {
    return Math.round(140 + curTotal * 32);
  }

  // Compute single equipment's concrete stat contribution
  function getEquipStats(eq, forUnitId) {
    const res = { hp: 0, atk: 0, def: 0, spd: 0, crit: 0, cdmg: 0, hpPct: 0, atkPct: 0, defPct: 0 };
    if (!eq) return res;
    const exclusiveMult = (eq.exclusiveUnitId !== null && eq.exclusiveUnitId !== undefined && eq.exclusiveUnitId === forUnitId) ? 1.25 : 1.0;
    const enhMult = 1 + (eq.lv || 0) * 0.08 + (eq.temper || 0) * 0.06;
    const totalMult = enhMult * exclusiveMult;

    res[eq.mainStat] = (res[eq.mainStat] || 0) + Math.round(eq.mainVal * totalMult);
    (eq.subs || []).forEach(sub => {
      const v = Math.round(sub.val * (1 + (eq.temper || 0) * 0.04) * exclusiveMult);
      res[sub.stat] = (res[sub.stat] || 0) + v;
    });
    return res;
  }

  function unitAttrs(unitId,S){
    const u=window.UNITS[unitId]; if(!u) return [];
    const o=S&&S.owned?S.owned[unitId]:null;
    if(o&&o.lr&&window.LR_UNITS&&window.LR_UNITS[unitId]) return [...window.LR_UNITS[unitId].attrs];
    return [u.attr];
  }
  function effectiveRarity(unitId,S){
    const u=window.UNITS[unitId]; const o=S&&S.owned?S.owned[unitId]:null;
    return (o&&o.lr)?'LR':(u?u.rarity:'R');
  }
  function createAuxPart(attr,rarity,S){
    const attrs=['fire','water','wind','light','dark'];
    const a=attrs.includes(attr)?attr:attrs[Math.floor(Math.random()*attrs.length)];
    const tpl=window.AUX_PART_TEMPLATES[Math.floor(Math.random()*window.AUX_PART_TEMPLATES.length)];
    const mult={SR:1,UR:1.45,LR:1.9}[rarity]||1;
    const part={id:'aux_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6),name:`${rarity}・${window.ATTRS[a].name}屬${tpl.name}`,icon:tpl.icon,attr:a,rarity,stat:tpl.stat,val:Math.max(1,Math.round(tpl.base*mult*(0.9+Math.random()*0.25))),equippedBy:null};
    if(!Array.isArray(S.auxParts))S.auxParts=[];
    S.auxParts.push(part); return part;
  }
  // Compute full effective stats for a unit
  function calcUnitStats(unitId, S, isSupportRecursion = false) {
    const u = window.UNITS[unitId];
    if (!u) return null;
    const o = (S && S.owned && S.owned[unitId]) ? S.owned[unitId] : defaultOwned(unitId);

    const lv = o.lv || 1;
    const evoMult = o.evo ? 1.28 : 1.0;
    const potMult = 1 + (o.pot || 0) * 0.06;
    const awkMult = 1 + (o.awaken || 0) * 0.05;
    const lrMult = o.lr ? 1.18 : 1.0;
    const dexCount = S && S.owned ? Object.keys(S.owned).length : 1;
    const dexMult = 1 + dexCount * 0.003; // 圖鑑收集全隊加成!

    // Base + level growth
    let hp  = u.hp  * (1 + (lv - 1) * 0.068) * evoMult * potMult * awkMult * dexMult * lrMult;
    let atk = u.atk * (1 + (lv - 1) * 0.065) * evoMult * potMult * awkMult * dexMult * lrMult;
    let def = u.def * (1 + (lv - 1) * 0.060) * evoMult * potMult * awkMult * dexMult * lrMult;
    let spd = u.spd + (lv - 1) * 0.45 + (o.evo ? 8 : 0) + (o.awaken || 0) * 3 + (o.lr ? 6 : 0);
    let crit = u.crit + (o.evo ? 5 : 0) + (o.lr ? 3 : 0);
    let cdmg = 150 + (o.pot || 0) * 4 + (o.lr ? 15 : 0);

    // Status +Points
    const p = o.plus || { hp: 0, atk: 0, def: 0, spd: 0 };
    const lub=o.lub||{hp:0,atk:0,def:0,spd:0};
    hp  += p.hp*26 + (lub.hp||0)*52;
    atk += p.atk*7 + (lub.atk||0)*14;
    def += p.def*4.5 + (lub.def||0)*9;
    spd += p.spd*0.7 + (lub.spd||0)*1.4;

    // Skill Support Inheritance (Mamodan signature: if Support unit is Evolved, inherit 50% of its +Points & 10% base stats!)
    let supportSkill = null;
    if (!isSupportRecursion && o.supportId !== null && o.supportId !== undefined && S && S.owned && S.owned[o.supportId]) {
      const su = window.UNITS[o.supportId];
      const so = S.owned[o.supportId];
      if (su && so && unitAttrs(o.supportId,S).some(a=>unitAttrs(unitId,S).includes(a))) {
        supportSkill = {
          unitId: su.id,
          unitName: su.name,
          name: su.s2,
          type: su.s2Type,
          skillLv: so.skillLv || 1,
        };
        if (so.evo) {
          const sp = so.plus || { hp: 0, atk: 0, def: 0, spd: 0 };
          hp  += sp.hp * 13 + su.hp * 0.12;
          atk += sp.atk * 3.5 + su.atk * 0.12;
          def += sp.def * 2.25 + su.def * 0.12;
          spd += sp.spd * 0.35;
        } else {
          hp  += su.hp * 0.06;
          atk += su.atk * 0.06;
        }
      }
    }

    // Equipment bonuses
    let hpPct = 0, atkPct = 0, defPct = 0;
    const eqList = (S && S.equips) ? S.equips : [];
    [o.weaponId, o.armorId].forEach(eid => {
      if (!eid) return;
      const eq = eqList.find(x => x.id === eid);
      if (!eq) return;
      const st = getEquipStats(eq, unitId);
      hp += st.hp; atk += st.atk; def += st.def; spd += st.spd;
      crit += st.crit; cdmg += st.cdmg;
      hpPct += st.hpPct; atkPct += st.atkPct; defPct += st.defPct;
    });

    // Tablet (石版) bonuses
    const tabList = (S && S.tablets) ? S.tablets : [];
    (o.tablets || []).forEach(tid => {
      if (!tid) return;
      const tb = tabList.find(x => x.id === tid);
      if (!tb) return;
      if (tb.stat === 'hpPct') hpPct += tb.val;
      else if (tb.stat === 'atkPct') atkPct += tb.val;
      else if (tb.stat === 'defPct') defPct += tb.val;
      else if (tb.stat === 'spd') spd += tb.val;
      else if (tb.stat === 'crit') crit += tb.val;
      else if (tb.stat === 'cdmg') cdmg += tb.val;
    });

    // Attribute auxiliary part (UR/LR only; same-attr x1.5, capped by template values)
    if(o.auxId && (u.rarity==='UR'||o.lr)){
      const part=(S.auxParts||[]).find(x=>x.id===o.auxId);
      if(part){
        const v=part.val*(unitAttrs(unitId,S).includes(part.attr)?1.5:1);
        if(part.stat==='hpPct')hpPct+=v; else if(part.stat==='atkPct')atkPct+=v; else if(part.stat==='defPct')defPct+=v;
        else if(part.stat==='spd')spd+=v; else if(part.stat==='crit')crit+=v; else if(part.stat==='cdmg')cdmg+=v;
      }
    }
    // Awakening role passive static bonuses
    if ((o.awaken || 0) >= 1) {
      if (u.role === 'attacker') cdmg += 25;
      if (u.role === 'speed') spd *= 1.12;
    }

    hp  = Math.round(hp  * (1 + hpPct / 100));
    atk = Math.round(atk * (1 + atkPct / 100));
    def = Math.round(def * (1 + defPct / 100));
    spd = Math.round(spd);
    crit = Math.min(95, Math.round(crit));
    cdmg = Math.round(cdmg);

    const power = Math.round(hp * 0.28 + atk * 2.6 + def * 1.9 + spd * 3.8 + crit * 8 + (cdmg - 150) * 3);

    return {
      hp, atk, def, spd, crit, cdmg, power,
      lv, maxLv: getMaxLv(o),
      plusTotal: getPlusTotal(o), plusCap: getPlusCap(o),
      evo: !!o.evo, pot: o.pot || 0, awaken: o.awaken || 0,
      skillLv: o.skillLv || 1,
      supportSkill, lubTotal:Object.values(o.lub||{}).reduce((a,b)=>a+(b||0),0), lr:!!o.lr, attrs:unitAttrs(unitId,S), rarity:effectiveRarity(unitId,S),
    };
  }

  function calcSquadPower(squadIds, S) {
    return (squadIds || []).reduce((sum, id) => {
      if (id === null || id === undefined || !S.owned[id]) return sum;
      const st = calcUnitStats(id, S);
      return sum + (st ? st.power : 0);
    }, 0);
  }

  // Forge a new piece of Gundam Equipment from Material Cores
  function craftEquipment(rarityKey, typeId, S) {
    const rInfo = window.EQUIP_RARITIES[rarityKey];
    const tInfo = typeId
      ? window.EQUIP_TYPES.find(t => t.id === typeId)
      : window.EQUIP_TYPES[Math.floor(Math.random() * window.EQUIP_TYPES.length)];
    if (!rInfo || !tInfo) return { ok: false, msg: '無效的裝備配方' };

    const needMats = rarityKey==='LR'?12:5;
    const matKey = rInfo.costMat;
    if ((S.items[matKey] || 0) < needMats) {
      return { ok: false, msg: `${rarityKey} 開發素材核心不足（需要 ${needMats} 個，目前 ${S.items[matKey] || 0}）` };
    }
    if(rarityKey==='LR'&&(S.items.engraveStone||0)<2)return{ok:false,msg:'LR鍛造需要刻印石 ×2'};
    S.items[matKey] -= needMats; if(rarityKey==='LR')S.items.engraveStone-=2;

    const baseMain = { atk: 42, def: 32, hp: 280, spd: 11 }[tInfo.mainStat] || 35;
    const roll = 0.85 + Math.random() * 0.35; // 裝備厳選隨機數值 85% ~ 120%
    const mainVal = Math.round(baseMain * rInfo.mult * roll);

    const subs = [];
    const pool = [...tInfo.subPool];
    for (let i = 0; i < rInfo.subCount && pool.length > 0; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      const stat = pool.splice(idx, 1)[0];
      const baseSub = { hp: 130, atk: 20, def: 16, spd: 5, crit: 4, cdmg: 9, hpPct: 5, atkPct: 5, defPct: 5 }[stat] || 5;
      const val = Math.max(1, Math.round(baseSub * (0.7 + rInfo.mult * 0.35) * (0.85 + Math.random() * 0.35)));
      subs.push({ stat, val });
    }

    const eq = {
      id: 'eq_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      typeId: tInfo.id,
      slot: tInfo.slot,
      name: `${rarityKey}・${tInfo.name}`,
      icon: tInfo.icon,
      rarity: rarityKey,
      mainStat: tInfo.mainStat,
      mainVal,
      subs,
      lv: 0,
      temper: 0,
      exclusiveUnitId: null,
      equippedBy: null,
    };
    S.equips.push(eq);
    S.stats.crafted = (S.stats.crafted || 0) + 1;
    return { ok: true, eq, msg: `鍛造成功！獲得【${eq.name}】(${window.STAT_LABELS[eq.mainStat]} +${eq.mainVal})` };
  }

  // Generate a Tablet (石版) drop from MA Boss Dungeon
  function createTablet(rarityKey, S) {
    const rMult = { R: 1.0, SR: 1.45, SSR: 2.0, UR: 2.8, LR: 3.9 }[rarityKey] || 1.0;
    const tpl = window.TABLET_TEMPLATES[Math.floor(Math.random() * window.TABLET_TEMPLATES.length)];
    const val = Math.round(tpl.base * rMult * (0.88 + Math.random() * 0.25));
    const tab = {
      id: 'tb_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      name: `${rarityKey}・${tpl.name}`,
      icon: tpl.icon,
      rarity: rarityKey,
      stat: tpl.stat,
      val,
      equippedBy: null,
    };
    S.tablets.push(tab);
    return tab;
  }

  return {
    defaultOwned,
    getPlusTotal,
    getPlusCap,
    getMaxLv,
    lvUpCost,
    plusCost,
    getEquipStats,
    calcUnitStats,
    calcSquadPower,
    craftEquipment,
    createTablet, unitAttrs, effectiveRarity, createAuxPart,
  };
})();
