/**
 * Knewbie Guided Workout Player Module
 * Manages live session execution, timed interval countdowns, rest clocks, audio cues, and ARIA updates.
 */

import { formatSeconds, soundFx, escapeHtml, calculateEstimatedCalories } from './utils.js';
import { mountExerciseVisualizer, getExerciseMovementPattern } from './exerciseVisualizer.js';

export class WorkoutPlayer {
  /**
   * @param {object} options
   * @param {HTMLElement} options.modalElement
   * @param {HTMLElement} options.bodyElement
   * @param {HTMLElement} options.footerElement
   * @param {HTMLElement} options.timerBadgeElement
   * @param {HTMLElement} options.titleElement
   * @param {HTMLElement} options.liveRegionElement
   * @param {Function} [options.getBodyWeightKg]
   * @param {number|null} [options.bodyWeightKg]
   * @param {Function} options.onSessionUpdate
   */
  constructor(options) {
    this.modalEl = options.modalElement;
    this.bodyEl = options.bodyElement;
    this.footerEl = options.footerElement;
    this.timerBadgeEl = options.timerBadgeElement;
    this.titleEl = options.titleElement;
    this.liveRegionEl = options.liveRegionElement;
    this.getBodyWeightKg = typeof options.getBodyWeightKg === 'function' ? options.getBodyWeightKg : null;
    this.bodyWeightKg = options.bodyWeightKg ?? null;
    this.onSessionUpdate = options.onSessionUpdate || (() => {});

    this.routine = null;
    this.currentExerciseIndex = 0;
    this.currentSetIndex = 0;
    this.phase = 'exercise'; // 'exercise' | 'rest' | 'finished'
    this.secondsRemaining = 0;
    this.totalSeconds = 0;
    this.isPaused = false;
    this.activeVisualizer = null;

    this.stopwatchInterval = null;
    this.countdownInterval = null;
  }

  /**
   * Opens and starts the live player with a given routine.
   * @param {object} routine
   */
  start(routine) {
    if (!routine || !routine.exercises || routine.exercises.length === 0) {
      return;
    }

    this.routine = routine;
    this.currentExerciseIndex = 0;
    this.currentSetIndex = 0;
    this.phase = 'exercise';
    this.totalSeconds = 0;
    this.isPaused = false;

    if (this.titleEl) {
      this.titleEl.textContent = routine.title;
      this.titleEl.setAttribute('title', routine.title);
    }

    this.modalEl.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');

    this._startStopwatch();
    this._setupPhase('exercise', 0, 0);
  }

  /**
   * Closes the player and clears intervals.
   */
  close() {
    this._cleanupVisualizer();
    if (this.modalEl?.classList) {
      this.modalEl.classList.add('hidden');
    }
    if (typeof document !== 'undefined' && document.body?.classList) {
      document.body.classList.remove('overflow-hidden');
    }
    this._clearIntervals();
    this._announce('');
    this.onSessionUpdate(this.routine);
  }

  _cleanupVisualizer() {
    if (this.activeVisualizer) {
      if (typeof this.activeVisualizer.cleanup === 'function') {
        this.activeVisualizer.cleanup();
      }
      this.activeVisualizer = null;
    }
  }

  _clearIntervals() {
    if (this.stopwatchInterval) clearInterval(this.stopwatchInterval);
    if (this.countdownInterval) clearInterval(this.countdownInterval);
  }

  _announce(message) {
    if (this.liveRegionEl) {
      this.liveRegionEl.textContent = message;
    }
  }

  _startStopwatch() {
    if (this.stopwatchInterval) clearInterval(this.stopwatchInterval);
    this.stopwatchInterval = setInterval(() => {
      if (!this.isPaused && this.phase !== 'finished') {
        this.totalSeconds++;
        if (this.timerBadgeEl) {
          this.timerBadgeEl.textContent = formatSeconds(this.totalSeconds);
        }
      }
    }, 1000);
  }

  _setupPhase(phase, exIdx, setIdx) {
    this.phase = phase;
    this.currentExerciseIndex = exIdx;
    this.currentSetIndex = setIdx;

    const item = this.routine.exercises[exIdx];

    if (!item) {
      this._finishWorkout();
      return;
    }

    if (phase === 'exercise') {
      this.secondsRemaining = item.isTimed && item.durationSeconds ? item.durationSeconds : 0;
      this._announce(`Exercise ${exIdx + 1} of ${this.routine.exercises.length}: ${item.exercise.name}, Set ${setIdx + 1} of ${item.customSets}`);
    } else if (phase === 'rest') {
      this.secondsRemaining = item.customRestSeconds || 60;
      this._announce(`Rest period active. ${this.secondsRemaining} seconds rest.`);
    }

    this.render();
    this._startCountdown();
  }

