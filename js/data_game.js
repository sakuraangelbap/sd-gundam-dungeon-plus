// SD Gundam Dungeon+ — Game Worlds, Dungeons, Gear, Tablets, Arena, Shop & Missions Data

window.ATTRS = {
  fire:  { id: 'fire',  name: '火', label: '火・熱能', color: '#ef4444', bg: 'rgba(239,68,68,.18)',  icon: '🔥', beats: 'wind',  weak: 'water' },
  water: { id: 'water', name: '水', label: '水・光束', color: '#3b82f6', bg: 'rgba(59,130,246,.18)', icon: '💧', beats: 'fire',  weak: 'wind' },
  wind:  { id: 'wind',  name: '風', label: '風・機動', color: '#10b981', bg: 'rgba(16,185,129,.18)', icon: '🌪️', beats: 'water', weak: 'fire' },
  light: { id: 'light', name: '光', label: '光・NT',   color: '#f59e0b', bg: 'rgba(245,158,11,.18)', icon: '✨', beats: 'dark',  weak: 'dark' },
  dark:  { id: 'dark',  name: '暗', label: '暗・壓制', color: '#a855f7', bg: 'rgba(168,85,247,.18)', icon: '🌑', beats: 'light', weak: 'light' },
};

window.ROLES = {
  attacker: { name: '強攻型', icon: '⚔️', recPlus: { atk: 60, spd: 25, hp: 14, def: 0 } },
  tank:     { name: '裝甲型', icon: '🛡️', recPlus: { hp: 50, def: 39, atk: 10, spd: 0 } },
  speed:    { name: '機動型', icon: '⚡', recPlus: { spd: 55, atk: 34, hp: 10, def: 0 } },
  support:  { name: '支援型', icon: '📡', recPlus: { hp: 40, spd: 39, def: 20, atk: 0 } },
};

window.RARITY_ORDER = { R: 1, SR: 2, SSR: 3, UR: 4, LR: 5 };

window.SKILL_TYPES = {
  aoe:        { name: '全體強襲', target: 'all_enemy', mult: 1.45, cd: 3, desc: '對敵方全體造成 145% 屬性傷害' },
  burst:      { name: '單體必殺', target: 'one_enemy', mult: 2.35, cd: 3, desc: '對單體目標造成 235% 超高倍率傷害（無視 20% 防禦）', pierce: 0.2 },
  multi:      { name: '連擊亂舞', target: 'one_enemy', mult: 2.10, hits: 3, cd: 3, desc: '連續 3 段高速斬擊/射擊，合計 210% 傷害且會心率 +20%', critBonus: 20 },
  heal:       { name: '全隊修復', target: 'all_ally',  mult: 0.34, cd: 4, desc: '恢復我方全體 34% 最大HP並解除燃燒/破甲，同時賦予攻擊力提升' },
  buff_atk:   { name: '火力增幅', target: 'all_ally',  mult: 0,    cd: 3, desc: '我方全體攻擊力 +30%（持續 3 回合）並提升行動條 +20%' },
  buff_spd:   { name: '推進加速', target: 'all_ally',  mult: 0,    cd: 3, desc: '我方全體速度 +25%（持續 3 回合）並提升行動條 +30%' },
  shield:     { name: '力場護盾', target: 'all_ally',  mult: 0.28, cd: 4, desc: '為我方全體展開 I力場護盾（吸收 28% 最大HP傷害）並提升防禦 +35%' },
  debuff_def: { name: '裝甲破壞', target: 'all_enemy', mult: 1.25, cd: 3, desc: '對敵方全體造成 125% 傷害並賦予 2 回合防禦力下降 (-30%)' },
  stun:       { name: '電磁麻痺', target: 'one_enemy', mult: 1.75, cd: 3, desc: '造成 175% 傷害，70% 機率令目標暈眩 1 回合並削減行動條 40%' },
  burn:       { name: '高熱灼燒', target: 'all_enemy', mult: 1.30, cd: 3, desc: '對敵方全體造成 130% 傷害並附加 2 回合高熱燃燒（每回合損失 8% HP）' },
  vamp:       { name: '再生吸收', target: 'one_enemy', mult: 1.85, cd: 3, desc: '造成 185% 傷害並將造成傷害的 45% 轉化為自身 HP 回復' },
};

window.AWAKEN_PASSIVES = {
  attacker: { name: '王牌追擊', desc: '會心傷害 +25%，攻擊後 25% 機率回復自身 25% 行動條' },
  tank:     { name: '高達尼姆鐵壁', desc: '開場獲得 20% 最大HP護盾，受到傷害降低 12%' },
  speed:    { name: '三倍速先制', desc: '戰鬥開始時行動條預充 +35%，速度 +12%' },
  support:  { name: '新人類共鳴', desc: '每回合開始恢復我方全體 6% HP，異常抗性 +25%' },
};

