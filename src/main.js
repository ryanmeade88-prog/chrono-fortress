import {
  PATH_WAYPOINTS,
  UNIT_DEFS,
  UNIT_MAP,
  ENEMY_TYPES,
  WAVES,
  isBuildableTile
} from './data.js';
import { IsometricRenderer } from './renderer.js';
import { sfx } from './audio.js';

const INITIAL_GOLD = 240;
const INITIAL_LIVES = 20;
const CHRONO_COOLDOWN = 18;

class ChronoFortressGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new IsometricRenderer(this.canvas);

    // DOM refs
    this.elGold = document.getElementById('stat-gold');
    this.elLives = document.getElementById('stat-lives');
    this.elWave = document.getElementById('stat-wave');
    this.elKills = document.getElementById('stat-kills');
    this.btnWave = document.getElementById('btn-wave');
    this.btnWaveLabel = document.getElementById('btn-wave-label');
    this.btnSpeed = document.getElementById('btn-speed');
    this.btnPause = document.getElementById('btn-pause');
    this.btnMute = document.getElementById('btn-mute');
    this.btnChrono = document.getElementById('btn-chrono');
    this.chronoStatus = document.getElementById('chrono-status');
    this.unitCardsWrap = document.getElementById('unit-cards');

    this.waveBanner = document.getElementById('wave-banner');
    this.waveBannerTitle = document.getElementById('wave-banner-title');
    this.waveBannerSub = document.getElementById('wave-banner-sub');

    this.inspector = document.getElementById('inspector');
    this.inspName = document.getElementById('insp-name');
    this.inspTier = document.getElementById('insp-tier');
    this.inspDesc = document.getElementById('insp-desc');
    this.inspDmg = document.getElementById('insp-dmg');
    this.inspRng = document.getElementById('insp-rng');
    this.inspSpd = document.getElementById('insp-spd');
    this.inspKills = document.getElementById('insp-kills');
    this.btnTarget = document.getElementById('btn-target');
    this.btnUpgrade = document.getElementById('btn-upgrade');
    this.btnSell = document.getElementById('btn-sell');
    this.inspClose = document.getElementById('insp-close');

    this.buildHint = document.getElementById('build-hint');
    this.buildHintUnit = document.getElementById('build-hint-unit');
    this.buildHintCancel = document.getElementById('build-hint-cancel');

    this.modalOverlay = document.getElementById('modal-overlay');
    this.modalTitle = document.getElementById('modal-title');
    this.modalSubtitle = document.getElementById('modal-subtitle');
    this.modalBody = document.getElementById('modal-body');
    this.modalSummary = document.getElementById('modal-summary');
    this.btnModalStart = document.getElementById('btn-modal-start');

    this._nextEntityId = 1;
    this.resetState();
    this._buildUnitDock();
    this._bindEvents();
    this._handleResize();

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  resetState() {
    this.gold = INITIAL_GOLD;
    this.lives = INITIAL_LIVES;
    this.kills = 0;
    this.waveIndex = 0; // 0..4 when active, 0 before wave 1
    this.waveActive = false;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.gameSpeed = 1;
    this.paused = false;
    this.gameOver = false;
    this.started = false;

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.effects = [];
    this.floatingTexts = [];

    this.selectedUnitDef = null;
    this.selectedTower = null;
    this.hoverTile = null;
    this.chronoCooldown = 0;
    this.bannerTimer = 0;

    this._syncUI();
    this._hideInspector();
  }

  _buildUnitDock() {
    this.unitCardsWrap.innerHTML = '';
    this.unitCardEls = {};
    UNIT_DEFS.forEach((def, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'unit-card';
      btn.dataset.unitId = def.id;
      btn.innerHTML = `
        <div class="unit-badge" style="border-color:${def.accent}">${def.icon}</div>
        <div class="unit-meta">
          <span class="unit-name">${idx + 1}. ${def.name}</span>
          <span class="unit-role">${def.role}</span>
          <span class="unit-cost">🪙 ${def.cost}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        sfx.unlock();
        this.selectUnitCard(def.id);
      });
      this.unitCardsWrap.appendChild(btn);
      this.unitCardEls[def.id] = btn;
    });
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._handleResize());

    this.btnModalStart.addEventListener('click', () => {
      sfx.unlock();
      if (this.gameOver) {
        this.resetState();
      }
      this.started = true;
      this.modalOverlay.classList.add('hidden');
      this._syncUI();
    });

    this.btnWave.addEventListener('click', () => {
      sfx.unlock();
      this.startNextWave();
    });

    this.btnSpeed.addEventListener('click', () => {
      sfx.unlock();
      this.gameSpeed = this.gameSpeed === 1 ? 2 : 1;
      this.btnSpeed.textContent = `${this.gameSpeed}x`;
    });

    this.btnPause.addEventListener('click', () => {
      sfx.unlock();
      this.paused = !this.paused;
      this.btnPause.textContent = this.paused ? '▶' : '⏸';
    });

    this.btnMute.addEventListener('click', () => {
      sfx.unlock();
      const muted = sfx.toggleMute();
      this.btnMute.textContent = muted ? '🔇' : '🔊';
    });

    this.btnChrono.addEventListener('click', () => {
      sfx.unlock();
      this.triggerChronoPulse();
    });

    this.inspClose.addEventListener('click', () => {
      this._hideInspector();
    });

    this.btnTarget.addEventListener('click', () => {
      if (!this.selectedTower) return;
      const modes = ['first', 'strongest', 'closest'];
      const next = modes[(modes.indexOf(this.selectedTower.targetMode) + 1) % modes.length];
      this.selectedTower.targetMode = next;
      this._updateInspector();
    });

    this.btnUpgrade.addEventListener('click', () => {
      if (!this.selectedTower) return;
      this.upgradeTower(this.selectedTower);
    });

    this.btnSell.addEventListener('click', () => {
      if (!this.selectedTower) return;
      this.sellTower(this.selectedTower);
    });

    this.buildHintCancel.addEventListener('click', () => {
      this.selectedUnitDef = null;
      this._syncUI();
    });

    // Pointer Events for unified Desktop Mouse + iPad Touch
    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.hoverTile = this.renderer.screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.hoverTile = null;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      sfx.unlock();
      const rect = this.canvas.getBoundingClientRect();
      const tile = this.renderer.screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
      this._handleTileTap(tile.gx, tile.gy);
    });

    // Keyboard shortcuts for Desktop
    window.addEventListener('keydown', (e) => {
      if (!this.started || this.gameOver) return;
      if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        if (UNIT_DEFS[idx]) this.selectUnitCard(UNIT_DEFS[idx].id);
      } else if (e.key === 'Escape') {
        this.selectedUnitDef = null;
        this._hideInspector();
        this._syncUI();
      } else if (e.key === ' ') {
        e.preventDefault();
        if (!this.waveActive) this.startNextWave();
        else this.triggerChronoPulse();
      }
    });
  }

  _handleResize() {
    const wrap = document.getElementById('stage-wrap');
    this.renderer.resize(wrap.clientWidth, wrap.clientHeight);
  }

  selectUnitCard(unitId) {
    const def = UNIT_MAP[unitId];
    if (!def) return;
    if (this.selectedUnitDef && this.selectedUnitDef.id === unitId) {
      this.selectedUnitDef = null;
    } else if (this.gold >= def.cost) {
      this.selectedUnitDef = def;
      this._hideInspector();
    }
    this._syncUI();
  }

  getTowerAt(gx, gy) {
    return this.towers.find((t) => t.gx === gx && t.gy === gy) || null;
  }

  _handleTileTap(gx, gy) {
    if (!this.started || this.gameOver) return;

    const existing = this.getTowerAt(gx, gy);
    if (existing) {
      this.selectedUnitDef = null;
      this.selectedTower = existing;
      this._updateInspector();
      this._syncUI();
      return;
    }

    if (this.selectedUnitDef) {
      if (isBuildableTile(gx, gy) && this.gold >= this.selectedUnitDef.cost) {
        this.placeTower(this.selectedUnitDef, gx, gy);
        // Keep unit selected if player can afford another, else clear
        if (this.gold < this.selectedUnitDef.cost) {
          this.selectedUnitDef = null;
        }
        this._syncUI();
      }
      return;
    }

    this._hideInspector();
  }

  placeTower(def, gx, gy) {
    this.gold -= def.cost;
    const tower = {
      id: this._nextEntityId++,
      def,
      gx,
      gy,
      tier: 1,
      totalSpent: def.cost,
      damage: def.damage,
      range: def.range,
      fireRate: def.fireRate,
      cooldown: 0,
      attackAnim: 0,
      kills: 0,
      targetMode: 'first'
    };
    this.towers.push(tower);
    this.selectedTower = tower;
    this._updateInspector();
    sfx.playPlace();
    this.effects.push({
      gx: gx + 0.5,
      gy: gy + 0.5,
      radius: 1.1,
      color: def.accent,
      life: 0.35,
      maxLife: 0.35
    });
  }

  getUpgradeCost(tower) {
    if (tower.tier >= 3) return null;
    return Math.round(tower.def.cost * (tower.tier === 1 ? 0.85 : 1.35));
  }

  upgradeTower(tower) {
    const cost = this.getUpgradeCost(tower);
    if (!cost || this.gold < cost) return;
    this.gold -= cost;
    tower.totalSpent += cost;
    tower.tier += 1;
    tower.damage = Math.round(tower.damage * 1.45);
    tower.range = Number((tower.range + 0.3).toFixed(2));
    tower.fireRate = Number((tower.fireRate * 1.15).toFixed(2));
    sfx.playUpgrade();
    this.effects.push({
      gx: tower.gx + 0.5,
      gy: tower.gy + 0.5,
      radius: 1.4,
      color: '#f4d58d',
      life: 0.45,
      maxLife: 0.45
    });
    this._updateInspector();
    this._syncUI();
  }

  sellTower(tower) {
    const refund = Math.round(tower.totalSpent * 0.7);
    this.gold += refund;
    this.towers = this.towers.filter((t) => t !== tower);
    this.floatingTexts.push({
      gx: tower.gx + 0.5,
      gy: tower.gy + 0.5,
      text: `+${refund}g`,
      color: '#f4d58d',
      life: 0.85,
      maxLife: 0.85
    });
    sfx.playSell();
    this._hideInspector();
    this._syncUI();
  }

  startNextWave() {
    if (this.waveActive || this.waveIndex >= WAVES.length || this.gameOver) return;
    const wave = WAVES[this.waveIndex];
    this.waveIndex += 1;
    this.waveActive = true;

    this.spawnQueue = [];
    for (const g of wave.groups) {
      for (let i = 0; i < g.count; i++) {
        this.spawnQueue.push({ type: g.type, delay: i === 0 ? 0.3 : g.interval });
      }
    }
    this.spawnTimer = 0.25;

    this.waveBannerTitle.textContent = wave.title;
    this.waveBannerSub.textContent = wave.subtitle;
    this.waveBanner.classList.remove('hidden');
    this.bannerTimer = 2.6;

    sfx.playHorn();
    this._syncUI();
  }

  triggerChronoPulse() {
    if (this.chronoCooldown > 0 || !this.started || this.gameOver) return;
    this.chronoCooldown = CHRONO_COOLDOWN;
    sfx.playChronoPulse();

    for (const e of this.enemies) {
      e.stunTimer = Math.max(e.stunTimer, 2.5);
      e.slowTimer = Math.max(e.slowTimer, 4.0);
      e.slowAmount = Math.max(e.slowAmount, 0.5);
      // Slight temporal rewind along the path
      e.dist = Math.max(0, e.dist - 0.65);
      this._updateEnemyPosition(e);
    }

    this.effects.push({
      gx: 5.5,
      gy: 5.5,
      radius: 9,
      color: '#4deeea',
      life: 0.75,
      maxLife: 0.75
    });
    this._syncUI();
  }

  _spawnEnemy(typeId) {
    const def = ENEMY_TYPES[typeId];
    const start = PATH_WAYPOINTS[0];
    const enemy = {
      id: this._nextEntityId++,
      def,
      hp: def.hp,
      maxHp: def.hp,
      dist: 0,
      gx: start.x + 0.5,
      gy: start.y + 0.5,
      slowTimer: 0,
      slowAmount: 0,
      stunTimer: 0,
      burnTimer: 0,
      burnDps: 0
    };
    this.enemies.push(enemy);
  }

  _updateEnemyPosition(e) {
    let remaining = e.dist;
    for (let i = 0; i < PATH_WAYPOINTS.length - 1; i++) {
      const a = PATH_WAYPOINTS[i];
      const b = PATH_WAYPOINTS[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (remaining <= segLen) {
        const t = remaining / segLen;
        e.gx = a.x + (b.x - a.x) * t + 0.5;
        e.gy = a.y + (b.y - a.y) * t + 0.5;
        return false;
      }
      remaining -= segLen;
    }
    return true; // Reached fortress
  }

  _loop(now) {
    const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = this.paused || !this.started || this.gameOver ? 0 : rawDt * this.gameSpeed;

    if (dt > 0) {
      this._update(dt);
    }

    this.renderer.render(this, now / 1000);
    requestAnimationFrame((t) => this._loop(t));
  }

  _update(dt) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.waveBanner.classList.add('hidden');
    }

    if (this.chronoCooldown > 0) {
      this.chronoCooldown = Math.max(0, this.chronoCooldown - dt);
      this._syncChronoBtn();
    }

    // Spawn wave enemies
    if (this.waveActive && this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.spawnQueue.shift();
        this._spawnEnemy(next.type);
        this.spawnTimer = this.spawnQueue.length > 0 ? this.spawnQueue[0].delay : 0;
      }
    }

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.stunTimer > 0) e.stunTimer -= dt;

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= e.burnDps * dt;
        if (e.hp <= 0) {
          this._killEnemy(e, null);
          continue;
        }
      }

      if (e.stunTimer <= 0) {
        const slowFactor = e.slowTimer > 0 ? 1 - e.slowAmount : 1;
        e.dist += e.def.speed * slowFactor * dt;
        const reachedEnd = this._updateEnemyPosition(e);
        if (reachedEnd) {
          this.lives = Math.max(0, this.lives - e.def.livesCost);
          this.enemies.splice(i, 1);
          sfx.playHitFortress();
          this._syncUI();
          if (this.lives <= 0) {
            this._endGame(false);
            return;
          }
        }
      }
    }

    // Update towers & Aquilifer auras
    const bannerTowers = this.towers.filter((t) => t.def.aura);
    for (const t of this.towers) {
      if (t.attackAnim > 0) t.attackAnim = Math.max(0, t.attackAnim - dt * 5);

      let speedMult = 1;
      let dmgMult = 1;
      for (const b of bannerTowers) {
        if (b !== t && Math.hypot(b.gx - t.gx, b.gy - t.gy) <= b.def.auraRadius) {
          speedMult = 1.25;
          dmgMult = 1.2;
          break;
        }
      }

      t.cooldown -= dt * speedMult;
      if (t.cooldown <= 0) {
        const target = this._findTarget(t);
        if (target) {
          t.cooldown = 1 / t.fireRate;
          t.attackAnim = 1;
          this._fireTower(t, target, dmgMult);
        }
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const dx = p.tx - p.gx;
      const dy = p.ty - p.gy;
      const dist = Math.hypot(dx, dy);
      if (p.target && p.target.hp > 0) {
        p.tx = p.target.gx;
        p.ty = p.target.gy;
      }
      const step = p.speed * dt;
      if (dist <= step) {
        this._impactProjectile(p);
        this.projectiles.splice(i, 1);
      } else {
        p.gx += (dx / dist) * step;
        p.gy += (dy / dist) * step;
      }
    }

    // Effects & floating text
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].life -= dt;
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Check wave completion
    if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.waveActive = false;
      const wave = WAVES[this.waveIndex - 1];
      this.gold += wave.bonus;
      this.floatingTexts.push({
        gx: 10.5,
        gy: 7.5,
        text: `Wave Clear +${wave.bonus}g`,
        color: '#f4d58d',
        life: 1.4,
        maxLife: 1.4
      });
      this._syncUI();
      if (this.waveIndex >= WAVES.length) {
        this._endGame(true);
      }
    }
  }

  _findTarget(tower) {
    const cx = tower.gx + 0.5;
    const cy = tower.gy + 0.5;
    const inRange = this.enemies.filter((e) => Math.hypot(e.gx - cx, e.gy - cy) <= tower.range);
    if (inRange.length === 0) return null;

    if (tower.targetMode === 'strongest') {
      return inRange.reduce((a, b) => (b.hp > a.hp ? b : a));
    }
    if (tower.targetMode === 'closest') {
      return inRange.reduce((a, b) =>
        Math.hypot(b.gx - cx, b.gy - cy) < Math.hypot(a.gx - cx, a.gy - cy) ? b : a
      );
    }
    return inRange.reduce((a, b) => (b.dist > a.dist ? b : a));
  }

  _fireTower(tower, target, dmgMult) {
    const dmg = Math.round(tower.damage * dmgMult);
    const kind = tower.def.projectile;

    if (kind === 'slash') {
      sfx.playSword();
      this._applyDamage(target, dmg, tower);
      for (const e of this.enemies) {
        if (e !== target && Math.hypot(e.gx - target.gx, e.gy - target.gy) <= tower.def.splash) {
          this._applyDamage(e, Math.round(dmg * 0.65), tower);
        }
      }
      this.effects.push({ gx: target.gx, gy: target.gy, radius: 0.9, color: '#f4d58d', life: 0.22, maxLife: 0.22 });
      return;
    }

    if (kind === 'arrow') sfx.playBow();
    else if (kind === 'bolt') sfx.playBallista();
    else if (kind === 'fire') sfx.playFire();
    else if (kind === 'chrono') sfx.playChrono();
    else if (kind === 'pulse') sfx.playBanner();

    this.projectiles.push({
      gx: tower.gx + 0.5,
      gy: tower.gy + 0.5,
      tx: target.gx,
      ty: target.gy,
      target,
      speed: kind === 'bolt' ? 11 : kind === 'arrow' ? 9.5 : 7.5,
      kind,
      dmg,
      tower
    });
  }

  _impactProjectile(p) {
    const def = p.tower.def;
    if (def.splash > 0) {
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.gx - p.tx, e.gy - p.ty) <= def.splash) {
          this._applyDamage(e, p.dmg, p.tower);
          if (def.slow > 0) {
            e.slowTimer = Math.max(e.slowTimer, 2.4);
            e.slowAmount = Math.max(e.slowAmount, def.slow);
          }
          if (def.burnDps) {
            e.burnTimer = 2.5;
            e.burnDps = def.burnDps;
          }
        }
      }
      this.effects.push({
        gx: p.tx,
        gy: p.ty,
        radius: def.splash,
        color: p.kind === 'chrono' ? '#4deeea' : '#ff9f43',
        life: 0.32,
        maxLife: 0.32
      });
    } else if (p.target && p.target.hp > 0) {
      this._applyDamage(p.target, p.dmg, p.tower);
    }
  }

  _applyDamage(enemy, rawDmg, tower) {
    if (enemy.hp <= 0) return;
    const armor = tower && tower.def.armorPiercing ? 0 : enemy.def.armor;
    const dmg = Math.max(1, Math.round(rawDmg * (1 - armor)));
    enemy.hp -= dmg;
    if (enemy.hp <= 0) {
      this._killEnemy(enemy, tower);
    }
  }

  _killEnemy(enemy, tower) {
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    this.gold += enemy.def.reward;
    this.kills += 1;
    if (tower) tower.kills += 1;
    sfx.playBanish();

    this.floatingTexts.push({
      gx: enemy.gx,
      gy: enemy.gy,
      text: `+${enemy.def.reward}`,
      color: '#ffd166',
      life: 0.7,
      maxLife: 0.7
    });

    if (this.selectedTower === tower) this._updateInspector();
    this._syncUI();
  }

  _endGame(victory) {
    this.gameOver = true;
    if (victory) sfx.playVictory();
    else sfx.playDefeat();

    this.modalTitle.textContent = victory ? 'VICTORY FOR ROME' : 'CASTRUM FALLEN';
    this.modalSubtitle.textContent = victory
      ? 'The Temporal Rift Is Sealed'
      : 'Ghosts Overran the Gates';
    this.modalBody.textContent = victory
      ? 'Your legions and chronomancers banished the Emperor’s Shade and saved the midnight fortress.'
      : 'The spectral legions breached the Castrum gates. Rally your defenses and try again.';

    this.modalSummary.innerHTML = `
      <div><span>WAVES</span><strong>${this.waveIndex} / ${WAVES.length}</strong></div>
      <div><span>BANISHED</span><strong>${this.kills}</strong></div>
      <div><span>CASTRUM HP</span><strong>${this.lives}</strong></div>
    `;
    this.modalSummary.classList.remove('hidden');
    this.btnModalStart.textContent = 'PLAY AGAIN';
    this.modalOverlay.classList.remove('hidden');
  }

  _updateInspector() {
    const t = this.selectedTower;
    if (!t) return;
    this.inspector.classList.remove('hidden');
    this.inspName.textContent = t.def.name;
    this.inspTier.textContent = `Tier ${'I'.repeat(t.tier)}`;
    this.inspDesc.textContent = t.def.desc;
    this.inspDmg.textContent = t.damage;
    this.inspRng.textContent = t.range.toFixed(1);
    this.inspSpd.textContent = `${t.fireRate.toFixed(1)}/s`;
    this.inspKills.textContent = t.kills;
    this.btnTarget.textContent = `Target: ${t.targetMode[0].toUpperCase() + t.targetMode.slice(1)}`;

    const upCost = this.getUpgradeCost(t);
    if (upCost === null) {
      this.btnUpgrade.textContent = 'MAX TIER';
      this.btnUpgrade.disabled = true;
    } else {
      this.btnUpgrade.textContent = `Upgrade (${upCost}g)`;
      this.btnUpgrade.disabled = this.gold < upCost;
    }
    this.btnSell.textContent = `Sell (+${Math.round(t.totalSpent * 0.7)}g)`;
  }

  _hideInspector() {
    this.selectedTower = null;
    this.inspector.classList.add('hidden');
  }

  _syncChronoBtn() {
    if (this.chronoCooldown <= 0) {
      this.btnChrono.disabled = false;
      this.chronoStatus.textContent = 'READY';
    } else {
      this.btnChrono.disabled = true;
      this.chronoStatus.textContent = `${Math.ceil(this.chronoCooldown)}s`;
    }
  }

  _syncUI() {
    this.elGold.textContent = this.gold;
    this.elLives.textContent = this.lives;
    this.elWave.textContent = `${this.waveIndex} / ${WAVES.length}`;
    this.elKills.textContent = this.kills;

    if (this.waveIndex >= WAVES.length) {
      this.btnWave.disabled = true;
      this.btnWaveLabel.textContent = this.waveActive ? 'Final Wave' : 'All Waves Clear';
    } else if (this.waveActive) {
      this.btnWave.disabled = true;
      this.btnWaveLabel.textContent = `Wave ${this.waveIndex} Active`;
    } else {
      this.btnWave.disabled = false;
      this.btnWaveLabel.textContent = `Start Wave ${this.waveIndex + 1}`;
    }

    for (const def of UNIT_DEFS) {
      const card = this.unitCardEls[def.id];
      if (!card) continue;
      const isSelected = this.selectedUnitDef && this.selectedUnitDef.id === def.id;
      card.classList.toggle('selected', isSelected);
      card.classList.toggle('disabled', this.gold < def.cost && !isSelected);
    }

    if (this.selectedUnitDef) {
      this.buildHintUnit.textContent = this.selectedUnitDef.name;
      this.buildHint.classList.remove('hidden');
    } else {
      this.buildHint.classList.add('hidden');
    }

    if (this.selectedTower) this._updateInspector();
    this._syncChronoBtn();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new ChronoFortressGame();
});
