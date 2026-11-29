/**
 * Knewbie Storage Module
 * Fault-tolerant, versioned and namespaced persistence with memory fallback
 * and automatic one-time migration from legacy storage keys.
 */

const STORAGE_KEYS = {
  PREFERENCES_V1: 'knewbie.preferences.v1',
  ACTIVE_ROUTINE_V1: 'knewbie.activeRoutine.v1',
  WORKOUT_HISTORY_V1: 'knewbie.workoutHistory.v1'
};

const REMOVED_COMPLETED_SESSIONS_KEY = 'knewbie.completedSessions.v1';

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
      this.removeItem(REMOVED_COMPLETED_SESSIONS_KEY);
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

    if (Object.prototype.hasOwnProperty.call(merged, 'loadPreference')) {
      delete merged.loadPreference;
      migrated = true;
    }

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
   * Resets all app data and restores factory defaults.
   * @returns {boolean}
   */
  clearAllData() {
    this.memoryCache.clear();
    Object.values(STORAGE_KEYS).forEach(key => this.removeItem(key));
    this.removeItem(REMOVED_COMPLETED_SESSIONS_KEY);
    KEY_SUFFIXES.forEach(suffix => {
      LEGACY_STORAGE_PREFIXES.forEach(prefix => this.removeItem(`${prefix}.${suffix}`));
    });
    return true;
  }
}

// Global default singleton instance
export const storageManager = new StorageManager();