// Worlds & Stages (表世界 + 裏世界)
window.WORLDS = [
  {
    id: 'front',
    name: '表世界・宇宙世紀戰線',
    scale: 1.0,
    areas: [
      { id: 'f1', name: '第1區・熔岩殖民地',   cats: ['0079', '08team'], bg: 'assets/img/bg_lava_colony.webp',    bossId: 20,  minions: [2, 24],   recPower: 1200,  matDrop: 'N',  goldBase: 65,  killsReq: 10 },
      { id: 'f2', name: '第2區・星塵暗礁宙域', cats: ['0080', '0083', 'blue'], bg: 'assets/img/bg_space_fortress.webp', bossId: 45,  minions: [29, 58],  recPower: 3800,  matDrop: 'R',  goldBase: 140, killsReq: 10 },
      { id: 'f3', name: '第3區・格里普斯要塞', cats: ['z', 'zz'],      bg: 'assets/img/bg_lunar_base.webp',     bossId: 159, minions: [153, 164],recPower: 8500,  matDrop: 'R',  goldBase: 260, killsReq: 12 },
      { id: 'f4', name: '第4區・阿克西斯決戰', cats: ['xia', 'yu'],    bg: 'assets/img/bg_cyber_rift.webp',     bossId: 124, minions: [125, 142],recPower: 17000, matDrop: 'SR', goldBase: 450, killsReq: 12 },
      { id: 'f5', name: '第5區・流星與自由宙域',cats: ['seed', 'w', 'g', 'x'], bg: 'assets/img/bg_space_fortress.webp', bossId: 92,  minions: [110, 69], recPower: 30000, matDrop: 'SR', goldBase: 720, killsReq: 15 },
      { id: 'f6', name: '第6區・黑歷史神殿',   cats: ['turna', 'ot'],  bg: 'assets/img/bg_trial_tower.webp',    bossId: 99,  minions: [98, 72],  recPower: 52000, matDrop: 'UR', goldBase: 1100,killsReq: 15 },
    ]
  },
  {
    id: 'back',
    name: '裏世界・極限異界地城',
    scale: 2.8,
    areas: [
      { id: 'b1', name: '裏1區・紅蓮溶爐核心', cats: ['0079', '08team'], bg: 'assets/img/bg_lava_colony.webp',    bossId: 22,  minions: [55, 16],  recPower: 85000,  matDrop: 'SR', goldBase: 1800, killsReq: 12 },
      { id: 'b2', name: '裏2區・所羅門惡夢',   cats: ['0083', 'blue'], bg: 'assets/img/bg_space_fortress.webp', bossId: 39,  minions: [49, 63],  recPower: 135000, matDrop: 'SR', goldBase: 2600, killsReq: 12 },
      { id: 'b3', name: '裏3區・新自護絕滅戰', cats: ['z', 'zz'],      bg: 'assets/img/bg_lunar_base.webp',     bossId: 163, minions: [166, 167],recPower: 200000, matDrop: 'UR', goldBase: 3800, killsReq: 15 },
      { id: 'b4', name: '裏4區・虹光奇蹟宙域', cats: ['xia', 'ot'],    bg: 'assets/img/bg_cyber_rift.webp',     bossId: 128, minions: [123, 76], recPower: 300000, matDrop: 'UR', goldBase: 5400, killsReq: 15 },
      { id: 'b5', name: '裏5區・東方不敗武道殿',cats: ['g', 'w', 'x', 'seed'], bg: 'assets/img/bg_trial_tower.webp', bossId: 70,  minions: [66, 118], recPower: 420000, matDrop: 'UR', goldBase: 7600, killsReq: 15 },
      { id: 'b6', name: '裏6區・究極原創MA聖域',cats: ['yu', 'turna'],  bg: 'assets/img/bg_cyber_rift.webp',     bossId: 139, minions: [140, 143],recPower: 600000, matDrop: 'UR', goldBase: 11000,killsReq: 20 },
    ]
  }
  ,{
    id: 'abyss_front', name: '第三世界・深淵表層戰線', scale: 4.2,
    areas: [
      { id:'w3a1',name:'深1區・重炮要塞',cats:['w','seed'],bg:'assets/img/bg_space_fortress.webp',bossId:180,minions:[108,113],recPower:720000,matDrop:'UR',goldBase:15000,killsReq:15},
      { id:'w3a2',name:'深2區・雙頭龍巢穴',cats:['w','g'],bg:'assets/img/bg_lava_colony.webp',bossId:187,minions:[186,66],recPower:850000,matDrop:'UR',goldBase:19000,killsReq:15},
      { id:'w3a3',name:'深3區・地獄死神迴廊',cats:['w','z'],bg:'assets/img/bg_trial_tower.webp',bossId:184,minions:[177,163],recPower:1000000,matDrop:'UR',goldBase:24000,killsReq:18},
      { id:'w3a4',name:'深4區・托魯基斯決鬥場',cats:['w','0083'],bg:'assets/img/bg_lunar_base.webp',bossId:185,minions:[114,49],recPower:1180000,matDrop:'UR',goldBase:30000,killsReq:18},
      { id:'w3a5',name:'深5區・九頭蛇實驗場',cats:['w','yu'],bg:'assets/img/bg_cyber_rift.webp',bossId:182,minions:[139,140],recPower:1380000,matDrop:'UR',goldBase:38000,killsReq:20},
      { id:'w3a6',name:'深6區・零式羽毛聖域',cats:['w','ot'],bg:'assets/img/bg_space_fortress.webp',bossId:183,minions:[175,176],recPower:1620000,matDrop:'UR',goldBase:48000,killsReq:20},
    ]
  },
  {
    id:'mirror',name:'第四世界・鏡像宇宙戰線',scale:6.0,
    areas:[
      {id:'w4a1',name:'鏡1區・逆轉殖民地',cats:['0079','08team'],bg:'assets/img/bg_lava_colony.webp',bossId:72,minions:[20,24],recPower:1780000,matDrop:'UR',goldBase:60000,killsReq:18},
      {id:'w4a2',name:'鏡2區・星塵鏡像',cats:['0080','0083','blue'],bg:'assets/img/bg_space_fortress.webp',bossId:63,minions:[39,45],recPower:1980000,matDrop:'UR',goldBase:75000,killsReq:18},
      {id:'w4a3',name:'鏡3區・格里普斯深層',cats:['z','zz'],bg:'assets/img/bg_lunar_base.webp',bossId:166,minions:[149,163],recPower:2200000,matDrop:'UR',goldBase:92000,killsReq:20},
      {id:'w4a4',name:'鏡4區・阿克西斯重力井',cats:['xia','yu'],bg:'assets/img/bg_cyber_rift.webp',bossId:128,minions:[122,124],recPower:2450000,matDrop:'UR',goldBase:115000,killsReq:20},
      {id:'w4a5',name:'鏡5區・自由與命運交叉',cats:['seed','x'],bg:'assets/img/bg_space_fortress.webp',bossId:92,minions:[118,69],recPower:2720000,matDrop:'UR',goldBase:142000,killsReq:22},
      {id:'w4a6',name:'鏡6區・黑歷史鏡殿',cats:['turna','ot'],bg:'assets/img/bg_trial_tower.webp',bossId:99,minions:[70,76],recPower:3020000,matDrop:'UR',goldBase:175000,killsReq:22},
    ]
  },
  {
    id:'starfall',name:'第五世界・星墜王座戰線',scale:8.5,
    areas:[
      {id:'w5a1',name:'星1區・墜星平原',cats:['g','w'],bg:'assets/img/bg_lava_colony.webp',bossId:181,minions:[180,110],recPower:3818000,matDrop:'UR',goldBase:215000,killsReq:20},
      {id:'w5a2',name:'星2區・王座外環',cats:['seed','x'],bg:'assets/img/bg_space_fortress.webp',bossId:118,minions:[92,66],recPower:4197500,matDrop:'UR',goldBase:260000,killsReq:20},
      {id:'w5a3',name:'星3區・月面王座',cats:['z','zz','xia'],bg:'assets/img/bg_lunar_base.webp',bossId:123,minions:[149,166],recPower:4623000,matDrop:'UR',goldBase:315000,killsReq:22},
      {id:'w5a4',name:'星4區・虹光王座',cats:['ot','yu'],bg:'assets/img/bg_cyber_rift.webp',bossId:76,minions:[75,139],recPower:5083000,matDrop:'UR',goldBase:380000,killsReq:22},
      {id:'w5a5',name:'星5區・原型王座',cats:['w'],bg:'assets/img/bg_trial_tower.webp',bossId:176,minions:[183,184],recPower:5589000,matDrop:'UR',goldBase:460000,killsReq:25},
      {id:'w5a6',name:'星6區・零式王座',cats:['w','turna'],bg:'assets/img/bg_space_fortress.webp',bossId:175,minions:[99,187],recPower:6152500,matDrop:'UR',goldBase:560000,killsReq:25},
    ]
  },
  {
    id:'void',name:'第六世界・虛空裂界戰線',scale:12,
    areas:[
      {id:'w6a1',name:'虛1區・裂界入口',cats:['yu','ot'],bg:'assets/img/bg_cyber_rift.webp',bossId:139,minions:[140,143],recPower:6762000,matDrop:'UR',goldBase:680000,killsReq:22},
      {id:'w6a2',name:'虛2區・無光宙域',cats:['z','zz'],bg:'assets/img/bg_lunar_base.webp',bossId:163,minions:[159,166],recPower:7429000,matDrop:'UR',goldBase:820000,killsReq:22},
      {id:'w6a3',name:'虛3區・深紅虛空',cats:['xia','0083'],bg:'assets/img/bg_lava_colony.webp',bossId:124,minions:[49,63],recPower:8165000,matDrop:'UR',goldBase:990000,killsReq:25},
      {id:'w6a4',name:'虛4區・蒼藍虛空',cats:['seed','blue'],bg:'assets/img/bg_space_fortress.webp',bossId:144,minions:[92,63],recPower:8970000,matDrop:'UR',goldBase:1200000,killsReq:25},
      {id:'w6a5',name:'虛5區・翠風虛空',cats:['w','g'],bg:'assets/img/bg_trial_tower.webp',bossId:178,minions:[183,185],recPower:9867000,matDrop:'UR',goldBase:1450000,killsReq:28},
      {id:'w6a6',name:'虛6區・虛空核心',cats:['turna','ot','w'],bg:'assets/img/bg_cyber_rift.webp',bossId:99,minions:[176,183],recPower:10856000,matDrop:'UR',goldBase:1750000,killsReq:28},
    ]
  },
  {
    id:'genesis',name:'第七世界・創世終焉戰線',scale:17,
    areas:[
      {id:'w7a1',name:'創1區・創世門扉',cats:['0079','seed'],bg:'assets/img/bg_space_fortress.webp',bossId:22,minions:[17,92],recPower:11937000,matDrop:'UR',goldBase:2100000,killsReq:25},
      {id:'w7a2',name:'創2區・終焉熔爐',cats:['g','w'],bg:'assets/img/bg_lava_colony.webp',bossId:110,minions:[180,181],recPower:13133000,matDrop:'UR',goldBase:2550000,killsReq:25},
      {id:'w7a3',name:'創3區・創世月面',cats:['z','xia'],bg:'assets/img/bg_lunar_base.webp',bossId:128,minions:[122,149],recPower:14444000,matDrop:'UR',goldBase:3100000,killsReq:28},
      {id:'w7a4',name:'創4區・雙龍創世',cats:['w'],bg:'assets/img/bg_trial_tower.webp',bossId:179,minions:[186,187],recPower:15893000,matDrop:'UR',goldBase:3750000,killsReq:28},
      {id:'w7a5',name:'創5區・三零式試煉',cats:['w','ot'],bg:'assets/img/bg_cyber_rift.webp',bossId:183,minions:[175,176],recPower:17480000,matDrop:'UR',goldBase:4550000,killsReq:30},
      {id:'w7a6',name:'創6區・創世終焉王座',cats:['turna','ot','yu'],bg:'assets/img/bg_space_fortress.webp',bossId:139,minions:[99,128],recPower:19228000,matDrop:'UR',goldBase:5500000,killsReq:30},
    ]
  }

];

