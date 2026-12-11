import {
  GRID_SIZE,
  ROAD_TILES,
  FOREST_PROPS,
  isBuildableTile
} from './data.js';

export class IsometricRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 0;
    this.height = 0;
    this.tileW = 64;
    this.tileH = 32;
    this.originX = 0;
    this.originY = 0;

    // Offscreen cached painted terrain & night backdrop
    this.bgCanvas = document.createElement('canvas');
    this.bgCtx = this.bgCanvas.getContext('2d');

    // Ambient fireflies
    this.fireflies = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      phase: i * 0.7,
      speed: 0.4 + Math.random() * 0.6,
      size: 1.2 + Math.random() * 1.8
    }));
  }

  resize(w, h) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.bgCanvas.width = this.canvas.width;
    this.bgCanvas.height = this.canvas.height;

    // Fit 12x12 isometric diamond + margin for fortress & trees
    const maxTileWByWidth = (w * 0.88) / GRID_SIZE;
    const maxTileWByHeight = ((h * 0.76) / GRID_SIZE) * 2;
    this.tileW = Math.max(32, Math.min(maxTileWByWidth, maxTileWByHeight, 84));
    this.tileH = this.tileW * 0.5;

    const diamondHeight = GRID_SIZE * this.tileH;
    this.originX = w * 0.5;
    this.originY = (h - diamondHeight) * 0.5 + this.tileH * 0.45;

    this._renderPaintedBackdrop();
  }

  gridToScreen(gx, gy) {
    return {
      x: this.originX + (gx - gy) * (this.tileW * 0.5),
      y: this.originY + (gx + gy) * (this.tileH * 0.5)
    };
  }

  screenToGrid(sx, sy) {
    const dx = (sx - this.originX) / (this.tileW * 0.5);
    const dy = (sy - this.originY) / (this.tileH * 0.5);
    const gx = (dx + dy) * 0.5;
    const gy = (dy - dx) * 0.5;
    return { gx: Math.floor(gx), gy: Math.floor(gy) };
  }

  _drawIsoDiamond(ctx, gx, gy, scale = 1) {
    const cx = this.originX + (gx + 0.5 - (gy + 0.5)) * (this.tileW * 0.5);
    const cy = this.originY + (gx + 0.5 + (gy + 0.5)) * (this.tileH * 0.5);
    const hw = this.tileW * 0.5 * scale;
    const hh = this.tileH * 0.5 * scale;
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    return { cx, cy, hw, hh };
  }

  _renderPaintedBackdrop() {
    const ctx = this.bgCtx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const w = this.width;
    const h = this.height;

    // 1. Deep nocturnal painted sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#050814');
    sky.addColorStop(0.45, '#0d1730');
    sky.addColorStop(1, '#09121e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Moonlit atmospheric glow
    const moonX = w * 0.16;
    const moonY = h * 0.16;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, Math.min(w, h) * 0.35);
    moonGlow.addColorStop(0, 'rgba(205, 226, 255, 0.28)');
    moonGlow.addColorStop(0.35, 'rgba(110, 150, 210, 0.09)');
    moonGlow.addColorStop(1, 'rgba(10, 16, 32, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(0, 0, w, h);

    // Painted crescent moon
    ctx.save();
    ctx.fillStyle = '#e7effc';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#091124';
    ctx.beginPath();
    ctx.arc(moonX + 7, moonY - 4, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle stars
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 197) % 100) * 0.01 * w;
      const sy = ((i * 89) % 45) * 0.01 * h;
      ctx.fillStyle = `rgba(220, 235, 255, ${0.2 + (i % 5) * 0.12})`;
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }

    // Distant painted forest ridge silhouette
    ctx.fillStyle = '#08111c';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.38);
    for (let x = 0; x <= w; x += 28) {
      const ridge = Math.sin(x * 0.018) * 18 + Math.cos(x * 0.047) * 10;
      ctx.lineTo(x, h * 0.32 + ridge);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // 2. Isometric island earth cliff base
    const topCorner = this.gridToScreen(0, 0);
    const rightCorner = this.gridToScreen(GRID_SIZE, 0);
    const bottomCorner = this.gridToScreen(GRID_SIZE, GRID_SIZE);
    const leftCorner = this.gridToScreen(0, GRID_SIZE);
    const depth = this.tileH * 0.85;

    // Left cliff face
    ctx.fillStyle = '#121923';
    ctx.beginPath();
    ctx.moveTo(leftCorner.x, leftCorner.y);
    ctx.lineTo(bottomCorner.x, bottomCorner.y);
    ctx.lineTo(bottomCorner.x, bottomCorner.y + depth);
    ctx.lineTo(leftCorner.x, leftCorner.y + depth);
    ctx.closePath();
    ctx.fill();

    // Right cliff face
    ctx.fillStyle = '#0c1118';
    ctx.beginPath();
    ctx.moveTo(bottomCorner.x, bottomCorner.y);
    ctx.lineTo(rightCorner.x, rightCorner.y);
    ctx.lineTo(rightCorner.x, rightCorner.y + depth);
    ctx.lineTo(bottomCorner.x, bottomCorner.y + depth);
    ctx.closePath();
    ctx.fill();

    // 3. Painted Isometric Tiles
    for (let gy = 0; gy < GRID_SIZE; gy++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        const key = `${gx},${gy}`;
        const isRoad = ROAD_TILES.has(key);
        const seed = (gx * 37 + gy * 73) % 19;

        const { cx, cy, hw, hh } = this._drawIsoDiamond(ctx, gx, gy, 1.0);

        if (isRoad) {
          // Roman cobblestone road
          const grad = ctx.createLinearGradient(cx - hw, cy - hh, cx + hw, cy + hh);
          grad.addColorStop(0, '#3a414f');
          grad.addColorStop(1, '#262b36');
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(130, 145, 170, 0.25)';
          ctx.lineWidth = 1;
          ctx.stroke();

          // Flagstone brush dabs
          ctx.fillStyle = 'rgba(195, 205, 225, 0.08)';
          ctx.beginPath();
          ctx.ellipse(cx - hw * 0.22, cy - hh * 0.1, hw * 0.2, hh * 0.22, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(15, 20, 30, 0.22)';
          ctx.beginPath();
          ctx.ellipse(cx + hw * 0.18, cy + hh * 0.14, hw * 0.18, hh * 0.2, -0.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Painted midnight mossy forest turf
          const g1 = 36 + (seed % 7) * 2;
          const b1 = 32 + (seed % 5) * 2;
          const grad = ctx.createLinearGradient(cx, cy - hh, cx, cy + hh);
          grad.addColorStop(0, `rgb(24, ${g1 + 8}, ${b1 + 10})`);
          grad.addColorStop(1, `rgb(15, ${g1 - 4}, ${b1})`);
          ctx.fillStyle = grad;
          ctx.fill();

          ctx.strokeStyle = 'rgba(90, 130, 110, 0.16)';
          ctx.lineWidth = 0.9;
          ctx.stroke();

          // Subtle painted grass tuft
          if (seed % 3 === 0) {
            ctx.fillStyle = 'rgba(72, 128, 96, 0.16)';
            ctx.beginPath();
            ctx.ellipse(cx + (seed - 9) * 0.6, cy, hw * 0.28, hh * 0.25, 0.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Subtle rim around top island
    ctx.strokeStyle = 'rgba(120, 155, 195, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(topCorner.x, topCorner.y);
    ctx.lineTo(rightCorner.x, rightCorner.y);
    ctx.lineTo(bottomCorner.x, bottomCorner.y);
    ctx.lineTo(leftCorner.x, leftCorner.y);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  render(state, time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Draw cached painted terrain
    ctx.drawImage(this.bgCanvas, 0, 0, this.width, this.height);

    // Temporal Rift Portal at entrance (0.5, 3.5)
    this._drawRiftPortal(ctx, 0.45, 3.5, time);

    // Highlight buildable tiles when a unit card is selected
    if (state.selectedUnitDef) {
      for (let gy = 0; gy < GRID_SIZE; gy++) {
        for (let gx = 0; gx < GRID_SIZE; gx++) {
          if (isBuildableTile(gx, gy) && !state.getTowerAt(gx, gy)) {
            this._drawIsoDiamond(ctx, gx, gy, 0.9);
            const isHover = state.hoverTile && state.hoverTile.gx === gx && state.hoverTile.gy === gy;
            ctx.fillStyle = isHover ? 'rgba(77, 238, 234, 0.28)' : 'rgba(77, 238, 234, 0.08)';
            ctx.fill();
            ctx.strokeStyle = isHover ? 'rgba(77, 238, 234, 0.85)' : 'rgba(77, 238, 234, 0.25)';
            ctx.lineWidth = isHover ? 1.8 : 1;
            ctx.stroke();
          }
        }
      }
    } else if (state.hoverTile) {
      const { gx, gy } = state.hoverTile;
      if (gx >= 0 && gy >= 0 && gx < GRID_SIZE && gy < GRID_SIZE) {
        this._drawIsoDiamond(ctx, gx, gy, 0.94);
        ctx.strokeStyle = 'rgba(217, 178, 95, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Selected tower range & aura circle
    if (state.selectedTower) {
      this._drawTowerRange(ctx, state.selectedTower);
    }

    // Collect depth-sorted drawables: props, fortress, towers, enemies
    const drawables = [];

    for (const p of FOREST_PROPS) {
      drawables.push({
        depth: p.x + p.y + 0.5,
        draw: () => this._drawProp(ctx, p, time)
      });
    }

    // Roman Castrum Fortress at (11, 7)
    drawables.push({
      depth: 11 + 7 + 0.8,
      draw: () => this._drawFortress(ctx, 11.4, 7.5, time)
    });

    for (const t of state.towers) {
      drawables.push({
        depth: t.gx + t.gy + 0.55,
        draw: () => this._drawTower(ctx, t, t === state.selectedTower, time)
      });
    }

    for (const e of state.enemies) {
      drawables.push({
        depth: e.gx + e.gy + 0.1,
        draw: () => this._drawEnemy(ctx, e, time)
      });
    }

    drawables.sort((a, b) => a.depth - b.depth);
    for (const d of drawables) d.draw();

    // Projectiles & VFX
    this._drawProjectiles(ctx, state.projectiles);
    this._drawEffects(ctx, state.effects);
    this._drawFloatingTexts(ctx, state.floatingTexts);

    // Ambient torchlight additive glow & fireflies
    this._drawAtmosphere(ctx, time);

    ctx.restore();
  }

  _drawRiftPortal(ctx, gx, gy, time) {
    const pos = this.gridToScreen(gx, gy);
    const pulse = 1 + Math.sin(time * 3.2) * 0.08;
    const rx = this.tileW * 0.32 * pulse;
    const ry = this.tileH * 0.55 * pulse;

    const grad = ctx.createRadialGradient(pos.x, pos.y - 10, 2, pos.x, pos.y - 10, rx * 1.6);
    grad.addColorStop(0, 'rgba(130, 255, 255, 0.85)');
    grad.addColorStop(0.45, 'rgba(77, 238, 234, 0.35)');
    grad.addColorStop(1, 'rgba(77, 238, 234, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y - 10, rx * 1.5, ry * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(180, 255, 255, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y - 10, rx * 0.6, ry * 0.9, Math.sin(time) * 0.15, 0, Math.PI * 2);
    ctx.stroke();
  }

  _drawTowerRange(ctx, tower) {
    const pos = this.gridToScreen(tower.gx + 0.5, tower.gy + 0.5);
    const rx = tower.range * this.tileW * 0.5;
    const ry = tower.range * this.tileH * 0.5;
    ctx.save();
    ctx.fillStyle = 'rgba(77, 238, 234, 0.09)';
    ctx.strokeStyle = 'rgba(77, 238, 234, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawProp(ctx, prop, time) {
    const pos = this.gridToScreen(prop.x + 0.5, prop.y + 0.5);
    const s = this.tileW / 64;

    if (prop.type === 'pine') {
      // Painted dark pine tree with moonlit rim
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 3 * s, 14 * s, 7 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2d1e16';
      ctx.fillRect(pos.x - 2.5 * s, pos.y - 10 * s, 5 * s, 12 * s);

      const layers = [
        { y: -12, w: 16, h: 16, c: '#112922' },
        { y: -22, w: 13, h: 15, c: '#16352c' },
        { y: -31, w: 9, h: 13, c: '#1d4438' }
      ];
      for (const l of layers) {
        ctx.fillStyle = l.c;
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y + (l.y - l.h) * s);
        ctx.lineTo(pos.x + l.w * s, pos.y + l.y * s);
        ctx.lineTo(pos.x - l.w * s, pos.y + l.y * s);
        ctx.closePath();
        ctx.fill();
      }
    } else if (prop.type === 'cypress') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 2 * s, 10 * s, 5 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#122c24';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 22 * s, 7.5 * s, 22 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(130, 180, 175, 0.18)';
      ctx.beginPath();
      ctx.ellipse(pos.x - 2.5 * s, pos.y - 23 * s, 3 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.type === 'ruin') {
      // Broken Roman marble column
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 2 * s, 11 * s, 5.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#6f7785';
      ctx.fillRect(pos.x - 5 * s, pos.y - 18 * s, 10 * s, 19 * s);
      ctx.fillStyle = '#8b94a3';
      ctx.fillRect(pos.x - 6.5 * s, pos.y - 2 * s, 13 * s, 4 * s);
      ctx.beginPath();
      ctx.moveTo(pos.x - 5 * s, pos.y - 18 * s);
      ctx.lineTo(pos.x + 5 * s, pos.y - 15 * s);
      ctx.lineTo(pos.x + 5 * s, pos.y - 18 * s);
      ctx.closePath();
      ctx.fillStyle = '#4c5361';
      ctx.fill();
    } else if (prop.type === 'torch') {
      ctx.fillStyle = '#382a20';
      ctx.fillRect(pos.x - 2 * s, pos.y - 16 * s, 4 * s, 17 * s);
      const flicker = 0.85 + Math.sin(time * 11 + prop.x * 3) * 0.15;
      const glow = ctx.createRadialGradient(pos.x, pos.y - 18 * s, 1, pos.x, pos.y - 18 * s, 26 * s * flicker);
      glow.addColorStop(0, 'rgba(255, 220, 120, 0.9)');
      glow.addColorStop(0.35, 'rgba(255, 130, 40, 0.35)');
      glow.addColorStop(1, 'rgba(255, 90, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y - 18 * s, 26 * s * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 18 * s, 3 * s, 5 * s * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawFortress(ctx, gx, gy, time) {
    const pos = this.gridToScreen(gx, gy);
    const s = this.tileW / 64;
    ctx.save();
    ctx.translate(pos.x, pos.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 6 * s, 36 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone walls
    ctx.fillStyle = '#4f5666';
    ctx.fillRect(-28 * s, -36 * s, 56 * s, 40 * s);
    ctx.fillStyle = '#383e4b';
    ctx.fillRect(0, -36 * s, 28 * s, 40 * s);

    // Battlements
    for (let i = -28; i <= 20; i += 12) {
      ctx.fillStyle = i < 0 ? '#677082' : '#4a5160';
      ctx.fillRect(i * s, -44 * s, 8 * s, 8 * s);
    }

    // Twin Watchtowers
    ctx.fillStyle = '#5c6475';
    ctx.fillRect(-32 * s, -54 * s, 14 * s, 56 * s);
    ctx.fillStyle = '#424957';
    ctx.fillRect(18 * s, -54 * s, 14 * s, 56 * s);

    // Crimson Roman Banners
    ctx.fillStyle = '#8b1e24';
    ctx.fillRect(-29 * s, -46 * s, 8 * s, 16 * s);
    ctx.fillRect(21 * s, -46 * s, 8 * s, 16 * s);
    ctx.fillStyle = '#d9b25f';
    ctx.fillRect(-27 * s, -43 * s, 4 * s, 4 * s);
    ctx.fillRect(23 * s, -43 * s, 4 * s, 4 * s);

    // Arched Gate
    ctx.fillStyle = '#141824';
    ctx.beginPath();
    ctx.arc(0, -14 * s, 11 * s, Math.PI, 0);
    ctx.lineTo(11 * s, 4 * s);
    ctx.lineTo(-11 * s, 4 * s);
    ctx.closePath();
    ctx.fill();

    // Warm inner gate glow
    const gateGlow = ctx.createRadialGradient(0, -6 * s, 1, 0, -6 * s, 14 * s);
    gateGlow.addColorStop(0, 'rgba(255, 175, 75, 0.55)');
    gateGlow.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = gateGlow;
    ctx.fillRect(-11 * s, -22 * s, 22 * s, 26 * s);

    // Gate Braziers
    const fl = 0.85 + Math.sin(time * 9) * 0.15;
    for (const bx of [-15, 15]) {
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.arc(bx * s, -2 * s, 3.5 * s * fl, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawTower(ctx, t, isSelected, time) {
    const pos = this.gridToScreen(t.gx + 0.5, t.gy + 0.5);
    const s = this.tileW / 64;
    const recoil = Math.max(0, t.attackAnim) * 3 * s;

    ctx.save();
    ctx.translate(pos.x, pos.y);

    // Base plinth
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 3 * s, 15 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isSelected ? '#4deeea' : '#656e80';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#242b3d';
    ctx.beginPath();
    ctx.ellipse(0, -1.5 * s, 11 * s, 5.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Aquilifer aura pulse
    if (t.def.aura) {
      const aPulse = 0.12 + Math.sin(time * 3) * 0.05;
      ctx.strokeStyle = `rgba(244, 213, 141, ${aPulse + 0.2})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, t.def.auraRadius * this.tileW * 0.5, t.def.auraRadius * this.tileH * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Unit body
    const bob = Math.sin(time * 3 + t.gx) * 1.2 * s;
    ctx.translate(0, -recoil + bob);

    // Cloak / Armor
    ctx.fillStyle = t.def.color;
    ctx.beginPath();
    ctx.roundRect(-7 * s, -21 * s, 14 * s, 18 * s, 4 * s);
    ctx.fill();

    // Helmet / Head
    ctx.fillStyle = '#d4d9e6';
    ctx.beginPath();
    ctx.arc(0, -25 * s, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();

    // Plume / Crest
    ctx.fillStyle = t.def.accent;
    ctx.beginPath();
    ctx.ellipse(0, -31 * s, 4 * s, 2.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Unit-specific weapon silhouette
    if (t.def.id === 'hastatus') {
      // Scutum Shield + Gladius
      ctx.fillStyle = '#9e1c24';
      ctx.strokeStyle = '#f4d58d';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-11 * s, -20 * s, 7 * s, 13 * s);
      ctx.strokeRect(-11 * s, -20 * s, 7 * s, 13 * s);
      ctx.strokeStyle = '#e6ecf5';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(6 * s, -14 * s);
      ctx.lineTo(13 * s, -24 * s);
      ctx.stroke();
    } else if (t.def.id === 'sagittarius') {
      ctx.strokeStyle = '#e2c16b';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.arc(6 * s, -17 * s, 8 * s, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    } else if (t.def.id === 'ballista') {
      ctx.fillStyle = '#734b26';
      ctx.fillRect(-11 * s, -14 * s, 22 * s, 5 * s);
      ctx.strokeStyle = '#f4d58d';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(-12 * s, -18 * s);
      ctx.lineTo(0, -10 * s);
      ctx.lineTo(12 * s, -18 * s);
      ctx.stroke();
    } else if (t.def.id === 'vestal') {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(8 * s, -22 * s, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (t.def.id === 'chronomancer') {
      ctx.strokeStyle = '#4deeea';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.arc(0, -19 * s, 11 * s, time * 2, time * 2 + Math.PI * 1.3);
      ctx.stroke();
    } else if (t.def.id === 'praetorian') {
      ctx.strokeStyle = '#f4d58d';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(8 * s, -4 * s);
      ctx.lineTo(8 * s, -36 * s);
      ctx.stroke();
      ctx.fillStyle = '#f4d58d';
      ctx.beginPath();
      ctx.arc(8 * s, -37 * s, 3.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tier Pips
    for (let i = 0; i < t.tier; i++) {
      ctx.fillStyle = '#f4d58d';
      ctx.beginPath();
      ctx.arc((-4 + i * 4) * s, 4 * s, 1.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawEnemy(ctx, e, time) {
    const pos = this.gridToScreen(e.gx, e.gy);
    const s = this.tileW / 64;
    const floatY = Math.sin(time * 5 + e.id * 1.3) * 3 * s;
    const scale = e.def.isBoss ? 1.55 : 1;

    ctx.save();
    ctx.translate(pos.x, pos.y + floatY);

    // Spectral ground aura
    const glow = ctx.createRadialGradient(0, -12 * s * scale, 1, 0, -12 * s * scale, 18 * s * scale);
    glow.addColorStop(0, e.def.glow);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -12 * s * scale, 18 * s * scale, 0, Math.PI * 2);
    ctx.fill();

    // Ghostly cloak body
    ctx.fillStyle = e.slowTimer > 0 ? '#4deeea' : e.def.color;
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    ctx.moveTo(0, -28 * s * scale);
    ctx.quadraticCurveTo(10 * s * scale, -18 * s * scale, 8 * s * scale, -2 * s * scale);
    ctx.lineTo(3 * s * scale, -5 * s * scale);
    ctx.lineTo(0, 0);
    ctx.lineTo(-3 * s * scale, -5 * s * scale);
    ctx.lineTo(-8 * s * scale, -2 * s * scale);
    ctx.quadraticCurveTo(-10 * s * scale, -18 * s * scale, 0, -28 * s * scale);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Glowing eyes
    ctx.fillStyle = '#070b16';
    ctx.fillRect(-3.5 * s * scale, -21 * s * scale, 2.2 * s * scale, 2.2 * s * scale);
    ctx.fillRect(1.3 * s * scale, -21 * s * scale, 2.2 * s * scale, 2.2 * s * scale);

    // Boss crown
    if (e.def.isBoss) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(-8 * s, -42 * s);
      ctx.lineTo(-5 * s, -50 * s);
      ctx.lineTo(0, -45 * s);
      ctx.lineTo(5 * s, -50 * s);
      ctx.lineTo(8 * s, -42 * s);
      ctx.closePath();
      ctx.fill();
    }

    // Burn indicator
    if (e.burnTimer > 0) {
      ctx.fillStyle = 'rgba(255, 130, 40, 0.85)';
      ctx.beginPath();
      ctx.arc(0, -32 * s * scale, 3 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Health bar
    const barW = 24 * s * scale;
    const barH = 3.5 * s;
    const hpRatio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
    ctx.fillRect(-barW * 0.5, -36 * s * scale, barW, barH);
    ctx.fillStyle = hpRatio > 0.5 ? '#52e5a8' : hpRatio > 0.25 ? '#f4d58d' : '#ff5a5f';
    ctx.fillRect(-barW * 0.5, -36 * s * scale, barW * hpRatio, barH);

    ctx.restore();
  }

  _drawProjectiles(ctx, projectiles) {
    const s = this.tileW / 64;
    for (const p of projectiles) {
      const pos = this.gridToScreen(p.gx, p.gy);
      ctx.save();
      ctx.translate(pos.x, pos.y - 14 * s);
      if (p.kind === 'fire') {
        ctx.fillStyle = '#ff9f43';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5 * s, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'chrono') {
        ctx.fillStyle = '#4deeea';
        ctx.beginPath();
        ctx.arc(0, 0, 4 * s, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'bolt') {
        ctx.strokeStyle = '#f4d58d';
        ctx.lineWidth = 2.6 * s;
        ctx.beginPath();
        ctx.moveTo(-5 * s, 0);
        ctx.lineTo(5 * s, 0);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#e7effc';
        ctx.beginPath();
        ctx.arc(0, 0, 2.4 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawEffects(ctx, effects) {
    for (const fx of effects) {
      const pos = this.gridToScreen(fx.gx, fx.gy);
      const t = 1 - fx.life / fx.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2.2;
      const rx = fx.radius * this.tileW * 0.5 * (0.3 + 0.7 * t);
      const ry = fx.radius * this.tileH * 0.5 * (0.3 + 0.7 * t);
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 6, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawFloatingTexts(ctx, texts) {
    ctx.save();
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of texts) {
      const pos = this.gridToScreen(ft.gx, ft.gy);
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, pos.x, pos.y - 24 - (1 - ft.life / ft.maxLife) * 20);
    }
    ctx.restore();
  }

  _drawAtmosphere(ctx, time) {
    ctx.save();
    for (const f of this.fireflies) {
      const fx = ((f.x + Math.sin(time * f.speed + f.phase) * 0.03) * this.width);
      const fy = ((f.y + Math.cos(time * f.speed * 0.8 + f.phase) * 0.03) * this.height);
      const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2.5 + f.phase));
      ctx.fillStyle = `rgba(170, 255, 220, ${alpha})`;
      ctx.beginPath();
      ctx.arc(fx, fy, f.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
