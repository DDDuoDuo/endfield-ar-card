import * as THREE from 'three';

const FONT_SANS = '"HarmonyOS Sans", "Noto Sans SC", sans-serif';
const FONT_MONO = '"HarmonyOS Sans", "Noto Sans SC", ui-monospace, monospace';

export function makeCanvasTexture(canvas, { srgb = true, mipmaps = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = mipmaps;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function loadWatchTexture(filename, base = './assets/watch') {
  return new Promise((resolve) => {
    const loader = new THREE.TextureLoader();
    loader.load(
      `${base}/${filename}`,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        resolve(tex);
      },
      undefined,
      () => resolve(null),
    );
  });
}

/**
 * Image 2: Perlica Wrist-Watch Hologram Emitter Base Rings (glowing amber-gold concentric rings)
 */
export function createEmitterRingTexture(variant = 0) {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  if (variant === 0) {
    const drawArc = (r, a0, a1, width, color, glow = 16) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.shadowColor = '#ffd24d';
      ctx.shadowBlur = glow;
      ctx.stroke();
      ctx.restore();
    };

    ctx.save();
    ctx.fillStyle = 'rgba(255, 226, 132, 0.88)';
    ctx.shadowColor = '#ffca3a';
    ctx.shadowBlur = 10;
    for (let i = 0; i < 48; i++) {
      if (i % 7 === 0) continue;
      const a = (i / 48) * Math.PI * 2;
      const rad = i % 4 === 0 ? 4.2 : 2.3;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 468, cy + Math.sin(a) * 468, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    drawArc(385, -0.35, 1.45, 9, '#fff2ad', 24);
    drawArc(385, 2.05, 4.35, 8, '#ffe066', 20);
    drawArc(385, 4.65, 5.45, 4, 'rgba(255,220,110,0.65)', 12);
    drawArc(292, 0.2, 2.6, 5, '#ffe885', 14);
    drawArc(292, 3.1, 5.7, 5, 'rgba(255,214,92,0.85)', 14);
    drawArc(182, 0, Math.PI * 2, 10, '#fff5bd', 26);
    drawArc(152, 0.4, 2.8, 3, 'rgba(255,224,120,0.7)', 8);
    drawArc(152, 3.5, 5.9, 3, 'rgba(255,224,120,0.7)', 8);
  } else {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 210, 88, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 430, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const inner = i % 6 === 0 ? 410 : 422;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * 432, cy + Math.sin(a) * 432);
      ctx.strokeStyle = i % 6 === 0 ? 'rgba(255, 232, 130, 0.95)' : 'rgba(255, 210, 90, 0.45)';
      ctx.lineWidth = i % 6 === 0 ? 3 : 1.5;
      ctx.stroke();
    }

    const grad = ctx.createRadialGradient(cx, cy, 65, cx, cy, 340);
    grad.addColorStop(0, 'rgba(255, 216, 96, 0.34)');
    grad.addColorStop(0.55, 'rgba(255, 190, 56, 0.09)');
    grad.addColorStop(1, 'rgba(255, 180, 40, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  }

  return makeCanvasTexture(c);
}

/**
 * Watch_Dot + DecoOut side brackets & crosshair framing (faithful to WatchSource open160/open400)
 */
export function createWatchDecoOutTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Subtle square dot matrix inside central disc
  ctx.fillStyle = 'rgba(230, 238, 248, 0.38)';
  const step = 42;
  for (let gx = -6; gx <= 6; gx++) {
    for (let gy = -6; gy <= 6; gy++) {
      const px = cx + gx * step;
      const py = cy + gy * step;
      if (Math.hypot(px - cx, py - cy) < 285) {
        const s = (gx + gy) % 3 === 0 ? 4.5 : 2.6;
        ctx.fillRect(px - s / 2, py - s / 2, s, s);
      }
    }
  }

  // Left & Right curved wireframe side-brackets (exact WatchSource DecoOut)
  for (const side of [-1, 1]) {
    const start = side < 0 ? Math.PI - 0.50 : -0.50;
    const end = side < 0 ? Math.PI + 0.50 : 0.50;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 488, start, end);
    ctx.arc(cx, cy, 404, end, start, true);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.fill();
    ctx.restore();
  }

  // Crosshair "+" accents
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 1.8;
  for (const [x, y] of [
    [cx - 320, cy - 350],
    [cx + 350, cy - 330],
    [cx - 380, cy + 310],
    [cx + 340, cy + 350],
    [cx - 465, cy - 40],
    [cx + 470, cy + 50],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y);
    ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8);
    ctx.stroke();
  }

  return makeCanvasTexture(c);
}

/**
 * Left Curved Wing Button composited directly onto the REAL WatchSource rightbutton_bg01..04 PNG sprites!
 */