// Special Dungeons (素材王工廠 / 異界覺醒宙域 / 魔王石版殿堂)
window.SPECIAL_DUNGEONS = [
  {
    id: 'mat_factory',
    name: '素材王工廠（裝備鍛造素材）',
    desc: '大量掉落各稀有度「開發素材核心」，用於鍛造 N / R / SR / UR 高達裝備！',
    bg: 'assets/img/bg_lava_colony.webp',
    stamina: 10,
    tiers: [
      { lv: 1, name: '初級工廠', bossId: 19,  minions: [1, 12],   power: 1500,   rewards: { matN: 4, matR: 2, gold: 800 } },
      { lv: 2, name: '中級工廠', bossId: 42,  minions: [36, 51],  power: 7500,   rewards: { matR: 4, matSR: 2, gold: 2400 } },
      { lv: 3, name: '上級工廠', bossId: 162, minions: [157, 158],power: 28000,  rewards: { matSR: 4, matUR: 1, gold: 6500 } },
      { lv: 4, name: '極級素材王',bossId: 49,  minions: [166, 98], power: 95000,  rewards: { matSR: 3, matUR: 3, gold: 18000 } },
    ]
  },
  {
    id: 'awaken_rift',
    name: '異界覺醒宙域（覺醒石 & 技能晶片）',
    desc: '挑戰覺醒強敵，獲得「覺醒石」與「技能強化晶片」，突破機體極限！',
    bg: 'assets/img/bg_cyber_rift.webp',
    stamina: 12,
    tiers: [
      { lv: 1, name: '異界門扉 I',  bossId: 62,  minions: [59, 60],  power: 3500,  rewards: { awakenStone: 3, skillChip: 1, gold: 1200 } },
      { lv: 2, name: '異界裂縫 II', bossId: 85,  minions: [88, 91],  power: 15000, rewards: { awakenStone: 6, skillChip: 2, gold: 3800 } },
      { lv: 3, name: '新人類共鳴 III',bossId: 149, minions: [150, 122],power: 55000, rewards: { awakenStone: 12, skillChip: 4, gold: 11000 } },
      { lv: 4, name: '終極覺醒 IV', bossId: 128, minions: [70, 99],  power: 160000,rewards: { awakenStone: 22, skillChip: 7, gold: 28000 } },
    ]
  },
  {
    id: 'ma_tablet',
    name: '魔王石版殿堂（巨型MA討伐・掉落石版）',
    desc: '討伐傳說級巨型 MA Boss，獲得鑲嵌於機體的強力「核心石版」與潛能核心！',
    bg: 'assets/img/bg_space_fortress.webp',
    stamina: 15,
    tiers: [
      { lv: 1, name: '阿普薩拉斯III 討伐', bossId: 55,  minions: [54, 9],   power: 6000,   tabletRarity: 'R',   rewards: { potCore: 1, gold: 2000 } },
      { lv: 2, name: '重高達要塞 討伐',    bossId: 160, minions: [159, 40], power: 22000,  tabletRarity: 'SR',  rewards: { potCore: 2, gold: 5500 } },
      { lv: 3, name: '露維·捷露 & α阿吉爾',bossId: 39,  minions: [123, 22], power: 75000,  tabletRarity: 'SSR', rewards: { potCore: 3, gold: 15000 } },
      { lv: 4, name: '格羅姆林·福希爾 降臨',bossId: 139, minions: [140, 143],power: 210000, tabletRarity: 'UR',  rewards: { potCore: 5, gold: 40000 } },
      { lv: 5, name: '創世核心・LR石版殿',bossId: 183, minions: [175, 176],power: 950000, tabletRarity: 'LR',  rewards: { potCore: 8, gold: 120000, engraveStone: 2 } },
    ]
  }
  ,{
    id:'equip_extreme',name:'裝備極難關・屬性輔助零件工廠',desc:'極難挑戰！掉落只可裝備於 UR／LR 機體的「屬性輔助零件」，同屬性裝備時效果 ×1.5。',bg:'assets/img/bg_cyber_rift.webp',stamina:20,
    tiers:[
      {lv:1,name:'極難・紅蓮零件爐',bossId:180,minions:[110,176],power:851200,auxAttr:'fire',auxRarity:'UR',auxLRChance:0.25,rewards:{gold:120000,matUR:2}},
      {lv:2,name:'極難・蒼流零件爐',bossId:187,minions:[179,92],power:1097600,auxAttr:'water',auxRarity:'UR',auxLRChance:0.25,rewards:{gold:180000,matUR:3}},
      {lv:3,name:'極難・翠風零件爐',bossId:183,minions:[178,185],power:1433600,auxAttr:'wind',auxRarity:'UR',auxLRChance:0.25,rewards:{gold:260000,matUR:4}},
      {lv:4,name:'極難・聖光零件爐',bossId:175,minions:[122,128],power:1881600,auxAttr:'light',auxRarity:'UR',auxLRChance:0.25,rewards:{gold:380000,matUR:5}},
      {lv:5,name:'極難・深淵零件爐',bossId:184,minions:[177,123],power:2464000,auxAttr:'dark',auxRarity:'UR',auxLRChance:0.5,rewards:{gold:560000,matUR:7,engraveStone:2}},
      {lv:6,name:'極難・創世零件核心',bossId:139,minions:[99,183],power:3248000,auxAttr:'random',auxRarity:'LR',rewards:{gold:850000,matUR:10,engraveStone:3}},
    ]
  }

];

