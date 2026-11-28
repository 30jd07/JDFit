/**
 * Knewbie Workout Engine
 * Pipeline order:
 *   (1) Training Mode / Goal selection weighting
 *   (2) Target Muscle & Synergist selection (>= 2/3 primary target match)
 *   (3) Movement Pattern balancing (horizontal/vertical push & pull, knee/hip dominant, core)
 *   (4) Strict Experience Level filtering (Beginner-only, Beg+Int, Int+Adv-only)
 *   (5) Equipment filter LAST via SUBSTITUTION_MAP + Full-Gym equipment diversity + 7-day rotation
 */

import { EXERCISES, MUSCLES, SYNERGIST_MAP, SUBSTITUTION_MAP } from './exerciseData.js';
import { validateWorkoutConfig } from './utils.js';

// Remembers previous generations per config signature so consecutive calls with
// identical settings share <= 2 exercises and never repeat the identical workout.
const lastSessionBySignature = new Map();
const MAX_SHARED_WITH_PREVIOUS = 2;

const MODE_LABELS = {
  strength: 'Strength',
  muscle_gain: 'Muscle Gain',
  endurance: 'Endurance',
  fat_loss: 'Fat Loss Conditioning',
  both: 'Hybrid (Strength + Conditioning)',
  cardio: 'HIIT Cardio'
};

/**
 * Filter exercises matching available equipment.
 * Strictly guarantees that if 'Pull-Up Bar' is NOT in selected equipment,
 * exercises requiring a bar/fixture (e.g. pullups, bar dips) are excluded.
 * @param {object} exercise
 * @param {string[]} selectedEquipment
 * @returns {boolean}
 */
export function exerciseMatchesEquipment(exercise, selectedEquipment) {
  if (!exercise || !Array.isArray(selectedEquipment) || selectedEquipment.length === 0) {
    return false;
  }

  if (!selectedEquipment.includes(exercise.equipment)) {
    return false;
  }

  if (exercise.requiresBarOrFixture && !selectedEquipment.includes('Pull-Up Bar')) {
    return false;
  }

  return true;
}

/**
 * Strict experience level filter:
 * - Beginner: Beginner ONLY
 * - Intermediate: Beginner + Intermediate
 * - Advanced: Intermediate + Advanced ONLY (never Beginner)
 * @param {object} exercise
 * @param {'Beginner'|'Intermediate'|'Advanced'} difficulty
 * @returns {boolean}
 */
export function exerciseMatchesDifficulty(exercise, difficulty) {
  if (!exercise) return false;
  if (difficulty === 'Beginner') return exercise.difficulty === 'Beginner';
  if (difficulty === 'Intermediate') return exercise.difficulty === 'Beginner' || exercise.difficulty === 'Intermediate';
  if (difficulty === 'Advanced') return exercise.difficulty === 'Intermediate' || exercise.difficulty === 'Advanced';
  return true;
}

/**
 * Fisher-Yates unbiased shuffle.
 */
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Computes set count strictly aligned to Experience Level & Mode:
 * Beginner: 2-3 sets, Intermediate: 3-4 sets, Advanced: 4-5 sets.
 */
function getSetsForExercise(difficulty, mode, mechanics) {
  const isHighDensityMode = mode === 'endurance' || mode === 'fat_loss' || mode === 'cardio';
  if (difficulty === 'Beginner') {
    return isHighDensityMode || mechanics === 'Isolation' ? 2 : 3;
  }
  if (difficulty === 'Intermediate') {
    return isHighDensityMode || mechanics === 'Isolation' ? 3 : 4;
  }
  // Advanced
  return isHighDensityMode || mechanics === 'Isolation' ? 4 : 5;
}

/**
 * Mode-specific fitness score so Strength, Muscle Gain, Endurance, Fat Loss,
 * Cardio, and Hybrid pick meaningfully different exercises from the catalog.
 */