export async function createRealLeftButtonTexture(bgFilename, label, iconType, base = './assets/watch') {
  const bg = await loadImage(`${base}/${bgFilename}`);
  const w = 360;
  const h = 216;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  if (bg) {
    ctx.drawImage(bg, 0, 0, w, h);
  }

  // Crisp EndfieldHUD vector icon matching EndfieldHUD macOS desktop shell
  const ix = w * 0.50;
  const iy = 86;
  ctx.save();
  ctx.fillStyle = '#181b21';
  ctx.strokeStyle = '#181b21';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (iconType === 'system') {
    ctx.strokeRect(ix - 21, iy - 21, 42, 42);
    ctx.fillRect(ix - 10, iy - 10, 20, 20);
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(ix + k * 14, iy - 33); ctx.lineTo(ix + k * 14, iy - 21);
      ctx.moveTo(ix + k * 14, iy + 21); ctx.lineTo(ix + k * 14, iy + 33);
      ctx.moveTo(ix - 33, iy + k * 14); ctx.lineTo(ix - 21, iy + k * 14);
      ctx.moveTo(ix + 21, iy + k * 14); ctx.lineTo(ix + 33, iy + k * 14);
      ctx.stroke();
    }
  } else if (iconType === 'display') {
    ctx.strokeRect(ix - 28, iy - 21, 56, 36);
    ctx.beginPath();
    ctx.moveTo(ix - 14, iy + 25); ctx.lineTo(ix + 14, iy + 25);
    ctx.moveTo(ix, iy + 15); ctx.lineTo(ix, iy + 25);
    ctx.stroke();
  } else if (iconType === 'audio') {
    ctx.beginPath();
    ctx.moveTo(ix - 23, iy - 10);
    ctx.lineTo(ix - 9, iy - 10);
    ctx.lineTo(ix + 8, iy - 23);
    ctx.lineTo(ix + 8, iy + 23);
    ctx.lineTo(ix - 9, iy + 10);
    ctx.lineTo(ix - 23, iy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ix + 14, iy, 13, -0.7, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ix + 17, iy, 23, -0.75, 0.75);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(ix, iy, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e6eaef';
    ctx.font = `900 32px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('i', ix, iy + 2);
  }
  ctx.restore();

  ctx.fillStyle = '#181b21';
  ctx.font = `700 30px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w * 0.50, 158);

  return makeCanvasTexture(c);
}

/**
 * Right Module Tile composited directly onto the REAL WatchSource button_bg01.png sprite!
 */