// Equipment Types (6 types matching Mamodan's 劍/斧/弓/靴/兜/盾 -> Gundam Weapons & Armor)
window.EQUIP_TYPES = [
  { id: 'saber',   slot: 'weapon', name: '光束軍刀',   icon: '⚔️', mainStat: 'atk',  subPool: ['crit', 'cdmg', 'spd'] },
  { id: 'rifle',   slot: 'weapon', name: '光束步槍',   icon: '🔫', mainStat: 'atk',  subPool: ['cdmg', 'crit', 'atkPct'] },
  { id: 'axe',     slot: 'weapon', name: '重型光束斧', icon: '🪓', mainStat: 'atk',  subPool: ['hp', 'atkPct', 'def'] },
  { id: 'booster', slot: 'armor',  name: '高機動推進器',icon: '🚀', mainStat: 'spd',  subPool: ['crit', 'atk', 'hp'] },
  { id: 'shield',  slot: 'armor',  name: 'I力場護盾',  icon: '🛡️', mainStat: 'def',  subPool: ['hp', 'hpPct', 'defPct'] },
  { id: 'armor',   slot: 'armor',  name: '高達尼姆裝甲',icon: '🪖', mainStat: 'hp',   subPool: ['def', 'hpPct', 'spd'] },
];

window.EQUIP_RARITIES = {
  N:  { name: 'N',  color: '#94a3b8', mult: 1.0,  subCount: 1, shardYield: 2,  costMat: 'matN' },
  R:  { name: 'R',  color: '#60a5fa', mult: 1.6,  subCount: 2, shardYield: 5,  costMat: 'matR' },
  SR: { name: 'SR', color: '#34d399', mult: 2.5,  subCount: 2, shardYield: 12, costMat: 'matSR' },
  UR: { name: 'UR', color: '#fbbf24', mult: 4.0,  subCount: 3, shardYield: 30, costMat: 'matUR' },
  LR: { name: 'LR', color: '#e879f9', mult: 5.6,  subCount: 4, shardYield: 60, costMat: 'matUR' },
};

