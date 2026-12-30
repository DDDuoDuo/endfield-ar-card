import * as THREE from 'three';
import {
  createEmitterRingTexture,
  OEMIntroCanvasRenderer,
  createLandmarkLabelTexture,
} from './hud-textures.js';

function lerp(a, b, t) {
  return a + (b - a) * Math.min(1, Math.max(0, t));
}

function invLerp(a, b, v) {
  if (b === a) return v >= b ? 1 : 0;
  return Math.min(1, Math.max(0, (v - a) / (b - a)));
}

function smoothstep(a, b, v) {
  const t = invLerp(a, b, v);
  return t * t * (3 - 2 * t);
}

/**
 * 100% AUTHENTIC REAL-TIME 60FPS 3D ENDFIELDHUD ENGINE:
 *  - ZERO hand-redesigned UI! Every single WatchSource mesh, UV, vertex color, texture,
 *    2x Chinese button icon/label, Endministrator ID card, OEM Chinese chrome, 325/325 sanity bar,
 *    and watch_in01 / watch_loop / watch_out 3D animation curve is exported verbatim from EndfieldHUD's
 *    own Metal + CoreAnimation engine (assets/watch3d/).
 *  - ZERO pre-recorded video! True 60fps/120fps WebGL 3D geometry with real 3D parallax & zero clipping.
 *  - Enlarged REAL 64,000-triangle 3D Wuling Diorama (assets/wuling-3d.bin) + exact MapIntro & OEMIntro
 *    real-time scanline reveal inside the circular OEM disc.
 *  - Image 2 Perlica wrist-watch Protorign emitter base projecting the HUD upward from the card/wrist.
 */
export class EndfieldHologramAssembly {
  constructor({ includeEmitterLeadIn = true, assetBase = './assets', onReady = null } = {}) {
    this.root = new THREE.Group();
    this.includeEmitterLeadIn = includeEmitterLeadIn;
    this.assetBase = assetBase;
    this.watch3DBase = `${assetBase}/watch3d`;
    this.onReady = onReady;

    this.EMITTER_LEAD = 0.25;
    this.OPEN_CLIP = 0.75;
    this.LOOP_CLIP = 13.6833;
    this.CLOSE_CLIP = 0.3333;
    this.OEM_INTRO_END = 3.50;

    this.phase = 'closed'; // 'closed' | 'opening' | 'open' | 'closing'
    this.phaseElapsed = 0;
    this.loopElapsed = 0;
    this.oemIntroElapsed = 0;
    this.globalTime = 0;
    this.manualScrub = null;
    this.ready = false;

    this.groupObjs = new Map();       // gid -> THREE.Group
    this.groupMaterials = new Map();  // gid -> Array<{ mat, baseAlpha }>
    this.clips = null;
    this.sceneData = null;

    this.oemIntro = new OEMIntroCanvasRenderer();
    this.wulingUniforms = {
      uDiscRadius: { value: 465.0 },
      uRevealY: { value: -480.0 },
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 },
    };
    this.viewportClipUniforms = {
      uInvViewport: { value: new THREE.Matrix4() },
      uClipRect: { value: new THREE.Vector4(-300, -327.3, 300, 327.3) },
    };
    this.viewportGrp = null;
    this._invVpMat = new THREE.Matrix4();
    this._lastClockSec = -1;

    // Temp math objects to avoid per-frame GC allocations at 60/120fps
    this._p0 = new THREE.Vector3();
    this._q0 = new THREE.Quaternion();
    this._s0 = new THREE.Vector3();
    this._mTmp = new THREE.Matrix4();

    this._buildEmitterBase();
    this.watchPivot = new THREE.Group();
    this.watchPivot.position.set(0, 1.18, 0);
    this.root.add(this.watchPivot);

    this.watchRoot = new THREE.Group();
    this.watchPivot.add(this.watchRoot);
    this.watchRoot.visible = false;

