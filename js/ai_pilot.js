/**
 * Heli-Harvest — Realistic AI Helicopter Pilot (`window.AiHeliPilot`)
 *
 * Physically-driven helicopter autopilot trained for ALL 11 Multiplayer Modes + Title Screen Demo:
 * - Coordinated banked turns, pitch-forward cruise, nose-up flare speed-bleeding, collective PD altitude hold
 * - Real 3D pendulum long-line rope & slung-cargo swing physics
 * - Modes:
 *   1. normal (Team Harvest Co-op) & 2. timber_rush (VS) — full orchard harvest + flare-swing trailer drop + RTB landing
 *   3. cow_darts (Turn-Based VS) — waits on pad, hooks cow on its turn, accelerates toward bullseye, flares & launches before NFZ
 *   4. team_wildfire (Co-op) & 5. firestorm (VS) — dips Bambi Bucket at Wildfire Lake, hunts active burning `fireTrees` / `spreadFrontCentroid`
 *   6. time_trial (3 Runs VS) — waits on pad, flies full gate course on its turn, reports lap completion
 *   7. race (Multi-Lap VS) — flies all gates for `raceLaps` laps, reports `raceProgress` & `finishedRace`
 *   8. tree_thief (First to 5 VS) — races for the single golden tree, hauls to trailer, or intercepts carrier
 *   9. storm_coop (Storm Supply Co-op) — picks up supply crates from `world.supplyCrates`, delivers to undelivered `world.supplyCabins`
 *  10. tower_stack (VS 3 Min) — picks up crates from slot staging pad, aligns over concrete plinth & drops cleanly onto stack
 *  11. musical_pads (Elimination VS) — resets to start pad each round, orbits outside red NFZ, dives & lands on open pad when music stops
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
    { heliId: 'r22', heliName: 'Robin', liveryId: 'cascade_air', liveryUrl: 'assets/liveries/r22_cascade_air.glb' },
    { heliId: 'bluejay', heliName: 'Blue Jay', liveryId: 'pacific_blue', liveryUrl: 'assets/liveries/bluejay_pacific_blue.glb?v=2' },
    { heliId: 'md500', heliName: 'Sparrow', liveryId: 'blueprint', liveryUrl: 'assets/liveries/sparrow_blueprint.glb?v=2' },
    { heliId: 'littlebird', heliName: 'Peregrine', liveryId: 'dazzle_maritime', liveryUrl: 'assets/liveries/peregrine_dazzle_maritime.glb?v=2' },
    { heliId: 'phoenix', heliName: 'Phoenix', liveryId: 'royal_emerald', liveryUrl: 'assets/liveries/phoenix_royal_emerald.glb?v=2' },
    { heliId: 'uh60', heliName: 'Raven', liveryId: 'timber_rescue', liveryUrl: 'assets/liveries/raven_timber_rescue.glb' },
    { heliId: 'gull', heliName: 'Gull', liveryId: 'origami_prism', liveryUrl: 'assets/liveries/gull_origami_prism.glb?v=2' }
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

      this.homePadPos = (opts.startPos ? opts.startPos.clone() : new THREE.Vector3(-24, 3.0, 14));
      this.position = this.homePadPos.clone();
      this.velocity = new THREE.Vector3();
      this.yaw = opts.startYaw || 0;
      this.pitch = 0;
      this.roll = 0;
      this.quaternion = new THREE.Quaternion();
      this.euler = new THREE.Euler(0, this.yaw, 0, 'YXZ');
      this.collective = 0.55;
      this.rotorRpm = opts.startAirborne ? 1.0 : 0.25;

      // Pendulum long-line state
      this.ropeLowered = Boolean(opts.startAirborne);
      this.carriedCount = 0;
      this.hookPos = this.position.clone().add(new THREE.Vector3(0, -ROPE_LEN, 0));
      this.hookVel = new THREE.Vector3();

      // Mission state machine
      this.state = opts.startAirborne ? 'FLY_TO_TREE' : 'TAKEOFF';
      this.stateTimer = 0;
      this.targetPos = new THREE.Vector3(140, 22, 0);
      this.targetTree = null;
      this.dropCooldown = 0;
      this.orbitAngle = opts.phase || Math.random() * Math.PI * 2;

      // Mode-specific tracking
      this.courseGateIdx = 0;
      this.lapsCompleted = 0;
      this.finishedRace = false;
      this.ttRunStartMs = 0;
      this.ttActiveRun = false;
      this.hasWater = false;
      this.claimedPadIdx = -1;
      this.landedOnPad = false;
      this.landedForEnd = false;
      this.lastMpadsRound = -1;
      this.cdTurnStage = 'idle'; // 'idle' | 'pickup' | 'runup' | 'launched'
      this.cdLastTurnIdx = -1;
      this.supplyCrateRef = null;
      this.supplyCabinRef = null;
      this.towerStage = 'pickup'; // 'pickup' | 'stack'
      this.towerHeight = 0;

      // Callbacks wired by MultiplayerManager (or Title Demo)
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

      this._tmpVec = new THREE.Vector3();
    }

    _getGroundY(x, z, world) {
      if (window.HeliWorld && typeof window.HeliWorld.getTerrainHeight === 'function') {
        return window.HeliWorld.getTerrainHeight(x, z);
      }
      if (world && typeof world.getTerrainHeight === 'function') {
        return world.getTerrainHeight(x, z);
      }
      return 0;
    }

    _pickOrchardTarget(world) {
      if (world && Array.isArray(world.orchardTrees) && world.orchardTrees.length > 0) {
        const len = world.orchardTrees.length;
        for (let tries = 0; tries < 24; tries++) {
          const t = world.orchardTrees[Math.floor(Math.random() * len)];
          if (t && !t.harvested && t.position && t.position.x > 25 && t.position.x < 420 && Math.abs(t.position.z) < 220) {
            this.targetTree = t;
            this.targetPos.set(t.position.x, this._getGroundY(t.position.x, t.position.z, world) + 15.0, t.position.z);
            return;
          }
        }
      }
      const rx = 65 + Math.random() * 230;
      const rz = (Math.random() - 0.5) * 190;
      this.targetTree = null;
      this.targetPos.set(rx, this._getGroundY(rx, rz, world) + 15.0, rz);
    }

    _getTruckDropPos() {
      if (window.HeliWorld && window.HeliWorld.TRUCK_DROP_POS) {
        return window.HeliWorld.TRUCK_DROP_POS;
      }
      return new THREE.Vector3(-23.5, 2.0, -2.5);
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
    }

    /**
     * Core realistic helicopter PID flight controller:
     * Coordinated banked turns, pitch-forward cruise, nose-up flare braking, and smooth collective altitude hold!
     */
    _flyToward(dt, tx, ty, tz, opts = {}) {
      const maxSpeed = (opts.maxSpeed || 24.0) * this.skill;
      const stopAtTarget = opts.stopAtTarget !== false;
      const allowFlare = opts.allowFlare !== false;
      const maxAccel = opts.maxAccel || 13.5;

      const dx = tx - this.position.x;
      const dz = tz - this.position.z;
      const distH = Math.hypot(dx, dz);

      let desiredSpd = maxSpeed;
      if (stopAtTarget) {
        const decel = opts.decel || 5.2;
        desiredSpd = Math.min(maxSpeed, Math.sqrt(Math.max(0, 2 * decel * distH)));
        if (distH < 1.2) desiredSpd *= distH / 1.2;
      }

      const dirX = distH > 0.05 ? dx / distH : Math.sin(this.yaw);
      const dirZ = distH > 0.05 ? dz / distH : Math.cos(this.yaw);
      const vDesX = dirX * desiredSpd;
      const vDesZ = dirZ * desiredSpd;

      const kpV = opts.kpV || 1.55;
      let ax = (vDesX - this.velocity.x) * kpV;
      let az = (vDesZ - this.velocity.z) * kpV;
      const aMag = Math.hypot(ax, az);
      if (aMag > maxAccel) {
        ax = (ax / aMag) * maxAccel;
        az = (az / aMag) * maxAccel;
      }

      const curSpd = Math.hypot(this.velocity.x, this.velocity.z);
      let desiredYaw = this.yaw;
      if (opts.lockYaw !== undefined) {
        desiredYaw = opts.lockYaw;
      } else if (curSpd > 4.5 && distH > 12) {
        desiredYaw = Math.atan2(this.velocity.x, this.velocity.z);
      } else if (distH > 4.0) {
        desiredYaw = Math.atan2(dx, dz);
      }
      const yawErr = wrapAngle(desiredYaw - this.yaw);
      const maxYawRate = 1.75;
      const yawRate = THREE.MathUtils.clamp(yawErr * 2.5, -maxYawRate, maxYawRate);
      this.yaw = wrapAngle(this.yaw + yawRate * dt);

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const fwdAcc = ax * sinY + az * cosY;
      const rightAcc = ax * cosY - az * sinY;

      // +pitch = nose down (accelerate), -pitch = nose up (FLARE to bleed speed!)
      let targetPitch = THREE.MathUtils.clamp(fwdAcc * 0.032, allowFlare ? -0.34 : -0.14, 0.28);
      const fwdSpd = this.velocity.x * sinY + this.velocity.z * cosY;
      if (fwdAcc >= -1.0) {
        targetPitch = THREE.MathUtils.clamp(targetPitch + fwdSpd * 0.0045, -0.34, 0.28);
      }
      const centripetal = yawRate * Math.min(fwdSpd, 26) * 0.022;
      const targetRoll = THREE.MathUtils.clamp(-(rightAcc * 0.036 + centripetal), -0.46, 0.46);

      const attAlpha = 1 - Math.exp(-5.4 * dt);
      this.pitch = THREE.MathUtils.lerp(this.pitch, targetPitch, attAlpha);
      this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, attAlpha);

      this.velocity.x += ax * dt;
      this.velocity.z += az * dt;
      const drag = Math.exp(-0.18 * dt);
      this.velocity.x *= drag;
      this.velocity.z *= drag;

      const flareLift = this.pitch < -0.12 ? Math.min(2.2, (-this.pitch - 0.12) * fwdSpd * 0.45) : 0;
      const altErr = ty - this.position.y;
      const vyDes = THREE.MathUtils.clamp(altErr * 1.5, -7.5, 8.5);
      const ay = THREE.MathUtils.clamp((vyDes - this.velocity.y) * 2.8 + flareLift * 0.35, -11, 13);
      this.velocity.y += ay * dt;
      this.collective = THREE.MathUtils.clamp(0.5 + ay * 0.04, 0.15, 0.95);

      this.position.addScaledVector(this.velocity, dt);
      const gnd = this._getGroundY(this.position.x, this.position.z, opts.world);
      const minAgl = opts.allowLanding ? 1.15 : 6.0;
      if (this.position.y < gnd + minAgl) {
        this.position.y = gnd + minAgl;
        if (this.velocity.y < 0) this.velocity.y = 0;
      }

      this.euler.set(this.pitch, this.yaw, this.roll, 'YXZ');
      this.quaternion.setFromEuler(this.euler);

      return distH;
    }

    _updatePendulumRope(dt, world) {
      const belly = this._tmpVec.set(this.position.x, this.position.y - 1.1, this.position.z);
      if (!this.ropeLowered && this.carriedCount === 0) {
        this.hookPos.copy(belly).add(new THREE.Vector3(0, -1.6, 0));
        this.hookVel.copy(this.velocity);
        return;
      }
      this.hookVel.y -= GRAVITY * dt;
      const airDrag = Math.exp(-(this.carriedCount > 0 ? 0.55 : 0.85) * dt);
      this.hookVel.x *= airDrag;
      this.hookVel.z *= airDrag;
      this.hookPos.addScaledVector(this.hookVel, dt);

      const relX = this.hookPos.x - belly.x;
      const relY = this.hookPos.y - belly.y;
      const relZ = this.hookPos.z - belly.z;
      const dist = Math.hypot(relX, relY, relZ) || 0.001;
      if (dist > ROPE_LEN) {
        const nx = relX / dist;
        const ny = relY / dist;
        const nz = relZ / dist;
        this.hookPos.set(belly.x + nx * ROPE_LEN, belly.y + ny * ROPE_LEN, belly.z + nz * ROPE_LEN);
        const relVx = this.hookVel.x - this.velocity.x;
        const relVy = this.hookVel.y - this.velocity.y;
        const relVz = this.hookVel.z - this.velocity.z;
        const radialV = relVx * nx + relVy * ny + relVz * nz;
        if (radialV > 0) {
          this.hookVel.x -= radialV * nx;
          this.hookVel.y -= radialV * ny;
          this.hookVel.z -= radialV * nz;
        }
      }
      const gnd = this._getGroundY(this.hookPos.x, this.hookPos.z, world);
      const minY = gnd + (this.carriedCount > 0 ? 3.5 : 0.6);
      if (this.hookPos.y < minY) {
        this.hookPos.y = minY;
        if (this.hookVel.y < 0) this.hookVel.y *= -0.15;
      }
    }

    update(dt, timeSec, ctx = {}) {
      const clampedDt = Math.min(dt, 0.05);
      if (this.dropCooldown > 0) this.dropCooldown -= clampedDt;
      this.stateTimer += clampedDt;
      this.rotorRpm = Math.min(1.0, this.rotorRpm + clampedDt * 0.7);

      const world = ctx.world || null;
      const game = ctx.game || null;

      // =========================================================================
      // 1. COW DARTS (Turn-Based VS)
      // =========================================================================
      if (this.mode === 'cow_darts' && game && game.cowDarts) {
        const cd = game.cowDarts;
        const padPos = (window.CowDartsArena && window.CowDartsArena.PAD_POS) || new THREE.Vector3(-420, 0.5, 0);
        const tgtPos = (window.CowDartsArena && window.CowDartsArena.TARGET_POS) || new THREE.Vector3(-255, 0.5, 0);
        const isMyTurn = game.cdPhase === 'flying' && game.cdActivePlayerId === this.id;

        if (!isMyTurn) {
          this.cdTurnStage = 'idle';
          this._parkIdle(clampedDt, padPos.x - 10 - this.slotIdx * 6, padPos.y + 1.4, padPos.z + (this.slotIdx % 2 ? 8 : -8), Math.PI / 2);
          return;
        }
        if (this.cdLastTurnIdx !== game.cdTurnIdx) {
          this.cdLastTurnIdx = game.cdTurnIdx;
          this.cdTurnStage = 'pickup';
          this.stateTimer = 0;
          this.position.set(padPos.x, padPos.y + 2.2, padPos.z);
          this.velocity.set(0, 0, 0);
          this.yaw = Math.PI / 2;
        }
        if (this.cdTurnStage === 'pickup') {
          // Hover right over the cow pickup spot near the pad & hook the cow!
          const cowX = padPos.x + 12;
          const cowZ = padPos.z;
          this.ropeLowered = true;
          const d = this._flyToward(clampedDt, cowX, padPos.y + 13.5, cowZ, { maxSpeed: 14, stopAtTarget: true, world });
          if (d < 4.5 && this.stateTimer > 1.3) {
            this.carriedCount = 1;
            this.cdTurnStage = 'runup';
            this.stateTimer = 0;
            if (this.onCowDartsPickup) this.onCowDartsPickup(this.id);
          }
        } else if (this.cdTurnStage === 'runup') {
          // Accelerate toward the bullseye, staying safely OUTSIDE the NFZ line, then flare-launch!
          this.ropeLowered = true;
          const releaseX = tgtPos.x - 62; // well before NFZ boundary
          const d = this._flyToward(clampedDt, releaseX, padPos.y + 22, tgtPos.z + (Math.random() - 0.5) * 4, {
            maxSpeed: 28,
            stopAtTarget: false,
            world
          });
          if (this.position.x >= releaseX - 6 || d < 8 || this.stateTimer > 6.5) {
            // Compute realistic ballistic launch velocity aimed toward the bullseye (with slight skill scatter!)
            const dx = tgtPos.x - this.hookPos.x + (Math.random() - 0.5) * (18 / this.skill);
            const dz = tgtPos.z - this.hookPos.z + (Math.random() - 0.5) * (18 / this.skill);
            const flightT = THREE.MathUtils.clamp(Math.hypot(dx, dz) / 26, 1.3, 2.4);
            const lVel = new THREE.Vector3(
              dx / flightT,
              (0.5 * GRAVITY * flightT * flightT - Math.max(2, this.hookPos.y - tgtPos.y)) / flightT,
              dz / flightT
            );
            this.carriedCount = 0;
            this.cdTurnStage = 'launched';
            if (this.onCowDartsLaunch) this.onCowDartsLaunch(this.id, this.hookPos.clone(), lVel, false);
          }
        } else {
          // Flare and hold safely outside NFZ while watching cow fly
          this._flyToward(clampedDt, padPos.x + 20, padPos.y + 24, padPos.z, { maxSpeed: 14, stopAtTarget: true, world });
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 2. OBSTACLE TIME TRIAL (3 Runs Turn-Based VS)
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
          this.ttRunStartMs = performance.now();
          if (gates.length > 0) {
            const g0 = gates[0];
            this.position.set(g0.center.x - g0.normal.x * 22, g0.center.y, g0.center.z - g0.normal.z * 22);
            this.velocity.set(0, 0, 0);
          }
        }
        if (gates.length > 0) {
          const gt = gates[this.courseGateIdx % gates.length];
          const d = this._flyToward(clampedDt, gt.center.x, gt.center.y, gt.center.z, {
            maxSpeed: 29,
            stopAtTarget: false,
            maxAccel: 16.5,
            world
          });
          if (d < (gt.radius || 10) * 0.9) {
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
      // 3. OBSTACLE RACE (Multi-Lap Simultaneous VS)
      // =========================================================================
      if (this.mode === 'race' && game && game.course && Array.isArray(game.course.gates) && game.course.gates.length > 0) {
        const gates = game.course.gates;
        const totalLaps = (game.mp && game.mp.raceLaps) || 3;
        if (this.finishedRace) {
          this.orbitAngle += clampedDt * 0.32;
          const g0 = gates[0];
          this._flyToward(clampedDt, g0.center.x + Math.cos(this.orbitAngle) * 45, g0.center.y + 18, g0.center.z + Math.sin(this.orbitAngle) * 45, {
            maxSpeed: 18,
            stopAtTarget: false,
            world
          });
          this._updatePendulumRope(clampedDt, world);
          return;
        }
        const gt = gates[this.courseGateIdx % gates.length];
        const d = this._flyToward(clampedDt, gt.center.x, gt.center.y, gt.center.z, {
          maxSpeed: 28,
          stopAtTarget: false,
          maxAccel: 16,
          world
        });
        if (d < (gt.radius || 10) * 0.9) {
          this.courseGateIdx++;
          const lapNow = Math.floor(this.courseGateIdx / gates.length);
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
      // 4. MUSICAL HELIPADS (Elimination VS)
      // =========================================================================
      if (this.mode === 'musical_pads' && game && game.musicalPads) {
        const mp = game.musicalPads;
        const livesMap = game.mpadsLives || {};
        if (typeof livesMap[this.id] === 'number' && livesMap[this.id] <= 0) {
          this.orbitAngle += clampedDt * 0.25;
          const cx = mp.centerX || 180;
          const cz = mp.centerZ || 0;
          this._flyToward(clampedDt, cx + Math.cos(this.orbitAngle) * 95, this._getGroundY(cx, cz, world) + 38, cz + Math.sin(this.orbitAngle) * 95, {
            maxSpeed: 16,
            stopAtTarget: false,
            world
          });
          return;
        }
        // Reset cleanly on every new round!
        if (this.lastMpadsRound !== game.mpadsRound) {
          this.lastMpadsRound = game.mpadsRound;
          this.landedOnPad = false;
          this.claimedPadIdx = -1;
          const sp = mp.startPads && mp.startPads[this.slotIdx % Math.max(1, mp.startPads.length)];
          if (sp) {
            this.position.set(sp.x, sp.y + 1.4, sp.z);
            this.velocity.set(0, 0, 0);
          }
        }
        if (game.mpadsPhase === 'countdown') {
          this._parkIdle(clampedDt, this.position.x, this.position.y, this.position.z, this.yaw);
          return;
        }
        const cx = mp.centerX || 180;
        const cz = mp.centerZ || 0;
        if (game.mpadsPhase === 'scramble' && !this.landedOnPad && Array.isArray(mp.pads) && mp.pads.length > 0) {
          let bestPad = null;
          let bestD = 1e9;
          for (let i = 0; i < mp.pads.length; i++) {
            const pd = mp.pads[i];
            if (pd.claimedBy && pd.claimedBy !== this.id) continue;
            const d = Math.hypot(pd.x - this.position.x, pd.z - this.position.z);
            if (d < bestD) {
              bestD = d;
              bestPad = { pad: pd, idx: i };
            }
          }
          if (bestPad) {
            const targetY = bestPad.pad.y + (bestD > 10 ? 10 : 1.35);
            const d = this._flyToward(clampedDt, bestPad.pad.x, targetY, bestPad.pad.z, {
              maxSpeed: 26,
              stopAtTarget: true,
              allowLanding: true,
              decel: 7.0,
              world
            });
            if (d < 2.8 && Math.abs(this.position.y - (bestPad.pad.y + 1.35)) < 1.3 && Math.hypot(this.velocity.x, this.velocity.z) < 2.8) {
              this.landedOnPad = true;
              this.claimedPadIdx = bestPad.idx;
              this.velocity.set(0, 0, 0);
              if (this.onClaimPad) this.onClaimPad(this.id, bestPad.idx);
            }
            this._updatePendulumRope(clampedDt, world);
            return;
          }
        }
        if (this.landedOnPad) {
          this._parkIdle(clampedDt, this.position.x, this.position.y, this.position.z, this.yaw);
          return;
        }
        this.orbitAngle += clampedDt * 0.42 * this.skill;
        const rOrbit = (mp.nfzRadius || 58) + 22;
        const ox = cx + Math.cos(this.orbitAngle) * rOrbit;
        const oz = cz + Math.sin(this.orbitAngle) * rOrbit;
        const oy = this._getGroundY(ox, oz, world) + 22;
        this._flyToward(clampedDt, ox, oy, oz, { maxSpeed: 24, stopAtTarget: false, world });
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 5. WILDFIRE (Co-op) & FIRESTORM (VS)
      // =========================================================================
      if ((this.mode === 'team_wildfire' || this.mode === 'firestorm') && world && world.wildfireLake) {
        const lk = world.wildfireLake;
        if (!this.hasWater) {
          const d = this._flyToward(clampedDt, lk.x, lk.waterY + 13.5, lk.z, { maxSpeed: 26, stopAtTarget: true, world });
          this.ropeLowered = true;
          if (d < 9.0 && this.stateTimer > 1.2) {
            this.hasWater = true;
            this.stateTimer = 0;
          }
        } else {
          // Target real active burning trees in `world.fireTrees` (or spreadFrontCentroid fallback!)
          let fx = null;
          let fz = null;
          if (Array.isArray(world.fireTrees) && world.fireTrees.length > 0) {
            const burning = world.fireTrees.filter((t) => t && t.state === 'burning');
            if (burning.length > 0) {
              const pick = burning[Math.abs((this.slotIdx * 7) + Math.floor(timeSec * 0.2)) % burning.length];
              fx = pick.x;
              fz = pick.z;
            }
          }
          if (fx === null && world.wildfireState && world.wildfireState.spreadFrontCentroid) {
            fx = world.wildfireState.spreadFrontCentroid.x;
            fz = world.wildfireState.spreadFrontCentroid.z;
          }
          if (fx !== null) {
            const fy = this._getGroundY(fx, fz, world) + 18;
            const d = this._flyToward(clampedDt, fx, fy, fz, { maxSpeed: 26, stopAtTarget: true, world });
            if (d < 11.0 && this.dropCooldown <= 0) {
              this.hasWater = false;
              this.dropCooldown = 2.0;
              this.stateTimer = 0;
              if (this.onDouseFire) this.onDouseFire(this.id, fx, fz);
            }
          } else {
            this.orbitAngle += clampedDt * 0.3;
            this._flyToward(clampedDt, lk.x + Math.cos(this.orbitAngle) * 50, lk.waterY + 26, lk.z + Math.sin(this.orbitAngle) * 50, {
              maxSpeed: 20,
              stopAtTarget: false,
              world
            });
          }
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 6. TREE THIEF (VS First to 5)
      // =========================================================================
      if (this.mode === 'tree_thief' && game) {
        const truckPos = this._getTruckDropPos();
        const truckGnd = this._getGroundY(truckPos.x, truckPos.z, world);
        if (game.thiefHolderId === this.id) {
          this.carriedCount = 1;
          this.ropeLowered = true;
          const d = this._flyToward(clampedDt, truckPos.x, truckGnd + 16.0, truckPos.z, {
            maxSpeed: 26,
            stopAtTarget: true,
            decel: 6.5,
            world
          });
          if (d < 5.0 && this.dropCooldown <= 0) {
            this.carriedCount = 0;
            this.dropCooldown = 1.6;
            if (this.onTreeThiefScore) this.onTreeThiefScore(this.id, this.hookPos.clone(), this.hookVel.clone());
          }
        } else if (!game.thiefHolderId) {
          // Race to grab the active golden tree (either loose on ground or in orchardTrees)
          this.carriedCount = 0;
          this.ropeLowered = true;
          let tx = 140;
          let tz = 0;
          if (game.thiefLooseTree && game.thiefLooseTree.mesh) {
            tx = game.thiefLooseTree.mesh.position.x;
            tz = game.thiefLooseTree.mesh.position.z;
          } else if (world && Array.isArray(world.orchardTrees) && game.thiefTreeId !== null) {
            const tr = world.orchardTrees.find((t) => t && t.id === game.thiefTreeId);
            if (tr && tr.position) { tx = tr.position.x; tz = tr.position.z; }
          }
          const ty = this._getGroundY(tx, tz, world) + 14.5;
          const d = this._flyToward(clampedDt, tx, ty, tz, { maxSpeed: 26, stopAtTarget: true, world });
          if (d < 5.5 && this.dropCooldown <= 0) {
            this.carriedCount = 1;
            this.dropCooldown = 1.2;
            if (this.onTreeThiefGrab) this.onTreeThiefGrab(this.id);
          }
        } else {
          // Tail/intercept the current carrier!
          this.carriedCount = 0;
          this.ropeLowered = true;
          const carrierVis = game.mp && game.mp.remoteVisuals && game.mp.remoteVisuals.get(game.thiefHolderId);
          const cp = carrierVis ? carrierVis.root.position : (game.heli ? game.heli.position : truckPos);
          this._flyToward(clampedDt, cp.x + 12, Math.max(this._getGroundY(cp.x, cp.z, world) + 20, cp.y + 4), cp.z + 12, {
            maxSpeed: 25,
            stopAtTarget: false,
            world
          });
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
            const d = this._flyToward(clampedDt, cr.x, cy, cr.z, { maxSpeed: 24, stopAtTarget: true, world });
            if (d < 5.5 && this.stateTimer > 1.3) {
              this.carriedCount = 1;
              this.supplyCrateRef = cr;
              this.stateTimer = 0;
            }
          } else {
            // All crates delivered — RTB!
            this._flyHomeAndLand(clampedDt, world);
          }
        } else {
          const cab = cabins[this.slotIdx % Math.max(1, cabins.length)] || cabins[0];
          if (cab) {
            this.ropeLowered = true;
            const cy = this._getGroundY(cab.x, cab.z, world) + 15.5;
            const d = this._flyToward(clampedDt, cab.x, cy, cab.z, { maxSpeed: 24, stopAtTarget: true, world });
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
      // 8. TOWER STACK (VS 3 Min)
      // =========================================================================
      if (this.mode === 'tower_stack' && game && game.towerStack && Array.isArray(game.towerStack.pads)) {
        const pad = game.towerStack.pads[this.slotIdx % game.towerStack.pads.length];
        if (pad) {
          this.ropeLowered = true;
          if (this.towerStage === 'pickup') {
            const sx = pad.stageX !== undefined ? pad.stageX : (pad.x + 14);
            const sz = pad.stageZ !== undefined ? pad.stageZ : pad.z;
            const sy = this._getGroundY(sx, sz, world) + 14.0;
            const d = this._flyToward(clampedDt, sx, sy, sz, { maxSpeed: 18, stopAtTarget: true, world });
            if (d < 4.0 && this.stateTimer > 1.2) {
              this.carriedCount = 1;
              this.towerStage = 'stack';
              this.stateTimer = 0;
            }
          } else {
            const targetH = (pad.baseY || this._getGroundY(pad.x, pad.z, world)) + 1.0 + this.towerHeight * 2.2 + 13.5;
            const d = this._flyToward(clampedDt, pad.x, targetH, pad.z, { maxSpeed: 14, stopAtTarget: true, decel: 6.5, world });
            if (d < 2.2 && Math.hypot(this.velocity.x, this.velocity.z) < 2.0 && this.stateTimer > 1.2 && this.dropCooldown <= 0) {
              this.carriedCount = 0;
              this.towerHeight += 1;
              this.towerStage = 'pickup';
              this.dropCooldown = 1.6;
              this.stateTimer = 0;
              if (this.onTowerDrop) this.onTowerDrop(this.id, this.slotIdx, this.towerHeight);
            }
          }
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 9. RTB LANDING (when shiftEndingRTB is active in Co-op / Timber Rush!)
      // =========================================================================
      if (game && game.shiftEndingRTB && this.mode !== 'title_demo') {
        this._flyHomeAndLand(clampedDt, world);
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // =========================================================================
      // 10. DEFAULT HARVEST LOOP (Normal Co-op, Timber Rush VS, Title Demo!)
      // =========================================================================
      const truckPos = this._getTruckDropPos();
      const truckGnd = this._getGroundY(truckPos.x, truckPos.z, world);

      if (this.state === 'TAKEOFF') {
        const targetY = this._getGroundY(this.position.x, this.position.z, world) + 22;
        this._flyToward(clampedDt, this.position.x, targetY, this.position.z, { maxSpeed: 10, stopAtTarget: true, world });
        if (this.position.y >= targetY - 2.0 || this.stateTimer > 2.6) {
          this._pickOrchardTarget(world);
          this.state = 'FLY_TO_TREE';
          this.stateTimer = 0;
        }
      } else if (this.state === 'FLY_TO_TREE') {
        this.ropeLowered = true;
        const cruiseY = Math.max(this._getGroundY(this.position.x, this.position.z, world) + 22, this.targetPos.y + 8);
        const dist = Math.hypot(this.targetPos.x - this.position.x, this.targetPos.z - this.position.z);
        const desiredY = dist < 35 ? this.targetPos.y : cruiseY;
        const d = this._flyToward(clampedDt, this.targetPos.x, desiredY, this.targetPos.z, {
          maxSpeed: 25,
          stopAtTarget: true,
          decel: 5.5,
          world
        });
        if (d < 5.5 && Math.hypot(this.velocity.x, this.velocity.z) < 4.5) {
          this.state = 'HOVER_PICKUP';
          this.stateTimer = 0;
        }
      } else if (this.state === 'HOVER_PICKUP') {
        this.ropeLowered = true;
        this._flyToward(clampedDt, this.targetPos.x, this.targetPos.y, this.targetPos.z, {
          maxSpeed: 8,
          stopAtTarget: true,
          decel: 6.0,
          world
        });
        if (this.stateTimer >= 1.65) {
          this.carriedCount = 1;
          this.state = 'FLY_TO_TRUCK';
          this.stateTimer = 0;
        }
      } else if (this.state === 'FLY_TO_TRUCK') {
        this.ropeLowered = true;
        const approachX = truckPos.x + 28;
        const approachZ = truckPos.z + (this.mode === 'title_demo' ? ((this.orbitAngle % 2) - 1) * 8 : 0);
        const distTruck = Math.hypot(truckPos.x - this.position.x, truckPos.z - this.position.z);
        const cruiseY = Math.max(this._getGroundY(this.position.x, this.position.z, world) + 24, truckGnd + 24);
        if (distTruck > 42) {
          this._flyToward(clampedDt, approachX, cruiseY, approachZ, {
            maxSpeed: 25,
            stopAtTarget: false,
            world
          });
        } else {
          this.state = 'FLARE_SWING_DROP';
          this.stateTimer = 0;
        }
      } else if (this.state === 'FLARE_SWING_DROP') {
        this.ropeLowered = true;
        const dropHoverY = truckGnd + 16.2;
        const d = this._flyToward(clampedDt, truckPos.x, dropHoverY, truckPos.z, {
          maxSpeed: 15,
          stopAtTarget: true,
          decel: 6.8,
          allowFlare: true,
          world
        });
        const lx = Math.abs(this.hookPos.x - truckPos.x);
        const lz = Math.abs(this.hookPos.z - truckPos.z);
        const inBed = lx < 2.2 && lz < 7.0;
        if ((inBed || (d < 4.2 && this.stateTimer > 1.2) || this.stateTimer > 5.5) && this.dropCooldown <= 0) {
          const dropPos = this.hookPos.clone();
          const dropVel = this.hookVel.clone();
          this.carriedCount = 0;
          this.dropCooldown = 1.5;
          if (this.onDropTree) {
            this.onDropTree(this.id, dropPos, dropVel, inBed);
          }
          this._pickOrchardTarget(world);
          this.state = 'FLY_TO_TREE';
          this.stateTimer = 0;
        }
      }

      this._updatePendulumRope(clampedDt, world);
    }

    _flyHomeAndLand(dt, world) {
      this.ropeLowered = false;
      this.carriedCount = 0;
      if (this.landedForEnd) {
        this._parkIdle(dt, this.homePadPos.x, this.homePadPos.y, this.homePadPos.z, this.yaw);
        return;
      }
      const d = this._flyToward(dt, this.homePadPos.x, this.homePadPos.y + (Math.hypot(this.homePadPos.x - this.position.x, this.homePadPos.z - this.position.z) > 10 ? 12 : 0.2), this.homePadPos.z, {
        maxSpeed: 22,
        stopAtTarget: true,
        allowLanding: true,
        decel: 6.0,
        world
      });
      if (d < 3.5 && Math.abs(this.position.y - this.homePadPos.y) < 1.6 && Math.hypot(this.velocity.x, this.velocity.z) < 2.5) {
        this.landedForEnd = true;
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
        rl: (this.ropeLowered || this.carriedCount > 0) ? 1 : 0,
        rpm: +this.rotorRpm.toFixed(2),
        col: +this.collective.toFixed(2),
        cr: 0,
        bb: (this.mode === 'team_wildfire' || this.mode === 'firestorm') ? 1 : 0,
        bf: this.hasWater ? 1 : 0,
        sl: 0
      };
    }
  }

  window.AiHeliPilot = AiHeliPilot;
  window.AI_PILOT_CALLSIGNS = AI_CALLSIGNS;
  window.AI_PILOT_FLEET = AI_FLEET_POOL;
})();
