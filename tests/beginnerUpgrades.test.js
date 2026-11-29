import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { EXERCISES, MUSCLES, EQUIPMENT_OPTIONS } from '../js/exerciseData.js';
import { GLOSSARY_TERMS, explainTempo, getGlossaryExplanation } from '../js/glossary.js';
import {
  generateWorkout,
  getSwapAlternatives,
  swapRoutineExercise,
  buildWarmUpAndCoolDown,
  exerciseMatchesEquipment,
  exerciseMatchesDifficulty
} from '../js/workoutEngine.js';
import { StorageManager } from '../js/storage.js';
import { WorkoutPlayer } from '../js/player.js';

const FULL_GYM = ['Bodyweight', 'Pull-Up Bar', 'Dumbbell', 'Barbell', 'Cable', 'Machine'];
const readProjectFile = relPath => fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');

class MockStorage {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return this.store[key] !== undefined ? this.store[key] : null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

function createPlayerHarness({ routine, weightKg = 70, onWorkoutComplete = null } = {}) {
  const bodyEl = { innerHTML: '' };
  const footerEl = { innerHTML: '' };
  const timerBadgeEl = { textContent: '0:00' };
  const titleEl = { textContent: '', setAttribute: () => {} };
  const liveEl = { textContent: '' };
  const modalEl = { classList: { remove: () => {}, add: () => {} } };

  const player = new WorkoutPlayer({
    modalElement: modalEl,
    bodyElement: bodyEl,
    footerElement: footerEl,
    timerBadgeElement: timerBadgeEl,
    titleElement: titleEl,
    liveRegionElement: liveEl,
    getBodyWeightKg: () => weightKg,
    onSessionUpdate: () => {},
    onWorkoutComplete
  });

  if (routine) {
    player.routine = routine;
  }

  return { player, bodyEl, footerEl, liveEl };
}

describe('Beginner Upgrades — Part 1: Plain-English Layer', () => {
  it('Test 1: Glossary defines all 19+ required gym terms in plain English and explains tempo digits', () => {
    const requiredTerms = [
      'sets',
      'reps',
      'tempo',
      '1RM',
      'METs',
      'compound',
      'hypertrophy',
      'circuit-style',
      'intervals',
      'selectorized',
      'plate-loaded',
      'calisthenics',
      'Anterior',
      'Posterior',
      'superset',
      'Push',
      'Pull',
      'Hinge',
      'Squat'
    ];

    requiredTerms.forEach(term => {
      expect(GLOSSARY_TERMS[term]).toBeTruthy();
      expect(GLOSSARY_TERMS[term].summary.length).toBeGreaterThan(15);
    });

    expect(explainTempo('3-1-1-0')).toContain('3 seconds down');
    expect(explainTempo('3-1-1-0')).toContain('1 second pause');
    expect(explainTempo('3-1-1-0')).toContain('1 second up');
    expect(explainTempo('3-1-1-0')).toContain('no pause at the top');

    const tempoInfo = getGlossaryExplanation('tempo', '3-0-1');
    expect(tempoInfo.summary).toContain('3 seconds down');
    expect(tempoInfo.summary).toContain('no pause at the bottom');
    expect(tempoInfo.summary).toContain('1 second up');

    const html = readProjectFile('index.html');
    expect(html).toContain('id="btnOpenGlossary"');
    expect(html).toContain('id="btnOpenGlossaryResults"');
    expect(html).toContain('id="glossaryModal"');
  });

  it('Test 2: Setup mode buttons display plain-English pre-selection 1-liners directly on the cards', () => {
    const html = readProjectFile('index.html');
    expect(html).toContain('Get stronger at a few big lifts');
    expect(html).toContain('Build visible muscle');
    expect(html).toContain('Burn the most calories');
    expect(html).toContain('Build stamina — no weights needed');
  });

  it('Test 3: Muscles use plain-English-first names, map tabs say Front/Back, Experience Level has criteria + comparison, equipment has visual cues', () => {
    expect(MUSCLES.shoulders.name).toBe('Shoulders (Deltoids)');
    expect(MUSCLES.quadriceps.name).toBe('Quads (Quadriceps)');
    expect(MUSCLES.abs.name).toBe('Abs (Abdominals & Core)');
    expect(MUSCLES.glutes.name).toBe('Glutes (Gluteus)');

    const html = readProjectFile('index.html');
    expect(html).toContain('id="btnViewFront"');
    expect(html).toMatch(/id="btnViewFront"[^>]*>[\s\S]*?Front[\s\S]*?<\/button>/);
    expect(html).toMatch(/id="btnViewBack"[^>]*>[\s\S]*?Back[\s\S]*?<\/button>/);
    expect(html).toContain('data-glossary="Anterior"');
    expect(html).toContain('data-glossary="Posterior"');

    expect(html).toContain('less than 3 months of regular training');
    expect(html).toContain('Training regularly for 3+ months');
    expect(html).toContain('Beginner workouts use lighter loads, higher reps and simpler moves');

    const withCues = EQUIPMENT_OPTIONS.filter(o => o.visualCue).map(o => o.key);
    expect(withCues).toEqual(expect.arrayContaining(['Pull-Up Bar', 'Cable', 'Machine']));
  });
});

describe('Beginner Upgrades — Part 2: Load Preference, Logging, 1RM Warning, Strength Reps', () => {
  it('Test 4: Load preference defaults to Light, persists Heavy, never suggests numeric weights, and logs reps + conditional weightKg', () => {
    const store = new MockStorage();
    const mgr = new StorageManager(store);
    expect(mgr.getPreferences().loadPreference).toBe('Light');

    mgr.savePreferences({ loadPreference: 'Heavy' });
    expect(mgr.getPreferences().loadPreference).toBe('Heavy');

    const html = readProjectFile('index.html');
    expect(html).toContain('Load preference — How heavy?');
    expect(html).toContain('id="btnLoadLight"');
    expect(html).toContain('id="btnLoadHeavy"');
    expect(html).toContain('do NOT test your true one-rep max');
    expect(html).toContain('heaviest weight you could lift once with good form');

    // Never suggest a numeric weight recommendation in workoutEngine or main.js
    const engineJs = readProjectFile('js/workoutEngine.js');
    const mainJs = readProjectFile('js/main.js');
    expect(engineJs).not.toMatch(/start with \d+|try \d+\s*(kg|lbs)/i);
    expect(mainJs).not.toMatch(/start with \d+|try \d+\s*(kg|lbs)/i);

    const bwEx = EXERCISES.find(e => e.equipment === 'Bodyweight' && e.difficulty === 'Beginner');
    const dbEx = EXERCISES.find(e => e.equipment === 'Dumbbell' && e.difficulty === 'Beginner');
    const routine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: [],
      selectedEquipment: ['Bodyweight', 'Dumbbell'],
      difficulty: 'Beginner',
      trainingMode: 'muscle_gain',
      loadPreference: 'Light'
    });
    // Force known exercises at slots 0 and 1 for deterministic player UI assertions
    routine.exercises[0].exercise = bwEx;
    routine.exercises[1].exercise = dbEx;

    const { player, bodyEl } = createPlayerHarness({ routine });
    player.currentExerciseIndex = 0;
    player.currentSetIndex = 0;
    player.completeSet();
    expect(player.phase).toBe('log_set');
    expect(bodyEl.innerHTML).toContain('How many reps did you do?');
    expect(bodyEl.innerHTML).not.toContain('What weight (kg)?');

    player.submitSetLog('12', '50'); // Even if passed, Bodyweight ignores weight
    expect(routine.exercises[0].loggedSets[0]).toEqual({ setIndex: 0, reps: 12, weightKg: null });
    expect(player.phase).toBe('rest');

    player.currentExerciseIndex = 1;
    player.currentSetIndex = 0;
    player.completeSet();
    expect(bodyEl.innerHTML).toContain('How many reps did you do?');
    expect(bodyEl.innerHTML).toContain('What weight (kg)?');

    player.submitSetLog('10', '12.5');
    expect(routine.exercises[1].loggedSets[0]).toEqual({ setIndex: 0, reps: 10, weightKg: 12.5 });
  });

