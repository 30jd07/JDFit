import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { EXERCISES, MUSCLES, SUBSTITUTION_MAP } from '../js/exerciseData.js';
import { generateWorkout, exerciseMatchesEquipment } from '../js/workoutEngine.js';
import { getExerciseMovementPattern } from '../js/exerciseVisualizer.js';
import { parseTempoTiming } from '../js/exerciseAnimations.js';
import { WorkoutPlayer } from '../js/player.js';
import { StorageManager } from '../js/storage.js';
import { calculateEstimatedCalories } from '../js/utils.js';

const FULL_GYM = ['Bodyweight', 'Pull-Up Bar', 'Dumbbell', 'Barbell', 'Cable', 'Machine'];
const ALL_MUSCLE_IDS = Object.keys(MUSCLES);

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

describe('Part 1 Acceptance Tests (Tests 1–8)', () => {
  it('Test 1: Training Mode shows ONLY 4 options in a 2x2 grid with zero Endurance / Both (Hybrid) in UI or saved data', () => {
    const html = readProjectFile('index.html');
    const mainJs = readProjectFile('js/main.js');
    const engineJs = readProjectFile('js/workoutEngine.js');

    expect(html).toContain('id="modeButtonsGrid" class="grid grid-cols-2 ');
    expect(html).not.toMatch(/id="modeButtonsGrid"[^>]*sm:grid-cols-3/);
    expect(html).toContain('id="btnModeStrength"');
    expect(html).toContain('id="btnModeMuscleGain"');
    expect(html).toContain('id="btnModeFatLoss"');
    expect(html).toContain('id="btnModeCardio"');
    expect(html).not.toContain('btnModeEndurance');
    expect(html).not.toContain('btnModeBoth');

    expect(html).not.toMatch(/\bEndurance\b|Both \(Hybrid\)/i);
    expect(mainJs).not.toMatch(/\bEndurance\b|Both \(Hybrid\)|btnModeEndurance|btnModeBoth/i);
    expect(engineJs).not.toMatch(/\bEndurance\b|Both \(Hybrid\)|isHybrid|blockLabel/i);
  });

  it('Test 2: Experience Level shows ONLY Beginner & Experienced (2-col grid) with zero Intermediate/Advanced in UI or subtitles', () => {
    const html = readProjectFile('index.html');
    const mainJs = readProjectFile('js/main.js');
    const engineJs = readProjectFile('js/workoutEngine.js');
    const playerJs = readProjectFile('js/player.js');

    expect(html).toContain('id="btnDiffBeginner"');
    expect(html).toContain('id="btnDiffExperienced"');
    expect(html).not.toContain('btnDiffIntermediate');
    expect(html).not.toContain('btnDiffAdvanced');

    expect(html).not.toMatch(/\bIntermediate\b|\bAdvanced\b/i);
    expect(mainJs).not.toMatch(/\bIntermediate\b|\bAdvanced\b/i);
    expect(playerJs).not.toMatch(/\bIntermediate\b|\bAdvanced\b/i);
    expect(engineJs).not.toMatch(/Block 1|Endurance/i);

    const routine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced',
      trainingMode: 'fat_loss'
    });
    expect(routine.description).toBe('Experienced · Fat Loss Circuit · 6 Exercises · 45 Mins');
    expect(routine.description).not.toMatch(/Intermediate|Advanced|Endurance|Hybrid/i);
  });

  it('Test 3: Remaining 4 Training Modes preserve exact prescriptions (Strength, Muscle Gain, Fat Loss, Cardio)', () => {
    const base = {
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced'
    };

    const strength = generateWorkout({ ...base, trainingMode: 'strength' });
    strength.exercises.forEach(i => {
      expect(i.isTimed).toBe(false);
      expect(i.customSets).toBe(4);
      expect(i.customRestSeconds).toBeGreaterThanOrEqual(120);
      expect(i.customRestSeconds).toBeLessThanOrEqual(180);
    });

    const muscleGain = generateWorkout({ ...base, trainingMode: 'muscle_gain' });
    muscleGain.exercises.forEach(i => {
      expect(i.isTimed).toBe(false);
      expect(i.customSets).toBe(4);
      expect(i.customRestSeconds).toBeGreaterThanOrEqual(60);
      expect(i.customRestSeconds).toBeLessThanOrEqual(90);
    });

    const fatLoss = generateWorkout({ ...base, trainingMode: 'fat_loss' });
    fatLoss.exercises.forEach(i => {
      expect(i.isTimed).toBe(true);
      expect(i.durationSeconds).toBe(40);
      expect(i.customSets).toBe(4);
      expect(i.customRestSeconds).toBe(20);
    });

    const cardio = generateWorkout({ ...base, trainingMode: 'cardio' });
    cardio.exercises.forEach(i => {
      expect(i.isTimed).toBe(true);
      expect(i.durationSeconds).toBe(60);
      expect(i.customSets).toBe(4);
      expect(i.customRestSeconds).toBe(25);
      expect(i.exercise.equipment).toBe('Bodyweight');
    });
  });

  it('Test 4: Strict binary Experience Level filtering — Beginner ONLY Beginner; Experienced ZERO Beginner across all 4 modes & 15 muscles', () => {
    const modes = ['strength', 'muscle_gain', 'fat_loss', 'cardio'];
    const presets = [FULL_GYM, ['Bodyweight', 'Dumbbell'], ['Bodyweight'], ['Barbell']];

    modes.forEach(trainingMode => {
      presets.forEach(selectedEquipment => {
        const beg = generateWorkout({
          durationMinutes: 45,
          selectedMuscles: [],
          selectedEquipment,
          difficulty: 'Beginner',
          trainingMode
        });
        beg.exercises.forEach(({ exercise, customSets }) => {
          expect(exercise.difficulty).toBe('Beginner');
          expect(customSets).toBeGreaterThanOrEqual(2);
          expect(customSets).toBeLessThanOrEqual(3);
        });

        const exp = generateWorkout({
          durationMinutes: 45,
          selectedMuscles: [],
          selectedEquipment,
          difficulty: 'Experienced',
          trainingMode
        });
        exp.exercises.forEach(({ exercise, customSets }) => {
          expect(exercise.difficulty).not.toBe('Beginner');
          expect(['Intermediate', 'Advanced']).toContain(exercise.difficulty);
          expect(customSets).toBe(4);
        });
      });
    });

    ALL_MUSCLE_IDS.forEach(muscle => {
      const expTargeted = generateWorkout({
        durationMinutes: 45,
        selectedMuscles: [muscle],
        selectedEquipment: FULL_GYM,
        difficulty: 'Experienced',
        trainingMode: 'muscle_gain'
      });
      expTargeted.exercises.forEach(({ exercise }) => {
        expect(exercise.difficulty).not.toBe('Beginner');
      });
    });
  });

  it('Test 5: Single-muscle targeting precision & Full-Body equipment variety hold under Experienced & Beginner', () => {
    ALL_MUSCLE_IDS.forEach(muscle => {
      const exp = generateWorkout({
        durationMinutes: 45,
        selectedMuscles: [muscle],
        selectedEquipment: FULL_GYM,
        difficulty: 'Experienced',
        trainingMode: 'muscle_gain'
      });
      expect(exp.exercises.length).toBe(6);
      const primaryHits = exp.exercises.filter(x => x.exercise.primaryMuscles.includes(muscle)).length;
      const relevantHits = exp.exercises.filter(
        x => x.exercise.primaryMuscles.includes(muscle) || (x.exercise.secondaryMuscles || []).includes(muscle)
      ).length;
      expect(primaryHits).toBeGreaterThanOrEqual(5);
      expect(relevantHits).toBe(6);
    });

    ['Beginner', 'Experienced'].forEach(difficulty => {
      const routine = generateWorkout({
        durationMinutes: 45,
        selectedMuscles: [],
        selectedEquipment: FULL_GYM,
        difficulty,
        trainingMode: 'strength'
      });
      const used = new Set(routine.exercises.map(x => x.exercise.equipment));
      ['Dumbbell', 'Barbell', 'Cable', 'Machine'].forEach(eq => {
        expect(used.has(eq)).toBe(true);
      });
    });
  });

  it('Test 6: Saved data migration maps Endurance -> fat_loss, Both -> strength, Intermediate/Advanced -> Experienced preserving other fields', () => {
    const store = new MockStorage();
    store.setItem(
      'knewbie.preferences.v1',
      JSON.stringify({
        durationMinutes: 60,
        trainingMode: 'endurance',
        difficulty: 'Intermediate',
        bodyWeightKg: 78,
        selectedMuscles: ['lats', 'biceps'],
        selectedEquipment: ['Pull-Up Bar', 'Dumbbell']
      })
    );
    const mgr = new StorageManager(store);
    const p1 = mgr.getPreferences();
    expect(p1.trainingMode).toBe('fat_loss');
    expect(p1.difficulty).toBe('Experienced');
    expect(p1.durationMinutes).toBe(60);
    expect(p1.bodyWeightKg).toBe(78);
    expect(p1.selectedMuscles).toEqual(['lats', 'biceps']);
    expect(p1.selectedEquipment).toEqual(['Pull-Up Bar', 'Dumbbell']);

    store.setItem(
      'knewbie.preferences.v1',
      JSON.stringify({
        durationMinutes: 30,
        trainingMode: 'both',
        difficulty: 'Advanced',
        selectedMuscles: ['chest'],
        selectedEquipment: ['Barbell']
      })
    );
    const p2 = mgr.getPreferences();
    expect(p2.trainingMode).toBe('strength');
    expect(p2.difficulty).toBe('Experienced');
    expect(p2.durationMinutes).toBe(30);
    expect(p2.selectedMuscles).toEqual(['chest']);
    expect(p2.selectedEquipment).toEqual(['Barbell']);
  });

  it('Test 7 & Test 8: Setup screen & responsive phone layout keep 2x2 mode grid, 1x2 level grid, and >=44px tap targets', () => {
    const html = readProjectFile('index.html');
    const css = readProjectFile('css/styles.css');

    expect(html).toContain('viewport-fit=cover');
    expect(css).toContain('overflow-x: clip');
    expect(html).toMatch(/id="modeButtonsGrid"[^>]*grid-cols-2/);
    expect(html).toMatch(/id="btnDiffBeginner"[^>]*min-h-\[44px\]/);
    expect(html).toMatch(/id="btnDiffExperienced"[^>]*min-h-\[44px\]/);
  });
});

