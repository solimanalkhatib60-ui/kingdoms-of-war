// ============================================================================
// KINGDOMS OF WAR — Realistic Economy, Maintenance, Morale & Anti-Dupe System
// Strict balance validation, exact recruitment costs, ongoing army upkeep,
// gradual real income, anti-duplicate reward ledger, and persistent saves.
// ============================================================================

KOW.Economy = (function () {
  // Single live object reference (never reassigned!) so UI always reflects live balance
  const resources = { ...KOW.STARTING_RESOURCES };
  const treasury = {
    taxEarnings: 0,
    territoryEarnings: 0,
    killEarnings: 0,
    castleEarnings: 0,
    battleEarnings: 0,
    missionEarnings: 0,
    marketEarnings: 0,
    recruitExpenses: 0,
    buildExpenses: 0,
    maintenanceExpenses: 0,
  };
  const claimedRewards = new Set(); // Anti-duplicate reward guard (persisted!)
  let morale = 100; // 0..100 (drops if army maintenance/food cannot be paid)
  let prodTimer = 0;
  let healTimer = 0;
  let alliance = { name: null, members: ['You'] };
  let diplomacy = {
    ironhold: 'War',
    sunspire: 'Neutral',
    verdant: 'Allied',
    frostpeak: 'Neutral',
    goldhaven: 'Neutral',
  };
  const missions = KOW.MISSIONS.map((m) => ({ ...m }));

  function getStorageCap() {
    const home = KOW.Castle ? KOW.Castle.getPlayerCastle() : null;
    if (!home) return 5000;
    const storages = home.buildings.filter((b) => b.type === 'storage' && !b.destroyed).length;
    return 5000 + storages * 1500;
  }

  function getPopulationCap() {
    const ownedCastles = KOW.Castle ? KOW.Castle.getOwnedCastles('player').length : 1;
    const home = KOW.Castle ? KOW.Castle.getPlayerCastle() : null;
    const farms = home ? home.buildings.filter((b) => b.type === 'farm' && !b.destroyed).length : 0;
    const terrCount = KOW.Territories ? KOW.Territories.getOwnedCount('player') : 0;
    return ownedCastles * 20 + farms * 10 + terrCount * 6;
  }

  function getRecruitmentCap() {
    return KOW.CONFIG.MAX_PLAYER_SOLDIERS || 50;
  }

  function getArmyMaintenancePerCycle() {
    if (!KOW.Army) return { gold: 0, food: 0, soldiers: 0 };
    const troops = KOW.Army.getSoldiers().filter((s) => s.faction === 'player' && s.state !== 'defeated');
    let gold = 0, food = 0;
    for (const s of troops) {
      const def = KOW.SOLDIERS[s.type];
      if (!def) continue;
      gold += def.upkeepGold || 2;
      food += def.upkeepFood || 1;
    }
    function rewardBattleWin(battleId) {
    return claimRewardOnce(battleId || `battle:${Date.now()}`, { gold: 20 }, 'battle');
  }

  return { gold: Math.round(gold), food: Math.round(food), soldiers: troops.length };
  }

  function getIncomePerCycle() {
    const ownedCastles = KOW.Castle ? KOW.Castle.getOwnedCastles('player') : [];
    const home = ownedCastles[0] || (KOW.Castle ? KOW.Castle.getPlayerCastle() : null);
    const farms = home ? home.buildings.filter((b) => b.type === 'farm' && !b.destroyed).length : 0;
    const mines = home ? home.buildings.filter((b) => b.type === 'mine' && !b.destroyed).length : 0;
    const smiths = home ? home.buildings.filter((b) => b.type === 'blacksmith' && !b.destroyed).length : 0;

    const out = {
      gold: ownedCastles.length * 4 + mines * 2,
      food: ownedCastles.length * 4 + farms * 8,
      wood: ownedCastles.length * 3,
      stone: ownedCastles.length * 2 + mines * 5,
      iron: mines * 3 + 1,
      weapons: smiths,
      armor: smiths,
    };
    if (KOW.Territories) {
      for (const t of KOW.Territories.territories) {
        if (t.owner !== 'player') continue;
        for (const [k, v] of Object.entries(t.income || {})) {
          out[k] = (out[k] || 0) + v;
        }
      }
    }
    return out;
  }

  function getTreasurySummary() {
    const inc = getIncomePerCycle();     // per 10s cycle
    const maint = getArmyMaintenancePerCycle(); // per 10s cycle
    const mult = 6; // convert 10s cycle -> per minute
    const incomePerMin = Math.round(inc.gold * mult);
    const maintenancePerMin = Math.round(maint.gold * mult);
    const foodConsPerMin = Math.round(maint.food * mult);
    return {
      gold: Math.round(resources.gold),
      incomePerMin,
      maintenancePerMin,
      netIncomePerMin: incomePerMin - maintenancePerMin,
      foodConsPerMin,
      morale: Math.round(morale),
      soldiers: maint.soldiers,
      recruitCap: getRecruitmentCap(),
      populationCap: getPopulationCap(),
      storageCap: getStorageCap(),
      treasury: { ...treasury },
    };
  }

  function canAfford(cost) {
    for (const [k, v] of Object.entries(cost || {})) {
      const amt = Number(v);
      if (!Number.isFinite(amt) || amt < 0) return false;
      if ((resources[k] || 0) < amt) return false;
    }
    return true;
  }

  function spend(cost, category) {
    if (!canAfford(cost)) return false;
    for (const [k, v] of Object.entries(cost || {})) {
      const amt = Math.round(Number(v) || 0);
      if (amt <= 0) continue;
      resources[k] = Math.max(0, (resources[k] || 0) - amt);
      if (k === 'gold') {
        if (category === 'recruit') treasury.recruitExpenses += amt;
        else if (category === 'build') treasury.buildExpenses += amt;
        else if (category === 'maintenance') treasury.maintenanceExpenses += amt;
      }
    }
    return true;
  }

  function addResources(delta, category) {
    const cap = getStorageCap();
    for (const [k, rawV] of Object.entries(delta || {})) {
      const v = Number(rawV);
      if (!Number.isFinite(v) || v <= 0) continue; // Reject NaN/Infinity/negative deposits
      const prev = resources[k] || 0;
      const next = Math.min(cap, prev + v);
      const added = Math.max(0, next - prev);
      resources[k] = next;
      if (k === 'gold' && added > 0) {
        if (category === 'tax') treasury.taxEarnings += added;
        else if (category === 'territory') treasury.territoryEarnings += added;
        else if (category === 'kill') treasury.killEarnings += added;
        else if (category === 'castle') treasury.castleEarnings += added;
        else if (category === 'battle') treasury.battleEarnings += added;
        else if (category === 'mission') treasury.missionEarnings += added;
        else if (category === 'market') treasury.marketEarnings = (treasury.marketEarnings || 0) + added;
      }
    }
  }

  // Strictly prevents paying out the same mission/capture/event reward twice!
  function claimRewardOnce(rewardId, delta, category) {
    if (!rewardId || claimedRewards.has(rewardId)) return false;
    claimedRewards.add(rewardId);
    addResources(delta, category);
    return true;
  }

  function buildBuilding(typeId) {
    const def = KOW.BUILDINGS[typeId];
    const home = KOW.Castle.getPlayerCastle();
    if (!def || !home) return { ok: false, msg: 'Unknown building.' };
    if (!spend(def.cost, 'build')) {
      const need = Object.entries(def.cost).map(([k, v]) => `${v} ${k}`).join(', ');
      return { ok: false, msg: `Insufficient resources! Need ${need}.` };
    }
    const angle = home.buildings.length * 1.15;
    const rad = typeId === 'wall' || typeId === 'barricade' ? 28 : 13 + (home.buildings.length % 3) * 3.5;
    KOW.Castle.addBuildingToCastle(home, typeId, Math.cos(angle) * rad, Math.sin(angle) * rad, angle);
    if (KOW.Multiplayer && KOW.Multiplayer.isConnected()) KOW.Multiplayer.sendBuild(typeId);
    if (KOW.Audio) KOW.Audio.build();
    advanceMission('build', 1);
    return { ok: true, msg: `${def.name} constructed!` };
  }

  function recruitSoldier(typeId) {
    const def = KOW.SOLDIERS[typeId];
    if (!def) return { ok: false, msg: 'Invalid soldier type.' };

    const curCount = KOW.Army ? KOW.Army.getPlayerSoldierCount() : 0;
    const cap = getRecruitmentCap();
    if (curCount >= cap) {
      return { ok: false, msg: `Your army is full (${cap}/${cap}).` };
    }

    if (!canAfford(def.cost)) {
      const missing = Object.entries(def.cost)
        .filter(([k, v]) => (resources[k] || 0) < v)
        .map(([k, v]) => `${Math.ceil(v - (resources[k] || 0))} ${k}`)
        .join(', ');
      return { ok: false, msg: `Cannot afford ${def.name}! Missing: ${missing}.` };
    }

    if (!spend(def.cost, 'recruit')) return { ok: false, msg: 'Not enough resources!' };

    const home = KOW.Castle.getPlayerCastle();
    const s = KOW.Army.spawnSoldier(
      typeId,
      'player',
      home.x + (Math.random() - 0.5) * 14,
      home.z - 28 + Math.random() * 6
    );
    if (!s) {
      // Exact refund if spawn failed (never lose money or duplicate)
      resources.gold = Math.min(getStorageCap(), resources.gold + (def.cost.gold || 0));
      resources.food = Math.min(getStorageCap(), resources.food + (def.cost.food || 0));
      resources.iron = Math.min(getStorageCap(), resources.iron + (def.cost.iron || 0));
      resources.wood = Math.min(getStorageCap(), resources.wood + (def.cost.wood || 0));
      treasury.recruitExpenses = Math.max(0, treasury.recruitExpenses - (def.cost.gold || 0));
      return { ok: false, msg: `Your army is full (${KOW.Army ? KOW.Army.getPlayerSoldierCount() : curCount}/${cap}).` };
    }
    if (KOW.Multiplayer && KOW.Multiplayer.isConnected()) KOW.Multiplayer.sendRecruit(1);
    if (KOW.Audio) KOW.Audio.uiClick();
    const count = KOW.Army.getPlayerSoldierCount();
    const recMission = missions.find((m) => m.id === 'm_recruit');
    if (recMission && !recMission.done) {
      recMission.progress = count;
      if (count >= recMission.target) completeMission(recMission);
    }
    return { ok: true, msg: `${def.name} recruited! Army: ${count}/${cap} (-${def.cost.gold} gold, -${def.cost.food || 0} food).` };
  }

  function sellResource(resKey, qty) {
    const info = KOW.MARKET_PRICES && KOW.MARKET_PRICES[resKey];
    if (!info) return { ok: false, msg: 'Resource cannot be sold.' };
    const amount = Math.floor(Number(qty) || 0);
    if (amount <= 0) return { ok: false, msg: 'Invalid quantity.' };
    const have = Math.floor(resources[resKey] || 0);
    if (have < amount) {
      return { ok: false, msg: `Not enough ${resKey} (${have}/${amount}).` };
    }
    const earned = Math.round(amount * info.sellPerUnit);
    resources[resKey] = Math.max(0, (resources[resKey] || 0) - amount);
    addResources({ gold: earned }, 'market');
    if (KOW.Audio) KOW.Audio.uiClick();
    return { ok: true, earned, msg: `Sold ${amount} ${info.icon} for +${earned} 🪙!` };
  }

  function recruitMultiple(typeId, count) {
    const n = Math.max(1, Math.min(10, Math.floor(Number(count) || 1)));
    let hired = 0;
    let lastMsg = '';
    for (let i = 0; i < n; i++) {
      const r = recruitSoldier(typeId);
      if (!r.ok) { lastMsg = r.msg; break; }
      hired++;
      lastMsg = r.msg;
    }
    if (hired === 0) return { ok: false, hired: 0, msg: lastMsg };
    const cap = getRecruitmentCap();
    const cur = KOW.Army ? KOW.Army.getPlayerSoldierCount() : 0;
    return { ok: true, hired, msg: hired > 1 ? `Recruited ${hired} soldiers! Army: ${cur}/${cap}` : lastMsg };
  }

  function advanceMission(type, amount = 1) {
    for (const m of missions) {
      if (m.done || m.type !== type) continue;
      m.progress = Math.min(m.target, m.progress + amount);
      if (m.progress >= m.target) completeMission(m);
    }
  }

  function completeMission(m) {
    m.done = true;
    if (claimRewardOnce(`mission:${m.id}`, m.reward, 'mission')) {
      if (KOW.Audio) KOW.Audio.victory();
      if (KOW.UI) KOW.UI.toast(`Mission Complete: ${m.title}! Rewards added.`, 'good');
    }
  }

  function update(dt) {
    const home = KOW.Castle ? KOW.Castle.getPlayerCastle() : null;
    if (!home) return;

    prodTimer += dt;
    if (prodTimer >= 10) {
      prodTimer = 0;

      // 1. Gradual real income from castles, farms, mines & smiths
      const inc = getIncomePerCycle();
      addResources({
        gold: inc.gold,
        food: inc.food,
        wood: inc.wood,
        stone: inc.stone,
        iron: inc.iron,
        weapons: inc.weapons,
        armor: inc.armor,
      }, 'tax');

      // 2. Ongoing Army Maintenance (gold + food) with real morale consequences
      const maint = getArmyMaintenancePerCycle();
      if (maint.gold > 0 || maint.food > 0) {
        const paidGold = Math.min(resources.gold, maint.gold);
        const paidFood = Math.min(resources.food, maint.food);
        resources.gold = Math.max(0, resources.gold - paidGold);
        resources.food = Math.max(0, resources.food - paidFood);
        treasury.maintenanceExpenses += Math.round(paidGold);

        if (paidGold < maint.gold || paidFood < maint.food) {
          morale = Math.max(20, morale - 6);
          if (KOW.UI) {
            KOW.UI.toast(`⚠️ Unpaid upkeep (need ${maint.gold}g / ${maint.food} food)! Army morale dropped to ${Math.round(morale)}%.`, 'warn');
          }
        } else {
          morale = Math.min(100, morale + 2);
        }
      }
    }

    healTimer += dt;
    if (healTimer >= 15 && KOW.Army) {
      healTimer = 0;
      const hospitals = home.buildings.filter((b) => b.type === 'hospital' && !b.destroyed).length;
      if (hospitals > 0 && KOW.Army.getInjuredCount() > 0) {
        const healed = KOW.Army.healInjured(hospitals * 2);
        if (healed > 0 && KOW.UI) KOW.UI.toast(`Hospital recovered ${healed} soldier(s)!`, 'good');
      }
    }
  }

  function setDiplomacy(factionId, status) {
    diplomacy[factionId] = status;
    if (KOW.Multiplayer && KOW.Multiplayer.isConnected()) KOW.Multiplayer.sendDiplomacy(factionId, status);
    if (KOW.UI) KOW.UI.toast(`${factionId.toUpperCase()} status set to ${status}.`);
  }

  function getLeaderboard() {
    const pArmy = KOW.Army ? KOW.Army.getPlayerSoldierCount() : 0;
    const pBuildings = KOW.Castle ? KOW.Castle.getPlayerCastle().buildings.length : 0;
    const rows = [
      {
        name: 'Royal Valoria (You)',
        strength: pArmy * 120 + (KOW.Player ? KOW.Player.state.kills * 40 : 0),
        castle: pBuildings * 90,
        resources: Math.round(resources.gold + resources.stone + resources.iron),
        victories: KOW.Player ? KOW.Player.state.kills : 0,
      },
      { name: 'Ironhold Bastion', strength: 980, castle: 1120, resources: 1320, victories: 9 },
      { name: 'Sunspire Citadel', strength: 840, castle: 980,  resources: 1580, victories: 7 },
      { name: 'Verdant Keep',     strength: 760, castle: 910,  resources: 1210, victories: 6 },
    ];
    return rows.sort((a, b) => (b.strength + b.castle) - (a.strength + a.castle));
  }

  function serialize() {
    return {
      resources: { ...resources },
      treasury: { ...treasury },
      claimedRewards: Array.from(claimedRewards),
      morale,
      alliance,
      diplomacy: { ...diplomacy },
      missions: missions.map((m) => ({ id: m.id, progress: m.progress, done: m.done })),
    };
  }

  function hydrate(data) {
    if (!data) return;
    if (data.resources) {
      for (const [k, v] of Object.entries(data.resources)) {
        const n = Number(v);
        if (Number.isFinite(n) && n >= 0) resources[k] = n;
      }
    }
    if (data.treasury) {
      for (const [k, v] of Object.entries(data.treasury)) {
        const n = Number(v);
        if (Number.isFinite(n) && n >= 0) treasury[k] = n;
      }
    }
    if (Array.isArray(data.claimedRewards)) {
      data.claimedRewards.forEach((id) => claimedRewards.add(id));
    }
    if (typeof data.morale === 'number' && Number.isFinite(data.morale)) {
      morale = Math.max(0, Math.min(100, data.morale));
    }
    if (data.alliance) alliance = data.alliance;
    if (data.diplomacy) Object.assign(diplomacy, data.diplomacy);
    if (Array.isArray(data.missions)) {
      data.missions.forEach((sm) => {
        const m = missions.find((x) => x.id === sm.id);
        if (m) { m.progress = sm.progress; m.done = sm.done; }
      });
    }
  }

  function rewardBattleWin(battleId) {
    return claimRewardOnce(battleId || `battle:${Date.now()}`, { gold: 20 }, 'battle');
  }

  return {
    resources,
    treasury,
    canAfford,
    spend,
    addResources,
    claimRewardOnce,
    rewardBattleWin,
    getStorageCap,
    getPopulationCap,
    getRecruitmentCap,
    getArmyMaintenancePerCycle,
    getIncomePerCycle,
    getTreasurySummary,
    getMorale() { return Math.round(morale); },
    buildBuilding,
    recruitSoldier,
    recruitMultiple,
    sellResource,
    advanceMission,
    update,
    diplomacy,
    setDiplomacy,
    alliance,
    missions,
    getLeaderboard,
    serialize,
    hydrate,
  };
})();
