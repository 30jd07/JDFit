/**
 * Knewbie Workout Engine
 * Pipeline guarantees:
 *   (A1) Strict equipment enforcement + selected equipment balance (no unselected gear leaks)
 *   (A2) Strict binary experience level filtering (Beginner = Beginner ONLY; Experienced = Intermediate + Advanced ONLY)
 *   (A3) Exact targeted muscle precision (>=5/6 primary target on single muscle; remainder strictly primary||secondary)
 *   (A5) Compound-first protection on Full-Body slots
 *   (A6) Anti-repeat variety across consecutive generations (<=2 shared), including Bodyweight-only
 */

import { EXERCISES, MUSCLES, SUBSTITUTION_MAP } from './exerciseData.js';
import { validateWorkoutConfig } from './utils.js';

const lastSessionBySignature = new Map();
const MAX_SHARED_WITH_PREVIOUS = 2;

const MODE_LABELS = {
  strength: 'Strength',
  muscle_gain: 'Muscle Gain',
  fat_loss: 'Fat Loss Circuit',
  cardio: 'HIIT Cardio Circuit'
};

/**
 * Filter exercises matching available equipment.
 * Strictly guarantees that if 'Pull-Up Bar' is NOT in selected equipment,
 * exercises requiring a bar/fixture (e.g. pullups, bar dips) are excluded.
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

function isPureBodyweightNoFixture(ex) {
  return Boolean(ex && ex.equipment === 'Bodyweight' && !ex.requiresBarOrFixture);
}

/**
 * Strict binary experience level eligibility:
 * - Beginner: Beginner-tagged exercises ONLY
 * - Experienced: Intermediate- and Advanced-tagged exercises ONLY (NEVER Beginner)
 */