  _startCountdown() {
    if (this.countdownInterval) clearInterval(this.countdownInterval);

    const isTimedPhase =
      this.phase === 'rest' ||
      (this.phase === 'exercise' && this.routine.exercises[this.currentExerciseIndex]?.isTimed);

    if (isTimedPhase && this.secondsRemaining > 0) {
      this.countdownInterval = setInterval(() => {
        if (!this.isPaused) {
          this.secondsRemaining--;

          // Sound tick for the last 3 seconds
          if (this.secondsRemaining <= 3 && this.secondsRemaining > 0) {
            soundFx.playTick();
          }

          if (this.secondsRemaining <= 0) {
            clearInterval(this.countdownInterval);
            soundFx.playChime();

            if (this.phase === 'exercise') {
              this.completeSet();
            } else if (this.phase === 'rest') {
              this.skipRest();
            }
          } else {
            this._updateCountdownDisplay();
          }
        }
      }, 1000);
    }
  }

  completeSet() {
    const item = this.routine.exercises[this.currentExerciseIndex];
    if (!item) return;

    soundFx.playChime();
    item.completedSets[this.currentSetIndex] = true;
    this.onSessionUpdate(this.routine);

    const isLastSet = this.currentSetIndex >= item.customSets - 1;
    const isLastEx = this.currentExerciseIndex >= this.routine.exercises.length - 1;

    if (isLastSet && isLastEx) {
      this._finishWorkout();
      return;
    }

    this._setupPhase('rest', this.currentExerciseIndex, this.currentSetIndex);
  }

  skipRest() {
    const item = this.routine.exercises[this.currentExerciseIndex];
    const isLastSet = this.currentSetIndex >= item.customSets - 1;

    if (isLastSet) {
      const nextExIdx = this.currentExerciseIndex + 1;
      this._setupPhase('exercise', nextExIdx, 0);
    } else {
      const nextSetIdx = this.currentSetIndex + 1;
      this._setupPhase('exercise', this.currentExerciseIndex, nextSetIdx);
    }
  }

  adjustRest(secondsDelta) {
    this.secondsRemaining = Math.max(5, this.secondsRemaining + secondsDelta);
    this._updateCountdownDisplay();
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    this.render();
  }

  previousExercise() {
    if (this.currentExerciseIndex > 0) {
      this._setupPhase('exercise', this.currentExerciseIndex - 1, 0);
    }
  }

  skipExercise() {
    if (this.currentExerciseIndex < this.routine.exercises.length - 1) {
      this._setupPhase('exercise', this.currentExerciseIndex + 1, 0);
    }
  }

  _finishWorkout() {
    this.phase = 'finished';
    this._clearIntervals();
    soundFx.playVictoryFanfare();
    this._announce('Congratulations! You have completed the entire workout session.');
    this.render();
  }

  _updateCountdownDisplay() {
    const displayEl = document.getElementById('playerCountdownDisplay');
    if (displayEl) {
      displayEl.textContent = formatSeconds(this.secondsRemaining);
    }
  }