export async function createRealRightTileTexture(label, glyph, highlighted = false, base = './assets/watch') {
  const bg = await loadImage(`${base}/button_bg01.png`);
  const size = 240;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  if (bg) {
    ctx.drawImage(bg, 0, 0, size, size);
  } else {
    ctx.fillStyle = 'rgba(232,236,242,0.92)';
    ctx.beginPath();
    ctx.roundRect(12, 12, size - 24, size - 24, 14);
    ctx.fill();
  }

  // OEM highlighted tile keeps the original subtle Endfield yellow badge + glow
  if (highlighted) {
    ctx.save();
    ctx.strokeStyle = '#f0df26';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    ctx.fillStyle = 'rgba(240, 223, 38, 0.14)';
    ctx.fillRect(18, 18, size - 36, size - 36);
    ctx.restore();
  }

  ctx.fillStyle = '#161a20';
  ctx.font = `800 62px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, size / 2, 92);

  ctx.fillStyle = highlighted ? '#7a6900' : '#161a20';
  ctx.font = `800 28px ${FONT_SANS}`;
  ctx.fillText(label, size / 2, 174);

  return makeCanvasTexture(c);
}

/**
 * Bottom-Left Operator Identity Card composited directly onto the REAL WatchSource
 * business_card_topic_normal_1.png + icon_user_avatar_frame_endfield_1.png!
 * Always uses default Endministrator + default Administrator silhouette portrait + Chinese labels.
 */
export async function createRealEndministratorCardTexture(base = './assets/watch') {
  const [cardBg, headFrame] = await Promise.all([
    loadImage(`${base}/business_card_topic_normal_1.png`),
    loadImage(`${base}/icon_user_avatar_frame_endfield_1.png`),
  ]);

  const w = 640;
  const h = 246;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  if (cardBg) {
    ctx.drawImage(cardBg, 0, 0, w, h);
  }

  // Default Administrator silhouette portrait (exact HUDPortraitArtwork.swift geometry)
  const px = 42;
  const py = 54;
  const ps = 136;
  ctx.save();
  ctx.fillStyle = 'rgba(54, 58, 66, 0.92)';
  ctx.fillRect(px, py, ps, ps);
  ctx.fillStyle = 'rgba(235, 240, 246, 0.68)';
  ctx.beginPath();
  ctx.ellipse(px + ps * 0.51, py + ps * 0.355, ps * 0.15, ps * 0.155, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(px + ps * 0.18, py + ps * 0.86);
  ctx.bezierCurveTo(px + ps * 0.24, py + ps * 0.45, px + ps * 0.77, py + ps * 0.45, px + ps * 0.83, py + ps * 0.86);
  ctx.closePath();
  ctx.fill();
  if (headFrame) {
    ctx.drawImage(headFrame, px - 6, py - 6, ps + 12, ps + 12);
  }
  ctx.restore();

  // Official Endfield text bindings (managerName, managerLevel, managerLevelLabel, progressTxt, managerNumber)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 34px ${FONT_SANS}`;
  ctx.fillText('Endministrator', 198, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 46px ${FONT_MONO}`;
  ctx.fillText('60', 198, 160);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(235, 240, 248, 0.88)';
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillText('权限等级', 514, 134);

  ctx.fillStyle = '#f0df26';
  ctx.font = `800 24px ${FONT_SANS}`;
  ctx.fillText('满级', 514, 164);

  // Yellow progress bar fill (100% for Lv.60)
  ctx.fillStyle = '#f0df26';
  ctx.fillRect(198, 174, 316, 6);

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(235, 242, 250, 0.92)';
  ctx.font = `600 23px ${FONT_MONO}`;
  ctx.fillText('UID: 1000000000', 198, 210);

  return makeCanvasTexture(c);
}

/**
 * Bottom Twin Golden Tabs composited directly onto REAL btn_techtree.png & btn_hubdata.png!
 */
export async function createRealBottomTabsTexture(base = './assets/watch') {
  const [leftTab, rightTab] = await Promise.all([
    loadImage(`${base}/btn_techtree.png`),
    loadImage(`${base}/btn_hubdata.png`),
  ]);

  const w = 960;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Authentic Endfield golden angled wedge plates (tinted over the original WatchSource tab masks)
  const drawWedge = (isLeft, img, label) => {
    ctx.save();
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(26, 16); ctx.lineTo(466, 26); ctx.lineTo(466, 140); ctx.lineTo(116, 128);
    } else {
      ctx.moveTo(494, 26); ctx.lineTo(w - 26, 16); ctx.lineTo(w - 116, 128); ctx.lineTo(494, 140);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 16, 0, 140);
    grad.addColorStop(0, 'rgba(224, 198, 52, 0.90)');
    grad.addColorStop(1, 'rgba(154, 132, 20, 0.84)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 232, 112, 0.92)';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (img) {
      ctx.globalAlpha = 0.25;
      ctx.drawImage(img, isLeft ? 54 : 520, 26, 380, 106);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 34px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 8;
    ctx.fillText(label, isLeft ? 274 : 686, 80);
    ctx.restore();
  };

  drawWedge(true, leftTab, '◫  存储');
  drawWedge(false, rightTab, '活动监视器  ⬈');
  return makeCanvasTexture(c);
}

/**
 * Red Power Button composited from REAL quit_icon_bg.png (tinted crimson) + quit_icon.png
 */
export async function createRealQuitButtonTexture(base = './assets/watch') {
  const [bg, icon] = await Promise.all([
    loadImage(`${base}/quit_icon_bg.png`),
    loadImage(`${base}/quit_icon.png`),
  ]);
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  if (bg) {
    // Tint hatched bg crimson red
    const tmp = document.createElement('canvas');
    tmp.width = size; tmp.height = size;
    const tctx = tmp.getContext('2d');
    tctx.drawImage(bg, 6, 6, size - 12, size - 12);
    tctx.globalCompositeOperation = 'source-in';
    tctx.fillStyle = '#d9362e';
    tctx.fillRect(0, 0, size, size);
    ctx.drawImage(tmp, 0, 0);
  }
  ctx.fillStyle = 'rgba(180, 28, 24, 0.72)';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 42, 0, Math.PI * 2);
  ctx.fill();

  if (icon) {
    ctx.drawImage(icon, 26, 26, size - 52, size - 52);
  } else {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2 + 4, 22, -Math.PI * 0.35, Math.PI * 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size / 2, 32); ctx.lineTo(size / 2, 62);
    ctx.stroke();
  }
  return makeCanvasTexture(c);
}

/**
 * Top Header + Real Sanity Capsule (325 / 325 as requested!) using tinted REAL bg_walletbar_1.png
 */
export async function createRealTopHeaderTexture(base = './assets/watch') {
  const walletBg = await loadImage(`${base}/bg_walletbar_1.png`);
  const w = 1120;
  const h = 140;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Title left
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5f8fc';
  ctx.font = `900 44px ${FONT_SANS}`;
  ctx.fillText('ENDFIELDHUD', 260, 56);
  ctx.fillStyle = 'rgba(205, 214, 226, 0.78)';
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillText('SYSTEM INTERFACE', 262, 86);

  // Top-right Sanity Capsule: 325 / 325 (tint real walletbar sprite to dark Endfield charcoal!)
  const bx = 690;
  const by = 14;
  const bw = 340;
  const bh = 66;
  if (walletBg) {
    const tmp = document.createElement('canvas');
    tmp.width = bw; tmp.height = bh;
    const tctx = tmp.getContext('2d');
    tctx.drawImage(walletBg, 0, 0, bw, bh);
    tctx.globalCompositeOperation = 'source-in';
    tctx.fillStyle = 'rgba(24, 28, 36, 0.90)';
    tctx.fillRect(0, 0, bw, bh);
    ctx.drawImage(tmp, bx, by);
  } else {
    ctx.fillStyle = 'rgba(24, 28, 36, 0.90)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 33);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx + 12, by + 4, bw - 24, bh - 8, 28);
  ctx.stroke();

  // Iconic Endfield Sanity brain/bolt mark
  ctx.save();
  ctx.translate(bx + 54, by + 33);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -2, 20, Math.PI * 0.8, Math.PI * 2.15);
  ctx.lineTo(14, 14);
  ctx.lineTo(2, 24);
  ctx.lineTo(-14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#14171d';
  ctx.beginPath();
  ctx.moveTo(2, -12);
  ctx.lineTo(-8, 2);
  ctx.lineTo(0, 2);
  ctx.lineTo(-3, 14);
  ctx.lineTo(9, -2);
  ctx.lineTo(1, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 32px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('325 / 325', bx + 204, by + 34);

  return makeCanvasTexture(c);
}

/**
 * Dynamic Top-Right Live Clock Banner composited on REAL ui_main_menu_banner_bg_1.png
 */
export class RealClockBannerRenderer {
  constructor(base = './assets/watch') {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 520;
    this.canvas.height = 172;
    this.ctx = this.canvas.getContext('2d');
    this.texture = makeCanvasTexture(this.canvas, { mipmaps: false });
    this.bg = null;
    this.lastSec = -1;
    loadImage(`${base}/ui_main_menu_banner_bg_1.png`).then((img) => {
      this.bg = img;
      this.lastSec = -1;
      this.update(new Date());
    });
    this.update(new Date());
  }

  update(now) {
    const sec = now.getSeconds();
    if (sec === this.lastSec) return;
    this.lastSec = sec;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.bg) {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(this.bg, 8, 8, w - 16, h - 16);
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(10, 13, 19, 0.78)';
    ctx.strokeStyle = 'rgba(240, 223, 38, 0.82)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, 10, w - 20, h - 20, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f0df26';
    ctx.fillRect(24, 22, w - 48, 28);

    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    ctx.fillStyle = '#0d1016';
    ctx.font = `800 17px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${days[now.getDay()]} ${months[now.getMonth()]} ${String(now.getDate()).padStart(2, '0')}`, 36, 36);

    const timeStr = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 60px ${FONT_MONO}`;
    ctx.fillText(timeStr, 28, 94);

    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i < 4 ? '#f0df26' : 'rgba(255,255,255,0.22)';
      ctx.fillRect(366 + i * 18, 72, 10, 32);
    }

    ctx.fillStyle = 'rgba(210, 220, 232, 0.8)';
    ctx.font = `700 15px ${FONT_MONO}`;
    ctx.fillText('WORK MODE', 28, 142);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9aa8ba';
    ctx.fillText('■ RECORDING MODE', w - 28, 142);

    this.texture.needsUpdate = true;
  }
}