  it('Test 5: Beginner Strength prescribes 8-12 reps while Experienced Strength preserves 3-6 rep ranges', () => {
    const begStrength = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Beginner',
      trainingMode: 'strength'
    });
    begStrength.exercises.forEach(item => {
      expect(item.customReps).toBe('8-12 reps');
    });

    const expStrength = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: ['Barbell', 'Dumbbell', 'Machine'],
      difficulty: 'Experienced',
      trainingMode: 'strength'
    });
    let hasLowRepCompound = false;
    expStrength.exercises.forEach(item => {
      expect(item.customReps).not.toBe('8-12 reps');
      if (item.exercise.goalProtocols?.strength?.reps) {
        expect(item.customReps).toBe(item.exercise.goalProtocols.strength.reps);
      }
      if (/3-5|4-6|5-6|3-6/.test(item.customReps)) {
        hasLowRepCompound = true;
      }
    });
    expect(hasLowRepCompound).toBe(true);
  });
});

describe('Beginner Upgrades — Part 3: Swap Button', () => {
  it('Test 6: Swap returns 1 easier + 1 harder strictly within selected gear and level, replacing only the swapped slot', () => {
    const routine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: [],
      selectedEquipment: ['Bodyweight', 'Dumbbell'],
      difficulty: 'Beginner',
      trainingMode: 'muscle_gain'
    });

    const originalSlot0Id = routine.exercises[0].exercise.id;
    const otherIdsBefore = routine.exercises.slice(1).map(i => i.exercise.id);

    const { easier, harder } = getSwapAlternatives(routine.exercises[0].exercise, {
      selectedEquipment: ['Bodyweight', 'Dumbbell'],
      difficulty: 'Beginner',
      excludeIds: routine.exercises.map(i => i.exercise.id)
    });

    expect(easier).toBeTruthy();
    expect(harder).toBeTruthy();
    expect(easier.id).not.toBe(originalSlot0Id);
    expect(harder.id).not.toBe(originalSlot0Id);
    expect(easier.id).not.toBe(harder.id);

    [easier, harder].forEach(alt => {
      expect(exerciseMatchesEquipment(alt, ['Bodyweight', 'Dumbbell'])).toBe(true);
      expect(exerciseMatchesDifficulty(alt, 'Beginner')).toBe(true);
    });

    const swapped = swapRoutineExercise(routine, 0, easier);
    expect(swapped.exercises[0].exercise.id).toBe(easier.id);
    expect(swapped.exercises.slice(1).map(i => i.exercise.id)).toEqual(otherIdsBefore);
    expect(swapped.warmUp.steps[1].title).toContain(easier.name);

    // Bodyweight-only Experienced swap never leaks Barbell/Pull-Up Bar or Beginner exercises
    const expBwEx = EXERCISES.find(
      e => e.equipment === 'Bodyweight' && !e.requiresBarOrFixture && e.difficulty === 'Intermediate'
    );
    const bwAlts = getSwapAlternatives(expBwEx, {
      selectedEquipment: ['Bodyweight'],
      difficulty: 'Experienced',
      excludeIds: [expBwEx.id]
    });
    [bwAlts.easier, bwAlts.harder].filter(Boolean).forEach(alt => {
      expect(exerciseMatchesEquipment(alt, ['Bodyweight'])).toBe(true);
      expect(exerciseMatchesDifficulty(alt, 'Experienced')).toBe(true);
    });
  });
});

