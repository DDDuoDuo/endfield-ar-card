// Run with Node 22+. All input positions are in a marker's local pixel units.
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from '../vendor/three.module.js';
import { PoseFilter } from '../js/pose.js';

const axis = new Vector3(0, 1, 0);
const pose = (x, angle, scale = 600) => new Matrix4().compose(
  new Vector3(x * 600, 0, -1400), new Quaternion().setFromAxisAngle(axis, angle),
  new Vector3().setScalar(scale),
);

for (const hz of [15, 30, 60]) {
  const filter = new PoseFilter();
  let time = 0;
  const apply = (...args) => filter.update(pose(...args), time += 1000 / hz);
  apply(0, 0);
  let raw = 0, output = 0, rawAngle = 0, outputAngle = 0;
  for (let i = 1; i <= 240; ++i) {
    const x = 0.003 * Math.sin(i * 1.9);
    const angle = 0.014 * Math.cos(i * 1.7);
    apply(x, angle);
    raw += x ** 2;
    rawAngle += angle ** 2;
    output += (filter.position.x / 600) ** 2;
    outputAngle += filter.orientation.angleTo(new Quaternion()) ** 2;
    assert.ok(Math.abs(filter.orientation.length() - 1) < 1e-10);
  }
  const residual = Math.sqrt(output / raw), angularResidual = Math.sqrt(outputAngle / rawAngle);
  console.log(hz, 'Hz RMS residuals', { residual, angularResidual });
  assert.ok(residual < 0.35 && angularResidual < 0.35);
  const before = filter.matrix.clone();
  assert.ok(apply(0.38, 0.9, 900).equals(before));
  apply(0, 0);
  assert.ok(Math.abs(filter.position.x) < 2);
  filter.reset();
  apply(0, 0);
  for (let i = 1; i <= 15; i++) {
    const x = i * 0.9 / hz, angle = i * 2.7 / hz;
    apply(x, angle);
    assert.ok(Math.abs(filter.position.x - x * 600) < 1e-8);
    assert.ok(filter.orientation.angleTo(new Quaternion().setFromAxisAngle(axis, angle)) < 1e-6);
  }
  const prior = filter.matrix.clone();
  assert.ok(apply(-1, 0).equals(prior));
  assert.ok(apply(-1, 0).equals(pose(-1, 0)));
  assert.ok(apply(0, 0, 0).equals(pose(-1, 0)));
  filter.reset();
  assert.ok(apply(3, 0).equals(pose(3, 0)));
}
