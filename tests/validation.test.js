import { describe, it, expect } from 'vitest';
import {
  validateWorkoutConfig,
  escapeHtml,
  formatSeconds,
  calculateEstimatedCalories,
  MET_BY_MODE,
  DEFAULT_BODY_WEIGHT_KG
} from '../js/utils.js';

describe('Validation & Utility Tests', () => {
  it('validates workout configuration across the 4 training modes and 2 experience levels', () => {
    for (const trainingMode of ['strength', 'muscle_gain', 'fat_loss', 'cardio']) {
      for (const difficulty of ['Beginner', 'Experienced']) {
        const valid = {
          durationMinutes: 45,
          trainingMode,
          difficulty,
          selectedEquipment: ['Bodyweight', 'Dumbbell'],
          selectedMuscles: ['chest', 'triceps']
        };
        expect(validateWorkoutConfig(valid).isValid).toBe(true);
      }
    }
  });

  it('rejects removed training modes (endurance, both) and removed levels (Intermediate, Advanced)', () => {
    for (const removedMode of ['endurance', 'both']) {
      const res = validateWorkoutConfig({
        durationMinutes: 45,
        trainingMode: removedMode,
        difficulty: 'Experienced',
        selectedEquipment: ['Bodyweight']
      });
      expect(res.isValid).toBe(false);
    }

    for (const removedLevel of ['Intermediate', 'Advanced']) {
      const res = validateWorkoutConfig({
        durationMinutes: 45,
        trainingMode: 'strength',
        difficulty: removedLevel,
        selectedEquipment: ['Bodyweight']
      });
      expect(res.isValid).toBe(false);
    }
  });

  it('rejects invalid session durations', () => {
    const invalid = {
      durationMinutes: 20,
      trainingMode: 'strength',
      difficulty: 'Experienced',
      selectedEquipment: ['Bodyweight']
    };
    const res = validateWorkoutConfig(invalid);
    expect(res.isValid).toBe(false);
    expect(res.error).toContain('session duration');
  });

  it('rejects invalid training modes', () => {
    const invalid = {
      durationMinutes: 45,
      trainingMode: 'powerlifting_invalid',
      difficulty: 'Experienced',
      selectedEquipment: ['Bodyweight']
    };
    const res = validateWorkoutConfig(invalid);
    expect(res.isValid).toBe(false);
    expect(res.error).toContain('training mode');
  });

  it('rejects empty equipment list', () => {
    const invalid = {
      durationMinutes: 45,
      trainingMode: 'strength',
      difficulty: 'Experienced',
      selectedEquipment: []
    };
    const res = validateWorkoutConfig(invalid);
    expect(res.isValid).toBe(false);
    expect(res.error).toContain('equipment');
  });

  it('rejects invalid muscle IDs', () => {
    const invalid = {
      durationMinutes: 45,
      trainingMode: 'strength',
      difficulty: 'Experienced',
      selectedEquipment: ['Bodyweight'],
      selectedMuscles: ['biceps', 'non_existent_muscle_zone']
    };
    const res = validateWorkoutConfig(invalid);
    expect(res.isValid).toBe(false);
    expect(res.error).toContain('Unrecognized target muscle');
  });

  it('escapes dangerous HTML characters safely', () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );
    expect(escapeHtml('Jane & John')).toBe('Jane &amp; John');
  });

  it('formats seconds into MM:SS correctly', () => {
    expect(formatSeconds(0)).toBe('0:00');
    expect(formatSeconds(65)).toBe('1:05');
    expect(formatSeconds(3600)).toBe('60:00');
    expect(formatSeconds(-10)).toBe('0:00');
  });

  it('computes MET-based calorie burn accurately across modes, durations, and 70 kg default', () => {
    expect(MET_BY_MODE).toEqual({
      strength: 5.0,
      muscle_gain: 3.5,
      fat_loss: 7.5,
      cardio: 7.0
    });
    expect(DEFAULT_BODY_WEIGHT_KG).toBe(70);

    // Worked checks at 73 kg, 45 mins (2700s)
    expect(calculateEstimatedCalories({ trainingMode: 'strength', weightKg: 73, elapsedSeconds: 2700 }).calories).toBe(274);
    expect(calculateEstimatedCalories({ trainingMode: 'muscle_gain', weightKg: 73, elapsedSeconds: 2700 }).calories).toBe(192);
    expect(calculateEstimatedCalories({ trainingMode: 'fat_loss', weightKg: 73, elapsedSeconds: 2700 }).calories).toBe(411);
    expect(calculateEstimatedCalories({ trainingMode: 'cardio', weightKg: 73, elapsedSeconds: 2700 }).calories).toBe(383);

    // Quick 6-min tests at 73 kg (360s)
    expect(calculateEstimatedCalories({ trainingMode: 'strength', weightKg: 73, elapsedSeconds: 360 }).calories).toBe(37);
    expect(calculateEstimatedCalories({ trainingMode: 'fat_loss', weightKg: 73, elapsedSeconds: 360 }).calories).toBe(55);

    // Blank/null/invalid weight defaults to 70 kg
    const defaultBurn = calculateEstimatedCalories({ trainingMode: 'strength', weightKg: null, elapsedSeconds: 2700 });
    expect(defaultBurn.isDefaultWeight).toBe(true);
    expect(defaultBurn.effectiveWeightKg).toBe(70);
    expect(defaultBurn.calories).toBe(Math.round(5.0 * 70 * 0.75));
  });
});