window.STAT_LABELS = {
  hp: 'HP', atk: '攻擊', def: '防禦', spd: '速度',
  crit: '會心率%', cdmg: '會心傷%',
  hpPct: 'HP%', atkPct: '攻擊%', defPct: '防禦%'
};

// Tablet (石版) templates
window.TABLET_TEMPLATES = [
  { id: 'tab_atk',  name: '紅蓮攻擊石版', icon: '🟥', stat: 'atkPct', base: 8 },
  { id: 'tab_hp',   name: '裝甲生命石版', icon: '🟩', stat: 'hpPct',  base: 10 },
  { id: 'tab_def',  name: '力場防禦石版', icon: '🟦', stat: 'defPct', base: 10 },
  { id: 'tab_spd',  name: '推進速度石版', icon: '🟨', stat: 'spd',    base: 8 },
  { id: 'tab_crit', name: '新人類會心石版',icon: '🟧', stat: 'crit',   base: 6 },
  { id: 'tab_cdmg', name: '破壞爆傷石版', icon: '🟪', stat: 'cdmg',   base: 14 },
];

// Co-op Raid World Bosses (5-player simulated co-op)
window.RAID_BOSSES = [
  { id: 'raid_elmeth',  name: '艾爾美斯・拉拉精神感應戰', unitId: 22,  hp: 45000,  atk: 420,  rewardGold: 4500,  rewardDia: 80,  rewardMat: 'matSR', matQty: 3 },
  { id: 'raid_psycho',  name: '重高達・新香港襲擊',       unitId: 159, hp: 120000, atk: 780,  rewardGold: 11000, rewardDia: 130, rewardMat: 'matSR', matQty: 5 },
  { id: 'raid_nz',      name: '露維·捷露・星塵最終決戰',  unitId: 39,  hp: 280000, atk: 1250, rewardGold: 24000, rewardDia: 200, rewardMat: 'matUR', matQty: 2 },
  { id: 'raid_gromlin', name: '格羅姆林·福希爾・異界降臨',unitId: 139, hp: 650000, atk: 2100, rewardGold: 55000, rewardDia: 320, rewardMat: 'matUR', matQty: 4 },
  { id:'raid_heavyarms',name:'重炮手改EW・全彈發射要塞',unitId:180,hp:950000,atk:2600,rewardGold:110000,rewardDia:420,rewardMat:'matUR',matQty:5},
  {id:'raid_hell',name:'地獄死神・深淵收割',unitId:184,hp:1500000,atk:3400,rewardGold:190000,rewardDia:560,rewardMat:'matUR',matQty:7},
  {id:'raid_zeroew',name:'飛翼零式EW・羽毛終焉',unitId:183,hp:2300000,atk:4400,rewardGold:320000,rewardDia:760,rewardMat:'matUR',matQty:10},
  {id:'raid_proto',name:'原型零式・零式系統暴走',unitId:176,hp:3900000,atk:6100,rewardGold:520000,rewardDia:1000,rewardMat:'matUR',matQty:14},
  {id:'raid_turna',name:'TurnA・月光蝶終焉',unitId:99,hp:5600000,atk:7600,rewardGold:820000,rewardDia:1350,rewardMat:'matUR',matQty:18},
  {id:'raid_genesis',name:'格羅姆林福希爾・創世核心',unitId:139,hp:8100000,atk:9600,rewardGold:1300000,rewardDia:1800,rewardMat:'matUR',matQty:25},
];