function scoreExerciseForMode(ex, mode, difficulty, options = {}) {
  let score = Math.random() * 14; // genuine variation on every generation

  const tags = ex.modeTags || [];
  if (tags.includes(mode)) score += 28;

  // Difficulty affinity within allowed range
  if (difficulty === 'Intermediate' && ex.difficulty === 'Intermediate') score += 12;
  if (difficulty === 'Advanced' && ex.difficulty === 'Advanced') score += 16;

  if (mode === 'strength') {
    if (ex.mechanics === 'Compound') score += 26;
    if (ex.laterality === 'bilateral') score += 10;
    if (['Barbell', 'Dumbbell', 'Machine'].includes(ex.equipment)) score += 12;
    if (ex.movementPattern === 'conditioning' || ex.isCardio) score -= 35;
  } else if (mode === 'muscle_gain') {
    if (['Dumbbell', 'Cable', 'Machine', 'Barbell'].includes(ex.equipment)) score += 12;
    if (ex.mechanics === 'Isolation') score += 10;
    if (ex.mechanics === 'Compound') score += 10;
    if (ex.movementPattern === 'conditioning') score -= 20;
  } else if (mode === 'endurance') {
    // Select distinct metabolic / continuous-tension exercises instead of 1RM power lifts
    if (!tags.includes('strength')) score += 24;
    if (ex.laterality === 'unilateral') score += 14;
    if (['Cable', 'Bodyweight', 'Dumbbell', 'Machine'].includes(ex.equipment)) score += 12;
    if (ex.equipment === 'Barbell' && ex.mechanics === 'Compound' && ex.tempo === '3-1-1') score -= 18;
    if (ex.mechanics === 'Isolation' || ex.movementPattern === 'conditioning') score += 8;
  } else if (mode === 'fat_loss') {
    if (ex.movementPattern === 'conditioning' || ex.isCardio) score += 32;
    if (ex.mechanics === 'Compound') score += 18;
    if (ex.laterality === 'unilateral') score += 10;
    if (['Bodyweight', 'Dumbbell', 'Cable'].includes(ex.equipment)) score += 8;
  } else if (mode === 'cardio') {
    if (ex.isCardio) score += 45;
    if (ex.movementPattern === 'conditioning') score += 35;
    if (ex.equipment === 'Bodyweight') score += 25;
  }

  // Anti-repeat & weekly rotation penalties
  const { previousSet, historyFreq, equipCounts, selectedEquipment, preferNonBodyweight } = options;
  if (previousSet && previousSet.has(ex.id)) {
    score -= 120;
  }
  if (historyFreq && historyFreq[ex.id]) {
    score -= historyFreq[ex.id] * 24;
  }

  // Equipment spread & preference when gym tools are selected alongside Bodyweight
  if (preferNonBodyweight && ex.equipment === 'Bodyweight') {
    score -= 22;
  }
  if (equipCounts && selectedEquipment && selectedEquipment.length > 1) {
    const usedCount = equipCounts[ex.equipment] || 0;
    if (usedCount === 0 && ex.equipment !== 'Bodyweight') {
      score += 24;
    } else if (usedCount >= 2) {
      score -= usedCount * 8;
    }
  }

  return score;
}

/**
 * Resolves an exercise into an equipment-compatible exercise via SUBSTITUTION_MAP
 * or pattern+muscle fallback while strictly preserving difficulty rules.
 */
