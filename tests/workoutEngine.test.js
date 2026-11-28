import { describe, it, expect } from 'vitest';
import { generateWorkout, exerciseMatchesEquipment } from '../js/workoutEngine.js';
import { EXERCISES } from '../js/exerciseData.js';

describe('Workout Engine - Equipment Filtering', () => {
  it('allows bodyweight exercise when Bodyweight equipment is selected', () => {
    const pushup = EXERCISES.find(ex => ex.id === 'pushup-classic');
    expect(exerciseMatchesEquipment(pushup, ['Bodyweight'])).toBe(true);
  });

  it('strictly excludes exercises requiring a bar/fixture when Pull-Up Bar is omitted', () => {
    const pullups = EXERCISES.find(ex => ex.id === 'pullups');
    const dips = EXERCISES.find(ex => ex.id === 'dips-chest-focus');

    // User only has Bodyweight (Home Zero Equipment)
    expect(exerciseMatchesEquipment(pullups, ['Bodyweight'])).toBe(false);
    expect(exerciseMatchesEquipment(dips, ['Bodyweight'])).toBe(false);

    // When Pull-Up Bar is selected, it passes
    expect(exerciseMatchesEquipment(pullups, ['Bodyweight', 'Pull-Up Bar'])).toBe(true);
  });

  it('rejects barbell exercises when Barbell is not in equipment list', () => {
    const benchPress = EXERCISES.find(ex => ex.id === 'barbell-bench-press');
    expect(exerciseMatchesEquipment(benchPress, ['Dumbbell', 'Bodyweight'])).toBe(false);
    expect(exerciseMatchesEquipment(benchPress, ['Barbell'])).toBe(true);
  });

  it('returns false for empty equipment selection', () => {
    const pushup = EXERCISES.find(ex => ex.id === 'pushup-classic');
    expect(exerciseMatchesEquipment(pushup, [])).toBe(false);
  });
});

