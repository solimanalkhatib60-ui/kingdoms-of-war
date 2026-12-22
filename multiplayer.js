// ============================================================================
// KINGDOMS OF WAR — Authoritative Hybrid Multiplayer & AI Kingdom Server
// Node.js + Express + Socket.IO with persistent JSON database (data/world_db.json).
// Supports 6 playable/AI kingdoms, 20 castles, 16 territories, dynamic AI
// slot filling (1H+5AI .. 6H+0AI), disconnect AI takeover, reconnect restore,
// and server-controlled active AI armies, sieges, economy & diplomacy.
// ============================================================================

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const AI_TICK_MS = Math.max(250, Number(process.env.KOW_AI_TICK_MS) || 1500);
const DB_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DB_DIR, 'world_db.json');

if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

// Canonical 6 Kingdoms (exact match with public/js/config.js)
const KINGDOM_DEFS = [
  { id: 'player',     name: 'Royal Valoria',      color: 0x1d4ed8, hex: '#1d4ed8', banner: '🦁' },
  { id: 'ironhold',   name: 'Ironhold Bastion',   color: 0xb91c1c, hex: '#b91c1c', banner: '⚔️' },
  { id: 'sunspire',   name: 'Sunspire Citadel',   color: 0xeab308, hex: '#eab308', banner: '☀️' },
  { id: 'verdant',    name: 'Verdant Keep',       color: 0x059669, hex: '#059669', banner: '🌿' },
  { id: 'frostpeak',  name: 'Frostpeak Citadel',  color: 0xea580c, hex: '#ea580c', banner: '🔥' },
  { id: 'goldhaven',  name: 'Goldhaven Hold',     color: 0x7e22ce, hex: '#7e22ce', banner: '👑' },
  { id: 'riverwatch', name: 'Riverwatch Fort',    color: 0x0891b2, hex: '#0891b2', banner: '🌊' },
  { id: 'falcon',     name: 'Falcon Reach',       color: 0xdb2777, hex: '#db2777', banner: '🦅' },
  { id: 'silvergate', name: 'Silvergate Keep',    color: 0x65a30d, hex: '#65a30d', banner: '🛡️' },
  { id: 'pinecrest',  name: 'Pinecrest Outpost',  color: 0x92400e, hex: '#92400e', banner: '🌲' },
];
const KINGDOM_IDS = KINGDOM_DEFS.map((k) => k.id);

// Canonical 10 Castles (exact match with public/js/config.js)
const CASTLE_DEFS = [
  { id: 'site_player',     name: 'Royal Valoria',     faction: 'player',    x: 0,    z: 220 },
  { id: 'site_ironhold',   name: 'Ironhold Bastion',  faction: 'ironhold',  x: 0,    z: -220 },
  { id: 'site_sunspire',   name: 'Sunspire Citadel',  faction: 'sunspire',  x: 340,  z: 20 },
  { id: 'site_verdant',    name: 'Verdant Keep',      faction: 'verdant',   x: -340, z: 40 },
  { id: 'site_riverwatch', name: 'Riverwatch Fort',   faction: 'player',    x: 260,  z: 620 },
  { id: 'site_falcon',     name: 'Falcon Reach',      faction: 'ironhold',  x: -520, z: -420 },
  { id: 'site_silvergate', name: 'Silvergate Keep',   faction: 'sunspire',  x: 580,  z: 420 },
  { id: 'site_pinecrest',  name: 'Pinecrest Outpost', faction: 'verdant',   x: -580, z: 460 },
  { id: 'site_frostpeak',  name: 'Frostpeak Citadel', faction: 'frostpeak', x: 0,    z: -620 },
  { id: 'site_goldhaven',  name: 'Goldhaven Hold',    faction: 'goldhaven', x: 600,  z: -380 },
];
const CASTLE_BY_ID = Object.fromEntries(CASTLE_DEFS.map((c) => [c.id, c]));

// Canonical 16 Conquerable Territories (exact match with public/js/territories.js)
const TERRITORY_DEFS = [
  { id: 't_crossroads',  name: "King's Crossroads",  x: 0,    z: 0,    income: { gold: 28 } },
  { id: 't_golden_farm', name: 'Golden Wheatfields', x: -140, z: 240,  income: { food: 30, gold: 10 } },
  { id: 't_east_farm',   name: 'Sunlit Orchards',    x: 160,  z: 220,  income: { food: 26, gold: 12 } },
  { id: 't_whisper_wd',  name: 'Whispering Woods',   x: -190, z: 75,   income: { wood: 28, food: 8 } },
  { id: 't_pine_fl',     name: 'Emerald Pines',      x: 205,  z: -155, income: { wood: 30 } },
  { id: 't_iron_ridge',  name: 'Iron Ridge Mines',   x: -165, z: -265, income: { iron: 16, stone: 18, gold: 14 } },
  { id: 't_silver_vein', name: 'Silvervein Quarry',  x: 175,  z: -310, income: { stone: 22, gold: 22, iron: 10 } },
  { id: 't_oak_vlg',     name: 'Oakhaven Village',   x: 120,  z: 105,  income: { gold: 24, food: 12 } },
  { id: 't_mill_vlg',    name: 'Millbrook Hamlet',   x: -440, z: -30,  income: { gold: 20, food: 16 } },
  { id: 't_river_val',   name: 'Azure River Valley', x: -115, z: -15,  income: { food: 18, gold: 16 } },
  { id: 't_east_coast',  name: 'Amber Coastline',    x: 470,  z: -60,  income: { gold: 32, food: 18 } },
  { id: 't_west_bay',    name: 'Silver Bay Harbor',  x: -475, z: 260,  income: { gold: 28, food: 20 } },
  { id: 't_north_pass',  name: 'Frostwind Pass',     x: -165, z: -475, income: { stone: 24, iron: 14 } },
  { id: 't_east_plains', name: 'Starfall Plains',    x: 455,  z: 275,  income: { food: 16, gold: 18 } },
  { id: 't_west_plains', name: 'Verdant Meadows',    x: -455, z: -310, income: { food: 18, wood: 14 } },
  { id: 't_south_trade', name: 'Southwatch Market',  x: 0,    z: 425,  income: { gold: 36 } },
];
const TERRITORY_BY_ID = Object.fromEntries(TERRITORY_DEFS.map((t) => [t.id, t]));