function resolveWithSubstitution(candidate, catalog, selectedEquipment, difficulty, usedIds, previousSet) {
  if (exerciseMatchesEquipment(candidate, selectedEquipment)) {
    return candidate;
  }

  const byId = new Map(catalog.map(e => [e.id, e]));
  const chain = SUBSTITUTION_MAP[candidate.id] || [];

  // 1. Traverse explicit substitution chain (prefer non-repeated first)
  const validChainMatches = chain
    .map(id => byId.get(id))
    .filter(
      sub =>
        sub &&
        !usedIds.has(sub.id) &&
        exerciseMatchesEquipment(sub, selectedEquipment) &&
        exerciseMatchesDifficulty(sub, difficulty)
    );

  if (validChainMatches.length > 0) {
    const fresh = validChainMatches.filter(s => !previousSet.has(s.id));
    return fresh[0] || validChainMatches[0];
  }

  // 2. Fallback: find same pattern + overlapping primary muscle matching equipment & level
  const samePattern = catalog.filter(
    e =>
      !usedIds.has(e.id) &&
      e.movementPattern === candidate.movementPattern &&
      e.primaryMuscles.some(m => candidate.primaryMuscles.includes(m)) &&
      exerciseMatchesEquipment(e, selectedEquipment) &&
      exerciseMatchesDifficulty(e, difficulty)
  );
  if (samePattern.length > 0) {
    const fresh = samePattern.filter(s => !previousSet.has(s.id));
    return fresh[0] || samePattern[0];
  }

  return null;
}

/**
 * Returns Full-Body pattern slots ensuring upper push/pull, knee/hip dominant lower body, and core.
 */
function buildFullBodyPatternPlan(targetCount, trainingMode) {
  const pushPullToggle = Math.random() < 0.5;
  if (targetCount === 4) {
    return [
      pushPullToggle ? 'horizontal push' : 'vertical push',
      pushPullToggle ? 'vertical pull' : 'horizontal pull',
      'knee-dominant',
      trainingMode === 'fat_loss' ? 'conditioning' : 'hip-dominant'
    ];
  }

  if (targetCount === 6) {
    return [
      'horizontal push',
      'horizontal pull',
      pushPullToggle ? 'vertical pull' : 'vertical push',
      'knee-dominant',
      'hip-dominant',
      trainingMode === 'fat_loss' ? 'conditioning' : 'core stability'
    ];
  }

  // 8 exercises
  return [
    'horizontal push',
    'horizontal pull',
    'vertical push',
    'vertical pull',
    'knee-dominant',
    'hip-dominant',
    'core stability',
    trainingMode === 'fat_loss' ? 'conditioning' : Math.random() < 0.5 ? 'knee-dominant' : 'hip-dominant'
  ];
}

/**
 * Generates an optimized, balanced workout routine based on user criteria.
 * @param {object} config
 * @param {number} config.durationMinutes - 30, 45, or 60.
 * @param {string[]} config.selectedMuscles - Array of muscle IDs, or empty for Full Body.
 * @param {string[]} config.selectedEquipment - Array of equipment IDs.
 * @param {string} config.difficulty - 'Beginner' | 'Intermediate' | 'Advanced'.
 * @param {string} config.trainingMode - 'strength' | 'muscle_gain' | 'endurance' | 'fat_loss' | 'both' | 'cardio'.
 * @param {string[]} [config.previousExerciseIds] - Optional IDs from last routine to avoid repeating.
 * @param {Record<string, number>} [config.recentHistoryCounts] - Optional 7-day exercise usage counts.
 * @param {object[]} [exerciseCatalog=EXERCISES] - Optional catalog for testing.
 * @returns {object}
 */