describe('Workout Engine - Routine Generation', () => {
  it('generates a balanced Full-Body workout when no muscles are selected', () => {
    const routine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: ['Bodyweight', 'Dumbbell', 'Barbell', 'Cable', 'Machine'],
      difficulty: 'Intermediate',
      trainingMode: 'strength'
    });

    expect(routine).toBeDefined();
    expect(routine.splitType).toBe('FullBody');
    expect(routine.exercises.length).toBe(6); // 45 mins -> 6 exercises
    expect(routine.title).toContain('Full Body');
  });

  it('scales exercise count strictly based on session duration', () => {
    const r30 = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: ['chest'],
      selectedEquipment: ['Bodyweight', 'Dumbbell'],
      difficulty: 'Beginner',
      trainingMode: 'strength'
    });
    expect(r30.exercises.length).toBe(4);

    const r45 = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: ['chest'],
      selectedEquipment: ['Bodyweight', 'Dumbbell'],
      difficulty: 'Beginner',
      trainingMode: 'strength'
    });
    expect(r45.exercises.length).toBe(6);

    const r60 = generateWorkout({
      durationMinutes: 60,
      selectedMuscles: ['chest'],
      selectedEquipment: ['Bodyweight', 'Dumbbell'],
      difficulty: 'Beginner',
      trainingMode: 'strength'
    });
    expect(r60.exercises.length).toBe(8);
  });

  it('contains zero duplicate exercises within the same routine', () => {
    const routine = generateWorkout({
      durationMinutes: 60,
      selectedMuscles: ['chest', 'triceps', 'shoulders'],
      selectedEquipment: ['Bodyweight', 'Dumbbell', 'Barbell', 'Cable'],
      difficulty: 'Intermediate',
      trainingMode: 'strength'
    });

    const exerciseIds = routine.exercises.map(item => item.exercise.id);
    const uniqueIds = new Set(exerciseIds);
    expect(uniqueIds.size).toBe(exerciseIds.length);
  });

  it('prioritizes compound movements over isolation movements', () => {
    const routine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: ['chest', 'triceps'],
      selectedEquipment: ['Bodyweight', 'Dumbbell', 'Barbell'],
      difficulty: 'Intermediate',
      trainingMode: 'strength'
    });

    const firstExercise = routine.exercises[0].exercise;
    expect(firstExercise.mechanics).toBe('Compound');
  });

  it('strictly adheres to pure At-Home zero-equipment constraints', () => {
    const routine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: ['lats', 'upper_back'],
      selectedEquipment: ['Bodyweight'], // Pure Home mode
      difficulty: 'Beginner',
      trainingMode: 'strength'
    });

    routine.exercises.forEach(item => {
      expect(item.exercise.equipment).toBe('Bodyweight');
      expect(item.exercise.requiresBarOrFixture).toBeFalsy();
    });
  });

  it('configures timed minutes for bodyweight in endurance and cardio modes', () => {
    const enduranceRoutine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: ['chest'],
      selectedEquipment: ['Bodyweight'],
      difficulty: 'Beginner',
      trainingMode: 'endurance'
    });

    const bodyweightItem = enduranceRoutine.exercises.find(i => i.exercise.equipment === 'Bodyweight');
    expect(bodyweightItem).toBeDefined();
    expect(bodyweightItem.isTimed).toBe(true);
    expect(bodyweightItem.durationSeconds).toBe(60);
    expect(bodyweightItem.customReps).toContain('min');
  });

  it('prescribes target reps in strength mode', () => {
    const strengthRoutine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: ['chest'],
      selectedEquipment: ['Barbell', 'Dumbbell'],
      difficulty: 'Intermediate',
      trainingMode: 'strength'
    });

    strengthRoutine.exercises.forEach(item => {
      expect(item.isTimed).toBe(false);
      expect(item.customReps).toMatch(/reps/i);
      expect(item.customRestSeconds).toBeGreaterThanOrEqual(75);
    });
  });

  it('configures hybrid mode with strength in first half and endurance in second half', () => {
    const hybridRoutine = generateWorkout({
      durationMinutes: 45, // 6 exercises
      selectedMuscles: ['quadriceps', 'glutes', 'abs'],
      selectedEquipment: ['Bodyweight'],
      difficulty: 'Beginner',
      trainingMode: 'both'
    });

    // First half strength
    expect(hybridRoutine.exercises[0].isTimed).toBe(false);
    expect(hybridRoutine.exercises[0].block).toBe('strength');
    // Second half conditioning
    const lastIdx = hybridRoutine.exercises.length - 1;
    expect(hybridRoutine.exercises[lastIdx].isTimed).toBe(true);
    expect(hybridRoutine.exercises[lastIdx].block).toBe('conditioning');
  });
});