describe('Part 2 Acceptance Tests — End-of-Workout Calories Burned (Tests 9–14)', () => {
  const createPlayerStub = ({ weightKg, routine, elapsedSeconds }) => {
    const bodyEl = { innerHTML: '' };
    const footerEl = { innerHTML: '' };
    const modalEl = { classList: { add: () => {}, remove: () => {} } };
    const liveEl = { textContent: '' };

    const player = new WorkoutPlayer({
      modalElement: modalEl,
      bodyElement: bodyEl,
      footerElement: footerEl,
      timerBadgeElement: { textContent: '' },
      titleElement: { textContent: '', setAttribute: () => {} },
      liveRegionElement: liveEl,
      getBodyWeightKg: () => weightKg
    });

    player.routine = routine;
    player.totalSeconds = elapsedSeconds;
    player.phase = 'finished';
    player.render();

    return { bodyHtml: bodyEl.innerHTML, footerHtml: footerEl.innerHTML, player };
  };

  it('Test 9 & Test 14: Setup screen has Your weight (kg) input, saved in storage, reset clears it, and zero calorie numbers on setup or preview', () => {
    const html = readProjectFile('index.html');
    const mainJs = readProjectFile('js/main.js');

    expect(html).toContain('Your body weight (kg)');
    expect(html).toContain('id="inputBodyWeight"');
    expect(html).not.toMatch(/kcal|calories burned/i);
    expect(mainJs).not.toMatch(/kcal|calculateEstimatedCalories/i);

    const store = new MockStorage();
    const mgr = new StorageManager(store);
    mgr.savePreferences({ bodyWeightKg: 73 });
    expect(mgr.getPreferences().bodyWeightKg).toBe(73);

    mgr.clearAllData();
    expect(mgr.getPreferences().bodyWeightKg).toBeNull();
  });

  it('Test 10: Completion summary screen shows ~N kcal, Estimated label, weight note, disclaimer, time, completed counts, and Return CTA', () => {
    const routine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced',
      trainingMode: 'strength'
    });
    routine.exercises.forEach(item => {
      item.completedSets = item.completedSets.map(() => true);
    });

    const { bodyHtml, footerHtml } = createPlayerStub({
      weightKg: 73,
      routine,
      elapsedSeconds: 2700 // 45 mins
    });

    expect(bodyHtml).toContain('Workout complete');
    expect(bodyHtml).toContain('45:00');
    expect(bodyHtml).toContain('6/6 exercises');
    expect(bodyHtml).toContain('24/24 sets logged');
    expect(bodyHtml).toContain('Estimated');
    expect(bodyHtml).toContain('~274 kcal');
    expect(bodyHtml).toContain('Based on 73 kg saved weight');
    expect(bodyHtml).toContain(
      'Estimate based on your weight and how long the session took — your actual burn varies with effort and rest.'
    );
    expect(footerHtml).toContain('Return to Workout View');
  });

  it('Test 11: Blank body weight defaults to 70 kg and explicitly states 70 kg in completion summary', () => {
    const routine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced',
      trainingMode: 'strength'
    });

    const { bodyHtml } = createPlayerStub({
      weightKg: null,
      routine,
      elapsedSeconds: 2700
    });

    expect(bodyHtml).toContain('~263 kcal');
    expect(bodyHtml).toContain('Based on 70 kg default weight');
  });

  it('Test 12: 73 kg across all 4 modes at 45m & 6m matches exact MET calculations', () => {
    const modes45m = [
      ['strength', 274],
      ['muscle_gain', 192],
      ['fat_loss', 411],
      ['cardio', 383]
    ];

    modes45m.forEach(([trainingMode, expectedKcal]) => {
      const routine = generateWorkout({
        durationMinutes: 45,
        selectedMuscles: [],
        selectedEquipment: FULL_GYM,
        difficulty: 'Experienced',
        trainingMode
      });
      const { bodyHtml } = createPlayerStub({
        weightKg: 73,
        routine,
        elapsedSeconds: 45 * 60
      });
      expect(bodyHtml).toContain(`~${expectedKcal} kcal`);
    });

    expect(calculateEstimatedCalories({ trainingMode: 'strength', weightKg: 73, elapsedSeconds: 6 * 60 }).calories).toBe(37);
    expect(calculateEstimatedCalories({ trainingMode: 'fat_loss', weightKg: 73, elapsedSeconds: 6 * 60 }).calories).toBe(55);
  });

  it('Test 13: Calories scale with actual elapsed stopwatch time (38 mins), NOT planned durationMinutes (45 mins)', () => {
    const routine = generateWorkout({
      durationMinutes: 45, // Planned 45m
      selectedMuscles: [],
      selectedEquipment: FULL_GYM,
      difficulty: 'Experienced',
      trainingMode: 'strength'
    });

    const { bodyHtml } = createPlayerStub({
      weightKg: 73,
      routine,
      elapsedSeconds: 38 * 60 // Actual elapsed 38m
    });

    const expectedAt38m = Math.round(5.0 * 73 * (38 / 60)); // 231 kcal
    expect(bodyHtml).toContain(`~${expectedAt38m} kcal`);
    expect(bodyHtml).toContain('38:00');
    expect(bodyHtml).not.toContain('~274 kcal');
  });
});