export function generateWorkout(config, exerciseCatalog = EXERCISES) {
  const validation = validateWorkoutConfig(config);
  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  const {
    durationMinutes,
    selectedMuscles = [],
    selectedEquipment,
    difficulty,
    trainingMode,
    previousExerciseIds,
    recentHistoryCounts = {}
  } = config;

  const targetCount = durationMinutes === 30 ? 4 : durationMinutes === 45 ? 6 : 8;
  const isFullBody = !selectedMuscles || selectedMuscles.length === 0;
  const isHomeOnly = selectedEquipment.length === 1 && selectedEquipment[0] === 'Bodyweight';
  const hasGymEquipment = selectedEquipment.some(eq => ['Dumbbell', 'Barbell', 'Cable', 'Machine'].includes(eq));
  const isFullGym = ['Dumbbell', 'Barbell', 'Cable', 'Machine'].every(eq => selectedEquipment.includes(eq));

  // Build previous-session repeat guard
  const configSig = JSON.stringify({
    durationMinutes,
    trainingMode,
    difficulty,
    selectedMuscles: [...selectedMuscles].sort(),
    selectedEquipment: [...selectedEquipment].sort()
  });
  const storedPrevIds = lastSessionBySignature.get(configSig) || [];
  const previousList = Array.isArray(previousExerciseIds) && previousExerciseIds.length > 0 ? previousExerciseIds : storedPrevIds;
  const previousSet = new Set(previousList);

  const isCompatible = ex => exerciseMatchesEquipment(ex, selectedEquipment);
  const isLevelAllowed = ex => exerciseMatchesDifficulty(ex, difficulty);

  let chosenExercises = [];
  const usedIds = new Set();
  const equipCounts = {};
  let sharedWithPrevCount = 0;

  const pickBestFromPool = (pool, modeForScoring, allowRepeatOverride = false) => {
    const filtered = pool.filter(ex => !usedIds.has(ex.id) && isLevelAllowed(ex));
    if (filtered.length === 0) return null;

    // Prefer candidates not in previousSet if we've hit our repeat cap
    const nonRepeated = filtered.filter(ex => !previousSet.has(ex.id));
    const eligible =
      !allowRepeatOverride && nonRepeated.length > 0 && sharedWithPrevCount >= MAX_SHARED_WITH_PREVIOUS
        ? nonRepeated
        : filtered;

    const scored = eligible
      .map(ex => ({
        ex,
        score: scoreExerciseForMode(ex, modeForScoring, difficulty, {
          previousSet,
          historyFreq: recentHistoryCounts,
          equipCounts,
          selectedEquipment,
          preferNonBodyweight: hasGymEquipment && modeForScoring !== 'cardio'
        })
      }))
      .sort((a, b) => b.score - a.score);

    for (const item of scored) {
      const resolved = resolveWithSubstitution(
        item.ex,
        exerciseCatalog,
        selectedEquipment,
        difficulty,
        usedIds,
        previousSet
      );
      if (resolved && !usedIds.has(resolved.id) && isLevelAllowed(resolved)) {
        if (
          !allowRepeatOverride &&
          previousSet.has(resolved.id) &&
          sharedWithPrevCount >= MAX_SHARED_WITH_PREVIOUS &&
          scored.some(s => !previousSet.has(s.ex.id) && isCompatible(s.ex))
        ) {
          continue;
        }
        return resolved;
      }
    }
    return null;
  };

  const commitExercise = ex => {
    if (!ex || usedIds.has(ex.id)) return;
    chosenExercises.push(ex);
    usedIds.add(ex.id);
    equipCounts[ex.equipment] = (equipCounts[ex.equipment] || 0) + 1;
    if (previousSet.has(ex.id)) sharedWithPrevCount++;
  };

  // =========================================================================
  // BRANCH 1: CARDIO MODE (Bodyweight HIIT Intervals, level-filtered)
  // =========================================================================
  if (trainingMode === 'cardio') {
    const cardioPrimary = exerciseCatalog.filter(
      ex => ex.isCardio && ex.equipment === 'Bodyweight' && isLevelAllowed(ex)
    );
    const cardioDynamicBw = exerciseCatalog.filter(
      ex =>
        !ex.isCardio &&
        ex.equipment === 'Bodyweight' &&
        !ex.requiresBarOrFixture &&
        isLevelAllowed(ex) &&
        (ex.modeTags?.includes('cardio') || ex.modeTags?.includes('fat_loss') || ex.modeTags?.includes('endurance'))
    );

    const pool = [...shuffleArray(cardioPrimary), ...shuffleArray(cardioDynamicBw)];
    while (chosenExercises.length < targetCount) {
      const picked = pickBestFromPool(pool, 'cardio');
      if (!picked) break;
      commitExercise(picked);
    }
  }

  // =========================================================================
  // BRANCH 2: TARGETED MUSCLES MODE (>= 2/3 primary target, remainder direct synergists)
  // =========================================================================
  else if (!isFullBody) {
    const minPrimaryCount = Math.ceil((targetCount * 2) / 3);
    const synergistMuscles = new Set();
    selectedMuscles.forEach(m => {
      (SYNERGIST_MAP[m] || []).forEach(syn => {
        if (!selectedMuscles.includes(syn)) synergistMuscles.add(syn);
      });
    });

    const primaryPool = exerciseCatalog.filter(
      ex => isLevelAllowed(ex) && ex.primaryMuscles.some(m => selectedMuscles.includes(m))
    );

    const synergistPool = exerciseCatalog.filter(
      ex =>
        isLevelAllowed(ex) &&
        !ex.primaryMuscles.some(m => selectedMuscles.includes(m)) &&
        (ex.secondaryMuscles.some(m => selectedMuscles.includes(m)) ||
          ex.primaryMuscles.some(m => synergistMuscles.has(m)))
    );

    const isHybrid = trainingMode === 'both';
    const strengthHalfCount = Math.ceil(targetCount / 2);

    // Fill primary target muscle slots first (up to at least 2/3, or more if pool allows)
    while (chosenExercises.length < minPrimaryCount) {
      const slotMode = isHybrid ? (chosenExercises.length < strengthHalfCount ? 'strength' : 'endurance') : trainingMode;
      const picked = pickBestFromPool(primaryPool, slotMode);
      if (!picked) break;
      commitExercise(picked);
    }

    // Fill remaining slots with additional primary or direct synergists ONLY (never unrelated muscles)
    const combinedTargetPool = [...primaryPool, ...synergistPool];
    while (chosenExercises.length < targetCount) {
      const slotMode = isHybrid ? (chosenExercises.length < strengthHalfCount ? 'strength' : 'endurance') : trainingMode;
      // Prefer remaining primary matches or direct synergists equally with mode weighting
      const pickedPrimary = chosenExercises.length < targetCount - 1 ? pickBestFromPool(primaryPool, slotMode) : null;
      const picked = pickedPrimary || pickBestFromPool(combinedTargetPool, slotMode);
      if (!picked) break;
      commitExercise(picked);
    }

    // Ultra-safe fallback if a tiny equipment+level constraint (e.g. Bodyweight-only single muscle) still needs slots
    if (chosenExercises.length < targetCount) {
      const compatFallback = exerciseCatalog.filter(ex => isCompatible(ex) && isLevelAllowed(ex));
      while (chosenExercises.length < targetCount) {
        const picked = pickBestFromPool(compatFallback, trainingMode, true);
        if (!picked) break;
        commitExercise(picked);
      }
    }
  }

  // =========================================================================
  // BRANCH 3: FULL BODY MODE (Balanced Movement Patterns + Equipment Spread)
  // =========================================================================
  else {
    const isHybrid = trainingMode === 'both';
    const strengthHalfCount = Math.ceil(targetCount / 2);
    const patternPlan = buildFullBodyPatternPlan(targetCount, trainingMode);

    // For Full Gym sessions, guarantee Dumbbell, Barbell, Cable, Machine spread when available
    const missingGymEquip = isFullGym ? shuffleArray(['Barbell', 'Dumbbell', 'Cable', 'Machine']) : [];

    for (let slotIdx = 0; slotIdx < patternPlan.length && chosenExercises.length < targetCount; slotIdx++) {
      const slotPattern = patternPlan[slotIdx];
      const slotMode = isHybrid ? (slotIdx < strengthHalfCount ? 'strength' : 'fat_loss') : trainingMode;

      let patternPool = exerciseCatalog.filter(
        ex =>
          isLevelAllowed(ex) &&
          (ex.movementPattern === slotPattern || (ex.secondaryPatterns && ex.secondaryPatterns.includes(slotPattern)))
      );

      // If Full Gym and we still need one of the 4 core gym equipment types, boost/prefer it in compatible slots
      if (missingGymEquip.length > 0) {
        const nextEq = missingGymEquip.find(eq => {
          const hasMatch = patternPool.some(ex => ex.equipment === eq && isLevelAllowed(ex));
          return hasMatch;
        });
        if (nextEq) {
          const eqSubset = patternPool.filter(ex => ex.equipment === nextEq);
          const pickedEq = pickBestFromPool(eqSubset, slotMode);
          if (pickedEq) {
            const idxToRemove = missingGymEquip.indexOf(pickedEq.equipment);
            if (idxToRemove !== -1) missingGymEquip.splice(idxToRemove, 1);
            commitExercise(pickedEq);
            continue;
          }
        }
      }

      const picked = pickBestFromPool(patternPool, slotMode);
      if (picked) {
        const idxToRemove = missingGymEquip.indexOf(picked.equipment);
        if (idxToRemove !== -1) missingGymEquip.splice(idxToRemove, 1);
        commitExercise(picked);
      }
    }

    // Backfill any remaining Full Body slots across compatible level-matched exercises
    if (chosenExercises.length < targetCount) {
      const remainingPool = exerciseCatalog.filter(ex => isCompatible(ex) && isLevelAllowed(ex));
      while (chosenExercises.length < targetCount) {
        const slotMode = isHybrid && chosenExercises.length >= strengthHalfCount ? 'fat_loss' : trainingMode;
        const picked = pickBestFromPool(remainingPool, slotMode, true);
        if (!picked) break;
        commitExercise(picked);
      }
    }
  }

  // Order exercises cleanly:
  // - In non-hybrid modes, place Compound multi-joint lifts first and Isolation second.
  // - In hybrid ('both'), keep first half strength compounds and second half conditioning/endurance.
  if (trainingMode === 'both') {
    const half = Math.ceil(chosenExercises.length / 2);
    const block1 = chosenExercises
      .slice(0, half)
      .sort((a, b) => (a.mechanics === 'Compound' ? -1 : 1) - (b.mechanics === 'Compound' ? -1 : 1));
    const block2 = chosenExercises.slice(half);
    chosenExercises = [...block1, ...block2];
  } else if (trainingMode === 'strength' || trainingMode === 'muscle_gain') {
    chosenExercises = [...chosenExercises].sort((a, b) => {
      if (a.mechanics === 'Compound' && b.mechanics !== 'Compound') return -1;
      if (b.mechanics === 'Compound' && a.mechanics !== 'Compound') return 1;
      return 0;
    });
  }

  // Record this session for future consecutive-call anti-repeat guarantees
  lastSessionBySignature.set(
    configSig,
    chosenExercises.map(e => e.id)
  );

  // Build Title & Subtitle (FIX 2, FIX 4, FIX 6: title reflects goal & muscles, NEVER equipment; Cardio never lists equipment)
  const muscleTitle =
    selectedMuscles.length > 0 ? selectedMuscles.map(m => MUSCLES[m]?.commonName || MUSCLES[m]?.name || m).join(' & ') : 'Full Body';
  const modeDisplay = MODE_LABELS[trainingMode] || trainingMode;

  const routineTitle =
    trainingMode === 'cardio'
      ? `${durationMinutes}-Min HIIT Cardio Circuit`
      : `${durationMinutes}-Min ${muscleTitle} ${modeDisplay} Routine`;

  const routineDescription =
    trainingMode === 'cardio'
      ? `${difficulty} ${modeDisplay} · Zero-equipment interval conditioning (~${durationMinutes} mins).`
      : `${difficulty} ${modeDisplay} routine · ${chosenExercises.length} exercises (~${durationMinutes} mins).`;

  // Build Structured Prescription per Exercise (FIX 2)
  const exercises = chosenExercises.map((ex, idx) => {
    let isTimed = false;
    let repText = '';
    let durationSeconds = undefined;
    let restSeconds = 60;
    let block = undefined;
    let blockLabel = undefined;

    const sets = getSetsForExercise(difficulty, trainingMode, ex.mechanics);
    const beginnerRestBonus = difficulty === 'Beginner' ? 15 : 0;

    if (trainingMode === 'cardio') {
      isTimed = true;
      repText = '1 min timed';
      durationSeconds = 60;
      restSeconds = 25;
    } else if (trainingMode === 'endurance') {
      // ALL exercises (including Barbell!) follow the Endurance timed protocol + short rest
      isTimed = true;
      repText = '1 min timed';
      durationSeconds = 60;
      restSeconds = difficulty === 'Beginner' ? 45 : difficulty === 'Intermediate' ? 35 : 30;
    } else if (trainingMode === 'fat_loss') {
      isTimed = true;
      repText = '40s circuit';
      durationSeconds = 40;
      restSeconds = difficulty === 'Beginner' ? 25 : difficulty === 'Intermediate' ? 20 : 15;
    } else if (trainingMode === 'muscle_gain') {
      isTimed = false;
      repText = ex.goalProtocols?.muscle_gain?.reps || '8-12 reps';
      restSeconds = (ex.mechanics === 'Compound' ? 90 : 60) + beginnerRestBonus;
    } else if (trainingMode === 'both') {
      const isStrengthHalf = idx < Math.ceil(chosenExercises.length / 2);
      block = isStrengthHalf ? 'strength' : 'conditioning';
      blockLabel = isStrengthHalf ? 'Block 1 · Strength' : 'Block 2 · Conditioning';
      if (isStrengthHalf) {
        isTimed = false;
        repText = ex.goalProtocols?.strength?.reps || (ex.mechanics === 'Compound' ? '4-6 reps' : '6-8 reps');
        restSeconds = 120 + beginnerRestBonus;
      } else {
        isTimed = true;
        repText = '45s timed';
        durationSeconds = 45;
        restSeconds = difficulty === 'Beginner' ? 35 : 25;
      }
    } else {
      // Strength mode
      isTimed = false;
      if (ex.equipment === 'Bodyweight') {
        repText = ex.goalProtocols?.strength?.reps || '6-8 strict reps';
        restSeconds = 120 + beginnerRestBonus;
      } else {
        repText = ex.goalProtocols?.strength?.reps || (ex.mechanics === 'Compound' ? '3-5 reps' : '5-6 reps');
        restSeconds = (ex.mechanics === 'Compound' ? 150 : 120) + beginnerRestBonus;
      }
    }

    const cues = Array.isArray(ex.coachingCues) ? ex.coachingCues : [];
    const notes =
      difficulty === 'Beginner' && cues.length > 1
        ? cues.slice(0, 3).join(' · ')
        : cues[0] || 'Focus on controlled eccentric tempo.';

    return {
      order: idx + 1,
      exercise: ex,
      block,
      blockLabel,
      customSets: sets,
      customReps: repText,
      isTimed,
      durationSeconds,
      customRestSeconds: restSeconds,
      tempo: ex.tempo || '3-1-1',
      notes,
      completedSets: new Array(sets).fill(false)
    };
  });

  return {
    id: `routine-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    title: routineTitle,
    description: routineDescription,
    splitType: selectedMuscles.length === 0 ? 'FullBody' : trainingMode === 'cardio' ? 'Cardio' : 'Targeted',
    targetMuscles: selectedMuscles,
    durationMinutes,
    estimatedMinutes: durationMinutes,
    difficulty,
    trainingMode,
    modeDisplay,
    selectedEquipment: trainingMode === 'cardio' ? ['Bodyweight'] : selectedEquipment,
    isHomeOnly,
    createdAt: new Date().toISOString(),
    exercises
  };
}
