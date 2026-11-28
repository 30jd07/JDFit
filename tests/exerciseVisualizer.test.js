import { describe, it, expect } from 'vitest';
import {
  getExerciseMovementPattern,
  MOVEMENT_PATTERNS,
  renderExercisePhaseSvg
} from '../js/exerciseVisualizer.js';
import { EXERCISE_ANIMATION_SPECS, parseTempoTiming } from '../js/exerciseAnimations.js';
import { EXERCISES } from '../js/exerciseData.js';

describe('Exercise Biomechanical Visualizer & Movement Patterns', () => {
  it('correctly exports the 6 fundamental movement patterns with rich metadata', () => {
    expect(MOVEMENT_PATTERNS).toHaveProperty('push');
    expect(MOVEMENT_PATTERNS).toHaveProperty('pull');
    expect(MOVEMENT_PATTERNS).toHaveProperty('squat');
    expect(MOVEMENT_PATTERNS).toHaveProperty('hinge');
    expect(MOVEMENT_PATTERNS).toHaveProperty('core');
    expect(MOVEMENT_PATTERNS).toHaveProperty('cardio');

    expect(MOVEMENT_PATTERNS.push.jointActions).toContain('Shoulder');
    expect(MOVEMENT_PATTERNS.pull.jointActions).toContain('retraction');
    expect(MOVEMENT_PATTERNS.squat.jointActions).toContain('knee flexion');
    expect(MOVEMENT_PATTERNS.hinge.jointActions).toContain('Hip flexion');
    expect(MOVEMENT_PATTERNS.core.jointActions).toContain('lumbar stabilization');
  });

  it('categorizes classic push exercises into push movement pattern', () => {
    const bench = getExerciseMovementPattern('barbell-bench-press');
    expect(bench.pattern).toBe('push');
    expect(bench.subType).toBe('Horizontal Press');
    expect(bench.animKey).toBe('bench_press');

    const pushup = getExerciseMovementPattern('pushup-classic');
    expect(pushup.pattern).toBe('push');

    const ohp = getExerciseMovementPattern('overhead-barbell-press');
    expect(ohp.pattern).toBe('push');
    expect(ohp.subType).toBe('Vertical Overhead Press');
  });

  it('categorizes pull exercises into pull movement pattern', () => {
    const pullup = getExerciseMovementPattern('pullups');
    expect(pullup.pattern).toBe('pull');

    const latPull = getExerciseMovementPattern('lat-pulldown');
    expect(latPull.pattern).toBe('pull');

    const bicepCurl = getExerciseMovementPattern('barbell-bicep-curl');
    expect(bicepCurl.pattern).toBe('pull');
    expect(bicepCurl.subType).toBe('Elbow Flexion');
  });

  it('categorizes squat, hinge, core, and cardio patterns accurately', () => {
    const squat = getExerciseMovementPattern('barbell-back-squat');
    expect(squat.pattern).toBe('squat');

    const deadlift = getExerciseMovementPattern('barbell-deadlift');
    expect(deadlift.pattern).toBe('hinge');

    const rdl = getExerciseMovementPattern('romanian-deadlift');
    expect(rdl.pattern).toBe('hinge');

    const plank = getExerciseMovementPattern('plank-classic');
    expect(plank.pattern).toBe('core');

    const burpee = getExerciseMovementPattern('burpees');
    expect(burpee.pattern).toBe('cardio');
  });

  it('ensures every single exercise in EXERCISES maps to a valid movement pattern', () => {
    EXERCISES.forEach(ex => {
      const result = getExerciseMovementPattern(ex);
      expect(['push', 'pull', 'squat', 'hinge', 'core', 'cardio']).toContain(result.pattern);
      expect(result.label).toBeDefined();
      expect(result.tempoGuide).toBeDefined();
      expect(result.breathingGuide).toBeDefined();
      expect(result.animKey).toBeDefined();
    });
  });

  it('gracefully handles unknown or custom exercises using anatomical heuristics', () => {
    const unknownChest = getExerciseMovementPattern({
      id: 'custom-chest-press',
      name: 'Custom Smith Incline',
      primaryMuscles: ['chest']
    });
    expect(unknownChest.pattern).toBe('push');

    const unknownBack = getExerciseMovementPattern({
      id: 'cable-high-row',
      name: 'Cable High Row',
      primaryMuscles: ['lats']
    });
    expect(unknownBack.pattern).toBe('pull');

    const fallbackNull = getExerciseMovementPattern(null);
    expect(fallbackNull.pattern).toBe('push');
  });

  it('Acceptance Test 6: every exercise has a unique animation spec, unique cues, distinct phases, and tempo-matched timing', () => {
    const breakdowns = new Set();
    const breathings = new Set();
    const poseSignatures = new Set();

    EXERCISES.forEach(ex => {
      expect(EXERCISE_ANIMATION_SPECS[ex.id]).toBeDefined();
      expect(ex.biomechanicalBreakdown).toBeTruthy();
      expect(ex.breathingCue).toBeTruthy();

      breakdowns.add(ex.biomechanicalBreakdown);
      breathings.add(ex.breathingCue);

      const spec = EXERCISE_ANIMATION_SPECS[ex.id];
      poseSignatures.add(
        JSON.stringify({
          prop: spec.prop,
          setup: spec.setup,
          stretch: spec.stretch,
          lockout: spec.lockout
        })
      );
    });

    expect(breakdowns.size).toBe(EXERCISES.length);
    expect(breathings.size).toBe(EXERCISES.length);
    expect(poseSignatures.size).toBe(EXERCISES.length);

    // Distinct SVG output between requested exercise pairs
    expect(renderExercisePhaseSvg('pushup-classic', 'stretch')).not.toBe(
      renderExercisePhaseSvg('wide-pushups', 'stretch')
    );
    expect(renderExercisePhaseSvg('air-squats', 'stretch')).not.toBe(
      renderExercisePhaseSvg('dumbbell-walking-lunges', 'stretch')
    );
    expect(renderExercisePhaseSvg('barbell-bicep-curl', 'stretch')).not.toBe(
      renderExercisePhaseSvg('dumbbell-bicep-curl', 'stretch')
    );

    // Setup, Stretch, and Lockout produce distinct frames
    const setupSvg = renderExercisePhaseSvg('barbell-back-squat', 'setup');
    const stretchSvg = renderExercisePhaseSvg('barbell-back-squat', 'stretch');
    const lockoutSvg = renderExercisePhaseSvg('barbell-back-squat', 'lockout');
    expect(setupSvg).not.toBe(stretchSvg);
    expect(stretchSvg).not.toBe(lockoutSvg);

    // Tempo 3-1-1 is visibly slower than 1-0-1
    const slowTempo = parseTempoTiming('3-1-1', 'strength');
    const fastTempo = parseTempoTiming('1-0-1', 'fat_loss');
    expect(slowTempo.totalMs).toBeGreaterThan(fastTempo.totalMs * 1.5);
  });
});