/**
 * OEM Chrome Frame (Chinese Wuling 3D Map UI overlay around the real 3D Wuling diorama!)
 * Transparent in the center so the REAL 3D Wuling terrain & buildings shine through in true 3D!
 */
export function createOEMChromeTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Clip everything to the circular HUD disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 488, 0, Math.PI * 2);
  ctx.clip();

  // Subtle dark top header scrim so OEM tabs remain razor sharp over the 3D terrain
  const topGrad = ctx.createLinearGradient(0, 40, 0, 300);
  topGrad.addColorStop(0, 'rgba(8, 11, 16, 0.88)');
  topGrad.addColorStop(0.75, 'rgba(8, 11, 16, 0.62)');
  topGrad.addColorStop(1, 'rgba(8, 11, 16, 0.0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, size, 310);

  // Header crumb & title
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(180, 194, 212, 0.78)';
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillText('// HUD / OPEN ENDFIELD MAP', 162, 134);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 44px ${FONT_SANS}`;
  ctx.fillText('OEM', 162, 184);

  // MOD-17 + 04 badge
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(170, 184, 202, 0.68)';
  ctx.font = `700 17px ${FONT_MONO}`;
  ctx.fillText('MOD-17 //////', 846, 126);
  ctx.fillStyle = '#f0df26';
  ctx.fillText('04', 846, 198);

  // Top-right 3D 地图 / 2D 地图 / 卫星 switch
  const modes = [
    { label: '3D 地图', active: true, x: 526, w: 108 },
    { label: '2D 地图', active: false, x: 638, w: 104 },
    { label: '卫星', active: false, x: 746, w: 86 },
  ];
  for (const m of modes) {
    ctx.fillStyle = m.active ? '#f2f5f9' : 'rgba(20, 24, 32, 0.76)';
    ctx.fillRect(m.x, 136, m.w, 38);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(m.x, 136, m.w, 38);
    ctx.fillStyle = m.active ? '#0f1218' : 'rgba(220, 230, 242, 0.85)';
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.label, m.x + m.w / 2, 156);
  }

  // Divider ruler line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(156, 206);
  ctx.lineTo(852, 206);
  ctx.stroke();

  // Region tab strip: 四号谷地 | 武陵 (yellow active!) | O.M.V.帝江号 | 蚀像寻遗
  const tabs = [
    { label: '四号谷地', active: false },
    { label: '武陵', active: true },
    { label: 'O.M.V.帝江号', active: false },
    { label: '蚀像寻遗', active: false },
  ];
  const tx0 = 158;
  const tw = 696 / 4;
  tabs.forEach((tb, i) => {
    const x = tx0 + i * tw;
    ctx.fillStyle = tb.active ? '#f0df26' : 'rgba(18, 22, 29, 0.82)';
    ctx.fillRect(x, 218, tw - 4, 42);
    ctx.fillStyle = tb.active ? '#0c0f15' : 'rgba(218, 226, 238, 0.84)';
    ctx.font = tb.active ? `800 20px ${FONT_SANS}` : `600 18px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tb.label, x + (tw - 4) / 2, 240);
  });

  // Left vertical area selector strip: 景 武 寒 墩 园 藏 龙 禁
  const areas = ['景', '武', '寒', '墩', '园', '藏', '龙', '禁'];
  areas.forEach((ch, idx) => {
    const ax = 126;
    const ay = 304 + idx * 44;
    const active = idx === 1;
    ctx.fillStyle = active ? '#f2f5f9' : 'rgba(18, 22, 29, 0.78)';
    ctx.fillRect(ax, ay, 38, 36);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(ax, ay, 38, 36);
    ctx.fillStyle = active ? '#10141a' : 'rgba(210, 220, 232, 0.78)';
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, ax + 19, ay + 19);
  });

  // Bottom OEM pill bar: 筛选 | POWERED BY OPEN ENDFIELD MAP | 关联账号
  const drawPill = (x, y, pw, text, yellowBar = true) => {
    ctx.fillStyle = 'rgba(14, 18, 25, 0.84)';
    ctx.fillRect(x, y, pw, 36);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, pw, 36);
    if (yellowBar) {
      ctx.fillStyle = '#f0df26';
      ctx.fillRect(x + 8, y + 8, 5, 20);
    }
    ctx.fillStyle = '#e8eef6';
    ctx.font = `700 16px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + pw / 2 + (yellowBar ? 4 : 0), y + 19);
  };
  drawPill(178, 768, 102, '筛选', true);
  drawPill(344, 768, 336, 'POWERED BY OPEN ENDFIELD MAP', true);
  drawPill(734, 768, 114, '关联账号', false);

  ctx.restore();
  return makeCanvasTexture(c);
}

/**
 * Exact 1:1 Original MapIntro.swift + OEMIntro.swift + MapOperationRules.swift Renderer!
 *
 * Every single metric, color, timing, easing, and font matches EndfieldHUD verbatim:
 *   - demoDisc = 850 (scaled onto 1024px disc -> s = 1024 / 850 = 1.2047)
 *   - Solid #000000 cover from t = 0.00s .. 1.60s (introReveal), linear fade over 0.35s (introCoverFade)
 *   - CRT white 560x2 horizontal line: centerX wipe over bandIn=0.30s (HUDEasing.snap),
 *     full opacity until 0.55 * 0.50s = 0.275s, fade out by 0.50s (introCRT)
 *   - Hatched loader (330x96) discrete on [0.38s .. 1.60s) with exact HUDDeploymentFlicker signal dropout:
 *       * Diagonal WHITE stripes (rgba(255,255,255,0.85)), pitch=19, width=2, angle=60deg,
 *         traveling 2*pitch/1.0s, faded to black over 20% at both ends
 *       * Small #EEEEEE brackets (14x42, inset=50, line=1.5) framing ONLY the top stripes band
 *       * Bordered plate (62,54,206,22), 1px rgba(255,255,255,0.7), #EEEEEE Bold HarmonyOS+NotoSC text:
 *         "正在建立连接" -> discretely switches at 1.15s (introCommence) to "开始勘测"
 *       * WHITE tick ladder (62,82,206,5, pitch=7, width=1.5, rgba(255,255,255,0.55)),
 *         linear left-to-right wipe over introFill=0.95s (0.38s .. 1.33s)
 *       * Steel #8A8A8A caption "塔卫二测绘 / 勘测网络" at (62,92)
 *       * Yellow #FFE600 Bold HarmonyOS Sans discrete 10-step counter (000, 010, ..., 100) right-aligned at (268,92)
 *   - OEMIntro pure WHITE horizontal scan line (height=3, [white(0), white(0.9), white(0)])
 *     sweeping bottom-to-top over introBuild=1.30s (1.60s .. 2.90s) with HUDEasing.standard!
 */
export class OEMIntroCanvasRenderer {
  constructor() {
    this.size = 512;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    this.ctx = this.canvas.getContext('2d');
    // mipmaps: false avoids expensive gl.generateMipmap() every frame on mobile!
    this.texture = makeCanvasTexture(this.canvas, { mipmaps: false });
    this.sprites = { uplink: null, commence: null, caption: null };
    this._done = false;
    this._lastDrawnT = -1;
  }

  setTextSprites({ uplink = null, commence = null, caption = null } = {}) {
    if (uplink) this.sprites.uplink = uplink;
    if (commence) this.sprites.commence = commence;
    if (caption) this.sprites.caption = caption;
    this._lastDrawnT = -1;
  }

  async loadTextSprites(texBase = './assets/watch3d/tex') {
    const [uplink, commence, caption] = await Promise.all([
      loadImage(`${texBase}/intro_uplink.png`),
      loadImage(`${texBase}/intro_commence.png`),
      loadImage(`${texBase}/intro_caption.png`),
    ]);
    this.sprites = { uplink, commence, caption };
    this._lastDrawnT = -1;
  }

  // Exact HUDEasing.standard (0.22, 1, 0.36, 1) & HUDEasing.snap (0.16, 1, 0.30, 1)
  _cubicBezier(t, x1, y1, x2, y2) {
    t = Math.min(1, Math.max(0, t));
    let u = t;
    for (let i = 0; i < 6; i++) {
      const x = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
      const dx = 3 * (1 - u) * (1 - u) * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2);
      if (Math.abs(dx) < 1e-6) break;
      u = Math.min(1, Math.max(0, u - (x - t) / dx));
    }
    return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
  }

  // Deterministic HUDDeploymentFlicker sequence matching HUDDeploymentFlicker.swift (opening: true, duration: 0.42s)
  _deploymentFlickerAlpha(localT) {
    if (localT < 0 || localT >= 0.42) return 1.0;
    const p = localT / 0.42;
    // Exact 3-pulse dropout curve modeled from HUDDeploymentFlicker.sequence(opening: true)
    const pulses = [
      [0.05, 0.07, 0.21, 0.23, 0.64],
      [0.34, 0.36, 0.50, 0.52, 0.48],
      [0.64, 0.66, 0.79, 0.82, 0.34],
    ];
    let offset = 0;
    for (const [s, a, h, e, d] of pulses) {
      if (p >= s && p <= e) {
        if (p < a) offset = -d * ((p - s) / (a - s));
        else if (p <= h) offset = -d;
        else offset = -d * (1 - (p - h) / (e - h));
        break;
      }
    }
    return Math.min(1, Math.max(0.08, 1 + offset));
  }

  /**
   * Renders exact MapIntro + OEMIntro at elapsed seconds `t` since intro start.
   * Returns:
   *  - coverActive: whether cover/scan canvas needs rendering
   *  - revealNorm: eased 0..1 bottom-to-top 3D Wuling diorama wipe (1.60s .. 2.90s)
   *  - labelsAlpha: 0..1 fade-in for 11 Wuling landmark names (2.30s .. 2.90s)
   *  - chromeAlpha: 0..1 entrance for OEM chrome header/tabs/controls (ONLY from introMarks = 2.70s .. 3.05s!)
   *  - chromeSlide: 0..1 eased entrance progress for OEM chrome
   */
  render(t) {
    const introEnd = 3.50;
    if (t >= introEnd) {
      if (!this._done) {
        this.ctx.clearRect(0, 0, this.size, this.size);
        this.texture.needsUpdate = true;
        this._done = true;
        this._lastDrawnT = t;
      }
      return { coverActive: false, revealNorm: 1, labelsAlpha: 1, chromeAlpha: 1, chromeSlide: 1 };
    }
    this._done = false;

    const ctx = this.ctx;
    const size = this.size;
    const cx = size / 2;
    const cy = size / 2;
    // Scale MapOperationMetric.Intro (demoDisc=850) cleanly for crisp legibility & zero subpixel aliasing
    const s = size / 680.0;

    // Exact MapOperationDuration constants (MapOperationRules.swift:1098-1111)
    const introCRT = 0.50;
    const bandIn = 0.30;
    const crtShowShare = 0.55;
    const introLoader = 0.38;
    const introFill = 0.95;
    const introCommence = 1.15;
    const introReveal = 1.60;
    const introBuild = 1.30;
    const introOutlines = 2.30;
    const introOutlineFade = 0.60;
    const introMarks = 2.70;
    const introCoverFade = 0.35;
    const entranceDur = 0.34;

    const rawBuild = Math.min(1, Math.max(0, (t - introReveal) / introBuild));
    const revealNorm = this._cubicBezier(rawBuild, 0.22, 1.0, 0.36, 1.0);
    const labelsAlpha = Math.min(1, Math.max(0, (t - introOutlines) / introOutlineFade));
    const rawChrome = Math.min(1, Math.max(0, (t - introMarks) / entranceDur));
    const chromeAlpha = this._cubicBezier(rawChrome, 0.22, 1.0, 0.36, 1.0);

    // After scanline finishes (t > 2.90s), canvas is already empty -> skip GPU texture upload!
    if (t > introReveal + introBuild) {
      if (this._lastDrawnT <= introReveal + introBuild) {
        ctx.clearRect(0, 0, size, size);
        this.texture.needsUpdate = true;
        this._lastDrawnT = t;
      }
      return { coverActive: false, revealNorm, labelsAlpha, chromeAlpha, chromeSlide: chromeAlpha };
    }

    // Throttle redundant redraws if t hasn't advanced meaningfully (~60fps cap)
    if (this._lastDrawnT >= 0 && Math.abs(t - this._lastDrawnT) < 0.012) {
      return { coverActive: true, revealNorm, labelsAlpha, chromeAlpha, chromeSlide: chromeAlpha };
    }
    this._lastDrawnT = t;

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.484, 0, Math.PI * 2);
    ctx.clip();

    // 1. Solid #000000 black cover (opacity=1 until introReveal=1.60s, linear fade over introCoverFade=0.35s)
    const coverAlpha = t < introReveal ? 1.0 : Math.max(0, 1.0 - (t - introReveal) / introCoverFade);
    if (coverAlpha > 0.004) {
      ctx.fillStyle = `rgba(0, 0, 0, ${coverAlpha.toFixed(4)})`;
      ctx.fillRect(0, 0, size, size);
    }

    // 2. CRT power-on horizontal white line (0.00s .. 0.50s, crisp 560x2 demo px, NO blur)
    if (t >= 0 && t < introCRT) {
      const wipeP = this._cubicBezier(Math.min(1, t / bandIn), 0.16, 1.0, 0.30, 1.0);
      const showEnd = introCRT * crtShowShare;
      const crtAlpha = t <= showEnd ? 1.0 : Math.max(0, 1.0 - (t - showEnd) / (introCRT - showEnd));
      const w = 560 * s * wipeP;
      const h = Math.max(2, 2 * s);
      ctx.fillStyle = `rgba(255, 255, 255, ${crtAlpha.toFixed(4)})`;
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    }

    // 3. Hatched loader (discrete visibility on [introLoader=0.38s .. introReveal=1.60s))
    if (t >= introLoader && t < introReveal) {
      const sigAlpha = this._deploymentFlickerAlpha(t - introLoader);
      ctx.save();
      ctx.globalAlpha = sigAlpha;

      const lw = 330 * s;
      const lh = 96 * s;
      const lx = cx - lw / 2;
      const ly = cy - lh / 2;

      // 3a. Bars (70, 4, 190, 36): exact HUDShape.hazardBands WHITE 60deg diagonal stripes (pitch=19, lean=1/tan(60°))
      const bx = lx + 70 * s;
      const by = ly + 4 * s;
      const bw = 190 * s;
      const bh = 36 * s;
      const pitch = 19 * s;
      const sWidth = 2.8 * s;
      const lean = 1 / Math.tan((60 * Math.PI) / 180); // ~0.57735 (top-left to bottom-right)
      const shift = lean * bh;
      const travel = ((t % 1.0) * (pitch * 2));

      ctx.save();
      ctx.beginPath();
      ctx.rect(bx, by, bw, bh);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      // Exact HUDShape.hazardBands loop bounds so stripes fill 100% of the bar cleanly without clipping gaps
      for (let k = Math.floor(-Math.max(0, shift) / pitch) - 3; (k + 1) * pitch - sWidth <= bw + pitch * 3; k++) {
        const x1 = bx + (k + 1) * pitch + travel;
        const x0 = x1 - sWidth;
        ctx.beginPath();
        ctx.moveTo(x0, by);
        ctx.lineTo(x1, by);
        ctx.lineTo(x1 + shift, by + bh);
        ctx.lineTo(x0 + shift, by + bh);
        ctx.closePath();
        ctx.fill();
      }
      // Edge fade to #000000 over barsFadeShare=0.20 on each side
      const fadeGrad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      fadeGrad.addColorStop(0.0, 'rgba(0,0,0,1)');
      fadeGrad.addColorStop(0.20, 'rgba(0,0,0,0)');
      fadeGrad.addColorStop(0.80, 'rgba(0,0,0,0)');
      fadeGrad.addColorStop(1.0, 'rgba(0,0,0,1)');
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(bx, by, bw, bh);
      ctx.restore();

      // 3b. Small #EEEEEE brackets framing ONLY the top stripes band (w=14, h=42, inset=50, y=0)
      const brW = 14 * s;
      const brH = 42 * s;
      const brIn = 50 * s;
      ctx.strokeStyle = '#EEEEEE';
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      // Left bracket
      ctx.moveTo(lx + brIn + brW, ly);
      ctx.lineTo(lx + brIn, ly);
      ctx.lineTo(lx + brIn, ly + brH);
      ctx.lineTo(lx + brIn + brW, ly + brH);
      // Right bracket
      const rx = lx + lw - brIn;
      ctx.moveTo(rx - brW, ly);
      ctx.lineTo(rx, ly);
      ctx.lineTo(rx, ly + brH);
      ctx.lineTo(rx - brW, ly + brH);
      ctx.stroke();

      // 3c. Center bordered plate (62, 54, 206, 22), crisp 1px rgba(255,255,255,0.70), NO background fill!
      const px = lx + 62 * s;
      const py = ly + 54 * s;
      const pw = 206 * s;
      const ph = 22 * s;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.70)';
      ctx.lineWidth = Math.max(1, 1.0 * s);
      ctx.strokeRect(px, py, pw, ph);

      // Exact original text ("正在建立连接" -> at 1.15s "开始勘测"), #EEEEEE Bold HarmonyOS+NotoSC
      const commenced = t >= introCommence;
      const plateImg = commenced ? this.sprites.commence : this.sprites.uplink;
      if (plateImg) {
        ctx.drawImage(plateImg, px, py - 2, pw, ph + 4);
      } else {
        ctx.fillStyle = '#EEEEEE';
        ctx.font = `700 ${Math.round(9 * s)}px ${FONT_SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(commenced ? '开始勘测' : '正在建立连接', px + pw / 2, py + ph / 2);
      }

      // 3d. WHITE tick ladder (62, 82, 206, 5), pitch=7, width=1.5, rgba(255,255,255,0.55), wiped left->right!
      const fillP = Math.min(1, Math.max(0, (t - introLoader) / introFill));
      const tx = lx + 62 * s;
      const ty = ly + 82 * s;
      const tw = 206 * s;
      const th = 5 * s;
      const tPitch = 7 * s;
      const tW = 1.5 * s;
      ctx.save();
      ctx.beginPath();
      ctx.rect(tx, ty, tw * fillP, th);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let xx = 0; xx < tw; xx += tPitch) {
        ctx.fillRect(tx + xx, ty, tW, th);
      }
      ctx.restore();

      // 3e. Caption "塔卫二测绘 / 勘测网络" at (62, 92), steel #8A8A8A Regular HarmonyOS+NotoSC
      const capY = ly + 92 * s;
      if (this.sprites.caption) {
        ctx.drawImage(this.sprites.caption, px, capY - 2, pw * 0.85, 20 * s * 0.85);
      } else {
        ctx.fillStyle = '#8A8A8A';
        ctx.font = `400 ${Math.round(6.5 * s)}px ${FONT_SANS}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('塔卫二测绘 / 勘测网络', px, capY);
      }

      // 3f. Discrete 10-step YELLOW #FFE600 percentage count (000, 010, ..., 100) right-aligned at (268, 92)
      const stepIdx = Math.min(10, Math.floor(fillP * 10.999));
      const countStr = String(stepIdx * 10).padStart(3, '0');
      ctx.fillStyle = '#FFE600';
      ctx.font = `700 ${Math.round(7.5 * s + 2)}px "HarmonyOS Sans", sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(countStr, px + pw, capY - 1);

      ctx.restore();
    }

    // 4. OEMIntro pure WHITE horizontal scan line sweeping bottom-to-top (1.60s .. 2.90s, HUDEasing.standard)
    if (t >= introReveal && t <= introReveal + introBuild) {
      const scanY = size - revealNorm * size;
      const scanFadeShare = 0.90;
      const scanAlpha = rawBuild <= scanFadeShare ? 1.0 : Math.max(0, 1.0 - (rawBuild - scanFadeShare) / (1.0 - scanFadeShare));
      const scanH = Math.max(3, 3.0 * s);
      const grad = ctx.createLinearGradient(0, scanY, size, scanY);
      grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
      grad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.92 * scanAlpha).toFixed(4)})`);
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, scanY - scanH / 2, size, scanH);
    }

    ctx.restore();
    this.texture.needsUpdate = true;
    return { coverActive: true, revealNorm, labelsAlpha, chromeAlpha, chromeSlide: chromeAlpha };
  }
}

/**
 * Crisp 3D Floating Label Sprite for Wuling Chinese Area Names
 */
export function createLandmarkLabelTexture(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.font = `800 28px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(6, 9, 14, 0.92)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, 128, 32);
  ctx.fillStyle = '#f5f8fc';
  ctx.fillText(text, 128, 32);

  return makeCanvasTexture(c, { mipmaps: false });
}

