// ============================================================================
// KINGDOMS OF WAR — Medieval HUD, Conquest Status, Territory Map & Touch UI
// ============================================================================

KOW.UI = (function () {
  let activeModal = null;

  function toast(msg, type = 'info') {
    const box = document.getElementById('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 350); }, 3400);
  }

  function appendChat(sender, text) {
    const log = document.getElementById('chat-log');
    if (!log) return;
    const line = document.createElement('div');
    line.innerHTML = `<strong>${sender}:</strong> ${text.replace(/</g, '&lt;')}`;
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
  }

  function updateHUD() {
    if (!KOW.Player || !KOW.Economy || !KOW.Army) return;
    const p = KOW.Player.state;
    const r = KOW.Economy.resources;

    const hpBar = document.getElementById('hud-hp-fill');
    const stBar = document.getElementById('hud-st-fill');
    if (hpBar) hpBar.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    if (stBar) stBar.style.width = `${Math.max(0, (p.stamina / p.maxStamina) * 100)}%`;

    const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    setTxt('res-gold', r.gold); setTxt('res-wood', r.wood); setTxt('res-stone', r.stone);
    setTxt('res-iron', r.iron); setTxt('res-food', r.food); setTxt('res-weapons', r.weapons);
    setTxt('res-armor', r.armor);
    const _pCap = KOW.CONFIG.MAX_PLAYER_SOLDIERS || 50;
    setTxt('hud-army-count', `${KOW.Army.getPlayerSoldierCount()}/${_pCap}`);
    setTxt('hud-injured-count', KOW.Army.getInjuredCount());
    setTxt('hud-kills', p.kills);
    setTxt('hud-weapon-label', p.weapon.toUpperCase());
    setTxt('hud-hp-num', `${Math.round(p.hp)} / ${p.maxHp}`);
    setTxt('hud-castles-owned', KOW.Castle ? KOW.Castle.getOwnedCastles('player').length : 1);

    const tod = KOW.World ? KOW.World.getTimeOfDay() : 0.3;
    const hrs = Math.floor(tod * 24);
    const mins = Math.floor((tod * 24 - hrs) * 60);
    setTxt('hud-clock', `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`);

    // Castle Conquest Status Bar when near any castle
    const cBar = document.getElementById('conquest-bar');
    if (cBar && KOW.Castle) {
      const near = KOW.Castle.findNearestCastle(p.x, p.z);
      if (near.castle && near.dist < 52) {
        const ch = KOW.Castle.getCastleHealth(near.castle);
        cBar.style.display = 'block';
        setTxt('cq-name', `${near.castle.name} (${near.castle.ownerName})`);
        setTxt('cq-hp-txt', `Walls ${ch.pct}% • Control ${Math.round(near.castle.captureProgress)}%`);
        const fill = document.getElementById('cq-fill');
        if (fill) {
          fill.style.width = `${Math.max(0, Math.min(100, near.castle.captureProgress))}%`;
          fill.style.background = '#' + near.castle.color.toString(16).padStart(6, '0');
        }
      } else if (KOW.Territories) {
        const nt = KOW.Territories.findNearest(p.x, p.z);
        if (nt.territory && nt.dist < 42) {
          const tt = nt.territory;
          cBar.style.display = 'block';
          setTxt('cq-name', `${tt.name} (${KOW.Territories.factionLabel(tt.owner)})`);
          setTxt('cq-hp-txt', `${tt.type.toUpperCase()} • Pop ${tt.pop} • Capture ${Math.round(tt.captureProgress)}%`);
          const fill = document.getElementById('cq-fill');
          if (fill) {
            fill.style.width = `${Math.max(0, Math.min(100, tt.captureProgress))}%`;
            fill.style.background = '#' + KOW.Territories.factionColor(tt.capturingBy || tt.owner).toString(16).padStart(6, '0');
          }
        } else {
          cBar.style.display = 'none';
        }
      } else {
        cBar.style.display = 'none';
      }
    }

    // Contextual Interact prompt
    const promptEl = document.getElementById('interact-prompt');
    if (promptEl && KOW.Castle) {
      let msg = '';
      const near = KOW.Castle.findNearestCastle(p.x, p.z);
      if (near.castle && near.dist < 34) {
        const gwp = KOW.Castle.worldPosOfBuilding(near.castle, near.castle.buildings[0]);
        if (Math.hypot(p.x - gwp.x, p.z - gwp.z) < 9) {
          msg = `[E] ${near.castle.gateOpen ? 'Close' : 'Open'} ${near.castle.name} Gate`;
        }
      }
      if (!msg && KOW.Army) {
        for (const se of KOW.Army.getSiegeEngines()) {
          if (Math.hypot(p.x - se.x, p.z - se.z) < 9) {
            msg = `[E] Fire ${se.type === 'catapult' ? 'Catapult' : 'Battering Ram'}`;
            break;
          }
        }
      }
      promptEl.textContent = msg;
      promptEl.style.display = msg ? 'block' : 'none';
    }

    drawMinimap();
  }

  function drawMinimap() {
    const cv = document.getElementById('minimap-canvas');
    if (!cv || !KOW.World || !KOW.Castle || !KOW.Player) return;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const scale = w / KOW.CONFIG.WORLD_SIZE;
    const toX = (x) => (x + KOW.CONFIG.WORLD_HALF) * scale;
    const toY = (z) => (z + KOW.CONFIG.WORLD_HALF) * scale;

    ctx.fillStyle = '#2e4d29';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#337ca0'; ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = -320; x <= 320; x += 20) {
      const rz = Math.sin(x * 0.014) * 22;
      if (x === -320) ctx.moveTo(toX(x), toY(rz)); else ctx.lineTo(toX(x), toY(rz));
    }
    ctx.stroke();

    // Territory circles + Castles
    for (const c of KOW.Castle.castles) {
      const hex = '#' + c.color.toString(16).padStart(6, '0');
      ctx.fillStyle = hex + '33';
      ctx.beginPath(); ctx.arc(toX(c.x), toY(c.z), 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hex;
      ctx.fillRect(toX(c.x) - 5, toY(c.z) - 5, 10, 10);
    }

    // Military Camps
    for (const camp of KOW.Castle.camps) {
      ctx.fillStyle = '#f6ad55';
      ctx.beginPath(); ctx.arc(toX(camp.x), toY(camp.z), 3.5, 0, Math.PI * 2); ctx.fill();
    }

    if (KOW.Army) {
      for (const s of KOW.Army.getSoldiers()) {
        if (!s.active) continue;
        ctx.fillStyle = s.faction === 'player' ? '#63b3ed' : '#fc8181';
        ctx.fillRect(toX(s.x) - 1.3, toY(s.z) - 1.3, 2.6, 2.6);
      }
    }

    const pp = KOW.Player.getPosition();
    ctx.fillStyle = '#f6e05e';
    ctx.beginPath(); ctx.arc(toX(pp.x), toY(pp.z), 4, 0, Math.PI * 2); ctx.fill();
  }

  function renderTerritoryMap() {
    const cv = document.getElementById('territory-canvas');
    const info = document.getElementById('territory-list');
    if (!cv || !info || !KOW.Castle) return;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const scale = w / KOW.CONFIG.WORLD_SIZE;
    const toX = (x) => (x + KOW.CONFIG.WORLD_HALF) * scale;
    const toY = (z) => (z + KOW.CONFIG.WORLD_HALF) * scale;

    ctx.fillStyle = '#254022'; ctx.fillRect(0, 0, w, h);

    // River & Roads
    ctx.strokeStyle = '#337ca0'; ctx.lineWidth = 8;
    ctx.beginPath();
    for (let x = -320; x <= 320; x += 20) {
      const rz = Math.sin(x * 0.014) * 22;
      if (x === -320) ctx.moveTo(toX(x), toY(rz)); else ctx.lineTo(toX(x), toY(rz));
    }
    ctx.stroke();

    ctx.strokeStyle = '#9e8d70'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(-115)); ctx.lineTo(toX(0), toY(95));
    ctx.moveTo(toX(-135), toY(-15)); ctx.lineTo(toX(135), toY(-15));
    ctx.stroke();

    // Conquerable Land Territories (16 regions alongside 10 main castles)
    if (KOW.Territories) {
      for (const t of KOW.Territories.territories) {
        const hex = '#' + KOW.Territories.factionColor(t.owner).toString(16).padStart(6, '0');
        ctx.fillStyle = hex + '2a';
        ctx.beginPath(); ctx.arc(toX(t.x), toY(t.z), Math.max(8, t.r * scale), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = hex; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = hex; ctx.beginPath(); ctx.arc(toX(t.x), toY(t.z), 3, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Territories & Castles
    info.innerHTML = '';
    // High-Contrast Kingdom Color Legend (6 Kingdoms + Neutral)
    const legend = document.createElement('div');
    legend.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px 10px;margin-bottom:8px;padding:6px 8px;background:rgba(15,23,42,0.75);border-radius:8px;font-size:0.74rem;';
    KOW.FACTIONS.forEach((f) => {
      legend.innerHTML += `<span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:2px;background:${f.hex};display:inline-block;"></span>${f.banner} ${f.name}</span>`;
    });
    legend.innerHTML += `<span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:2px;background:#94a3b8;display:inline-block;"></span>Neutral</span>`;
    info.appendChild(legend);

    for (const c of KOW.Castle.castles) {
      const facObj = KOW.FACTIONS.find((f) => f.id === c.faction);
      const hex = facObj ? facObj.hex : ('#' + c.color.toString(16).padStart(6, '0'));
      const ownerLabel = facObj ? facObj.name : c.ownerName;
      const ch = KOW.Castle.getCastleHealth(c);
      ctx.fillStyle = hex + '3a';
      ctx.beginPath(); ctx.arc(toX(c.x), toY(c.z), 28, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hex; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = hex; ctx.fillRect(toX(c.x) - 7, toY(c.z) - 7, 14, 14);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.strokeRect(toX(c.x) - 7, toY(c.z) - 7, 14, 14);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(c.name, toX(c.x), toY(c.z) - 11);
      ctx.fillStyle = '#e2e8f0'; ctx.font = '9px sans-serif';
      ctx.fillText(ownerLabel, toX(c.x), toY(c.z) + 18);

      const row = document.createElement('div');
      row.className = 'list-row';
      row.innerHTML = `
        <div><strong style="display:inline-flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:2px;background:${hex};display:inline-block;"></span>${c.name}</strong><div class="muted">Kingdom: ${ownerLabel} • Walls: ${ch.pct}% • Control: ${Math.round(c.captureProgress)}%</div></div>
        <div class="btn-group">
          <button class="btn-sm" data-act="march">${c.faction === 'player' ? '🛡️ Rally Army' : '⚔️ Siege Castle'}</button>
        </div>
      `;
      row.querySelector('[data-act="march"]').onclick = () => {
        KOW.Army.issueCommand('target', { x: c.x, z: c.z }, c.faction !== 'player' ? c.id : null);
        closeModal();
      };
      info.appendChild(row);
    }

    if (KOW.AIKingdoms) {
      const hdr = document.createElement('div');
      hdr.style.cssText = 'margin:10px 0 6px;font-weight:700;color:#f4d06f;font-size:0.84rem;';
      hdr.textContent = 'Live AI Kingdom Activity (' + KOW.AIKingdoms.getDifficulty().toUpperCase() + ')';
      info.appendChild(hdr);
      KOW.AIKingdoms.getStatuses().forEach((st) => {
        const r = document.createElement('div');
        r.className = 'list-row';
        r.innerHTML = `<div><strong>${st.id.toUpperCase()}</strong><div class="muted">Strategy: ${st.strategy.toUpperCase()} • Army: ${st.army} • Castles: ${st.castles} • Gold: ${st.gold}</div></div>`;
        info.appendChild(r);
      });
    }

    if (KOW.Territories) {
      const thdr = document.createElement('div');
      thdr.style.cssText = 'margin:10px 0 6px;font-weight:700;color:#f4d06f;font-size:0.84rem;';
      thdr.textContent = `Land Territories (Owned: ${KOW.Territories.getOwnedCount('player')} / ${KOW.Territories.territories.length})`;
      info.appendChild(thdr);
      for (const t of KOW.Territories.territories) {
        const inc = Object.entries(t.income).map(([k, v]) => `+${v} ${k}`).join(', ');
        const row = document.createElement('div');
        row.className = 'list-row';
        row.innerHTML = `<div><strong>${t.name}</strong><div class="muted">${KOW.Territories.factionLabel(t.owner)} • Pop ${t.pop} • ${inc}/10s</div></div><button class="btn-sm">🎯 March</button>`;
        row.querySelector('button').onclick = () => { KOW.Army.issueCommand('target', { x: t.x, z: t.z }); closeModal(); };
        info.appendChild(row);
      }
    }

    // Camps
    for (const camp of KOW.Castle.camps) {
      ctx.fillStyle = '#f6ad55';
      ctx.beginPath(); ctx.arc(toX(camp.x), toY(camp.z), 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '10px sans-serif';
      ctx.fillText('Camp', toX(camp.x), toY(camp.z) - 9);
    }

    const pp = KOW.Player.getPosition();
    ctx.fillStyle = '#f6e05e';
    ctx.beginPath(); ctx.arc(toX(pp.x), toY(pp.z), 6, 0, Math.PI * 2); ctx.fill();
  }

  function renderTreasuryMenu() {
    const el = document.getElementById('treasury-body');
    if (!el || !KOW.Economy) return;
    const sum = KOW.Economy.getTreasurySummary();
    const t = sum.treasury;
    const netCol = sum.netIncomePerMin >= 0 ? '#68d391' : '#fc8181';
    const moraleCol = sum.morale >= 75 ? '#68d391' : sum.morale >= 45 ? '#fbbf24' : '#fc8181';
    el.innerHTML = `
      <div class="list-row"><strong>Current Treasury Balance</strong><span class="pill">🪙 ${sum.gold.toLocaleString()}</span></div>
      <div class="list-row"><span>Income (per minute)</span><strong style="color:#68d391;">+${sum.incomePerMin}/min</strong></div>
      <div class="list-row"><span>Army Maintenance (per minute)</span><strong style="color:#fc8181;">-${sum.maintenancePerMin}/min</strong></div>
      <div class="list-row"><strong>Net Income (per minute)</strong><strong style="color:${netCol};">${sum.netIncomePerMin >= 0 ? '+' : ''}${sum.netIncomePerMin}/min</strong></div>
      <div class="list-row"><span>Food Consumption</span><strong style="color:#fbbf24;">-${sum.foodConsPerMin}/min</strong></div>
      <div class="list-row"><span>Army Morale</span><strong style="color:${moraleCol};">${sum.morale}%</strong></div>
      <div class="list-row"><span>Recruitment Capacity</span><strong>${sum.soldiers} / ${sum.recruitCap}</strong> <span class="muted">(Pop Cap: ${sum.populationCap})</span></div>
      <hr style="border:none;border-top:1px solid rgba(255,255,255,0.1);margin:6px 0;" />
      <div class="list-row"><span>Tax &amp; Mine Earnings</span><strong style="color:#68d391;">+${t.taxEarnings || 0}</strong></div>
      <div class="list-row"><span>Territory Capture Earnings</span><strong style="color:#68d391;">+${t.territoryEarnings || 0}</strong></div>
      <div class="list-row"><span>Enemy Kill Rewards</span><strong style="color:#68d391;">+${t.killEarnings || 0}</strong></div>
      <div class="list-row"><span>Castle Capture Rewards</span><strong style="color:#68d391;">+${t.castleEarnings || 0}</strong></div>
      <div class="list-row"><span>Mission Rewards</span><strong style="color:#68d391;">+${t.missionEarnings || 0}</strong></div>
      <div class="list-row"><span>Recruitment Expenses</span><strong style="color:#fc8181;">-${t.recruitExpenses || 0}</strong></div>
      <div class="list-row"><span>Building Expenses</span><strong style="color:#fc8181;">-${t.buildExpenses || 0}</strong></div>
      <div class="list-row"><span>Maintenance Paid</span><strong style="color:#fc8181;">-${t.maintenanceExpenses || 0}</strong></div>
    `;
  }

  function renderMedicalMenu() {
    const list = document.getElementById('medical-list');
    if (!list || !KOW.Army) return;
    const wounded = KOW.Army.getWoundedList();
    list.innerHTML = '';
    const hdr = document.createElement('div');
    hdr.className = 'muted';
    hdr.style.marginBottom = '8px';
    hdr.textContent = `Active Soldiers: ${KOW.Army.getPlayerSoldierCount()}/${KOW.CONFIG.MAX_PLAYER_SOLDIERS || 50} | Injured / Recovering: ${wounded.length} | Recovered Total: ${KOW.Army.getHealedTotal()}`;
    list.appendChild(hdr);

    if (wounded.length === 0) {
      list.innerHTML += '<div class="list-row"><strong>All soldiers are healthy and ready for duty!</strong></div>';
    } else {
      wounded.forEach((w) => {
        const el = document.createElement('div');
        el.className = 'list-row';
        el.innerHTML = `<div><strong>🩹 ${w.name}</strong><div class="muted">${w.status}</div></div><div class="pill">${w.hp}/${w.maxHp} HP</div>`;
        list.appendChild(el);
      });
    }

    const sendBtn = document.getElementById('btn-send-wounded');
    if (sendBtn) sendBtn.onclick = () => { KOW.Army.sendWoundedToHospital(); renderMedicalMenu(); };

    const tentBtn = document.getElementById('btn-build-tent');
    if (tentBtn) tentBtn.onclick = () => {
      const res = KOW.Economy.buildBuilding('medical_tent');
      toast(res.msg, res.ok ? 'good' : 'warn');
      renderMedicalMenu();
    };
  }

  function closeModal() {
    document.querySelectorAll('.modal').forEach((m) => m.classList.remove('open'));
    activeModal = null;
  }

  function openModal(id) {
    if (activeModal === id) { closeModal(); return; }
    closeModal();
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('open');
    activeModal = id;
    if (id === 'modal-build') renderBuildMenu();
    if (id === 'modal-army') renderArmyMenu();
    if (id === 'modal-commands') renderCommandsMenu();
    if (id === 'modal-missions') renderMissionsMenu();
    if (id === 'modal-leaderboard') renderLeaderboard();
    if (id === 'modal-diplomacy') renderDiplomacy();
    if (id === 'modal-market') renderMarket();
    if (id === 'modal-map') renderTerritoryMap();
    if (id === 'modal-medical') renderMedicalMenu();
    if (id === 'modal-treasury') renderTreasuryMenu();
    if (KOW.Audio) KOW.Audio.uiClick();
  }

  function renderBuildMenu() {
    const grid = document.getElementById('build-grid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const def of Object.values(KOW.BUILDINGS)) {
      const costStr = Object.entries(def.cost).map(([k, v]) => `${v} ${k}`).join(', ');
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-title">${def.icon} ${def.name}</div>
        <div class="card-desc">${def.desc}</div>
        <div class="card-effect">${def.effect}</div>
        <div class="card-cost">Cost: ${costStr}</div>
        <button class="btn-gold">Build</button>
      `;
      card.querySelector('button').onclick = () => {
        const res = KOW.Economy.buildBuilding(def.id);
        toast(res.msg, res.ok ? 'good' : 'warn');
        updateHUD();
      };
      grid.appendChild(card);
    }
    const repBtn = document.getElementById('btn-repair-castle');
    if (repBtn) {
      repBtn.onclick = () => {
        if (!KOW.Economy.spend({ wood: 40, stone: 40 })) { toast('Need 40 wood & 40 stone to repair.', 'warn'); return; }
        const n = KOW.Castle.repairAll(KOW.Castle.getPlayerCastle());
        toast(n > 0 ? `Repaired ${n} structure(s)!` : 'All castle walls are already intact.', 'good');
      };
    }
  }

  function renderArmyMenu() {
    const grid = document.getElementById('army-grid');
    if (!grid) return;
    const cap = KOW.CONFIG.MAX_PLAYER_SOLDIERS || 50;
    const cur = KOW.Army ? KOW.Army.getPlayerSoldierCount() : 0;
    const isFull = cur >= cap;
    grid.innerHTML = '';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'grid-column:1 / -1;padding:8px 12px;border-radius:8px;background:rgba(15,23,42,0.85);border:1px solid ' + (isFull ? '#ef4444' : '#f4d06f') + ';display:flex;justify-content:space-between;align-items:center;font-weight:700;';
    hdr.innerHTML = `<span>Your Army Capacity: <strong style="color:${isFull ? '#f87171' : '#f4d06f'};">${cur}/${cap}</strong></span><span style="font-size:0.8rem;color:#cbd5e1;">${isFull ? 'Your army is full (50/50).' : (cap - cur) + ' slots available'}</span>`;
    grid.appendChild(hdr);
    for (const def of Object.values(KOW.SOLDIERS)) {
      const costStr = Object.entries(def.cost).map(([k, v]) => `${v} ${k}`).join(', ');
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-title">${def.icon} ${def.name}</div>
        <div class="card-stats">HP ${def.hp} • ATK ${def.atk} • DEF ${def.def} • SPD ${def.speed}</div>
        <div class="card-effect">Strong vs: ${def.strongVs} | Weak vs: ${def.weakVs}</div>
        <div class="card-cost">${costStr}</div>
        <div style="display:flex;gap:6px;">
          <button class="btn-gold" data-n="1" style="flex:1;"${isFull ? ' disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>${isFull ? 'Full (50/50)' : 'Recruit +1'}</button>
          <button class="btn-sm" data-n="5" style="padding:8px 10px;font-weight:700;"${isFull ? ' disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>+5</button>
        </div>
      `;
      card.querySelectorAll('button').forEach((btn) => {
        btn.onclick = () => {
          const n = parseInt(btn.dataset.n, 10) || 1;
          const res = n > 1 && KOW.Economy.recruitMultiple
            ? KOW.Economy.recruitMultiple(def.id, n)
            : KOW.Economy.recruitSoldier(def.id);
          toast(res.msg, res.ok ? 'good' : 'warn');
          updateHUD();
          renderArmyMenu();
        };
      });
      grid.appendChild(card);
    }
  }

  function renderCommandsMenu() {
    const grid = document.getElementById('commands-grid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const cmd of KOW.ARMY_COMMANDS) {
      const btn = document.createElement('button');
      btn.className = 'cmd-btn' + (KOW.Army.getCommand() === cmd.id ? ' active' : '');
      btn.innerHTML = `<span class="cmd-icon">${cmd.icon}</span><strong>${cmd.label}</strong><small>${cmd.desc}</small>`;
      btn.onclick = () => { KOW.Army.issueCommand(cmd.id); closeModal(); };
      grid.appendChild(btn);
    }
  }

  function renderMissionsMenu() {
    const list = document.getElementById('missions-list');
    if (!list) return;
    list.innerHTML = '';
    for (const m of KOW.Economy.missions) {
      const rew = Object.entries(m.reward).map(([k, v]) => `+${v} ${k}`).join(', ');
      const el = document.createElement('div');
      el.className = 'list-row' + (m.done ? ' done' : '');
      el.innerHTML = `<div><strong>${m.done ? '✅' : '📜'} ${m.title}</strong><div class="muted">${m.desc}</div><div class="card-effect">Reward: ${rew}</div></div><div class="pill">${m.progress}/${m.target}</div>`;
      list.appendChild(el);
    }
  }

  function renderLeaderboard() {
    const tbody = document.getElementById('leaderboard-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    KOW.Economy.getLeaderboard().forEach((r, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>#${i + 1}</td><td>${r.name}</td><td>${r.strength}</td><td>${r.castle}</td><td>${r.resources}</td><td>${r.victories}</td>`;
      tbody.appendChild(tr);
    });
  }

  function renderMarket() {
    const body = document.getElementById('market-body');
    if (!body || !KOW.MARKET_PRICES) return;
    const res = KOW.Economy.resources;
    const mEarn = (KOW.Economy.getTreasurySummary().treasury || {}).marketEarnings || 0;
    let rows = `<div class="list-row" style="background:rgba(234,179,8,0.14);border:1px solid #f4d06f;">
      <div><strong>🪙 الرصيد الحالي: <span style="color:#f4d06f;">${Math.round(res.gold)}</span></strong><div class="muted">إجمالي أرباح السوق: +${mEarn} 🪙</div></div>
      <div class="muted" style="font-size:0.8rem;">بع الموارد لتجنيد جنودك</div>
    </div>`;
    for (const [key, info] of Object.entries(KOW.MARKET_PRICES)) {
      const have = Math.floor(res[key] || 0);
      const btns = info.lots.map((lot) => {
        const gain = Math.round(lot * info.sellPerUnit);
        const dis = have < lot ? ' disabled style="opacity:0.45;cursor:not-allowed;"' : '';
        return `<button class="btn-sm" data-k="${key}" data-q="${lot}"${dis}>بيع ${lot} (+${gain}🪙)</button>`;
      }).join('');
      rows += `<div class="list-row">
        <div><strong>${info.icon} ${info.label}</strong><div class="muted">لديك: <strong>${have}</strong> • السعر: ${info.sellPerUnit}🪙 للقطعة</div></div>
        <div class="btn-group">${btns}</div>
      </div>`;
    }
    body.innerHTML = rows;
    body.querySelectorAll('button[data-k]').forEach((b) => {
      b.onclick = () => {
        const r = KOW.Economy.sellResource(b.dataset.k, parseInt(b.dataset.q, 10));
        toast(r.msg, r.ok ? 'good' : 'warn');
        updateHUD();
        renderMarket();
      };
    });
  }

  function renderDiplomacy() {
    const list = document.getElementById('diplomacy-list');
    if (!list) return;
    const statusMap = {
      Allied:  { icon: '🤝', label: 'تحالف', color: '#22c55e' },
      Peace:   { icon: '🕊️', label: 'سلام',  color: '#38bdf8' },
      War:     { icon: '⚔️', label: 'حرب',   color: '#ef4444' },
      Neutral: { icon: '⚖️', label: 'محايد', color: '#94a3b8' },
    };
    list.innerHTML = '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px;padding:8px 10px;margin-bottom:10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(255,255,255,0.14);font-size:0.9rem;"><span>🤝 تحالف</span><span>🕊️ سلام</span><span>⚔️ حرب</span><span>⚖️ محايد</span></div>';
    KOW.FACTIONS.filter((f) => f.id !== 'player').forEach((f) => {
      const st = KOW.Economy.diplomacy[f.id] || 'Neutral';
      const sm = statusMap[st] || statusMap.Neutral;
      const el = document.createElement('div');
      el.className = 'list-row';
      el.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="width:14px;height:14px;border-radius:4px;background:${f.hex};display:inline-block;flex-shrink:0;"></span>
          <div>
            <strong>${f.banner} ${f.name}</strong>
            <div style="font-size:0.86rem;font-weight:700;color:${sm.color};margin-top:2px;">${sm.icon} ${sm.label}</div>
          </div>
        </div>
        <div class="btn-group" style="gap:6px;">
          <button class="btn-sm" data-s="Allied" title="تحالف" style="font-size:1.25rem;padding:6px 12px;${st === 'Allied' ? 'background:#16a34a;border-color:#4ade80;' : ''}">🤝</button>
          <button class="btn-sm" data-s="Peace" title="سلام" style="font-size:1.25rem;padding:6px 12px;${st === 'Peace' ? 'background:#0284c7;border-color:#7dd3fc;' : ''}">🕊️</button>
          <button class="btn-sm danger" data-s="War" title="حرب" style="font-size:1.25rem;padding:6px 12px;${st === 'War' ? 'background:#dc2626;border-color:#fca5a5;' : ''}">⚔️</button>
        </div>
      `;
      el.querySelectorAll('button').forEach((b) => { b.onclick = () => { KOW.Economy.setDiplomacy(f.id, b.dataset.s); renderDiplomacy(); }; });
      list.appendChild(el);
    });
  }

  function setupTouchControls(input) {
    // TRUE SIMULTANEOUS MULTI-TOUCH: Each zone tracks its own unique touch.identifier!
    let joyTouchId = null;
    let joyOrigin = null;
    let joySens = 1.0;
    let camSens = 1.0;
    const joyZone = document.getElementById('touch-joystick');
    const knob = document.getElementById('touch-knob');

    if (joyZone && knob) {
      joyZone.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (joyTouchId !== null) return;
        const t = e.changedTouches[0];
        joyTouchId = t.identifier;
        const rect = joyZone.getBoundingClientRect();
        joyOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, max: rect.width * 0.36 };
      }, { passive: false });

      joyZone.addEventListener('touchmove', (e) => {
        e.preventDefault();
        e.stopPropagation();
        for (const t of e.changedTouches) {
          if (t.identifier !== joyTouchId || !joyOrigin) continue;
          let dx = t.clientX - joyOrigin.x;
          let dy = t.clientY - joyOrigin.y;
          const dist = Math.hypot(dx, dy);
          if (dist > joyOrigin.max) { dx = (dx / dist) * joyOrigin.max; dy = (dy / dist) * joyOrigin.max; }
          knob.style.transform = `translate(${dx}px, ${dy}px)`;
          input.moveX = Math.max(-1, Math.min(1, (dx / joyOrigin.max) * joySens));
          input.moveY = Math.max(-1, Math.min(1, (-dy / joyOrigin.max) * joySens));
        }
      }, { passive: false });

      const endJoy = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === joyTouchId) {
            joyTouchId = null;
            joyOrigin = null;
            knob.style.transform = 'translate(0,0)';
            input.moveX = 0;
            input.moveY = 0;
          }
        }
      };
      joyZone.addEventListener('touchend', endJoy, { passive: false });
      joyZone.addEventListener('touchcancel', endJoy, { passive: false });
    }

    // INDEPENDENT CAMERA DRAG ZONE (never interrupted by joystick or buttons!)
    let camTouchId = null;
    let camLast = null;
    const camZone = document.getElementById('touch-camera');
    if (camZone) {
      camZone.addEventListener('touchstart', (e) => {
        if (camTouchId !== null) return;
        const t = e.changedTouches[0];
        camTouchId = t.identifier;
        camLast = { x: t.clientX, y: t.clientY };
      }, { passive: true });

      camZone.addEventListener('touchmove', (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier !== camTouchId || !camLast) continue;
          e.preventDefault();
          input.lookDX += (t.clientX - camLast.x) * 1.45 * camSens;
          input.lookDY += (t.clientY - camLast.y) * 1.25 * camSens;
          camLast = { x: t.clientX, y: t.clientY };
        }
      }, { passive: false });

      const endCam = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === camTouchId) {
            camTouchId = null;
            camLast = null;
          }
        }
      };
      camZone.addEventListener('touchend', endCam);
      camZone.addEventListener('touchcancel', endCam);
    }

    // Per-button independent multi-touch bindings
    const bindBtn = (id, downFn, upFn) => {
      const b = document.getElementById(id);
      if (!b) return;
      let btnTouchId = null;
      b.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (btnTouchId !== null) return;
        btnTouchId = e.changedTouches[0].identifier;
        b.classList.add('pressed');
        downFn && downFn();
      }, { passive: false });
      const endBtn = (e) => {
        e.preventDefault();
        e.stopPropagation();
        for (const t of e.changedTouches) {
          if (t.identifier === btnTouchId) {
            btnTouchId = null;
            b.classList.remove('pressed');
            upFn && upFn();
          }
        }
      };
      b.addEventListener('touchend', endBtn, { passive: false });
      b.addEventListener('touchcancel', endBtn, { passive: false });
      b.addEventListener('mousedown', () => { b.classList.add('pressed'); downFn && downFn(); });
      b.addEventListener('mouseup', () => { b.classList.remove('pressed'); upFn && upFn(); });
    };

    bindBtn('btn-t-attack', () => KOW.Player.triggerAttack());
    bindBtn('btn-t-block', () => { input.block = true; }, () => { input.block = false; });
    bindBtn('btn-t-jump', () => { input.jump = true; });
    bindBtn('btn-t-dodge', () => KOW.Player.triggerDodge());
    bindBtn('btn-t-sprint', () => { input.sprint = !input.sprint; toast(input.sprint ? 'Sprint ON' : 'Sprint OFF'); });
    bindBtn('btn-t-mount', () => { toast(KOW.Player.toggleMount() ? 'Mounted warhorse!' : 'Dismounted.'); });
    bindBtn('btn-t-interact', () => KOW.Game && KOW.Game.interact());
    bindBtn('btn-t-cmd', () => openModal('modal-commands'));
    bindBtn('btn-t-weapon', () => {
      const order = ['sword', 'bow', 'spear'];
      const next = order[(order.indexOf(KOW.Player.state.weapon) + 1) % 3];
      KOW.Player.setWeapon(next);
      toast('Weapon: ' + next.toUpperCase());
    });

    // Controls customization sliders + Restore Default Layout
    const applyLayout = (bs, js, op) => {
      document.documentElement.style.setProperty('--btn-scale', bs);
      document.documentElement.style.setProperty('--joy-scale', js);
      document.documentElement.style.setProperty('--ctrl-opacity', op);
    };
    const bsEl = document.getElementById('setting-btn-size');
    const jsEl = document.getElementById('setting-joy-size');
    const opEl = document.getElementById('setting-ctrl-opacity');
    const jSensEl = document.getElementById('setting-joy-sens');
    const cSensEl = document.getElementById('setting-cam-sens');
    const rstEl = document.getElementById('btn-reset-controls');
    const updateFromSliders = () => {
      const bs = bsEl ? bsEl.value : 1;
      const js = jsEl ? jsEl.value : 1;
      const op = opEl ? opEl.value : 0.88;
      joySens = jSensEl ? parseFloat(jSensEl.value) : 1;
      camSens = cSensEl ? parseFloat(cSensEl.value) : 1;
      applyLayout(bs, js, op);
      try { localStorage.setItem('kow_ctrl_layout', JSON.stringify({ bs, js, op, joySens, camSens })); } catch (_) {}
    };
    if (bsEl) bsEl.oninput = updateFromSliders;
    if (jsEl) jsEl.oninput = updateFromSliders;
    if (opEl) opEl.oninput = updateFromSliders;
    if (jSensEl) jSensEl.oninput = updateFromSliders;
    if (cSensEl) cSensEl.oninput = updateFromSliders;
    if (rstEl) rstEl.onclick = () => {
      if (bsEl) bsEl.value = 1;
      if (jsEl) jsEl.value = 1;
      if (opEl) opEl.value = 0.88;
      if (jSensEl) jSensEl.value = 1;
      if (cSensEl) cSensEl.value = 1;
      updateFromSliders();
      toast('Controls restored to default layout!', 'good');
    };
    try {
      const saved = JSON.parse(localStorage.getItem('kow_ctrl_layout') || 'null');
      if (saved) {
        if (bsEl) bsEl.value = saved.bs;
        if (jsEl) jsEl.value = saved.js;
        if (opEl) opEl.value = saved.op;
        applyLayout(saved.bs, saved.js, saved.op);
      }
    } catch (_) {}
  }

  return { toast, appendChat, updateHUD, openModal, closeModal, setupTouchControls, renderTerritoryMap };
})();
