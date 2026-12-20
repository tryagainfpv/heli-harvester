/**
 * Heli-Harvest — Realistic AI Helicopter Pilot (`window.AiHeliPilot`)
 *
 * Physically-driven helicopter autopilot with:
 * - Coordinated banked turns (roll into turns, smooth yaw alignment)
 * - Pitch-forward cruise acceleration & nose-up flare speed-bleeding
 * - Smooth vertical collective PD altitude control with terrain clearance
 * - Real 3D pendulum long-line rope & slung-tree swing dynamics
 * - Full harvest loop: Takeoff -> Cruise -> Flare -> Hover Pickup -> Fly to Truck -> Flare-Swing Drop
 * - Multi-mode support for Multiplayer (Normal/Timber Rush, Wildfire/Firestorm, Race, Musical Helipads)
 *   AND Title Screen live background demo fleet!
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
      this.mode = opts.mode || 'normal'; // 'title_demo' | 'normal' | 'timber_rush' | 'team_wildfire' | 'firestorm' | 'race' | 'musical_pads' | ...
      this.skill = opts.skill !== undefined ? opts.skill : (0.85 + Math.random() * 0.28);

      // Flight kinematics
      this.position = (opts.startPos ? opts.startPos.clone() : new THREE.Vector3(0, 18, 0));
      this.velocity = new THREE.Vector3();
      this.yaw = opts.startYaw || 0;
      this.pitch = 0; // +pitch = nose down (forward), -pitch = nose up (flare) in our Euler YXZ convention
      this.roll = 0;  // -roll = bank right, +roll = bank left
      this.quaternion = new THREE.Quaternion();
      this.euler = new THREE.Euler(0, this.yaw, 0, 'YXZ');
      this.collective = 0.55;
      this.rotorRpm = opts.startAirborne ? 1.0 : 0.25;

      // Real pendulum long-line state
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
      this.courseGateIdx = 0;
      this.hasWater = false;
      this.claimedPadIdx = -1;
      this.landedOnPad = false;
      this.eliminated = false;

      // Callbacks for MP / Title Demo integration
      this.onDropTree = opts.onDropTree || null;
      this.onDouseFire = opts.onDouseFire || null;
      this.onClaimPad = opts.onClaimPad || null;

      this._tmpVec = new THREE.Vector3();
      this._tmpQuat = new THREE.Quaternion();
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
      // Pick a real unharvested orchard tree if available, else a valid orchard coordinate
      if (world && Array.isArray(world.orchardTrees) && world.orchardTrees.length > 0) {
        const len = world.orchardTrees.length;
        for (let tries = 0; tries < 18; tries++) {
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

    /**
     * Core realistic helicopter PID flight controller:
     * Steers toward (tx, ty, tz) with coordinated banking, pitch-forward cruise, and nose-up flare braking!
     */
    _flyToward(dt, tx, ty, tz, opts = {}) {
      const maxSpeed = (opts.maxSpeed || 24.0) * this.skill;
      const stopAtTarget = opts.stopAtTarget !== false;
      const allowFlare = opts.allowFlare !== false;
      const maxAccel = opts.maxAccel || 13.5;

      const dx = tx - this.position.x;
      const dz = tz - this.position.z;
      const distH = Math.hypot(dx, dz);

      // Desired horizontal speed profile (bleeds speed smoothly on approach!)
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

      // World horizontal acceleration command
      const kpV = opts.kpV || 1.55;
      let ax = (vDesX - this.velocity.x) * kpV;
      let az = (vDesZ - this.velocity.z) * kpV;
      const aMag = Math.hypot(ax, az);
      if (aMag > maxAccel) {
        ax = (ax / aMag) * maxAccel;
        az = (az / aMag) * maxAccel;
      }

      // Smooth yaw alignment: face direction of travel when moving fast, or face target on approach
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
      const maxYawRate = 1.65;
      const yawRate = THREE.MathUtils.clamp(yawErr * 2.4, -maxYawRate, maxYawRate);
      this.yaw = wrapAngle(this.yaw + yawRate * dt);

      // Project world acceleration onto helicopter local forward (+Z) & right (+X) axes
      // Note: in Heli-Harvest, local +Z is forward when yaw = 0 (Math.sin(yaw), Math.cos(yaw))
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const fwdAcc = ax * sinY + az * cosY;
      const rightAcc = ax * cosY - az * sinY;

      // Compute coordinated turn bank + pitch attitude:
      // +pitch = nose down (accelerate forward), -pitch = nose up (FLARE to bleed speed!)
      // -roll = bank right, +roll = bank left
      let targetPitch = THREE.MathUtils.clamp(fwdAcc * 0.032, allowFlare ? -0.34 : -0.14, 0.28);
      // Add subtle nose-down cruise trim proportional to forward airspeed
      const fwdSpd = this.velocity.x * sinY + this.velocity.z * cosY;
      if (fwdAcc >= -1.0) {
        targetPitch = THREE.MathUtils.clamp(targetPitch + fwdSpd * 0.0045, -0.34, 0.28);
      }
      // Coordinated bank from both lateral acceleration and turn rate * forward speed!
      const centripetal = yawRate * Math.min(fwdSpd, 26) * 0.022;
      const targetRoll = THREE.MathUtils.clamp(-(rightAcc * 0.036 + centripetal), -0.46, 0.46);

      // Smooth cyclic attitude response (realistic inertia, no snapping!)
      const attAlpha = 1 - Math.exp(-5.2 * dt);
      this.pitch = THREE.MathUtils.lerp(this.pitch, targetPitch, attAlpha);
      this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, attAlpha);

      // Integrate horizontal velocity with realistic aerodynamic drag
      this.velocity.x += ax * dt;
      this.velocity.z += az * dt;
      const drag = Math.exp(-0.18 * dt);
      this.velocity.x *= drag;
      this.velocity.z *= drag;

      // Vertical collective PD controller (with subtle realistic flare-ballooning when flaring hard!)
      const flareLift = this.pitch < -0.12 ? Math.min(2.2, (-this.pitch - 0.12) * fwdSpd * 0.45) : 0;
      const altErr = ty - this.position.y;
      const vyDes = THREE.MathUtils.clamp(altErr * 1.45, -7.5, 8.5);
      const ay = THREE.MathUtils.clamp((vyDes - this.velocity.y) * 2.8 + flareLift * 0.35, -11, 13);
      this.velocity.y += ay * dt;
      this.collective = THREE.MathUtils.clamp(0.5 + ay * 0.04, 0.15, 0.95);

      // Integrate position & enforce safe minimum terrain clearance (except when intentionally landing)
      this.position.addScaledVector(this.velocity, dt);
      const gnd = this._getGroundY(this.position.x, this.position.z, opts.world);
      const minAgl = opts.allowLanding ? 1.15 : 6.5;
      if (this.position.y < gnd + minAgl) {
        this.position.y = gnd + minAgl;
        if (this.velocity.y < 0) this.velocity.y = 0;
      }

      // Build orientation quaternion (YXZ: yaw -> pitch -> roll)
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
      // Real 3D pendulum simulation so trees genuinely swing when AI banks & flares!
      this.hookVel.y -= GRAVITY * dt;
      // Aerodynamic drag relative to air
      const airDrag = Math.exp(-(this.carriedCount > 0 ? 0.55 : 0.85) * dt);
      this.hookVel.x *= airDrag;
      this.hookVel.z *= airDrag;
      this.hookPos.addScaledVector(this.hookVel, dt);

      // Enforce inextensible rope length constraint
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
      // Keep hook above terrain
      const gnd = this._getGroundY(this.hookPos.x, this.hookPos.z, world);
      const minY = gnd + (this.carriedCount > 0 ? 3.8 : 0.6);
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

      // Mode-specific AI mission brains
      if (this.mode === 'race' && ctx.course && Array.isArray(ctx.course.gates) && ctx.course.gates.length > 0) {
        const gates = ctx.course.gates;
        const gt = gates[this.courseGateIdx % gates.length];
        const d = this._flyToward(clampedDt, gt.center.x, gt.center.y, gt.center.z, {
          maxSpeed: 28,
          stopAtTarget: false,
          maxAccel: 16,
          world
        });
        if (d < (gt.radius || 10) * 0.85) {
          this.courseGateIdx = (this.courseGateIdx + 1) % gates.length;
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      if (this.mode === 'musical_pads' && ctx.musicalPads) {
        if (this.eliminated) return;
        const mp = ctx.musicalPads;
        const cx = mp.centerX || 180;
        const cz = mp.centerZ || 0;
        if (ctx.mpadsPhase === 'scramble' && !this.landedOnPad && Array.isArray(mp.pads) && mp.pads.length > 0) {
          // Pick nearest unclaimed pad and flare-land onto it!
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
            if (d < 2.6 && Math.abs(this.position.y - (bestPad.pad.y + 1.35)) < 1.2 && Math.hypot(this.velocity.x, this.velocity.z) < 2.5) {
              this.landedOnPad = true;
              this.velocity.set(0, 0, 0);
              if (this.onClaimPad) this.onClaimPad(this.id, bestPad.idx);
            }
            this._updatePendulumRope(clampedDt, world);
            return;
          }
        }
        if (this.landedOnPad) {
          this.velocity.set(0, 0, 0);
          this.pitch *= 0.9;
          this.roll *= 0.9;
          this.euler.set(this.pitch, this.yaw, this.roll, 'YXZ');
          this.quaternion.setFromEuler(this.euler);
          return;
        }
        // Orbit smoothly outside the NFZ while music plays!
        this.orbitAngle += clampedDt * 0.42 * this.skill;
        const rOrbit = (mp.nfzRadius || 58) + 22;
        const ox = cx + Math.cos(this.orbitAngle) * rOrbit;
        const oz = cz + Math.sin(this.orbitAngle) * rOrbit;
        const oy = this._getGroundY(ox, oz, world) + 22;
        this._flyToward(clampedDt, ox, oy, oz, { maxSpeed: 24, stopAtTarget: false, world });
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      if ((this.mode === 'team_wildfire' || this.mode === 'firestorm') && world && world.wildfireLake) {
        const lk = world.wildfireLake;
        if (!this.hasWater) {
          const d = this._flyToward(clampedDt, lk.x, lk.waterY + 13.5, lk.z, { maxSpeed: 26, stopAtTarget: true, world });
          this.ropeLowered = true;
          if (d < 8.5 && this.stateTimer > 1.2) {
            this.hasWater = true;
            this.stateTimer = 0;
          }
        } else {
          // Find an active burning fire cluster
          const fires = (world.wildfireFires || []).filter((f) => f && f.active && f.intensity > 0.15);
          if (fires.length > 0) {
            const f = fires[Math.abs(this.id.charCodeAt(3) || 0) % fires.length];
            const fy = this._getGroundY(f.x, f.z, world) + 18;
            const d = this._flyToward(clampedDt, f.x, fy, f.z, { maxSpeed: 26, stopAtTarget: true, world });
            if (d < 10.5 && this.dropCooldown <= 0) {
              this.hasWater = false;
              this.dropCooldown = 2.0;
              this.stateTimer = 0;
              if (this.onDouseFire) this.onDouseFire(this.id, f.x, f.z);
            }
          } else {
            this.orbitAngle += clampedDt * 0.3;
            this._flyToward(clampedDt, lk.x + Math.cos(this.orbitAngle) * 50, lk.waterY + 26, lk.z + Math.sin(this.orbitAngle) * 50, { maxSpeed: 20, stopAtTarget: false, world });
          }
        }
        this._updatePendulumRope(clampedDt, world);
        return;
      }

      // DEFAULT HARVEST LOOP (Normal Co-op, Timber Rush, Tree Thief, Title Demo!)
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
        // Approach staging point 32m east of the truck so AI lines up a clean flare-swing run!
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
        // Fly toward the trailer at moderate speed, then FLARE nose-up right as we arrive so the tree swings cleanly into the bed!
        const dropHoverY = truckGnd + 16.2;
        const d = this._flyToward(clampedDt, truckPos.x, dropHoverY, truckPos.z, {
          maxSpeed: 15,
          stopAtTarget: true,
          decel: 6.8,
          allowFlare: true,
          world
        });
        const hookDist = Math.hypot(this.hookPos.x - truckPos.x, this.hookPos.z - truckPos.z);
        if ((hookDist < 3.4 || (d < 4.2 && this.stateTimer > 1.2) || this.stateTimer > 5.5) && this.dropCooldown <= 0) {
          const dropPos = this.hookPos.clone();
          const dropVel = this.hookVel.clone();
          this.carriedCount = 0;
          this.dropCooldown = 1.5;
          if (this.onDropTree) {
            this.onDropTree(this.id, dropPos, dropVel, hookDist < 4.5);
          }
          this._pickOrchardTarget(world);
          this.state = 'FLY_TO_TREE';
          this.stateTimer = 0;
        }
      }

      this._updatePendulumRope(clampedDt, world);
    }

    /** Export a compact heli_state packet identical to human players for PeerJS / RemoteHeliVisual! */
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
        bb: 0,
        bf: 0,
        sl: 0
      };
    }
  }

  window.AiHeliPilot = AiHeliPilot;
  window.AI_PILOT_CALLSIGNS = AI_CALLSIGNS;
  window.AI_PILOT_FLEET = AI_FLEET_POOL;
})();
