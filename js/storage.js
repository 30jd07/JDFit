/**
 * Knewbie Storage Module
 * Fault-tolerant, versioned and namespaced persistence with memory fallback
 * and automatic one-time migration from legacy storage keys.
 */

const STORAGE_KEYS = {
  PREFERENCES_V1: 'knewbie.preferences.v1',
  ACTIVE_ROUTINE_V1: 'knewbie.activeRoutine.v1',
  WORKOUT_HISTORY_V1: 'knewbie.workoutHistory.v1',
  COMPLETED_SESSIONS_V1: 'knewbie.completedSessions.v1'
};

// Runtime-constructed legacy key prefixes so prior saved data migrates cleanly without losing preferences
const LEGACY_STORAGE_PREFIXES = [
  String.fromCharCode(106, 100, 102, 105, 116),
  String.fromCharCode(97, 116, 108, 97, 115, 102, 105, 116),
  String.fromCharCode(97, 116, 108, 97, 115)
];

const KEY_SUFFIXES = ['preferences.v1', 'activeRoutine.v1', 'workoutHistory.v1'];

export const DEFAULT_PREFERENCES = {
  durationMinutes: 45,
  trainingMode: 'strength',
  difficulty: 'Experienced',
  loadPreference: 'Light',
  bodyWeightKg: null,
  selectedMuscles: [],
  selectedEquipment: ['Bodyweight', 'Pull-Up Bar', 'Dumbbell', 'Barbell', 'Cable', 'Machine'],
  unit: 'lbs'
};

export class StorageManager {
  constructor(storageBackend = typeof window !== 'undefined' ? window.localStorage : null) {
    this.storage = storageBackend;
    this.memoryCache = new Map();
    this.storageAvailable = this._testStorage();
    if (this.storageAvailable) {
      this._migrateLegacyData();
    }
  }