const BUILDING_POOL = ['farm', 'barracks', 'archer_tower', 'wall', 'blacksmith', 'watchtower', 'hospital', 'mine'];
const VALID_DIP_STATES = ['Neutral', 'Peace', 'Alliance', 'Trade', 'War'];

function defaultCastleOwners() {
  const out = {};
  for (const c of CASTLE_DEFS) {
    const def = KINGDOM_DEFS.find((k) => k.id === c.faction);
    out[c.id] = {
      faction: c.faction,
      ownerName: def ? def.name : c.faction,
      gateHp: 620,
      maxGateHp: 620,
      gateOpen: c.id === 'site_player' || c.id === 'site_riverwatch',
      capturedAt: 0,
    };
  }
  return out;
}

function defaultTerritoryOwners() {
  const out = {};
  for (const t of TERRITORY_DEFS) {
    out[t.id] = { owner: 'neutral', capturedAt: 0 };
  }
  return out;
}

function defaultKingdomState(def) {
  const home = CASTLE_DEFS.find((c) => c.faction === def.id) || CASTLE_DEFS[0];
  const diplomacy = {};
  for (const other of KINGDOM_IDS) {
    if (other === def.id) continue;
    diplomacy[other] = (def.id === 'ironhold' && other === 'player') || (def.id === 'player' && other === 'ironhold')
      ? 'War'
      : 'Neutral';
  }
  return {
    id: def.id,
    name: def.name,
    hex: def.hex,
    color: def.color,
    banner: def.banner,
    controller: 'ai',           // STRICT MUTUAL EXCLUSION: 'human' | 'ai'
    ownerUsername: null,        // Persists across disconnect so player reclaims same kingdom
    socketId: null,             // Live socket ID only when human is currently connected
    aiActive: true,             // Always ! (controller === 'human')
    temporarilyManagedByAI: false,
    disconnectedAt: null,
    resources: {
      gold: 0,
      wood: 800,
      stone: 680,
      iron: 360,
      food: 700,
      weapons: 40,
      armor: 35,
    },
    buildings: ['keep', 'gate', 'barracks'],
    diplomacy,
    army: {
      count: 10,
      wounded: 0,
      cap: 50,
      x: home.x,
      z: home.z,
      targetX: home.x,
      targetZ: home.z,
      strategy: 'patrol', // patrol | build | recruit | expand | defend | siege | recover
      targetId: null,
    },
    lastAction: 'Holding garrison',
    tickCount: 0,
  };
}

function loadDB() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      if (!parsed.accounts) parsed.accounts = {};
      if (!parsed.kingdoms) parsed.kingdoms = {};
      if (!parsed.rooms) parsed.rooms = {};
      return parsed;
    }
  } catch (err) {
    console.error('Failed to load DB, initializing fresh:', err.message);
  }
  return { accounts: {}, kingdoms: {}, rooms: {} };
}

let saveTimer = null;
function saveDB(immediate = false) {
  const flush = () => {
    try {
      const tmp = DB_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.error('Failed to persist DB:', err.message);
    }
  };
  if (immediate) {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    flush();
  } else if (!saveTimer) {
    saveTimer = setTimeout(() => { saveTimer = null; flush(); }, 400);
  }
}

function hashPassword(pw, salt) {
  return crypto.createHash('sha256').update(salt + ':' + pw).digest('hex');
}

const db = loadDB();
const activeRooms = new Map(); // roomCode -> runtime room object
const captureCooldowns = new Map();