describe('Beginner Upgrades — Part 4: Warm-Up, Cool-Down & Safety Line', () => {
  it('Test 7: Results view includes sharp-pain safety check, 5-minute warm-up with first-exercise rehearsal, and muscle-specific cool-down without altering 4/6/8 main counts', () => {
    const html = readProjectFile('index.html');
    expect(html).toContain('Stop if you feel sharp pain. Muscle burn and effort are normal; joint pain is not.');
    expect(html).toContain('id="warmUpContainer"');
    expect(html).toContain('id="coolDownContainer"');

    const routine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: ['chest', 'triceps'],
      selectedEquipment: FULL_GYM,
      difficulty: 'Beginner',
      trainingMode: 'muscle_gain'
    });

    expect(routine.exercises).toHaveLength(6);
    expect(routine.warmUp.steps).toHaveLength(2);
    expect(routine.warmUp.steps[0].title).toContain('2 mins');
    expect(routine.warmUp.steps[1].title).toContain(routine.exercises[0].exercise.name);
    expect(routine.coolDown.stretches.length).toBeGreaterThanOrEqual(2);

    const stretchIds = routine.coolDown.stretches.map(s => s.muscleId);
    expect(stretchIds).toContain('chest');

    const built = buildWarmUpAndCoolDown(routine);
    expect(built.warmUp.steps[1].title).toContain(routine.exercises[0].exercise.name);
  });
});