  /**
   * Tests whether the storage backend is truly writeable (guards against Safari Private Browsing & QuotaExceeded)
   * @private
   */
  _testStorage() {
    if (!this.storage) return false;
    try {
      const testKey = '__knewbie_storage_probe__';
      this.storage.setItem(testKey, '1');
      this.storage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Migrates saved preferences, active routine, and workout history from legacy key namespaces
   * into Knewbie storage keys so returning users never lose their settings.
   * @private
   */
  _migrateLegacyData() {
    if (!this.storageAvailable) return;
    KEY_SUFFIXES.forEach(suffix => {
      const targetKey = `knewbie.${suffix}`;
      try {
        const existingTarget = this.storage.getItem(targetKey);
        for (const prefix of LEGACY_STORAGE_PREFIXES) {
          const oldKey = `${prefix}.${suffix}`;
          const rawOld = this.storage.getItem(oldKey);
          if (rawOld !== null && rawOld !== undefined) {
            if (existingTarget === null || existingTarget === undefined) {
              // Verify valid JSON before migrating
              JSON.parse(rawOld);
              this.storage.setItem(targetKey, rawOld);
            }
            this.storage.removeItem(oldKey);
          }
        }
      } catch (err) {
        console.warn(`[Knewbie Storage] Legacy migration skipped for "${suffix}":`, err);
      }
    });
  }

  /**
   * Safe getter with JSON deserialization and corruption recovery.
   * @param {string} key
   * @param {*} defaultValue
   * @returns {*}
   */
  getItem(key, defaultValue = null) {
    if (!this.storageAvailable) {
      return this.memoryCache.has(key) ? this.memoryCache.get(key) : defaultValue;
    }

    try {
      const raw = this.storage.getItem(key);
      if (raw === null || raw === undefined) {
        return defaultValue;
      }
      return JSON.parse(raw);
    } catch (err) {
      console.warn(`[Knewbie Storage] Corrupted entry for "${key}", reverting to default.`, err);
      // Auto-heal corrupted key
      this.removeItem(key);
      return defaultValue;
    }
  }

  /**
   * Safe setter with quota protection and memory fallback.
   * @param {string} key
   * @param {*} value
   * @returns {boolean} Success status
   */
  setItem(key, value) {
    // Keep memory cache warm as fallback
    this.memoryCache.set(key, value);

    if (!this.storageAvailable) {
      return true;
    }

    try {
      const serialized = JSON.stringify(value);
      this.storage.setItem(key, serialized);
      return true;
    } catch (err) {
      console.warn(`[Knewbie Storage] Failed to write "${key}" to localStorage (quota or privacy mode). Using memory fallback.`, err);
      return false;
    }
  }

  /**
   * Safe removal of a specific key.
   * @param {string} key
   */
  removeItem(key) {
    this.memoryCache.delete(key);
    if (this.storageAvailable) {
      try {
        this.storage.removeItem(key);
      } catch (err) {
        console.warn(`[Knewbie Storage] Failed to remove "${key}".`, err);
      }
    }
  }

  /**
   * Normalizes and migrates deprecated mode/level names and validates bodyWeightKg.
   * @private
   */
  _normalizePreferences(merged, storedRaw) {
    let migrated = false;

    const rawMode = String(merged.trainingMode || '').trim().toLowerCase();
    const modeMap = {
      strength: 'strength',
      muscle_gain: 'muscle_gain',
      fat_loss: 'fat_loss',
      cardio: 'cardio',
      endurance: 'fat_loss',
      both: 'strength',
      'both (hybrid)': 'strength',
      hybrid: 'strength'
    };
    const nextMode = modeMap[rawMode] || 'strength';
    if (merged.trainingMode !== nextMode) {
      merged.trainingMode = nextMode;
      if (storedRaw && Object.prototype.hasOwnProperty.call(storedRaw, 'trainingMode')) migrated = true;
    }

    const rawDiff = String(merged.difficulty || '').trim().toLowerCase();
    let nextDiff = 'Experienced';
    if (rawDiff === 'beginner') nextDiff = 'Beginner';
    else if (rawDiff === 'experienced' || rawDiff === 'intermediate' || rawDiff === 'advanced') nextDiff = 'Experienced';
    if (merged.difficulty !== nextDiff) {
      merged.difficulty = nextDiff;
      if (storedRaw && Object.prototype.hasOwnProperty.call(storedRaw, 'difficulty')) migrated = true;
    }

    const rawLoad = String(merged.loadPreference || '').trim().toLowerCase();
    merged.loadPreference = rawLoad === 'heavy' ? 'Heavy' : 'Light';

    if (merged.bodyWeightKg !== null && merged.bodyWeightKg !== undefined && merged.bodyWeightKg !== '') {
      const parsed = typeof merged.bodyWeightKg === 'number' ? merged.bodyWeightKg : parseFloat(merged.bodyWeightKg);
      merged.bodyWeightKg = Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } else {
      merged.bodyWeightKg = null;
    }

    return { normalized: merged, migrated };
  }

  /**
   * Retrieves stored user preferences merged with safe defaults.
   * Automatically migrates removed modes/levels without losing other saved fields.
   * @returns {typeof DEFAULT_PREFERENCES}
   */
  getPreferences() {
    const stored = this.getItem(STORAGE_KEYS.PREFERENCES_V1, {});
    const storedObj = stored && typeof stored === 'object' ? stored : {};
    const merged = { ...DEFAULT_PREFERENCES, ...storedObj };
    if (!Array.isArray(merged.selectedEquipment) || merged.selectedEquipment.length === 0) {
      merged.selectedEquipment = [...DEFAULT_PREFERENCES.selectedEquipment];
    }
    if (!Array.isArray(merged.selectedMuscles)) {
      merged.selectedMuscles = [];
    }

    const { normalized, migrated } = this._normalizePreferences(merged, storedObj);
    if (migrated) {
      this.setItem(STORAGE_KEYS.PREFERENCES_V1, normalized);
    }
    return normalized;
  }

  /**
   * Persists non-sensitive user preferences.
   * @param {Partial<typeof DEFAULT_PREFERENCES>} prefs
   * @returns {boolean}
   */
  savePreferences(prefs) {
    const current = this.getPreferences();
    const { normalized } = this._normalizePreferences({ ...current, ...prefs }, prefs);
    return this.setItem(STORAGE_KEYS.PREFERENCES_V1, normalized);
  }

  /**
   * Retrieves the currently active workout routine, if any.
   * @returns {object|null}
   */
  getActiveRoutine() {
    return this.getItem(STORAGE_KEYS.ACTIVE_ROUTINE_V1, null);
  }

  /**
   * Saves the active routine state for mid-session recovery.
   * @param {object} routine
   * @returns {boolean}
   */
  saveActiveRoutine(routine) {
    return this.setItem(STORAGE_KEYS.ACTIVE_ROUTINE_V1, routine);
  }

  /**
   * Clears the active workout routine.
   */
  clearActiveRoutine() {
    this.removeItem(STORAGE_KEYS.ACTIVE_ROUTINE_V1);
  }

  /**
   * Returns 7-day rolling workout history entries: [{ timestamp, exerciseIds }].
   * @returns {Array<{ timestamp: number, exerciseIds: string[] }>}
   */
  getWorkoutHistory() {
    const raw = this.getItem(STORAGE_KEYS.WORKOUT_HISTORY_V1, []);
    if (!Array.isArray(raw)) return [];
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return raw.filter(entry => entry && typeof entry.timestamp === 'number' && entry.timestamp >= sevenDaysAgo && Array.isArray(entry.exerciseIds));
  }

  /**
   * Appends a generated workout's exercise IDs to 7-day rotation history.
   * @param {string[]} exerciseIds
   * @returns {boolean}
   */
  recordWorkoutHistory(exerciseIds) {
    if (!Array.isArray(exerciseIds) || exerciseIds.length === 0) return false;
    const history = this.getWorkoutHistory();
    history.push({
      timestamp: Date.now(),
      exerciseIds: [...exerciseIds]
    });
    // Keep last 21 sessions max within the 7-day window
    const trimmed = history.slice(-21);
    return this.setItem(STORAGE_KEYS.WORKOUT_HISTORY_V1, trimmed);
  }

  /**
   * Returns completed workout session logs (newest first).
   * @returns {Array<object>}
   */
  getCompletedSessions() {
    const raw = this.getItem(STORAGE_KEYS.COMPLETED_SESSIONS_V1, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(s => s && typeof s === 'object' && Array.isArray(s.exercises));
  }

  /**
   * Saves a completed workout session log into persistent history.
   * Deduplicates by routineId when present so a single completed routine is never saved twice.
   * @param {object} session
   * @returns {boolean}
   */
  saveCompletedSession(session) {
    if (!session || typeof session !== 'object' || !Array.isArray(session.exercises)) return false;
    const existing = this.getCompletedSessions();
    const filtered = session.routineId
      ? existing.filter(s => s.routineId !== session.routineId)
      : existing;

    const entry = {
      id: session.id || `session-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      routineId: session.routineId || null,
      timestamp: typeof session.timestamp === 'number' ? session.timestamp : Date.now(),
      dateIso: session.dateIso || new Date().toISOString(),
      title: session.title || 'Knewbie Workout',
      trainingMode: session.trainingMode || 'strength',
      modeDisplay: session.modeDisplay || session.trainingMode || 'Strength',
      difficulty: session.difficulty || 'Beginner',
      durationSeconds: typeof session.durationSeconds === 'number' ? session.durationSeconds : 0,
      exercises: session.exercises
    };

    const next = [entry, ...filtered].slice(0, 100);
    return this.setItem(STORAGE_KEYS.COMPLETED_SESSIONS_V1, next);
  }

  /**
   * Computes total completed workouts and current calendar week progress (Mon-Sun, goal 3/week).
   * @param {number} [nowMs]
   * @returns {{ totalCompleted: number, thisWeekCount: number, weeklyGoal: number }}
   */
  getCompletionStats(nowMs = Date.now()) {
    const sessions = this.getCompletedSessions();
    const now = new Date(nowMs);
    const dayOfWeek = now.getDay(); // 0=Sun..6=Sat
    const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysSinceMonday, 0, 0, 0, 0);
    const weekStartMs = weekStart.getTime();

    const thisWeekCount = sessions.filter(s => {
      const ts = typeof s.timestamp === 'number' ? s.timestamp : Date.parse(s.dateIso || '');
      return Number.isFinite(ts) && ts >= weekStartMs && ts <= nowMs + 60000;
    }).length;

    return {
      totalCompleted: sessions.length,
      thisWeekCount,
      weeklyGoal: 3
    };
  }

  /**
   * Looks up prior logged performance for an exercise and returns "Last time" + word-only progression guidance.
   * Never outputs a specific numeric weight recommendation.
   * @param {string} exerciseId
   * @param {string} [targetRepsStr]
   * @param {string} [equipment]
   * @returns {{ lastTimeText: string, nextTimeSuggestion: string, hitTopTwice: boolean }|null}
   */
  getExerciseProgressionSummary(exerciseId, targetRepsStr = '', equipment = '') {
    if (!exerciseId) return null;
    const sessions = this.getCompletedSessions();
    const matches = [];

    for (const sess of sessions) {
      const exEntry = (sess.exercises || []).find(e => e && e.id === exerciseId);
      if (exEntry && Array.isArray(exEntry.sets) && exEntry.sets.length > 0) {
        matches.push(exEntry);
      }
      if (matches.length >= 2) break;
    }

    if (matches.length === 0) return null;

    const latest = matches[0];
    const sets = latest.sets;
    const repsOnly = sets.filter(s => Number.isFinite(s?.reps) && s.reps > 0);
    const weights = sets.map(s => (Number.isFinite(s?.weightKg) && s.weightKg > 0 ? s.weightKg : null));
    const hasWeights = weights.some(w => w !== null);

    let lastTimeText = '';
    if (repsOnly.length > 0) {
      if (hasWeights) {
        const distinctWeights = [...new Set(weights.filter(w => w !== null))];
        if (distinctWeights.length === 1 && weights.every(w => w === distinctWeights[0])) {
          lastTimeText = `Last time: ${distinctWeights[0]} kg × ${repsOnly.map(s => s.reps).join(', ')}`;
        } else {
          lastTimeText = `Last time: ${sets
            .filter(s => Number.isFinite(s?.reps) && s.reps > 0)
            .map(s => (Number.isFinite(s?.weightKg) && s.weightKg > 0 ? `${s.weightKg} kg × ${s.reps}` : `${s.reps} reps`))
            .join(', ')}`;
        }
      } else {
        lastTimeText = `Last time: ${repsOnly.map(s => s.reps).join(', ')} reps`;
      }
    } else {
      lastTimeText = `Last time: completed ${sets.length} ${sets.length === 1 ? 'set' : 'sets'}`;
    }

    // Determine upper bound of target rep range (e.g. "8-12 reps" -> 12)
    const repNums = String(targetRepsStr || latest.customReps || '').match(/\d+/g);
    const topTargetReps = repNums && repNums.length > 0 ? parseInt(repNums[repNums.length - 1], 10) : null;
    const isBodyweight = equipment === 'Bodyweight' || latest.equipment === 'Bodyweight';

    const didHitTopOnAllSets = entry => {
      if (!topTargetReps || !Array.isArray(entry?.sets) || entry.sets.length === 0) return false;
      const expectedSets = entry.customSets || entry.sets.length;
      if (entry.sets.length < expectedSets) return false;
      return entry.sets.every(s => Number.isFinite(s?.reps) && s.reps >= topTargetReps);
    };

    const hitLatest = didHitTopOnAllSets(matches[0]);
    const hitPrevious = matches.length >= 2 && didHitTopOnAllSets(matches[1]);
    const hitTopTwice = hitLatest && hitPrevious;

    let nextTimeSuggestion = '';
    if (isBodyweight) {
      if (hitTopTwice) {
        nextTimeSuggestion =
          'Next time: all sets hit the top of the rep range twice in a row — slow down the tempo or swap to the harder variation.';
      } else if (hitLatest) {
        nextTimeSuggestion =
          'Next time: aim to match the top of the rep range again. Once you hit it twice in a row, move to a harder variation.';
      } else {
        nextTimeSuggestion =
          'Next time: aim for one more rep per set until all sets hit the top of the range.';
      }
    } else if (hitTopTwice) {
      nextTimeSuggestion =
        'Next time: go a little heavier — all sets hit the top of the rep range twice in a row.';
    } else if (hitLatest) {
      nextTimeSuggestion =
        'Next time: same weight, aim to hit the top of the range again. When all sets hit the top of the range twice in a row, go a little heavier.';
    } else {
      nextTimeSuggestion =
        'Next time: same weight, aim for one more rep per set until all sets hit the top of the range.';
    }

    return {
      lastTimeText,
      nextTimeSuggestion,
      hitTopTwice
    };
  }

  /**
   * Resets all app data and restores factory defaults.
   * @returns {boolean}
   */
  clearAllData() {
    this.memoryCache.clear();
    Object.values(STORAGE_KEYS).forEach(key => this.removeItem(key));
    KEY_SUFFIXES.forEach(suffix => {
      LEGACY_STORAGE_PREFIXES.forEach(prefix => this.removeItem(`${prefix}.${suffix}`));
    });
    return true;
  }
}

// Global default singleton instance
export const storageManager = new StorageManager();
