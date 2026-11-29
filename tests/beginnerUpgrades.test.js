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

function createPlayerHarness({ routine, weightKg = 70 } = {}) {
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
    onSessionUpdate: () => {}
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

  it('Test 2: Setup mode buttons include plain-English 1-liners shown only on the selected mode', () => {
    const html = readProjectFile('index.html');
    expect(html).toContain('Get stronger at a few big lifts');
    expect(html).toContain('Build visible muscle');
    expect(html).toContain('Burn the most energy');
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
    expect(GLOSSARY_TERMS.Anterior).toBeTruthy();
    expect(GLOSSARY_TERMS.Posterior).toBeTruthy();

    expect(html).toContain('less than 3 months of regular training');
    expect(html).toContain('Training regularly for 3+ months');
    expect(html).toContain('Beginner workouts use lighter loads, higher reps and simpler moves');

    const withCues = EQUIPMENT_OPTIONS.filter(o => o.visualCue).map(o => o.key);
    expect(withCues).toEqual(expect.arrayContaining(['Pull-Up Bar', 'Cable', 'Machine']));
  });
});

describe('Beginner Upgrades — Part 2: Logging, 1RM Warning, Strength Reps', () => {
  it('Test 4: Load Preference is completely removed, never suggests numeric weights, and logs reps + conditional weightKg', () => {
    const html = readProjectFile('index.html');
    const engineJs = readProjectFile('js/workoutEngine.js');
    const mainJs = readProjectFile('js/main.js');
    const playerJs = readProjectFile('js/player.js');
    const storageJs = readProjectFile('js/storage.js');

    [html, engineJs, mainJs, playerJs].forEach(src => {
      expect(src).not.toContain('loadPreference');
    });
    expect(storageJs).not.toContain("loadPreference:");
    expect(storageJs).toContain("delete merged.loadPreference");

    [html, engineJs, mainJs, playerJs, storageJs].forEach(src => {
      expect(src).not.toContain('btnLoadLight');
      expect(src).not.toContain('btnLoadHeavy');
      expect(src).not.toContain('helpLoadPref');
      expect(src).not.toContain('(Light)');
      expect(src).not.toContain('(Heavy)');
    });
    expect(html).not.toContain('Load preference');

    expect(html).toContain('do NOT test your true one-rep max');
    expect(html).toContain('heaviest weight you could lift once with good form');

    // Never suggest a numeric weight recommendation in workoutEngine or main.js
    expect(engineJs).not.toMatch(/start with \d+|try \d+\s*(kg|lbs)/i);
    expect(mainJs).not.toMatch(/start with \d+|try \d+\s*(kg|lbs)/i);

    const bwEx = EXERCISES.find(e => e.equipment === 'Bodyweight' && e.difficulty === 'Beginner');
    const dbEx = EXERCISES.find(e => e.equipment === 'Dumbbell' && e.difficulty === 'Beginner');
    const routine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: [],
      selectedEquipment: ['Bodyweight', 'Dumbbell'],
      difficulty: 'Beginner',
      trainingMode: 'muscle_gain'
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

describe('Text Streamlining & History Removal — Acceptance Tests 1–9', () => {
  it('AT1: "A newbie who knows." appears once in header only; sub-heading is concise (<=10 words)', () => {
    const html = readProjectFile('index.html');
    const matches = html.match(/A newbie who knows\./g) || [];
    // Once in visible body (header); meta description/og:description also carry brand tagline in <head>
    const bodyHtml = html.split('<body')[1] || '';
    const bodyMatches = bodyHtml.match(/A newbie who knows\./g) || [];
    expect(bodyMatches).toHaveLength(1);
    expect(matches.length).toBeGreaterThanOrEqual(1);

    const subMatch = bodyHtml.match(/Generate Your Workout[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/);
    expect(subMatch).toBeTruthy();
    const subText = subMatch[1].trim();
    expect(subText).toBe("Pick your options — we'll build your routine.");
    expect(subText.split(/\s+/).length).toBeLessThanOrEqual(10);

    expect(bodyHtml).toContain('© 2026 Knewbie');
    expect(bodyHtml).not.toMatch(/© 2026 Knewbie[\s\S]*A newbie who knows\./);
  });

  it('AT2: Setup screen hides helper sentences behind "?" toggles and hides unselected option descriptions', () => {
    const html = readProjectFile('index.html');
    const mainJs = readProjectFile('js/main.js');

    expect(html).not.toContain('id="modeDesc"');
    expect(html).not.toContain('id="equipSubtitle"');
    expect(html).not.toContain('Anatomical terms:');

    ['helpDuration', 'helpMode', 'helpMuscles', 'helpDifficulty', 'helpEquipment', 'helpBodyWeight'].forEach(
      helpId => {
        expect(html).toContain(`data-help-target="${helpId}"`);
        expect(html).toMatch(new RegExp(`id="${helpId}"[^>]*class="[^"]*hidden`));
      }
    );

    // Unselected mode and difficulty descriptions are hidden in HTML & toggled in JS
    expect(html).toContain('class="mode-oneliner hidden');
    expect(html).toContain('class="diff-desc hidden');
    expect(mainJs).toContain('isChecked\n            ? `<span class="equip-desc');

    expect(html).toContain('Your body weight (kg)');
    expect(html).toContain('placeholder="70 (default)"');
  });

  it('AT3: Collapsed workout cards omit Rep Protocol, level badge, Tempo/laterality, PRESCRIPTION, Compound badge, and Effort cue', () => {
    const mainJs = readProjectFile('js/main.js');
    const cardSection = mainJs.slice(
      mainJs.indexOf('routine.exercises.forEach((item, idx) =>'),
      mainJs.indexOf('// Swap Drawer Logic')
    );

    expect(cardSection).not.toContain('Rep Protocol');
    expect(cardSection).not.toContain('Timed Interval');
    expect(cardSection).not.toContain('PRESCRIPTION');
    expect(cardSection).not.toContain('ex.difficulty');
    expect(cardSection).not.toContain('ex.tempo');
    expect(cardSection).not.toContain('ex.laterality');
    expect(cardSection).not.toContain('ex.mechanics');
    expect(cardSection).not.toContain('loadHint');
    expect(cardSection).not.toContain('Last time');
    expect(cardSection).not.toContain('Next time');
    expect(cardSection).toContain('Know your form');
    expect(cardSection).toContain('Swap');
    expect(cardSection).toContain("Can't do this?");
    expect(cardSection).toContain('Form Cue:');
  });

  it('AT4: Results header shows one summary line (with level once) and one fixed effort cue', () => {
    const html = readProjectFile('index.html');
    const mainJs = readProjectFile('js/main.js');

    expect(html).not.toContain('id="resultsMetaBadge"');
    expect(html).toContain('id="resultsSub"');
    expect(html).toContain('id="resultsEffortCue"');
    expect(mainJs).toContain("effortEl.textContent = 'Finish every set feeling you had a few reps left.';");
    expect(mainJs).not.toContain('Heavy effort:');
    expect(mainJs).not.toContain('Light effort:');
  });

  it('AT5: "Know your form" visualizer shows Setup/Stretch/Lockout/Loop + Tempo/laterality/Compound + Mechanics + Breathing Cue with no Form Cue or Effort cue', () => {
    const visJs = readProjectFile('js/exerciseVisualizer.js');
    expect(visJs).toContain('1. Setup');
    expect(visJs).toContain('2. Stretch');
    expect(visJs).toContain('3. Lockout');
    expect(visJs).toContain('Loop ↺');
    expect(visJs).toContain('Mechanics');
    expect(visJs).toContain('Breathing Cue:');
    expect(visJs).toContain('compactForPlayer');
    expect(visJs).not.toContain('Form Cue');
    expect(visJs).not.toContain('last couple of reps');
  });

  it('AT6: Guided Player exercise view removes Effort cue, Tempo, Target label, pattern/equipment; summary has Volume & collapsed "See breakdown"', () => {
    const routine = generateWorkout({
      durationMinutes: 30,
      selectedMuscles: [],
      selectedEquipment: ['Bodyweight', 'Dumbbell'],
      difficulty: 'Beginner',
      trainingMode: 'muscle_gain'
    });
    const dbEx = EXERCISES.find(e => e.equipment === 'Dumbbell' && e.difficulty === 'Beginner');
    routine.exercises[0].exercise = dbEx;

    const { player, bodyEl, footerEl } = createPlayerHarness({ routine, weightKg: 68 });
    player.currentExerciseIndex = 0;
    player.currentSetIndex = 0;
    player.totalSeconds = 600;
    player.render();

    expect(bodyEl.innerHTML).toContain(dbEx.name);
    expect(bodyEl.innerHTML).toContain('Form Cue:');
    expect(bodyEl.innerHTML).not.toContain('Target');
    expect(bodyEl.innerHTML).not.toContain('Tempo');
    expect(bodyEl.innerHTML).not.toContain('Bilateral');
    expect(bodyEl.innerHTML).not.toContain('Unilateral');
    expect(bodyEl.innerHTML).not.toContain('Light effort');
    expect(bodyEl.innerHTML).not.toContain('Heavy effort');
    expect(footerEl.innerHTML).toContain('id="btnPrevEx"');
    expect(footerEl.innerHTML).toContain('id="btnCompleteSet"');
    expect(footerEl.innerHTML).toContain('id="btnSkipEx"');

    // Log a weighted set, then skip to finish and inspect summary
    player.completeSet();
    player.submitSetLog('10', '20');
    expect(player.phase).toBe('rest');

    player.currentExerciseIndex = routine.exercises.length - 1;
    player.skipExercise();
    expect(player.phase).toBe('finished');

    expect(bodyEl.innerHTML).toContain('id="summaryTotalTime"');
    expect(bodyEl.innerHTML).toContain('id="summaryCompletedCount"');
    expect(bodyEl.innerHTML).toContain('id="summaryVolumeValue"');
    expect(bodyEl.innerHTML).toContain('200 kg');
    expect(bodyEl.innerHTML).toContain('id="summaryCaloriesValue"');
    expect(bodyEl.innerHTML).toContain('68 kg');
    expect(bodyEl.innerHTML).toContain('data-glossary="METs"');
    expect(bodyEl.innerHTML).toContain('id="btnToggleSummaryBreakdown"');
    expect(bodyEl.innerHTML).toContain('See breakdown');
    expect(bodyEl.innerHTML).toMatch(/id="summaryBreakdownBox" class="hidden/);
  });

  it('AT7: Warm-up renders 2 short lines and Cool-Down hides stretch instructions behind tap', () => {
    const mainJs = readProjectFile('js/main.js');
    const routine = generateWorkout({
      durationMinutes: 45,
      selectedMuscles: ['chest', 'triceps'],
      selectedEquipment: FULL_GYM,
      difficulty: 'Beginner',
      trainingMode: 'muscle_gain'
    });

    expect(routine.warmUp.steps[0].title).toBe('2 mins light movement');
    expect(routine.warmUp.steps[1].title).toBe(`3 mins practice: ${routine.exercises[0].exercise.name}`);
    expect(mainJs).toContain('class="cooldown-stretch-cue hidden');
    expect(mainJs).toContain("cueEl.classList.toggle('hidden')");
  });

  it('AT8 & AT9: History feature is completely removed while preferences, workoutHistory, and Home Zero-Equip regressions pass', () => {
    const html = readProjectFile('index.html');
    const mainJs = readProjectFile('js/main.js');
    const playerJs = readProjectFile('js/player.js');
    const storageJs = readProjectFile('js/storage.js');
    const glossaryJs = readProjectFile('js/glossary.js');

    [html, mainJs, playerJs, storageJs, glossaryJs].forEach(src => {
      expect(src).not.toContain('historyModal');
      expect(src).not.toContain('btnOpenHistory');
      expect(src).not.toContain('streakBanner');
      expect(src).not.toContain('getCompletedSessions');
      expect(src).not.toContain('saveCompletedSession');
      expect(src).not.toContain('getCompletionStats');
      expect(src).not.toContain('getExerciseProgressionSummary');
      expect(src).not.toContain('onWorkoutComplete');
    });

    // Reset copy no longer mentions workout history
    expect(html).toContain('Reset saved preferences?');
    expect(html).not.toMatch(/reset[\s\S]*workout history/i);
    expect(mainJs).not.toMatch(/reset[\s\S]*workout history/i);

    // Home Zero-Equip excludes Pull-Up Bar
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

    // StorageManager removes any legacy completedSessions.v1 and loadPreference while preserving other preferences & workoutHistory
    const store = new MockStorage();
    store.setItem('knewbie.completedSessions.v1', JSON.stringify([{ routineId: 'old' }]));
    store.setItem(
      'knewbie.preferences.v1',
      JSON.stringify({
        durationMinutes: 60,
        trainingMode: 'muscle_gain',
        difficulty: 'Beginner',
        loadPreference: 'Heavy',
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
    expect(store.getItem('knewbie.completedSessions.v1')).toBeNull();
    const prefs = mgr.getPreferences();
    expect(prefs.durationMinutes).toBe(60);
    expect(prefs.trainingMode).toBe('muscle_gain');
    expect(prefs.difficulty).toBe('Beginner');
    expect(prefs.bodyWeightKg).toBe(74);
    expect(prefs.selectedMuscles).toEqual(['chest']);
    expect(prefs.selectedEquipment).toEqual(['Bodyweight', 'Dumbbell']);
    expect('loadPreference' in prefs).toBe(false);
    expect(JSON.parse(store.getItem('knewbie.preferences.v1')).loadPreference).toBeUndefined();
    expect(mgr.getWorkoutHistory()).toEqual([{ timestamp: recentTs, exerciseIds: ['ex-a', 'ex-b'] }]);

    // Catalog integrity: >= 150 exercises, difficulty tags intact
    expect(EXERCISES.length).toBeGreaterThanOrEqual(150);
    EXERCISES.forEach(ex => {
      expect(['Beginner', 'Intermediate', 'Advanced']).toContain(ex.difficulty);
    });
  });
});