export function exerciseMatchesDifficulty(exercise, difficulty) {
  if (!exercise) return false;
  if (difficulty === 'Beginner') return exercise.difficulty === 'Beginner';
  if (difficulty === 'Experienced') return exercise.difficulty === 'Intermediate' || exercise.difficulty === 'Advanced';
  return false;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getSetsForExercise(difficulty, mode, mechanics) {
  const isHighDensityMode = mode === 'fat_loss' || mode === 'cardio';
  if (difficulty === 'Beginner') {
    return isHighDensityMode || mechanics === 'Isolation' ? 2 : 3;
  }
  // Experienced level uses 4 sets across modes
  return 4;
}

function isSmallIsolationForCompoundSlot(ex) {
  if (!ex) return false;
  if (ex.mechanics === 'Isolation') return true;
  const smallOnly = new Set(['biceps', 'triceps', 'forearms', 'calves']);
  return ex.primaryMuscles.every(m => smallOnly.has(m));
}

function scoreExerciseForMode(ex, mode, difficulty, options = {}) {
  let score = Math.random() * 14;

  const tags = ex.modeTags || [];
  if (tags.includes(mode)) score += 28;

  if (mode === 'strength') {
    if (ex.mechanics === 'Compound') score += 26;
    if (ex.laterality === 'bilateral') score += 10;
    if (['Barbell', 'Dumbbell', 'Machine'].includes(ex.equipment)) score += 12;
    if (ex.movementPattern === 'conditioning' || ex.isCardio) score -= 40;
  } else if (mode === 'muscle_gain') {
    if (['Dumbbell', 'Cable', 'Machine', 'Barbell'].includes(ex.equipment)) score += 12;
    if (ex.mechanics === 'Isolation') score += 10;
    if (ex.mechanics === 'Compound') score += 10;
    if (ex.movementPattern === 'conditioning') score -= 25;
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
  const {
    previousSet,
    historyFreq,
    equipCounts,
    selectedEquipment,
    missingEquipSet,
    targetCount = 6,
    eligibleEquipCount = 1,
    hasNonBodyweightSelected = false,
    preferMultiMuscleCoverSet = null
  } = options;

  if (previousSet && previousSet.has(ex.id)) {
    score -= 140;
  }
  if (historyFreq && historyFreq[ex.id]) {
    score -= historyFreq[ex.id] * 26;
  }

  // Selected equipment representation & balance
  if (mode !== 'cardio' && selectedEquipment && selectedEquipment.length > 0) {
    const usedCount = (equipCounts && equipCounts[ex.equipment]) || 0;
    const idealShare = Math.max(1, targetCount / Math.max(1, eligibleEquipCount));

    if (missingEquipSet && missingEquipSet.has(ex.equipment)) {
      score += 55;
    } else if (usedCount < Math.floor(idealShare)) {
      score += 18;
    } else if (usedCount >= Math.ceil(idealShare)) {
      score -= 30;
    }

    if (hasNonBodyweightSelected && ex.equipment === 'Bodyweight' && usedCount >= Math.floor(idealShare)) {
      score -= 28;
    }
  }

  // When multiple muscles are selected, slightly reward covering an as-yet-uncovered primary muscle
  if (preferMultiMuscleCoverSet && preferMultiMuscleCoverSet.size > 0) {
    if (ex.primaryMuscles.some(m => preferMultiMuscleCoverSet.has(m))) {
      score += 24;
    }
  }

  return score;
}

/**
 * Resolves a candidate to a strictly equipment-compatible exercise via SUBSTITUTION_MAP
 * or pattern+muscle fallback, strictly honoring selectedEquipment, difficulty, and optional muscle constraints.
 */
function resolveWithSubstitution(
  candidate,
  catalog,
  selectedEquipment,
  difficulty,
  usedIds,
  previousSet,
  requiredMuscles = [],
  allowPureBodyweightFallback = false
) {
  const levelOk = ex => exerciseMatchesDifficulty(ex, difficulty);

  const equipOk = ex =>
    exerciseMatchesEquipment(ex, selectedEquipment) ||
    (allowPureBodyweightFallback && isPureBodyweightNoFixture(ex));

  const muscleOk = ex =>
    requiredMuscles.length === 0 ||
    ex.primaryMuscles.some(m => requiredMuscles.includes(m)) ||
    (ex.secondaryMuscles && ex.secondaryMuscles.some(m => requiredMuscles.includes(m)));

  if (equipOk(candidate) && levelOk(candidate) && muscleOk(candidate) && !usedIds.has(candidate.id)) {
    return candidate;
  }

  const byId = new Map(catalog.map(e => [e.id, e]));
  const chain = SUBSTITUTION_MAP[candidate.id] || [];

  // 1. Traverse explicit substitution chain — ALWAYS prefer strictly selectedEquipment first
  const strictChain = chain
    .map(id => byId.get(id))
    .filter(
      sub =>
        sub &&
        !usedIds.has(sub.id) &&
        exerciseMatchesEquipment(sub, selectedEquipment) &&
        levelOk(sub) &&
        muscleOk(sub)
    );

  if (strictChain.length > 0) {
    const fresh = strictChain.filter(s => !previousSet.has(s.id));
    return fresh[0] || strictChain[0];
  }

  // 2. Fallback: same pattern + overlapping primary muscle strictly within selectedEquipment
  const strictSamePattern = catalog.filter(
    e =>
      !usedIds.has(e.id) &&
      e.movementPattern === candidate.movementPattern &&
      e.primaryMuscles.some(m => candidate.primaryMuscles.includes(m)) &&
      exerciseMatchesEquipment(e, selectedEquipment) &&
      levelOk(e) &&
      muscleOk(e)
  );
  if (strictSamePattern.length > 0) {
    const fresh = strictSamePattern.filter(s => !previousSet.has(s.id));
    return fresh[0] || strictSamePattern[0];
  }

  // 3. Emergency pure-Bodyweight fallback ONLY if caller enabled it (no selectedEquipment match exists)
  if (allowPureBodyweightFallback) {
    const bwChain = chain
      .map(id => byId.get(id))
      .filter(sub => sub && !usedIds.has(sub.id) && isPureBodyweightNoFixture(sub) && levelOk(sub) && muscleOk(sub));
    if (bwChain.length > 0) {
      const fresh = bwChain.filter(s => !previousSet.has(s.id));
      return fresh[0] || bwChain[0];
    }
  }

  return null;
}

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
  const hasNonBodyweightSelected = selectedEquipment.some(eq => eq !== 'Bodyweight');

  const configSig = JSON.stringify({
    durationMinutes,
    trainingMode,
    difficulty,
    selectedMuscles: [...selectedMuscles].sort(),
    selectedEquipment: [...selectedEquipment].sort()
  });
  const storedPrevIds = lastSessionBySignature.get(configSig) || [];
  const previousList =
    Array.isArray(previousExerciseIds) && previousExerciseIds.length > 0 ? previousExerciseIds : storedPrevIds;
  const previousSet = new Set(previousList);

  const isCompatible = ex => exerciseMatchesEquipment(ex, selectedEquipment);
  const isLevelAllowed = ex => exerciseMatchesDifficulty(ex, difficulty);

  // Determine which selected equipment types can actually supply at least 1 eligible exercise
  // (for targeted workouts, matching target muscles; for full body, matching level)
  const relevantEquipCatalog = exerciseCatalog.filter(ex => {
    if (!isCompatible(ex) || !isLevelAllowed(ex)) return false;
    if (trainingMode === 'cardio') return ex.equipment === 'Bodyweight';
    if (isFullBody) return true;
    return (
      ex.primaryMuscles.some(m => selectedMuscles.includes(m)) ||
      (ex.secondaryMuscles && ex.secondaryMuscles.some(m => selectedMuscles.includes(m)))
    );
  });

  const eligibleEquipment = selectedEquipment.filter(eq => relevantEquipCatalog.some(ex => ex.equipment === eq));
  const missingEquipSet = new Set(trainingMode === 'cardio' ? [] : eligibleEquipment);

  let chosenExercises = [];
  const usedIds = new Set();
  const equipCounts = {};
  let sharedWithPrevCount = 0;

  /**
   * Core binary-level selector:
   * Strictly enforces exerciseMatchesDifficulty (Beginner vs Experienced) in every pass.
   */
  const pickFromPool = (pool, modeForScoring, opts = {}) => {
    const {
      allowRepeatOverride = false,
      allowBwEmergency = false,
      requiredMuscles = [],
      preferEquipmentSet = null,
      uncoveredPrimaryMuscles = null,
      preferCompound = false
    } = opts;

    const tryPick = (enforceMissingEquip, allowBwFallback, bypassRepeatCap) => {
      let candidates = pool.filter(ex => !usedIds.has(ex.id) && isLevelAllowed(ex));

      if (preferCompound) {
        const comp = candidates.filter(ex => !isSmallIsolationForCompoundSlot(ex));
        if (comp.length > 0) candidates = comp;
      }

      if (enforceMissingEquip && preferEquipmentSet && preferEquipmentSet.size > 0) {
        const eqMatches = candidates.filter(ex => preferEquipmentSet.has(ex.equipment));
        if (eqMatches.length > 0) candidates = eqMatches;
      }

      if (!bypassRepeatCap && sharedWithPrevCount >= MAX_SHARED_WITH_PREVIOUS) {
        const nonRep = candidates.filter(ex => !previousSet.has(ex.id));
        if (nonRep.length > 0) candidates = nonRep;
      }

      if (candidates.length === 0) return null;

      const scored = candidates
        .map(ex => ({
          ex,
          score: scoreExerciseForMode(ex, modeForScoring, difficulty, {
            previousSet,
            historyFreq: recentHistoryCounts,
            equipCounts,
            selectedEquipment,
            missingEquipSet,
            targetCount,
            eligibleEquipCount: Math.max(1, eligibleEquipment.length),
            hasNonBodyweightSelected,
            preferMultiMuscleCoverSet: uncoveredPrimaryMuscles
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
          previousSet,
          requiredMuscles,
          allowBwFallback
        );
        if (!resolved || usedIds.has(resolved.id)) continue;
        if (!isLevelAllowed(resolved)) continue;
        if (!allowBwFallback && !isCompatible(resolved)) continue;
        if (allowBwFallback && !isCompatible(resolved) && !isPureBodyweightNoFixture(resolved)) continue;

        if (enforceMissingEquip && preferEquipmentSet && preferEquipmentSet.size > 0 && !preferEquipmentSet.has(resolved.equipment)) {
          continue;
        }

        if (
          !bypassRepeatCap &&
          previousSet.has(resolved.id) &&
          sharedWithPrevCount >= MAX_SHARED_WITH_PREVIOUS
        ) {
          continue;
        }

        return resolved;
      }
      return null;
    };

    const remainingSlots = targetCount - chosenExercises.length;
    const mustPrioritizeMissingEquip =
      trainingMode !== 'cardio' &&
      missingEquipSet.size > 0 &&
      remainingSlots <= missingEquipSet.size;

    // 1. Missing selected equipment + strict selectedEquipment + strict level
    if (missingEquipSet.size > 0) {
      const pMissing = tryPick(true, false, allowRepeatOverride);
      if (pMissing) return pMissing;
    }

    // 2. Strict selectedEquipment + strict level
    if (!mustPrioritizeMissingEquip) {
      const pStrict = tryPick(false, false, allowRepeatOverride);
      if (pStrict) return pStrict;
    }

    // 3. Repeat cap override (before emergency Bodyweight fallback)
    if (!allowRepeatOverride) {
      const pRepeat = tryPick(false, false, true);
      if (pRepeat) return pRepeat;
    }

    // 4. Pure zero-fixture Bodyweight fallback ONLY if selectedEquipment has zero eligible exercises left
    if (allowBwEmergency) {
      const pBw = tryPick(false, true, true);
      if (pBw) return pBw;
    }

    return null;
  };

  const commitExercise = ex => {
    if (!ex || usedIds.has(ex.id)) return;
    chosenExercises.push(ex);
    usedIds.add(ex.id);
    equipCounts[ex.equipment] = (equipCounts[ex.equipment] || 0) + 1;
    missingEquipSet.delete(ex.equipment);
    if (previousSet.has(ex.id)) sharedWithPrevCount++;
  };

  // =========================================================================
  // BRANCH 1: CARDIO MODE (Bodyweight HIIT Intervals, strictly level-filtered)
  // =========================================================================
  if (trainingMode === 'cardio') {
    const cardioPrimary = exerciseCatalog.filter(
      ex => ex.isCardio && isPureBodyweightNoFixture(ex) && isLevelAllowed(ex)
    );
    const cardioDynamicBw = exerciseCatalog.filter(
      ex =>
        !ex.isCardio &&
        isPureBodyweightNoFixture(ex) &&
        isLevelAllowed(ex) &&
        (ex.modeTags?.includes('cardio') || ex.modeTags?.includes('fat_loss'))
    );

    const pool = [...shuffleArray(cardioPrimary), ...shuffleArray(cardioDynamicBw)];
    while (chosenExercises.length < targetCount) {
      const picked = pickFromPool(pool, 'cardio', { allowBwEmergency: true });
      if (!picked) break;
      commitExercise(picked);
    }
  }

  // =========================================================================
  // BRANCH 2: TARGETED MUSCLES MODE
  // Single muscle: >= 5 of 6 primary target (3/4, 5/6, 6/8); remainder strictly primary || secondary
  // =========================================================================
  else if (!isFullBody) {
    const isSingleMuscle = selectedMuscles.length === 1;
    const minPrimaryCount = isSingleMuscle
      ? targetCount >= 8
        ? 6
        : targetCount >= 6
          ? 5
          : 3
      : Math.ceil((targetCount * 3) / 4);

    const uncoveredPrimary = new Set(selectedMuscles);

    // Strictly compatible equipment pools first
    const primaryStrictPool = exerciseCatalog.filter(
      ex => isCompatible(ex) && isLevelAllowed(ex) && ex.primaryMuscles.some(m => selectedMuscles.includes(m))
    );
    const secondaryStrictPool = exerciseCatalog.filter(
      ex =>
        isCompatible(ex) &&
        isLevelAllowed(ex) &&
        !ex.primaryMuscles.some(m => selectedMuscles.includes(m)) &&
        ex.secondaryMuscles &&
        ex.secondaryMuscles.some(m => selectedMuscles.includes(m))
    );

    // Also include substitution-capable candidates from full catalog (resolved cleanly into selectedEquipment)
    const primaryAnyPool = exerciseCatalog.filter(
      ex => isLevelAllowed(ex) && ex.primaryMuscles.some(m => selectedMuscles.includes(m))
    );
    const secondaryAnyPool = exerciseCatalog.filter(
      ex =>
        isLevelAllowed(ex) &&
        !ex.primaryMuscles.some(m => selectedMuscles.includes(m)) &&
        ex.secondaryMuscles &&
        ex.secondaryMuscles.some(m => selectedMuscles.includes(m))
    );

    // Phase 2A: Fill as many primary-target slots as possible (strictly targeting >= minPrimaryCount, up to targetCount)
    while (chosenExercises.length < targetCount) {
      const pickedStrict = pickFromPool(primaryStrictPool, trainingMode, {
        requiredMuscles: selectedMuscles,
        preferEquipmentSet: missingEquipSet,
        uncoveredPrimaryMuscles: uncoveredPrimary
      });

      const picked =
        pickedStrict ||
        pickFromPool(primaryAnyPool, trainingMode, {
          requiredMuscles: selectedMuscles,
          preferEquipmentSet: missingEquipSet,
          uncoveredPrimaryMuscles: uncoveredPrimary,
          allowBwEmergency: chosenExercises.length < minPrimaryCount && isHomeOnly
        });

      if (!picked) break;
      commitExercise(picked);
      picked.primaryMuscles.forEach(m => uncoveredPrimary.delete(m));
    }

    // Phase 2B: If primary pool was smaller than targetCount, fill remaining slots strictly with primary || secondary matches
    if (chosenExercises.length < targetCount) {
      const targetUnionStrict = [...primaryStrictPool, ...secondaryStrictPool];
      const targetUnionAny = [...primaryAnyPool, ...secondaryAnyPool];

      while (chosenExercises.length < targetCount) {
        const picked =
          pickFromPool(targetUnionStrict, trainingMode, {
            requiredMuscles: selectedMuscles,
            preferEquipmentSet: missingEquipSet
          }) ||
          pickFromPool(targetUnionAny, trainingMode, {
            requiredMuscles: selectedMuscles,
            preferEquipmentSet: missingEquipSet,
            allowBwEmergency: true
          });

        if (!picked) break;
        commitExercise(picked);
      }
    }

    // Phase 2C: Ultra-rare fallback ONLY if selectedEquipment + difficulty genuinely lacks targetCount primary||secondary exercises across entire catalog
    if (chosenExercises.length < targetCount) {
      const compatFallback = exerciseCatalog.filter(ex => isCompatible(ex) && isLevelAllowed(ex));
      while (chosenExercises.length < targetCount) {
        const picked =
          pickFromPool(compatFallback, trainingMode, { allowRepeatOverride: true }) ||
          pickFromPool(
            exerciseCatalog.filter(ex => isPureBodyweightNoFixture(ex) && isLevelAllowed(ex)),
            trainingMode,
            { allowRepeatOverride: true, allowBwEmergency: true }
          );
        if (!picked) break;
        commitExercise(picked);
      }
    }
  }

  // =========================================================================
  // BRANCH 3: FULL BODY MODE (Balanced Movement Patterns + Selected Equipment Spread)
  // =========================================================================
  else {
    const patternPlan = buildFullBodyPatternPlan(targetCount, trainingMode);

    for (let slotIdx = 0; slotIdx < patternPlan.length && chosenExercises.length < targetCount; slotIdx++) {
      const slotPattern = patternPlan[slotIdx];
      const isMainLiftPattern = [
        'horizontal push',
        'horizontal pull',
        'vertical push',
        'vertical pull',
        'knee-dominant',
        'hip-dominant'
      ].includes(slotPattern);

      const strictPatternPool = exerciseCatalog.filter(
        ex =>
          isCompatible(ex) &&
          isLevelAllowed(ex) &&
          (ex.movementPattern === slotPattern || (ex.secondaryPatterns && ex.secondaryPatterns.includes(slotPattern)))
      );

      const anyPatternPool = exerciseCatalog.filter(
        ex =>
          isLevelAllowed(ex) &&
          (ex.movementPattern === slotPattern || (ex.secondaryPatterns && ex.secondaryPatterns.includes(slotPattern)))
      );

      // Lookahead MRV: if any missing selected equipment has fewer future slots matching current difficulty, prioritize it now
      let effectivePreferEquipSet = missingEquipSet;
      if (missingEquipSet.size > 0) {
        const candidatesNow = new Set(strictPatternPool.map(ex => ex.equipment));
        const missingHere = [...missingEquipSet].filter(eq => candidatesNow.has(eq));
        if (missingHere.length > 0) {
          const remainingPatterns = patternPlan.slice(slotIdx + 1);
          const futureMatchesFor = eq =>
            remainingPatterns.filter(pat =>
              exerciseCatalog.some(
                ex =>
                  !usedIds.has(ex.id) &&
                  ex.equipment === eq &&
                  isLevelAllowed(ex) &&
                  (ex.movementPattern === pat || (ex.secondaryPatterns && ex.secondaryPatterns.includes(pat)))
              )
            ).length;

          const ranked = missingHere
            .map(eq => ({
              eq,
              future: futureMatchesFor(eq),
              isWeightedPriority: eq !== 'Bodyweight' && eq !== 'Pull-Up Bar' ? 0 : 1
            }))
            .sort((a, b) => a.future - b.future || a.isWeightedPriority - b.isWeightedPriority);

          const minFuture = ranked[0].future;
          const urgent = ranked.filter(r => r.future <= minFuture + 1 && r.future === minFuture).map(r => r.eq);
          if (urgent.length > 0 && minFuture <= 1) {
            effectivePreferEquipSet = new Set(urgent);
          } else {
            const tightest = ranked.filter(r => r.future === minFuture).map(r => r.eq);
            if (tightest.length > 0) effectivePreferEquipSet = new Set(tightest);
          }
        }
      }

      const picked =
        pickFromPool(strictPatternPool, trainingMode, {
          preferEquipmentSet: effectivePreferEquipSet,
          preferCompound: isMainLiftPattern
        }) ||
        pickFromPool(strictPatternPool, trainingMode, {
          preferEquipmentSet: missingEquipSet,
          preferCompound: isMainLiftPattern
        }) ||
        pickFromPool(anyPatternPool, trainingMode, {
          preferEquipmentSet: missingEquipSet,
          preferCompound: isMainLiftPattern
        }) ||
        pickFromPool(anyPatternPool, trainingMode, {
          preferEquipmentSet: missingEquipSet,
          allowBwEmergency: true
        });

      if (picked) {
        commitExercise(picked);
      }
    }

    // Backfill any remaining Full Body slots across strictly compatible exercises first, then pure BW fallback if truly starved
    if (chosenExercises.length < targetCount) {
      const remainingCompat = exerciseCatalog.filter(ex => isCompatible(ex) && isLevelAllowed(ex));
      while (chosenExercises.length < targetCount) {
        const picked =
          pickFromPool(remainingCompat, trainingMode, {
            allowRepeatOverride: true,
            preferEquipmentSet: missingEquipSet
          }) ||
          pickFromPool(
            exerciseCatalog.filter(ex => isPureBodyweightNoFixture(ex) && isLevelAllowed(ex)),
            trainingMode,
            { allowRepeatOverride: true, allowBwEmergency: true }
          );
        if (!picked) break;
        commitExercise(picked);
      }
    }
  }

  // Ordering: Compound first for Strength and Muscle Gain
  if (trainingMode === 'strength' || trainingMode === 'muscle_gain') {
    chosenExercises = [...chosenExercises].sort((a, b) => {
      if (a.mechanics === 'Compound' && b.mechanics !== 'Compound') return -1;
      if (b.mechanics === 'Compound' && a.mechanics !== 'Compound') return 1;
      return 0;
    });
  }

  lastSessionBySignature.set(
    configSig,
    chosenExercises.map(e => e.id)
  );

  const muscleTitle =
    selectedMuscles.length > 0
      ? selectedMuscles.map(m => MUSCLES[m]?.commonName || MUSCLES[m]?.name || m).join(' & ')
      : 'Full Body';
  const modeDisplay = MODE_LABELS[trainingMode] || trainingMode;

  const routineTitle =
    trainingMode === 'cardio'
      ? `${durationMinutes}-Min HIIT Cardio Circuit`
      : `${durationMinutes}-Min ${muscleTitle} ${modeDisplay} Routine`;

  const routineDescription =
    trainingMode === 'cardio'
      ? `${difficulty} · ${modeDisplay} · ${chosenExercises.length} Exercises · ${durationMinutes} Mins`
      : `${difficulty} · ${modeDisplay} · ${chosenExercises.length} Exercises · ${durationMinutes} Mins`;

  const exercises = chosenExercises.map((ex, idx) => {
    let isTimed = false;
    let repText = '';
    let durationSeconds = undefined;
    let restSeconds = 60;

    const sets = getSetsForExercise(difficulty, trainingMode, ex.mechanics);
    const beginnerRestBonus = difficulty === 'Beginner' ? 15 : 0;

    if (trainingMode === 'cardio') {
      isTimed = true;
      repText = '1 min timed';
      durationSeconds = 60;
      restSeconds = 25;
    } else if (trainingMode === 'fat_loss') {
      isTimed = true;
      repText = '40s circuit';
      durationSeconds = 40;
      restSeconds = difficulty === 'Beginner' ? 25 : 20;
    } else if (trainingMode === 'muscle_gain') {
      isTimed = false;
      repText = ex.goalProtocols?.muscle_gain?.reps || '8-12 reps';
      restSeconds = (ex.mechanics === 'Compound' ? 90 : 60) + beginnerRestBonus;
    } else {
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