describe('FIX 1–6 & Acceptance Criteria Verification', () => {
  const FULL_GYM = ['Bodyweight', 'Pull-Up Bar', 'Dumbbell', 'Barbell', 'Cable', 'Machine'];

  it('Library Requirement: >= 150 exercises and >= 8 primary exercises for each of the 15 muscle groups with full metadata', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(150);

    const muscleIds = [
      'chest', 'lats', 'upper_back', 'traps', 'shoulders',
      'biceps', 'triceps', 'forearms', 'abs', 'obliques',
      'lower_back', 'glutes', 'quadriceps', 'hamstrings', 'calves'
    ];
    expect(muscleIds.length).toBe(15);

    muscleIds.forEach(m => {
      const count = EXERCISES.filter(ex => ex.primaryMuscles.includes(m)).length;
      expect(count).toBeGreaterThanOrEqual(8);
    });

    EXERCISES.forEach(ex => {
      expect(ex.name).toBeTruthy();
      expect(ex.primaryMuscles.length).toBeGreaterThan(0);
      expect(Array.isArray(ex.secondaryMuscles)).toBe(true);
      expect([
        'horizontal push',
        'horizontal pull',
        'vertical push',
        'vertical pull',
        'knee-dominant',
        'hip-dominant',
        'core stability',
        'conditioning'
      ]).toContain(ex.movementPattern);
      expect(ex.equipment).toBeTruthy();
      expect(['Beginner', 'Intermediate', 'Advanced']).toContain(ex.difficulty);
      expect(['unilateral', 'bilateral']).toContain(ex.laterality);
      expect(['Compound', 'Isolation']).toContain(ex.mechanics);
    });
  });

  it('Acceptance Test 1: Variety & Regeneration — consecutive identical configs share <= 2 of 6 exercises with zero duplicates', () => {
    const config = {
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Intermediate',
      trainingMode: 'strength'
    };

    const r1 = generateWorkout(config);
    const r2 = generateWorkout({ ...config, previousExerciseIds: r1.exercises.map(i => i.exercise.id) });

    const ids1 = r1.exercises.map(i => i.exercise.id);
    const ids2 = r2.exercises.map(i => i.exercise.id);

    expect(new Set(ids1).size).toBe(6);
    expect(new Set(ids2).size).toBe(6);

    const shared = ids1.filter(id => ids2.includes(id));
    expect(shared.length).toBeLessThanOrEqual(2);
    expect(ids1).not.toEqual(ids2);
  });

  it('Acceptance Test 2: Experience Level Filter — Beginner only Beginner (2-3 sets), Advanced zero Beginner (4-5 sets), <50% overlap', () => {
    const beg = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Beginner',
      trainingMode: 'strength'
    });
    const adv = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Advanced',
      trainingMode: 'strength'
    });

    beg.exercises.forEach(item => {
      expect(item.exercise.difficulty).toBe('Beginner');
      expect(item.customSets).toBeGreaterThanOrEqual(2);
      expect(item.customSets).toBeLessThanOrEqual(3);
    });

    adv.exercises.forEach(item => {
      expect(item.exercise.difficulty).not.toBe('Beginner');
      expect(['Intermediate', 'Advanced']).toContain(item.exercise.difficulty);
      expect(item.customSets).toBeGreaterThanOrEqual(4);
      expect(item.customSets).toBeLessThanOrEqual(5);
    });

    const begIds = beg.exercises.map(i => i.exercise.id);
    const advIds = new Set(adv.exercises.map(i => i.exercise.id));
    const overlap = begIds.filter(id => advIds.has(id)).length;
    expect(overlap).toBeLessThan(begIds.length * 0.5);
  });

  it('Acceptance Test 3: Training Mode Differentiation + ALL Endurance exercises (including Barbell) are timed with short rests', () => {
    const base = {
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Intermediate'
    };

    const strength = generateWorkout({ ...base, trainingMode: 'strength' });
    const muscleGain = generateWorkout({ ...base, trainingMode: 'muscle_gain' });
    const endurance = generateWorkout({ ...base, trainingMode: 'endurance' });
    const fatLoss = generateWorkout({ ...base, trainingMode: 'fat_loss' });

    const sIds = new Set(strength.exercises.map(i => i.exercise.id));
    const eIds = new Set(endurance.exercises.map(i => i.exercise.id));
    const overlapSE = [...sIds].filter(id => eIds.has(id)).length;
    expect(overlapSE).toBeLessThan(6);

    strength.exercises.forEach(i => {
      expect(i.isTimed).toBe(false);
      expect(i.customRestSeconds).toBeGreaterThanOrEqual(120);
    });

    muscleGain.exercises.forEach(i => {
      expect(i.isTimed).toBe(false);
      expect(i.customRestSeconds).toBeGreaterThanOrEqual(60);
      expect(i.customRestSeconds).toBeLessThanOrEqual(105);
    });

    // Endurance: EVERY exercise (including Barbell) is timed with short rest (30-45s)
    const enduranceBarbellOnly = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: ['chest', 'quadriceps'],
      selectedEquipment: ['Barbell'],
      difficulty: 'Intermediate',
      trainingMode: 'endurance'
    });
    [...endurance.exercises, ...enduranceBarbellOnly.exercises].forEach(i => {
      expect(i.isTimed).toBe(true);
      expect(i.durationSeconds).toBe(60);
      expect(i.customRestSeconds).toBeGreaterThanOrEqual(30);
      expect(i.customRestSeconds).toBeLessThanOrEqual(45);
    });

    fatLoss.exercises.forEach(i => {
      expect(i.isTimed).toBe(true);
      expect(i.durationSeconds).toBeLessThanOrEqual(45);
      expect(i.customRestSeconds).toBeLessThanOrEqual(25);
    });
  });

  it('Acceptance Test 4: Muscle Targeting Precision — Biceps only & Quads only >= 4 of 6 primary target matches', () => {
    const bicepsRoutine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: ['biceps'],
      selectedEquipment: FULL_GYM,
      difficulty: 'Intermediate',
      trainingMode: 'muscle_gain'
    });
    const bicepPrimaryHits = bicepsRoutine.exercises.filter(i => i.exercise.primaryMuscles.includes('biceps')).length;
    expect(bicepPrimaryHits).toBeGreaterThanOrEqual(4);

    const quadsRoutine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: ['quadriceps'],
      selectedEquipment: FULL_GYM,
      difficulty: 'Intermediate',
      trainingMode: 'strength'
    });
    const quadPrimaryHits = quadsRoutine.exercises.filter(i => i.exercise.primaryMuscles.includes('quadriceps')).length;
    expect(quadPrimaryHits).toBeGreaterThanOrEqual(4);
  });

  it('Acceptance Test 5: Equipment Independence & Substitutions — Barbell Full Body keeps lower body; Bodyweight+Dumbbell Beginner uses Dumbbells', () => {
    const barbellFullBody = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: ['Barbell'],
      difficulty: 'Intermediate',
      trainingMode: 'strength'
    });
    const hasLowerBody = barbellFullBody.exercises.some(i =>
      ['knee-dominant', 'hip-dominant'].includes(i.exercise.movementPattern) ||
      i.exercise.primaryMuscles.some(m => ['quadriceps', 'hamstrings', 'glutes'].includes(m))
    );
    expect(hasLowerBody).toBe(true);
    expect(barbellFullBody.title).not.toContain('Barbell');

    const bwDbBeginner = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: ['Bodyweight', 'Dumbbell'],
      difficulty: 'Beginner',
      trainingMode: 'strength'
    });
    const dbCount = bwDbBeginner.exercises.filter(i => i.exercise.equipment === 'Dumbbell').length;
    expect(dbCount).toBeGreaterThanOrEqual(2);
  });

  it('Acceptance Test 7: Full Gym Beginner includes Dumbbell, Barbell, Cable, Machine & lower body', () => {
    const fullGymBeg = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Beginner',
      trainingMode: 'strength'
    });

    const equipUsed = new Set(fullGymBeg.exercises.map(i => i.exercise.equipment));
    expect(equipUsed.has('Dumbbell')).toBe(true);
    expect(equipUsed.has('Barbell')).toBe(true);
    expect(equipUsed.has('Cable')).toBe(true);
    expect(equipUsed.has('Machine')).toBe(true);

    const hasLowerBody = fullGymBeg.exercises.some(i =>
      ['knee-dominant', 'hip-dominant'].includes(i.exercise.movementPattern)
    );
    expect(hasLowerBody).toBe(true);
  });

  it('Acceptance Test 8b: Cardio mode title and subtitle omit equipment', () => {
    const cardioRoutine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Intermediate',
      trainingMode: 'cardio'
    });

    expect(cardioRoutine.title).not.toMatch(/Bodyweight|Dumbbell|Barbell|Cable|Machine|Pull-Up/i);
    expect(cardioRoutine.description).not.toMatch(/Dumbbell|Barbell|Cable|Machine|Pull-Up/i);
    expect(cardioRoutine.description).toContain('Intermediate');
  });
});