window.RAID_ALLIES = [
  { name: '阿寶・雷（聯邦王牌）',  unitId: 122, powerMult: 0.92 },
  { name: '馬沙・阿茲納布爾',      unitId: 124, powerMult: 0.95 },
  { name: '基拉・大和（自由之翼）',unitId: 92,  powerMult: 0.90 },
  { name: '嘉美尤・維丹',          unitId: 149, powerMult: 0.88 },
];

// Arena Leagues
window.ARENA_LEAGUES = [
  { name: '青銅機師', minPts: 0,    medalWin: 25,  diaDaily: 50,  color: '#cd7f32' },
  { name: '白銀王牌', minPts: 300,  medalWin: 40,  diaDaily: 100, color: '#cbd5e1' },
  { name: '黃金隊長', minPts: 800,  medalWin: 65,  diaDaily: 180, color: '#fbbf24' },
  { name: '白金指揮', minPts: 1600, medalWin: 95,  diaDaily: 280, color: '#38bdf8' },
  { name: '新人類大師',minPts: 2800, medalWin: 140, diaDaily: 420, color: '#f43f5e' },
  { name: '宇宙傳說', minPts: 4500, medalWin: 200, diaDaily: 600, color: '#f59e0b' },
  { name:'深淵王者',minPts:7000,medalWin:300,diaDaily:900,color:'#a855f7'},
  { name:'創世霸主',minPts:11000,medalWin:450,diaDaily:1300,color:'#ef4444'},
  { name:'終焉傳說',minPts:17000,medalWin:700,diaDaily:2000,color:'#ffd859'},
];