function createRoomSnapshot(roomCode) {
  const persisted = db.rooms[roomCode] || {};
  const kingdoms = {};
  for (const def of KINGDOM_DEFS) {
    const base = defaultKingdomState(def);
    const saved = persisted.kingdoms && persisted.kingdoms[def.id];
    if (saved) {
      Object.assign(base, saved);
      // On fresh server boot no sockets are connected; any owned kingdom is temporarily managed by AI
      base.socketId = null;
      base.controller = 'ai';
      base.aiActive = true;
      base.temporarilyManagedByAI = !!base.ownerUsername;
      base.resources = { ...defaultKingdomState(def).resources, ...(saved.resources || {}) };
      base.army = { ...defaultKingdomState(def).army, ...(saved.army || {}) };
      base.diplomacy = { ...defaultKingdomState(def).diplomacy, ...(saved.diplomacy || {}) };
      if (!Array.isArray(base.buildings)) base.buildings = ['keep', 'gate', 'barracks'];
    }
    kingdoms[def.id] = base;
  }

  const castleOwners = { ...defaultCastleOwners(), ...(persisted.castleOwners || {}) };
  const territoryOwners = { ...defaultTerritoryOwners(), ...(persisted.territoryOwners || {}) };
  const camps = Array.isArray(persisted.camps) ? persisted.camps : [];

  return {
    code: roomCode,
    kingdoms,
    castleOwners,
    territoryOwners,
    camps,
    players: new Map(), // socketId -> player avatar state
    events: Array.isArray(persisted.events) ? persisted.events.slice(-25) : [],
    aiTimer: null,
  };
}

function persistRoom(room) {
  const kingdomsCopy = {};
  for (const [id, k] of Object.entries(room.kingdoms)) {
    kingdomsCopy[id] = {
      id: k.id,
      name: k.name,
      hex: k.hex,
      color: k.color,
      banner: k.banner,
      ownerUsername: k.ownerUsername,
      resources: k.resources,
      buildings: k.buildings,
      diplomacy: k.diplomacy,
      army: k.army,
      lastAction: k.lastAction,
      tickCount: k.tickCount,
    };
  }
  db.rooms[room.code] = {
    kingdoms: kingdomsCopy,
    castleOwners: room.castleOwners,
    territoryOwners: room.territoryOwners,
    camps: room.camps,
    events: room.events.slice(-25),
    updatedAt: Date.now(),
  };
  saveDB();
}

function getOrCreateRoom(roomCode) {
  if (!activeRooms.has(roomCode)) {
    const room = createRoomSnapshot(roomCode);
    room.aiTimer = setInterval(() => tickRoomAI(room), AI_TICK_MS);
    activeRooms.set(roomCode, room);
  }
  return activeRooms.get(roomCode);
}

function pushEvent(room, text, kind = 'info') {
  const ev = { ts: Date.now(), kind, text };
  room.events.push(ev);
  if (room.events.length > 25) room.events.shift();
  return ev;
}

function getHybridSummary(room) {
  const ownedCastlesCount = {};
  const ownedTerritoriesCount = {};
  for (const id of KINGDOM_IDS) {
    ownedCastlesCount[id] = 0;
    ownedTerritoriesCount[id] = 0;
  }
  for (const info of Object.values(room.castleOwners)) {
    if (ownedCastlesCount[info.faction] !== undefined) ownedCastlesCount[info.faction]++;
  }
  for (const info of Object.values(room.territoryOwners)) {
    if (ownedTerritoriesCount[info.owner] !== undefined) ownedTerritoriesCount[info.owner]++;
  }

  let humanCount = 0;
  let aiCount = 0;
  let tempAICount = 0;
  const list = KINGDOM_IDS.map((id) => {
    const k = room.kingdoms[id];
    if (k.controller === 'human') humanCount++;
    else {
      aiCount++;
      if (k.temporarilyManagedByAI) tempAICount++;
    }
    return {
      id: k.id,
      name: k.name,
      hex: k.hex,
      banner: k.banner,
      controller: k.controller,
      ownerUsername: k.ownerUsername,
      aiActive: k.aiActive,
      temporarilyManagedByAI: k.temporarilyManagedByAI,
      resources: {
        gold: Math.round(k.resources.gold),
        wood: Math.round(k.resources.wood),
        stone: Math.round(k.resources.stone),
        iron: Math.round(k.resources.iron),
        food: Math.round(k.resources.food),
      },
      castles: ownedCastlesCount[id],
      territories: ownedTerritoriesCount[id],
      buildingsCount: k.buildings.length,
      army: {
        count: k.army.count,
        wounded: k.army.wounded,
        cap: k.army.cap,
        x: Math.round(k.army.x),
        z: Math.round(k.army.z),
        strategy: k.army.strategy,
        targetId: k.army.targetId,
      },
      diplomacy: k.diplomacy,
      lastAction: k.lastAction,
      tickCount: k.tickCount,
    };
  });

  return {
    roomCode: room.code,
    totalKingdoms: KINGDOM_IDS.length,
    humanCount,
    aiCount,
    tempAICount,
    kingdoms: list,
    recentEvents: room.events.slice(-8),
  };
}

function getCastlesOf(room, fid) {
  return CASTLE_DEFS.filter((c) => room.castleOwners[c.id] && room.castleOwners[c.id].faction === fid);
}

function getTerritoriesOf(room, fid) {
  return TERRITORY_DEFS.filter((t) => room.territoryOwners[t.id] && room.territoryOwners[t.id].owner === fid);
}

function setDiplomacy(room, a, b, status, emit = true) {
  if (!room.kingdoms[a] || !room.kingdoms[b] || a === b) return;
  if (!VALID_DIP_STATES.includes(status)) return;
  if (room.kingdoms[a].diplomacy[b] === status) return;
  room.kingdoms[a].diplomacy[b] = status;
  room.kingdoms[b].diplomacy[a] = status;
  const msg = `${room.kingdoms[a].name} & ${room.kingdoms[b].name}: ${status}`;
  pushEvent(room, msg, 'diplomacy');
  if (emit) {
    io.to(room.code).emit('diplomacy_changed', { a, b, status, message: msg });
  }
}

