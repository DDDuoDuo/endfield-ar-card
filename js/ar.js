import * as THREE from 'three';
import { EndfieldHologramAssembly } from './hud-assembly.js?v=3';
import { PoseFilter } from './pose.js';
import { binary } from './binary.js';

// A video-only Three bridge for the MindAR image controller. The camera is
// already playing. Keep the stream and WebGL contexts across phone rotations.
class MindARThree {
  constructor(container, video, Controller, target, onPose) {
    this.container = container;
    this.video = video;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera();
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    container.append(this.renderer.domElement);
    this.Controller = Controller;
    this.target = target;
    this.onPose = onPose;
  }

  _startVideo() {
    const { videoWidth: w, videoHeight: h } = this.video;
    const ratio = Math.min(1, 720 / Math.max(w, h));
    this.width = Math.round(w * ratio);
    this.height = Math.round(h * ratio);
  }

  start(fail) {
    this._startVideo();
    this.controller = new this.Controller({
      inputWidth: this.width, inputHeight: this.height,
      maxTrack: 1, warmupTolerance: 1, missTolerance: 4,
      onUpdate: event => {
        if (event.type === 'error') fail(event.error);
        if (event.type === 'updateMatrix') this.onPose(event.targetIndex, event.worldMatrix);
      },
    });
    this.controller.worker.onerror = fail;
    this.resize();
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(this.container);
    this.video.addEventListener('resize', this.resize);
    const { dimensions } = this.controller.addImageTargetsFromBuffer(this.target);
    this.centers = dimensions.map(([w, h]) =>
      new THREE.Matrix4().makeScale(w, w, w).setPosition(w / 2, h / 2, 0));
    this.controller.processVideo(this.video);
  }

  resize = () => {
    const { container, video, camera, controller, renderer } = this;
    const width = container.clientWidth, height = container.clientHeight;
    if (!width || !height || !video.videoHeight) return;
    // MindAR rotates swapped frames into its original input surface and
    // rotates the resulting world pose back. Swap focal axes exactly once.
    const swapped = (video.videoWidth > video.videoHeight) !== (this.width > this.height);
    video.width = swapped ? this.height : this.width;
    video.height = swapped ? this.width : this.height;
    const projection = controller.getProjectionMatrix();
    const cover = Math.max(width / video.videoWidth, height / video.videoHeight);
    const fy = (swapped ? projection[0] : projection[5]) * video.videoHeight * cover / 2;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / (2 * fy)));
    camera.aspect = width / height;
    camera.near = projection[14] / (projection[10] - 1);
    camera.far = projection[14] / (projection[10] + 1);
    camera.updateProjectionMatrix();
    // A camera can renegotiate its aspect ratio while the controller's
    // processing surface stays fixed. Match both axes to the covered video.
    camera.projectionMatrix.elements[0] = (swapped ? projection[5] : projection[0]) * video.videoWidth * cover / width;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // Cap fill rate on tablets and high-DPR phones, including on resize.
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(1500000 / (width * height))));
    renderer.setSize(width, height, false);
  };

  dispose() {
    this.observer?.disconnect();
    this.video.removeEventListener('resize', this.resize);
    this.controller?.stopProcessVideo();
    this.controller?.worker.terminate();
    this.renderer.setAnimationLoop(null);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

export async function prepare(targetResponse, trackerModule, fail) {
  const hologram = new EndfieldHologramAssembly({
    includeEmitterLeadIn: true, assetBase: './assets', pivotY: 0.98,
  });
  let active = -1, dismissed = false, lostTimer, arInstance;
  const stable = new THREE.Group();
  stable.matrixAutoUpdate = false;
  stable.visible = false;
  const mount = new THREE.Group();
  mount.rotation.x = Math.PI / 2;
  mount.add(hologram.root);
  stable.add(mount);
  const filter = new PoseFilter();
  const raw = new THREE.Matrix4();
  const openIfReady = () => {
    if (active !== -1 && !dismissed && hologram.ready &&
        (hologram.phase === 'closed' || hologram.phase === 'closing')) {
      hologram.open();
    }
  };
  hologram.onReady = openIfReady;
  hologram.onAssetError = fail;
  hologram.loadAssets().catch(fail);
  const [{ Controller }, target] = await Promise.all([trackerModule, targetResponse.then(r => binary(r))]);

  function onPose(index, matrix) {
    if (!matrix) {
      if (active !== index) return;
      stable.visible = false;
      active = -1;
      filter.reset();
      clearTimeout(lostTimer);
      lostTimer = setTimeout(() => {
        if (active !== -1) return;
        dismissed = false;
        hologram.close();
      }, 1000);
      return;
    }
    clearTimeout(lostTimer);
    if (index !== active) {
      filter.reset();
      active = index;
      mount.scale.setScalar(index === 0 ? 0.48 : 0.92);
    }
    openIfReady();
    raw.fromArray(matrix).multiply(arInstance.centers[index]);
    // Stabilize the actual QR pivot, including the full card's off-center lever arm.
    if (index === 0) raw.multiply(cardPivot);
    stable.matrix.copy(filter.update(raw, performance.now()));
    stable.matrixWorldNeedsUpdate = true;
    stable.visible = true;
  }
  // Exact top-right yellow QR center on EndfieldHUD-Back-v14-Print.png (2000x1263 -> (1705, 294))
  const cardPivot = new THREE.Matrix4().makeTranslation(0.3525, 0.1687, 0);
  return {
    start(container, video) {
      const ar = new MindARThree(container, video, Controller, target, onPose);
      arInstance = ar;
      const key = new THREE.DirectionalLight(0xfff4d6, 1.9);
      key.position.set(1.5, 2.5, 2.5);
      ar.scene.add(stable, key, new THREE.AmbientLight(0xdce6f7, 1.05));
      ar.start(fail);
      let last = performance.now(), drawn = false;
      ar.renderer.setAnimationLoop(now => {
        const dt = Math.min(Math.max(0, now - last) / 1000, 0.05);
        last = now;
        if (!stable.visible) {
          if (drawn) ar.renderer.clear();
          if (hologram.phase === 'closing') hologram.update(dt);
          drawn = false;
          return;
        }
        // Invariant: whenever a target is actively visible & not manually dismissed, auto-open as soon as ready!
        if (active !== -1 && !dismissed && hologram.ready && hologram.phase === 'closed') {
          hologram.open();
        }
        hologram.update(dt);
        ar.renderer.render(ar.scene, ar.camera);
        drawn = true;
      });
    },
    toggle() {
      if (!hologram.ready || active === -1) {
        dismissed = false;
        hologram.pulseEmitter();
        return;
      }
      // Only dismiss if the HUD has visibly expanded; a tap during the brief ignition lead-in keeps it opening!
      const visiblyOpen = hologram.phase === 'open' ||
        (hologram.phase === 'opening' && hologram.phaseElapsed >= hologram.EMITTER_LEAD + 0.25);
      if (visiblyOpen) {
        dismissed = true;
        hologram.close();
      } else {
        dismissed = false;
        hologram.open();
      }
    },
    dispose() { clearTimeout(lostTimer); arInstance?.dispose(); },
  };
}
