/** Motion is evaluated inside the isolated VRM WebView, using its Three instance. */
export const MOTION_PROFILES = {
  sakura: { tempo: 116, energy: 1, sway: 1 },
  kaito: { tempo: 96, energy: 0.7, sway: 0.8 },
  luna: { tempo: 108, energy: 0.85, sway: 1.15 },
  ryu: { tempo: 104, energy: 0.65, sway: 0.55 },
} as const;

export const AVATAR_MOTION_SCRIPT = String.raw`
function createAvatarMotion(THREE, vrm, profile) {
  const durations = { idle: Infinity, dance: 16 * 60 / profile.tempo, wave: 3.2,
    smile: 3, blow_kiss: 3.6, nod: 2, shake_head: 2.2, laugh: 3,
    think: 4, point: 3, shrug: 2.8 };
  const bones = {};
  const names = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
    'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightUpperArm', 'rightLowerArm',
    'rightHand', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot',
    'rightUpperLeg', 'rightLowerLeg', 'rightFoot'];
  for (const side of ['left', 'right']) {
    for (const finger of ['Index', 'Middle', 'Ring', 'Little']) {
      for (const joint of ['Proximal', 'Intermediate', 'Distal']) names.push(side + finger + joint);
    }
  }
  for (const name of names) {
    const node = vrm.humanoid?.getNormalizedBoneNode(name);
    if (node) bones[name] = { node, rest: node.quaternion.clone(), position: node.position.clone(),
      from: node.quaternion.clone(), target: new THREE.Quaternion() };
  }
  const hips = bones.hips;
  const euler = new THREE.Euler();
  const offset = new THREE.Quaternion();
  const hipTarget = new THREE.Vector3();
  const hipOffset = new THREE.Vector3();
  const hipFrom = hips?.position.clone();
  const emotions = ['happy', 'sad', 'angry', 'relaxed', 'surprised'];
  const expressionValues = Object.fromEntries([...emotions, 'blink', 'ou'].map(n => [n, 0]));
  let emotion = 'neutral', intensity = 0, emotionAge = 0;
  let action = 'idle', age = 0, time = 0, blendAge = 1;
  let blinkAt = 2.5 + Math.random() * 2, blinkAge = -1;
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  // rotateVRM0() spins VRM0 scenes 180° around Y after load. Pose offsets are
  // authored in the VRM1 frame, so conjugate them (negate X/Z euler) when the
  // hips world frame carries that flip — keeps world-space motion identical.
  vrm.scene.updateMatrixWorld(true);
  const hipsWorldQ = new THREE.Quaternion();
  if (hips) hips.node.getWorldQuaternion(hipsWorldQ);
  const flipped = Math.abs(hipsWorldQ.y) > 0.7 && Math.abs(hipsWorldQ.w) < 0.7;
  const pose = (name, x = 0, y = 0, z = 0) => {
    const b = bones[name];
    if (b) b.target.copy(b.rest).multiply(offset.setFromEuler(euler.set(flipped ? -x : x, y, flipped ? -z : z)));
  };

  // Pin the ankle targets in world space. Two-bone IK lets the pelvis groove
  // without dragging the feet or stretching the knees beyond their reach.
  vrm.scene.updateMatrixWorld(true);
  const legs = ['left', 'right'].map(side => {
    const upper = bones[side + 'UpperLeg']?.node;
    const lower = bones[side + 'LowerLeg']?.node;
    const foot = bones[side + 'Foot']?.node;
    if (!upper || !lower || !foot) return null;
    const a = upper.getWorldPosition(new THREE.Vector3());
    const b = lower.getWorldPosition(new THREE.Vector3());
    const c = foot.getWorldPosition(new THREE.Vector3());
    return { upper, lower, foot, target: c, rotation: foot.getWorldQuaternion(new THREE.Quaternion()),
      lengthA: a.distanceTo(b), lengthB: b.distanceTo(c) };
  }).filter(Boolean);
  const rightArm = bones.rightUpperArm && bones.rightLowerArm && bones.rightHand ? {
    upper: bones.rightUpperArm.node, lower: bones.rightLowerArm.node, hand: bones.rightHand.node,
    lengthA: bones.rightUpperArm.node.getWorldPosition(new THREE.Vector3()).distanceTo(bones.rightLowerArm.node.getWorldPosition(new THREE.Vector3())),
    lengthB: bones.rightLowerArm.node.getWorldPosition(new THREE.Vector3()).distanceTo(bones.rightHand.node.getWorldPosition(new THREE.Vector3())),
  } : null;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const direction = new THREE.Vector3(), pole = new THREE.Vector3(), knee = new THREE.Vector3();
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  const worldQ = new THREE.Quaternion(), parentQ = new THREE.Quaternion(), deltaQ = new THREE.Quaternion();
  function aim(node, child, target) {
    node.getWorldPosition(a);
    child.getWorldPosition(b);
    from.subVectors(b, a).normalize();
    to.subVectors(target, a).normalize();
    deltaQ.setFromUnitVectors(from, to);
    node.getWorldQuaternion(worldQ);
    node.parent.getWorldQuaternion(parentQ).invert();
    node.quaternion.copy(parentQ).multiply(deltaQ).multiply(worldQ);
    node.updateWorldMatrix(false, true);
  }
  function plantFeet() {
    vrm.scene.updateMatrixWorld(true);
    for (const leg of legs) {
      leg.upper.getWorldPosition(c);
      direction.subVectors(leg.target, c);
      const distance = Math.max(Math.abs(leg.lengthA - leg.lengthB) + 0.00001,
        Math.min(direction.length(), leg.lengthA + leg.lengthB - 0.00001));
      direction.normalize();
      // Normalized root carries rotateVRM0's 180° flip for VRM0, so negate the
      // authored pole direction to land on the same world-space knee axis.
      pole.set(0, 0, flipped ? -1 : 1).transformDirection(vrm.humanoid.normalizedHumanBonesRoot.matrixWorld);
      pole.addScaledVector(direction, -pole.dot(direction)).normalize();
      const along = (leg.lengthA ** 2 - leg.lengthB ** 2 + distance ** 2) / (2 * distance);
      const bend = Math.sqrt(Math.max(0, leg.lengthA ** 2 - along ** 2));
      knee.copy(c).addScaledVector(direction, along).addScaledVector(pole, bend);
      aim(leg.upper, leg.lower, knee);
      aim(leg.lower, leg.foot, leg.target);
      leg.foot.parent.getWorldQuaternion(parentQ).invert();
      leg.foot.quaternion.copy(parentQ).multiply(leg.rotation);
    }
  }
  const handTarget = new THREE.Vector3();
  const armFrom = new THREE.Quaternion(), forearmFrom = new THREE.Quaternion();
  function reachFace(blend) {
    if (!rightArm || !bones.head || blend === 0 || (action !== 'blow_kiss' && action !== 'think')) return;
    const release = action === 'blow_kiss' ? smooth((age - 1.25) / 0.9) : 0;
    const height = Math.max(0.1, hips?.position.y || 1);
    handTarget.set(-0.015 - release * 0.16, 0.035 - release * 0.12, 0.10 + release * 0.27).multiplyScalar(height);
    // Head world frame carries the VRM0 flip: conjugate the authored offset so
    // the world-space target matches the VRM1 frame (in front of the face).
    if (flipped) { handTarget.x = -handTarget.x; handTarget.z = -handTarget.z; }
    bones.head.node.localToWorld(handTarget);
    armFrom.copy(rightArm.upper.quaternion);
    forearmFrom.copy(rightArm.lower.quaternion);
    rightArm.upper.getWorldPosition(c);
    direction.subVectors(handTarget, c);
    const distance = Math.max(Math.abs(rightArm.lengthA - rightArm.lengthB) + 0.00001,
      Math.min(direction.length(), rightArm.lengthA + rightArm.lengthB - 0.00001));
    direction.normalize();
    pole.set(flipped ? 1 : -1, -1, 0).transformDirection(vrm.humanoid.normalizedHumanBonesRoot.matrixWorld);
    pole.addScaledVector(direction, -pole.dot(direction)).normalize();
    const along = (rightArm.lengthA ** 2 - rightArm.lengthB ** 2 + distance ** 2) / (2 * distance);
    knee.copy(c).addScaledVector(direction, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, rightArm.lengthA ** 2 - along ** 2)));
    aim(rightArm.upper, rightArm.lower, knee);
    aim(rightArm.lower, rightArm.hand, handTarget);
    rightArm.upper.quaternion.slerp(armFrom, 1 - blend);
    rightArm.lower.quaternion.slerp(forearmFrom, 1 - blend);
  }
  function play(name) {
    if (!Object.prototype.hasOwnProperty.call(durations, name)) return false;
    for (const bone of Object.values(bones)) bone.from.copy(bone.node.quaternion);
    if (hips) hipFrom.copy(hips.node.position);
    action = name; age = 0; blendAge = 0;
    return true;
  }
  function update(dt) {
    dt = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05));
    time += dt; age += dt; blendAge += dt; emotionAge += dt;
    if (age >= durations[action]) play('idle');
    for (const bone of Object.values(bones)) bone.target.copy(bone.rest);
    const energy = profile.energy;
    const breath = Math.sin(time * 1.65);
    const sway = Math.sin(time * 0.8) * 0.012 * profile.sway;
    pose('spine', breath * 0.009, 0, sway);
    pose('chest', breath * 0.012);
    pose('head', Math.sin(time * 0.65) * 0.018, Math.sin(time * 0.43) * 0.035, -sway * 0.6);
    pose('leftUpperArm', 0.05, 0, -1.25 + breath * 0.012);
    pose('rightUpperArm', 0.05, 0, 1.25 - breath * 0.012);
    pose('leftLowerArm', 0, -0.12, -0.06);
    pose('rightLowerArm', 0, 0.12, 0.06);
    for (const side of ['left', 'right']) {
      const sign = side === 'left' ? -1 : 1;
      for (const finger of ['Index', 'Middle', 'Ring', 'Little']) {
        for (const joint of ['Proximal', 'Intermediate', 'Distal']) {
          pose(side + finger + joint, 0, 0, sign * (action === 'wave' ? 0.03 : 0.16));
        }
      }
    }
    let hipX = 0, hipY = -0.006, happy = 0, relaxed = 0, kiss = 0;
    if (action === 'dance') {
      const beat = age * profile.tempo / 60 * Math.PI * 2;
      const groove = Math.sin(beat / 2), bounce = (1 - Math.cos(beat * 2)) / 2;
      const reach = (1 - Math.cos(beat / 4)) / 2;
      hipX = groove * 0.035 * energy;
      hipY -= (0.018 + bounce * 0.026) * energy;
      pose('hips', 0, Math.sin(beat / 2) * 0.10 * energy, groove * 0.035);
      pose('spine', 0.025, -groove * 0.12 * energy, -groove * 0.09 * energy);
      pose('chest', Math.sin(beat - 0.3) * 0.035, -groove * 0.08, 0);
      pose('head', Math.sin(beat - 0.5) * 0.045, groove * 0.10, groove * 0.035);
      pose('leftUpperArm', -0.22 - reach * 0.2, -0.15, -0.95 + reach * 0.65 + groove * 0.16);
      pose('rightUpperArm', -0.22 - (1 - reach) * 0.2, 0.15, 0.95 - (1 - reach) * 0.65 + groove * 0.16);
      pose('leftLowerArm', -0.25, -0.65 - reach * 0.5, -0.18);
      pose('rightLowerArm', -0.25, 0.65 + (1 - reach) * 0.5, 0.18);
      pose('leftHand', Math.sin(beat / 2 - 0.4) * 0.12, 0, -0.12);
      pose('rightHand', Math.sin(beat / 2 + 0.4) * 0.12, 0, 0.12);
      happy = 0.65;
    } else if (action === 'wave') {
      pose('rightUpperArm', -0.15, 0, -0.35);
      pose('rightLowerArm', 0, 0, -1.05 + Math.sin(age * 9) * 0.20);
      pose('rightHand', 0, Math.sin(age * 9 - 0.35) * 0.18, Math.sin(age * 9) * 0.16);
      pose('head', 0, -0.08, -0.08); happy = 0.7;
    } else if (action === 'blow_kiss') {
      const release = smooth((age - 1.25) / 0.9);
      pose('rightUpperArm', -0.65, -0.25, 0.85 - release * 0.40);
      pose('rightLowerArm', -0.25, 1.85 - release * 1.45, 0.25);
      pose('rightHand', -0.1, -0.25, 0.1);
      pose('head', 0.06 - release * 0.1, -0.06, -0.06);
      kiss = (1 - release) * 0.65; relaxed = 0.45; happy = release * 0.6;
    } else if (action === 'nod') {
      pose('head', Math.sin(age * 7) * 0.16, 0, 0);
    } else if (action === 'shake_head') {
      pose('head', 0, Math.sin(age * 6) * 0.23, 0);
    } else if (action === 'laugh') {
      pose('chest', 0.06 + Math.sin(age * 13) * 0.035);
      pose('head', -0.10 + Math.sin(age * 13 - 0.4) * 0.035); happy = 0.9;
    } else if (action === 'think') {
      pose('head', 0.08, 0.16, 0.1);
      pose('rightUpperArm', -0.4, -0.2, 1.05);
      pose('rightLowerArm', -0.2, 1.9, 0.3); relaxed = 0.5;
    } else if (action === 'point') {
      pose('rightUpperArm', -0.7, 0.15, 0.45);
      pose('rightLowerArm', 0, 0.3, 0);
      for (const joint of ['Proximal', 'Intermediate', 'Distal']) pose('rightIndex' + joint);
    } else if (action === 'shrug') {
      pose('leftUpperArm', -0.12, 0, -0.95);
      pose('rightUpperArm', -0.12, 0, 0.95);
      pose('leftLowerArm', 0, -1.25, -0.45);
      pose('rightLowerArm', 0, 1.25, 0.45);
      pose('head', 0, 0, 0.12);
    } else if (action === 'smile') {
      happy = 0.85; pose('head', 0.03, 0.04, 0.07);
    }
    // Snapshot crossfades also work when an action is interrupted mid-gesture.
    const blend = smooth(blendAge / 0.45);
    for (const bone of Object.values(bones)) bone.node.quaternion.copy(bone.from).slerp(bone.target, blend);
    if (hips) {
      const height = Math.max(0.1, hips.position.y);
      hipTarget.copy(hips.position).add(hipOffset.set((flipped ? -hipX : hipX) * height, hipY * height, 0));
      hips.node.position.copy(hipFrom).lerp(hipTarget, blend);
    }
    plantFeet();
    reachFace(blend);
    if (time >= blinkAt && blinkAge < 0) blinkAge = 0;
    if (blinkAge >= 0) {
      blinkAge += dt;
      if (blinkAge >= 0.18) { blinkAge = -1; blinkAt = time + 2.5 + Math.random() * 3; }
    }
    const fade = 1 - smooth((emotionAge - 4) / 2);
    for (const name of Object.keys(expressionValues)) {
      let target = emotions.includes(name) && name === emotion ? intensity * fade : 0;
      if (name === 'happy') target = Math.max(target, happy);
      if (name === 'relaxed') target = Math.max(target, relaxed);
      if (name === 'ou') target = kiss;
      if (name === 'blink') target = blinkAge < 0 ? 0 : Math.sin(blinkAge / 0.18 * Math.PI);
      expressionValues[name] += (target - expressionValues[name]) * (1 - Math.exp(-dt * (name === 'blink' ? 45 : 9)));
      vrm.expressionManager?.setValue(name, expressionValues[name]);
    }
  }
  // Start in the relaxed pose, not a visible T-pose transition.
  update(0);
  return { play, update, setEmotion(name, value = 0.7) {
    emotion = emotions.includes(name) ? name : 'neutral';
    intensity = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.7;
    emotionAge = 0;
  } };
}
`;