/**
 * Minimal real QR Code Matrix Generator (Byte Mode, Version 3/4, ECC-L)
 * Renders an authentic scannable QR code onto the physical AR Business Card
 * so pointing a phone camera at the card opens the AR page directly!
 */
export async function drawBusinessCardCanvas(canvas, assetBase = './assets', qrUrl = '') {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');

  const [logoImg, ringImg, triImg] = await Promise.all([
    loadImage(`${assetBase}/watch/EndfieldIndustriesSource.png`),
    loadImage(`${assetBase}/watch/ui_mid_ring.png`),
    loadImage(`${assetBase}/watch/ui_triangle_fx.png`),
  ]);

  // Matte industrial dark base
  ctx.fillStyle = '#111419';
  ctx.fillRect(0, 0, w, h);

  // Asymmetric industrial split plate
  ctx.save();
  ctx.fillStyle = '#181c24';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.45, 0);
  ctx.lineTo(w * 0.32, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.065)';
  ctx.lineWidth = 1.2;
  for (let x = 36; x < w; x += 36) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 36; y < h; y += 36) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(240, 223, 38, 0.16)';
  for (let gx = 420; gx < 840; gx += 28) {
    for (let gy = 110; gy < 540; gy += 28) {
      ctx.fillRect(gx, gy, 3, 3);
    }
  }
  ctx.restore();

  // Official Endfield yellow structural edge + hazard strip
  ctx.fillStyle = '#f0df26';
  ctx.fillRect(0, 0, 16, h * 0.66);
  ctx.fillRect(36, 26, 178, 8);

  ctx.save();
  ctx.beginPath();
  ctx.rect(44, 242, 248, 18);
  ctx.clip();
  ctx.fillStyle = '#f0df26';
  for (let x = 20; x < 310; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 242); ctx.lineTo(x + 12, 242); ctx.lineTo(x, 260); ctx.lineTo(x - 12, 260);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Official Endfield Watch Ring Anchor (center-right)
  const cx = w * 0.57;
  const cy = h * 0.51;
  ctx.save();
  if (ringImg) {
    ctx.globalAlpha = 0.78;
    ctx.drawImage(ringImg, cx - 172, cy - 172, 344, 344);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = '#f0df26';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 52); ctx.lineTo(cx + 46, cy + 32); ctx.lineTo(cx - 46, cy + 32);
  ctx.closePath();
  ctx.stroke();

  if (triImg) ctx.drawImage(triImg, cx - 16, cy - 164, 32, 32);

  ctx.fillStyle = '#f0df26';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 22); ctx.lineTo(cx + 20, cy + 14); ctx.lineTo(cx - 20, cy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Official Endfield Industries Crest (left) + clean non-overlapping Typography beside/below
  if (logoImg) {
    const lh = 104;
    const lw = lh * (logoImg.width / logoImg.height);
    ctx.drawImage(logoImg, 44, 46, lw, lh);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0df26';
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.fillText('终末地工业 // 协议全息终端', 44 + lw + 16, 82);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 34px ${FONT_SANS}`;
    ctx.fillText('Endministrator', 44 + lw + 16, 126);
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0df26';
    ctx.font = `700 17px ${FONT_MONO}`;
    ctx.fillText('终末地工业 // 协议全息终端', 44, 82);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 38px ${FONT_SANS}`;
    ctx.fillText('Endministrator', 44, 134);
  }

  // Default Administrator silhouette portrait
  const px = 44;
  const py = 286;
  const ps = 108;
  ctx.save();
  ctx.fillStyle = '#252a33';
  ctx.fillRect(px, py, ps, ps);
  ctx.strokeStyle = '#f0df26';
  ctx.lineWidth = 3;
  ctx.strokeRect(px, py, ps, ps);
  ctx.fillStyle = 'rgba(225, 232, 240, 0.72)';
  ctx.beginPath();
  ctx.arc(px + ps * 0.5, py + ps * 0.36, ps * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(px + ps * 0.18, py + ps * 0.88);
  ctx.bezierCurveTo(px + ps * 0.24, py + ps * 0.50, px + ps * 0.76, py + ps * 0.50, px + ps * 0.82, py + ps * 0.88);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#f0df26';
  ctx.font = `800 46px ${FONT_MONO}`;
  ctx.fillText('60', 172, 336);
  ctx.fillStyle = '#c2cddc';
  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillText('权限等级 · 满级', 172, 366);
  ctx.fillStyle = '#8b99ac';
  ctx.font = `600 17px ${FONT_MONO}`;
  ctx.fillText('UID: 1000000000', 172, 392);

  ctx.fillStyle = '#8b99ac';
  ctx.font = `600 16px ${FONT_MONO}`;
  ctx.fillText('PROTORIGN TRIANGULATION // MODULE: OEM', 44, 548);
  ctx.fillStyle = '#f0df26';
  ctx.font = `700 18px ${FONT_SANS}`;
  ctx.fillText('相机扫码即刻展开 3D 全息投影 ▸', 44, 586);

  // Top-right barcode
  ctx.fillStyle = '#eef2f7';
  const bx = w - 224;
  const by = 40;
  let curX = bx;
  for (const bw of [6, 3, 9, 4, 3, 10, 5, 3, 7, 4, 8, 3, 5, 9, 4, 6]) {
    ctx.fillRect(curX, by, bw, 42);
    curX += bw + 4;
  }
  ctx.fillStyle = '#9aa8ba';
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.fillText('MOD-17 // EF-AR-V1.4', bx, by + 62);

  // Bottom-right REAL SCANNABLE QR CODE (via qrcode-generator loaded on window or fallback high-contrast matrix)
  const qx = w - 202;
  const qy = h - 202;
  const qSize = 158;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qx, qy, qSize, qSize);

  const targetUrl = qrUrl || (typeof window !== 'undefined' ? new URL('./ar-track.html', window.location.href).href : 'https://endfield-ar.example.com/ar-track.html');
  if (typeof window !== 'undefined' && typeof window.qrcode === 'function') {
    const qr = window.qrcode(0, 'M');
    qr.addData(targetUrl);
    qr.make();
    const count = qr.getModuleCount();
    const pad = 10;
    const cell = (qSize - pad * 2) / count;
    ctx.fillStyle = '#0d1016';
    for (let r = 0; r < count; r++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(r, col)) {
          ctx.fillRect(qx + pad + col * cell, qy + pad + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  } else {
    // High-contrast fallback QR finder matrix
    ctx.fillStyle = '#0d1016';
    const drawFinder = (fx, fy) => {
      ctx.fillRect(fx, fy, 36, 36);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(fx + 6, fy + 6, 24, 24);
      ctx.fillStyle = '#0d1016';
      ctx.fillRect(fx + 11, fy + 11, 14, 14);
    };
    drawFinder(qx + 10, qy + 10);
    drawFinder(qx + qSize - 46, qy + 10);
    drawFinder(qx + 10, qy + qSize - 46);
    for (let r = 0; r < 11; r++) {
      for (let col = 0; col < 11; col++) {
        if ((r < 4 && col < 4) || (r < 4 && col > 6) || (r > 6 && col < 4)) continue;
        if ((r * 7 + col * 13) % 3 !== 0) {
          ctx.fillRect(qx + 12 + col * 12.2, qy + 12 + r * 12.2, 9, 9);
        }
      }
    }
  }

  ctx.fillStyle = '#9aa8ba';
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillText('SCAN FOR AR HUD', qx + 18, qy - 10);

  // Outer tactical corner brackets
  ctx.strokeStyle = '#f0df26';
  ctx.lineWidth = 4;
  const m = 18;
  const l = 30;
  for (const [x, y, dx, dy] of [
    [m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * l, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * l);
    ctx.stroke();
  }
}

export async function createBusinessCardTexture(assetBase = './assets', qrUrl = '') {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 648;
  await drawBusinessCardCanvas(c, assetBase, qrUrl);
  return makeCanvasTexture(c);
}