describe('Existing Catalog, Equipment, Tempo, Movement-Pattern & Mobile Guarantees', () => {
  it('SUBSTITUTION_MAP has valid source and target IDs and Barbell-only never leaks other gear', () => {
    const validIds = new Set(EXERCISES.map(e => e.id));
    Object.entries(SUBSTITUTION_MAP).forEach(([srcId, altIds]) => {
      expect(validIds.has(srcId)).toBe(true);
      altIds.forEach(altId => expect(validIds.has(altId)).toBe(true));
    });

    const modes = ['strength', 'muscle_gain', 'fat_loss'];
    const levels = ['Beginner', 'Experienced'];
    let prevIds = [];

    for (let i = 0; i < 16; i++) {
      const routine = generateWorkout({
        durationMinutes: 45,
        selectedMuscles: i % 3 === 0 ? [] : [ALL_MUSCLE_IDS[i % ALL_MUSCLE_IDS.length]],
        selectedEquipment: ['Barbell'],
        difficulty: levels[i % levels.length],
        trainingMode: modes[i % modes.length],
        previousExerciseIds: prevIds
      });
      prevIds = routine.exercises.map(x => x.exercise.id);

      routine.exercises.forEach(({ exercise }) => {
        expect(['Barbell', 'Bodyweight']).toContain(exercise.equipment);
        expect(exercise.requiresBarOrFixture).toBeFalsy();
      });
    }
  });

  it('unique tempos within movement patterns and accurate biomechanical subType labels', () => {
    const byPattern = {};
    EXERCISES.forEach(ex => {
      byPattern[ex.movementPattern] = byPattern[ex.movementPattern] || [];
      byPattern[ex.movementPattern].push(ex);
    });
    Object.values(byPattern).forEach(list => {
      expect(new Set(list.map(e => e.tempo)).size).toBe(list.length);
    });

    EXERCISES.forEach(ex => {
      const { subType } = getExerciseMovementPattern(ex);
      const lowerName = `${ex.id} ${ex.name}`.toLowerCase();
      if (/wrist-curl|wrist curl/.test(lowerName)) {
        expect(subType).toBe('Wrist Flexion');
      } else if (/shrug/.test(lowerName)) {
        expect(subType).not.toMatch(/Vertical Pull/i);
      }
    });

    const fastFractional = parseTempoTiming('0.6-0-0.6', 'cardio');
    expect(fastFractional.totalMs).toBeLessThan(2000);
  });

  it('zero old brand leaks (JDFit / AtlasFit) across source files and responsive touch targets intact', () => {
    const files = [
      'index.html',
      'css/styles.css',
      'js/main.js',
      'js/player.js',
      'js/workoutEngine.js',
      'js/exerciseData.js',
      'js/exerciseVisualizer.js',
      'js/exerciseAnimations.js',
      'js/storage.js'
    ];
    files.forEach(file => {
      const content = readProjectFile(file);
      expect(content).not.toMatch(/jdfit|atlasfit|\batlas\b/i);
    });

    const html = readProjectFile('index.html');
    expect(html).toContain('h-[100dvh]');
    expect(html).toContain('max-h-[92dvh]');
    expect(html).toMatch(/id="inputBodyWeight"[^>]*inputmode="decimal"/);
    expect(html).toMatch(/id="inputBodyWeight"[^>]*text-base/);
    expect(html).toMatch(/id="inputBodyWeight"[^>]*min-h-\[44px\]/);
  });
});