describe('Beginner Upgrades — Part 5: Progression & History', () => {
  it('Test 8: Saves completed sessions, tracks total & weekly count, gives word-only progression after hitting top twice in a row, and resets cleanly', () => {
    const html = readProjectFile('index.html');
    expect(html).toContain('id="streakBanner"');
    expect(html).toContain('id="btnOpenHistory"');
    expect(html).toContain('id="historyModal"');

    const store = new MockStorage();
    const mgr = new StorageManager(store);

    const mondayMorning = new Date(2026, 10, 23, 9, 0, 0).getTime(); // Mon Nov 23, 2026
    const wednesdayEvening = new Date(2026, 10, 25, 18, 0, 0).getTime(); // Wed Nov 25, 2026
    const priorWeek = new Date(2026, 10, 18, 12, 0, 0).getTime(); // Wed Nov 18, 2026

    // Session 1 (prior week): hit top of 8-12 (12 reps across all 3 sets) at 15 kg
    mgr.saveCompletedSession({
      routineId: 'r-1',
      timestamp: priorWeek,
      title: 'Session 1',
      trainingMode: 'muscle_gain',
      modeDisplay: 'Muscle Gain',
      difficulty: 'Beginner',
      durationSeconds: 1800,
      exercises: [
        {
          id: 'db_bench_press',
          name: 'Dumbbell Bench Press',
          equipment: 'Dumbbell',
          customSets: 3,
          customReps: '8-12 reps',
          sets: [
            { setIndex: 0, reps: 12, weightKg: 15 },
            { setIndex: 1, reps: 12, weightKg: 15 },
            { setIndex: 2, reps: 12, weightKg: 15 }
          ]
        }
      ]
    });

    // After 1st hit: should NOT yet say "go a little heavier" unconditionally
    const afterOne = mgr.getExerciseProgressionSummary('db_bench_press', '8-12 reps', 'Dumbbell');
    expect(afterOne.lastTimeText).toBe('Last time: 15 kg × 12, 12, 12');
    expect(afterOne.hitTopTwice).toBe(false);
    expect(afterOne.nextTimeSuggestion).toContain('same weight');

    // Session 2 (this week): hit top of 8-12 a second time in a row
    mgr.saveCompletedSession({
      routineId: 'r-2',
      timestamp: mondayMorning,
      title: 'Session 2',
      trainingMode: 'muscle_gain',
      modeDisplay: 'Muscle Gain',
      difficulty: 'Beginner',
      durationSeconds: 1900,
      exercises: [
        {
          id: 'db_bench_press',
          name: 'Dumbbell Bench Press',
          equipment: 'Dumbbell',
          customSets: 3,
          customReps: '8-12 reps',
          sets: [
            { setIndex: 0, reps: 12, weightKg: 15 },
            { setIndex: 1, reps: 12, weightKg: 15 },
            { setIndex: 2, reps: 12, weightKg: 15 }
          ]
        },
        {
          id: 'bw_pushup',
          name: 'Push-Up',
          equipment: 'Bodyweight',
          customSets: 2,
          customReps: '8-12 reps',
          sets: [
            { setIndex: 0, reps: 12, weightKg: null },
            { setIndex: 1, reps: 12, weightKg: null }
          ]
        }
      ]
    });

    const afterTwo = mgr.getExerciseProgressionSummary('db_bench_press', '8-12 reps', 'Dumbbell');
    expect(afterTwo.hitTopTwice).toBe(true);
    expect(afterTwo.nextTimeSuggestion).toContain('go a little heavier');
    expect(afterTwo.nextTimeSuggestion).not.toMatch(/\d+\s*(kg|lbs)/i);

    const stats = mgr.getCompletionStats(wednesdayEvening);
    expect(stats).toEqual({ totalCompleted: 2, thisWeekCount: 1, weeklyGoal: 3 });

    // Bodyweight twice-in-a-row progression recommends slower tempo or harder variation
    mgr.saveCompletedSession({
      routineId: 'r-3',
      timestamp: wednesdayEvening - 1000,
      title: 'Session 3',
      trainingMode: 'muscle_gain',
      modeDisplay: 'Muscle Gain',
      difficulty: 'Beginner',
      durationSeconds: 1200,
      exercises: [
        {
          id: 'bw_pushup',
          name: 'Push-Up',
          equipment: 'Bodyweight',
          customSets: 2,
          customReps: '8-12 reps',
          sets: [
            { setIndex: 0, reps: 12, weightKg: null },
            { setIndex: 1, reps: 12, weightKg: null }
          ]
        }
      ]
    });
    const bwProg = mgr.getExerciseProgressionSummary('bw_pushup', '8-12 reps', 'Bodyweight');
    expect(bwProg.hitTopTwice).toBe(true);
    expect(bwProg.nextTimeSuggestion).toContain('harder variation');

    mgr.clearAllData();
    expect(mgr.getCompletedSessions()).toHaveLength(0);
    expect(mgr.getCompletionStats(wednesdayEvening).totalCompleted).toBe(0);
  });
});

