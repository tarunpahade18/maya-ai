// Run with node scripts/test-avatar-motion.cjs. No browser or network required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const THREE = require('three');
const source = fs.readFileSync(require.resolve('../lib/avatar-motion.ts'), 'utf8');
const moduleScope = { exports: {} };
vm.runInNewContext(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, moduleScope);
const { AVATAR_MOTION_SCRIPT, MOTION_PROFILES } = moduleScope.exports;
const createMotion = vm.runInNewContext(AVATAR_MOTION_SCRIPT + '\ncreateAvatarMotion');
// TS sees HTML as a string; check the JavaScript that the WebView will execute too.
const viewerSource = fs.readFileSync(require.resolve('../components/VRMViewer.tsx'), 'utf8');
const htmlDeclaration = viewerSource.slice(viewerSource.indexOf('const VRM_HTML ='), viewerSource.indexOf('export default'));
const html = vm.runInNewContext(htmlDeclaration + '\nVRM_HTML', { AVATAR_MOTION_SCRIPT, MOTION_PROFILES });
const viewerScript = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
new Function('return async function () {' + viewerScript + '\n}');

function rig(scale = 1, missingOptional = false) {
  const scene = new THREE.Group();
  scene.position.set(0.1, 0.2, -0.1);
  scene.scale.setScalar(scale);
  const root = new THREE.Group();
  scene.add(root);
  const bones = {};
  const add = (name, parent, x, y, z = 0) => {
    const bone = new THREE.Object3D();
    bone.position.set(x, y, z);
    (bones[parent] || root).add(bone);
    bones[name] = bone;
  };
  add('hips', null, 0, 0.95);
  add('spine', 'hips', 0, 0.15);
  add('chest', 'spine', 0, 0.15);
  add('head', 'chest', 0, 0.25);
  for (const side of ['left', 'right']) {
    const sign = side === 'left' ? 1 : -1;
    add(side + 'UpperArm', 'chest', sign * 0.18, 0.12);
    add(side + 'LowerArm', side + 'UpperArm', sign * 0.26, 0);
    if (!missingOptional) add(side + 'Hand', side + 'LowerArm', sign * 0.23, 0);
    add(side + 'UpperLeg', 'hips', sign * 0.09, 0);
    add(side + 'LowerLeg', side + 'UpperLeg', 0, -0.43);
    add(side + 'Foot', side + 'LowerLeg', 0, -0.43);
  }
  scene.updateMatrixWorld(true);
  const expressions = {};
  return { scene, bones, expressions,
    humanoid: { normalizedHumanBonesRoot: root, getNormalizedBoneNode: name => bones[name] || null },
    expressionManager: { setValue: (name, value) => { expressions[name] = value; } },
  };
}

const actions = ['dance', 'wave', 'blow_kiss', 'nod', 'shake_head', 'laugh', 'think', 'point', 'shrug', 'smile', 'idle'];
let frames = 0;
for (const profile of Object.values(MOTION_PROFILES)) {
  for (const scale of [0.1, 1, 10]) {
    const vrm = rig(scale, scale === 0.1);
    const rootBefore = vrm.scene.position.clone();
    const feet = ['leftFoot', 'rightFoot'].map(name => vrm.bones[name].getWorldPosition(new THREE.Vector3()));
    const motion = createMotion(THREE, vrm, profile);
    assert.equal(motion.play('unknown'), false);
    assert.equal(motion.play('constructor'), false);
    for (const action of actions) {
      const before = vrm.bones.rightUpperArm.quaternion.clone();
      assert.equal(motion.play(action), true);
      motion.update(0);
      assert.ok(before.angleTo(vrm.bones.rightUpperArm.quaternion) < 1e-6, 'Action interruption must not snap');
      for (let frame = 0; frame < 240; frame++) {
        motion.update(1 / 60);
        vrm.scene.updateMatrixWorld(true);
        for (const bone of Object.values(vrm.bones)) {
          assert.ok(bone.quaternion.toArray().every(Number.isFinite));
          assert.ok(Math.abs(bone.quaternion.length() - 1) < 1e-6);
        }
        ['leftFoot', 'rightFoot'].forEach((name, i) => {
          const error = vrm.bones[name].getWorldPosition(new THREE.Vector3()).distanceTo(feet[i]);
          assert.ok(error < 0.001 * scale, 'Foot drift for ' + action + ': ' + error);
        });
        frames++;
      }
    }
    motion.setEmotion('happy', 0);
    for (let i = 0; i < 400; i++) motion.update(1 / 60);
    assert.ok(vrm.expressions.happy < 0.001, 'Zero emotion intensity must be preserved');
    motion.update(NaN);
    assert.ok(vrm.bones.head.quaternion.toArray().every(Number.isFinite));
    assert.deepEqual(vrm.scene.position.toArray(), rootBefore.toArray(), 'Scene placement must be preserved');
  }
}
// Same elapsed time must yield the same pose at common display refresh rates.
const poses = [30, 60, 120].map(fps => {
  const vrm = rig();
  const motion = createMotion(THREE, vrm, MOTION_PROFILES.sakura);
  motion.play('dance');
  for (let i = 0; i < fps * 3; i++) motion.update(1 / fps);
  return vrm.bones.head.quaternion;
});
assert.ok(poses[0].angleTo(poses[1]) < 1e-6);
assert.ok(poses[1].angleTo(poses[2]) < 1e-6);
const completionRig = rig();
const completionMotion = createMotion(THREE, completionRig, MOTION_PROFILES.sakura);
completionMotion.play('dance');
for (let i = 0; i < 60 * 12; i++) completionMotion.update(1 / 60);
assert.ok(completionRig.expressions.happy < 0.001, 'Dance must finish and fade back to idle');
assert.ok(Math.abs(completionRig.bones.rightUpperArm.rotation.z - 1.25) < 0.02, 'Arm must return to relaxed idle');
completionMotion.play('blow_kiss');
for (let i = 0; i < 60; i++) completionMotion.update(1 / 60);
const mouth = completionRig.bones.head.localToWorld(new THREE.Vector3(-0.015, 0.035, 0.1).multiplyScalar(0.95));
const wrist = completionRig.bones.rightHand.getWorldPosition(new THREE.Vector3());
assert.ok(wrist.distanceTo(mouth) < 0.005, 'Kiss hand must reach the face');
console.log('Avatar motion checks passed: ' + frames + ' frames, 11 actions, 4 profiles, 3 scales, interrupted transitions and 30/60/120 Hz.');
