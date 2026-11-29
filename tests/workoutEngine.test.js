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
      difficulty: 'Experienced',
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
      difficulty: 'Experienced',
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
      difficulty: 'Experienced',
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

  it('configures timed minutes in cardio and timed circuits in fat_loss mode', () => {
    const cardioRoutine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: [],
      selectedEquipment: ['Bodyweight'],
      difficulty: 'Beginner',
      trainingMode: 'cardio'
    });

    cardioRoutine.exercises.forEach(item => {
      expect(item.isTimed).toBe(true);
      expect(item.durationSeconds).toBe(60);
      expect(item.customReps).toContain('min');
      expect(item.customRestSeconds).toBe(25);
    });

    const fatLossRoutine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: [],
      selectedEquipment: ['Bodyweight', 'Dumbbell'],
      difficulty: 'Experienced',
      trainingMode: 'fat_loss'
    });

    fatLossRoutine.exercises.forEach(item => {
      expect(item.isTimed).toBe(true);
      expect(item.durationSeconds).toBe(40);
      expect(item.customSets).toBe(4);
      expect(item.customRestSeconds).toBe(20);
    });
  });

  it('prescribes target reps in strength mode', () => {
    const strengthRoutine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: ['chest'],
      selectedEquipment: ['Barbell', 'Dumbbell'],
      difficulty: 'Experienced',
      trainingMode: 'strength'
    });

    strengthRoutine.exercises.forEach(item => {
      expect(item.isTimed).toBe(false);
      expect(item.customReps).toMatch(/reps/i);
      expect(item.customRestSeconds).toBeGreaterThanOrEqual(75);
    });
  });
});

describe('Catalog & Binary Experience Level Guarantees', () => {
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

  it('Variety & Regeneration — consecutive identical configs share <= 2 of 6 exercises with zero duplicates', () => {
    const config = {
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced',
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

  it('Binary Experience Level Filter — Beginner only Beginner (2-3 sets), Experienced zero Beginner (4 sets), <50% overlap', () => {
    const beg = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Beginner',
      trainingMode: 'strength'
    });
    const exp = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced',
      trainingMode: 'strength'
    });

    beg.exercises.forEach(item => {
      expect(item.exercise.difficulty).toBe('Beginner');
      expect(item.customSets).toBeGreaterThanOrEqual(2);
      expect(item.customSets).toBeLessThanOrEqual(3);
    });

    exp.exercises.forEach(item => {
      expect(item.exercise.difficulty).not.toBe('Beginner');
      expect(['Intermediate', 'Advanced']).toContain(item.exercise.difficulty);
      expect(item.customSets).toBe(4);
    });

    const begIds = beg.exercises.map(i => i.exercise.id);
    const expIds = new Set(exp.exercises.map(i => i.exercise.id));
    const overlap = begIds.filter(id => expIds.has(id)).length;
    expect(overlap).toBeLessThan(begIds.length * 0.5);
  });

  it('Training Mode Differentiation across all 4 remaining modes', () => {
    const base = {
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced'
    };

    const strength = generateWorkout({ ...base, trainingMode: 'strength' });
    const muscleGain = generateWorkout({ ...base, trainingMode: 'muscle_gain' });
    const fatLoss = generateWorkout({ ...base, trainingMode: 'fat_loss' });
    const cardio = generateWorkout({ ...base, trainingMode: 'cardio' });

    const sIds = new Set(strength.exercises.map(i => i.exercise.id));
    const flIds = new Set(fatLoss.exercises.map(i => i.exercise.id));
    expect([...sIds].filter(id => flIds.has(id)).length).toBeLessThan(6);

    strength.exercises.forEach(i => {
      expect(i.isTimed).toBe(false);
      expect(i.customSets).toBe(4);
      expect(i.customRestSeconds).toBeGreaterThanOrEqual(120);
    });

    muscleGain.exercises.forEach(i => {
      expect(i.isTimed).toBe(false);
      expect(i.customSets).toBe(4);
      expect(i.customRestSeconds).toBeGreaterThanOrEqual(60);
      expect(i.customRestSeconds).toBeLessThanOrEqual(90);
    });

    fatLoss.exercises.forEach(i => {
      expect(i.isTimed).toBe(true);
      expect(i.customSets).toBe(4);
      expect(i.durationSeconds).toBe(40);
      expect(i.customRestSeconds).toBe(20);
    });

    cardio.exercises.forEach(i => {
      expect(i.isTimed).toBe(true);
      expect(i.customSets).toBe(4);
      expect(i.durationSeconds).toBe(60);
      expect(i.customRestSeconds).toBe(25);
    });
  });

  it('Muscle Targeting Precision — Biceps only & Quads only >= 5 of 6 primary target matches', () => {
    const bicepsRoutine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: ['biceps'],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced',
      trainingMode: 'muscle_gain'
    });
    const bicepPrimaryHits = bicepsRoutine.exercises.filter(i => i.exercise.primaryMuscles.includes('biceps')).length;
    expect(bicepPrimaryHits).toBeGreaterThanOrEqual(5);

    const quadsRoutine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: ['quadriceps'],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced',
      trainingMode: 'strength'
    });
    const quadPrimaryHits = quadsRoutine.exercises.filter(i => i.exercise.primaryMuscles.includes('quadriceps')).length;
    expect(quadPrimaryHits).toBeGreaterThanOrEqual(5);
  });

  it('Equipment Independence & Substitutions — Barbell Full Body keeps lower body; Bodyweight+Dumbbell Beginner uses Dumbbells', () => {
    const barbellFullBody = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: ['Barbell'],
      difficulty: 'Experienced',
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

  it('Full Gym Beginner includes Dumbbell, Barbell, Cable, Machine & lower body', () => {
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

  it('Cardio mode title and subtitle omit equipment and show Experienced/Beginner', () => {
    const cardioRoutine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced',
      trainingMode: 'cardio'
    });

    expect(cardioRoutine.title).not.toMatch(/Bodyweight|Dumbbell|Barbell|Cable|Machine|Pull-Up/i);
    expect(cardioRoutine.description).not.toMatch(/Dumbbell|Barbell|Cable|Machine|Pull-Up/i);
    expect(cardioRoutine.description).toBe('Experienced · HIIT Cardio Circuit · 4 Exercises · 30 Mins');
  });
});
