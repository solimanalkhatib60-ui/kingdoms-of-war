# KINGDOMS OF WAR — 3D Multiplayer Medieval Kingdom Warfare

A playable 3D open-world medieval kingdom warfare game built with **Three.js**, **Node.js**, **Socket.IO**, and a persistent server-side JSON database (`data/world_db.json`).

> **Violence Setting**: Strictly **non-graphic**. Zero blood, zero gore, zero dismemberment. Combat uses sparks, dust puffs, shield rings, knockback, and stagger animations. Defeated soldiers kneel/retreat from combat and recover in the Hospital.

## Quick Start (Real Multiplayer Server)

1. Install Node.js 18+ if you do not already have it.
2. Open a terminal inside this folder and install dependencies:
   ```bash
   npm install
   ```
3. Start the authoritative multiplayer server:
   ```bash
   npm start
   ```
4. Open the game in your browser (PC, Samsung tablet, or phone on the same Wi-Fi):
   ```
   http://localhost:3000
   ```
   On a tablet/phone on the same Wi-Fi, replace `localhost` with your computer's local IP address (e.g. `http://192.168.1.10:3000`).

> **Offline Sandbox Mode**: If you open `public/index.html` directly without running `npm start`, the game honestly displays **"Offline Sandbox Mode"** in the top badge. You can still play the full 3D world against AI-defended rival castles, build your fortress, recruit and command armies, and complete missions. To synchronize with real friends, create accounts, join private rooms by invite code, and save to the shared persistent server database, run `npm start`.

## Controls

### PC / Desktop
- **W / A / S / D** or Arrow Keys: Move
- **Mouse Drag** (or click canvas to lock pointer): Rotate camera
- **Shift**: Sprint
- **Space**: Jump (press near wall/ladder to climb)
- **Left Click / F**: Attack (Sword / Bow / Spear)
- **Right Click / Q**: Shield Block / Parry
- **E**: Interact (open/close gates, mount/dismount horse, capture flag, collect resource, operate catapult/ram)
- **R**: Dodge Roll
- **1 / 2 / 3**: Switch Weapon (Sword & Shield / Bow / Spear)
- **H**: Mount / Dismount Horse
- **C**: Open Army Command Wheel
- **B**: Build Menu | **M**: World Map | **K**: Kingdom / Army

### Mobile & Tablet (Samsung / iOS)
- **Left Virtual Joystick**: Move warrior or horse
- **Right-Side Drag**: Rotate camera
- **On-screen buttons**: Attack, Block, Jump, Sprint, Dodge, Weapon Switch, Mount Horse, Army Command, Interact

## Project Structure

```
kingdoms_of_war/
├── package.json
├── server.js              # Authoritative Node.js + Socket.IO server & persistent DB
├── README.md
└── public/
    ├── index.html         # Game shell & full medieval UI
    ├── styles.css         # Responsive medieval theme & touch controls
    └── js/
        ├── config.js      # Constants, soldier types, buildings, missions, graphics presets
        ├── audio.js       # Procedural Web Audio medieval SFX
        ├── world.js       # 3D heightmap terrain, rivers, bridges, trees, day/night, weather
        ├── castle.js      # Detailed castles, 13 functional buildings, gates, towers, sieges
        ├── player.js      # Articulated 3D warrior, animations, camera, horse mount
        ├── army.js        # 8 soldier types, AI state machine, 9 commands, ram/catapult/ladders
        ├── combat.js      # Melee/ranged combat, hitstop, sparks, non-graphic KO & recovery
        ├── economy.js     # Resources, production, alliances, war/peace, trade, leaderboard, missions
        ├── multiplayer.js # Real Socket.IO client, rooms, sync, honest offline fallback
        ├── ui.js          # All menus, HUD, minimap, touch joystick, settings
        └── game.js        # Main engine loop, renderer, input binding, autosave
```
