import { PHYSICS_CONFIG } from '../core/GameConfig';

export interface KinematicInput {
  moveX: number;         // -1, 0, 1
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  touchingFloor: boolean;
  touchingWallLeft: boolean;
  touchingWallRight: boolean;
  inWater: boolean;
  canDoubleJump: boolean;
  isDead: boolean;
  isDashing: boolean;
}

export interface KinematicState {
  vx: number;
  vy: number;
  coyoteTimerMs: number;
  jumpBufferMs: number;
  usedDoubleJump: boolean;
  wallSliding: -1 | 0 | 1;
}

export function createKinematicState(): KinematicState {
  return {
    vx: 0,
    vy: 0,
    coyoteTimerMs: 0,
    jumpBufferMs: 0,
    usedDoubleJump: false,
    wallSliding: 0,
  };
}

export interface KinematicStepResult {
  jumped: boolean;
  doubleJumped: boolean;
  wallJumped: boolean;
}

/**
 * Pure frame-rate independent player movement kinematics.
 * Executed on fixed 60Hz ticks so jump arc and speed are identical across 30/60/120/144/165Hz.
 */
export function stepPlayerKinematics(
  state: KinematicState,
  input: KinematicInput,
  dtSec: number
): KinematicStepResult {
  const res: KinematicStepResult = { jumped: false, doubleJumped: false, wallJumped: false };
  if (input.isDead) {
    state.vx = 0;
    state.vy = 0;
    state.coyoteTimerMs = 0;
    state.jumpBufferMs = 0;
    return res;
  }

  const dtMs = dtSec * 1000;
  if (input.touchingFloor) {
    state.coyoteTimerMs = PHYSICS_CONFIG.coyoteTimeMs;
    state.usedDoubleJump = false;
  } else {
    state.coyoteTimerMs = Math.max(0, state.coyoteTimerMs - dtMs);
  }

  if (input.jumpJustPressed) {
    state.jumpBufferMs = PHYSICS_CONFIG.jumpBufferMs;
  } else {
    state.jumpBufferMs = Math.max(0, state.jumpBufferMs - dtMs);
  }

  // Wall slide detection when airborne and pressing into a wall while falling
  state.wallSliding = 0;
  if (!input.touchingFloor && state.vy > 0 && !input.isDashing) {
    if (input.touchingWallLeft && input.moveX < 0) {
      state.wallSliding = -1;
    } else if (input.touchingWallRight && input.moveX > 0) {
      state.wallSliding = 1;
    }
  }

  // Horizontal acceleration / deceleration
  if (!input.isDashing) {
    const waterMult = input.inWater ? PHYSICS_CONFIG.waterSpeedMult : 1.0;
    const maxSpeed = PHYSICS_CONFIG.runSpeed * waterMult;
    const targetVx = input.moveX * maxSpeed;
    const accel = input.touchingFloor
      ? (input.moveX !== 0 ? PHYSICS_CONFIG.groundAccel : PHYSICS_CONFIG.groundDecel)
      : (input.moveX !== 0 ? PHYSICS_CONFIG.airAccel : PHYSICS_CONFIG.airDecel);
    const maxDelta = accel * dtSec;
    if (state.vx < targetVx) {
      state.vx = Math.min(targetVx, state.vx + maxDelta);
    } else if (state.vx > targetVx) {
      state.vx = Math.max(targetVx, state.vx - maxDelta);
    }
  }

  // Jump execution: ground/coyote -> wall jump -> double jump
  if (state.jumpBufferMs > 0) {
    if (state.coyoteTimerMs > 0) {
      state.vy = PHYSICS_CONFIG.jumpVelocity * (input.inWater ? 0.85 : 1.0);
      state.coyoteTimerMs = 0;
      state.jumpBufferMs = 0;
      res.jumped = true;
    } else if (state.wallSliding !== 0) {
      state.vx = -state.wallSliding * PHYSICS_CONFIG.wallJumpVx;
      state.vy = PHYSICS_CONFIG.wallJumpVy;
      state.wallSliding = 0;
      state.jumpBufferMs = 0;
      res.wallJumped = true;
    } else if (input.canDoubleJump && !state.usedDoubleJump) {
      state.vy = PHYSICS_CONFIG.doubleJumpVelocity * (input.inWater ? 0.85 : 1.0);
      state.usedDoubleJump = true;
      state.jumpBufferMs = 0;
      res.doubleJumped = true;
    }
  }

  // Variable jump height cut on early button release
  if (input.jumpJustReleased && state.vy < 0) {
    state.vy *= PHYSICS_CONFIG.jumpCutMultiplier;
  }

  // Gravity & clamping (cap residual grounded downward contact bias cleanly at 24px/s)
  if (!input.isDashing) {
    if (input.touchingFloor && !res.jumped && !res.wallJumped && !res.doubleJumped && state.vy >= 0) {
      state.vy = 24;
    } else {
      const grav = PHYSICS_CONFIG.gravity * (input.inWater ? PHYSICS_CONFIG.waterGravityMult : 1.0);
      state.vy += grav * dtSec;
      const fallCap = state.wallSliding !== 0
        ? PHYSICS_CONFIG.wallSlideMaxFall
        : PHYSICS_CONFIG.maxFallSpeed * (input.inWater ? 0.55 : 1.0);
      if (state.vy > fallCap) {
        state.vy = fallCap;
      }
    }
  }

  return res;
}