  render() {
    if (!this.bodyEl || !this.footerEl || !this.routine) return;

    // Finished Phase
    if (this.phase === 'finished') {
      this._cleanupVisualizer();
      const totalExercises = this.routine.exercises.length;
      const completedExercises = this.routine.exercises.filter(i => i.completedSets?.some(Boolean)).length;
      const totalSets = this.routine.exercises.reduce((sum, i) => sum + (i.customSets || 0), 0);
      const completedSets = this.routine.exercises.reduce(
        (sum, i) => sum + (i.completedSets?.filter(Boolean).length || 0),
        0
      );

      const rawWeight = this.getBodyWeightKg ? this.getBodyWeightKg() : this.bodyWeightKg;
      const burn = calculateEstimatedCalories({
        trainingMode: this.routine.trainingMode,
        weightKg: rawWeight,
        elapsedSeconds: this.totalSeconds
      });

      const weightSourceNote = burn.isDefaultWeight
        ? 'Based on 70 kg default weight'
        : `Based on ${burn.effectiveWeightKg} kg saved weight`;

      this.bodyEl.innerHTML = `
        <div class="p-4 sm:p-6 text-center space-y-5">
          <div class="w-16 h-16 rounded-full bg-lime-400/20 border-2 border-lime-400 flex items-center justify-center text-3xl mx-auto animate-bounce">
            🏆
          </div>
          <div class="space-y-1">
            <h3 class="text-2xl font-black text-white font-display">Workout complete</h3>
            <p class="text-xs text-zinc-400">
              Here is how your ${escapeHtml(this.routine.difficulty)} session stacked up.
            </p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
            <div class="p-3.5 rounded-2xl bg-[#090a0d] border border-zinc-800 space-y-1">
              <span class="text-[10px] uppercase font-mono tracking-wider text-zinc-400 block font-semibold">Total Time</span>
              <span id="summaryTotalTime" class="text-xl font-black font-mono text-white tabular-nums block">${formatSeconds(this.totalSeconds)}</span>
              <span class="text-[11px] text-zinc-400 block">Actual elapsed time</span>
            </div>

            <div class="p-3.5 rounded-2xl bg-[#090a0d] border border-zinc-800 space-y-1">
              <span class="text-[10px] uppercase font-mono tracking-wider text-zinc-400 block font-semibold">Completed</span>
              <span id="summaryCompletedCount" class="text-xl font-black font-mono text-lime-300 tabular-nums block">${completedExercises}/${totalExercises} exercises</span>
              <span class="text-[11px] text-zinc-400 block">${completedSets}/${totalSets} sets logged</span>
            </div>

            <div class="p-3.5 rounded-2xl bg-lime-950/40 border border-lime-400/40 space-y-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] uppercase font-mono tracking-wider text-lime-300 font-semibold">Calories Burned</span>
                <span class="px-1.5 py-0.5 rounded bg-lime-400/15 border border-lime-400/40 text-[10px] font-mono font-bold text-lime-300 uppercase">Estimated</span>
              </div>
              <span id="summaryCaloriesValue" class="text-xl font-black font-mono text-white tabular-nums block">~${burn.calories} kcal</span>
              <span id="summaryWeightBasis" class="text-[11px] text-zinc-300 block">${escapeHtml(weightSourceNote)}</span>
            </div>
          </div>

          <p class="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
            Estimate based on your weight and how long the session took — your actual burn varies with effort and rest.
          </p>
        </div>
      `;

      this.footerEl.innerHTML = `
        <button type="button" id="btnFinishPlayer" class="w-full min-h-[48px] py-3.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs uppercase tracking-wider transition-all">
          Return to Workout View
        </button>
      `;

      if (typeof document !== 'undefined') {
        const btn = document.getElementById('btnFinishPlayer');
        if (btn) btn.onclick = () => this.close();
      }
      return;
    }

    // Rest Phase
    if (this.phase === 'rest') {
      this._cleanupVisualizer();
      this.bodyEl.innerHTML = `
        <div class="p-5 sm:p-8 rounded-3xl bg-lime-950/35 border border-lime-400/40 text-center space-y-4">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lime-950 border border-lime-700 text-lime-300 text-xs font-semibold">
            <span class="w-2 h-2 rounded-full bg-lime-400 animate-ping"></span>
            Rest Interval Active
          </span>
          <div class="text-5xl sm:text-6xl font-black font-mono text-white tabular-nums tracking-tight" id="playerCountdownDisplay">
            ${formatSeconds(this.secondsRemaining)}
          </div>
          <p class="text-xs text-zinc-400">Catch your breath and prepare for the next set</p>
          <div class="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-2">
            <button type="button" id="btnRestMinus15" class="min-h-[44px] min-w-[60px] px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono font-bold transition-colors">
              -15s
            </button>
            <button type="button" id="btnRestPlus15" class="min-h-[44px] min-w-[60px] px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono font-bold transition-colors">
              +15s
            </button>
            <button type="button" id="btnSkipRest" class="min-h-[44px] px-5 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs shadow-md shadow-lime-400/20 transition-all">
              Skip Rest ➔
            </button>
          </div>
        </div>
      `;

      this.footerEl.innerHTML = '';
      document.getElementById('btnRestMinus15')?.addEventListener('click', () => this.adjustRest(-15));
      document.getElementById('btnRestPlus15')?.addEventListener('click', () => this.adjustRest(15));
      document.getElementById('btnSkipRest')?.addEventListener('click', () => this.skipRest());
      return;
    }

    // Exercise Phase
    this._cleanupVisualizer();
    const item = this.routine.exercises[this.currentExerciseIndex];
    const ex = item.exercise;
    const patternInfo = getExerciseMovementPattern(ex);

    this.bodyEl.innerHTML = `
      <div class="flex items-center justify-between gap-2 text-xs text-zinc-400 border-b border-zinc-800/80 pb-2.5 flex-wrap">
        <div class="flex items-center gap-2">
          <span>Exercise <strong class="text-white">${this.currentExerciseIndex + 1}</strong> of <strong class="text-white">${this.routine.exercises.length}</strong></span>
          <span class="text-zinc-600">·</span>
          <span class="text-lime-300 font-bold font-mono">Set ${this.currentSetIndex + 1} of ${item.customSets}</span>
        </div>
        <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#090a0d] border border-zinc-800 text-[11px] font-mono text-lime-400" title="Total active workout session time">
          <span class="text-zinc-500">Session:</span>
          <span class="font-bold tabular-nums">${formatSeconds(this.totalSeconds)}</span>
        </div>
      </div>

      <!-- Biomechanical Kinetic Form Animation Visualizer -->
      <div id="playerVisualizerMount" class="w-full"></div>

      <div class="p-4 sm:p-5 rounded-2xl bg-[#090a0d]/90 border border-zinc-800 space-y-3">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap text-[11px] font-mono tracking-wide">
              <span class="text-lime-400 font-semibold">${escapeHtml(patternInfo.subType || patternInfo.label)}</span>
              <span class="text-zinc-500 text-[10px]">· ${escapeHtml(ex.equipment)}</span>
            </div>
            <h3 class="text-base sm:text-lg font-bold text-white leading-snug break-words">${escapeHtml(ex.name)}</h3>
          </div>
          <div class="p-2 sm:p-2.5 rounded-xl bg-lime-950/70 border border-lime-400/40 text-center shrink-0">
            <span class="text-[10px] uppercase font-mono text-lime-400 block font-semibold">${item.isTimed ? 'Timed' : 'Target'}</span>
            <span class="text-sm sm:text-base font-black font-mono text-white">${escapeHtml(item.customReps)}</span>
          </div>
        </div>

        <div class="text-xs text-zinc-300 bg-zinc-900/70 p-3 rounded-xl border border-zinc-800/80 leading-relaxed">
          <strong class="text-lime-300 block mb-1">Coaching Form Cue${this.routine.difficulty === 'Beginner' ? 's' : ''}:</strong>
          ${
            this.routine.difficulty === 'Beginner' && Array.isArray(ex.coachingCues) && ex.coachingCues.length > 1
              ? escapeHtml(ex.coachingCues.slice(0, 3).join(' · '))
              : escapeHtml(ex.coachingCues[0] || 'Maintain smooth tempo and full range of motion.')
          }
        </div>

        ${
          item.isTimed
            ? `
          <div class="p-3.5 sm:p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-2">
            <div>
              <span class="text-[10px] uppercase font-mono text-zinc-400 block font-semibold">Time Remaining</span>
              <span class="text-2xl sm:text-3xl font-black font-mono text-white tabular-nums" id="playerCountdownDisplay">
                ${formatSeconds(this.secondsRemaining)}
              </span>
            </div>
            <button type="button" id="btnResetTimer" class="min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-300 transition-colors">
              Reset Interval
            </button>
          </div>
        `
            : ''
        }
      </div>
    `;

    // Mount visualizer for current exercise
    const visMount = document.getElementById('playerVisualizerMount');
    if (visMount) {
      this.activeVisualizer = mountExerciseVisualizer(ex, visMount, { trainingMode: this.routine.trainingMode });
    }

    if (item.isTimed) {
      document.getElementById('btnResetTimer')?.addEventListener('click', () => {
        this.secondsRemaining = item.durationSeconds || 60;
        this._updateCountdownDisplay();
      });
    }

    const isFirstEx = this.currentExerciseIndex === 0;
    const isLastEx = this.currentExerciseIndex === this.routine.exercises.length - 1;

    this.footerEl.innerHTML = `
      <button type="button" id="btnPrevEx" class="min-h-[48px] py-2.5 px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors ${
        isFirstEx ? 'opacity-30 pointer-events-none' : ''
      }">
        Previous
      </button>

      <button type="button" id="btnCompleteSet" class="flex-1 min-h-[48px] py-3 px-4 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-lime-400/20 transition-all active:scale-[0.98]">
        Complete Set ✓
      </button>

      <button type="button" id="btnSkipEx" class="min-h-[48px] py-2.5 px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors ${
        isLastEx ? 'opacity-30 pointer-events-none' : ''
      }">
        Skip Ex
      </button>
    `;

    document.getElementById('btnPrevEx')?.addEventListener('click', () => this.previousExercise());
    document.getElementById('btnCompleteSet')?.addEventListener('click', () => this.completeSet());
    document.getElementById('btnSkipEx')?.addEventListener('click', () => this.skipExercise());
  }
}
