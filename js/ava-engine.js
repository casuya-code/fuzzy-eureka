/**
 * AvAEngine.js: stick-figure motion paths, impact FX and a 12-joint IK rig.
 * Pure JavaScript, no HTML or CSS. Works in the browser (window.AvAEngine)
 * and in Node (module.exports) for testing.
 */

/* 1. AvAMotionPaths: nine path solvers, each returns { x, y, isImpactVertex } */
const AvAMotionPaths = {
  dampedBounce(t, startX, startY, endX, floorY, bounces = 3, decay = 3.2) {
    const ct = Math.max(0, Math.min(1, t));
    const x = startX + (endX - startX) * ct;
    const height = floorY - startY;
    const rawCos = Math.cos((bounces + 0.5) * Math.PI * ct);
    const envelope = Math.exp(-decay * ct) * (1 - ct);
    const bounce = Math.abs(rawCos) * envelope;
    const isImpactVertex = ct > 0.04 && ct < 0.98 && Math.abs(rawCos) < 0.08;
    return { x, y: floorY - height * bounce, isImpactVertex };
  },

  parabolicArc(t, startX, startY, endX, endY, arcHeight = 200) {
    const ct = Math.max(0, Math.min(1, t));
    const x = startX + (endX - startX) * ct;
    const linearY = startY + (endY - startY) * ct;
    return { x, y: linearY - 4 * ct * (1 - ct) * arcHeight, isImpactVertex: ct > 0.96 };
  },

  anticipationSnap(t, startX, startY, endX, endY, pullback = 0.22) {
    const ct = Math.max(0, Math.min(1, t));
    const u = 1 - ct;
    const eased = 3 * u * u * ct * -pullback + 3 * u * ct * ct * 0.05 + ct * ct * ct;
    return {
      x: startX + (endX - startX) * eased,
      y: startY + (endY - startY) * eased,
      isImpactVertex: ct > 0.96
    };
  },

  overshootSettle(t, startX, startY, endX, endY, waves = 2.5) {
    const ct = Math.max(0, Math.min(1, t));
    let eased = 1;
    if (ct === 0) eased = 0;
    else if (ct < 1) eased = 1 - Math.exp(-6 * ct) * Math.cos(ct * waves * Math.PI * 2) * (1 - ct * 0.5);
    return {
      x: startX + (endX - startX) * eased,
      y: startY + (endY - startY) * eased,
      isImpactVertex: false
    };
  },

  sCurveWhip(t, startX, startY, endX, endY, amplitude = 75) {
    const ct = Math.max(0, Math.min(1, t));
    const dx = endX - startX, dy = endY - startY;
    const length = Math.hypot(dx, dy) || 1;
    const wave = Math.sin(ct * Math.PI * 2) * amplitude * Math.sin(ct * Math.PI);
    return {
      x: startX + dx * ct + (-dy / length) * wave,
      y: startY + dy * ct + (dx / length) * wave,
      isImpactVertex: false
    };
  },

  zigZagRicochet(t, startX, endX, topY, bottomY, rebounds = 3) {
    const ct = Math.max(0, Math.min(1, t));
    const x = startX + (endX - startX) * ct;
    const phase = ct * rebounds;
    const segment = Math.min(rebounds - 1, Math.floor(phase));
    const localT = phase - segment;
    const y = segment % 2 === 0
      ? bottomY - (bottomY - topY) * localT
      : topY + (bottomY - topY) * localT;
    return { x, y, isImpactVertex: ct > 0.03 && (localT < 0.06 || localT > 0.94) };
  },

  spiralVortex(t, centerX, centerY, startRadius = 190, endRadius = 0, turns = 3) {
    const ct = Math.max(0, Math.min(1, t));
    const radius = startRadius + (endRadius - startRadius) * ct;
    const angle = ct * turns * Math.PI * 2;
    return {
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius,
      rotation: angle,
      isImpactVertex: ct > 0.97 && endRadius === 0
    };
  },

  figureEightLoop(t, centerX, centerY, width = 260, height = 120) {
    const angle = Math.max(0, Math.min(1, t)) * Math.PI * 2;
    return {
      x: centerX + Math.sin(angle) * (width / 2),
      y: centerY + Math.sin(angle * 2) * (height / 2),
      isImpactVertex: false
    };
  },

  jitterVibration(t, startX, startY, endX, endY, amplitude = 18, frequency = 45) {
    const ct = Math.max(0, Math.min(1, t));
    const offset = Math.sin(ct * frequency * Math.PI) * amplitude * Math.sin(ct * Math.PI);
    return {
      x: startX + (endX - startX) * ct + offset * 0.35,
      y: startY + (endY - startY) * ct + offset,
      isImpactVertex: false
    };
  }
};

