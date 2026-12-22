// ============================================================================
// KINGDOMS OF WAR — Real Socket.IO Hybrid Multiplayer & AI Kingdom Client
// Synchronizes human players + server-controlled AI kingdoms across 20 castles,
// 16 territories, armies, sieges, diplomacy, disconnect takeover & reconnect.
// ============================================================================

KOW.Multiplayer = (function () {
  let socket = null;
  let connected = false;
  let roomCode = 'GLOBAL';
  let username = 'Commander';
  let assignedKingdomId = null;
  let hybridState = null;
  let scene = null;
  const remotePlayers = new Map();
  const remoteAIArmies = new Map();
  let syncTimer = 0;
  let spawnSynced = false;
  let armySyncTimer = 0;
  const remoteArmies = new Map();
  const _rsGeoCache = {};
  const _rsMatCache = {};

  function getRemoteSoldierMesh(colorHex) {
    if (!_rsGeoCache.body) {
      _rsGeoCache.body = new THREE.BoxGeometry(0.62, 1.05, 0.42);
      _rsGeoCache.head = new THREE.SphereGeometry(0.24, 6, 5);
      _rsGeoCache.legs = new THREE.BoxGeometry(0.5, 0.65, 0.3);
      _rsGeoCache.spear = new THREE.BoxGeometry(0.08, 1.9, 0.08);
    }
    const ck = Number(colorHex) || 0xeab308;
    if (!_rsMatCache[ck]) _rsMatCache[ck] = new THREE.MeshStandardMaterial({ color: ck, roughness: 0.7 });
    if (!_rsMatCache.skin) _rsMatCache.skin = new THREE.MeshStandardMaterial({ color: 0xe2bc9b, roughness: 0.8 });
    if (!_rsMatCache.dark) _rsMatCache.dark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });

    const g = new THREE.Group();
    const body = new THREE.Mesh(_rsGeoCache.body, _rsMatCache[ck]);
    body.position.y = 1.15;
    g.add(body);
    const head = new THREE.Mesh(_rsGeoCache.head, _rsMatCache.skin);
    head.position.y = 1.92;
    g.add(head);
    const legs = new THREE.Mesh(_rsGeoCache.legs, _rsMatCache.dark);
    legs.position.y = 0.34;
    g.add(legs);
    const spear = new THREE.Mesh(_rsGeoCache.spear, _rsMatCache.dark);
    spear.position.set(0.42, 1.45, 0.25);
    g.add(spear);
    return g;
  }

  function clearRemoteArmy(ownerId) {
    const map = remoteArmies.get(ownerId);
    if (!map) return;
    for (const unit of map.values()) {
      if (scene && unit.mesh) scene.remove(unit.mesh);
    }
    remoteArmies.delete(ownerId);
  }

  function init(threeScene) {
    scene = threeScene;
    updateBadge();
  }

  function updateBadge() {
    const el = document.getElementById('mp-status-badge');
    if (!el) return;
    if (connected) {
      const h = hybridState ? hybridState.humanCount : 1;
      const a = hybridState ? hybridState.aiCount : 5;
      el.textContent = `ONLINE • ${h}H / ${a}AI`;
      el.className = 'badge online';
    } else {
      el.textContent = 'OFFLINE SANDBOX';
      el.className = 'badge offline';
    }
  }

  function renderHybridPanel() {
    const el = document.getElementById('hybrid-status-panel');
    if (!el) return;
    if (!connected || !hybridState) {
      el.innerHTML = '<div class="muted">Offline Sandbox mode — run <code>npm install &amp;&amp; npm start</code> for live Hybrid Multiplayer &amp; server-controlled AI.</div>';
      return;
    }
    const rows = hybridState.kingdoms.map((k) => {
      const isMine = k.id === assignedKingdomId;
      const badge = k.controller === 'human'
        ? `<span style="color:#6ee7b7;font-weight:700;">🧑 ${k.ownerUsername || 'Human'}${isMine ? ' (You)' : ''}</span>`
        : k.temporarilyManagedByAI
          ? `<span style="color:#fbbf24;font-weight:700;">🤖 AI (Temp: ${k.ownerUsername})</span>`
          : `<span style="color:#93c5fd;">🤖 AI</span>`;
      return `<tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
        <td style="padding:4px 6px;">${k.banner} <strong style="color:${k.hex}">${k.name}</strong></td>
        <td style="padding:4px 6px;">${badge}</td>
        <td style="padding:4px 6px;text-align:center;">${k.castles}</td>
        <td style="padding:4px 6px;text-align:center;">${k.territories}</td>
        <td style="padding:4px 6px;text-align:center;">${k.army.count}/${k.army.cap}</td>
        <td style="padding:4px 6px;color:#cbd5e1;">${k.army.strategy}</td>
      </tr>`;
    }).join('');

    const recent = (hybridState.recentEvents || []).slice(-4).reverse()
      .map((e) => `<div style="color:#cbd5e1;font-size:0.72rem;margin-top:2px;">• ${e.text}</div>`).join('');

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong>Realm ${hybridState.roomCode} — Hybrid Status</strong>
        <span style="color:#f4d06f;">${hybridState.humanCount} Human • ${hybridState.aiCount} AI • ${hybridState.totalKingdoms} Total</span>
      </div>
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:0.74rem;text-align:left;">
          <thead><tr style="color:#94a3b8;border-bottom:1px solid rgba(255,255,255,0.16);">
            <th style="padding:3px 6px;">Kingdom</th><th style="padding:3px 6px;">Controller</th>
            <th style="padding:3px 6px;text-align:center;">Castles</th><th style="padding:3px 6px;text-align:center;">Lands</th>
            <th style="padding:3px 6px;text-align:center;">Army</th><th style="padding:3px 6px;">Action</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      ${recent ? `<div style="margin-top:8px;"><div style="color:#f4d06f;font-size:0.72rem;font-weight:700;">Live Server Events</div>${recent}</div>` : ''}`;
  }

  function syncAIArmyMarkers(hybrid) {
    if (!scene || !hybrid || !Array.isArray(hybrid.kingdoms)) return;
    for (const k of hybrid.kingdoms) {
      if (k.id === assignedKingdomId || k.controller === 'human') {
        const old = remoteAIArmies.get(k.id);
        if (old) { scene.remove(old.mesh); remoteAIArmies.delete(k.id); }
        continue;
      }
      let marker = remoteAIArmies.get(k.id);
      const y = (KOW.World && KOW.World.getHeight) ? KOW.World.getHeight(k.army.x, k.army.z) : 2.0;
      if (!marker) {
        const grp = new THREE.Group();
        const col = new THREE.Color(k.hex || '#b91c1c');
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.24, 10, 6),
          new THREE.MeshStandardMaterial({ color: 0x3b2d1f })
        );
        pole.position.y = 5;
        grp.add(pole);
        const flag = new THREE.Mesh(
          new THREE.PlaneGeometry(4.2, 2.2),
          new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
        );
        flag.position.set(2.1, 8.6, 0);
        grp.add(flag);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(4.5, 5.4, 24).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
        );
        ring.position.y = 0.35;
        grp.add(ring);
        grp.position.set(k.army.x, y, k.army.z);
        scene.add(grp);
        marker = { mesh: grp, tx: k.army.x, ty: y, tz: k.army.z };
        remoteAIArmies.set(k.id, marker);
      } else {
        marker.tx = k.army.x;
        marker.ty = y;
        marker.tz = k.army.z;
      }
    }
  }

  function applyHybridState(hybrid) {
    if (!hybrid) return;
    hybridState = hybrid;
    updateBadge();
    renderHybridPanel();
    syncAIArmyMarkers(hybrid);
  }

  function connect(name, room, password) {
    username = (name || 'Commander').trim();
    roomCode = (room || 'GLOBAL').trim().toUpperCase();

    if (typeof io === 'undefined') {
      if (KOW.UI) KOW.UI.toast('Multiplayer server not detected. Run "npm start" for real online multiplayer.', 'warn');
      connected = false;
      updateBadge();
      renderHybridPanel();
      return false;
    }

    if (socket) socket.disconnect();
    socket = io({ reconnection: true, reconnectionAttempts: 8 });

    socket.on('connect', () => {
      connected = true;
      updateBadge();
      socket.emit('join_world', { username, roomCode, password: password || '' });
      if (KOW.UI) KOW.UI.toast(`Connected to Hybrid Realm Server (${roomCode})!`, 'good');
    });

    socket.on('disconnect', () => {
      connected = false;
      updateBadge();
      renderHybridPanel();
      if (KOW.UI) KOW.UI.toast('Disconnected — AI temporarily guarding your kingdom while reconnecting...', 'warn');
    });

    socket.on('world_players', (playersList) => {
      for (const p of playersList) {
        if (p.id === socket.id) continue;
        upsertRemotePlayer(p);
      }
    });

    socket.on('world_state_sync', (state) => {
      if (!state) return;
      assignedKingdomId = state.assignedKingdomId || null;
      spawnSynced = true;
      if (state.spawn && KOW.Player && KOW.Player.state) {
        KOW.Player.state.x = Number(state.spawn.x) || 0;
        KOW.Player.state.z = Number(state.spawn.z) || 0;
        if (state.spawn.yaw !== undefined) KOW.Player.state.yaw = Number(state.spawn.yaw);
        const sy = KOW.World ? KOW.World.getHeight(KOW.Player.state.x, KOW.Player.state.z) : 2.2;
        KOW.Player.state.y = sy;
      }
      if (state.spawn && KOW.Army && KOW.Army.teleportPlayerSoldiers) {
        KOW.Army.teleportPlayerSoldiers(Number(state.spawn.x) || 0, Number(state.spawn.z) || 0);
      }
      if (state.color !== undefined) {
        if (KOW.Player && KOW.Player.setLocalColor) KOW.Player.setLocalColor(state.color);
        if (KOW.Army && KOW.Army.recolorPlayerSoldiers) KOW.Army.recolorPlayerSoldiers(state.color);
      }
      if (state.castleOwners && KOW.Castle) {
        for (const [castleId, info] of Object.entries(state.castleOwners)) {
          const c = KOW.Castle.castles.find((x) => x.id === castleId);
          if (c) KOW.Castle.setCastleOwner(c, info.faction, info.ownerName, true);
        }
      }
      if (state.territoryOwners && KOW.Territories) {
        for (const [tid, info] of Object.entries(state.territoryOwners)) {
          const t = KOW.Territories.territories.find((x) => x.id === tid);
          if (t && info.owner) KOW.Territories.setOwner(t, info.owner, true);
        }
      }
      if (Array.isArray(state.camps) && KOW.Castle) {
        for (const camp of state.camps) {
          KOW.Castle.deployMilitaryCamp(camp.x, camp.z, camp.faction, camp.ownerName, true);
        }
      }
      if (state.hybrid) applyHybridState(state.hybrid);
      if (state.reconnected && KOW.UI) {
        KOW.UI.toast(`Welcome back! Control of ${assignedKingdomId} restored with all progress intact.`, 'good');
      }
    });

    socket.on('hybrid_tick', (hybrid) => applyHybridState(hybrid));

    socket.on('kingdom_control_changed', (data) => {
      if (data && data.hybrid) applyHybridState(data.hybrid);
    });

    socket.on('castle_ownership_changed', (data) => {
      if (!KOW.Castle) return;
      const c = KOW.Castle.castles.find((x) => x.id === data.castleId);
      if (c) KOW.Castle.setCastleOwner(c, data.faction, data.ownerName, true);
      if (KOW.UI) KOW.UI.toast(`🏰 ${data.ownerName} conquered ${c ? c.name : data.castleId}!`, 'warn');
    });

    socket.on('territory_ownership_changed', (data) => {
      if (!KOW.Territories) return;
      const t = KOW.Territories.territories.find((x) => x.id === data.territoryId);
      if (t) KOW.Territories.setOwner(t, data.owner, true);
    });

    socket.on('diplomacy_changed', (data) => {
      if (KOW.Economy && data && data.a === assignedKingdomId) {
        KOW.Economy.diplomacy[data.b] = data.status;
      } else if (KOW.Economy && data && data.b === assignedKingdomId) {
        KOW.Economy.diplomacy[data.a] = data.status;
      }
      if (KOW.UI && data && data.message) KOW.UI.toast(`📜 ${data.message}`);
    });

    socket.on('battle_event', (bev) => {
      if (KOW.UI && bev && bev.breached) {
        KOW.UI.toast(`⚔️ Gate Breached! ${bev.attackerName} breached ${bev.castleName}!`, 'warn');
      }
    });

    socket.on('camp_deployed', (data) => {
      if (KOW.Castle) KOW.Castle.deployMilitaryCamp(data.x, data.z, data.faction, data.ownerName, true);
    });

    socket.on('player_moved', (p) => {
      if (!socket || p.id === socket.id) return;
      upsertRemotePlayer(p);
    });

    socket.on('remote_attack', (atk) => {
      if (!atk || !socket || atk.id === socket.id) return;
      const ax = Number(atk.x) || 0;
      const az = Number(atk.z) || 0;
      const hitRange = Math.max(4.8, Number(atk.range) || 5.0);
      const dmg = Math.max(5, Math.min(90, Number(atk.dmg) || 26));
      let didHit = false;
      if (KOW.Player) {
        const pp = KOW.Player.getPosition();
        if (Math.hypot(pp.x - ax, pp.z - az) <= hitRange) {
          if (KOW.Player.damage) KOW.Player.damage(dmg);
          if (KOW.Combat) KOW.Combat.spawnDustBurst(pp.x, (pp.y || 2) + 1.2, pp.z, 6, 0xfbbf24);
          if (KOW.UI) KOW.UI.toast(`⚔️ أصابك لاعب منافس (-${dmg} HP)`, 'warn');
          didHit = true;
        }
      }
      if (KOW.Army && KOW.Army.getSoldiers && KOW.Army.damageSoldier) {
        const arr = KOW.Army.getSoldiers();
        for (let i = 0; i < arr.length; i++) {
          const s = arr[i];
          if (s.faction !== 'player' || s.state === 'defeated' || s.active === false) continue;
          if (Math.hypot(s.x - ax, s.z - az) <= hitRange) {
            KOW.Army.damageSoldier(s, dmg, 'rival_player');
            if (KOW.Combat) KOW.Combat.spawnDustBurst(s.x, (s.y || 2) + 1.2, s.z, 4, 0xfbbf24);
            didHit = true;
          }
        }
      }
      if (didHit && KOW.Audio) KOW.Audio.swordHit();
    });

    socket.on('player_left', (id) => {
      const rp = remotePlayers.get(id);
      if (rp && scene) { scene.remove(rp.mesh); remotePlayers.delete(id); }
      clearRemoteArmy(id);
    });

    socket.on('remote_army_clear', (ownerId) => clearRemoteArmy(ownerId));

    socket.on('remote_army_sync', (payload) => {
      if (!scene || !payload || !payload.ownerId || !Array.isArray(payload.soldiers)) return;
      if (socket && payload.ownerId === socket.id) return;
      let map = remoteArmies.get(payload.ownerId);
      if (!map) {
        map = new Map();
        remoteArmies.set(payload.ownerId, map);
      }
      const seen = new Set();
      for (const s of payload.soldiers) {
        seen.add(s.i);
        let u = map.get(s.i);
        if (!u) {
          const mesh = getRemoteSoldierMesh(payload.color);
          mesh.position.set(s.x, s.y, s.z);
          scene.add(mesh);
          u = { mesh, tx: s.x, ty: s.y, tz: s.z, yaw: s.a || 0, color: payload.color, kingdomId: payload.kingdomId };
          map.set(s.i, u);
        } else {
          u.tx = s.x; u.ty = s.y; u.tz = s.z; u.yaw = s.a || 0;
        }
      }
      for (const [sid, u] of map.entries()) {
        if (!seen.has(sid)) {
          if (scene && u.mesh) scene.remove(u.mesh);
          map.delete(sid);
        }
      }
    });

    socket.on('chat_message', (msg) => {
      if (KOW.UI) KOW.UI.appendChat(msg.sender, msg.text);
    });

    socket.on('army_command_sync', (data) => {
      if (KOW.UI) KOW.UI.toast(`${data.sender} issued army order: ${data.cmd}`);
    });

    return true;
  }

  function upsertRemotePlayer(p) {
    if (!scene) return;
    let rp = remotePlayers.get(p.id);
    if (!rp) {
      const mesh = KOW.Player.buildWarriorMesh(p.color || 0xeab308, true);
      mesh.position.set(p.x || 0, p.y || 2.2, p.z || 0);
      scene.add(mesh);
      rp = { id: p.id, name: p.username || 'Rival', kingdomId: p.kingdomId || null, color: p.color || 0xeab308, mesh, targetX: p.x, targetY: p.y, targetZ: p.z, yaw: p.yaw || 0 };
      remotePlayers.set(p.id, rp);
    } else {
      rp.targetX = p.x; rp.targetY = p.y; rp.targetZ = p.z; rp.yaw = p.yaw || 0;
      if (p.kingdomId) rp.kingdomId = p.kingdomId;
      if (p.color !== undefined) rp.color = p.color;
    }
  }

  function update(dt) {
    for (const rp of remotePlayers.values()) {
      rp.mesh.position.lerp(new THREE.Vector3(rp.targetX, rp.targetY, rp.targetZ), Math.min(1, dt * 12));
      rp.mesh.rotation.y = rp.yaw;
    }
    for (const m of remoteAIArmies.values()) {
      m.mesh.position.lerp(new THREE.Vector3(m.tx, m.ty, m.tz), Math.min(1, dt * 4));
    }
    if (!connected || !socket || !spawnSynced || !KOW.Player) return;
    syncTimer += dt;
    if (syncTimer >= 0.08) {
      syncTimer = 0;
      const st = KOW.Player.state;
      socket.emit('player_move', { x: st.x, y: st.y, z: st.z, yaw: st.yaw, weapon: st.weapon, mounted: st.mounted, hp: st.hp });
    }
    const lerpAmt = Math.min(1, dt * 8);
    for (const map of remoteArmies.values()) {
      for (const u of map.values()) {
        u.mesh.position.x += (u.tx - u.mesh.position.x) * lerpAmt;
        u.mesh.position.y += (u.ty - u.mesh.position.y) * lerpAmt;
        u.mesh.position.z += (u.tz - u.mesh.position.z) * lerpAmt;
        u.mesh.rotation.y = u.yaw;
      }
    }
    armySyncTimer += dt;
    if (armySyncTimer >= 0.25 && KOW.Army && KOW.Army.getSoldiers) {
      armySyncTimer = 0;
      const list = [];
      const arr = KOW.Army.getSoldiers();
      for (let i = 0; i < arr.length && list.length < 50; i++) {
        const s = arr[i];
        if (s.faction !== 'player' || s.state === 'defeated' || s.active === false) continue;
        list.push({ i, x: s.x, y: s.y || 2, z: s.z, a: s.yaw || 0 });
      }
      socket.emit('army_sync', list);
    }
  }

  return {
    init, connect, update, renderHybridPanel,
    sendAttack(payload) { if (connected && socket) socket.emit('player_attack', payload); },
    sendArmyCommand(cmd, target) { if (connected && socket) socket.emit('army_command', { cmd, target }); },
    sendCastleCapture(castleId, faction, ownerName) {
      const realFac = (faction === 'player' && assignedKingdomId) ? assignedKingdomId : faction;
      if (connected && socket) socket.emit('castle_capture_attempt', { castleId, faction: realFac, ownerName });
    },
    sendTerritoryCapture(territoryId, owner) {
      const realOwner = (owner === 'player' && assignedKingdomId) ? assignedKingdomId : owner;
      if (connected && socket) socket.emit('territory_capture_attempt', { territoryId, owner: realOwner });
    },
    sendDiplomacy(targetFaction, status) {
      if (connected && socket) socket.emit('diplomacy_action', { targetFaction, status });
    },
    sendBuild(buildingType) {
      if (connected && socket) socket.emit('build_action', { buildingType });
    },
    sendRecruit(count) {
      if (connected && socket) socket.emit('recruit_action', { count });
    },
    sendCampDeployed(data) {
      if (connected && socket) socket.emit('camp_deployed', data);
    },
    sendChat(text) {
      if (connected && socket) socket.emit('chat_message', { text });
      else if (KOW.UI) KOW.UI.appendChat('You (Offline)', text);
    },
    isConnected() { return connected; },
    getRoomCode() { return roomCode; },
    getAssignedKingdom() { return assignedKingdomId; },
    getHybridState() { return hybridState; },
    hitPreview(x, z, range) {
      if (!connected) return false;
      const r = Math.max(4.6, Number(range) || 4.8);
      for (const rp of remotePlayers.values()) {
        if (Math.hypot((rp.targetX || 0) - x, (rp.targetZ || 0) - z) <= r) {
          if (KOW.Combat) KOW.Combat.spawnDustBurst(rp.targetX, (rp.targetY || 2) + 1.2, rp.targetZ, 7, 0xfbbf24);
          if (KOW.Audio) KOW.Audio.swordHit();
          if (KOW.UI) KOW.UI.toast(`⚔️ أصبت ${rp.name}!`, 'good');
          return true;
        }
      }
      for (const map of remoteArmies.values()) {
        for (const u of map.values()) {
          if (Math.hypot((u.tx || 0) - x, (u.tz || 0) - z) <= r) {
            if (KOW.Combat) KOW.Combat.spawnDustBurst(u.tx, (u.ty || 2) + 1.2, u.tz, 6, 0xfbbf24);
            if (KOW.Audio) KOW.Audio.swordHit();
            if (KOW.UI) KOW.UI.toast('⚔️ أصبت جندي منافس!', 'good');
            return true;
          }
        }
      }
      return false;
    },
    getRemoteCount() { return remotePlayers.size; },
    getRemotePlayers() {
      const out = [];
      for (const rp of remotePlayers.values()) {
        out.push({
          id: rp.id,
          name: rp.name,
          faction: rp.kingdomId || 'rival_player',
          kingdomId: rp.kingdomId || null,
          color: rp.color,
          x: rp.targetX || 0,
          y: rp.targetY || 2.2,
          z: rp.targetZ || 0,
          isRemotePlayer: true,
        });
      }
      return out;
    },
  };
})();
