import { describe, it, expect } from 'vitest';
import { FIXED_DT, PHYSICS_CONFIG } from '../../src/core/GameConfig';
import { createKinematicState, stepPlayerKinematics } from '../../src/player/PlayerPhysics';

describe('PlayerPhysics', () => {
  it('applies coyote time after walking off a ledge', () => {
    const st = createKinematicState();
    stepPlayerKinematics(st, {
      moveX: 1,
      jumpHeld: false,
      jumpJustPressed: false,
      jumpJustReleased: false,
      touchingFloor: true,
      touchingWallLeft: false,
      touchingWallRight: false,
      inWater: false,
      canDoubleJump: false,
      isDead: false,
      isDashing: false,
    }, FIXED_DT);

    // Step 5 frames airborne (~83ms < 115ms coyote time)
    for (let i = 0; i < 5; i++) {
      stepPlayerKinematics(st, {
        moveX: 1,
        jumpHeld: false,
        jumpJustPressed: false,
        jumpJustReleased: false,
        touchingFloor: false,
        touchingWallLeft: false,
        touchingWallRight: false,
        inWater: false,
        canDoubleJump: false,
        isDead: false,
        isDashing: false,
      }, FIXED_DT);
    }

    const res = stepPlayerKinematics(st, {
      moveX: 1,
      jumpHeld: true,
      jumpJustPressed: true,
      jumpJustReleased: false,
      touchingFloor: false,
      touchingWallLeft: false,
      touchingWallRight: false,
      inWater: false,
      canDoubleJump: false,
      isDead: false,
      isDashing: false,
    }, FIXED_DT);

    expect(res.jumped).toBe(true);
    expect(st.vy).toBeLessThan(0);
  });

  it('buffers jump pressed slightly before landing', () => {
    const st = createKinematicState();
    stepPlayerKinematics(st, {
      moveX: 0,
      jumpHeld: true,
      jumpJustPressed: true,
      jumpJustReleased: false,
      touchingFloor: false,
      touchingWallLeft: false,
      touchingWallRight: false,
      inWater: false,
      canDoubleJump: false,
      isDead: false,
      isDashing: false,
    }, FIXED_DT);

    // Land 4 frames later (~66ms < 135ms jump buffer)
    for (let i = 0; i < 3; i++) {
      stepPlayerKinematics(st, {
        moveX: 0,
        jumpHeld: true,
        jumpJustPressed: false,
        jumpJustReleased: false,
        touchingFloor: false,
        touchingWallLeft: false,
        touchingWallRight: false,
        inWater: false,
        canDoubleJump: false,
        isDead: false,
        isDashing: false,
      }, FIXED_DT);
    }

    const landRes = stepPlayerKinematics(st, {
      moveX: 0,
      jumpHeld: true,
      jumpJustPressed: false,
      jumpJustReleased: false,
      touchingFloor: true,
      touchingWallLeft: false,
      touchingWallRight: false,
      inWater: false,
      canDoubleJump: false,
      isDead: false,
      isDashing: false,
    }, FIXED_DT);

    expect(landRes.jumped).toBe(true);
    expect(st.vy).toBeCloseTo(PHYSICS_CONFIG.jumpVelocity + PHYSICS_CONFIG.gravity * FIXED_DT, 4);
  });

  it('produces variable jump height when jump button is released early', () => {
    const simulateJump = (holdFrames: number): number => {
      const st = createKinematicState();
      let y = 0;
      let minY = 0;
      for (let f = 0; f < 45; f++) {
        const res = stepPlayerKinematics(st, {
          moveX: 0,
          jumpHeld: f < holdFrames,
          jumpJustPressed: f === 0,
          jumpJustReleased: f === holdFrames,
          touchingFloor: f === 0,
          touchingWallLeft: false,
          touchingWallRight: false,
          inWater: false,
          canDoubleJump: false,
          isDead: false,
          isDashing: false,
        }, FIXED_DT);
        if (f === 0) expect(res.jumped).toBe(true);
        y += st.vy * FIXED_DT;
        minY = Math.min(minY, y);
      }
      return -minY;
    };

    const tapHeight = simulateJump(3);
    const fullHeight = simulateJump(25);
    expect(fullHeight).toBeGreaterThan(tapHeight * 1.45);
  });

  it('supports double jump and wall jump when unlocked', () => {
    const st = createKinematicState();
    const dj = stepPlayerKinematics(st, {
      moveX: 0,
      jumpHeld: true,
      jumpJustPressed: true,
      jumpJustReleased: false,
      touchingFloor: false,
      touchingWallLeft: false,
      touchingWallRight: false,
      inWater: false,
      canDoubleJump: true,
      isDead: false,
      isDashing: false,
    }, FIXED_DT);
    expect(dj.doubleJumped).toBe(true);
    expect(st.usedDoubleJump).toBe(true);

    // Wall slide & wall jump off right wall
    st.vy = 80;
    const wj = stepPlayerKinematics(st, {
      moveX: 1,
      jumpHeld: true,
      jumpJustPressed: true,
      jumpJustReleased: false,
      touchingFloor: false,
      touchingWallLeft: false,
      touchingWallRight: true,
      inWater: false,
      canDoubleJump: false,
      isDead: false,
      isDashing: false,
    }, FIXED_DT);
    expect(wj.wallJumped).toBe(true);
    expect(st.vx).toBeLessThan(0);
  });

  it('halts all movement when dead', () => {
    const st = createKinematicState();
    st.vx = 150;
    st.vy = -100;
    stepPlayerKinematics(st, {
      moveX: 1,
      jumpHeld: true,
      jumpJustPressed: true,
      jumpJustReleased: false,
      touchingFloor: true,
      touchingWallLeft: false,
      touchingWallRight: false,
      inWater: false,
      canDoubleJump: true,
      isDead: true,
      isDashing: false,
    }, FIXED_DT);
    expect(st.vx).toBe(0);
    expect(st.vy).toBe(0);
  });

  it('maintains refresh-rate independence via fixed timestep accumulator', () => {
    const runAtRefresh = (hz: number): number => {
      const st = createKinematicState();
      let accum = 0;
      let x = 0;
      const frameDt = 1 / hz;
      const totalTime = 1.0;
      const steps = Math.round(totalTime * hz);
      for (let i = 0; i < steps; i++) {
        accum += frameDt;
        while (accum >= FIXED_DT - 1e-9) {
          accum -= FIXED_DT;
          stepPlayerKinematics(st, {
            moveX: 1,
            jumpHeld: false,
            jumpJustPressed: false,
            jumpJustReleased: false,
            touchingFloor: true,
            touchingWallLeft: false,
            touchingWallRight: false,
            inWater: false,
            canDoubleJump: false,
            isDead: false,
            isDashing: false,
          }, FIXED_DT);
          x += st.vx * FIXED_DT;
        }
      }
      return x;
    };

    const d60 = runAtRefresh(60);
    const d120 = runAtRefresh(120);
    const d144 = runAtRefresh(144);
    expect(Math.abs(d60 - d120)).toBeLessThan(3);
    expect(Math.abs(d60 - d144)).toBeLessThan(6);
  });
});