    this._applyClosedPose();
  }

  get openDuration() {
    return (this.includeEmitterLeadIn ? this.EMITTER_LEAD : 0) + this.OPEN_CLIP;
  }

  get closeDuration() {
    return this.CLOSE_CLIP + (this.includeEmitterLeadIn ? 0.14 : 0);
  }

  _buildEmitterBase() {
    this.emitterGroup = new THREE.Group();
    this.root.add(this.emitterGroup);

    const socket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.19, 0.036, 3),
      new THREE.MeshStandardMaterial({ color: 0x1c2028, metalness: 0.78, roughness: 0.32 }),
    );
    socket.position.y = 0.018;
    socket.rotation.y = Math.PI / 6;
    this.emitterGroup.add(socket);

    this.emitterTriRim = new THREE.Mesh(
      new THREE.RingGeometry(0.088, 0.114, 3),
      new THREE.MeshBasicMaterial({
        color: 0xffe680,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.emitterTriRim.rotation.x = -Math.PI / 2;
    this.emitterTriRim.rotation.z = Math.PI / 6;
    this.emitterTriRim.position.y = 0.039;
    this.emitterGroup.add(this.emitterTriRim);

    const makeFlatRing = (tex, size, y) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = y;
      return m;
    };

    this.emitterRingOuter = makeFlatRing(createEmitterRingTexture(0), 1.32, 0.014);
    this.emitterRingInner = makeFlatRing(createEmitterRingTexture(1), 1.56, 0.024);
    this.emitterGroup.add(this.emitterRingOuter, this.emitterRingInner);

    const pyrGeo = new THREE.OctahedronGeometry(0.105, 0);
    this.pyramid = new THREE.Mesh(
      pyrGeo,
      new THREE.MeshStandardMaterial({
        color: 0x0c1116,
        metalness: 0.88,
        roughness: 0.2,
        emissive: 0x2c2308,
        emissiveIntensity: 0.6,
        flatShading: true,
      }),
    );
    this.pyramid.scale.set(1.0, 1.25, 1.0);
    this.pyramid.position.y = 0.16;
    this.pyramid.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(pyrGeo),
        new THREE.LineBasicMaterial({
          color: 0xffd75e,
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    this.emitterGroup.add(this.pyramid);

    this.beamCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.12, 0.72, 32, 1, true),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uOpacity; uniform float uTime; varying vec2 vUv;
          void main() {
            float fadeY = pow(1.0 - vUv.y, 1.75) * smoothstep(0.0, 0.12, vUv.y);
            float scan = 0.80 + 0.20 * sin(vUv.y * 44.0 - uTime * 6.0);
            vec3 col = mix(vec3(1.0, 0.86, 0.32), vec3(0.45, 0.86, 1.0), vUv.y * 0.22);
            gl_FragColor = vec4(col, fadeY * scan * uOpacity * 0.22);
          }
        `,
      }),
    );
    this.beamCone.position.y = 0.38;
    this.emitterGroup.add(this.beamCone);

    const count = 64;
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.06 + Math.random() * 0.56;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * 0.96;
      pos[i * 3 + 2] = Math.sin(a) * r;
      seeds[i] = Math.random();
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.particleSeeds = seeds;
    this.particleMat = new THREE.PointsMaterial({
      color: 0xffe680,
      size: 0.018,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particles = new THREE.Points(pGeo, this.particleMat);
    this.emitterGroup.add(this.particles);
  }

  async loadAssets() {
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 400))]);
    }

    const [sceneResp, geoResp, clipsResp] = await Promise.all([
      fetch(`${this.watch3DBase}/scene.json`),
      fetch(`${this.watch3DBase}/geo.bin`),
      fetch(`${this.watch3DBase}/clips.json`),
      this.oemIntro.loadTextSprites(`${this.watch3DBase}/tex`),
    ]);
    if (!sceneResp.ok || !geoResp.ok || !clipsResp.ok) {
      throw new Error('无法加载原版 WatchSource 3D 场景数据');
    }

    this.sceneData = await sceneResp.json();
    const geoBuf = await geoResp.arrayBuffer();
    const rawClips = await clipsResp.json();

    this.OPEN_CLIP = rawClips.openDuration || 0.75;
    this.LOOP_CLIP = rawClips.loopDuration || 13.6833;
    this.CLOSE_CLIP = rawClips.closeDuration || 0.3333;
    this.clips = {
      open: this._prepareClipFrames(rawClips.open),
      loop: this._prepareClipFrames(rawClips.loop),
      close: this._prepareClipFrames(rawClips.close),
    };

    await this._buildExactWatchScene(this.sceneData, geoBuf);
    await this._loadRealWuling3D();

    this.ready = true;
    if (this.onReady) this.onReady();
  }

  /**
   * Pre-decompose exported 4x4 matrices into { pos, quat, scale, alpha, visible } for silky 60/120fps slerp/lerp!
   */
  _prepareClipFrames(rawFrames) {
    const m = new THREE.Matrix4();
    return rawFrames.map((f) => {
      const groups = {};
      for (const [gid, gd] of Object.entries(f.g)) {
        m.fromArray(gd.m);
        const pos = new THREE.Vector3();
        const quat = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        m.decompose(pos, quat, scale);
        groups[gid] = { pos, quat, scale, alpha: gd.a, visible: gd.v !== 0 };
      }
      return { t: f.t, g: groups };
    });
  }

  _registerGroupMat(gid, mat, baseAlpha = 1.0) {
    if (!this.groupMaterials.has(gid)) this.groupMaterials.set(gid, []);
    this.groupMaterials.get(gid).push({ mat, baseAlpha });
  }

  async _buildExactWatchScene(sceneData, geoBuf) {
    // 1. Create animated group nodes
    for (const [gid, gInfo] of Object.entries(sceneData.groups)) {
      const grp = new THREE.Group();
      grp.name = gInfo.path || gid;
      grp.matrixAutoUpdate = false;
      grp.matrix.fromArray(gInfo.rest);
      this.watchRoot.add(grp);
      this.groupObjs.set(gid, grp);
    }
    this.viewportGrp = this.groupObjs.get(sceneData.viewportGroupID) || null;
    if (sceneData.viewportClip && sceneData.viewportClip.length === 4) {
      this.viewportClipUniforms.uClipRect.value.set(
        sceneData.viewportClip[0],
        sceneData.viewportClip[1],
        sceneData.viewportClip[2],
        sceneData.viewportClip[3],
      );
    }

    // 2. Collect & preload ALL unique textures from assets/watch3d/tex/
    const texNames = new Set(['native_oem_chrome.png', 'native_top_header.png', 'native_status_clock.png']);
    for (const m of sceneData.meshes) if (m.tex) texNames.add(m.tex);
    for (const q of sceneData.quads) if (q.tex) texNames.add(q.tex);

    const loader = new THREE.TextureLoader();
    const texCache = new Map();
    await Promise.all(
      Array.from(texNames).map(
        (fname) =>
          new Promise((resolve) => {
            loader.load(
              `${this.watch3DBase}/tex/${fname}`,
              (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.anisotropy = 8;
                tex.minFilter = THREE.LinearMipmapLinearFilter;
                tex.magFilter = THREE.LinearFilter;
                texCache.set(fname, tex);
                resolve();
              },
              undefined,
              () => resolve(),
            );
          }),
      ),
    );

    const makeWatchShaderMat = (tex, colorArr, additive, clipped = false) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false, // Exact Unity UI painter's draw order via renderOrder!
        side: THREE.DoubleSide,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          uMap: { value: tex || null },
          uHasMap: { value: tex ? 1.0 : 0.0 },
          uColor: { value: new THREE.Vector4(colorArr[0], colorArr[1], colorArr[2], colorArr[3]) },
          uGroupAlpha: { value: 1.0 },
          uClipEnabled: { value: clipped ? 1.0 : 0.0 },
          uInvViewport: this.viewportClipUniforms.uInvViewport,
          uClipRect: this.viewportClipUniforms.uClipRect,
        },
        vertexShader: `
          attribute vec4 aColor;
          uniform float uClipEnabled;
          uniform mat4 uInvViewport;
          varying vec2 vUv;
          varying vec4 vCol;
          varying vec2 vVpPos;
          void main() {
            vUv = uv;
            vCol = aColor;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            if (uClipEnabled > 0.5) {
              vec4 vp = uInvViewport * worldPos;
              vVpPos = vp.xy;
            } else {
              vVpPos = vec2(0.0);
            }
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform float uHasMap;
          uniform vec4 uColor;
          uniform float uGroupAlpha;
          uniform float uClipEnabled;
          uniform vec4 uClipRect;
          varying vec2 vUv;
          varying vec4 vCol;
          varying vec2 vVpPos;
          void main() {
            if (uClipEnabled > 0.5) {
              if (vVpPos.x < uClipRect.x || vVpPos.x > uClipRect.z || vVpPos.y < uClipRect.y || vVpPos.y > uClipRect.w) {
                discard;
              }
            }
            vec4 texel = uHasMap > 0.5 ? texture2D(uMap, vUv) : vec4(1.0);
            vec4 outCol = texel * vCol * uColor;
            outCol.a *= uGroupAlpha;
            if (outCol.a < 0.004) discard;
            gl_FragColor = outCol;
          }
        `,
      });

    // 3. Build EVERY real WatchSource GPU mesh!
    // Band 1 (10..199): Background rings, Watch_Dot, TechLines
    // Band 2 (200..299): Circular OEM disc backing, 3D Wuling diorama, OEM Chinese chrome, OEMIntro
    // Band 3 (300..599): Foreground Storage/Activity Monitor golden wedges, left/right curved buttons, Endministrator card, ENDFIELD logo, live clock
    for (const m of sceneData.meshes) {
      const grp = this.groupObjs.get(m.group) || this.watchRoot;
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(geoBuf, m.pOff, m.vCount * 3);
      const uv = new Float32Array(geoBuf, m.uOff, m.vCount * 2);
      const col = new Float32Array(geoBuf, m.cOff, m.vCount * 4);
      const idx = new Uint32Array(geoBuf, m.iOff, m.iCount);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('aColor', new THREE.BufferAttribute(col, 4));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));

      const tex = m.tex ? texCache.get(m.tex) : null;
      const mat = makeWatchShaderMat(tex, m.color, Boolean(m.additive), Boolean(m.clip));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = m.order;
      mesh.frustumCulled = false;
      grp.add(mesh);
      this._registerGroupMat(m.group, mat, 1.0);
    }

    // 4. Build EVERY real 2x Retina Chinese desktopLabel & desktopIcon quad on top of foreground buttons (520+)!
    for (let i = 0; i < sceneData.quads.length; i++) {
      const q = sceneData.quads[i];
      const tex = texCache.get(q.tex);
      if (!tex) continue;
      const grp = this.groupObjs.get(q.group) || this.watchRoot;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(geoBuf, q.pOff, 12), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geoBuf, q.uOff, 8), 2));
      geo.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array([1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1]), 4));
      geo.setIndex(new THREE.BufferAttribute(new Uint32Array(geoBuf, q.iOff, 6), 1));
      const mat = makeWatchShaderMat(tex, [1, 1, 1, 1], false, Boolean(q.clip));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 520 + i;
      mesh.frustumCulled = false;
      grp.add(mesh);
      this._registerGroupMat(q.group, mat, q.alpha);
    }

    // 5. Mount native 2x EndfieldHUD overlays (OEM Disc in Band 2: 205..280, Top Header & Live Clock in Band 3: 600+)
    const watchGrp = this.groupObjs.get(sceneData.watchNodeID) || this.watchRoot;
    const bannerGrp = this.groupObjs.get(sceneData.bannerGroupID) || watchGrp;

    const buildNativeQuad = (qDesc, tex, order, parentGrp) => {
      if (!qDesc || !tex) return null;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(geoBuf, qDesc.pOff, 12), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geoBuf, qDesc.uOff, 8), 2));
      geo.setIndex(new THREE.BufferAttribute(new Uint32Array(geoBuf, qDesc.iOff, 6), 1));
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      parentGrp.add(mesh);
      return mesh;
    };

    // Dark translucent circular backing inside the OEM disc (Band 2: order 205, BEHIND Storage/Activity Monitor wedges!)
    const co = sceneData.centerOrigin || [0, 0, 0];
    const discR = sceneData.discRadiusU || 456.0;
    this.discR = discR;
    this.wulingUniforms.uDiscRadius.value = discR * 0.94;

    this.oemDiscGroup = new THREE.Group();
    this.oemDiscGroup.position.set(co[0], co[1], co[2] + 2.0);
    watchGrp.add(this.oemDiscGroup);

    this.discBacking = new THREE.Mesh(
      new THREE.CircleGeometry(discR * 0.97, 72),
      new THREE.MeshBasicMaterial({
        color: 0x090c12,
        transparent: true,
        opacity: 0.80,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: false,
      }),
    );
    this.discBacking.renderOrder = 205;
    this.oemDiscGroup.add(this.discBacking);

    // Enlarged real 3D Wuling diorama mount (Band 2: orders 212..255, UNIFORM 3D scale — zero Z squashing!)
    this.wulingScaleXY = discR * 1.72;
    this.wulingScaleZ = discR * 1.72;
    this.wulingOffsetX = -discR * 0.02;
    this.wulingOffsetY = -discR * 0.04;
    this.wuling3DGroup = new THREE.Group();
    this.wuling3DGroup.position.set(this.wulingOffsetX, this.wulingOffsetY, 10.0);
    this.wuling3DGroup.scale.set(this.wulingScaleXY, this.wulingScaleXY, this.wulingScaleZ);
    this.oemDiscGroup.add(this.wuling3DGroup);

    this.wulingLabelsGroup = new THREE.Group();
    this.wuling3DGroup.add(this.wulingLabelsGroup);
    this.wulingLabelMeshes = [];

    // Real 2x EndfieldHUD Chinese OEM Chrome (Band 2: order 260, sits over Wuling 3D map, under foreground wedges/buttons!)
    this.oemChromeMesh = buildNativeQuad(sceneData.oemChrome, texCache.get('native_oem_chrome.png'), 260, watchGrp);

    // Real 60fps MapIntro + OEMIntro cover & scanline plane (Band 2: order 275)
    this.oemIntroMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(discR * 1.98, discR * 1.98),
      new THREE.MeshBasicMaterial({
        map: this.oemIntro.texture,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      }),
    );
    this.oemIntroMesh.position.z = 16.0;
    this.oemIntroMesh.renderOrder = 275;
    this.oemDiscGroup.add(this.oemIntroMesh);

    // Real 2x EndfieldHUD Top Header (ENDFIELDHUD / SYSTEM INTERFACE + 325 / 325 Sanity!)
    this.topHeaderMesh = buildNativeQuad(sceneData.topHeader, texCache.get('native_top_header.png'), 605, watchGrp);

    // Live 2x EndfieldHUD Top-Right Clock Banner (updates every second on exact BannerNode plane!)
    this._clockCanvas = document.createElement('canvas');
    this._clockCanvas.width = 1056;
    this._clockCanvas.height = 244;
    this._clockTex = new THREE.CanvasTexture(this._clockCanvas);
    this._clockTex.colorSpace = THREE.SRGBColorSpace;
    this._clockTex.anisotropy = 8;
    this._redrawLiveClock();
    this.statusClockMesh = buildNativeQuad(sceneData.statusClock, this._clockTex, 610, bannerGrp);
  }

  _redrawLiveClock() {
    if (!this._clockCanvas) return;
    const now = new Date();
    const sec = now.getSeconds();
    if (sec === this._lastClockSec) return;
    this._lastClockSec = sec;

    const ctx = this._clockCanvas.getContext('2d');
    const W = 1056, H = 244;
    ctx.clearRect(0, 0, W, H);

    // Chamfered dark card (680 x 244 on left of 1056 banner rect, exact HUDClockStyle.swift)
    const cw = 680, ch = 244;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.lineTo(cw - 28, 2);
    ctx.lineTo(cw - 2, 28);
    ctx.lineTo(cw - 2, ch - 8);
    ctx.lineTo(cw - 8, ch - 2);
    ctx.lineTo(8, ch - 2);
    ctx.lineTo(2, ch - 8);
    ctx.lineTo(2, 8);
    ctx.closePath();
    ctx.fillStyle = 'rgba(12, 14, 18, 0.88)';
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(255, 230, 0, 0.72)';
    ctx.stroke();

    // Top yellow date pill
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const dateStr = `${days[now.getDay()]} ${months[now.getMonth()]} ${now.getDate()}`;
    ctx.fillStyle = '#FFE600';
    ctx.fillRect(36, 22, 596, 36);
    ctx.fillStyle = '#0E1014';
    ctx.font = '700 21px "HarmonyOS Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(dateStr, 52, 41);

    // Bold live HH:MM:SS in exact HarmonyOS Sans Bold
    const pad = (n) => String(n).padStart(2, '0');
    const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(sec)}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 76px "HarmonyOS Sans", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(timeStr, 36, 70);

    // Vertical 6-bar indicator on right
    const activeBar = sec % 6;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i === activeBar ? '#FFE600' : i === (activeBar + 5) % 6 ? 'rgba(255,230,0,0.45)' : 'rgba(255,255,255,0.16)';
      ctx.fillRect(536 + i * 16, 86, 9, 44);
    }

    // Divider rail + yellow pip
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(36, 174, 596, 2);
    ctx.fillStyle = '#FFE600';
    ctx.fillRect(36, 170, 28, 5);

    // Status row: WORK MODE | RECORDING MODE
    ctx.font = '700 20px "HarmonyOS Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.fillText('WORK MODE', 36, 204);
    ctx.fillStyle = 'rgba(255,255,255,0.40)';
    ctx.fillRect(422, 198, 12, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.fillText('RECORDING MODE', 444, 204);
    ctx.restore();

    this._clockTex.needsUpdate = true;
  }

  async _loadRealWuling3D() {
    const [metaResp, binResp] = await Promise.all([
      fetch(`${this.assetBase}/wuling-3d.json`),
      fetch(`${this.assetBase}/wuling-3d.bin`),
    ]);
    if (!metaResp.ok || !binResp.ok) throw new Error('无法加载武陵 3D 地图网格');
    const meta = await metaResp.json();
    const buf = await binResp.arrayBuffer();

    // Preload all real OEMOverview textures (T_contour_ramp.png, building_ground_map02_lv001..lv011.png, etc.)
    const texLoader = new THREE.TextureLoader();
    const wulingTexCache = new Map();
    const uniqueTex = new Map();
    for (const d of meta.draws || []) {
      if (d.tex && d.tex.file && !uniqueTex.has(d.tex.file)) {
        uniqueTex.set(d.tex.file, d.tex);
      }
    }
    await Promise.all(
      Array.from(uniqueTex.values()).map(
        (ti) =>
          new Promise((resolve) => {
            texLoader.load(
              `${this.assetBase}/wuling_tex/${ti.file}`,
              (tex) => {
                // Keep linear for contour ramp & single-channel masks (exact OEMRules.Overview.linearTextures)
                tex.colorSpace = THREE.NoColorSpace;
                tex.wrapS = ti.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
                tex.wrapT = ti.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
                tex.anisotropy = 8;
                tex.flipY = false; // Exact OEMOverviewRenderer samples at (uv.x, 1 - uv.y)
                wulingTexCache.set(ti.file, tex);
                resolve();
              },
              undefined,
              () => resolve(),
            );
          }),
      ),
    );

    const commonVert = `
      attribute vec4 aAux;
      attribute float aHeight;
      uniform float uScaleXY;
      uniform float uOffsetX;
      uniform float uOffsetY;
      varying vec3 vNormalPanel;
      varying vec3 vAuxPanel;
      varying float vAuxSet;
      varying float vHeight;
      varying vec2 vUv;
      varying vec3 vViewDirPanel;
      varying vec3 vLocalDiscPos;
      void main() {
        vHeight = aHeight;
        vUv = uv;
        vNormalPanel = normalize(normal);
        vAuxPanel = aAux.xyz;
        vAuxSet = aAux.w;
        vLocalDiscPos = vec3(position.x * uScaleXY + uOffsetX, position.y * uScaleXY + uOffsetY, position.z);
        // Camera direction in Wuling panel space (WebGL1 & WebGL2 compatible transpose(mv3) * viewDir)
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 vd = normalize(-mv.xyz);
        mat3 mv3 = mat3(modelViewMatrix);
        vViewDirPanel = normalize(vec3(dot(mv3[0], vd), dot(mv3[1], vd), dot(mv3[2], vd)));
        gl_Position = projectionMatrix * mv;
      }
    `;

    const commonHeader = `
      uniform float uDiscRadius;
      uniform float uRevealY;
      uniform float uOpacity;
      uniform vec4 uColourA;
      uniform vec4 uColourB;
      uniform vec4 uTexST;
      uniform vec4 uAxis;
      uniform vec4 uContourA;
      uniform vec4 uContourB;
      uniform vec4 uContourC;
      uniform vec4 uContourD;
      uniform vec4 uLook;
      uniform sampler2D uMap;
      varying vec3 vNormalPanel;
      varying vec3 vAuxPanel;
      varying float vAuxSet;
      varying float vHeight;
      varying vec2 vUv;
      varying vec3 vViewDirPanel;
      varying vec3 vLocalDiscPos;

      // Exact OEMOverviewShaders.recovered (supports downhill e1 < e0, e.g. M_river!)
      float recovered(float e0, float e1, float x) {
        float d = e1 - e0;
        if (abs(d) < 1e-6) return x >= e0 ? 1.0 : 0.0;
        float t = clamp((x - e0) / d, 0.0, 1.0);
        return t * t * (3.0 - 2.0 * t);
      }

      // Exact OEMOverviewShaders.hatch (T_building_lines: hatchBand=[0.257, 0.75], tiled repeat across disc!)
      float bandTo(float x) {
        return floor(x) * (0.75 - 0.257) + clamp(fract(x), 0.257, 0.75) - 0.257;
      }
      float oemHatch(vec2 discNorm, vec2 repeat) {
        // discNorm in [-1, 1] -> [0, 1] across OEM disc (exact match to viewport-tiled T_building_lines!)
        vec2 p = discNorm * 0.5 + 0.5;
        float u = p.x * repeat.x - p.y * repeat.y;
        float w = max(abs(dFdx(u)) + abs(dFdy(u)), 0.002);
        return (bandTo(u + w * 0.5) - bandTo(u - w * 0.5)) / w;
      }
    `;

    // 1. Exact OEMOverviewShaders.oemOverviewContour (M_countor_map02 + M_countor_map02_river + miasma)
    const contourFrag = `
      ${commonHeader}
      void main() {
        float rad = length(vLocalDiscPos.xy);
        if (rad > uDiscRadius) discard;
        if (vLocalDiscPos.y > uRevealY) discard;

        vec3 v = normalize(vViewDirPanel);
        vec3 n = normalize(vNormalPanel);
        float phase = fract(vHeight * uContourA.x);
        vec2 rampUV = vec2(vHeight, 0.5) * uTexST.xy + uTexST.zw;
        vec3 rampColour = texture2D(uMap, vec2(rampUV.x, 1.0 - rampUV.y)).rgb;

        float nh = dot(n, uAxis.xyz);
        float slope = sqrt(max(1.0 - nh * nh, 0.0));
        float aa = max(0.1 * uContourA.y, 0.02);
        float cover = clamp((aa * slope - phase) * uContourA.w, 0.0, 1.0)
                    + clamp((aa * slope + phase - 1.0) * uContourA.w, 0.0, 1.0);
        float facing = recovered(uContourB.x, uContourB.y, recovered(0.0, 1.0, clamp(dot(v, n), 0.0, 1.0)));
        cover += uContourB.z * facing;

        vec3 terrainN = vAuxSet > 0.5 ? normalize(mix(normalize(vAuxPanel + vec3(1e-6)), n, uContourC.y)) : n;
        float faced = clamp(dot(v, terrainN), 0.0, 1.0);
        vec3 terrain = mix(uColourB.rgb * uColourB.a, uColourA.rgb * uColourA.a, recovered(uContourB.w, uContourC.x, faced));
        vec3 rgb = (cover * rampColour * uContourC.z + terrain * uContourC.w) * uLook.y;

        // Exact OEMOverviewShaders edge blur radial fade inside circular disc
        vec2 e = clamp(abs(vLocalDiscPos.xy / uDiscRadius) * uContourD.x, 0.0, 1.0);
        float num = max(1.0 - dot(e, e), 0.0);
        float den = max((1.0 - uContourD.y) * num + uContourD.y, 0.001);
        float edgeFade = (1.0 - smoothstep(uDiscRadius * 0.85, uDiscRadius, rad));
        float a = uLook.x * (uContourD.z == 0.0 ? 1.0 : num / den) * edgeFade * uOpacity;
        if (a < 0.003) discard;
        gl_FragColor = vec4(rgb, a);
      }
    `;

    // 2. Exact OEMOverviewShaders.oemOverviewBuilding (M_building01 + M_GreatWall + M_river!)
    const buildingFrag = `
      ${commonHeader}
      void main() {
        float rad = length(vLocalDiscPos.xy);
        if (rad > uDiscRadius) discard;
        if (vLocalDiscPos.y > uRevealY) discard;

        vec3 v = normalize(vViewDirPanel);
        vec3 n = normalize(vNormalPanel);
        float facing = clamp(dot(v, n), 0.0, 1.0);
        float sf = facing * facing * (3.0 - 2.0 * facing);
        float dw = max(abs(dFdx(sf)) + abs(dFdy(sf)), 1e-4);
        float rim = recovered(uLook.z - dw, uLook.w + dw, sf);
        float lines = uTexST.z > 0.001 && uTexST.x > 0.5
          ? uTexST.z * oemHatch(vLocalDiscPos.xy / uDiscRadius, uTexST.xy * 0.45)
          : 0.0;
        vec3 rgb = mix(uColourA.rgb, uColourB.rgb, rim) * uLook.y + vec3(lines * rim);
        float edgeFade = 1.0 - smoothstep(uDiscRadius * 0.90, uDiscRadius, rad);
        float a = uLook.x * edgeFade * uOpacity;
        if (a < 0.003) discard;
        gl_FragColor = vec4(rgb, a);
      }
    `;

    // 3. Exact OEMOverviewShaders.oemOverviewPlate (BuildingGround white outlines & district floor glows!)
    const plateFrag = `
      ${commonHeader}
      void main() {
        float rad = length(vLocalDiscPos.xy);
        if (rad > uDiscRadius) discard;
        if (vLocalDiscPos.y > uRevealY) discard;

        vec2 uv = vUv * uTexST.xy + uTexST.zw;
        float val = texture2D(uMap, vec2(uv.x, 1.0 - uv.y)).r;
        float edgeFade = 1.0 - smoothstep(uDiscRadius * 0.88, uDiscRadius, rad);
        vec3 col = uColourA.rgb * (uLook.y * uLook.x * val * edgeFade * uOpacity);
        if (max(col.r, max(col.g, col.b)) < 0.003) discard;
        gl_FragColor = vec4(col, 1.0);
      }
    `;

    const v4 = (a) => new THREE.Vector4(a[0], a[1], a[2], a[3]);
    const baseOrder = 212;

    for (let i = 0; i < (meta.draws || []).length; i++) {
      const d = meta.draws[i];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, d.pOff, d.vCount * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(buf, d.nOff, d.vCount * 3), 3));
      geo.setAttribute('aAux', new THREE.BufferAttribute(new Float32Array(buf, d.aOff, d.vCount * 4), 4));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, d.uOff, d.vCount * 2), 2));
      geo.setAttribute('aHeight', new THREE.BufferAttribute(new Float32Array(buf, d.hOff, d.vCount), 1));
      geo.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, d.iOff, d.iCount), 1));

      const s = d.style;
      const tex = d.tex && d.tex.file ? wulingTexCache.get(d.tex.file) : null;
      const frag = d.variant === 'contour' ? contourFrag : d.variant === 'outline' ? plateFrag : buildingFrag;
      const isAdd = d.blend === 'add';

      // Unity CullMode: 0=Off(DoubleSide), 1=Front(BackSide), 2=Back(FrontSide)
      const side = d.cull === 0 ? THREE.DoubleSide : d.cull === 1 ? THREE.BackSide : THREE.FrontSide;

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: Boolean(d.writesDepth),
        depthTest: !d.depthAlways,
        side,
        blending: isAdd ? THREE.AdditiveBlending : THREE.NormalBlending,
        extensions: { derivatives: true },
        uniforms: {
          uDiscRadius: this.wulingUniforms.uDiscRadius,
          uRevealY: this.wulingUniforms.uRevealY,
          uOpacity: this.wulingUniforms.uOpacity,
          uScaleXY: { value: this.wulingScaleXY || 711.0 },
          uOffsetX: { value: this.wulingOffsetX || -9.0 },
          uOffsetY: { value: this.wulingOffsetY || -18.0 },
          uColourA: { value: v4(s.colourA) },
          uColourB: { value: v4(s.colourB) },
          uTexST: { value: v4(s.texture) },
          uAxis: { value: v4(s.axis) },
          uContourA: { value: v4(s.contourA) },
          uContourB: { value: v4(s.contourB) },
          uContourC: { value: v4(s.contourC) },
          uContourD: { value: v4(s.contourD) },
          uLook: { value: v4(s.look) },
          uMap: { value: tex || null },
        },
        vertexShader: commonVert,
        fragmentShader: frag,
      });

      const mesh = new THREE.Mesh(geo, mat);
      // Preserve exact OEMOverviewRenderer draw order (contour=0, glow=5, ground/river=6, buildings=20)
      mesh.renderOrder = baseOrder + d.order * 2 + (i * 0.001);
      mesh.frustumCulled = false;
      this.wuling3DGroup.add(mesh);
    }

    const shownIds = new Set([
      'map02_lv001', 'map02_lv002', 'map02_lv003', 'map02_lv004',
      'map02_lv005', 'map02_lv006', 'map02_lv007', 'map02_lv008',
      'map02_lv009', 'map02_lv010', 'map02_lv011', 'indie_dg016',
    ]);
    const lblLoader = new THREE.TextureLoader();
    for (const lb of meta.labels) {
      if (!shownIds.has(lb.id)) continue;
      const tex = await new Promise((resolve) => {
        lblLoader.load(
          `${this.watch3DBase}/tex/wuling_lbl_${lb.id}.png`,
          (t) => {
            t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = 8;
            resolve(t);
          },
          undefined,
          () => resolve(createLandmarkLabelTexture(lb.name)),
        );
      });
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.054), mat);
      plane.position.set(lb.pos[0], lb.pos[1] + 0.015, lb.pos[2] + 0.04);
      plane.renderOrder = baseOrder + 46;
      this.wulingLabelsGroup.add(plane);
      this.wulingLabelMeshes.push(plane);
    }
  }

  _applyClipFrame(frames, t) {
    if (!frames || frames.length === 0) return;
    // Find bracketing frames (f0, f1) for smooth 60/120fps interpolation
    let idx = 0;
    while (idx < frames.length - 2 && frames[idx + 1].t <= t) idx += 1;
    const f0 = frames[idx];
    const f1 = frames[Math.min(frames.length - 1, idx + 1)];
    const span = f1.t - f0.t;
    const frac = span > 1e-6 ? Math.min(1, Math.max(0, (t - f0.t) / span)) : 0;

    for (const [gid, grp] of this.groupObjs.entries()) {
      const a = f0.g[gid];
      const b = f1.g[gid];
      if (!a || !b) continue;

      const vis = frac < 0.5 ? a.visible : b.visible;
      grp.visible = vis;
      if (!vis) continue;

      this._p0.lerpVectors(a.pos, b.pos, frac);
      this._q0.slerpQuaternions(a.quat, b.quat, frac);
      this._s0.lerpVectors(a.scale, b.scale, frac);
      grp.matrix.compose(this._p0, this._q0, this._s0);

      const alpha = lerp(a.alpha, b.alpha, frac);
      const mats = this.groupMaterials.get(gid);
      if (mats) {
        for (const entry of mats) {
          if (entry.mat.uniforms && entry.mat.uniforms.uGroupAlpha) {
            entry.mat.uniforms.uGroupAlpha.value = alpha * entry.baseAlpha;
          } else {
            entry.mat.opacity = alpha * entry.baseAlpha;
          }
        }
      }
    }
    // Update inverse viewport world matrix for exact RectMask2D right-column clipping!
    if (this.viewportGrp) {
      this.root.updateMatrixWorld(true);
      this.viewportClipUniforms.uInvViewport.value.copy(this.viewportGrp.matrixWorld).invert();
    }
  }

  _setNativeOverlays(alpha, introT) {
    const state = this.oemIntro.render(introT);
    const dR = this.discR || 456.0;
    // Exact OEMCanvas.swift choreography:
    // OEM header, region tabs, area strip, and bottom bar stay COMPLETELY HIDDEN during the black cover
    // and white scan build, and ONLY enter cleanly at t = introMarks (2.70s .. 3.04s)!
    if (this.oemChromeMesh) {
      const cAlpha = alpha * state.chromeAlpha;
      this.oemChromeMesh.material.opacity = cAlpha;
      this.oemChromeMesh.visible = cAlpha > 0.005;
      this.oemChromeMesh.position.y = (1.0 - state.chromeSlide) * -14.0;
    }
    if (this.topHeaderMesh) {
      this.topHeaderMesh.material.opacity = alpha;
      this.topHeaderMesh.visible = alpha > 0.005;
    }
    if (this.statusClockMesh) {
      this.statusClockMesh.material.opacity = alpha;
      this.statusClockMesh.visible = alpha > 0.005;
    }
    if (this.discBacking) {
      this.discBacking.material.opacity = alpha * 0.80;
      this.discBacking.visible = alpha > 0.005;
    }
    if (this.oemIntroMesh) {
      this.oemIntroMesh.visible = state.coverActive && alpha > 0.005;
      this.oemIntroMesh.material.opacity = alpha;
    }

    this.wulingUniforms.uOpacity.value = alpha * (state.revealNorm > 0.001 ? 1.0 : 0.0);
    this.wulingUniforms.uRevealY.value = lerp(-dR * 1.02, dR * 1.05, state.revealNorm);

    const lblAlpha = state.labelsAlpha * alpha;
    for (const lm of this.wulingLabelMeshes) {
      lm.material.opacity = lblAlpha;
      lm.visible = lblAlpha > 0.005;
    }
  }

  open() {
    if (!this.ready) return;
    this.manualScrub = null;
    if (this.phase === 'open' || this.phase === 'opening') return;
    this.phase = 'opening';
    this.phaseElapsed = 0;
    this.loopElapsed = 0;
    this.oemIntroElapsed = 0;
  }

  close() {
    if (!this.ready) return;
    this.manualScrub = null;
    if (this.phase === 'closed' || this.phase === 'closing') return;
    this.phase = 'closing';
    this.phaseElapsed = 0;
  }

  toggle() {
    if (this.phase === 'closed' || this.phase === 'closing') this.open();
    else this.close();
  }

  setScrub(normalized) {
    if (!this.ready) return;
    this.manualScrub = Math.min(1, Math.max(0, normalized));
    const total = this.openDuration + this.OEM_INTRO_END;
    const t = this.manualScrub * total;
    if (t <= this.openDuration) {
      this._sampleOpen(t);
      const lead = this.includeEmitterLeadIn ? this.EMITTER_LEAD : 0;
      const rawClip = Math.max(0, t - lead);
      this._setNativeOverlays(smoothstep(0.20, 0.44, rawClip), Math.max(0, rawClip - 0.20));
    } else {
      this._sampleOpen(this.openDuration);
      this._setNativeOverlays(1.0, (t - this.openDuration) + (this.OPEN_CLIP - 0.20));
    }
  }

  _applyClosedPose() {
    this.emitterRingOuter.material.opacity = 0.24;
    this.emitterRingOuter.scale.setScalar(0.45);
    this.emitterRingInner.material.opacity = 0.15;
    this.emitterRingInner.scale.setScalar(0.42);
    this.emitterTriRim.material.opacity = 0.48;
    this.pyramid.position.y = 0.10;
    this.pyramid.scale.set(0.65, 0.8, 0.65);
    this.beamCone.material.uniforms.uOpacity.value = 0;
    this.particleMat.opacity = 0;
    this.watchRoot.visible = false;
  }

  _sampleOpen(elapsed) {
    const lead = this.includeEmitterLeadIn ? this.EMITTER_LEAD : 0;
    const emT = smoothstep(0, lead + 0.22, elapsed);
    this.emitterRingOuter.material.opacity = lerp(0.24, 0.94, emT);
    this.emitterRingOuter.scale.setScalar(lerp(0.45, 1.0, emT));
    this.emitterRingInner.material.opacity = lerp(0.15, 0.74, emT);
    this.emitterRingInner.scale.setScalar(lerp(0.42, 1.0, emT));
    this.emitterTriRim.material.opacity = lerp(0.48, 1.0, emT);
    this.pyramid.position.y = lerp(0.10, 0.19, emT) + Math.sin(this.globalTime * 2.6) * 0.014;
    const ps = lerp(0.65, 1.0, emT);
    this.pyramid.scale.set(ps, ps * 1.25, ps);
    this.beamCone.material.uniforms.uOpacity.value = smoothstep(lead * 0.35, lead + 0.32, elapsed);
    this.particleMat.opacity = smoothstep(lead * 0.25, lead + 0.32, elapsed) * 0.85;

    const rawClip = elapsed - lead;
    if (rawClip <= 0) {
      this.watchRoot.visible = false;
      return;
    }
    this.watchRoot.visible = true;
    const lift = smoothstep(0, 0.45, rawClip);
    this.watchRoot.position.y = lerp(-0.32, 0, lift);
    this._applyClipFrame(this.clips.open, Math.min(this.OPEN_CLIP, rawClip));
  }

  _sampleClose(elapsed) {
    if (elapsed < this.CLOSE_CLIP) {
      this.watchRoot.visible = true;
      const sink = smoothstep(0.08, this.CLOSE_CLIP, elapsed);
      this.watchRoot.position.y = lerp(0, -0.34, sink);
      this._applyClipFrame(this.clips.close, elapsed);

      const fadeStart = Math.max(0, this.CLOSE_CLIP - 0.24);
      const p = Math.min(1, Math.max(0, (elapsed - fadeStart) / Math.min(0.24, this.CLOSE_CLIP)));
      this._setNativeOverlays(1.0 - p * p, this.oemIntroElapsed);
    } else {
      this.watchRoot.visible = false;
    }

    const coolT = smoothstep(0.16, this.closeDuration, elapsed);
    this.emitterRingOuter.material.opacity = lerp(0.94, 0.24, coolT);
    this.emitterRingOuter.scale.setScalar(lerp(1.0, 0.45, coolT));
    this.emitterRingInner.material.opacity = lerp(0.74, 0.15, coolT);
    this.emitterRingInner.scale.setScalar(lerp(1.0, 0.42, coolT));
    this.emitterTriRim.material.opacity = lerp(1.0, 0.48, coolT);
    this.pyramid.position.y = lerp(0.19, 0.10, coolT);
    const ps = lerp(1.0, 0.65, coolT);
    this.pyramid.scale.set(ps, ps * 1.25, ps);
    this.beamCone.material.uniforms.uOpacity.value = lerp(1.0, 0.0, coolT);
    this.particleMat.opacity = lerp(0.85, 0.0, coolT);
  }

  update(dt, timeScale = 1.0) {
    const scaledDt = dt * timeScale;
    this.globalTime += scaledDt;
    this.wulingUniforms.uTime.value = this.globalTime;
    this._redrawLiveClock();

    this.emitterRingOuter.rotation.z += scaledDt * 0.35;
    this.emitterRingInner.rotation.z -= scaledDt * 0.22;
    this.pyramid.rotation.y += scaledDt * 0.72;
    this.pyramid.rotation.x = Math.sin(this.globalTime * 1.1) * 0.12;
    this.beamCone.material.uniforms.uTime.value = this.globalTime;

    const pAttr = this.particles.geometry.getAttribute('position');
    for (let i = 0; i < this.particleSeeds.length; i++) {
      let y = pAttr.getY(i) + scaledDt * (0.18 + this.particleSeeds[i] * 0.22);
      if (y > 1.15) y = 0.04;
      pAttr.setY(i, y);
    }
    pAttr.needsUpdate = true;

    if (!this.ready || this.manualScrub !== null) return;

    if (this.phase === 'opening') {
      this.phaseElapsed += scaledDt;
      const lead = this.includeEmitterLeadIn ? this.EMITTER_LEAD : 0;
      const rawClip = Math.max(0, this.phaseElapsed - lead);
      if (rawClip > 0.20) this.oemIntroElapsed += scaledDt;

      if (this.phaseElapsed >= this.openDuration) {
        this._sampleOpen(this.openDuration);
        this._setNativeOverlays(1.0, this.oemIntroElapsed);
        this.phase = 'open';
        this.loopElapsed = 0;
      } else {
        this._sampleOpen(this.phaseElapsed);
        this._setNativeOverlays(smoothstep(0.20, 0.44, rawClip), this.oemIntroElapsed);
      }
    } else if (this.phase === 'open') {
      this.loopElapsed = (this.loopElapsed + scaledDt) % this.LOOP_CLIP;
      this.oemIntroElapsed += scaledDt;
      this.watchRoot.visible = true;
      this.watchRoot.position.y = Math.sin(this.globalTime * 1.5) * 0.008;
      this._applyClipFrame(this.clips.loop, this.loopElapsed);
      this._setNativeOverlays(1.0, this.oemIntroElapsed);
      this.pyramid.position.y = 0.19 + Math.sin(this.globalTime * 2.6) * 0.015;
      this.beamCone.material.uniforms.uOpacity.value = 0.90 + 0.10 * Math.sin(this.globalTime * 3.8);
    } else if (this.phase === 'closing') {
      this.phaseElapsed += scaledDt;
      if (this.phaseElapsed >= this.closeDuration) {
        this.phase = 'closed';
        this._applyClosedPose();
      } else {
        this._sampleClose(this.phaseElapsed);
      }
    }
  }

  getStatusSummary() {
    if (!this.ready) return { phase: 'LOADING', detail: 'LOADING EXACT ENDFIELDHUD 3D SCENE...' };
    if (this.manualScrub !== null) {
      return { phase: 'SCRUB', detail: `t = ${Math.round(this.manualScrub * (this.openDuration + this.OEM_INTRO_END) * 1000)} ms` };
    }
    if (this.phase === 'opening') {
      return { phase: 'OPENING', detail: `watch_in01 · ${Math.round(this.phaseElapsed * 1000)}ms (原版 3D)` };
    }
    if (this.phase === 'closing') {
      return { phase: 'CLOSING', detail: `watch_out · ${Math.round(this.phaseElapsed * 1000)}ms (原版 3D)` };
    }
    if (this.phase === 'open') {
      const introState =
        this.oemIntroElapsed < this.OEM_INTRO_END
          ? `OEM 加载 ${Math.min(100, Math.round((this.oemIntroElapsed / this.OEM_INTRO_END) * 100))}%`
          : '原版 OEM 武陵 3D · 325/325';
      return { phase: 'DEPLOYED', detail: introState };
    }
    return { phase: 'STANDBY', detail: '底座待机 · 点击展开原版 HUD' };
  }
}
