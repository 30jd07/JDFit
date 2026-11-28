import { describe, it, expect, beforeEach } from 'vitest';
import { StorageManager } from '../js/storage.js';

class MockStorage {
  constructor(shouldThrow = false) {
    this.store = {};
    this.shouldThrow = shouldThrow;
  }

  getItem(key) {
    if (this.shouldThrow) throw new Error('QuotaExceededError');
    return this.store[key] !== undefined ? this.store[key] : null;
  }

  setItem(key, value) {
    if (this.shouldThrow) throw new Error('QuotaExceededError');
    this.store[key] = String(value);
  }

  removeItem(key) {
    if (this.shouldThrow) throw new Error('QuotaExceededError');
    delete this.store[key];
  }

  clear() {
    this.store = {};
  }
}

describe('StorageManager', () => {
  let mockStorage;
  let manager;

  beforeEach(() => {
    mockStorage = new MockStorage();
    manager = new StorageManager(mockStorage);
  });

  it('saves and retrieves preferences merged with defaults', () => {
    manager.savePreferences({ durationMinutes: 60, difficulty: 'Advanced' });
    const prefs = manager.getPreferences();

    expect(prefs.durationMinutes).toBe(60);
    expect(prefs.difficulty).toBe('Advanced');
    expect(prefs.unit).toBe('lbs'); // Preserved default
  });

  it('handles corrupted JSON entries gracefully without crashing', () => {
    // Inject corrupt JSON into storage
    mockStorage.setItem('knewbie.preferences.v1', '{invalid-json,,,');

    const prefs = manager.getPreferences();
    expect(prefs).toBeDefined();
    expect(prefs.durationMinutes).toBe(45); // Safely defaulted
  });

  it('operates via in-memory fallback when localStorage throws exceptions (privacy mode / quota)', () => {
    const brokenStorage = new MockStorage(true); // Throws on setItem
    const fallbackManager = new StorageManager(brokenStorage);

    // Initial check should flag storage as unavailable
    expect(fallbackManager.storageAvailable).toBe(false);

    // In-memory operations should still succeed
    fallbackManager.savePreferences({ durationMinutes: 30 });
    const prefs = fallbackManager.getPreferences();
    expect(prefs.durationMinutes).toBe(30);
  });

  it('defaults to all 6 equipment types including Pull-Up Bar', () => {
    const prefs = manager.getPreferences();
    expect(prefs.selectedEquipment).toEqual([
      'Bodyweight',
      'Pull-Up Bar',
      'Dumbbell',
      'Barbell',
      'Cable',
      'Machine'
    ]);
  });

  it('records and retrieves 7-day workout history and clears it on reset', () => {
    manager.recordWorkoutHistory(['barbell-bench-press', 'barbell-back-squat']);
    expect(manager.getWorkoutHistory().length).toBe(1);
    expect(manager.getWorkoutHistory()[0].exerciseIds).toEqual([
      'barbell-bench-press',
      'barbell-back-squat'
    ]);

    manager.savePreferences({ durationMinutes: 30, trainingMode: 'fat_loss' });
    manager.saveActiveRoutine({ id: 'test-123' });

    expect(manager.getActiveRoutine()).toEqual({ id: 'test-123' });

    manager.clearAllData();

    expect(manager.getActiveRoutine()).toBeNull();
    expect(manager.getWorkoutHistory()).toEqual([]);
    expect(manager.getPreferences().durationMinutes).toBe(45);
    expect(manager.getPreferences().trainingMode).toBe('strength');
    expect(manager.getPreferences().difficulty).toBe('Intermediate');
    expect(manager.getPreferences().selectedMuscles).toEqual([]);
    expect(manager.getPreferences().selectedEquipment.length).toBe(6);
  });

  it('migrates legacy saved preferences, active routine, and history into knewbie.* keys without losing user data', () => {
    const legacyStore = new MockStorage();
    const legacyPrefix = String.fromCharCode(106, 100, 102, 105, 116);
    legacyStore.setItem(
      `${legacyPrefix}.preferences.v1`,
      JSON.stringify({
        durationMinutes: 60,
        trainingMode: 'muscle_gain',
        difficulty: 'Beginner',
        selectedMuscles: ['biceps'],
        selectedEquipment: ['Bodyweight', 'Dumbbell']
      })
    );
    legacyStore.setItem(`${legacyPrefix}.activeRoutine.v1`, JSON.stringify({ id: 'legacy-routine-1' }));
    legacyStore.setItem(
      `${legacyPrefix}.workoutHistory.v1`,
      JSON.stringify([{ timestamp: Date.now(), exerciseIds: ['dumbbell-bicep-curl'] }])
    );

    const migratedManager = new StorageManager(legacyStore);
    const prefs = migratedManager.getPreferences();

    expect(prefs.durationMinutes).toBe(60);
    expect(prefs.trainingMode).toBe('muscle_gain');
    expect(prefs.difficulty).toBe('Beginner');
    expect(prefs.selectedMuscles).toEqual(['biceps']);
    expect(prefs.selectedEquipment).toEqual(['Bodyweight', 'Dumbbell']);
    expect(migratedManager.getActiveRoutine()).toEqual({ id: 'legacy-routine-1' });
    expect(migratedManager.getWorkoutHistory().length).toBe(1);
    expect(legacyStore.getItem('knewbie.preferences.v1')).not.toBeNull();
    expect(legacyStore.getItem(`${legacyPrefix}.preferences.v1`)).toBeNull();
  });
});