/* 2. AvAImpactFX: damped camera shake, shockwave rings and debris shards */
class AvAImpactFX {
  constructor() {
    this.shakeIntensity = 0;
    this.shakeDecay = 0.86;
    this.particles = [];
    this.shockwaves = [];
    this.cooldown = 0;
  }

  triggerImpact(x, y, power = 14, color = '#0f172a') {
    if (this.cooldown > 0) return;
    this.cooldown = 6;
    this.shakeIntensity = Math.min(28, this.shakeIntensity + power);
    this.shockwaves.push({ x, y, radius: 6, maxRadius: 36 + power * 2.5, alpha: 0.85, color });
    const count = Math.floor(10 + power * 0.8);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * (power * 0.75);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: 3 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.4,
        alpha: 1,
        decay: 0.025 + Math.random() * 0.02,
        color: i % 3 === 0 ? '#ef4444' : color
      });
    }
  }

  update() {
    if (this.cooldown > 0) this.cooldown--;
    this.shakeIntensity *= this.shakeDecay;
    if (this.shakeIntensity < 0.2) this.shakeIntensity = 0;
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * 0.22;
      sw.alpha -= 0.055;
      if (sw.alpha <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.35;
      p.rotation += p.vRot;
      p.alpha -= p.decay;
      if (p.alpha <= 0) this.particles.splice(i, 1);
    }
  }

  applyCameraShake(ctx) {
    if (this.shakeIntensity <= 0) return;
    ctx.translate((Math.random() - 0.5) * 2 * this.shakeIntensity,
                  (Math.random() - 0.5) * 2 * this.shakeIntensity);
  }

  render(ctx) {
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.size, -p.size * 0.6);
      ctx.lineTo(p.size, 0);
      ctx.lineTo(-p.size * 0.4, p.size * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

/* 3. AvAStickmanRig: 12 joints, 2-bone IK, auto-poses, limb drag, smears */
class AvAStickmanRig {
  constructor(x = 200, y = 270, options = {}) {
    this.scale = options.scale || 1.0;
    this.color = options.color || '#0f172a';
    this.strokeWidth = (options.strokeWidth || 6) * this.scale;
    this.smearThreshold = options.smearThreshold || 13;
    const s = this.scale;
    this.L = {
      lowerSpine: 28 * s, upperSpine: 26 * s, neckHead: 20 * s,
      upperArm: 24 * s, forearm: 24 * s, thigh: 28 * s, shin: 28 * s
    };
    this.joints = {};
    this.facing = 1;
    this.reset(x, y);
  }

  reset(x, y) {
    const s = this.scale;
    this.prevHip = { x, y };
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.history = [];
    this.joints = {
      hip:    { x, y },
      torso:  { x, y: y - 28 * s },
      neck:   { x, y: y - 54 * s },
      head:   { x, y: y - 74 * s },
      lElbow: { x: x - 18 * s, y: y - 34 * s },
      lHand:  { x: x - 26 * s, y: y - 12 * s },
      rElbow: { x: x + 18 * s, y: y - 34 * s },
      rHand:  { x: x + 26 * s, y: y - 12 * s },
      lKnee:  { x: x - 14 * s, y: y + 26 * s },
      lFoot:  { x: x - 18 * s, y: y + 54 * s },
      rKnee:  { x: x + 14 * s, y: y + 26 * s },
      rFoot:  { x: x + 18 * s, y: y + 54 * s }
    };
  }

  /** Analytical 2-bone IK (law of cosines). Returns the middle joint and the end joint. */
  solveTwoBoneIK(root, target, len1, len2, bendDir = 1) {
    const dx = target.x - root.x, dy = target.y - root.y;
    const rawDist = Math.hypot(dx, dy);
    const maxReach = (len1 + len2) * 0.995;
    const minReach = Math.abs(len1 - len2) + 0.01;
    const dist = Math.max(minReach, Math.min(maxReach, rawDist || 0.001));
    const cosAngle = (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist);
    const angle = Math.acos(Math.max(-1, Math.min(1, cosAngle)));
    const jointAngle = Math.atan2(dy, dx) + angle * bendDir;
    const k = rawDist || 1;
    return {
      mid: { x: root.x + Math.cos(jointAngle) * len1, y: root.y + Math.sin(jointAngle) * len1 },
      end: { x: root.x + (dx / k) * dist, y: root.y + (dy / k) * dist }
    };
  }

  _constrainBone(parent, child, length) {
    const dx = child.x - parent.x, dy = child.y - parent.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    child.x = parent.x + (dx / dist) * length;
    child.y = parent.y + (dy / dist) * length;
  }

  /**
   * @param {{x:number,y:number,isImpactVertex?:boolean}} targetPos hip position
   * @param {{presetKey?:string,t?:number}} context
   */
  update(targetPos, context = {}) {
    const s = this.scale, j = this.joints;
    const { presetKey = '', t = 0 } = context;

    this.vx = targetPos.x - this.prevHip.x;
    this.vy = targetPos.y - this.prevHip.y;
    this.speed = Math.hypot(this.vx, this.vy);
    this.prevHip = { x: targetPos.x, y: targetPos.y };
    if (Math.abs(this.vx) > 0.1) this.facing = this.vx > 0 ? 1 : -1; // keep last facing when still
    const facing = this.facing;

    j.hip.x = targetPos.x;
    j.hip.y = targetPos.y;

    let spineAngle = Math.max(-0.55, Math.min(0.55, this.vx * 0.035));
    let lHandTarget = { x: j.hip.x - 24 * s, y: j.hip.y - 10 * s };
    let rHandTarget = { x: j.hip.x + 24 * s, y: j.hip.y - 10 * s };
    let lFootTarget = { x: j.hip.x - 16 * s, y: j.hip.y + 54 * s };
    let rFootTarget = { x: j.hip.x + 16 * s, y: j.hip.y + 54 * s };
    let useIK = false;

    if ((presetKey === 'parabolicArc' && t > 0.18 && t < 0.82) || presetKey === 'spiralVortex') {
      // Tucked somersault
      useIK = true;
      const spin = presetKey === 'spiralVortex'
        ? t * Math.PI * 6
        : ((t - 0.18) / 0.64) * Math.PI * 2 * facing;
      spineAngle = spin;
      const sinS = Math.sin(spin), cosS = Math.cos(spin);
      const rot = (ox, oy) => ({ x: j.hip.x + ox * cosS - oy * sinS, y: j.hip.y + ox * sinS + oy * cosS });
      lHandTarget = rot(14 * s * facing, -16 * s);
      rHandTarget = rot(18 * s * facing, -10 * s);
      lFootTarget = rot(16 * s * facing, 14 * s);
      rFootTarget = rot(20 * s * facing, 8 * s);
    } else if ((presetKey === 'anticipationSnap' && t > 0.32) || presetKey === 'zigZagRicochet') {
      // Flying kick
      useIK = true;
      spineAngle = -0.45 * facing;
      lHandTarget = { x: j.hip.x - 32 * s * facing, y: j.hip.y - 44 * s };
      rHandTarget = { x: j.hip.x + 28 * s * facing, y: j.hip.y - 36 * s };
      rFootTarget = { x: j.hip.x + 52 * s * facing, y: j.hip.y + 6 * s };
      lFootTarget = { x: j.hip.x - 14 * s * facing, y: j.hip.y + 32 * s };
    } else if (targetPos.isImpactVertex ||
               ((presetKey === 'dampedBounce' || presetKey === 'parabolicArc') && t >= 0.85)) {
      // Landing crouch
      useIK = true;
      j.hip.y += 18 * s;
      spineAngle = 0.35 * facing;
      lHandTarget = { x: j.hip.x - 28 * s, y: j.hip.y + 12 * s };
      rHandTarget = { x: j.hip.x + 30 * s, y: j.hip.y + 8 * s };
      lFootTarget = { x: j.hip.x - 24 * s, y: j.hip.y + 36 * s };
      rFootTarget = { x: j.hip.x + 24 * s, y: j.hip.y + 36 * s };
    } else if (presetKey === 'figureEightLoop' || presetKey === 'jitterVibration') {
      // Hovering guard
      useIK = true;
      spineAngle = 0.12 * facing;
      lHandTarget = { x: j.hip.x + 18 * s * facing, y: j.hip.y - 46 * s };
      rHandTarget = { x: j.hip.x + 32 * s * facing, y: j.hip.y - 38 * s };
      lFootTarget = { x: j.hip.x - 18 * s, y: j.hip.y + 46 * s };
      rFootTarget = { x: j.hip.x + 12 * s, y: j.hip.y + 38 * s };
    }

    // Spine and head
    const upX = Math.sin(spineAngle), upY = -Math.cos(spineAngle);
    const targetTorso = { x: j.hip.x + upX * this.L.lowerSpine, y: j.hip.y + upY * this.L.lowerSpine };
    const targetNeck = { x: targetTorso.x + upX * this.L.upperSpine, y: targetTorso.y + upY * this.L.upperSpine };
    const targetHead = { x: targetNeck.x + upX * this.L.neckHead, y: targetNeck.y + upY * this.L.neckHead };
    j.torso.x += (targetTorso.x - j.torso.x) * 0.65;
    j.torso.y += (targetTorso.y - j.torso.y) * 0.65;
    this._constrainBone(j.hip, j.torso, this.L.lowerSpine);
    j.neck.x += (targetNeck.x - j.neck.x) * 0.65;
    j.neck.y += (targetNeck.y - j.neck.y) * 0.65;
    this._constrainBone(j.torso, j.neck, this.L.upperSpine);
    j.head.x += (targetHead.x - j.head.x) * 0.65;
    j.head.y += (targetHead.y - j.head.y) * 0.65;
    this._constrainBone(j.neck, j.head, this.L.neckHead);

    // Limbs: IK blended with velocity drag
    const dragX = -this.vx * 0.95, dragY = -this.vy * 0.85;
    if (useIK) {
      const ik = (root, tgt, a, b, dir, d) =>
        this.solveTwoBoneIK(root, { x: tgt.x + dragX * d, y: tgt.y + dragY * d }, a, b, dir);
      const lArm = ik(j.neck, lHandTarget, this.L.upperArm, this.L.forearm, -facing, 0.4);
      const rArm = ik(j.neck, rHandTarget, this.L.upperArm, this.L.forearm, -facing, 0.4);
      const lLeg = ik(j.hip, lFootTarget, this.L.thigh, this.L.shin, facing, 0.45);
      const rLeg = ik(j.hip, rFootTarget, this.L.thigh, this.L.shin, facing, 0.45);
      const blend = 0.48;
      for (const [joint, goal] of [
        [j.lElbow, lArm.mid], [j.lHand, lArm.end],
        [j.rElbow, rArm.mid], [j.rHand, rArm.end],
        [j.lKnee, lLeg.mid], [j.lFoot, lLeg.end],
        [j.rKnee, rLeg.mid], [j.rFoot, rLeg.end]
      ]) {
        joint.x += (goal.x - joint.x) * blend;
        joint.y += (goal.y - joint.y) * blend;
      }
    } else {
      const follow = (joint, gx, gy, k) => {
        joint.x += (gx - joint.x) * k;
        joint.y += (gy - joint.y) * k;
      };
      follow(j.lElbow, j.neck.x - 16 * s + dragX * 0.8, j.neck.y + 18 * s + dragY * 0.8, 0.35);
      follow(j.rElbow, j.neck.x + 16 * s + dragX * 0.8, j.neck.y + 18 * s + dragY * 0.8, 0.35);
      follow(j.lHand, j.lElbow.x - 10 * s + dragX * 1.2, j.lElbow.y + 20 * s + dragY * 1.2, 0.28);
      follow(j.rHand, j.rElbow.x + 10 * s + dragX * 1.2, j.rElbow.y + 20 * s + dragY * 1.2, 0.28);
      follow(j.lKnee, j.hip.x - 14 * s + dragX * 0.7, j.hip.y + 26 * s + dragY * 0.7, 0.35);
      follow(j.rKnee, j.hip.x + 14 * s + dragX * 0.7, j.hip.y + 26 * s + dragY * 0.7, 0.35);
      follow(j.lFoot, j.lKnee.x - 6 * s + dragX * 1.1, j.lKnee.y + 28 * s + dragY * 1.1, 0.28);
      follow(j.rFoot, j.rKnee.x + 6 * s + dragX * 1.1, j.rKnee.y + 28 * s + dragY * 1.1, 0.28);
    }

    // Keep every bone at its true length
    this._constrainBone(j.neck, j.lElbow, this.L.upperArm);
    this._constrainBone(j.lElbow, j.lHand, this.L.forearm);
    this._constrainBone(j.neck, j.rElbow, this.L.upperArm);
    this._constrainBone(j.rElbow, j.rHand, this.L.forearm);
    this._constrainBone(j.hip, j.lKnee, this.L.thigh);
    this._constrainBone(j.lKnee, j.lFoot, this.L.shin);
    this._constrainBone(j.hip, j.rKnee, this.L.thigh);
    this._constrainBone(j.rKnee, j.rFoot, this.L.shin);

    const snapshot = {};
    for (const key in j) snapshot[key] = { x: j[key].x, y: j[key].y };
    this.history.push({ joints: snapshot, speed: this.speed });
    if (this.history.length > 5) this.history.shift();
  }

  _drawPose(ctx, j, alpha = 1.0, extraWidth = 0) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = this.color;
    ctx.fillStyle = this.color;
    ctx.lineWidth = this.strokeWidth + extraWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const seg = (a, b) => {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };
    seg(j.hip, j.torso); seg(j.torso, j.neck);
    seg(j.neck, j.lElbow); seg(j.lElbow, j.lHand);
    seg(j.neck, j.rElbow); seg(j.rElbow, j.rHand);
    seg(j.hip, j.lKnee); seg(j.lKnee, j.lFoot);
    seg(j.hip, j.rKnee); seg(j.rKnee, j.rFoot);
    ctx.beginPath();
    ctx.arc(j.head.x, j.head.y, 13 * this.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  render(ctx) {
    if (this.speed >= this.smearThreshold && this.history.length >= 2) {
      for (let i = 0; i < this.history.length - 1; i++) {
        const ratio = (i + 1) / this.history.length;
        this._drawPose(ctx, this.history[i].joints, ratio * 0.28, ratio * 3);
      }
      const prev = this.history[this.history.length - 2].joints;
      const curr = this.joints;
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = this.color;
      ctx.lineWidth = this.strokeWidth * 2.4;
      ctx.lineCap = 'round';
      ['head', 'neck', 'hip', 'lHand', 'rHand', 'lFoot', 'rFoot'].forEach((k) => {
        ctx.beginPath();
        ctx.moveTo(prev[k].x, prev[k].y);
        ctx.lineTo(curr[k].x, curr[k].y);
        ctx.stroke();
      });
      ctx.restore();
    }
    this._drawPose(ctx, this.joints, 1.0, 0);
  }
}

/* 4. AvADirectorCoach: non-destructive guidance overlay and action verification */
class AvADirectorCoach {
  constructor() {
    this.steps = [];
    this.currentStepIndex = 0;
    this.enabled = true;
    this.confirmationUntil = 0;
    this.confirmationTarget = null;
  }

  loadPlan(stepsArray) {
    if (!Array.isArray(stepsArray)) throw new TypeError('Director plan steps must be an array.');
    stepsArray.forEach((step) => {
      step.skipped = false;
      step.completed = false;
    });
    this.steps = stepsArray;
    this.currentStepIndex = 0;
    this.confirmationUntil = 0;
    this.confirmationTarget = null;
  }

  get currentStep() {
    return this.steps[this.currentStepIndex] || null;
  }

  skipStep() {
    const step = this.currentStep;
    if (!step) return false;
    step.skipped = true;
    this.currentStepIndex++;
    return true;
  }

  prevStep() {
    if (this.currentStepIndex <= 0) return false;
    this.currentStepIndex--;
    const step = this.currentStep;
    if (step) { step.completed = false; step.skipped = false; }
    this.confirmationUntil = 0;
    this.confirmationTarget = null;
    return true;
  }

  restart() {
    if (!this.steps.length) return false;
    this.steps.forEach((step) => { step.completed = false; step.skipped = false; });
    this.currentStepIndex = 0;
    this.confirmationUntil = 0;
    this.confirmationTarget = null;
    return true;
  }

  verifyUserAction({ type, x, y, tool, pose, motion, time } = {}) {
    const step = this.currentStep;
    if (!step || type !== 'canvas-click') return { matched: false, reason: 'No guided canvas click.' };
    if (step.requiredTool && tool !== step.requiredTool) return { matched: false, reason: 'Select the required tool.' };
    if (step.requiredPose && pose !== step.requiredPose) return { matched: false, reason: 'Select the required pose.' };
    if (step.requiredMotion && motion !== step.requiredMotion) return { matched: false, reason: 'Select the required motion.' };
    if (!Number.isFinite(time) || Math.abs(time - step.atTime) > 0.25) return { matched: false, reason: 'Move the playhead to the instructed time.' };
    const target = step.target;
    const tolerance = Number.isFinite(step.tolerance) ? step.tolerance : 36;
    if (!target || !Number.isFinite(x) || !Number.isFinite(y) ||
        Math.hypot(x - target.x, y - target.y) > tolerance) {
      return { matched: false, reason: 'Click closer to the target.' };
    }
    this.confirmationTarget = { x: target.x, y: target.y };
    this.confirmationUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 500;
    step.completed = true;
    this.currentStepIndex++;
    return { matched: true, step };
  }

  _pathPoint(step, t) {
    const from = step.from || step.target;
    const to = step.target;
    const paths = AvAMotionPaths;
    const motion = step.requiredMotion || 'parabolicArc';
    const dx = to.x - from.x, dy = to.y - from.y;
    switch (motion) {
      case 'dampedBounce': return paths.dampedBounce(t, from.x, from.y, to.x, to.y, 3, 3.2);
      case 'parabolicArc': return paths.parabolicArc(t, from.x, from.y, to.x, to.y, Math.max(60, Math.abs(dx) * 0.3));
      case 'anticipationSnap': return paths.anticipationSnap(t, from.x, from.y, to.x, to.y);
      case 'overshootSettle': return paths.overshootSettle(t, from.x, from.y, to.x, to.y);
      case 'sCurveWhip': return paths.sCurveWhip(t, from.x, from.y, to.x, to.y);
      case 'zigZagRicochet': {
        const top = Math.min(from.y, to.y), bottom = Math.max(from.y, to.y);
        const point = paths.zigZagRicochet(t, from.x, to.x, top, bottom, 3);
        return { ...point, y: from.y < to.y ? top + bottom - point.y : point.y };
      }
      case 'spiralVortex': {
        const angle = Math.atan2(dy, dx);
        const point = paths.spiralVortex(t, 0, 0, Math.hypot(dx, dy), 0, 3);
        return { x: to.x + point.x * Math.cos(angle) - point.y * Math.sin(angle),
          y: to.y + point.x * Math.sin(angle) + point.y * Math.cos(angle), isImpactVertex: point.isImpactVertex };
      }
      case 'figureEightLoop': return paths.figureEightLoop(t, to.x, to.y, Math.max(80, Math.abs(dx) * 0.7), Math.max(60, Math.abs(dy) * 0.7));
      case 'jitterVibration': return paths.jitterVibration(t, from.x, from.y, to.x, to.y);
      default: return paths.parabolicArc(t, from.x, from.y, to.x, to.y, Math.max(60, Math.abs(dx) * 0.3));
    }
  }

  _drawGhostPose(ctx, x, y, preset) {
    const s = 0.72;
    const pose = preset || 'neutral';
    const joints = {
      hip: { x, y }, torso: { x, y: y - 28 * s }, neck: { x, y: y - 52 * s },
      head: { x, y: y - 72 * s }, lElbow: { x: x - 22 * s, y: y - 34 * s },
      lHand: { x: x - 28 * s, y: y - 10 * s }, rElbow: { x: x + 22 * s, y: y - 34 * s },
      rHand: { x: x + 28 * s, y: y - 10 * s }, lKnee: { x: x - 15 * s, y: y + 28 * s },
      lFoot: { x: x - 18 * s, y: y + 56 * s }, rKnee: { x: x + 15 * s, y: y + 28 * s },
      rFoot: { x: x + 18 * s, y: y + 56 * s }
    };
    if (pose === 'tuckedFlip') {
      joints.torso.y = y - 15 * s; joints.neck.y = y + 3 * s; joints.head.y = y + 20 * s;
      joints.lHand = { x: x - 12 * s, y: y - 12 * s }; joints.rHand = { x: x + 12 * s, y: y - 12 * s };
      joints.lFoot = { x: x - 14 * s, y: y + 12 * s }; joints.rFoot = { x: x + 14 * s, y: y + 12 * s };
      joints.lElbow = { x: x - 15 * s, y: y - 22 * s }; joints.rElbow = { x: x + 15 * s, y: y - 22 * s };
      joints.lKnee = { x: x - 10 * s, y: y + 2 * s }; joints.rKnee = { x: x + 10 * s, y: y + 2 * s };
    } else if (pose === 'flyingKick') {
      joints.torso.x -= 8 * s; joints.neck.x -= 12 * s; joints.head.x -= 14 * s;
      joints.rKnee = { x: x + 32 * s, y: y + 4 * s }; joints.rFoot = { x: x + 68 * s, y: y - 2 * s };
      joints.lHand = { x: x - 45 * s, y: y - 38 * s }; joints.rHand = { x: x + 30 * s, y: y - 34 * s };
    } else if (pose === 'landingCrouch') {
      joints.torso.y = y - 18 * s; joints.neck.y = y - 33 * s; joints.head.y = y - 49 * s;
      joints.lKnee = { x: x - 20 * s, y: y + 20 * s }; joints.rKnee = { x: x + 20 * s, y: y + 20 * s };
      joints.lFoot.y = y + 40 * s; joints.rFoot.y = y + 40 * s;
    } else if (pose === 'hoverGuard') {
      joints.lHand = { x: x - 18 * s, y: y - 52 * s }; joints.rHand = { x: x + 26 * s, y: y - 44 * s };
      joints.lElbow = { x: x - 26 * s, y: y - 36 * s }; joints.rElbow = { x: x + 26 * s, y: y - 30 * s };
      joints.lFoot.y -= 9 * s; joints.rFoot.y -= 9 * s;
    }
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#d8e6f3';
    ctx.fillStyle = '#d8e6f3';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const segments = [['hip', 'torso'], ['torso', 'neck'], ['neck', 'lElbow'], ['lElbow', 'lHand'],
      ['neck', 'rElbow'], ['rElbow', 'rHand'], ['hip', 'lKnee'], ['lKnee', 'lFoot'],
      ['hip', 'rKnee'], ['rKnee', 'rFoot']];
    for (const [a, b] of segments) {
      ctx.beginPath(); ctx.moveTo(joints[a].x, joints[a].y); ctx.lineTo(joints[b].x, joints[b].y); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(joints.head.x, joints.head.y, 9 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  renderGuideOverlay(ctx) {
    if (!this.enabled || !ctx) return;
    if (!this.currentStep) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now < this.confirmationUntil && this.confirmationTarget) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, (this.confirmationUntil - now) / 500);
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(this.confirmationTarget.x, this.confirmationTarget.y, 24 + (500 - (this.confirmationUntil - now)) * 0.08, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }
    const step = this.currentStep;
    const target = step.target;
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const pulse = 0.5 + 0.5 * Math.sin(now / 220);
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    const first = this._pathPoint(step, 0);
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i <= 48; i++) {
      const point = this._pathPoint(step, i / 48);
      ctx.lineTo(point.x, point.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    this._drawGhostPose(ctx, target.x, target.y, step.requiredPose);
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#ff4d5a';
    ctx.lineWidth = 2;
    const radius = 15 + pulse * 8;
    ctx.beginPath(); ctx.arc(target.x, target.y, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(target.x - 26, target.y); ctx.lineTo(target.x - 10, target.y);
    ctx.moveTo(target.x + 10, target.y); ctx.lineTo(target.x + 26, target.y);
    ctx.moveTo(target.x, target.y - 26); ctx.lineTo(target.x, target.y - 10);
    ctx.moveTo(target.x, target.y + 10); ctx.lineTo(target.x, target.y + 26);
    ctx.stroke();
    ctx.globalAlpha = 1;
    const label = `STEP ${this.currentStepIndex + 1}: ${step.shortHint || step.instruction || 'Place target'}`;
    ctx.font = 'bold 13px system-ui, sans-serif';
    const labelWidth = Math.min(ctx.canvas.width - 16, ctx.measureText(label).width + 20);
    const labelX = Math.max(8, Math.min(ctx.canvas.width - labelWidth - 8, target.x - labelWidth / 2));
    const labelY = Math.max(24, target.y - radius - 18);
    ctx.fillStyle = 'rgba(20, 25, 32, 0.9)';
    ctx.fillRect(labelX, labelY - 16, labelWidth, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, labelX + 10, labelY);
    ctx.restore();
    if (now < this.confirmationUntil && this.confirmationTarget) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (this.confirmationUntil - now) / 500);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(this.confirmationTarget.x, this.confirmationTarget.y, 24 + (500 - (this.confirmationUntil - now)) * 0.08, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
}

/* 4. Runner: wires the paths, rig and FX together on a canvas */
function startAvAFullEngine(canvas, initialPreset = 'zigZagRicochet') {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const stickman = new AvAStickmanRig(w * 0.2, h * 0.5, { scale: 1.0, color: '#0f172a', smearThreshold: 12 });
  const impactFX = new AvAImpactFX();
  const P = AvAMotionPaths;
  const paths = {
    dampedBounce:     (t) => P.dampedBounce(t, w * 0.15, h * 0.22, w * 0.85, h * 0.78, 3, 3.2),
    parabolicArc:     (t) => P.parabolicArc(t, w * 0.15, h * 0.75, w * 0.85, h * 0.75, h * 0.42),
    anticipationSnap: (t) => P.anticipationSnap(t, w * 0.28, h * 0.55, w * 0.85, h * 0.55, 0.25),
    overshootSettle:  (t) => P.overshootSettle(t, w * 0.15, h * 0.55, w * 0.78, h * 0.55, 2.5),
    sCurveWhip:       (t) => P.sCurveWhip(t, w * 0.15, h * 0.55, w * 0.85, h * 0.55, h * 0.18),
    zigZagRicochet:   (t) => P.zigZagRicochet(t, w * 0.15, w * 0.85, h * 0.22, h * 0.78, 3),
    spiralVortex:     (t) => P.spiralVortex(t, w * 0.5, h * 0.5, Math.min(w, h) * 0.34, 0, 3),
    figureEightLoop:  (t) => P.figureEightLoop(t, w * 0.5, h * 0.5, w * 0.4, h * 0.28),
    jitterVibration:  (t) => P.jitterVibration(t, w * 0.18, h * 0.55, w * 0.82, h * 0.55, 18, 48)
  };

  let activeKey = paths[initialPreset] ? initialPreset : 'zigZagRicochet';
  let startTime = performance.now();
  let lastCycle = -1;
  let wasImpact = false;
  let rafId = null;

  function loop(now) {
    const duration = 1.5, pause = 0.45, total = duration + pause;
    const elapsed = Math.max(0, (now - startTime) / 1000);
    const cycleIndex = Math.floor(elapsed / total);
    const t = Math.min(1, (elapsed % total) / duration);
    const evaluate = paths[activeKey];

    if (cycleIndex !== lastCycle) {
      lastCycle = cycleIndex;
      const startPt = evaluate(0);
      stickman.reset(startPt.x, startPt.y);
      wasImpact = false;
    }

    const pos = evaluate(t);
    stickman.update(pos, { presetKey: activeKey, t });

    // Fire the impact once when contact begins, not on every frame of the end pause
    if (pos.isImpactVertex && !wasImpact) impactFX.triggerImpact(pos.x, pos.y, 16, '#0f172a');
    wasImpact = pos.isImpactVertex;
    impactFX.update();

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    impactFX.applyCameraShake(ctx);

    ctx.save();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const pt = evaluate(i / 120);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();

    stickman.render(ctx);
    impactFX.render(ctx);
    ctx.restore();
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  return {
    setPreset(newKey) {
      if (!paths[newKey]) return;
      activeKey = newKey;
      startTime = performance.now();
      lastCycle = -1;
    },
    triggerManualImpact(x, y, power = 18) { impactFX.triggerImpact(x, y, power); },
    stop() { if (rafId) cancelAnimationFrame(rafId); }
  };
}

const AvAEngine = { AvAMotionPaths, AvAImpactFX, AvAStickmanRig, AvADirectorCoach, startAvAFullEngine };
if (typeof module !== 'undefined' && module.exports) module.exports = AvAEngine;
if (typeof window !== 'undefined') { window.AvAEngine = AvAEngine; window.AvAMotionPaths = AvAEngine.AvAMotionPaths; window.AvADirectorCoach = AvAEngine.AvADirectorCoach; }