// ============================================================================
// AUTHORITATIVE SERVER-SIDE AI SIMULATION TICK
// Runs independently for every kingdom with controller === 'ai' && aiActive.
// Never controls a kingdom currently controlled by a connected human player!
// ============================================================================
function tickRoomAI(room) {
  // Always collect passive income for ALL kingdoms so economy stays alive
  const battleEvents = [];
  const dtStep = AI_TICK_MS / 1000;

  for (const id of KINGDOM_IDS) {
    const k = room.kingdoms[id];
    const myCastles = getCastlesOf(room, id);
    const myTerrs = getTerritoriesOf(room, id);
    const farmCount = k.buildings.filter((b) => b === 'farm').length;
    const mineCount = k.buildings.filter((b) => b === 'mine').length;

    // Resource income from castles + territories + buildings
    k.resources.gold += (myCastles.length * 0.4 + mineCount * 0.2) * dtStep;
    k.resources.food += (myCastles.length * 0.4 + farmCount * 0.8) * dtStep;
    k.resources.wood += (myCastles.length * 0.3) * dtStep;
    k.resources.stone += (myCastles.length * 0.2 + mineCount * 0.5) * dtStep;
    k.resources.iron += (mineCount * 0.3 + 0.1) * dtStep;
    for (const t of myTerrs) {
      for (const [res, amt] of Object.entries(t.income)) {
        k.resources[res] = (k.resources[res] || 0) + (amt / 10) * dtStep;
      }
    }

    // STRICT MUTUAL EXCLUSION: skip AI decisions for human-controlled kingdoms!
    if (k.controller === 'human' || !k.aiActive) continue;

    k.tickCount++;
    const army = k.army;

    // 1. Recover wounded troops after battles
    if (army.wounded > 0) {
      const healRate = k.buildings.includes('hospital') ? 2 : 1;
      const healed = Math.min(army.wounded, healRate);
      army.wounded -= healed;
      army.count = Math.min(army.cap, army.count + healed);
      army.strategy = 'recover';
      k.lastAction = `Recovered ${healed} soldier(s)`;
    }

    // 2. Recruit soldiers when under army cap
    if (army.count < army.cap && k.resources.gold >= 55 && k.resources.food >= 15) {
      const recruit = army.count < 10 ? 2 : 1;
      army.count = Math.min(army.cap, army.count + recruit);
      k.resources.gold -= 50 * recruit;
      k.resources.food -= 12 * recruit;
      if (army.strategy !== 'siege' && army.strategy !== 'expand') {
        army.strategy = 'recruit';
        k.lastAction = `Recruited +${recruit} troop(s) (${army.count}/${army.cap})`;
      }
    }

    // 3. Build kingdom structures autonomously
    if (k.buildings.length < 12 && k.resources.wood >= 120 && k.resources.stone >= 100 && Math.random() < 0.25) {
      const nextB = BUILDING_POOL[k.buildings.length % BUILDING_POOL.length];
      k.buildings.push(nextB);
      k.resources.wood -= 90;
      k.resources.stone -= 70;
      if (nextB === 'barracks') army.cap = Math.min(75, army.cap + 6);
      k.lastAction = `Built ${nextB}`;
      pushEvent(room, `${k.name} constructed a ${nextB}.`, 'build');
    }

    // 4. Move army toward current target position
    const dx = army.targetX - army.x;
    const dz = army.targetZ - army.z;
    const dist = Math.hypot(dx, dz);
    const speed = 42 * dtStep;
    if (dist > 6) {
      army.x += (dx / dist) * Math.min(dist, speed);
      army.z += (dz / dist) * Math.min(dist, speed);
    }

    // 5. Defend own castle if gate is damaged
    const damagedHome = myCastles.find((c) => room.castleOwners[c.id].gateHp < room.castleOwners[c.id].maxGateHp);
    if (damagedHome) {
      const st = room.castleOwners[damagedHome.id];
      st.gateHp = Math.min(st.maxGateHp, st.gateHp + 35);
      army.strategy = 'defend';
      army.targetX = damagedHome.x;
      army.targetZ = damagedHome.z;
      army.targetId = damagedHome.id;
      k.lastAction = `Defending ${damagedHome.name} (Gate ${Math.round(st.gateHp)}/${st.maxGateHp})`;
      continue;
    }

    // 6. Dynamic Diplomacy (alliances / wars)
    if (Math.random() < 0.08) {
      const others = KINGDOM_IDS.filter((oid) => oid !== id);
      const pick = others[Math.floor(Math.random() * others.length)];
      const cur = k.diplomacy[pick];
      if (cur === 'Neutral' && Math.random() < 0.5) {
        setDiplomacy(room, id, pick, 'Alliance');
        k.lastAction = `Formed alliance with ${room.kingdoms[pick].name}`;
      } else if (cur === 'Neutral' && army.count >= 14) {
        setDiplomacy(room, id, pick, 'War');
        k.lastAction = `Declared war on ${room.kingdoms[pick].name}`;
      }
    }

    // 7. If actively marching to expand a neutral territory
    if (army.strategy === 'expand' && army.targetId && TERRITORY_BY_ID[army.targetId]) {
      const tDef = TERRITORY_BY_ID[army.targetId];
      const tState = room.territoryOwners[tDef.id];
      if (tState.owner === id) {
        army.strategy = 'patrol';
        army.targetId = null;
      } else if (Math.hypot(army.x - tDef.x, army.z - tDef.z) < 28) {
        tState.owner = id;
        tState.capturedAt = Date.now();
        army.strategy = 'patrol';
        army.targetId = null;
        k.lastAction = `Claimed territory ${tDef.name}`;
        pushEvent(room, `${k.name} conquered ${tDef.name}!`, 'territory');
        io.to(room.code).emit('territory_ownership_changed', {
          territoryId: tDef.id,
          owner: id,
          ownerName: k.name,
        });
      }
      continue;
    }

    // 8. If actively besieging an enemy castle (gate damage -> breach -> capture!)
    if (army.strategy === 'siege' && army.targetId && CASTLE_BY_ID[army.targetId]) {
      const cDef = CASTLE_BY_ID[army.targetId];
      const cState = room.castleOwners[cDef.id];
      if (cState.faction === id || k.diplomacy[cState.faction] === 'Alliance') {
        army.strategy = 'patrol';
        army.targetId = null;
      } else if (Math.hypot(army.x - cDef.x, army.z - cDef.z) < 42) {
        const defender = room.kingdoms[cState.faction];
        const atkDmg = Math.max(45, army.count * 10);
        cState.gateHp = Math.max(0, cState.gateHp - atkDmg);
        const casualties = Math.min(army.count - 1, Math.max(0, Math.floor(Math.random() * 2)));
        if (casualties > 0) {
          army.count -= casualties;
          army.wounded += casualties;
        }
        const bev = {
          attacker: id,
          attackerName: k.name,
          defender: cState.faction,
          castleId: cDef.id,
          castleName: cDef.name,
          x: cDef.x,
          z: cDef.z,
          gateHp: cState.gateHp,
          maxGateHp: cState.maxGateHp,
          breached: cState.gateHp <= 0,
        };
        battleEvents.push(bev);

        if (cState.gateHp <= 0) {
          cState.gateOpen = true;
          const defPower = defender ? Math.max(4, Math.floor(defender.army.count * 0.6)) : 4;
          if (army.count >= defPower) {
            const prevOwnerName = cState.ownerName;
            cState.faction = id;
            cState.ownerName = k.name;
            cState.gateHp = Math.round(cState.maxGateHp * 0.65);
            cState.gateOpen = false;
            cState.capturedAt = Date.now();
            army.strategy = 'defend';
            army.targetId = cDef.id;
            k.lastAction = `Captured ${cDef.name} from ${prevOwnerName}!`;
            pushEvent(room, `${k.name} breached the gate and captured ${cDef.name}!`, 'conquest');
            io.to(room.code).emit('castle_ownership_changed', {
              castleId: cDef.id,
              faction: id,
              ownerName: k.name,
              gateHp: cState.gateHp,
              gateOpen: cState.gateOpen,
            });
          } else {
            k.lastAction = `Breached gate of ${cDef.name} — assaulting defenders`;
          }
        } else {
          k.lastAction = `Besieging ${cDef.name} (Gate ${cState.gateHp}/${cState.maxGateHp})`;
        }
      }
      continue;
    }

    // 9. Choose next strategic goal: expand neutral territory OR siege enemy castle
    if (army.count >= 10) {
      const neutralTerr = TERRITORY_DEFS.find((t) => room.territoryOwners[t.id].owner === 'neutral');
      if (neutralTerr && Math.random() < 0.55) {
        army.strategy = 'expand';
        army.targetId = neutralTerr.id;
        army.targetX = neutralTerr.x;
        army.targetZ = neutralTerr.z;
        k.lastAction = `Marching to claim ${neutralTerr.name}`;
        continue;
      }

      const enemyCastles = CASTLE_DEFS.filter((c) => {
        const owner = room.castleOwners[c.id].faction;
        return owner !== id && k.diplomacy[owner] !== 'Alliance';
      });
      if (enemyCastles.length > 0 && army.count >= 12 && Math.random() < 0.5) {
        // Pick closest enemy castle
        enemyCastles.sort((a, b) => Math.hypot(a.x - army.x, a.z - army.z) - Math.hypot(b.x - army.x, b.z - army.z));
        const target = enemyCastles[0];
        if (k.diplomacy[room.castleOwners[target.id].faction] !== 'War') {
          setDiplomacy(room, id, room.castleOwners[target.id].faction, 'War');
        }
        army.strategy = 'siege';
        army.targetId = target.id;
        army.targetX = target.x;
        army.targetZ = target.z;
        k.lastAction = `Launching siege on ${target.name}`;
        pushEvent(room, `${k.name} army marching on ${target.name}!`, 'siege');
        continue;
      }
    }

    // 10. Otherwise patrol around owned territory or crossroads
    const home = myCastles[0] || CASTLE_DEFS[0];
    army.strategy = 'patrol';
    army.targetX = home.x + (Math.random() - 0.5) * 140;
    army.targetZ = home.z + (Math.random() - 0.5) * 140;
    k.lastAction = `Patrolling near ${home.name}`;
  }

  // Broadcast live hybrid state to all connected humans in this room
  if (room.players.size > 0) {
    io.to(room.code).emit('hybrid_tick', getHybridSummary(room));
    for (const bev of battleEvents) {
      io.to(room.code).emit('battle_event', bev);
    }
  }
  persistRoom(room);
}

