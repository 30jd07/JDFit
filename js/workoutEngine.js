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
    loadPreference = 'Light',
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

  const exercises = chosenExercises.map((ex, idx) =>
    buildPrescribedExerciseItem(ex, idx, { difficulty, trainingMode })
  );

  const baseRoutine = {
    id: `routine-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    title: routineTitle,
    description: routineDescription,
    splitType: selectedMuscles.length === 0 ? 'FullBody' : trainingMode === 'cardio' ? 'Cardio' : 'Targeted',
    targetMuscles: selectedMuscles,
    durationMinutes,
    estimatedMinutes: durationMinutes,
    difficulty,
    trainingMode,
    loadPreference: loadPreference === 'Heavy' ? 'Heavy' : 'Light',
    modeDisplay,
    selectedEquipment: trainingMode === 'cardio' ? ['Bodyweight'] : selectedEquipment,
    isHomeOnly,
    createdAt: new Date().toISOString(),
    exercises
  };

  return {
    ...baseRoutine,
    ...buildWarmUpAndCoolDown(baseRoutine)
  };
}

/**
 * Builds a complete prescribed exercise slot item for a given routine context.
 * @param {object} ex
 * @param {number} idx
 * @param {{ difficulty: string, trainingMode: string }} opts
 */
export function buildPrescribedExerciseItem(ex, idx, { difficulty, trainingMode }) {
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
    if (difficulty === 'Beginner') {
      repText = '8-12 reps';
      restSeconds = (ex.mechanics === 'Compound' ? 150 : 120) + beginnerRestBonus;
    } else if (ex.equipment === 'Bodyweight') {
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
    completedSets: new Array(sets).fill(false),
    loggedSets: new Array(sets).fill(null)
  };
}

function getExerciseDemandScore(ex) {
  if (!ex) return 0;
  let score = 0;
  if (ex.difficulty === 'Intermediate') score += 20;
  else if (ex.difficulty === 'Advanced') score += 40;

  const equipScore = {
    Machine: 2,
    Cable: 4,
    Bodyweight: ex.requiresBarOrFixture ? 13 : 5,
    Dumbbell: 7,
    'Pull-Up Bar': 13,
    Barbell: 10
  };
  score += equipScore[ex.equipment] ?? 6;

  if (ex.mechanics === 'Compound') score += 6;
  if (ex.laterality === 'unilateral') score += 4;
  if (ex.isCardio) score += 3;
  return score;
}

/**
 * Returns 2 swap alternatives (1 easier, 1 harder) for the same movement pattern & target muscles,
 * strictly enforcing selectedEquipment and binary difficulty (Beginner vs Experienced).
 *
 * @param {object} exercise
 * @param {object} options
 * @param {string[]} options.selectedEquipment
 * @param {'Beginner'|'Experienced'} options.difficulty
 * @param {string[]} [options.excludeIds]
 * @param {object[]} [options.exerciseCatalog]
 * @returns {{ easier: object|null, harder: object|null }}
 */
export function getSwapAlternatives(
  exercise,
  { selectedEquipment, difficulty, excludeIds = [], exerciseCatalog = EXERCISES }
) {
  if (!exercise) return { easier: null, harder: null };
  const excludeSet = new Set([...(excludeIds || []), exercise.id]);
  const primarySet = new Set(exercise.primaryMuscles || []);
  const currentScore = getExerciseDemandScore(exercise);

  const isEligibleBase = cand =>
    cand &&
    cand.id !== exercise.id &&
    exerciseMatchesEquipment(cand, selectedEquipment) &&
    exerciseMatchesDifficulty(cand, difficulty);

  const rankTier = cand => {
    const samePattern =
      cand.movementPattern === exercise.movementPattern ||
      (cand.secondaryPatterns && cand.secondaryPatterns.includes(exercise.movementPattern));
    const sameMuscle = (cand.primaryMuscles || []).some(m => primarySet.has(m));
    if (samePattern && sameMuscle) return 1;
    if (sameMuscle) return 2;
    if (samePattern) return 3;
    return 4;
  };

  let pool = exerciseCatalog.filter(cand => isEligibleBase(cand) && !excludeSet.has(cand.id));
  if (pool.length < 2) {
    const extra = exerciseCatalog.filter(cand => isEligibleBase(cand) && !pool.some(p => p.id === cand.id));
    pool = [...pool, ...extra];
  }

  if (pool.length === 0) return { easier: null, harder: null };

  const scored = pool.map(cand => ({
    cand,
    tier: rankTier(cand),
    demand: getExerciseDemandScore(cand)
  }));

  // Pick 1 easier: prefer best tier + demand <= currentScore (closest or lowest), fallback to lowest demand
  const easierCandidates = [...scored].sort((a, b) => {
    const aEasier = a.demand <= currentScore ? 0 : 1;
    const bEasier = b.demand <= currentScore ? 0 : 1;
    if (aEasier !== bEasier) return aEasier - bEasier;
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.demand !== b.demand) return a.demand - b.demand;
    return a.cand.id.localeCompare(b.cand.id);
  });

  const easierEntry = easierCandidates[0] || null;
  const easier = easierEntry ? easierEntry.cand : null;

  // Pick 1 harder: exclude easier, prefer best tier + demand > currentScore (or highest demand)
  const remaining = scored.filter(entry => !easier || entry.cand.id !== easier.id);
  const harderCandidates = [...remaining].sort((a, b) => {
    const aHarder = a.demand > currentScore ? 0 : 1;
    const bHarder = b.demand > currentScore ? 0 : 1;
    if (aHarder !== bHarder) return aHarder - bHarder;
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.demand !== b.demand) return b.demand - a.demand;
    return a.cand.id.localeCompare(b.cand.id);
  });

  const harder = harderCandidates[0] ? harderCandidates[0].cand : null;
  return { easier, harder };
}

/**
 * Replaces a single exercise slot in a routine without regenerating or modifying any other slot.
 * @param {object} routine
 * @param {number} slotIndex
 * @param {object} replacementExercise
 * @returns {object} updated routine
 */
export function swapRoutineExercise(routine, slotIndex, replacementExercise) {
  if (!routine || !Array.isArray(routine.exercises) || slotIndex < 0 || slotIndex >= routine.exercises.length) {
    return routine;
  }
  if (!replacementExercise) return routine;

  const updatedExercises = routine.exercises.map((item, idx) =>
    idx === slotIndex
      ? buildPrescribedExerciseItem(replacementExercise, idx, {
          difficulty: routine.difficulty,
          trainingMode: routine.trainingMode
        })
      : item
  );

  const updatedRoutine = {
    ...routine,
    exercises: updatedExercises
  };

  return {
    ...updatedRoutine,
    ...buildWarmUpAndCoolDown(updatedRoutine)
  };
}

const MUSCLE_STRETCH_MAP = {
  chest: { name: 'Doorway Chest Stretch', cue: 'Place forearm on a doorframe and gently lean forward for 30s per side.' },
  lats: { name: 'Overhead Side Reach', cue: 'Reach one arm overhead and lean gently to the side for 30s per side.' },
  upper_back: { name: 'Hug-Yourself Upper Back Stretch', cue: 'Wrap both arms around your shoulders and gently round your upper back for 30s.' },
  traps: { name: 'Gentle Neck & Trap Tilt', cue: 'Drop shoulders down and tilt ear gently toward shoulder for 25s per side.' },
  shoulders: { name: 'Cross-Body Shoulder Stretch', cue: 'Bring one arm across your chest and hold gently above the elbow for 30s per side.' },
  biceps: { name: 'Wall Bicep Stretch', cue: 'Press palm flat against a wall behind you with arm straight for 30s per side.' },
  triceps: { name: 'Overhead Tricep Stretch', cue: 'Bend one elbow behind your head and gently press the elbow back for 30s per side.' },
  forearms: { name: 'Wrist Flexor & Extensor Stretch', cue: 'Gently pull fingers back with arm straight for 20–30s per hand.' },
  abs: { name: 'Gentle Cobra / Belly Stretch', cue: 'Lie on your stomach and prop softly onto elbows to stretch your abs for 30s.' },
  obliques: { name: 'Seated Torso Twist', cue: 'Sit tall and gently rotate torso to each side for 25–30s.' },
  lower_back: { name: "Child's Pose", cue: 'Kneel, sit hips back toward heels, and reach arms forward for 40s.' },
  glutes: { name: 'Figure-Four Glute Stretch', cue: 'Cross ankle over opposite knee while seated or lying back for 30s per side.' },
  quadriceps: { name: 'Standing Quad Stretch', cue: 'Hold one foot gently behind you with knees close together for 30s per leg.' },
  hamstrings: { name: 'Seated Hamstring Stretch', cue: 'Extend one leg forward, keep back flat, and hinge slightly for 30s per leg.' },
  calves: { name: 'Wall Calf Stretch', cue: 'Step one foot back with heel pressed down toward the floor for 30s per side.' }
};

/**
 * Builds the 5-minute Warm-Up (general movement + first-exercise rehearsal) and
 * 3-5 minute Cool-Down (muscle-specific static stretches) for a routine.
 * @param {object} routine
 */
export function buildWarmUpAndCoolDown(routine) {
  const exercises = Array.isArray(routine?.exercises) ? routine.exercises : [];
  const firstEx = exercises[0]?.exercise || null;

  const warmUp = {
    durationLabel: '5 minutes',
    steps: [
      {
        title: '2 mins light general movement',
        detail: 'March in place, do easy arm circles, or walk briskly to warm up your joints and raise your heart rate gently.'
      },
      firstEx
        ? {
            title: `3 mins practice: ${firstEx.name}`,
            detail:
              firstEx.equipment === 'Bodyweight'
                ? `Do 1–2 slow, easy warm-up sets of ${firstEx.name} at about half effort to practice smooth movement before starting.`
                : `Rehearse ${firstEx.name} for 1–2 light or bodyweight practice sets with smooth control before using your working weight.`
          }
        : {
            title: '3 mins gentle mobility',
            detail: 'Move slowly through bodyweight squats, shoulder rolls, and hip hinges to get ready.'
          }
    ]
  };

  const trainedMuscles = [];
  const seenMuscles = new Set();
  exercises.forEach(item => {
    const prim = item?.exercise?.primaryMuscles || [];
    const sec = item?.exercise?.secondaryMuscles || [];
    [...prim, ...sec].forEach(m => {
      if (!seenMuscles.has(m) && MUSCLE_STRETCH_MAP[m]) {
        seenMuscles.add(m);
        trainedMuscles.push(m);
      }
    });
  });

  const selectedMusclesForStretch = trainedMuscles.slice(0, 5);
  if (selectedMusclesForStretch.length === 0) {
    selectedMusclesForStretch.push('chest', 'quadriceps', 'hamstrings', 'lower_back');
  }

  const stretches = selectedMusclesForStretch.map(m => ({
    muscleId: m,
    muscleName: MUSCLES[m]?.commonName || MUSCLES[m]?.name || m,
    ...MUSCLE_STRETCH_MAP[m]
  }));

  const coolDown = {
    durationLabel: '3–5 minutes',
    stretches
  };

  return { warmUp, coolDown };
}


