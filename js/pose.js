import { Matrix4, Quaternion, Vector3 } from '../vendor/three.module.js';

// Positions arrive in target pixels. All thresholds below use marker widths,
// radians and seconds so the same filter works at different target resolutions.
function response(error, deadband, fast, dt) {
  if (error <= deadband) return 0;
  const speed = (error - deadband) / Math.max(dt, 1 / 60);
  const gain = Math.min(1, speed / fast);
  return gain === 1 ? 1 : 1 - Math.exp(-dt * (5 + 105 * gain * gain));
}

export class PoseFilter {
  matrix = new Matrix4();
  position = new Vector3();
  orientation = new Quaternion();
  scale = new Vector3();
  sample = new Vector3();
  rotation = new Quaternion();
  size = new Vector3();
  suspect = new Vector3();
  suspectRotation = new Quaternion();
  suspectScale = new Vector3();

  reset() {
    this.last = undefined;
    this.pending = false;
  }

  update(matrix, time) {
    const { position, orientation, scale, sample, rotation, size } = this;
    matrix.decompose(sample, rotation, size);
    if (!(size.x > 0 && size.y > 0 && size.z > 0) ||
        !Number.isFinite(sample.lengthSq() + rotation.lengthSq() + size.lengthSq())) return this.matrix;
    rotation.normalize();
    if (this.last === undefined || time - this.last > 300) {
      position.copy(sample);
      orientation.copy(rotation);
      scale.copy(size);
    } else {
      const dt = Math.max(0.001, (time - this.last) / 1000);
      const d = sample.distanceTo(position) / scale.x;
      const angle = orientation.angleTo(rotation);
      const stretch = size.distanceTo(scale) / scale.x;
      // Confirm jumps with a second consistent observation. Never let the
      // discarded pose affect the velocity estimate or the output matrix.
      if (d > Math.max(0.17, 3 * dt) || angle > Math.max(0.26, 4 * dt) || stretch > 0.15) {
        if (!this.pending || this.suspect.distanceTo(sample) > scale.x * 0.14 ||
            this.suspectRotation.angleTo(rotation) > 0.2 || this.suspectScale.distanceTo(size) > scale.x * 0.1) {
          this.pending = true;
          this.suspect.copy(sample);
          this.suspectRotation.copy(rotation);
          this.suspectScale.copy(size);
          return this.matrix;
        }
      }
      // Depth is noisier than the image-plane center. Keep its noise from
      // driving the gain for lateral motion or rotation.
      const xy = Math.hypot(sample.x - position.x, sample.y - position.y) / scale.x;
      const lateral = response(xy, 0.0018, 0.55, dt);
      const depth = response(Math.abs(sample.z - position.z) / scale.x, 0.006, 1.25, dt);
      position.x += (sample.x - position.x) * lateral;
      position.y += (sample.y - position.y) * lateral;
      position.z += (sample.z - position.z) * depth;
      orientation.slerp(rotation, response(angle, 0.009, 1.8, dt)).normalize();
      scale.lerp(size, response(stretch, 0.002, 0.6, dt));
    }
    this.last = time;
    this.pending = false;
    return this.matrix.compose(position, orientation, scale);
  }
}