describe('Beginner Upgrades — Part 6 & Regressions', () => {
  it('Test 9: Home Zero-Equip excludes Pull-Up Bar, calorie summary cites weight + time + METs, Skip Ex finishes final exercise', () => {
    const mainJs = readProjectFile('js/main.js');
    expect(mainJs).toContain("appState.selectedEquipment = ['Bodyweight']");

    const homeRoutine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: ['Bodyweight'],
      difficulty: 'Beginner',
      trainingMode: 'muscle_gain'
    });
    homeRoutine.exercises.forEach(item => {
      expect(item.exercise.equipment).toBe('Bodyweight');
      expect(item.exercise.requiresBarOrFixture).not.toBe(true);
    });

    let completedSnapshot = null;
    const { player, bodyEl, footerEl } = createPlayerHarness({
      routine: homeRoutine,
      weightKg: 68,
      onWorkoutComplete: snap => {
        completedSnapshot = snap;
      }
    });

    player.currentExerciseIndex = homeRoutine.exercises.length - 1;
    player.totalSeconds = 600;
    player.render();
    expect(footerEl.innerHTML).toContain('id="btnSkipEx"');
    expect(footerEl.innerHTML).not.toContain('id="btnSkipEx" class="opacity-30 pointer-events-none');

    // Tapping Skip Ex on the final exercise finishes the workout & saves session once
    player.skipExercise();
    expect(player.phase).toBe('finished');
    expect(completedSnapshot).toBeTruthy();
    expect(bodyEl.innerHTML).toContain('68 kg');
    expect(bodyEl.innerHTML).toContain('actual workout time');
    expect(bodyEl.innerHTML).toContain('data-glossary="METs"');
  });

  it('Regressions 10–13: Preserves existing preferences/workoutHistory keys and keeps exercise catalog untouched', () => {
    const store = new MockStorage();
    store.setItem(
      'knewbie.preferences.v1',
      JSON.stringify({
        durationMinutes: 60,
        trainingMode: 'muscle_gain',
        difficulty: 'Beginner',
        bodyWeightKg: 74,
        selectedMuscles: ['chest'],
        selectedEquipment: ['Bodyweight', 'Dumbbell']
      })
    );
    const recentTs = Date.now() - 1000;
    store.setItem(
      'knewbie.workoutHistory.v1',
      JSON.stringify([{ timestamp: recentTs, exerciseIds: ['ex-a', 'ex-b'] }])
    );

    const mgr = new StorageManager(store);
    const prefs = mgr.getPreferences();
    expect(prefs.durationMinutes).toBe(60);
    expect(prefs.trainingMode).toBe('muscle_gain');
    expect(prefs.difficulty).toBe('Beginner');
    expect(prefs.bodyWeightKg).toBe(74);
    expect(prefs.selectedMuscles).toEqual(['chest']);
    expect(prefs.selectedEquipment).toEqual(['Bodyweight', 'Dumbbell']);
    expect(prefs.loadPreference).toBe('Light');

    expect(mgr.getWorkoutHistory()).toEqual([{ timestamp: recentTs, exerciseIds: ['ex-a', 'ex-b'] }]);

    // Catalog integrity: >= 150 exercises, binary/level tags intact
    expect(EXERCISES.length).toBeGreaterThanOrEqual(150);
    EXERCISES.forEach(ex => {
      expect(['Beginner', 'Intermediate', 'Advanced']).toContain(ex.difficulty);
    });
  });
});