// ============================================================================
// HTTP & SOCKET.IO SERVER
// ============================================================================
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.static(__dirname));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.use(express.json());

app.get('/api/status', (req, res) => {
  const roomSummaries = {};
  for (const [code, r] of activeRooms.entries()) {
    const s = getHybridSummary(r);
    roomSummaries[code] = {
      humanCount: s.humanCount,
      aiCount: s.aiCount,
      tempAICount: s.tempAICount,
      totalKingdoms: s.totalKingdoms,
    };
  }
  res.json({
    ok: true,
    game: 'Kingdoms of War',
    hybridAI: true,
    totalKingdoms: KINGDOM_IDS.length,
    totalCastles: CASTLE_DEFS.length,
    totalTerritories: TERRITORY_DEFS.length,
    activeRooms: activeRooms.size,
    rooms: roomSummaries,
    accounts: Object.keys(db.accounts).length,
    nonGraphicCombat: true,
  });
});

app.get('/api/room/:code', (req, res) => {
  const code = String(req.params.code || 'GLOBAL').trim().toUpperCase().slice(0, 12);
  const room = activeRooms.get(code);
  if (!room) return res.status(404).json({ ok: false, error: 'Room not active' });
  res.json({
    ok: true,
    ...getHybridSummary(room),
    castleOwners: room.castleOwners,
    territoryOwners: room.territoryOwners,
    campsCount: room.camps.length,
  });
});