// Shop Items
window.SHOP_ITEMS = [
  { id: 'buy_gold_s',   name: '軍費補給箱 (+25,000 金幣)',    currency: 'dia',   cost: 120, give: { gold: 25000 },         desc: '強化等級與能力值 +99 必備金幣' },
  { id: 'buy_stamina',  name: '全艦整備補滿體力 (+100 體力)', currency: 'dia',   cost: 20,  give: { stamina: 100 },        desc: '立即恢復 100 點出擊體力' },
  { id: 'buy_ur_mat',   name: 'UR 開發素材核心 ×3',           currency: 'medal', cost: 150, give: { matUR: 3 },            desc: '競技場勳章限定！用於鍛造 UR 頂級裝備' },
  { id: 'buy_awaken',   name: '異界覺醒石 ×10',               currency: 'medal', cost: 120, give: { awakenStone: 10 },     desc: '解鎖機體覺醒被動技能' },
  { id: 'buy_skill',    name: '技能強化晶片 ×5',              currency: 'medal', cost: 140, give: { skillChip: 5 },        desc: '提升技能等級並於 Lv.5 縮短冷卻回合' },
  { id: 'buy_engrave',  name: '專用化刻印石 ×3',              currency: 'medal', cost: 200, give: { engraveStone: 3 },     desc: '將 SR/UR 滿等裝備升格為「專用裝備」' },
  { id: 'buy_pot',      name: '萬能潛能解放核心 ×2',          currency: 'medal', cost: 220, give: { potCore: 2 },          desc: '不需重複機體即可進行潛在解放' },
  { id: 'buy_ur_tkt',   name: 'UR 確定召喚券 ×1',             currency: 'medal', cost: 600, give: { urTicket: 1 },         desc: '保證召喚 1 台隨機 UR 傳說高達！' },
  { id: 'buy_mat_sr',   name: 'SR 開發素材核心 ×5',           currency: 'gold',  cost: 18000,give: { matSR: 5 },           desc: '以金幣採購 SR 裝備鍛造素材' },
];

// Missions & Achievements
window.MISSIONS = [
  { id: 'm_kill_20',  title: '巡邏先鋒：累計擊破 20 台敵機',   key: 'kills',     target: 20,  reward: { dia: 150, gold: 3000 } },
  { id: 'm_kill_100', title: '王牌獵手：累計擊破 100 台敵機',  key: 'kills',     target: 100, reward: { dia: 350, matSR: 3 } },
  { id: 'm_kill_500', title: '白色惡魔：累計擊破 500 台敵機',  key: 'kills',     target: 500, reward: { dia: 900, matUR: 2 } },
  { id: 'm_boss_1',   title: '首戰告捷：擊破第 1 區區域頭目',  key: 'bossWins',  target: 1,   reward: { dia: 200, awakenStone: 5 } },
  { id: 'm_boss_10',  title: '要塞攻略：累計擊破 10 次頭目',   key: 'bossWins',  target: 10,  reward: { dia: 600, skillChip: 5 } },
  { id: 'm_craft_1',  title: '兵器工廠：鍛造 1 件高達裝備',    key: 'crafted',   target: 1,   reward: { dia: 150, eqShards: 15 } },
  { id: 'm_evo_1',    title: '突破界限：將 1 台機體進化',      key: 'evolved',   target: 1,   reward: { dia: 500, potCore: 2 } },
  { id: 'm_tower_5',  title: '試煉攀登：突破高達試煉塔第 5 層',key: 'towerFloor',target: 6,   reward: { dia: 400, engraveStone: 2 } },
  { id: 'm_tower_15', title: '軌道霸主：突破高達試煉塔第 15 層',key:'towerFloor',target: 16,  reward: { dia: 1000, urTicket: 1 } },
  { id: 'm_arena_3',  title: '競技新星：競技場獲勝 3 場',      key: 'arenaWins', target: 3,   reward: { dia: 250, medal: 100 } },
  { id: 'm_dex_25',   title: 'MS 收藏家：擁有 25 台不同機體',  key: 'ownedCount',target: 25,  reward: { dia: 400, matSR: 4 } },
  { id: 'm_dex_60',   title: '宇宙百科：擁有 60 台不同機體',   key: 'ownedCount',target: 60,  reward: { dia: 1000, urTicket: 1 } },
];

