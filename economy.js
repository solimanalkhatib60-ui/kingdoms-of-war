// ============================================================================
// KINGDOMS OF WAR — Economy, Resources, Alliances, Diplomacy, Leaderboard & Missions
// ============================================================================

KOW.Economy = (function () {
  // Single live object reference (never reassigned!) so UI always reflects live gold balance
  const resources = { ...KOW.STARTING_RESOURCES };
  const treasury = {
    killEarnings: 0,
    castleEarnings: 0,
    battleEarnings: 0,
    missionEarnings: 0,
    recruitExpenses: 0,
    buildExpenses: 0,
  };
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

  function canAfford(cost) {
    for (const [k, v] of Object.entries(cost || {})) {
      if ((resources[k] || 0) < v) return false;
    }
    return true;
  }

  function spend(cost, category) {
    if (!canAfford(cost)) return false;
    for (const [k, v] of Object.entries(cost)) {
      resources[k] -= v;
      if (k === 'gold') {
        if (category === 'recruit') treasury.recruitExpenses += v;
        else if (category === 'build') treasury.buildExpenses += v;
      }
    }
    return true;
  }

  function addResources(delta, category) {
    const cap = Math.max(25000, getStorageCap());
    for (const [k, v] of Object.entries(delta || {})) {
      resources[k] = Math.min(cap, Math.max(0, (resources[k] || 0) + v));
      if (k === 'gold' && v > 0) {
        if (category === 'kill') treasury.killEarnings += v;
        else if (category === 'castle') treasury.castleEarnings += v;
        else if (category === 'battle') treasury.battleEarnings += v;
        else if (category === 'mission') treasury.missionEarnings += v;
      }
    }
  }

  function getStorageCap() {
    const home = KOW.Castle ? KOW.Castle.getPlayerCastle() : null;
    if (!home) return 2000;
    const storages = home.buildings.filter((b) => b.type === 'storage' && !b.destroyed).length;
    return 2000 + storages * 500;
  }

  function buildBuilding(typeId) {
    const def = KOW.BUILDINGS[typeId];
    const home = KOW.Castle.getPlayerCastle();
    if (!def || !home) return { ok: false, msg: 'Unknown building.' };
    if (!spend(def.cost, 'build')) return { ok: false, msg: 'Not enough resources!' };

    // Pick a clean courtyard spot around keep
    const angle = home.buildings.length * 1.15;
    const rad = typeId === 'wall' || typeId === 'barricade' ? 28 : 13 + (home.buildings.length % 3) * 3.5;
    const lx = Math.cos(angle) * rad;
    const lz = Math.sin(angle) * rad;
    KOW.Castle.addBuildingToCastle(home, typeId, lx, lz, angle);
    if (KOW.Audio) KOW.Audio.build();
    advanceMission('build', 1);
    return { ok: true, msg: `${def.name} constructed!` };
  }

  function recruitSoldier(typeId) {
    const def = KOW.SOLDIERS[typeId];
    if (!def) return { ok: false, msg: 'Invalid soldier type.' };
    if (!spend(def.cost, 'recruit')) return { ok: false, msg: 'Not enough resources!' };
    const home = KOW.Castle.getPlayerCastle();
    const s = KOW.Army.spawnSoldier(
      typeId,
      'player',
      home.x + (Math.random() - 0.5) * 12,
      home.z - 28 + Math.random() * 6
    );
    if (!s) {
      addResources(def.cost);
      return { ok: false, msg: 'Army cap reached for current graphics preset.' };
    }
    if (KOW.Audio) KOW.Audio.uiClick();
    const count = KOW.Army.getPlayerSoldierCount();
    const recMission = missions.find((m) => m.id === 'm_recruit');
    if (recMission && !recMission.done) {
      recMission.progress = count;
      if (count >= recMission.target) completeMission(recMission);
    }
    return { ok: true, msg: `${def.name} joined your army!` };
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
    addResources(m.reward, 'mission');
    if (KOW.Audio) KOW.Audio.victory();
    if (KOW.UI) KOW.UI.toast(`Mission Complete: ${m.title}! Rewards added.`, 'good');
  }

  function update(dt) {
    const home = KOW.Castle ? KOW.Castle.getPlayerCastle() : null;
    if (!home) return;

    prodTimer += dt;
    if (prodTimer >= 10) {
      prodTimer = 0;
      const farms = home.buildings.filter((b) => b.type === 'farm' && !b.destroyed).length;
      const mines = home.buildings.filter((b) => b.type === 'mine' && !b.destroyed).length;
      const smiths = home.buildings.filter((b) => b.type === 'blacksmith' && !b.destroyed).length;
      addResources({
        food: farms * 14 + 4,
        stone: mines * 10 + 3,
        iron: mines * 6 + 2,
        gold: mines * 8 + 12,
        wood: 6,
        weapons: smiths,
        armor: smiths,
      });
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
        resources: resources.gold + resources.stone + resources.iron,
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
      resources,
      treasury,
      alliance,
      diplomacy,
      missions: missions.map((m) => ({ id: m.id, progress: m.progress, done: m.done })),
    };
  }

  function hydrate(data) {
    if (!data) return;
    if (data.resources) Object.assign(resources, data.resources);
    if (data.treasury) Object.assign(treasury, data.treasury);
    if (data.alliance) alliance = data.alliance;
    if (data.diplomacy) diplomacy = data.diplomacy;
    if (Array.isArray(data.missions)) {
      data.missions.forEach((sm) => {
        const m = missions.find((x) => x.id === sm.id);
        if (m) { m.progress = sm.progress; m.done = sm.done; }
      });
    }
  }

  return {
    resources,
    canAfford,
    spend,
    addResources,
    treasury,
    buildBuilding,
    recruitSoldier,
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