app.get('/api/leaderboard', (req, res) => {
  res.json(Object.values(db.kingdoms).slice(0, 20));
});

const COLORS = [0x1d4ed8, 0xb91c1c, 0xeab308, 0x059669, 0xea580c, 0x7e22ce, 0x0891b2, 0xdb2777, 0x65a30d, 0x92400e];

io.on('connection', (socket) => {
  let currentRoom = null;
  let currentPlayer = null;
  let assignedKingdomId = null;

  socket.on('join_world', ({ username, roomCode, password }) => {
    const cleanName = String(username || 'Commander').trim().slice(0, 24);
    const cleanRoom = String(roomCode || 'GLOBAL').trim().toUpperCase().slice(0, 12);

    if (!db.accounts[cleanName]) {
      const salt = crypto.randomBytes(8).toString('hex');
      db.accounts[cleanName] = { salt, hash: hashPassword(password || '', salt), createdAt: Date.now() };
      db.kingdoms[cleanName] = { username: cleanName, gold: 0, wood: 320, stone: 240, iron: 120, victories: 0 };
      saveDB(true);
    } else if (password) {
      const acc = db.accounts[cleanName];
      if (hashPassword(password, acc.salt) !== acc.hash) {
        socket.emit('chat_message', { sender: 'Server', text: 'Invalid password for that kingdom name.' });
        return;
      }
    }

    const room = getOrCreateRoom(cleanRoom);
    currentRoom = room;
    socket.join(cleanRoom);

    // 1. Check if this human player ALREADY owns a kingdom in this room (RECONNECT!)
    let reconnected = false;
    let slot = Object.values(room.kingdoms).find((k) => k.ownerUsername === cleanName && k.socketId === null);
    if (slot) {
      reconnected = true;
    } else {
      // 2. Assign the first unclaimed AI kingdom slot
      slot = Object.values(room.kingdoms).find((k) => k.ownerUsername === null && k.controller === 'ai');
    }

    if (slot) {
      assignedKingdomId = slot.id;
      slot.ownerUsername = cleanName;
      slot.socketId = socket.id;
      slot.controller = 'human';      // STRICT MUTUAL EXCLUSION
      slot.aiActive = false;          // Disable AI for this kingdom immediately
      slot.temporarilyManagedByAI = false;
      slot.disconnectedAt = null;
      slot.lastAction = reconnected ? `Reconnected: ${cleanName} reclaimed control` : `Controlled by ${cleanName}`;
    } else {
      assignedKingdomId = null; // All 6 slots occupied by other humans -> spectator/mercenary
    }

    const homeCastle = assignedKingdomId ? getCastlesOf(room, assignedKingdomId)[0] || CASTLE_DEFS[0] : CASTLE_DEFS[0];
    const kColor = slot ? slot.color : COLORS[room.players.size % COLORS.length];

    currentPlayer = {
      id: socket.id,
      username: cleanName,
      kingdomId: assignedKingdomId,
      color: kColor,
      x: assignedKingdomId ? homeCastle.x : (homeCastle.x + Math.cos(room.players.size * 1.1) * 18),
      y: 2.2,
      z: assignedKingdomId ? (homeCastle.z - 12) : (homeCastle.z - 18 + Math.sin(room.players.size * 1.1) * 18),
      yaw: Math.PI,
      weapon: 'sword',
      mounted: false,
      hp: 500,
      maxHp: 500,
    };
    room.players.set(socket.id, currentPlayer);

    const controlEvent = reconnected
      ? `${cleanName} reconnected and reclaimed ${slot.name}!`
      : slot
        ? `${cleanName} took command of ${slot.name}!`
        : `${cleanName} joined realm ${cleanRoom} as a free commander.`;
    pushEvent(room, controlEvent, 'control');
    persistRoom(room);

    // Send complete authoritative world state immediately to joining player
    socket.emit('world_state_sync', {
      roomCode: cleanRoom,
      assignedKingdomId,
      color: currentPlayer.color,
      spawn: { x: currentPlayer.x, z: currentPlayer.z, yaw: currentPlayer.yaw },
      reconnected,
      castleOwners: room.castleOwners,
      territoryOwners: room.territoryOwners,
      camps: room.camps,
      hybrid: getHybridSummary(room),
    });

    io.to(cleanRoom).emit('kingdom_control_changed', {
      kingdomId: assignedKingdomId,
      username: cleanName,
      controller: slot ? 'human' : 'spectator',
      reconnected,
      hybrid: getHybridSummary(room),
    });
    io.to(cleanRoom).emit('world_players', Array.from(room.players.values()));
    io.to(cleanRoom).emit('chat_message', { sender: 'Herald', text: controlEvent });
  });

  // Authoritative Castle Capture (ALL 20 castles)
  socket.on('castle_capture_attempt', ({ castleId, faction, ownerName }) => {
    if (!currentRoom || !currentPlayer || !CASTLE_BY_ID[castleId]) return;
    const key = `${currentRoom.code}:${castleId}`;
    const now = Date.now();
    if (now - (captureCooldowns.get(key) || 0) < 2500) return;
    captureCooldowns.set(key, now);

    const targetFaction = (faction === 'player' && assignedKingdomId) ? assignedKingdomId : (KINGDOM_IDS.includes(faction) ? faction : (assignedKingdomId || 'player'));
    const facDef = currentRoom.kingdoms[targetFaction];
    currentRoom.castleOwners[castleId] = {
      faction: targetFaction,
      ownerName: String(ownerName || (facDef ? facDef.name : currentPlayer.username)).slice(0, 30),
      gateHp: 620,
      maxGateHp: 620,
      gateOpen: false,
      capturedAt: now,
    };
    pushEvent(currentRoom, `${currentRoom.castleOwners[castleId].ownerName} conquered ${CASTLE_BY_ID[castleId].name}!`, 'conquest');
    persistRoom(currentRoom);

    io.to(currentRoom.code).emit('castle_ownership_changed', {
      castleId,
      ...currentRoom.castleOwners[castleId],
    });
    io.to(currentRoom.code).emit('chat_message', {
      sender: 'Herald',
      text: `${currentRoom.castleOwners[castleId].ownerName} conquered ${CASTLE_BY_ID[castleId].name}!`,
    });
  });

  // Authoritative Territory Capture (ALL 16 territories)
  socket.on('territory_capture_attempt', ({ territoryId, owner }) => {
    if (!currentRoom || !currentPlayer || !TERRITORY_BY_ID[territoryId]) return;
    const newOwner = (owner === 'player' && assignedKingdomId) ? assignedKingdomId : (KINGDOM_IDS.includes(owner) ? owner : (assignedKingdomId || 'player'));
    currentRoom.territoryOwners[territoryId] = { owner: newOwner, capturedAt: Date.now() };
    const k = currentRoom.kingdoms[newOwner];
    pushEvent(currentRoom, `${k ? k.name : newOwner} claimed ${TERRITORY_BY_ID[territoryId].name}!`, 'territory');
    persistRoom(currentRoom);

    io.to(currentRoom.code).emit('territory_ownership_changed', {
      territoryId,
      owner: newOwner,
      ownerName: k ? k.name : newOwner,
    });
  });

  // Synchronize diplomacy (Alliance / War / Peace / Trade)
  socket.on('diplomacy_action', ({ targetFaction, status }) => {
    if (!currentRoom || !currentPlayer || !assignedKingdomId) return;
    if (!KINGDOM_IDS.includes(targetFaction) || !VALID_DIP_STATES.includes(status)) return;
    setDiplomacy(currentRoom, assignedKingdomId, targetFaction, status, true);
    persistRoom(currentRoom);
  });

  // Human player reports building or recruiting so server state stays accurate
  socket.on('build_action', ({ buildingType }) => {
    if (!currentRoom || !assignedKingdomId) return;
    const k = currentRoom.kingdoms[assignedKingdomId];
    if (!k) return;
    k.buildings.push(String(buildingType || 'wall').slice(0, 24));
    if (buildingType === 'barracks') k.army.cap = Math.min(50, k.army.cap);
    k.lastAction = `Built ${buildingType}`;
    persistRoom(currentRoom);
  });

  socket.on('recruit_action', ({ count, unitCost }) => {
    if (!currentRoom || !assignedKingdomId) return;
    const k = currentRoom.kingdoms[assignedKingdomId];
    if (!k) return;
    const n = Math.max(1, Math.min(5, Number(count) || 1));
    const cost = Math.max(100, Number(unitCost) || 100) * n;
    if (k.army.count + n > k.army.cap || k.resources.gold < cost) return; // Server-side anti-cheat validation
    k.resources.gold -= cost;
    k.army.count += n;
    k.lastAction = `Recruited ${n} soldier(s) (-${cost}g) (${k.army.count}/${k.army.cap})`;
    persistRoom(currentRoom);
  });

  // Persistent Military Camp deployment
  socket.on('camp_deployed', ({ x, z, faction, ownerName }) => {
    if (!currentRoom || !currentPlayer) return;
    const camp = {
      x: Math.max(-880, Math.min(880, Number(x) || 0)),
      z: Math.max(-880, Math.min(880, Number(z) || 0)),
      faction: String(faction || assignedKingdomId || 'player').slice(0, 24),
      ownerName: String(ownerName || currentPlayer.username).slice(0, 24),
    };
    currentRoom.camps.push(camp);
    if (currentRoom.camps.length > 30) currentRoom.camps.shift();
    persistRoom(currentRoom);
    socket.to(currentRoom.code).emit('camp_deployed', camp);
  });

  socket.on('player_move', (data) => {
    if (!currentRoom || !currentPlayer) return;
    currentPlayer.x = Number(data.x) || 0;
    currentPlayer.y = Number(data.y) || 2.2;
    currentPlayer.z = Number(data.z) || 0;
    currentPlayer.yaw = Number(data.yaw) || 0;
    currentPlayer.weapon = String(data.weapon || 'sword');
    currentPlayer.mounted = !!data.mounted;
    currentPlayer.hp = Math.max(0, Math.min(500, data.hp !== undefined ? Number(data.hp) : 500));
    if (assignedKingdomId && currentRoom.kingdoms[assignedKingdomId]) {
      currentRoom.kingdoms[assignedKingdomId].army.x = currentPlayer.x;
      currentRoom.kingdoms[assignedKingdomId].army.z = currentPlayer.z;
    }
    socket.to(currentRoom.code).emit('player_moved', currentPlayer);
  });

  socket.on('player_attack', (payload) => {
    if (!currentRoom || !currentPlayer) return;
    socket.to(currentRoom.code).emit('remote_attack', { id: socket.id, ...payload });
  });

  socket.on('army_sync', (list) => {
    if (!currentRoom || !currentPlayer || !Array.isArray(list)) return;
    const compact = list.slice(0, 50).map((s) => ({
      i: Number(s.i) || 0,
      x: Math.round((Number(s.x) || 0) * 10) / 10,
      y: Math.round((Number(s.y) || 2) * 10) / 10,
      z: Math.round((Number(s.z) || 0) * 10) / 10,
      a: Math.round((Number(s.a) || 0) * 100) / 100,
    }));
    socket.to(currentRoom.code).emit('remote_army_sync', {
      ownerId: socket.id,
      kingdomId: assignedKingdomId,
      color: currentPlayer.color,
      soldiers: compact,
    });
  });

  socket.on('army_command', (data) => {
    if (!currentRoom || !currentPlayer) return;
    socket.to(currentRoom.code).emit('army_command_sync', { sender: currentPlayer.username, cmd: data.cmd, target: data.target });
  });

  socket.on('save_kingdom', (data) => {
    if (!currentPlayer) return;
    db.kingdoms[currentPlayer.username] = {
      ...(db.kingdoms[currentPlayer.username] || {}),
      ...data,
      username: currentPlayer.username,
      updatedAt: Date.now(),
    };
    saveDB();
  });

  socket.on('chat_message', (msg) => {
    if (!currentRoom || !currentPlayer) return;
    const text = String((msg && msg.text) || '').trim().slice(0, 200);
    if (!text) return;
    io.to(currentRoom.code).emit('chat_message', { sender: currentPlayer.username, text });
  });

  socket.on('disconnect', () => {
    if (!currentRoom) return;
    currentRoom.players.delete(socket.id);
    io.to(currentRoom.code).emit('player_left', socket.id);
    io.to(currentRoom.code).emit('remote_army_clear', socket.id);

    // AUTOMATIC TEMPORARY AI TAKEOVER so no kingdom is ever abandoned!
    if (assignedKingdomId && currentRoom.kingdoms[assignedKingdomId]) {
      const slot = currentRoom.kingdoms[assignedKingdomId];
      if (slot.socketId === socket.id) {
        slot.socketId = null;
        slot.controller = 'ai';            // STRICT MUTUAL EXCLUSION
        slot.aiActive = true;              // AI takes over immediately
        slot.temporarilyManagedByAI = true;
        slot.disconnectedAt = Date.now();
        slot.lastAction = `AI temporarily managing (${slot.ownerUsername} offline)`;

        const msg = `${slot.ownerUsername} disconnected — AI temporarily took command of ${slot.name}.`;
        pushEvent(currentRoom, msg, 'control');
        persistRoom(currentRoom);

        io.to(currentRoom.code).emit('kingdom_control_changed', {
          kingdomId: slot.id,
          username: slot.ownerUsername,
          controller: 'ai',
          temporarilyManagedByAI: true,
          hybrid: getHybridSummary(currentRoom),
        });
        io.to(currentRoom.code).emit('chat_message', { sender: 'Herald', text: msg });
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`KINGDOMS OF WAR Hybrid Server running on http://localhost:${PORT} (${KINGDOM_IDS.length} kingdoms, ${CASTLE_DEFS.length} castles, ${TERRITORY_DEFS.length} territories, AI tick ${AI_TICK_MS}ms)`);
});
