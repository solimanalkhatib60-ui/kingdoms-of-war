// ============================================================================
// KINGDOMS OF WAR — Intelligent Autonomous AI Kingdoms (Single-Player & MP)
// Builds, recruits, patrols, scouts, attacks, retreats, rebuilds & recaptures!
// ============================================================================

KOW.AIKingdoms = (function () {
  let difficulty = 'normal';
  const brains = {};

  function init() {
    KOW.FACTIONS.filter((f) => f.id !== 'player').map((f) => f.id).forEach((fid) => {
      brains[fid] = {
        id: fid,
        resources: { gold: 520, wood: 320, stone: 260, iron: 120, food: 260 },
        strategy: 'patrol', // 'build' | 'patrol' | 'raid' | 'siege' | 'defend' | 'retreat' | 'rebuild'
        targetPos: { x: 0, z: 0 },
        timer: 2 + Math.random() * 4,
        buildingsAdded: 0,
      };
    });
  }

  function setDifficulty(level) {
    if (!KOW.AI_DIFFICULTIES[level]) return;
    difficulty = level;
    if (KOW.UI) KOW.UI.toast(`AI Difficulty set to ${KOW.AI_DIFFICULTIES[level].label}`);
  }

  function getDifficulty() { return difficulty; }

  function getStatuses() {
    return Object.values(brains).map((b) => ({
      id: b.id,
      strategy: b.strategy,
      gold: Math.round(b.resources.gold),
      army: KOW.Army ? KOW.Army.getSoldiers().filter((s) => s.active && s.faction === b.id).length : 0,
      castles: KOW.Castle ? KOW.Castle.getOwnedCastles(b.id).length : 0,
    }));
  }

  function getOrdersFor(factionId) {
    return brains[factionId] || null;
  }

  function update(dt) {
    // In online multiplayer, ALL AI kingdoms are controlled authoritatively by server.js
    if (KOW.Multiplayer && KOW.Multiplayer.isConnected()) return;
    const cfg = KOW.AI_DIFFICULTIES[difficulty] || KOW.AI_DIFFICULTIES.normal;
    if (!KOW.Castle || !KOW.Army) return;

    for (const fid of Object.keys(brains)) {
      const brain = brains[fid];
      // Passive resource income scaled by difficulty
      brain.resources.gold += 14 * cfg.incomeMult * dt;
      brain.resources.wood += 9 * cfg.incomeMult * dt;
      brain.resources.stone += 7 * cfg.incomeMult * dt;
      brain.resources.food += 10 * cfg.incomeMult * dt;

      brain.timer -= dt;
      if (brain.timer > 0) continue;
      brain.timer = cfg.thinkSec + Math.random() * 2.5;

      const myCastles = KOW.Castle.getOwnedCastles(fid);
      const myArmy = KOW.Army.getSoldiers().filter((s) => s.faction === fid && s.state !== 'defeated');
      const healthyCount = myArmy.filter((s) => s.state === 'active').length;
      const woundedCount = myArmy.filter((s) => s.state === 'injured_retreat' || s.state === 'recovering').length;

      // 1. If AI lost ALL its castles -> enter rebuild mode & establish a camp!
      if (myCastles.length === 0) {
        brain.strategy = 'rebuild';
        const site = KOW.KINGDOM_SITES.find((s) => s.faction === fid) || { x: 0, z: -140 };
        const hasCamp = KOW.Castle.camps.some((c) => c.faction === fid);
        if (!hasCamp) {
          KOW.Castle.deployMilitaryCamp(site.x + 28, site.z - 28, fid, fid.toUpperCase());
        }
        brain.targetPos = { x: site.x, z: site.z }; // Try to recapture original castle!
        if (healthyCount < cfg.maxArmy) {
          const types = ['swordsman', 'shield_warrior', 'archer'];
          KOW.Army.spawnSoldier(types[Math.floor(Math.random() * types.length)], fid, site.x + 26, site.z - 24);
        }
        continue;
      }

      const home = myCastles[0];

      // 2. Defend home castle if enemy soldiers or player are nearby!
      const threat = KOW.Army.findNearestEnemy(home.x, home.z, fid, 48);
      if (threat || (KOW.Player && Math.hypot(KOW.Player.state.x - home.x, KOW.Player.state.z - home.z) < 42 && KOW.Economy.diplomacy[fid] === 'War')) {
        brain.strategy = 'defend';
        brain.targetPos = { x: home.x, z: home.z };
        continue;
      }

      // 3. Build castle infrastructure autonomously (farms, walls, medical tent, archer towers)
      if (brain.buildingsAdded < 6 && brain.resources.wood >= 80 && brain.resources.stone >= 60 && Math.random() < 0.45) {
        const buildPool = ['farm', 'medical_tent', 'archer_tower', 'barracks', 'watchtower', 'hospital'];
        const bType = buildPool[brain.buildingsAdded % buildPool.length];
        const ang = (home.buildings.length) * 1.1;
        KOW.Castle.addBuildingToCastle(home, bType, Math.cos(ang) * 15, Math.sin(ang) * 15, ang);
        brain.resources.wood -= 70;
        brain.resources.stone -= 50;
        brain.buildingsAdded++;
        brain.strategy = 'build';
        continue;
      }

      // 4. Recruit soldiers & Field Healers up to difficulty army cap
      if (myArmy.length < cfg.maxArmy && brain.resources.gold >= 55) {
        const recruitPool = ['swordsman', 'shield_warrior', 'archer', 'spearman', 'heavy_knight', 'cavalry'];
        const type = recruitPool[Math.floor(Math.random() * recruitPool.length)];
        KOW.Army.spawnSoldier(type, fid, home.x + (Math.random() - 0.5) * 16, home.z + (Math.random() - 0.5) * 16);
        brain.resources.gold -= 55;
      }

      // 5. Retreat if majority wounded
      if (woundedCount > healthyCount && healthyCount > 0) {
        brain.strategy = 'retreat';
        brain.targetPos = { x: home.x, z: home.z };
        continue;
      }

      // 6. Launch Raid / Siege against player or rival AI castles (living world wars!)
      if (healthyCount >= Math.max(5, Math.floor(cfg.maxArmy * 0.55)) && Math.random() < cfg.raidChance) {
        const enemyCastles = KOW.Castle.castles.filter((c) => c.faction !== fid);
        if (enemyCastles.length > 0) {
          const target = enemyCastles[Math.floor(Math.random() * enemyCastles.length)];
          brain.strategy = 'siege';
          brain.targetPos = { x: target.x, z: target.z };
          if (target.faction === 'player' && KOW.UI) {
            KOW.UI.toast(`⚠️ Scout Report: ${fid.toUpperCase()} army marching toward ${target.name}!`, 'warn');
          }
          continue;
        }
      }

      // 6b. Expand into unclaimed/neutral territories or contest enemy lands!
      if (KOW.Territories && healthyCount >= 3 && Math.random() < 0.45) {
        const neutralT = KOW.Territories.territories.find((t) => t.owner === 'neutral');
        if (neutralT) {
          brain.strategy = 'expand';
          brain.targetPos = { x: neutralT.x, z: neutralT.z };
          continue;
        }
      }

      // 7. Patrol / Scout crossroads & valley bridge
      brain.strategy = 'patrol';
      brain.targetPos = {
        x: (Math.random() - 0.5) * 110,
        z: (Math.random() - 0.5) * 90,
      };
    }
  }

  return { init, update, setDifficulty, getDifficulty, getStatuses, getOrdersFor };
})();