// 14-Day Login Bonus (matching Mamodan's 14-day launch login campaign!)
window.LOGIN_REWARDS = [
  { day: 1,  label: '500 鑽石',        give: { dia: 500 } },
  { day: 2,  label: '10,000 金幣',     give: { gold: 10000 } },
  { day: 3,  label: 'SR素材核心 ×5',   give: { matSR: 5 } },
  { day: 4,  label: '300 鑽石',        give: { dia: 300 } },
  { day: 5,  label: '覺醒石 ×10',      give: { awakenStone: 10 } },
  { day: 6,  label: '技能晶片 ×5',     give: { skillChip: 5 } },
  { day: 7,  label: '1,000 鑽石 + SSR券',give: { dia: 1000, ssrTicket: 1 } },
  { day: 8,  label: '30,000 金幣',     give: { gold: 30000 } },
  { day: 9,  label: 'UR素材核心 ×3',   give: { matUR: 3 } },
  { day: 10, label: '潛能核心 ×2',     give: { potCore: 2 } },
  { day: 11, label: '500 鑽石',        give: { dia: 500 } },
  { day: 12, label: '刻印石 ×3',       give: { engraveStone: 3 } },
  { day: 13, label: '50,000 金幣',     give: { gold: 50000 } },
  { day: 14, label: 'UR 確定轉蛋券 ×1',give: { urTicket: 1, dia: 1000 } },
];


window.ARENA_DIFFS=[
 {id:'normal',name:'標準',mult:1,pts:1,medal:1,desc:'同級對手'},
 {id:'hard',name:'上級',mult:1.45,pts:1.6,medal:1.7,desc:'戰力 +45%'},
 {id:'extreme',name:'極限',mult:2.1,pts:2.6,medal:2.8,desc:'戰力 +110%'},
 {id:'abyss',name:'深淵',mult:3.2,pts:4.2,medal:4.8,desc:'戰力 +220%，高額勳章'},
];
window.LR_UNITS={
 176:{attrs:['fire','light'],name:'原型零式 LR'},
 110:{attrs:['fire','dark'],name:'艾比安 LR'},
 175:{attrs:['light','wind'],name:'飛翼零式TV LR'},
 177:{attrs:['dark','wind'],name:'死神TV LR'},
 178:{attrs:['wind','water'],name:'沙漠改EW LR'},
 179:{attrs:['water','fire'],name:'雙頭龍EW LR'},
 122:{attrs:['light','water'],name:'ν高達 LR'},
 124:{attrs:['fire','dark'],name:'沙薩比 LR'},
 92:{attrs:['water','light'],name:'自由高達 LR'},
 99:{attrs:['light','dark'],name:'TurnA月光蝶 LR'},
};
window.AUX_PART_TEMPLATES=[
 {id:'aux_atk',name:'攻擊增幅零件',icon:'🔺',stat:'atkPct',base:7},
 {id:'aux_hp',name:'裝甲生命零件',icon:'🟢',stat:'hpPct',base:9},
 {id:'aux_def',name:'力場防禦零件',icon:'🔷',stat:'defPct',base:9},
 {id:'aux_spd',name:'推進速度零件',icon:'💨',stat:'spd',base:10},
 {id:'aux_crit',name:'會心校準零件',icon:'🎯',stat:'crit',base:5},
 {id:'aux_cdmg',name:'破壞爆傷零件',icon:'💥',stat:'cdmg',base:13},
];
window.ABYSS_ATTRS=['fire','water','wind','light','dark'];
window.STARDUST_RATES={R:5,SR:15,SSR:45};
window.LUBE_CAPS={R:120,SR:100,SSR:80};
window.LUBE_SHOP=[
 {id:'lube_R',rarity:'R',name:'R屬性點潤滑油',cost:10,weeklyCap:20},
 {id:'lube_SR',rarity:'SR',name:'SR屬性點潤滑油',cost:25,weeklyCap:12},
 {id:'lube_SSR',rarity:'SSR',name:'SSR屬性點潤滑油',cost:60,weeklyCap:6},
];
window.LR_FRAGMENT_COST=3;
