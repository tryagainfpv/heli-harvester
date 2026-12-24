/**
 * Heli-Harvest — Realistic AI Helicopter Pilot (`window.AiHeliPilot`)
 *
 * Upgraded v2:
 * - Flies safely ABOVE orchard & perimeter trees (altitude staggered per slotIdx)
 * - Helicopter-to-helicopter 3D separation avoidance (never collides with player or sibling AIs)
 * - Building obstacle repulsion + anti-stuck watchdog
 * - Synced harvest tree claiming & real tree harvesting + tight flare-swing trailer bullseyes
 * - Fast RTB helipad landing (`landedForEnd`)
 * - Exact Cow Darts -Z corridor (`PAD_POS -> COW_PEN_POS -> NFZ_FRONT_Z -> TARGET_CENTER`)
 * - Synced Tree Thief target tracking + active mid-air stealing
 * - Course gate-lookahead & fast banked cornering for Time Trial & Race
 * - Clean Musical Helipads start-pad spawn & skids-down pad lock
 */
(function () {
  'use strict';

  const ROPE_LEN = 12.2;
  const GRAVITY = 19.6;

  const AI_CALLSIGNS = [
    'AI · Maverick',
    'AI · Pinehawk',
    'AI · Timberwolf',
    'AI · Cascade',
    'AI · Chinook',
    'AI · Ridgeway'
  ];

  const AI_FLEET_POOL = [
    { heliId: 'r22', heliName: 'Robin', liveryId: 'alpine_tour', liveryUrl: 'assets/liveries/r22_alpine_tour.glb' },
    { heliId: 'bluejay', heliName: 'Blue Jay', liveryId: 'bluejay_classic', liveryUrl: 'assets/liveries/bluejay_bluejay_classic.glb?v=2' },
    { heliId: 'md500', heliName: 'Sparrow', liveryId: 'blueprint', liveryUrl: 'assets/liveries/sparrow_blueprint.glb?v=21' },
    { heliId: 'littlebird', heliName: 'Peregrine', liveryId: 'dazzle_maritime', liveryUrl: 'assets/liveries/peregrine_dazzle_maritime.glb?v=2' },
    { heliId: 'phoenix', heliName: 'Phoenix', liveryId: 'royal_emerald', liveryUrl: 'assets/liveries/phoenix_royal_emerald.glb?v=2' },
    { heliId: 'uh60', heliName: 'Raven', liveryId: 'timber_ridge', liveryUrl: 'assets/liveries/raven_timber_ridge.glb' },
    { heliId: 'gull', heliName: 'Gull', liveryId: 'origami_prism', liveryUrl: 'assets/liveries/gull_origami_prism.glb?v=2' },
    { heliId: 'spark', heliName: 'Spark', liveryId: 'volt_yellow', liveryUrl: 'assets/liveries/spark_volt_yellow.glb' },
    { heliId: 'panther', heliName: 'Panther', liveryId: 'backcountry', liveryUrl: 'assets/liveries/panther_backcountry.glb' },
    { heliId: 'albatross', heliName: 'Albatross', liveryId: 'alpine_moonrise', liveryUrl: 'assets/liveries/albatross_alpine_moonrise.glb' },
    { heliId: 'paladin', heliName: 'Paladin', liveryId: 'copper_forge', liveryUrl: 'assets/liveries/paladin_copper_forge.glb?v=21' }
  ];

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  class AiHeliPilot {
    constructor(opts = {}) {
      this.id = opts.id || ('ai_' + Math.random().toString(36).slice(2, 7));
      this.name = opts.name || AI_CALLSIGNS[0];
      this.slotIdx = opts.slotIdx || 1;
      this.mode = opts.mode || 'normal';
      this.skill = opts.skill !== undefined ? opts.skill : (0.86 + Math.random() * 0.24);
      // Seeded per-pilot human personality profile (distinct flight feel, reaction time, steadiness & aggression!)
      this.personality = {
        aggression: 0.80 + Math.random() * 0.38,     // 0.80..1.18 (cruise speed, bank angle, flare intensity)
        steadiness: 0.68 + Math.random() * 0.30,     // 0.68..0.98 (hover micro-sway, drop precision)
        reactionTime: 0.20 + Math.random() * 0.45,   // 0.20..0.65s (human reaction/decision pause)
        smoothness: 0.80 + Math.random() * 0.30,     // 0.80..1.10 (attitude spring omega/zeta)
        swayPhase: Math.random() * Math.PI * 2,
        towerSkill: 0.78 + Math.random() * 0.28      // 0.78..1.06 (Tower Stack patience & precision)
      };
      this._humanTime = Math.random() * 100;

      // Stagger cruise altitude per slot so sibling AI pilots naturally fly in separate vertical lanes!
      this.cruiseAgl = this.mode === 'title_demo'
        ? (26.0 + (this.slotIdx % 4) * 10.0)
        : (28.0 + (this.slotIdx % 4) * 5.5);

      this.homePadPos = (opts.startPos ? opts.startPos.clone() : new THREE.Vector3(-24, 3.0, 14));
      this.position = this.homePadPos.clone();
      this.velocity = new THREE.Vector3();
      this.yaw = opts.startYaw || 0;
      this.pitch = 0;
      this.roll = 0;
      this.pitchRate = 0;
      this.rollRate = 0;
      this._filtAx = 0;
      this._filtAz = 0;
      this._filtYawRate = 0;
      this.quaternion = new THREE.Quaternion();
      this.euler = new THREE.Euler(0, this.yaw, 0, 'YXZ');
      this.collective = 0.55;
      this.rotorRpm = opts.startAirborne ? 1.0 : 0.25;

      // Pendulum long-line state (smooth payout/retraction instead of instant teleport)
      this.ropeLowered = Boolean(opts.startAirborne);
      this.currentRopeLen = opts.startAirborne ? ROPE_LEN : 1.4;
      this.carriedCount = 0;
      this.hookPos = this.position.clone().add(new THREE.Vector3(0, -this.currentRopeLen, 0));
      this.hookVel = new THREE.Vector3();

      // Mission state machine
      this.state = opts.startAirborne ? 'FLY_TO_TREE' : 'TAKEOFF';
      this.stateTimer = 0;
      this.targetPos = new THREE.Vector3(140, 26, 0);
      this.targetTree = null;
      this.dropCooldown = 0;
      this.stealCooldown = 0;
      this.orbitAngle = opts.phase || (this.slotIdx * 1.65 + Math.random() * 0.6);

      // Anti-stuck watchdog
      this._lastProgPos = this.position.clone();
      this._stuckTimer = 0;
      this.unstuckCount = 0;

      // Mode-specific tracking
      this.courseGateIdx = 0;
      this.lapsCompleted = 0;
      this.finishedRace = false;
      this.ttRunStartMs = 0;
      this.ttActiveRun = false;
      this.hasWater = false;
      this.claimedPadIdx = -1;
      this.targetPadIdx = -1;
      this.landedOnPad = false;
      this.landedForEnd = false;
      this.lastMpadsRound = -1;
      this.mpadsLastPhase = '';
      this.mpadsReactionTimer = 0;
      this.mpadsHoldTimer = 0;
      this.cdTurnStage = 'idle';
      this.cdLastTurnIdx = -1;
      this.supplyCrateRef = null;
      this.towerStage = 'pickup';
      this.towerHeight = 0;
      this._towerReqHold = 0;
      this._courseAimOffX = 0;
      this._courseAimOffY = 0;
      this._courseAimOffZ = 0;
      this._courseLastGateAim = -1;

      // Callbacks
      this.onClaimTarget = opts.onClaimTarget || null;
      this.onPickupTree = opts.onPickupTree || null;
      this.onDropTree = opts.onDropTree || null;
      this.onDouseFire = opts.onDouseFire || null;
      this.onClaimPad = opts.onClaimPad || null;
      this.onLandedRtb = opts.onLandedRtb || null;
      this.onRaceProgress = opts.onRaceProgress || null;
      this.onTimeTrialFinish = opts.onTimeTrialFinish || null;
      this.onCowDartsPickup = opts.onCowDartsPickup || null;
      this.onCowDartsLaunch = opts.onCowDartsLaunch || null;
      this.onTreeThiefGrab = opts.onTreeThiefGrab || null;
      this.onTreeThiefScore = opts.onTreeThiefScore || null;
      this.onSupplyDeliver = opts.onSupplyDeliver || null;
      this.onTowerDrop = opts.onTowerDrop || null;
      this.onCropDustFieldDone = opts.onCropDustFieldDone || null;
      this.onDustDevilDone = opts.onDustDevilDone || null;
      this.isSpraying = false;
      this._cropTargetFieldIdx = -1;
      this._cropPassIdx = 0;
      this._cropPassDir = 1;

      this._tmpVec = new THREE.Vector3();
    }

    _getGroundY(x, z, world) {
      if (this.mode === 'cow_darts') return 0;
      if (window.WorldModule && typeof window.WorldModule.getTerrainHeight === 'function') {
        return window.WorldModule.getTerrainHeight(x, z);
      }
      if (world && typeof world.getTerrainHeight === 'function') {
        return world.getTerrainHeight(x, z);
      }
      return 0;
    }

    _pickOrchardTarget(world, claimedTargets) {
      const treeList = world && (Array.isArray(world.trees) ? world.trees : world.orchardTrees);
      if (treeList && treeList.length > 0) {
        const claimedIds = new Set();
        if (claimedTargets && typeof claimedTargets.entries === 'function') {
          for (const [pid, tid] of claimedTargets.entries()) {
            if (pid !== this.id && tid !== null && tid !== undefined) claimedIds.add(tid);
          }
        }
        // Pick from mature, unharvested trees across the orchard (in title_demo, keep the 2 helis strictly in opposite North/South halves!)
        const candidates = [];
        const sectorCandidates = [];
        const wantNorth = (this.slotIdx % 2) === 0;
        for (let i = 0; i < treeList.length; i++) {
          const t = treeList[i];
          if (t && !t.harvested && !claimedIds.has(t.id) && t.position && (!t.isSapling)) {
            candidates.push(t);
            if (this.mode === 'title_demo') {
              const inMyHalf = wantNorth ? (t.position.z < -35) : (t.position.z > 35);
              if (inMyHalf && t.position.x > 75 && t.position.x < 310) {
                sectorCandidates.push(t);
              }
            }
          }
        }
        const pool = sectorCandidates.length > 0
          ? sectorCandidates
          : (candidates.length > 0 ? candidates : treeList.filter((t) => t && !t.harvested && t.position));
        if (pool.length > 0) {
          const t = pool[Math.floor(Math.random() * pool.length)];
          this.targetTree = t;
          this.targetPos.set(t.position.x, this._getGroundY(t.position.x, t.position.z, world) + 15.2, t.position.z);
          if (this.onClaimTarget) this.onClaimTarget(this.id, t.id);
          return;
        }
      }
      const rx = 85 + Math.random() * 260;
      const rz = (Math.random() - 0.5) * 240;
      this.targetTree = null;
      this.targetPos.set(rx, this._getGroundY(rx, rz, world) + 15.2, rz);
    }

    _getTruckDropPos() {
      if (window.WorldModule && window.WorldModule.TRUCK_DROP_POS) {
        return window.WorldModule.TRUCK_DROP_POS;
      }
      return new THREE.Vector3(-2.6, 0, -26.9);
    }

    _parkIdle(dt, x, y, z, yaw) {
      this.position.set(x, y, z);
      this.velocity.set(0, 0, 0);
      this.yaw = yaw !== undefined ? yaw : this.yaw;
      this.pitch = THREE.MathUtils.lerp(this.pitch, 0, Math.min(1, dt * 6));
      this.roll = THREE.MathUtils.lerp(this.roll, 0, Math.min(1, dt * 6));
      this.euler.set(this.pitch, this.yaw, this.roll, 'YXZ');
      this.quaternion.setFromEuler(this.euler);
      this.ropeLowered = false;
      this.carriedCount = 0;
      this.collective = 0.25;
      this.hookPos.set(x, y - 1.2, z);
      this.hookVel.set(0, 0, 0);
      this._stuckTimer = 0;
      this._lastProgPos.copy(this.position);
    }

    /**
     * Core realistic helicopter PID flight controller with:
     * - Coordinated banked turns, pitch-forward cruise, nose-up flare speed bleeding
     * - Helicopter-to-helicopter 3D separation avoidance
     * - Building obstacle repulsion & safe above-tree AGL clearance
     */
    _flyToward(dt, tx, ty, tz, opts = {}) {
      this._humanTime = (this._humanTime || 0) + dt;
      const pers = this.personality || { aggression: 1, steadiness: 0.85, reactionTime: 0.35, smoothness: 1, swayPhase: 0 };
      const maxSpeed = (opts.maxSpeed || 25.0) * this.skill;
      const stopAtTarget = opts.stopAtTarget !== false;
      const allowFlare = opts.allowFlare !== false;
      const maxAccel = opts.maxAccel || (14.5 * (0.9 + 0.15 * pers.aggression));
      const dragRate = opts.dragRate !== undefined ? opts.dragRate : 0.14;
      const world = opts.world || null;

      const dx = tx - this.position.x;
      const dz = tz - this.position.z;
      const distH = Math.hypot(dx, dz);

      let desiredSpd = maxSpeed;
      if (stopAtTarget) {
        const decel = opts.decel || 5.2;
        desiredSpd = Math.min(maxSpeed, Math.sqrt(Math.max(0, 2 * decel * distH)));
        if (distH < 1.4) desiredSpd *= distH / 1.4;
      }

      const dirX = distH > 0.05 ? dx / distH : Math.sin(this.yaw);
      const dirZ = distH > 0.05 ? dz / distH : Math.cos(this.yaw);
      let vDesX = dirX * desiredSpd;
      let vDesZ = dirZ * desiredSpd;
      let sepY = 0;

      // 1. Helicopter-to-Helicopter 3D Separation Avoidance (with interceptTargetId exception for Tree Thief!)
      const otherHelis = opts.otherHelis;
      const interceptId = opts.interceptTargetId || null;
      if (Array.isArray(otherHelis) && otherHelis.length > 0 && (!opts.allowLanding || opts.minSepH > 0)) {
        const defaultSep = this.mode === 'title_demo' ? 52.0 : 28.0;
        const baseMinSepH = opts.minSepH > 0 ? opts.minSepH : (opts.allowIntercept ? 7.0 : defaultSep);
        const sepVBand = this.mode === 'title_demo' ? 20.0 : 12.0;
        for (let i = 0; i < otherHelis.length; i++) {
          const o = otherHelis[i];
          if (!o || o.id === this.id || !o.pos) continue;
          const isInterceptTgt = interceptId && o.id === interceptId;
          const minSepH = isInterceptTgt ? 3.5 : baseMinSepH;
          const ox = this.position.x - o.pos.x;
          const oz = this.position.z - o.pos.z;
          const oy = this.position.y - o.pos.y;
          const dH = Math.hypot(ox, oz);
          if (dH < minSepH && Math.abs(oy) < sepVBand) {
            const push = ((minSepH - dH) / minSepH) * (isInterceptTgt ? 6.0 : (this.mode === 'title_demo' ? 24.0 : 18.0));
            const nx = dH > 0.1 ? ox / dH : (this.slotIdx % 2 === 0 ? 1 : -1);
            const nz = dH > 0.1 ? oz / dH : (this.slotIdx % 2 === 0 ? -1 : 1);
            vDesX += nx * push;
            vDesZ += nz * push;
            if (!opts.allowLanding && !isInterceptTgt) {
              sepY += (oy >= 0 ? 1 : -1) * ((minSepH - dH) / minSepH) * 6.0;
            }
          }
        }
      }

      // 2. Building Obstacle Avoidance (steer smoothly around barns/houses/silos!)
      if (world && typeof world.getAllBuildingObstacles === 'function' && !opts.allowLanding) {
        const obsList = world.getAllBuildingObstacles();
        for (let i = 0; i < obsList.length; i++) {
          const obs = obsList[i];
          const ox = this.position.x - obs.x;
          const oz = this.position.z - obs.z;
          const dH = Math.hypot(ox, oz);
          const safeR = obs.radius + 7.5;
          if (dH < safeR) {
            const topY = this._getGroundY(obs.x, obs.z, world) + obs.height + 5.5;
            if (this.position.y < topY) {
              const push = ((safeR - dH) / safeR) * 14.0;
              vDesX += (ox / (dH || 1)) * push;
              vDesZ += (oz / (dH || 1)) * push;
              sepY = Math.max(sepY, (topY - this.position.y) * 0.8);
            }
          }
        }
      }

      const kpV = opts.kpV || 1.65;
      let ax = (vDesX - this.velocity.x) * kpV;
      let az = (vDesZ - this.velocity.z) * kpV;
      const aMag = Math.hypot(ax, az);
      if (aMag > maxAccel) {
        ax = (ax / aMag) * maxAccel;
        az = (az / aMag) * maxAccel;
      }

      const curSpd = Math.hypot(this.velocity.x, this.velocity.z);
      // Organic human hover micro-sway, collective breathing & subtle pedal drift!
      const ht = this._humanTime + pers.swayPhase;
      const hoverBlend = 1.0 - THREE.MathUtils.clamp(curSpd / 9.0, 0, 1);
      const swayAmp = (1.18 - pers.steadiness) * (0.25 + 0.75 * hoverBlend);
      const swayPitch = (Math.sin(ht * 0.95) * 0.6 + Math.sin(ht * 2.13) * 0.4) * 0.042 * swayAmp;
      const swayRoll = (Math.cos(ht * 0.83) * 0.6 + Math.sin(ht * 1.87) * 0.4) * 0.048 * swayAmp;
      const breathY = (Math.sin(ht * 0.62) * 0.65 + Math.cos(ht * 1.37) * 0.35) * 0.48 * swayAmp;
      const yawDrift = Math.sin(ht * 0.51) * 0.055 * hoverBlend * (1.15 - pers.steadiness);

      let desiredYaw = this.yaw;
      if (opts.lockYaw !== undefined) {
        desiredYaw = opts.lockYaw;
      } else if (curSpd > 4.5 && distH > 12) {
        desiredYaw = Math.atan2(this.velocity.x, this.velocity.z);
      } else if (distH > 4.0) {
        desiredYaw = Math.atan2(dx, dz) + yawDrift;
      }
      const yawErr = wrapAngle(desiredYaw - this.yaw);
      const maxYawRate = opts.maxYawRate || (1.65 + (pers.aggression - 0.9) * 0.65);
      const rawYawRate = THREE.MathUtils.clamp(yawErr * 2.35, -maxYawRate, maxYawRate);
      const filtK = 1 - Math.exp(-4.2 * dt);
      this._filtYawRate = THREE.MathUtils.lerp(this._filtYawRate || 0, rawYawRate, filtK);
      this.yaw = wrapAngle(this.yaw + this._filtYawRate * dt);

      // Low-pass filter desired horizontal acceleration before cyclic tilt
      this._filtAx = THREE.MathUtils.lerp(this._filtAx || 0, ax, filtK);
      this._filtAz = THREE.MathUtils.lerp(this._filtAz || 0, az, filtK);

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const fwdAcc = this._filtAx * sinY + this._filtAz * cosY;
      const leftAcc = this._filtAx * cosY - this._filtAz * sinY;

      const maxPitchFwd = 0.28 + (pers.aggression - 0.9) * 0.08;
      const maxPitchFlare = allowFlare ? (-0.36 - (pers.aggression - 0.9) * 0.06) : -0.16;
      let targetPitch = THREE.MathUtils.clamp(fwdAcc * 0.032, maxPitchFlare, maxPitchFwd);
      const fwdSpd = this.velocity.x * sinY + this.velocity.z * cosY;
      if (fwdAcc >= -1.0) {
        targetPitch = THREE.MathUtils.clamp(targetPitch + fwdSpd * 0.0042, maxPitchFlare, maxPitchFwd);
      }
      if (opts.flarePitchBias) {
        targetPitch = THREE.MathUtils.clamp(targetPitch + opts.flarePitchBias, -0.44, maxPitchFwd);
      }
      targetPitch += swayPitch;

      const centripetal = this._filtYawRate * Math.min(Math.max(0, fwdSpd), 28) * 0.026;
      const maxRoll = 0.42 + (pers.aggression - 0.9) * 0.14;
      const targetRoll = THREE.MathUtils.clamp(-(leftAcc * 0.034 + centripetal) + swayRoll, -maxRoll, maxRoll);

      // 2nd-order slightly underdamped attitude response (natural human cyclic feel + gentle overshoot!)
      const omega = (opts.allowIntercept ? 5.6 : 4.2) * pers.smoothness;
      const zeta = opts.allowIntercept ? 0.80 : (0.76 + pers.steadiness * 0.12);
      const pAcc = (targetPitch - this.pitch) * (omega * omega) - (this.pitchRate || 0) * (2 * zeta * omega);
      const rAcc = (targetRoll - this.roll) * (omega * omega) - (this.rollRate || 0) * (2 * zeta * omega);
      this.pitchRate = THREE.MathUtils.clamp((this.pitchRate || 0) + pAcc * dt, -2.2, 2.2);
      this.rollRate = THREE.MathUtils.clamp((this.rollRate || 0) + rAcc * dt, -2.6, 2.6);
      this.pitch = THREE.MathUtils.clamp(this.pitch + this.pitchRate * dt, -0.46, 0.36);
      this.roll = THREE.MathUtils.clamp(this.roll + this.rollRate * dt, -0.54, 0.54);

      // Rotor-disc-coupled inertial lag: thrust responds smoothly behind cyclic tilt (~0.16s human phase lag)
      // plus gentle organic hover micro-sway so the helicopter visibly pitches/banks BEFORE accelerating,
      // while preserving full top speed & crisp aggressive intercept authority!
      const thrustRate = opts.allowIntercept ? 9.5 : (opts.allowLanding ? 7.5 : 5.4);
      const thrustK = 1 - Math.exp(-thrustRate * dt);
      const swayAccFwd = swayPitch * 14.0;
      const swayAccLeft = -swayRoll * 14.0;
      const swayAx = swayAccFwd * sinY + swayAccLeft * cosY;
      const swayAz = swayAccFwd * cosY - swayAccLeft * sinY;
      this._thrustAx = THREE.MathUtils.lerp(this._thrustAx || 0, ax + swayAx, thrustK);
      this._thrustAz = THREE.MathUtils.lerp(this._thrustAz || 0, az + swayAz, thrustK);

      this.velocity.x += this._thrustAx * dt;
      this.velocity.z += this._thrustAz * dt;
      const drag = Math.exp(-dragRate * dt);
      this.velocity.x *= drag;
      this.velocity.z *= drag;
      // Cap horizontal speed cleanly
      const newSpd = Math.hypot(this.velocity.x, this.velocity.z);
      const hardCap = maxSpeed * 1.12;
      if (newSpd > hardCap) {
        const sc = hardCap / newSpd;
        this.velocity.x *= sc;
        this.velocity.z *= sc;
      }

      // Enforce safe above-tree & forest-canopy altitude so AI helicopters NEVER clip tall forest trees!
      const gnd = this._getGroundY(this.position.x, this.position.z, world);
      const isCropMode = this.mode === 'team_cropdust' || this.mode === 'dust_devil';
      const overForest = this.mode !== 'cow_darts' && !isCropMode && !opts.exactAlt && (this.position.x < 25 || this.position.x > 370 || Math.abs(this.position.z) > 135);
      let safeTy = ty + sepY + (opts.allowLanding ? 0 : breathY);
      if (!opts.allowLanding) {
        if (overForest) {
          safeTy = Math.max(safeTy, gnd + 24.5);
        } else if (!opts.exactAlt) {
          const treeFloor = distH > 22 ? gnd + this.cruiseAgl : gnd + 14.0;
          safeTy = Math.max(safeTy, treeFloor);
        }
      }

      const flareLift = this.pitch < -0.12 ? Math.min(2.4, (-this.pitch - 0.12) * Math.max(0, fwdSpd) * 0.45) : 0;
      const altErr = safeTy - this.position.y;
      const altKp = opts.allowLanding ? 2.0 : 1.65;
      const vyDes = THREE.MathUtils.clamp(altErr * altKp, opts.allowLanding ? -7.5 : -8.0, 9.5);
      const ay = THREE.MathUtils.clamp((vyDes - this.velocity.y) * 2.8 + flareLift * 0.3, -12, 14);
      this.velocity.y += ay * dt;
      this.collective = THREE.MathUtils.clamp(0.5 + ay * 0.04, 0.15, 0.95);

      this.position.addScaledVector(this.velocity, dt);

      // Hard minimum 3D separation push so AI rotors never intersect (with target exception in Tree Thief!)
      if (Array.isArray(otherHelis) && otherHelis.length > 0 && (!opts.allowLanding || opts.minSepH > 0)) {
        const baseHardMin3D = opts.allowLanding
          ? Math.min(6.5, opts.minSepH)
          : (this.mode === 'title_demo' ? 28.0 : 11.0);
        for (let i = 0; i < otherHelis.length; i++) {
          const o = otherHelis[i];
          if (!o || o.id === this.id || !o.pos) continue;
          const isInterceptTgt = interceptId && o.id === interceptId;
          const hardMin3D = isInterceptTgt ? 3.8 : baseHardMin3D;
          const ox = this.position.x - o.pos.x;
          const oy = this.position.y - o.pos.y;
          const oz = this.position.z - o.pos.z;
          const d3 = Math.hypot(ox, oy, oz);
          if (d3 < hardMin3D) {
            let nx, ny, nz;
            if (d3 > 0.05) {
              nx = ox / d3;
              ny = oy / d3;
              nz = oz / d3;
            } else {
              nx = this.slotIdx % 2 === 0 ? 0.71 : -0.71;
              ny = opts.allowLanding ? 0 : 0.70;
              nz = opts.allowLanding ? (this.slotIdx % 2 === 0 ? -0.70 : 0.70) : 0;
            }
            if (opts.allowLanding) {
              const dH = Math.hypot(ox, oz);
              const hnx = dH > 0.05 ? ox / dH : (this.slotIdx % 2 === 0 ? 1 : -1);
              const hnz = dH > 0.05 ? oz / dH : (this.slotIdx % 2 === 0 ? -1 : 1);
              const hPush = hardMin3D - d3;
              this.position.x += hnx * hPush;
              this.position.z += hnz * hPush;
            } else {
              const pushDist = hardMin3D - d3;
              this.position.x += nx * pushDist;
              this.position.y += ny * pushDist;
              this.position.z += nz * pushDist;
              const inwardV = this.velocity.x * nx + this.velocity.y * ny + this.velocity.z * nz;
              if (inwardV < 0) {
                this.velocity.x -= nx * inwardV;
                this.velocity.y -= ny * inwardV;
                this.velocity.z -= nz * inwardV;
              }
            }
          }
        }
      }

      const minAgl = opts.allowLanding ? 1.15 : (opts.exactAlt ? 6.0 : 12.0);
      if (this.position.y < gnd + minAgl) {
        this.position.y = gnd + minAgl;
        if (this.velocity.y < 0) this.velocity.y = 0;
      }

      this.euler.set(this.pitch, this.yaw, this.roll, 'YXZ');
      this.quaternion.setFromEuler(this.euler);

      return distH;
    }

    _updatePendulumRope(dt, world) {
      const belly = this._tmpVec.set(this.position.x, this.position.y - 1.0, this.position.z);
      const targetLen = (this.ropeLowered || this.carriedCount > 0) ? ROPE_LEN : 1.4;
      if (this.currentRopeLen === undefined) this.currentRopeLen = targetLen;
      // Smooth winch payout/retraction (no single-frame teleport!)
      const maxDelta = 11.5 * dt;
      if (this.currentRopeLen < targetLen) {
        this.currentRopeLen = Math.min(targetLen, this.currentRopeLen + maxDelta);
      } else if (this.currentRopeLen > targetLen) {
        this.currentRopeLen = Math.max(targetLen, this.currentRopeLen - maxDelta);
      }
      if (!this.ropeLowered && this.carriedCount === 0 && this.currentRopeLen <= 1.55) {
        this.hookPos.set(belly.x, belly.y - 1.4, belly.z);
        this.hookVel.copy(this.velocity);
        return;
      }

      // Sub-stepped taut spherical pendulum with TRUE world-space aerodynamic drag:
      // - Trails naturally behind the helicopter during fast cruise
      // - Visibly whips forward past vertical when the pilot flares nose-up to drop!
      const subSteps = 2;
      const sdt = dt / subSteps;
      const worldAirDrag = Math.exp(-(this.carriedCount > 0 ? 0.28 : 0.56) * sdt);
      const pivotDamp = Math.exp(-(this.carriedCount > 0 ? 0.16 : 0.28) * sdt);
      const curLen = Math.max(1.4, this.currentRopeLen);

      for (let s = 0; s < subSteps; s++) {
        this.hookVel.y -= GRAVITY * sdt;
        // True world-space air drag (produces natural cruise trail-back & preserves forward momentum on flare!)
        this.hookVel.x *= worldAirDrag;
        this.hookVel.z *= worldAirDrag;
        // Light pivot damping so hover oscillations settle gently without killing flare swings
        const relVx0 = this.hookVel.x - this.velocity.x;
        const relVz0 = this.hookVel.z - this.velocity.z;
        this.hookVel.x = this.velocity.x + relVx0 * pivotDamp;
        this.hookVel.z = this.velocity.z + relVz0 * pivotDamp;

        this.hookPos.addScaledVector(this.hookVel, sdt);

        const relX = this.hookPos.x - belly.x;
        const relY = this.hookPos.y - belly.y;
        const relZ = this.hookPos.z - belly.z;
        const dist = Math.hypot(relX, relY, relZ) || 0.001;
        const nx = relX / dist;
        const ny = relY / dist;
        const nz = relZ / dist;
        this.hookPos.set(belly.x + nx * curLen, belly.y + ny * curLen, belly.z + nz * curLen);

        // Remove radial velocity component
        const rvx = this.hookVel.x - this.velocity.x;
        const rvy = this.hookVel.y - this.velocity.y;
        const rvz = this.hookVel.z - this.velocity.z;
        const radialV = rvx * nx + rvy * ny + rvz * nz;
        this.hookVel.x -= radialV * nx;
        this.hookVel.y -= radialV * ny;
        this.hookVel.z -= radialV * nz;

        // Clamp max relative swing velocity so extreme maneuvers stay realistic
        const trvx = this.hookVel.x - this.velocity.x;
        const trvy = this.hookVel.y - this.velocity.y;
        const trvz = this.hookVel.z - this.velocity.z;
        const tSpd = Math.hypot(trvx, trvy, trvz);
        if (tSpd > 16.5) {
          const sc = 16.5 / tSpd;
          this.hookVel.x = this.velocity.x + trvx * sc;
          this.hookVel.y = this.velocity.y + trvy * sc;
          this.hookVel.z = this.velocity.z + trvz * sc;
        }
      }
      const gnd = this._getGroundY(this.hookPos.x, this.hookPos.z, world);
      const minY = gnd + (this.carriedCount > 0 ? 3.2 : 0.6);
      if (this.hookPos.y < minY) {
        this.hookPos.y = minY;
        if (this.hookVel.y < 0) this.hookVel.y = 0;
      }
    }

    _checkAntiStuck(dt, world, claimedTargets) {
      const moved = this.position.distanceTo(this._lastProgPos);
      if (moved > 2.2) {
        this._lastProgPos.copy(this.position);
        this._stuckTimer = 0;
        return;
      }
      this._stuckTimer += dt;
      if (this._stuckTimer > 4.5) {
        this._stuckTimer = 0;
        this.unstuckCount++;
        // Climb cleanly above obstacles & pick a fresh target
        this.position.y += 8.0;
        this.velocity.y = 4.0;
        if (this.mode === 'normal' || this.mode === 'timber_rush' || this.mode === 'title_demo') {
          if (this.carriedCount === 0) {
            this._pickOrchardTarget(world, claimedTargets);
            this.state = 'FLY_TO_TREE';
          } else {
            this.state = 'FLY_TO_TRUCK';
          }
          this.stateTimer = 0;
        }
      }
    }

    update(dt, timeSec, ctx = {}) {
      const clampedDt = Math.min(dt, 0.05);
      if (this.dropCooldown > 0) this.dropCooldown -= clampedDt;
      if (this.stealCooldown > 0) this.stealCooldown -= clampedDt;
      this.stateTimer += clampedDt;
      this.rotorRpm = Math.min(1.0, this.rotorRpm + clampedDt * 0.7);

      const world = ctx.world || null;
      const game = ctx.game || null;
      const otherHelis = ctx.otherHelis || null;
      const claimedTargets = game && game.mp ? game.mp.claimedTargets : null;

      // =========================================================================
      // 1. COW DARTS (Exact -Z Corridor: PAD +220 -> COW +182 -> NFZ -34 -> TARGET -68!)
      // =========================================================================
      if (this.mode === 'cow_darts' && game && game.cowDarts) {
        const CD = window.CowDartsArena || {};
        const padPos = CD.PAD_POS || new THREE.Vector3(6000, 0.34, 220);
        const cowPos = CD.COW_PEN_POS || new THREE.Vector3(6000, 0, 182);
        const nfzZ = typeof CD.NFZ_FRONT_Z === 'number' ? CD.NFZ_FRONT_Z : -34.0;
        const tgtPos = CD.TARGET_CENTER || new THREE.Vector3(6000, 0, -68.0);
        const isMyTurn = game.cdPhase === 'flying' && game.cdActivePlayerId === this.id;

        if (!isMyTurn) {
          this.cdTurnStage = 'idle';
          this._parkIdle(clampedDt, padPos.x - 14 - this.slotIdx * 7, padPos.y + 1.4, padPos.z + 8, Math.PI);
          return;
        }
        if (this.cdLastTurnIdx !== game.cdTurnIdx) {
          this.cdLastTurnIdx = game.cdTurnIdx;
          this.cdTurnStage = 'pickup';
          this.stateTimer = 0;
          this.position.set(padPos.x, padPos.y + 2.5, padPos.z);
          this.velocity.set(0, 0, 0);
          this.yaw = Math.PI; // Facing straight North (-Z)!
        }
        if (this.cdTurnStage === 'pickup') {
          this.ropeLowered = true;
          const d = this._flyToward(clampedDt, cowPos.x, cowPos.y + 14.2, cowPos.z, {
            maxSpeed: 18,
            stopAtTarget: true,
            exactAlt: true,
            world
          });
          if (d < 4.5 && this.stateTimer > 1.2) {
            this.carriedCount = 1;
            this.cdTurnStage = 'runup';
            this.stateTimer = 0;
            if (this.onCowDartsPickup) this.onCowDartsPickup(this.id);
          }
        } else if (this.cdTurnStage === 'runup') {
          // Sprint straight North (-Z) down the corridor at high speed to build pendulum momentum!
          this.ropeLowered = true;
          const flareStartZ = nfzZ + 28.0; // z = -6 (28m south of NFZ wall — room to pull back & whip the rope!)
          this._flyToward(clampedDt, tgtPos.x, 20.5, flareStartZ - 12.0, {
            maxSpeed: 30,
            stopAtTarget: false,
            maxAccel: 18,
            exactAlt: true,
            world
          });
          if (this.position.z <= flareStartZ || this.stateTimer > 8.5) {
            this.cdTurnStage = 'flare_toss';
            this.stateTimer = 0;
          }
        } else if (this.cdTurnStage === 'flare_toss') {
          // HARD NOSE-UP FLARE right before the NFZ line so the cow visibly whips forward on the pendulum rope!
          this.ropeLowered = true;
          const stopZ = nfzZ + 12.0; // safely south of NFZ wall!
          this._flyToward(clampedDt, tgtPos.x, 22.0, stopZ, {
            maxSpeed: 6,
            stopAtTarget: true,
            decel: 12.0,
            maxAccel: 22,
            allowFlare: true,
            flarePitchBias: -0.34,
            exactAlt: true,
            world
          });

          // Release once the pendulum swings forward past vertical (or after 0.72s of flare!)
          const swungForward = this.hookPos.z < this.position.z - 2.2;
          if ((swungForward && this.stateTimer > 0.28) || this.stateTimer > 0.78) {
            const pers = this.personality || { steadiness: 0.85 };
            // Humanized scatter + 35% real pendulum hookVel momentum!
            const scatter = 16.5 / (this.skill * (0.82 + 0.25 * pers.steadiness));
            const aimX = tgtPos.x + (Math.random() + Math.random() - 1.0) * scatter;
            const aimZ = tgtPos.z + (Math.random() + Math.random() - 1.0) * scatter;
            const dx = aimX - this.hookPos.x;
            const dz = aimZ - this.hookPos.z;
            const flightT = THREE.MathUtils.clamp(Math.hypot(dx, dz) / 27, 1.35, 2.35);
            const dropH = Math.max(2.0, this.hookPos.y - (tgtPos.y + 0.55));
            const idealVel = new THREE.Vector3(
              dx / flightT,
              (0.5 * GRAVITY * flightT * flightT - dropH) / flightT,
              dz / flightT
            );
            const lVel = idealVel.clone().lerp(
              new THREE.Vector3(this.hookVel.x, Math.max(idealVel.y * 0.85, this.hookVel.y + 6.0), this.hookVel.z),
              0.32
            );
            const nfzFoul = this.position.z < nfzZ || (this.skill < 0.96 && Math.random() < 0.06);
            this.carriedCount = 0;
            this.cdTurnStage = 'launched';
            if (this.onCowDartsLaunch) this.onCowDartsLaunch(this.id, this.hookPos.clone(), lVel, nfzFoul);
          }
        } else {
          // Flare and hold safely south of the NFZ wall while watching cow land
          this._flyToward(clampedDt, padPos.x, 24.0, nfzZ + 38.0, { maxSpeed: 16, stopAtTarget: true, exactAlt: true, world });
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 2. OBSTACLE TIME TRIAL (3 Runs Turn-Based VS — Fast Gate-Lookahead!)
      // =========================================================================
      if (this.mode === 'time_trial' && game && game.course && Array.isArray(game.course.gates)) {
        const gates = game.course.gates;
        const isMyTurn = game.coursePhase === 'flying' && game.courseActivePlayerId === this.id;
        if (!isMyTurn) {
          this.ttActiveRun = false;
          this._parkIdle(clampedDt, this.homePadPos.x, this.homePadPos.y, this.homePadPos.z, Math.PI / 2);
          return;
        }
        if (!this.ttActiveRun) {
          this.ttActiveRun = true;
          this.courseGateIdx = 0;
          this._courseLastGateAim = -1;
          this.ttRunStartMs = performance.now();
          if (gates.length > 0) {
            const g0 = gates[0];
            this.position.set(g0.center.x - g0.normal.x * 20, g0.center.y, g0.center.z - g0.normal.z * 20);
            this.velocity.set(g0.normal.x * 8, 0, g0.normal.z * 8);
          }
        }
        if (gates.length > 0) {
          const gt = gates[this.courseGateIdx % gates.length];
          const nextGt = gates[(this.courseGateIdx + 1) % gates.length];
          if (this._courseLastGateAim !== this.courseGateIdx) {
            this._courseLastGateAim = this.courseGateIdx;
            const jitter = 2.0 / this.skill;
            this._courseAimOffX = (Math.random() * 2 - 1) * jitter;
            this._courseAimOffY = (Math.random() * 2 - 1) * (jitter * 0.65);
            this._courseAimOffZ = (Math.random() * 2 - 1) * jitter;
          }
          const dGate3D = Math.hypot(
            gt.center.x - this.position.x,
            gt.center.y - this.position.y,
            gt.center.z - this.position.z
          );
          const blend = dGate3D < 20 ? THREE.MathUtils.clamp((20 - dGate3D) / 20, 0, 0.28) : 0;
          const aimX = THREE.MathUtils.lerp(gt.center.x + this._courseAimOffX, nextGt.center.x, blend);
          const aimY = THREE.MathUtils.lerp(gt.center.y + this._courseAimOffY, nextGt.center.y, blend);
          const aimZ = THREE.MathUtils.lerp(gt.center.z + this._courseAimOffZ, nextGt.center.z, blend);
          this._flyToward(clampedDt, aimX, aimY, aimZ, {
            maxSpeed: 29,
            stopAtTarget: false,
            maxAccel: 16.5,
            dragRate: 0.09,
            exactAlt: true,
            world
          });
          if (dGate3D < (gt.radius || 10) * 0.96) {
            this.courseGateIdx++;
            if (this.courseGateIdx >= gates.length) {
              const lapMs = Math.max(8000, Math.round(performance.now() - this.ttRunStartMs));
              this.ttActiveRun = false;
              if (this.onTimeTrialFinish) this.onTimeTrialFinish(this.id, lapMs);
            }
          }
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 3. OBSTACLE RACE (Multi-Lap Simultaneous VS — Fast Gate-Lookahead!)
      // =========================================================================
      if (this.mode === 'race' && game && game.course && Array.isArray(game.course.gates) && game.course.gates.length > 0) {
        const gates = game.course.gates;
        const totalLaps = (game.mp && game.mp.raceLaps) || 3;
        if (this.finishedRace) {
          this.orbitAngle += clampedDt * 0.32;
          const g0 = gates[0];
          this._flyToward(clampedDt, g0.center.x + Math.cos(this.orbitAngle) * 48, g0.center.y + 22, g0.center.z + Math.sin(this.orbitAngle) * 48, {
            maxSpeed: 18,
            stopAtTarget: false,
            otherHelis,
            world
          });
          this._updatePendulumRope(clampedDt, world);
          return;
        }
        const gt = gates[this.courseGateIdx % gates.length];
        const nextGt = gates[(this.courseGateIdx + 1) % gates.length];
        if (this._courseLastGateAim !== this.courseGateIdx) {
          this._courseLastGateAim = this.courseGateIdx;
          const jitter = 2.1 / this.skill;
          this._courseAimOffX = (Math.random() * 2 - 1) * jitter;
          this._courseAimOffY = (Math.random() * 2 - 1) * (jitter * 0.65);
          this._courseAimOffZ = (Math.random() * 2 - 1) * jitter;
        }
        const dGate3D = Math.hypot(
          gt.center.x - this.position.x,
          gt.center.y - this.position.y,
          gt.center.z - this.position.z
        );
        const blend = dGate3D < 20 ? THREE.MathUtils.clamp((20 - dGate3D) / 20, 0, 0.28) : 0;
        const aimX = THREE.MathUtils.lerp(gt.center.x + this._courseAimOffX, nextGt.center.x, blend);
        const aimY = THREE.MathUtils.lerp(gt.center.y + this._courseAimOffY, nextGt.center.y, blend);
        const aimZ = THREE.MathUtils.lerp(gt.center.z + this._courseAimOffZ, nextGt.center.z, blend);
        this._flyToward(clampedDt, aimX, aimY, aimZ, {
          maxSpeed: 29,
          stopAtTarget: false,
          maxAccel: 16.5,
          dragRate: 0.09,
          exactAlt: true,
          otherHelis,
          world
        });
        if (dGate3D < (gt.radius || 10) * 0.96) {
          this.courseGateIdx++;
          const lapNow = Math.floor(this.courseGateIdx / gates.length);
          this.lapsCompleted = lapNow;
          const gateInLap = this.courseGateIdx % gates.length;
          const finished = lapNow >= totalLaps;
          if (finished) this.finishedRace = true;
          if (this.onRaceProgress) {
            this.onRaceProgress(this.id, this.courseGateIdx, Math.min(lapNow + 1, totalLaps), gateInLap, finished);
          }
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 4. MUSICAL HELIPADS (Elimination VS — Start Pad Spawn + Skids-Down Lock!)
      // =========================================================================
      if (this.mode === 'musical_pads' && game && game.musicalPads) {
        const mp = game.musicalPads;
        const cfg = (window.MusicalPadsArena && window.MusicalPadsArena.CONFIG) || { x: 260, z: 0, nfzRadius: 128 };
        const cx = mp.centerX !== undefined ? mp.centerX : cfg.x;
        const cz = mp.centerZ !== undefined ? mp.centerZ : cfg.z;
        const nfzR = mp.nfzRadius !== undefined ? mp.nfzRadius : cfg.nfzRadius;
        const livesMap = game.mpadsLives || {};
        if (typeof livesMap[this.id] === 'number' && livesMap[this.id] <= 0) {
          this.targetPadIdx = -1;
          this.orbitAngle += clampedDt * 0.16;
          const elimOrbitR = nfzR + 58;
          this._flyToward(clampedDt, cx + Math.cos(this.orbitAngle) * elimOrbitR, this._getGroundY(cx, cz, world) + 46, cz + Math.sin(this.orbitAngle) * elimOrbitR, {
            maxSpeed: 18,
            stopAtTarget: false,
            otherHelis,
            world
          });
          return;
        }
        if (this.lastMpadsRound !== game.mpadsRound && Array.isArray(mp.startPads) && mp.startPads.length > 0) {
          this.lastMpadsRound = game.mpadsRound;
          this.landedOnPad = false;
          this.claimedPadIdx = -1;
          this.targetPadIdx = -1;
          this.mpadsHoldTimer = 0;
          this.mpadsReactionTimer = 0;
          this.mpadsLastPhase = game.mpadsPhase || 'countdown';
          const sp = mp.startPads[this.slotIdx % mp.startPads.length];
          if (sp) {
            this.position.set(sp.x, sp.y + 1.24, sp.z);
            this.velocity.set(0, 0, 0);
            if (typeof sp.yaw === 'number') this.yaw = sp.yaw;
            // Sync orbitAngle directly to the start pad's azimuth so AI NEVER cuts chords through the NFZ!
            this.orbitAngle = Math.atan2(this.position.z - cz, this.position.x - cx);
          }
        }
        if (game.mpadsPhase === 'countdown' || game.introCutsceneActive) {
          this.mpadsLastPhase = game.mpadsPhase || 'countdown';
          this.mpadsHoldTimer = 0;
          this._parkIdle(clampedDt, this.position.x, this.position.y, this.position.z, this.yaw);
          return;
        }
        // Human reaction delay when music cuts out and scramble begins!
        if (game.mpadsPhase === 'scramble' && this.mpadsLastPhase !== 'scramble') {
          const pers = this.personality || { reactionTime: 0.35 };
          this.mpadsReactionTimer = (0.45 + pers.reactionTime * 0.95 + Math.random() * 0.35) / this.skill;
          this.mpadsHoldTimer = 0;
        }
        this.mpadsLastPhase = game.mpadsPhase || '';
        if (this.mpadsReactionTimer > 0) {
          this.mpadsReactionTimer = Math.max(0, this.mpadsReactionTimer - clampedDt);
        }
        if (game.mpadsPhase === 'scramble' && this.mpadsReactionTimer <= 0 && !this.landedOnPad && Array.isArray(mp.pads) && mp.pads.length > 0) {
          const padOwners = game.mpadsPadOwners || {};
          const aiCtrls = game.mp && game.mp.aiControllers ? game.mp.aiControllers : null;
          let bestFree = null;
          let bestFreeD = 1e9;
          let bestAny = null;
          let bestAnyD = 1e9;
          for (let i = 0; i < mp.pads.length; i++) {
            const pd = mp.pads[i];
            const owner = padOwners[i];
            const claimedByOther =
              (owner && owner.id && owner.id !== this.id) ||
              (pd.ownerId && pd.ownerId !== this.id) ||
              (pd.state === 'claimed' && pd.ownerId !== this.id);
            if (claimedByOther) continue;
            const d = Math.hypot(pd.x - this.position.x, pd.z - this.position.z);
            let contested = false;
            if (aiCtrls) {
              for (const [aid, otherAi] of aiCtrls.entries()) {
                if (aid === this.id || !otherAi || otherAi.landedOnPad) continue;
                if (typeof livesMap[aid] === 'number' && livesMap[aid] <= 0) continue;
                const od = Math.hypot(pd.x - otherAi.position.x, pd.z - otherAi.position.z);
                // Only yield if another AI is visibly close to landing on that pad (no omniscient full-map partitioning!)
                if (od < 22.0 && od + 4.0 < d) {
                  contested = true;
                  break;
                }
              }
            }
            if (!contested && d < bestFreeD) {
              bestFreeD = d;
              bestFree = { pad: pd, idx: i };
            }
            if (d < bestAnyD) {
              bestAnyD = d;
              bestAny = { pad: pd, idx: i };
            }
          }
          const bestPad = bestFree || bestAny;
          const bestD = bestFree ? bestFreeD : bestAnyD;
          if (bestPad) {
            this.targetPadIdx = bestPad.idx;
            const padLandY = bestPad.pad.y + 1.24;
            const targetY = bestD > 16 ? bestPad.pad.y + 15.0 : padLandY;
            const d = this._flyToward(clampedDt, bestPad.pad.x, targetY, bestPad.pad.z, {
              maxSpeed: 21,
              stopAtTarget: true,
              allowLanding: true,
              minSepH: bestD > 4.0 ? 8.0 : 0,
              decel: 5.0,
              otherHelis,
              world
            });
            const hSpd = Math.hypot(this.velocity.x, this.velocity.z);
            if (d < 2.5 && Math.abs(this.position.y - padLandY) < 0.75 && hSpd < 1.5) {
              this.mpadsHoldTimer = (this.mpadsHoldTimer || 0) + clampedDt;
              if (this.mpadsHoldTimer >= 0.65) {
                this.landedOnPad = true;
                this.claimedPadIdx = bestPad.idx;
                this.targetPadIdx = -1;
                this.mpadsHoldTimer = 0;
                this.position.set(bestPad.pad.x, padLandY, bestPad.pad.z);
                this.velocity.set(0, 0, 0);
                if (this.onClaimPad) this.onClaimPad(this.id, bestPad.idx);
              }
            } else {
              this.mpadsHoldTimer = Math.max(0, (this.mpadsHoldTimer || 0) - clampedDt * 1.8);
            }
            this._updatePendulumRope(clampedDt, world);
            return;
          }
        }
        if (this.landedOnPad) {
          this.targetPadIdx = -1;
          this._parkIdle(clampedDt, this.position.x, this.position.y, this.position.z, this.yaw);
          return;
        }
        // Tangential orbit strictly OUTSIDE the red NFZ cylinder!
        this.targetPadIdx = -1;
        const curAng = Math.atan2(this.position.z - cz, this.position.x - cx);
        this.orbitAngle = curAng + 0.28;
        const rOrbit = nfzR + 32 + (this.slotIdx % 3) * 10;
        const ox = cx + Math.cos(this.orbitAngle) * rOrbit;
        const oz = cz + Math.sin(this.orbitAngle) * rOrbit;
        const oy = this._getGroundY(ox, oz, world) + this.cruiseAgl;
        this._flyToward(clampedDt, ox, oy, oz, { maxSpeed: 24, stopAtTarget: false, otherHelis, world });
        // Hard NFZ wall enforcement: AI pilots can NEVER enter the red NFZ while music is playing!
        if (mp.nfzActive) {
          if (typeof mp.enforceNfzBarrier === 'function') {
            mp.enforceNfzBarrier(this);
          } else {
            const ndx = this.position.x - cx;
            const ndz = this.position.z - cz;
            const nd = Math.hypot(ndx, ndz);
            const minR = nfzR + 6.0;
            if (nd < minR) {
              const nx = nd > 0.01 ? ndx / nd : 1;
              const nz = nd > 0.01 ? ndz / nd : 0;
              this.position.x = cx + nx * (minR + 0.5);
              this.position.z = cz + nz * (minR + 0.5);
              const inward = this.velocity.x * nx + this.velocity.z * nz;
              if (inward < 0) {
                this.velocity.x -= nx * inward * 1.4;
                this.velocity.z -= nz * inward * 1.4;
              }
            }
          }
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 5. WILDFIRE (Co-op) & FIRESTORM (VS) — Fly OVER flames & attack SPREADING HEAD!
      // =========================================================================
      if ((this.mode === 'team_wildfire' || this.mode === 'firestorm') && world && world.wildfireLake) {
        const lk = world.wildfireLake;
        if (!this.hasWater) {
          const distLk = Math.hypot(lk.x - this.position.x, lk.z - this.position.z);
          // Cruise high ABOVE trees until directly over the open lake, then descend to dip the Bambi Bucket!
          const dipY = distLk > 28
            ? Math.max(this._getGroundY(this.position.x, this.position.z, world) + this.cruiseAgl, lk.waterY + 26)
            : lk.waterY + 13.8;
          const d = this._flyToward(clampedDt, lk.x + (this.slotIdx % 2 ? 7 : -7), dipY, lk.z, {
            maxSpeed: 26,
            stopAtTarget: true,
            exactAlt: distLk <= 28,
            otherHelis,
            world
          });
          this.ropeLowered = true;
          if (d < 9.0 && this.position.y < lk.waterY + 14.8 && this.stateTimer > 1.5) {
            this.hasWater = true;
            this.stateTimer = 0;
          }
        } else {
          // Target the SPREADING WINDWARD HEAD of the fire to actively contain its advance!
          let fx = null;
          let fz = null;
          const wind = world.wildfireWind || { dirX: 1, dirZ: 0 };
          if (Array.isArray(world.fireTrees) && world.fireTrees.length > 0) {
            const burning = world.fireTrees.filter((t) => t && t.state === 'burning');
            if (burning.length > 0) {
              // Sort descending by downwind projection (leading edge of the spreading fire front!)
              burning.sort((a, b) => (b.x * wind.dirX + b.z * wind.dirZ) - (a.x * wind.dirX + a.z * wind.dirZ));
              const frontSpan = Math.min(burning.length, 10);
              const pick = burning[(this.slotIdx * 3) % frontSpan];
              // Lead slightly ahead of the burning tree along the wind vector to wet/contain the advancing edge!
              fx = pick.x + wind.dirX * 3.5;
              fz = pick.z + wind.dirZ * 3.5;
            }
          }
          if (fx === null && world.wildfireState && world.wildfireState.spreadFrontCentroid) {
            fx = world.wildfireState.spreadFrontCentroid.x;
            fz = world.wildfireState.spreadFrontCentroid.z;
          }
          if (fx !== null) {
            // Stay cleanly OVER the flame trees (30m+ AGL — never dipping into burning crowns!)
            const fy = this._getGroundY(fx, fz, world) + 30.0 + (this.slotIdx % 3) * 3.5;
            const d = this._flyToward(clampedDt, fx, fy, fz, {
              maxSpeed: 26,
              stopAtTarget: true,
              exactAlt: true,
              otherHelis,
              world
            });
            if (d < 12.0 && this.dropCooldown <= 0 && !this._wfPouring) {
              this._wfPouring = true;
              this._wfPourTimer = 1.65;
              this._wfPourTick = 0;
            }
            if (this._wfPouring) {
              this._wfPourTimer -= clampedDt;
              this._wfPourTick += clampedDt;
              if (this._wfPourTick >= 0.45) {
                this._wfPourTick = 0;
                const dropScat = 3.5 / this.skill;
                const dxOff = (Math.random() * 2 - 1) * dropScat;
                const dzOff = (Math.random() * 2 - 1) * dropScat;
                if (this.onDouseFire) this.onDouseFire(this.id, this.position.x + dxOff, this.position.z + dzOff);
              }
              if (this._wfPourTimer <= 0) {
                this._wfPouring = false;
                this.hasWater = false;
                this.dropCooldown = 2.2;
                this.stateTimer = 0;
              }
            }
          } else {
            this.orbitAngle += clampedDt * 0.3;
            this._flyToward(clampedDt, lk.x + Math.cos(this.orbitAngle) * 50, lk.waterY + this.cruiseAgl, lk.z + Math.sin(this.orbitAngle) * 50, {
              maxSpeed: 20,
              stopAtTarget: false,
              otherHelis,
              world
            });
          }
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 6. TREE THIEF (VS First to 5 — Synced Golden Tree + Active Mid-Air Stealing!)
      // =========================================================================
      if (this.mode === 'tree_thief' && game) {
        const truckPos = this._getTruckDropPos();
        const truckGnd = this._getGroundY(truckPos.x, truckPos.z, world);
        if (game.thiefHolderId === this.id) {
          this.carriedCount = 1;
          this.ropeLowered = true;
          // Evasive carrier flight: weave laterally & vertically whenever a pursuer closes within 48m!
          let aimX = truckPos.x;
          let aimZ = truckPos.z;
          let aimY = truckGnd + 16.5;
          const distToTruck = Math.hypot(truckPos.x - this.position.x, truckPos.z - this.position.z);
          if (distToTruck > 22 && Array.isArray(otherHelis)) {
            let nearestThreat = null;
            let nearestD = 48.0;
            for (let i = 0; i < otherHelis.length; i++) {
              const o = otherHelis[i];
              if (!o || o.id === this.id || !o.pos) continue;
              const td = Math.hypot(o.pos.x - this.position.x, o.pos.z - this.position.z);
              if (td < nearestD) {
                nearestD = td;
                nearestThreat = o;
              }
            }
            if (nearestThreat) {
              const toTrkX = (truckPos.x - this.position.x) / (distToTruck || 1);
              const toTrkZ = (truckPos.z - this.position.z) / (distToTruck || 1);
              const perpX = -toTrkZ;
              const perpZ = toTrkX;
              const jinkSide = Math.sin((this._humanTime || 0) * 2.1 + this.slotIdx * 1.7) >= 0 ? 1 : -1;
              const awayX = this.position.x - nearestThreat.pos.x;
              const awayZ = this.position.z - nearestThreat.pos.z;
              const awayDot = awayX * perpX + awayZ * perpZ;
              const weaveDir = Math.abs(awayDot) > 2.0 ? Math.sign(awayDot) : jinkSide;
              const weaveAmt = 14.0 * ((48.0 - nearestD) / 48.0);
              aimX = this.position.x + toTrkX * Math.min(distToTruck, 34) + perpX * weaveDir * weaveAmt;
              aimZ = this.position.z + toTrkZ * Math.min(distToTruck, 34) + perpZ * weaveDir * weaveAmt;
              aimY = truckGnd + 17.0 + Math.sin((this._humanTime || 0) * 2.6) * 4.5;
            }
          }
          const d = this._flyToward(clampedDt, aimX, aimY, aimZ, {
            maxSpeed: 31,
            maxAccel: 20,
            stopAtTarget: distToTruck < 22,
            decel: 8.5,
            dragRate: 0.09,
            otherHelis,
            world
          });
          const dTruck = Math.hypot(truckPos.x - this.position.x, truckPos.z - this.position.z);
          if (dTruck < 6.0 && this.dropCooldown <= 0) {
            this.carriedCount = 0;
            this.dropCooldown = 1.6;
            if (this.onTreeThiefScore) this.onTreeThiefScore(this.id, this.hookPos.clone(), this.hookVel.clone());
          }
        } else if (!game.thiefHolderId) {
          // Aggressive race to the EXACT synced golden tree!
          this.carriedCount = 0;
          this.ropeLowered = true;
          let tx = null;
          let tz = null;
          if (game.thiefLooseTree && game.thiefLooseTree.mesh) {
            tx = game.thiefLooseTree.mesh.position.x;
            tz = game.thiefLooseTree.mesh.position.z;
          } else if (world && game.thiefTreeId !== null && game.thiefTreeId !== undefined) {
            const tList = Array.isArray(world.trees) ? world.trees : (world.orchardTrees || []);
            const tr =
              tList.find((t) => t && (t.id === game.thiefTreeId || t.idx === game.thiefTreeId)) ||
              tList[game.thiefTreeId];
            if (tr && tr.position) { tx = tr.position.x; tz = tr.position.z; }
          }
          if (tx === null && world && world.targetTree && world.targetTree.position) {
            tx = world.targetTree.position.x;
            tz = world.targetTree.position.z;
          }
          if (tx !== null) {
            const ty = this._getGroundY(tx, tz, world) + 14.2;
            const d = this._flyToward(clampedDt, tx, ty, tz, {
              maxSpeed: 33,
              maxAccel: 22,
              decel: 8.5,
              dragRate: 0.08,
              stopAtTarget: true,
              otherHelis,
              world
            });
            if (d < 5.8 && this.dropCooldown <= 0) {
              this.carriedCount = 1;
              this.dropCooldown = 1.2;
              this.stealCooldown = 2.8;
              if (this.onTreeThiefGrab) this.onTreeThiefGrab(this.id, false);
            }
          }
        } else {
          // AGGRESSIVE PREDICTIVE INTERCEPT & TRUCK CUTOFF: Lead the carrier's velocity & cut off their route to the truck!
          this.carriedCount = 0;
          this.ropeLowered = true;
          let carrierPos = null;
          let carrierVel = null;
          if (game.mp && game.thiefHolderId === game.mp.localId && game.heli) {
            carrierPos = game.heli.position;
            carrierVel = game.heli.velocity;
          } else if (game.mp && game.mp.aiControllers && game.mp.aiControllers.has(game.thiefHolderId)) {
            const ctrl = game.mp.aiControllers.get(game.thiefHolderId);
            carrierPos = ctrl.position;
            carrierVel = ctrl.velocity;
          } else if (game.mp && game.mp.remoteVisuals && game.mp.remoteVisuals.has(game.thiefHolderId)) {
            const rv = game.mp.remoteVisuals.get(game.thiefHolderId);
            carrierPos = rv.root.position;
            carrierVel = rv.targetVel;
          }
          if (carrierPos) {
            const distToCarrier = Math.hypot(carrierPos.x - this.position.x, carrierPos.z - this.position.z);
            const tLead = THREE.MathUtils.clamp(distToCarrier / 29.0, 0.12, 2.2);
            const cvx = carrierVel ? carrierVel.x : 0;
            const cvz = carrierVel ? carrierVel.z : 0;
            let aimX = carrierPos.x + cvx * tLead;
            let aimZ = carrierPos.z + cvz * tLead;

            // Truck-cutoff bias: if carrier is heading toward the logging truck, aggressively cut across their front!
            const trkDx = truckPos.x - carrierPos.x;
            const trkDz = truckPos.z - carrierPos.z;
            const trkDist = Math.hypot(trkDx, trkDz);
            if (trkDist > 8 && trkDist < 180) {
              const ux = trkDx / trkDist;
              const uz = trkDz / trkDist;
              const towardTruck = cvx * ux + cvz * uz;
              if (towardTruck > 3.5) {
                const cutAhead = THREE.MathUtils.clamp(distToCarrier * 0.42, 8, Math.min(28, trkDist - 4));
                const cutX = carrierPos.x + ux * cutAhead;
                const cutZ = carrierPos.z + uz * cutAhead;
                aimX = THREE.MathUtils.lerp(aimX, cutX, 0.48);
                aimZ = THREE.MathUtils.lerp(aimZ, cutZ, 0.48);
              }
            }

            const aimY = Math.max(this._getGroundY(aimX, aimZ, world) + 14.0, carrierPos.y + 3.5);
            this._flyToward(clampedDt, aimX, aimY, aimZ, {
              maxSpeed: 35,
              maxAccel: 24,
              kpV: 2.35,
              dragRate: 0.08,
              maxYawRate: 2.5,
              stopAtTarget: false,
              allowIntercept: true,
              interceptTargetId: game.thiefHolderId,
              exactAlt: true,
              otherHelis,
              world
            });
            const actualDistH = Math.hypot(carrierPos.x - this.position.x, carrierPos.z - this.position.z);
            if (actualDistH < 7.0 && this.stealCooldown <= 0 && this.dropCooldown <= 0 && (game._thiefStealCooldown || 0) <= 0) {
              this.carriedCount = 1;
              this.stealCooldown = 3.5;
              this.dropCooldown = 1.4;
              if (this.onTreeThiefGrab) this.onTreeThiefGrab(this.id, true);
            }
          }
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 7. STORM SUPPLY CONVOY (Co-op)
      // =========================================================================
      if (this.mode === 'storm_coop' && world) {
        const crates = (world.supplyCrates || []).filter((c) => c && !c.pickedUp);
        const cabins = (world.supplyCabins || []).filter((c) => c && !c.delivered);
        if (this.carriedCount === 0) {
          const cr = crates[this.slotIdx % Math.max(1, crates.length)];
          if (cr) {
            this.ropeLowered = true;
            const cy = this._getGroundY(cr.x, cr.z, world) + 14.5;
            const d = this._flyToward(clampedDt, cr.x, cy, cr.z, { maxSpeed: 25, stopAtTarget: true, otherHelis, world });
            if (d < 5.5 && this.stateTimer > 1.3) {
              this.carriedCount = 1;
              cr.pickedUp = true;
              if (cr.mesh && cr.mesh.parent) cr.mesh.parent.remove(cr.mesh);
              if (cr.ring && cr.ring.parent) cr.ring.parent.remove(cr.ring);
              this.supplyCrateRef = cr;
              this.stateTimer = 0;
            }
          } else {
            this._flyHomeAndLand(clampedDt, world, otherHelis);
          }
        } else {
          const cab = cabins[this.slotIdx % Math.max(1, cabins.length)] || cabins[0];
          if (cab) {
            this.ropeLowered = true;
            const cy = this._getGroundY(cab.x, cab.z, world) + 15.5;
            const d = this._flyToward(clampedDt, cab.x, cy, cab.z, { maxSpeed: 25, stopAtTarget: true, otherHelis, world });
            if (d < 6.0 && this.dropCooldown <= 0) {
              this.carriedCount = 0;
              this.dropCooldown = 1.8;
              this.stateTimer = 0;
              if (this.onSupplyDeliver) this.onSupplyDeliver(this.id, cab, this.supplyCrateRef);
            }
          } else {
            this.carriedCount = 0;
          }
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 8. TOWER STACK (VS 3 Min — Humanized Pace, Caution & Real Topple Physics!)
      // =========================================================================
      if (this.mode === 'tower_stack' && game && game.towerStack && Array.isArray(game.towerStack.pads)) {
        const pad = game.towerStack.pads[this.slotIdx % game.towerStack.pads.length];
        if (pad) {
          this.ropeLowered = true;
          const pers = this.personality || { towerSkill: 0.9, steadiness: 0.85, reactionTime: 0.35 };
          const tSkill = pers.towerSkill || this.skill;
          // Keep AI's internal towerHeight synced with the real stack (including topples!)
          const liveHeight = Array.isArray(pad.stack) ? pad.stack.length : this.towerHeight;
          this.towerHeight = liveHeight;

          if (this.towerStage === 'pickup') {
            const sx = pad.stageX !== undefined ? pad.stageX : (pad.x + 14);
            const sz = pad.stageZ !== undefined ? pad.stageZ : pad.z;
            const sy = this._getGroundY(sx, sz, world) + 14.0;
            const d = this._flyToward(clampedDt, sx, sy, sz, {
              maxSpeed: 13.0,
              decel: 4.5,
              stopAtTarget: true,
              exactAlt: true,
              otherHelis,
              world
            });
            const hSpd = Math.hypot(this.velocity.x, this.velocity.z);
            const reqPickupTime = 1.85 + pers.reactionTime * 0.8;
            if (d < 2.6 && hSpd < 1.65 && this.stateTimer > reqPickupTime) {
              if (game.towerStack && typeof game.towerStack.takeStagedCrate === 'function') {
                game.towerStack.takeStagedCrate(this.slotIdx);
              }
              this.carriedCount = 1;
              this.towerStage = 'stack';
              this.stateTimer = 0;
              this._towerReqHold = 1.9 + this.towerHeight * 0.42 + (1.12 - tSkill) * 1.6 + Math.random() * 0.7;
            }
          } else {
            const baseSurfY = pad.surfaceY !== undefined ? pad.surfaceY : (this._getGroundY(pad.x, pad.z, world) + 1.0);
            const targetH = baseSurfY + this.towerHeight * 2.2 + 13.6;
            const cautiousSpeed = Math.max(7.0, 11.5 - this.towerHeight * 0.42);
            const d = this._flyToward(clampedDt, pad.x, targetH, pad.z, {
              maxSpeed: cautiousSpeed,
              stopAtTarget: true,
              decel: 4.2,
              exactAlt: true,
              otherHelis,
              world
            });
            const hSpd = Math.hypot(this.velocity.x, this.velocity.z);
            const hookDist = Math.hypot(this.hookPos.x - pad.x, this.hookPos.z - pad.z);
            const reqHold = this._towerReqHold || (2.0 + this.towerHeight * 0.4);
            if (d < 1.85 && hSpd < 1.25 && hookDist < 2.6 && this.stateTimer > reqHold && this.dropCooldown <= 0) {
              this.carriedCount = 0;
              this.towerStage = 'pickup';
              this.dropCooldown = 2.4;
              this.stateTimer = 0;
              // Humanized drop accuracy: gets trickier as the tower grows taller, with occasional slips/topples!
              const baseScat = (0.38 + this.towerHeight * 0.17) / Math.max(0.75, tSkill);
              const slipChance = Math.min(0.28, 0.04 + this.towerHeight * 0.022) / Math.max(0.75, tSkill);
              const extraSlip = Math.random() < slipChance ? (1.15 + Math.random() * 1.25) : 0;
              const ang = Math.random() * Math.PI * 2;
              const mag = (Math.random() + Math.random()) * 0.5 * baseScat + extraSlip;
              const dropX = this.hookPos.x + Math.cos(ang) * mag;
              const dropZ = this.hookPos.z + Math.sin(ang) * mag;
              const dropY = baseSurfY + this.towerHeight * 2.2 + 1.1;
              const impactSpd = 6.5 + Math.random() * 4.5 + (extraSlip > 0 ? 5.5 : 0);
              if (this.onTowerDrop) {
                this.onTowerDrop(this.id, this.slotIdx, dropX, dropY, dropZ, impactSpd);
              }
            }
          }
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 8b. CROP DUSTING MP (Team Crop Dust Co-op & Dust Devil VS Race!)
      // =========================================================================
      if ((this.mode === 'team_cropdust' || this.mode === 'dust_devil') && world && Array.isArray(world.cropDustFields)) {
        this.ropeLowered = false;
        this.carriedCount = 0;
        const isVs = this.mode === 'dust_devil';
        const myFields = world.cropDustFields.filter((f) => f && !f.completed && (!isVs || f.ownerSlot === this.slotIdx));
        const shiftOver = Boolean(isVs && game && game.shiftEndingRTB); // someone already finished: head home
        if (myFields.length === 0 || shiftOver) {
          // All assigned fields dusted! Fly back to home helipad and land!
          this.isSpraying = false;
          this._flyHomeAndLand(clampedDt, world, otherHelis);
          if (isVs && !shiftOver && !this._dustDevilDoneSent) {
            this._dustDevilDoneSent = true;
            if (this.onDustDevilDone) this.onDustDevilDone(this.id);
          }
          return;
        }
        let targetField = myFields.find((f) => f.idx === this._cropTargetFieldIdx);
        if (!targetField) {
          // Pick closest uncompleted field (staggered slightly per slot in Co-op so AIs spread out!)
          myFields.sort((a, b) => Math.hypot(a.cx - this.position.x, a.cz - this.position.z) - Math.hypot(b.cx - this.position.x, b.cz - this.position.z));
          targetField = isVs ? myFields[0] : myFields[this.slotIdx % Math.min(myFields.length, 3)];
          this._cropTargetFieldIdx = targetField.idx;
          this._cropPassIdx = 0;
          this._cropPassDir = 1;
        }
        const f = targetField;
        const spanZ = Math.max(20, f.maxZ - f.minZ);
        const passes = Math.max(3, Math.ceil(spanZ / 16));
        const laneZ = f.minZ + ((this._cropPassIdx % passes) + 0.5) * (spanZ / passes);
        const goalX = this._cropPassDir > 0 ? f.maxX - 4 : f.minX + 4;
        const overField =
          this.position.x >= f.minX - 14 &&
          this.position.x <= f.maxX + 14 &&
          this.position.z >= f.minZ - 14 &&
          this.position.z <= f.maxZ + 14;
        const gndHere = this._getGroundY(this.position.x, this.position.z, world);
        const goalY = overField ? (gndHere + 9.5) : (this._getGroundY(goalX, laneZ, world) + this.cruiseAgl);
        const dGoal = this._flyToward(clampedDt, goalX, goalY, laneZ, {
          maxSpeed: overField ? 21 : 27,
          stopAtTarget: false,
          exactAlt: overField,
          otherHelis,
          world
        });
        this.isSpraying = Boolean(overField && (this.position.y - gndHere) <= 20.5);
        if (this.isSpraying && typeof world.sprayCropSwath === 'function') {
          const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(this.quaternion);
          const res = world.sprayCropSwath(this.position, rightVec, 6.5, isVs ? { ownerSlot: this.slotIdx } : {});
          if (res.newlyCompletedFields && res.newlyCompletedFields.length > 0) {
            for (const cf of res.newlyCompletedFields) {
              if (this.onCropDustFieldDone) this.onCropDustFieldDone(this.id, cf.idx);
            }
          }
        }
        if (dGoal < 10.0) {
          this._cropPassDir *= -1;
          this._cropPassIdx++;
        }
        return;
      }

      // =========================================================================
      // 9. RTB LANDING (when shiftEndingRTB is active!)
      // =========================================================================
      // If already carrying a tree when shift ends, finish delivering that load first; otherwise RTB immediately (no new pickups)!
      if (game && game.shiftEndingRTB && this.mode !== 'title_demo') {
        const finishingCarriedTree = this.carriedCount > 0 && (this.mode === 'normal' || this.mode === 'timber_rush' || this.mode === 'coop' || this.mode === 'vs');
        if (!finishingCarriedTree) {
          this._flyHomeAndLand(clampedDt, world, otherHelis);
          this._updatePendulumRope(clampedDt, world);
          return;
        }
        if (this.state !== 'FLY_TO_TRUCK' && this.state !== 'FLARE_SWING_DROP') {
          this.state = 'FLY_TO_TRUCK';
          this.stateTimer = 0;
        }
      }

      // =========================================================================
      // 10. DEFAULT HARVEST LOOP (Normal Co-op, Timber Rush VS, Title Demo!)
      // =========================================================================
      const truckPos = this._getTruckDropPos();
      const truckGnd = this._getGroundY(truckPos.x, truckPos.z, world);

      if (this.state === 'TAKEOFF') {
        const targetY = this._getGroundY(this.position.x, this.position.z, world) + this.cruiseAgl;
        this._flyToward(clampedDt, this.position.x, targetY, this.position.z, { maxSpeed: 10, stopAtTarget: true, otherHelis, world });
        if (this.position.y >= targetY - 3.0 || this.stateTimer > 2.6) {
          this._pickOrchardTarget(world, claimedTargets);
          this.state = 'FLY_TO_TREE';
          this.stateTimer = 0;
        }
      } else if (this.state === 'FLY_TO_TREE') {
        // Re-pick if another player harvested our target tree first!
        if (this.targetTree && this.targetTree.harvested) {
          this._pickOrchardTarget(world, claimedTargets);
        }
        const dist = Math.hypot(this.targetPos.x - this.position.x, this.targetPos.z - this.position.z);
        // Retract rope during high-speed cruise, then lower it cleanly as we descend onto the target tree!
        this.ropeLowered = dist < 48;
        const desiredY = dist < 24 ? this.targetPos.y : this._getGroundY(this.position.x, this.position.z, world) + this.cruiseAgl;
        const d = this._flyToward(clampedDt, this.targetPos.x, desiredY, this.targetPos.z, {
          maxSpeed: 26,
          stopAtTarget: true,
          decel: 5.8,
          otherHelis,
          world
        });
        if (d < 5.0 && Math.hypot(this.velocity.x, this.velocity.z) < 4.5) {
          this.state = 'HOVER_PICKUP';
          this.stateTimer = 0;
        }
      } else if (this.state === 'HOVER_PICKUP') {
        this.ropeLowered = true;
        this._flyToward(clampedDt, this.targetPos.x, this.targetPos.y, this.targetPos.z, {
          maxSpeed: 8,
          stopAtTarget: true,
          decel: 6.5,
          exactAlt: true,
          otherHelis,
          world
        });
        if (this.stateTimer >= 1.5) {
          this.carriedCount = 1;
          if (this.onPickupTree && this.targetTree) this.onPickupTree(this.id, this.targetTree);
          this.state = 'FLY_TO_TRUCK';
          this.stateTimer = 0;
        }
      } else if (this.state === 'FLY_TO_TRUCK') {
        this.ropeLowered = true;
        // Aim straight at the open-top TRAILER BED (never in front of the cab!), descending smoothly as we close in!
        const distTruck = Math.hypot(truckPos.x - this.position.x, truckPos.z - this.position.z);
        // ATC Holding Pattern: orbit in our own opposite North/South orchard sector at 95–125m until truck is clear!
        if (ctx && ctx.truckBusy && distTruck < 115) {
          this.orbitAngle += clampedDt * 0.34;
          const northSide = (this.slotIdx % 2) === 0;
          const holdCenterX = 125;
          const holdCenterZ = northSide ? -90 : 90;
          const hx = holdCenterX + Math.cos(this.orbitAngle) * 32;
          const hz = holdCenterZ + Math.sin(this.orbitAngle) * 26;
          const hy = Math.max(this._getGroundY(hx, hz, world) + this.cruiseAgl + 8, truckGnd + this.cruiseAgl + 8);
          this._flyToward(clampedDt, hx, hy, hz, {
            maxSpeed: 20,
            stopAtTarget: false,
            otherHelis,
            world
          });
        } else {
          const approachY = distTruck > 40
            ? Math.max(this._getGroundY(this.position.x, this.position.z, world) + this.cruiseAgl, truckGnd + this.cruiseAgl)
            : truckGnd + 16.5;
          if (distTruck > 24) {
            this._flyToward(clampedDt, truckPos.x, approachY, truckPos.z, {
              maxSpeed: distTruck > 42 ? 26 : 23,
              stopAtTarget: false,
              exactAlt: distTruck <= 40,
              otherHelis,
              world
            });
          } else {
            this.state = 'FLARE_SWING_DROP';
            this.stateTimer = 0;
            // Bell-curve human-like drop accuracy centered directly on the TRAILER BED!
            this.dropAimOffX = (Math.random() + Math.random() - 1.0) * 1.45;
            this.dropAimOffZ = (Math.random() + Math.random() - 1.0) * 3.4;
            const inX = this.position.x - truckPos.x;
            const inZ = this.position.z - truckPos.z;
            const inLen = Math.hypot(inX, inZ) || 1;
            this._flareStopX = truckPos.x + (inX / inLen) * 6.0 + this.dropAimOffX * 0.5;
            this._flareStopZ = truckPos.z + (inZ / inLen) * 6.0 + this.dropAimOffZ * 0.5;
          }
        }
      } else if (this.state === 'FLARE_SWING_DROP') {
        this.ropeLowered = true;
        const dropHoverY = truckGnd + 15.2;
        const aimX = truckPos.x + (this.dropAimOffX || 0);
        const aimZ = truckPos.z + (this.dropAimOffZ || 0);
        // Smoothly blend from flare brake stop point to trailer center (zero sudden waypoint jump!)
        const slideBlend = THREE.MathUtils.clamp((this.stateTimer - 0.9) / 0.7, 0, 1);
        const tgtX = THREE.MathUtils.lerp(this._flareStopX !== undefined ? this._flareStopX : aimX, aimX, slideBlend);
        const tgtZ = THREE.MathUtils.lerp(this._flareStopZ !== undefined ? this._flareStopZ : aimZ, aimZ, slideBlend);
        this._flyToward(clampedDt, tgtX, dropHoverY, tgtZ, {
          maxSpeed: 11,
          stopAtTarget: true,
          decel: 10.5,
          maxAccel: 20,
          allowFlare: true,
          flarePitchBias: this.stateTimer < 0.75 ? -0.30 : 0,
          exactAlt: true,
          otherHelis,
          world
        });
        // Ballistic trailer-bed swing predictor: ONLY release AFTER flaring right at the trailer (never 20m early!)
        const fallH = Math.max(0.5, this.hookPos.y - (truckGnd + 2.2));
        const tFall = Math.sqrt((2 * fallH) / GRAVITY);
        const predX = this.hookPos.x + this.hookVel.x * tFall;
        const predZ = this.hookPos.z + this.hookVel.z * tFall;
        const hookNearTrailer = Math.hypot(this.hookPos.x - truckPos.x, this.hookPos.z - truckPos.z) < 7.5;
        const nearAim = Math.abs(predX - aimX) < 1.35 && Math.abs(predZ - aimZ) < 3.4;
        const inBed = Math.abs(predX - truckPos.x) < 1.45 && Math.abs(predZ - truckPos.z) < 5.8;
        if (((this.stateTimer >= 0.45 && hookNearTrailer && (nearAim || inBed)) || this.stateTimer > 6.5) && this.dropCooldown <= 0) {
          const dropPos = this.hookPos.clone();
          const dropVel = this.hookVel.clone();
          this.carriedCount = 0;
          this.dropCooldown = 1.5;
          if (this.onDropTree) {
            this.onDropTree(this.id, dropPos, dropVel, inBed);
          }
          this._pickOrchardTarget(world, claimedTargets);
          this.state = 'FLY_TO_TREE';
          this.stateTimer = 0;
        }
      }

      if (this.state !== 'HOVER_PICKUP' && this.state !== 'FLARE_SWING_DROP') {
        this._checkAntiStuck(clampedDt, world, claimedTargets);
      }
      this._updatePendulumRope(clampedDt, world);
    }

    _flyHomeAndLand(dt, world, otherHelis) {
      this.ropeLowered = false;
      this.carriedCount = 0;
      if (this.landedForEnd) {
        this._parkIdle(dt, this.homePadPos.x, this.homePadPos.y, this.homePadPos.z, this.yaw);
        return;
      }
      const distH = Math.hypot(this.homePadPos.x - this.position.x, this.homePadPos.z - this.position.z);
      const targetY = distH > 36 ? this._getGroundY(this.position.x, this.position.z, world) + this.cruiseAgl : this.homePadPos.y;
      const d = this._flyToward(dt, this.homePadPos.x, targetY, this.homePadPos.z, {
        maxSpeed: 24,
        stopAtTarget: true,
        allowLanding: distH <= 36,
        decel: 6.5,
        otherHelis,
        world
      });
      if (d < 3.6 && Math.abs(this.position.y - this.homePadPos.y) < 2.4 && Math.hypot(this.velocity.x, this.velocity.z) < 3.2) {
        this.landedForEnd = true;
        this.position.copy(this.homePadPos);
        this.velocity.set(0, 0, 0);
        if (this.onLandedRtb) this.onLandedRtb(this.id, true);
      }
    }

    toNetworkPacket() {
      return {
        type: 'heli_state',
        from: this.id,
        px: +this.position.x.toFixed(2),
        py: +this.position.y.toFixed(2),
        pz: +this.position.z.toFixed(2),
        vx: +this.velocity.x.toFixed(2),
        vy: +this.velocity.y.toFixed(2),
        vz: +this.velocity.z.toFixed(2),
        qx: +this.quaternion.x.toFixed(4),
        qy: +this.quaternion.y.toFixed(4),
        qz: +this.quaternion.z.toFixed(4),
        qw: +this.quaternion.w.toFixed(4),
        hx: +this.hookPos.x.toFixed(2),
        hy: +this.hookPos.y.toFixed(2),
        hz: +this.hookPos.z.toFixed(2),
        hvx: +this.hookVel.x.toFixed(2),
        hvy: +this.hookVel.y.toFixed(2),
        hvz: +this.hookVel.z.toFixed(2),
        ct: this.carriedCount,
        cow: this.mode === 'cow_darts' ? 1 : 0,
        cr: (this.mode === 'tower_stack' || this.mode === 'storm_coop') ? 1 : 0,
        slot: this.slotIdx,
        rl: (this.ropeLowered || this.carriedCount > 0 || this.mode === 'team_wildfire' || this.mode === 'firestorm') ? 1 : 0,
        rpm: +this.rotorRpm.toFixed(2),
        col: +this.collective.toFixed(2),
        wf: (this.mode === 'team_wildfire' || this.mode === 'firestorm') ? 1 : 0,
        bf: this.hasWater ? 1.0 : 0.0,
        wp: this._wfPouring ? 1 : 0,
        cd: (this.mode === 'team_cropdust' || this.mode === 'dust_devil') ? 1 : 0,
        sp: this.isSpraying ? 1 : 0,
        sl: 0
      };
    }
  }

  window.AiHeliPilot = AiHeliPilot;
  window.AI_PILOT_CALLSIGNS = AI_CALLSIGNS;
  window.AI_PILOT_FLEET = AI_FLEET_POOL;
})();
