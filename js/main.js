/**
 * Knewbie Main Application Controller
 * Orchestrates UI views, Knewbie Map SVG selector, user events, validation, and storage.
 */

import { MUSCLES, EQUIPMENT_OPTIONS, EXERCISES } from './exerciseData.js';
import { generateWorkout, getSwapAlternatives, swapRoutineExercise, buildWarmUpAndCoolDown } from './workoutEngine.js';
import { calculateOneRepMax, validate1RMInput } from './oneRmCalculator.js';
import { storageManager } from './storage.js';
import { WorkoutPlayer } from './player.js';
import { setupGlobalErrorHandling, escapeHtml, formatSeconds } from './utils.js';
import { mountExerciseVisualizer, getExerciseMovementPattern } from './exerciseVisualizer.js';
import { initGlossaryDelegation, glossaryInlineButton, getPlainPatternGlossaryKey } from './glossary.js';

// Application State
const ALL_EQUIPMENT = ['Bodyweight', 'Pull-Up Bar', 'Dumbbell', 'Barbell', 'Cable', 'Machine'];

let appState = {
  durationMinutes: 45,
  trainingMode: 'strength',
  difficulty: 'Experienced',
  loadPreference: 'Light',
  bodyWeightKg: null,
  selectedMuscles: [],
  selectedEquipment: [...ALL_EQUIPMENT],
  viewSide: 'front', // 'front' | 'back'
  currentRoutine: null,
  activePage: 'config' // 'config' | 'results'
};

let workoutPlayer = null;

// ==========================================
// INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  // 1. Setup global resilience error boundary
  setupGlobalErrorHandling(message => {
    showError(message);
  });

  // 2. Load stored preferences
  const savedPrefs = storageManager.getPreferences();
  appState = {
    ...appState,
    durationMinutes: savedPrefs.durationMinutes || 45,
    trainingMode: savedPrefs.trainingMode || 'strength',
    difficulty: savedPrefs.difficulty || 'Experienced',
    loadPreference: savedPrefs.loadPreference === 'Heavy' ? 'Heavy' : 'Light',
    bodyWeightKg: typeof savedPrefs.bodyWeightKg === 'number' && savedPrefs.bodyWeightKg > 0 ? savedPrefs.bodyWeightKg : null,
    selectedMuscles: Array.isArray(savedPrefs.selectedMuscles) ? savedPrefs.selectedMuscles : [],
    selectedEquipment:
      Array.isArray(savedPrefs.selectedEquipment) && savedPrefs.selectedEquipment.length > 0
        ? savedPrefs.selectedEquipment
        : [...ALL_EQUIPMENT]
  };

  // 3. Initialize workout player
  workoutPlayer = new WorkoutPlayer({
    modalElement: document.getElementById('playerModal'),
    bodyElement: document.getElementById('playerBody'),
    footerElement: document.getElementById('playerFooter'),
    timerBadgeElement: document.getElementById('playerTotalTime'),
    titleElement: document.getElementById('playerRoutineTitle'),
    liveRegionElement: document.getElementById('appLiveRegion'),
    getBodyWeightKg: () => appState.bodyWeightKg,
    onSessionUpdate: routine => {
      appState.currentRoutine = routine;
      storageManager.saveActiveRoutine(routine);
      renderResults();
    },
    onWorkoutComplete: session => {
      storageManager.saveCompletedSession(session);
      renderStreakUI();
      if (appState.activePage === 'results') {
        renderResults();
      }
    }
  });

  // 4. Attach Event Listeners
  bindEvents();
  initGlossaryDelegation();

  // 5. Initial Render
  renderConfigUI();

  // 6. Register Service Worker for offline PWA capabilities
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('/sw.js').catch(err => {
      console.warn('[Knewbie] Service worker registration skipped:', err);
    });
  }
});

// ==========================================
// EVENT BINDINGS
// ==========================================
function bindEvents() {
  // Navigation
  document.getElementById('btnHeaderBack')?.addEventListener('click', () => switchPage('config'));
  document.getElementById('btnResultsBack')?.addEventListener('click', () => switchPage('config'));

  // Duration Buttons
  [30, 45, 60].forEach(mins => {
    document.getElementById(`btnDur${mins}`)?.addEventListener('click', () => {
      setDuration(mins);
    });
  });

  // Training Mode Buttons
  const modeButtonIds = {
    strength: 'btnModeStrength',
    muscle_gain: 'btnModeMuscleGain',
    fat_loss: 'btnModeFatLoss',
    cardio: 'btnModeCardio'
  };
  Object.entries(modeButtonIds).forEach(([mode, btnId]) => {
    document.getElementById(btnId)?.addEventListener('click', () => {
      setMode(mode);
    });
  });

  // Experience Level Buttons
  ['Beginner', 'Experienced'].forEach(lvl => {
    document.getElementById(`btnDiff${lvl}`)?.addEventListener('click', () => {
      setDifficulty(lvl);
    });
  });

  // Load Preference Buttons
  ['Light', 'Heavy'].forEach(load => {
    document.getElementById(`btnLoad${load}`)?.addEventListener('click', () => {
      setLoadPreference(load);
    });
  });

  // Optional Body Weight (kg) Input
  const weightInput = document.getElementById('inputBodyWeight');
  const handleWeightInput = () => {
    if (!weightInput) return;
    const raw = weightInput.value.trim();
    if (!raw) {
      appState.bodyWeightKg = null;
      persistPreferences();
      return;
    }
    const parsed = parseFloat(raw);
    appState.bodyWeightKg = Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    persistPreferences();
  };
  weightInput?.addEventListener('input', handleWeightInput);
  weightInput?.addEventListener('change', handleWeightInput);

  // Muscle View Side Toggles
  document.getElementById('btnViewFront')?.addEventListener('click', () => setViewSide('front'));
  document.getElementById('btnViewBack')?.addEventListener('click', () => setViewSide('back'));

  // Muscle Select/Clear All
  document.getElementById('btnSelectAllMuscles')?.addEventListener('click', selectAllMuscles);
  document.getElementById('btnClearMuscles')?.addEventListener('click', clearMuscles);

  // Equipment Presets
  document.getElementById('btnHomePreset')?.addEventListener('click', setHomeOnlyPreset);
  document.getElementById('btnGymPreset')?.addEventListener('click', setFullGymPreset);

  // Main Generator & Regenerate Actions
  document.getElementById('btnGenerateWorkout')?.addEventListener('click', handleGenerateWorkout);
  document.getElementById('btnRegenerateWorkout')?.addEventListener('click', handleRegenerateWorkout);

  // Live Workout Player Triggers
  document.getElementById('btnOpenPlayer')?.addEventListener('click', () => {
    if (appState.currentRoutine) workoutPlayer.start(appState.currentRoutine);
  });
  document.getElementById('btnStickyPlay')?.addEventListener('click', () => {
    if (appState.currentRoutine) workoutPlayer.start(appState.currentRoutine);
  });
  document.getElementById('btnClosePlayer')?.addEventListener('click', () => workoutPlayer.close());

  // 1RM Calculator Modal
  document.getElementById('btnOpenCalculator')?.addEventListener('click', openCalculatorModal);
  document.getElementById('btnCloseCalculator')?.addEventListener('click', closeCalculatorModal);
  document.getElementById('calcWeight')?.addEventListener('input', run1RMCalculation);
  document.getElementById('calcReps')?.addEventListener('input', run1RMCalculation);

  // Reset App Data (Inline Confirm)
  document.getElementById('btnResetAppData')?.addEventListener('click', showResetConfirm);
  document.getElementById('btnConfirmResetData')?.addEventListener('click', confirmResetAppData);
  document.getElementById('btnCancelResetData')?.addEventListener('click', cancelResetAppData);

  // Workout History Modal
  document.getElementById('btnOpenHistory')?.addEventListener('click', openHistoryModal);
  document.getElementById('btnCloseHistory')?.addEventListener('click', closeHistoryModal);
  document.getElementById('historyModal')?.addEventListener('click', event => {
    if (event.target?.id === 'historyModal') {
      closeHistoryModal();
    }
  });
}

// ==========================================
// CONFIGURATION LOGIC & RENDERING
// ==========================================
function setDuration(mins) {
  appState.durationMinutes = mins;
  persistPreferences();
  renderDurationUI();
}

function renderDurationUI() {
  const badge = document.getElementById('durationBadge');
  if (badge) badge.textContent = `${appState.durationMinutes} Mins Total`;

  [30, 45, 60].forEach(mins => {
    const btn = document.getElementById(`btnDur${mins}`);
    if (!btn) return;
    const isSelected = appState.durationMinutes === mins;
    btn.className = isSelected
      ? 'dur-btn min-h-[44px] py-3 px-2 sm:px-3 rounded-2xl text-center border transition-all bg-lime-400 text-zinc-950 border-lime-300 shadow-lg shadow-lime-400/20'
      : 'dur-btn min-h-[44px] py-3 px-2 sm:px-3 rounded-2xl text-center border transition-all bg-[#090a0d] border-zinc-800 text-zinc-300 hover:border-zinc-700';
    btn.setAttribute('aria-pressed', isSelected.toString());
  });
}

function setMode(mode) {
  appState.trainingMode = mode;
  persistPreferences();
  renderModeUI();
}

function renderModeUI() {
  const descEl = document.getElementById('modeDesc');
  const descriptions = {
    strength: `🎯 <strong>Strength:</strong> Heavy ${glossaryInlineButton('compound', 'compound')} lifts — Beginner: <strong>8–12 ${glossaryInlineButton('reps', 'reps')}</strong> to learn the moves. Experienced: <strong>3–6 reps</strong>, heavier weight, <strong>3–5 ${glossaryInlineButton('sets', 'sets')}</strong>, and <strong>120–180s</strong> rest.`,
    muscle_gain: `💪 <strong>Muscle Gain (${glossaryInlineButton('hypertrophy', 'hypertrophy')}):</strong> ${glossaryInlineButton('compound', 'Compound')} lifts plus targeted isolations for <strong>8–12 ${glossaryInlineButton('reps', 'reps')}</strong>, <strong>3–4 ${glossaryInlineButton('sets', 'sets')}</strong>, and <strong>60–90s</strong> rest (or ${glossaryInlineButton('superset', 'superset')} pairings).`,
    fat_loss: `🔥 <strong>Fat Loss:</strong> High-energy ${glossaryInlineButton('circuit-style', 'circuit-style')} training with <strong>40s work / 15–25s rest</strong> ${glossaryInlineButton('intervals', 'intervals')} to keep your heart rate up.`,
    cardio: `🫀 <strong>Cardio:</strong> Zero-equipment bodyweight ${glossaryInlineButton('intervals', 'intervals')} with <strong>1 min work / 25s rest</strong> to build stamina.`
  };

  if (descEl) descEl.innerHTML = descriptions[appState.trainingMode] || '';

  const equipSection = document.getElementById('equipmentSection');
  if (equipSection) {
    equipSection.style.display = appState.trainingMode === 'cardio' ? 'none' : 'block';
  }

  const modeButtonIds = {
    strength: 'btnModeStrength',
    muscle_gain: 'btnModeMuscleGain',
    fat_loss: 'btnModeFatLoss',
    cardio: 'btnModeCardio'
  };

  Object.entries(modeButtonIds).forEach(([m, btnId]) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    const isSelected = appState.trainingMode === m;
    btn.className = isSelected
      ? 'mode-btn min-h-[44px] py-3 px-3 rounded-xl text-left transition-all bg-lime-400 text-zinc-950 shadow-md shadow-lime-400/20'
      : 'mode-btn min-h-[44px] py-3 px-3 rounded-xl text-left transition-all text-zinc-300 hover:text-white';
    const oneLiner = btn.querySelector('.mode-oneliner');
    if (oneLiner) {
      oneLiner.className = isSelected
        ? 'mode-oneliner block text-[11px] font-normal mt-1 leading-snug text-zinc-900'
        : 'mode-oneliner block text-[11px] font-normal mt-1 leading-snug text-zinc-400';
    }
    btn.setAttribute('aria-pressed', isSelected.toString());
  });
}

function setDifficulty(lvl) {
  appState.difficulty = lvl;
  persistPreferences();
  renderDifficultyUI();
}

function renderDifficultyUI() {
  ['Beginner', 'Experienced'].forEach(lvl => {
    const btn = document.getElementById(`btnDiff${lvl}`);
    if (!btn) return;
    const isSelected = appState.difficulty === lvl;
    btn.className = isSelected
      ? 'diff-btn min-h-[44px] py-3 px-3.5 rounded-xl text-left border transition-all bg-lime-950/70 border-lime-400 text-lime-300 shadow-sm'
      : 'diff-btn min-h-[44px] py-3 px-3.5 rounded-xl text-left border transition-all bg-[#090a0d] border-zinc-800 text-zinc-300 hover:text-white';
    btn.setAttribute('aria-pressed', isSelected.toString());
  });
}

function setLoadPreference(load) {
  appState.loadPreference = load === 'Heavy' ? 'Heavy' : 'Light';
  persistPreferences();
  renderLoadPreferenceUI();
}

function renderLoadPreferenceUI() {
  ['Light', 'Heavy'].forEach(load => {
    const btn = document.getElementById(`btnLoad${load}`);
    if (!btn) return;
    const isSelected = appState.loadPreference === load;
    btn.className = isSelected
      ? 'load-btn min-h-[44px] py-3 px-3.5 rounded-xl text-left border transition-all bg-lime-950/70 border-lime-400 text-lime-300 shadow-sm'
      : 'load-btn min-h-[44px] py-3 px-3.5 rounded-xl text-left border transition-all bg-[#090a0d] border-zinc-800 text-zinc-300 hover:text-white';
    btn.setAttribute('aria-pressed', isSelected.toString());
  });
}

function setViewSide(side) {
  appState.viewSide = side;
  const btnFront = document.getElementById('btnViewFront');
  const btnBack = document.getElementById('btnViewBack');

  if (btnFront) {
    btnFront.className = side === 'front'
      ? 'min-h-[44px] px-3.5 py-2 font-semibold rounded-lg bg-lime-400 text-zinc-950'
      : 'min-h-[44px] px-3.5 py-2 font-semibold rounded-lg text-zinc-400 hover:text-white';
    btnFront.setAttribute('aria-selected', (side === 'front').toString());
  }
  if (btnBack) {
    btnBack.className = side === 'back'
      ? 'min-h-[44px] px-3.5 py-2 font-semibold rounded-lg bg-lime-400 text-zinc-950'
      : 'min-h-[44px] px-3.5 py-2 font-semibold rounded-lg text-zinc-400 hover:text-white';
    btnBack.setAttribute('aria-selected', (side === 'back').toString());
  }

  renderBodySvg();
}

function toggleMuscle(muscleId) {
  if (appState.selectedMuscles.includes(muscleId)) {
    appState.selectedMuscles = appState.selectedMuscles.filter(m => m !== muscleId);
  } else {
    appState.selectedMuscles.push(muscleId);
  }
  persistPreferences();
  updateMuscleUI();
}

function selectAllMuscles() {
  appState.selectedMuscles = Object.keys(MUSCLES);
  persistPreferences();
  updateMuscleUI();
}

function clearMuscles() {
  appState.selectedMuscles = [];
  persistPreferences();
  updateMuscleUI();
}

function updateMuscleUI() {
  const label = document.getElementById('muscleCountLabel');
  if (label) {
    if (appState.selectedMuscles.length === 0) {
      label.textContent = 'No muscles selected — will generate a balanced Full Body session.';
    } else {
      const names = appState.selectedMuscles.map(m => MUSCLES[m]?.name || m).join(', ');
      label.textContent = `${appState.selectedMuscles.length} muscle group${appState.selectedMuscles.length > 1 ? 's' : ''} selected: ${names}`;
    }
  }

  renderBodySvg();
  renderMuscleButtons();
}

function renderMuscleButtons() {
  const grid = document.getElementById('muscleButtonsGrid');
  if (!grid) return;
  grid.innerHTML = '';

  Object.values(MUSCLES).forEach(m => {
    const isSel = appState.selectedMuscles.includes(m.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', isSel.toString());
    btn.onclick = () => toggleMuscle(m.id);
    btn.className = `min-h-[44px] flex items-center gap-2.5 p-2.5 rounded-xl text-left border text-xs transition-all ${
      isSel
        ? 'bg-lime-950/75 border-lime-400 text-lime-200 font-bold ring-1 ring-lime-400/40'
        : 'bg-[#090a0d] border-zinc-800 hover:border-zinc-700 text-zinc-300'
    }`;

    const parenMatch = /^([^(]+)(\(.+\))$/.exec(m.name);
    const labelMarkup = parenMatch
      ? `<span class="block leading-tight">${escapeHtml(parenMatch[1].trim())} <span class="text-[10px] font-normal text-zinc-400">${escapeHtml(parenMatch[2])}</span></span>`
      : `<span class="truncate">${escapeHtml(m.name)}</span>`;

    btn.innerHTML = `
      <div class="w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
        isSel ? 'bg-lime-400 border-lime-400 text-zinc-950' : 'border-zinc-700'
      }">
        ${isSel ? '✓' : ''}
      </div>
      <div class="min-w-0">${labelMarkup}</div>
    `;
    grid.appendChild(btn);
  });
}

function showMuscleHoverBadge(muscleId) {
  const badge = document.getElementById('muscleHoverBadge');
  const nameEl = document.getElementById('muscleHoverName');
  const statusEl = document.getElementById('muscleHoverStatus');
  if (!badge || !nameEl || !statusEl) return;

  const muscle = MUSCLES[muscleId];
  if (!muscle) return;

  nameEl.textContent = muscle.name || muscle.commonName || muscleId;
  const isSelected = appState.selectedMuscles.includes(muscleId);
  const exerciseCount = EXERCISES.filter(
    e => e.primaryMuscles.includes(muscleId) || (e.secondaryMuscles && e.secondaryMuscles.includes(muscleId))
  ).length;

  statusEl.textContent = isSelected ? 'Selected (Tap to remove)' : `${exerciseCount} exercises`;
  badge.classList.remove('hidden');
}

function hideMuscleHoverBadge() {
  const badge = document.getElementById('muscleHoverBadge');
  if (badge) badge.classList.add('hidden');
}

function getMuscleAttrs(muscleId, isSelected) {
  if (isSelected) {
    return 'class="muscle-path muscle-selected" fill="#a3e635" stroke="#ffffff" stroke-width="2.5" filter="url(#neonGlow)" style="fill: #a3e635 !important; stroke: #ffffff !important; stroke-width: 2.5px !important; filter: drop-shadow(0 0 10px #a3e635) drop-shadow(0 0 20px rgba(163,230,53,0.9)) !important;"';
  }
  return 'class="muscle-path" fill="#20242c" stroke="#363c48" stroke-width="1.2" style="fill: #20242c; stroke: #363c48; stroke-width: 1.2px;"';
}

function renderBodySvg() {
  const svg = document.getElementById('bodySvg');
  if (!svg) return;
  svg.innerHTML = '';

  const isSel = id => appState.selectedMuscles.includes(id);

  let content = `
    <defs>
      <filter id="neonGlow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur"/>
        <feFlood flood-color="#a3e635" flood-opacity="0.9" result="glowColor"/>
        <feComposite in="glowColor" in2="blur" operator="in" result="glow"/>
        <feMerge>
          <feMergeNode in="glow"/>
          <feMergeNode in="glow"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
      <filter id="hoverGlow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="0" stdDeviation="3" flood-color="#a3e635" flood-opacity="0.65"/>
      </filter>
    </defs>
  `;

  if (appState.viewSide === 'front') {
    content += `
      <circle cx="150" cy="44" r="22" class="fill-zinc-800/80 stroke-zinc-700 pointer-events-none" />

      <!-- Trapezius -->
      <g data-muscle="traps" tabindex="0" role="button" aria-label="Toggle Traps" class="muscle-group ${isSel('traps') ? 'muscle-selected' : ''}">
        <path d="M136 68 L122 84 L140 85 L143 72 Z" ${getMuscleAttrs('traps', isSel('traps'))} />
        <path d="M164 68 L178 84 L160 85 L157 72 Z" ${getMuscleAttrs('traps', isSel('traps'))} />
      </g>

      <!-- Shoulders -->
      <g data-muscle="shoulders" tabindex="0" role="button" aria-label="Toggle Shoulders" class="muscle-group ${isSel('shoulders') ? 'muscle-selected' : ''}">
        <path d="M120 84 C104 88, 92 100, 91 116 C90 126, 96 135, 106 137 C112 126, 118 108, 122 88 Z" ${getMuscleAttrs('shoulders', isSel('shoulders'))} />
        <path d="M180 84 C196 88, 208 100, 209 116 C210 126, 204 135, 194 137 C188 126, 182 108, 178 88 Z" ${getMuscleAttrs('shoulders', isSel('shoulders'))} />
      </g>

      <!-- Chest -->
      <g data-muscle="chest" tabindex="0" role="button" aria-label="Toggle Chest" class="muscle-group ${isSel('chest') ? 'muscle-selected' : ''}">
        <path d="M148 88 L123 88 C115 102, 116 122, 122 136 C134 138, 146 132, 148 122 Z" ${getMuscleAttrs('chest', isSel('chest'))} />
        <path d="M152 88 L177 88 C185 102, 184 122, 178 136 C166 138, 154 132, 152 122 Z" ${getMuscleAttrs('chest', isSel('chest'))} />
      </g>

      <!-- Biceps -->
      <g data-muscle="biceps" tabindex="0" role="button" aria-label="Toggle Biceps" class="muscle-group ${isSel('biceps') ? 'muscle-selected' : ''}">
        <path d="M93 124 C86 138, 88 158, 98 172 C105 168, 108 148, 106 136 Z" ${getMuscleAttrs('biceps', isSel('biceps'))} />
        <path d="M207 124 C214 138, 212 158, 202 172 C195 168, 192 148, 194 136 Z" ${getMuscleAttrs('biceps', isSel('biceps'))} />
      </g>

      <!-- Forearms -->
      <g data-muscle="forearms" tabindex="0" role="button" aria-label="Toggle Forearms" class="muscle-group ${isSel('forearms') ? 'muscle-selected' : ''}">
        <path d="M96 178 C88 195, 78 220, 72 244 C77 246, 84 238, 90 220 C96 205, 101 190, 103 178 Z" ${getMuscleAttrs('forearms', isSel('forearms'))} />
        <path d="M204 178 C212 195, 222 220, 228 244 C223 246, 216 238, 210 220 C204 205, 199 190, 197 178 Z" ${getMuscleAttrs('forearms', isSel('forearms'))} />
      </g>

      <!-- Abs -->
      <g data-muscle="abs" tabindex="0" role="button" aria-label="Toggle Abdominals" class="muscle-group ${isSel('abs') ? 'muscle-selected' : ''}">
        <rect x="135" y="140" width="13" height="15" rx="3" ${getMuscleAttrs('abs', isSel('abs'))} />
        <rect x="152" y="140" width="13" height="15" rx="3" ${getMuscleAttrs('abs', isSel('abs'))} />
        <rect x="135" y="158" width="13" height="16" rx="3" ${getMuscleAttrs('abs', isSel('abs'))} />
        <rect x="152" y="158" width="13" height="16" rx="3" ${getMuscleAttrs('abs', isSel('abs'))} />
        <path d="M135 177 L148 177 L148 206 C143 204, 137 196, 135 186 Z" ${getMuscleAttrs('abs', isSel('abs'))} />
        <path d="M165 177 L152 177 L152 206 C157 204, 163 196, 165 186 Z" ${getMuscleAttrs('abs', isSel('abs'))} />
      </g>

      <!-- Obliques -->
      <g data-muscle="obliques" tabindex="0" role="button" aria-label="Toggle Obliques" class="muscle-group ${isSel('obliques') ? 'muscle-selected' : ''}">
        <path d="M120 144 C116 160, 118 180, 130 196 L131 180 C125 168, 126 154, 130 144 Z" ${getMuscleAttrs('obliques', isSel('obliques'))} />
        <path d="M180 144 C184 160, 182 180, 170 196 L169 180 C175 168, 174 154, 170 144 Z" ${getMuscleAttrs('obliques', isSel('obliques'))} />
      </g>

      <!-- Quadriceps -->
      <g data-muscle="quadriceps" tabindex="0" role="button" aria-label="Toggle Quadriceps" class="muscle-group ${isSel('quadriceps') ? 'muscle-selected' : ''}">
        <path d="M124 216 C112 236, 110 280, 118 335 C125 344, 136 344, 142 334 C148 290, 146 242, 144 216 Z" ${getMuscleAttrs('quadriceps', isSel('quadriceps'))} />
        <path d="M176 216 C188 236, 190 280, 182 335 C175 344, 164 344, 158 334 C152 290, 154 242, 156 216 Z" ${getMuscleAttrs('quadriceps', isSel('quadriceps'))} />
      </g>

      <!-- Calves -->
      <g data-muscle="calves" tabindex="0" role="button" aria-label="Toggle Calves" class="muscle-group ${isSel('calves') ? 'muscle-selected' : ''}">
        <path d="M120 365 C114 390, 114 430, 125 470 L137 470 C143 430, 141 390, 136 365 Z" ${getMuscleAttrs('calves', isSel('calves'))} />
        <path d="M180 365 C186 390, 186 430, 175 470 L163 470 C157 430, 159 390, 164 365 Z" ${getMuscleAttrs('calves', isSel('calves'))} />
      </g>

      <!-- Feet Base -->
      <g class="fill-zinc-800/80 stroke-zinc-700 stroke-1 pointer-events-none">
        <path d="M120 472 L116 498 L136 498 L136 472 Z" />
        <path d="M180 472 L184 498 L164 498 L164 472 Z" />
      </g>
    `;
  } else {
    content += `
      <circle cx="150" cy="44" r="22" class="fill-zinc-800/80 stroke-zinc-700 pointer-events-none" />

      <!-- Traps -->
      <g data-muscle="traps" tabindex="0" role="button" aria-label="Toggle Trapezius" class="muscle-group ${isSel('traps') ? 'muscle-selected' : ''}">
        <path d="M150 68 L124 86 L134 122 L150 148 L166 122 L176 86 Z" ${getMuscleAttrs('traps', isSel('traps'))} />
      </g>

      <!-- Rear Deltoids / Shoulders -->
      <g data-muscle="shoulders" tabindex="0" role="button" aria-label="Toggle Shoulders" class="muscle-group ${isSel('shoulders') ? 'muscle-selected' : ''}">
        <path d="M122 86 C105 92, 94 104, 92 118 C92 126, 98 135, 108 137 C113 124, 118 106, 122 86 Z" ${getMuscleAttrs('shoulders', isSel('shoulders'))} />
        <path d="M178 86 C195 92, 206 104, 208 118 C208 126, 202 135, 192 137 C187 124, 182 106, 178 86 Z" ${getMuscleAttrs('shoulders', isSel('shoulders'))} />
      </g>

      <!-- Upper Back / Rhomboids -->
      <g data-muscle="upper_back" tabindex="0" role="button" aria-label="Toggle Upper Back" class="muscle-group ${isSel('upper_back') ? 'muscle-selected' : ''}">
        <path d="M132 104 L120 120 L132 144 L138 128 Z" ${getMuscleAttrs('upper_back', isSel('upper_back'))} />
        <path d="M168 104 L180 120 L168 144 L162 128 Z" ${getMuscleAttrs('upper_back', isSel('upper_back'))} />
      </g>

      <!-- Triceps -->
      <g data-muscle="triceps" tabindex="0" role="button" aria-label="Toggle Triceps" class="muscle-group ${isSel('triceps') ? 'muscle-selected' : ''}">
        <path d="M93 124 C86 138, 88 158, 98 174 C104 168, 108 148, 107 136 Z" ${getMuscleAttrs('triceps', isSel('triceps'))} />
        <path d="M207 124 C214 138, 212 158, 202 174 C196 168, 192 148, 193 136 Z" ${getMuscleAttrs('triceps', isSel('triceps'))} />
      </g>

      <!-- Forearms -->
      <g data-muscle="forearms" tabindex="0" role="button" aria-label="Toggle Forearms" class="muscle-group ${isSel('forearms') ? 'muscle-selected' : ''}">
        <path d="M96 178 C88 195, 78 220, 72 244 C77 246, 84 238, 90 220 C96 205, 101 190, 103 178 Z" ${getMuscleAttrs('forearms', isSel('forearms'))} />
        <path d="M204 178 C212 195, 222 220, 228 244 C223 246, 216 238, 210 220 C204 205, 199 190, 197 178 Z" ${getMuscleAttrs('forearms', isSel('forearms'))} />
      </g>

      <!-- Lats -->
      <g data-muscle="lats" tabindex="0" role="button" aria-label="Toggle Lats" class="muscle-group ${isSel('lats') ? 'muscle-selected' : ''}">
        <path d="M136 132 C120 134, 114 150, 116 174 C120 184, 132 186, 142 184 L146 148 Z" ${getMuscleAttrs('lats', isSel('lats'))} />
        <path d="M164 132 C180 134, 186 150, 184 174 C180 184, 168 186, 158 184 L154 148 Z" ${getMuscleAttrs('lats', isSel('lats'))} />
      </g>

      <!-- Lower Back -->
      <g data-muscle="lower_back" tabindex="0" role="button" aria-label="Toggle Lower Back" class="muscle-group ${isSel('lower_back') ? 'muscle-selected' : ''}">
        <path d="M142 186 L142 214 L148 214 L148 186 Z" ${getMuscleAttrs('lower_back', isSel('lower_back'))} />
        <path d="M152 186 L152 214 L158 214 L158 186 Z" ${getMuscleAttrs('lower_back', isSel('lower_back'))} />
      </g>

      <!-- Glutes -->
      <g data-muscle="glutes" tabindex="0" role="button" aria-label="Toggle Glutes" class="muscle-group ${isSel('glutes') ? 'muscle-selected' : ''}">
        <path d="M149 216 C132 216, 118 226, 116 250 C114 268, 126 280, 148 280 L149 216 Z" ${getMuscleAttrs('glutes', isSel('glutes'))} />
        <path d="M151 216 C168 216, 182 226, 184 250 C186 268, 174 280, 152 280 L151 216 Z" ${getMuscleAttrs('glutes', isSel('glutes'))} />
      </g>

      <!-- Hamstrings -->
      <g data-muscle="hamstrings" tabindex="0" role="button" aria-label="Toggle Hamstrings" class="muscle-group ${isSel('hamstrings') ? 'muscle-selected' : ''}">
        <path d="M120 286 C116 304, 118 334, 124 354 C132 356, 142 354, 144 340 C146 320, 146 300, 146 286 Z" ${getMuscleAttrs('hamstrings', isSel('hamstrings'))} />
        <path d="M180 286 C184 304, 182 334, 176 354 C168 356, 158 354, 156 340 C154 320, 154 300, 154 286 Z" ${getMuscleAttrs('hamstrings', isSel('hamstrings'))} />
      </g>

      <!-- Calves -->
      <g data-muscle="calves" tabindex="0" role="button" aria-label="Toggle Calves" class="muscle-group ${isSel('calves') ? 'muscle-selected' : ''}">
        <path d="M118 368 C112 390, 112 418, 122 444 C128 466, 134 466, 136 444 C144 420, 144 390, 138 368 Z" ${getMuscleAttrs('calves', isSel('calves'))} />
        <path d="M182 368 C188 390, 188 418, 178 444 C172 466, 166 466, 164 444 C156 420, 156 390, 162 368 Z" ${getMuscleAttrs('calves', isSel('calves'))} />
      </g>

      <!-- Feet Base -->
      <g class="fill-zinc-800/80 stroke-zinc-700 stroke-1 pointer-events-none">
        <path d="M120 472 L116 498 L136 498 L136 472 Z" />
        <path d="M180 472 L184 498 L164 498 L164 472 Z" />
      </g>
    `;
  }

  svg.innerHTML = content;

  // Keyboard, Click, and Hover triggers on SVG elements
  svg.querySelectorAll('[data-muscle]').forEach(el => {
    const muscle = el.getAttribute('data-muscle');
    el.addEventListener('click', () => {
      toggleMuscle(muscle);
      showMuscleHoverBadge(muscle);
    });
    el.addEventListener('mouseenter', () => showMuscleHoverBadge(muscle));
    el.addEventListener('mouseleave', hideMuscleHoverBadge);
    el.addEventListener('focus', () => showMuscleHoverBadge(muscle));
    el.addEventListener('blur', hideMuscleHoverBadge);
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleMuscle(muscle);
        showMuscleHoverBadge(muscle);
      }
    });
  });
}

function getEquipmentMiniDiagramSvg(diagramKey) {
  if (diagramKey === 'cable') {
    return `<svg viewBox="0 0 64 48" class="w-12 h-9 shrink-0 text-lime-300" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="6" width="8" height="36" rx="1.5"/><rect x="48" y="6" width="8" height="36" rx="1.5"/><line x1="8" y1="8" x2="56" y2="8"/><circle cx="16" cy="20" r="2.5" fill="currentColor"/><path d="M16 20 L32 28 L28 34"/><circle cx="48" cy="20" r="2.5" fill="currentColor"/><path d="M48 20 L36 28 L40 34"/></svg>`;
  }
  if (diagramKey === 'machine') {
    return `<svg viewBox="0 0 64 48" class="w-12 h-9 shrink-0 text-lime-300" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="10" y="8" width="14" height="32" rx="1.5"/><line x1="12" y1="16" x2="22" y2="16"/><line x1="12" y1="22" x2="22" y2="22"/><line x1="12" y1="28" x2="22" y2="28"/><path d="M28 38 L42 38 L42 22"/><line x1="36" y1="26" x2="52" y2="26"/><line x1="48" y1="12" x2="52" y2="26"/></svg>`;
  }
  return `<svg viewBox="0 0 64 48" class="w-12 h-9 shrink-0 text-lime-300" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="8" x2="12" y2="42"/><line x1="52" y1="8" x2="52" y2="42"/><line x1="8" y1="12" x2="56" y2="12"/><line x1="12" y1="28" x2="22" y2="28"/><line x1="42" y1="28" x2="52" y2="28"/></svg>`;
}

function renderEquipmentUI() {
  const grid = document.getElementById('equipmentGrid');
  if (!grid) return;
  grid.innerHTML = '';

  EQUIPMENT_OPTIONS.forEach(opt => {
    const isChecked = appState.selectedEquipment.includes(opt.key);
    const card = document.createElement('div');
    card.className = `rounded-xl border transition-all ${
      isChecked
        ? 'bg-lime-950/60 border-lime-400 text-lime-200'
        : 'bg-[#090a0d] border-zinc-800 text-zinc-400'
    }`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-equipment', opt.key);
    btn.setAttribute('aria-pressed', isChecked.toString());
    btn.onclick = () => toggleEquipment(opt.key);
    btn.className = 'w-full min-h-[44px] flex items-start gap-3 p-3 text-xs text-left';

    let extraGlossaryHtml = '';
    if (opt.key === 'Pull-Up Bar') {
      extraGlossaryHtml = ` <span class="text-zinc-500">(${glossaryInlineButton('calisthenics', 'calisthenics')})</span>`;
    } else if (opt.key === 'Machine') {
      extraGlossaryHtml = ` <span class="text-zinc-500">(${glossaryInlineButton('selectorized', 'selectorized')} &amp; ${glossaryInlineButton('plate-loaded', 'plate-loaded')})</span>`;
    }

    btn.innerHTML = `
      <div class="w-4 h-4 rounded flex items-center justify-center border shrink-0 mt-0.5 ${
        isChecked ? 'bg-lime-400 border-lime-400 text-zinc-950' : 'border-zinc-700'
      }">
        ${isChecked ? '✓' : ''}
      </div>
      <div class="min-w-0 flex-1">
        <span class="block font-bold ${isChecked ? 'text-white' : 'text-zinc-300'}">${escapeHtml(opt.label)}</span>
        <span class="text-[11px] text-zinc-400 block mt-0.5 leading-snug">${escapeHtml(opt.sub)}${extraGlossaryHtml}</span>
      </div>
    `;
    card.appendChild(btn);

    if (opt.visualCue) {
      const cueRow = document.createElement('div');
      cueRow.className = 'px-3 pb-2.5 pt-0.5 border-t border-zinc-800/60';
      const cueToggleId = `equipCueToggle-${opt.key.replace(/\s+/g, '-')}`;
      const cueBoxId = `equipCueBox-${opt.key.replace(/\s+/g, '-')}`;
      cueRow.innerHTML = `
        <button type="button" id="${cueToggleId}" class="text-[11px] font-semibold text-lime-300 hover:text-lime-200 underline decoration-dotted underline-offset-2 py-1" aria-expanded="false">
          What does this look like?
        </button>
        <div id="${cueBoxId}" class="hidden mt-2 p-2.5 rounded-lg bg-[#090a0d] border border-zinc-800 flex items-center gap-2.5 text-[11px] text-zinc-300 leading-snug">
          ${getEquipmentMiniDiagramSvg(opt.diagramKey)}
          <span>Look for <strong>${escapeHtml(opt.visualCue)}</strong>.</span>
        </div>
      `;
      card.appendChild(cueRow);

      const toggleBtn = cueRow.querySelector(`#${cueToggleId}`);
      const cueBox = cueRow.querySelector(`#${cueBoxId}`);
      toggleBtn?.addEventListener('click', e => {
        e.stopPropagation();
        if (!cueBox) return;
        const willShow = cueBox.classList.contains('hidden');
        cueBox.classList.toggle('hidden');
        toggleBtn.setAttribute('aria-expanded', willShow.toString());
      });
    }

    grid.appendChild(card);
  });

  const isHomeOnly = appState.selectedEquipment.length === 1 && appState.selectedEquipment[0] === 'Bodyweight';
  const isFullGym = ALL_EQUIPMENT.every(eq => appState.selectedEquipment.includes(eq));
  const subtitleEl = document.getElementById('equipSubtitle');
  if (subtitleEl) {
    subtitleEl.textContent = isHomeOnly
      ? '🏠 Home Zero-Equipment mode active — no bars, machines, or accessories.'
      : `${appState.selectedEquipment.length} equipment types active.`;
  }

  const btnHome = document.getElementById('btnHomePreset');
  if (btnHome) {
    btnHome.setAttribute('aria-pressed', isHomeOnly.toString());
    btnHome.className = isHomeOnly
      ? 'min-h-[44px] text-xs font-semibold px-3 py-2 rounded-lg border border-lime-300 bg-lime-400 text-zinc-950 font-bold'
      : 'min-h-[44px] text-xs font-semibold px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-800/80 text-lime-400 hover:bg-zinc-800';
  }

  const btnGym = document.getElementById('btnGymPreset');
  if (btnGym) {
    btnGym.setAttribute('aria-pressed', isFullGym.toString());
    btnGym.className = isFullGym
      ? 'min-h-[44px] text-xs font-semibold px-3 py-2 rounded-lg border border-lime-400/60 bg-lime-950/70 text-lime-300'
      : 'min-h-[44px] text-xs font-semibold px-3 py-2 rounded-lg bg-zinc-800/80 hover:bg-zinc-800 border border-zinc-700 text-zinc-300';
  }
}

function toggleEquipment(key) {
  if (appState.selectedEquipment.includes(key)) {
    if (appState.selectedEquipment.length > 1) {
      appState.selectedEquipment = appState.selectedEquipment.filter(k => k !== key);
    } else {
      showError('You must keep at least one equipment option selected.');
      return;
    }
  } else {
    appState.selectedEquipment.push(key);
  }
  clearError();
  persistPreferences();
  renderEquipmentUI();
}

function setHomeOnlyPreset() {
  clearError();
  appState.selectedEquipment = ['Bodyweight'];
  persistPreferences();
  renderEquipmentUI();
}

function setFullGymPreset() {
  clearError();
  appState.selectedEquipment = [...ALL_EQUIPMENT];
  persistPreferences();
  renderEquipmentUI();
}

function renderBodyWeightUI() {
  const input = document.getElementById('inputBodyWeight');
  if (!input) return;
  const expected = appState.bodyWeightKg !== null && appState.bodyWeightKg !== undefined ? String(appState.bodyWeightKg) : '';
  if (input.value !== expected) {
    input.value = expected;
  }
}

function renderStreakUI() {
  const stats = storageManager.getCompletionStats();
  const totalEl = document.getElementById('streakTotalCompleted');
  const weeklyEl = document.getElementById('streakWeeklyGoal');
  if (totalEl) {
    totalEl.textContent = `${stats.totalCompleted} ${stats.totalCompleted === 1 ? 'workout' : 'workouts'} completed`;
  }
  if (weeklyEl) {
    weeklyEl.textContent = `${stats.thisWeekCount} of ${stats.weeklyGoal} this week`;
  }
}

function renderConfigUI() {
  renderStreakUI();
  renderDurationUI();
  renderModeUI();
  renderDifficultyUI();
  renderLoadPreferenceUI();
  updateMuscleUI();
  renderEquipmentUI();
  renderBodyWeightUI();
}

function persistPreferences() {
  storageManager.savePreferences({
    durationMinutes: appState.durationMinutes,
    trainingMode: appState.trainingMode,
    difficulty: appState.difficulty,
    loadPreference: appState.loadPreference,
    bodyWeightKg: appState.bodyWeightKg,
    selectedMuscles: appState.selectedMuscles,
    selectedEquipment: appState.selectedEquipment
  });
}

// ==========================================
// WORKOUT GENERATION & RESULTS VIEW
// ==========================================
function getRecentHistoryCounts() {
  const history = storageManager.getWorkoutHistory();
  const counts = {};
  history.forEach(entry => {
    (entry.exerciseIds || []).forEach(id => {
      counts[id] = (counts[id] || 0) + 1;
    });
  });
  return counts;
}

function generateAndDisplayRoutine(previousExerciseIds = []) {
  clearError();

  // Clear stale announcements (e.g., lingering rest state) before presenting a new routine
  const live = document.getElementById('appLiveRegion');
  if (live) live.textContent = '';

  try {
    const routine = generateWorkout({
      durationMinutes: appState.durationMinutes,
      selectedMuscles: appState.selectedMuscles,
      selectedEquipment: appState.selectedEquipment,
      difficulty: appState.difficulty,
      trainingMode: appState.trainingMode,
      loadPreference: appState.loadPreference,
      previousExerciseIds,
      recentHistoryCounts: getRecentHistoryCounts()
    });

    appState.currentRoutine = routine;
    storageManager.saveActiveRoutine(routine);
    storageManager.recordWorkoutHistory(routine.exercises.map(i => i.exercise.id));

    renderResults();
    switchPage('results');
  } catch (err) {
    showError(err.message || 'Unable to generate workout with current criteria.');
  }
}

function handleGenerateWorkout() {
  const prevIds = appState.currentRoutine?.exercises?.map(i => i.exercise.id) || [];
  generateAndDisplayRoutine(prevIds);
}

function handleRegenerateWorkout() {
  const prevIds = appState.currentRoutine?.exercises?.map(i => i.exercise.id) || [];
  generateAndDisplayRoutine(prevIds);
}

function renderResults() {
  const routine = appState.currentRoutine;
  if (!routine) return;

  const titleEl = document.getElementById('resultsTitle');
  const badgeEl = document.getElementById('resultsMetaBadge');
  const subEl = document.getElementById('resultsSub');
  const countEl = document.getElementById('resultsCountHeader');

  const modeLabel = routine.modeDisplay || routine.trainingMode;

  if (titleEl) titleEl.textContent = routine.title;
  if (badgeEl) {
    badgeEl.textContent = `${routine.durationMinutes} MINS · ${routine.difficulty.toUpperCase()} · ${modeLabel.toUpperCase()}`;
  }
  if (subEl) {
    // Cardio subtitle strictly omits equipment; other modes surface level + mode + duration cleanly
    subEl.textContent =
      routine.trainingMode === 'cardio'
        ? `${routine.difficulty} · HIIT Cardio Circuit · ${routine.exercises.length} Exercises · ${routine.durationMinutes} Mins`
        : `${routine.difficulty} · ${modeLabel} · ${routine.exercises.length} Exercises · ${routine.durationMinutes} Mins`;
  }
  if (countEl) {
    countEl.textContent = `Planned Exercise Order (${routine.exercises.length} Exercises)`;
  }

  const { warmUp, coolDown } =
    routine.warmUp && routine.coolDown ? routine : buildWarmUpAndCoolDown(routine);

  const warmUpEl = document.getElementById('warmUpContainer');
  if (warmUpEl && warmUp) {
    warmUpEl.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h2 class="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <span aria-hidden="true">🔥</span>
          <span>5-Minute Warm-Up</span>
        </h2>
        <span class="text-[11px] font-mono text-lime-300 font-semibold">Before your first set · ~5 mins</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${warmUp.steps
          .map(
            (step, sIdx) => `
          <div class="p-3 rounded-2xl bg-[#090a0d] border border-zinc-800 space-y-1">
            <span class="text-[11px] font-mono font-bold text-lime-400 block">${sIdx + 1}. ${escapeHtml(step.title)}</span>
            <p class="text-xs text-zinc-300 leading-relaxed">${escapeHtml(step.detail)}</p>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  const coolDownEl = document.getElementById('coolDownContainer');
  if (coolDownEl && coolDown) {
    coolDownEl.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h2 class="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <span aria-hidden="true">🧘</span>
          <span>3–5 Minute Cool-Down</span>
        </h2>
        <span class="text-[11px] font-mono text-lime-300 font-semibold">After your last set · Tailored stretches</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${coolDown.stretches
          .map(
            st => `
          <div class="p-3 rounded-2xl bg-[#090a0d] border border-zinc-800 space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-white">${escapeHtml(st.name)}</span>
              <span class="text-[10px] font-mono text-lime-300 shrink-0">${escapeHtml(st.muscleName)}</span>
            </div>
            <p class="text-xs text-zinc-400 leading-relaxed">${escapeHtml(st.cue)}</p>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  const container = document.getElementById('exerciseListContainer');
  if (!container) return;
  container.innerHTML = '';

  routine.exercises.forEach((item, idx) => {
    const ex = item.exercise;
    const patternInfo = getExerciseMovementPattern(ex);
    const cardTierLabel = ex.difficulty === 'Beginner' ? 'Beginner' : 'Experienced';
    const plainPatternKey = getPlainPatternGlossaryKey(ex.movementPattern || patternInfo.pattern);
    const patternTriggerMarkup = plainPatternKey
      ? glossaryInlineButton(plainPatternKey, patternInfo.subType || patternInfo.label)
      : escapeHtml(patternInfo.subType || patternInfo.label);
    const tempoVal = ex.tempo || '3-1-1';
    const progression = storageManager.getExerciseProgressionSummary(ex.id, item.customReps, ex.equipment);

    const card = document.createElement('article');
    card.className = 'p-4 sm:p-5 rounded-3xl bg-[#12151b] border border-zinc-800 space-y-4 shadow-lg';

    card.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-start gap-3 min-w-0">
          <span class="w-7 h-7 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center font-mono font-bold text-lime-300 text-xs shrink-0 mt-0.5">
            ${idx + 1}
          </span>
          <div class="min-w-0">
            <div class="flex items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-lime-400 flex-wrap">
              <span class="font-bold text-lime-300">✦ ${patternTriggerMarkup}</span>
              <span aria-hidden="true" class="text-zinc-600">·</span>
              <span>${escapeHtml(cardTierLabel)}</span>
              ${
                ex.mechanics === 'Compound'
                  ? `<span aria-hidden="true" class="text-zinc-600">·</span><span>${glossaryInlineButton('compound', 'Compound')}</span>`
                  : ''
              }
              <span aria-hidden="true" class="text-zinc-600">·</span>
              <span class="${item.isTimed ? 'text-lime-400 font-bold' : 'text-lime-300 font-bold'}">
                ${item.isTimed ? glossaryInlineButton('intervals', 'Timed Interval') : 'Rep Protocol'}
              </span>
              <span aria-hidden="true" class="text-zinc-600">·</span>
              <span class="text-[10px] text-zinc-400">${escapeHtml(ex.equipment)}</span>
            </div>
            <h3 class="text-base font-bold text-white break-words">${escapeHtml(ex.name)}</h3>
            <span class="text-xs text-zinc-400 block break-words">
              Target: ${escapeHtml(ex.primaryMuscles.map(m => MUSCLES[m]?.name || m).join(', '))}
            </span>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
          <div class="py-2 px-3 sm:px-3.5 rounded-xl bg-[#090a0d] border border-zinc-800 text-center">
            <span class="text-[10px] uppercase font-mono tracking-wider text-zinc-400 block font-semibold">
              ${item.isTimed ? 'Duration' : 'Prescription'}
            </span>
            <div class="text-sm font-black font-mono text-lime-300">
              ${item.customSets} ${glossaryInlineButton('sets', 'sets')} × ${
                item.isTimed
                  ? escapeHtml(item.customReps)
                  : `${escapeHtml(item.customReps.replace(/\s*reps$/i, ''))} ${glossaryInlineButton('reps', 'reps')}`
              }
            </div>
          </div>
          <div class="py-2 px-3 rounded-xl bg-[#090a0d] border border-zinc-800 text-center">
            <span class="text-[10px] uppercase font-mono tracking-wider text-zinc-400 block font-semibold">
              Rest
            </span>
            <div class="text-sm font-bold font-mono text-zinc-300">
              ${item.customRestSeconds}s
            </div>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" id="btnToggleAnim-${idx}" class="min-h-[44px] text-xs font-mono font-bold flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#090a0d] border border-zinc-800 text-lime-300 hover:border-lime-400/60 hover:bg-zinc-900 transition-all" aria-expanded="false">
            <span aria-hidden="true">🎬</span> <span id="toggleAnimText-${idx}">Know your form</span>
          </button>
          <button type="button" id="btnSwapEx-${idx}" class="min-h-[44px] text-xs font-semibold flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-lime-400/60 hover:text-lime-300 transition-all" aria-expanded="false">
            <span aria-hidden="true">⇄</span> <span>Swap</span>
          </button>
          <button type="button" id="btnCantDo-${idx}" class="min-h-[44px] text-xs text-zinc-400 hover:text-lime-300 underline underline-offset-2 px-1.5 py-2 transition-colors">
            Can't do this?
          </button>
        </div>
        <span class="text-[11px] font-mono text-zinc-400">${glossaryInlineButton('tempo', `${tempoVal} Tempo`, tempoVal)} · ${escapeHtml(ex.laterality || 'bilateral')}</span>
      </div>

      <!-- Inline Swap Picker (1 Easier, 1 Harder) -->
      <div id="swapDrawer-${idx}" class="hidden p-3.5 rounded-2xl bg-[#090a0d] border border-lime-400/40 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-white">Pick a replacement (${escapeHtml(routine.difficulty)} · matching your gear)</span>
          <button type="button" id="btnCloseSwap-${idx}" class="min-h-[36px] px-2.5 py-1 rounded-lg text-xs text-zinc-400 hover:text-white bg-zinc-900">Close</button>
        </div>
        <div id="swapOptions-${idx}" class="grid grid-cols-1 sm:grid-cols-2 gap-2"></div>
      </div>

      <!-- Expandable Animated Visualizer Mount -->
      <div id="visWrapper-${idx}" class="hidden pt-1"></div>

      <div class="p-3 rounded-xl bg-[#090a0d]/90 border border-zinc-800 text-xs text-zinc-300 leading-relaxed space-y-1.5">
        <div>
          <strong class="text-lime-300 block mb-0.5">${routine.difficulty === 'Beginner' ? 'Form Cues:' : 'Form Cue:'}</strong>
          ${escapeHtml(item.notes || ex.coachingCues[0] || 'Focus on controlled eccentric lowering.')}
        </div>
        <div class="pt-1.5 border-t border-zinc-800/80 text-[11px] text-lime-200/90">
          <strong class="text-lime-400">Effort cue (${escapeHtml(routine.loadPreference || appState.loadPreference || 'Light')}):</strong>
          ${escapeHtml(
            (routine.loadPreference || appState.loadPreference) === 'Heavy'
              ? 'The last couple of reps should feel hard, but never at the cost of form.'
              : 'Finish every set feeling you had a few reps left.'
          )}
        </div>
      </div>

      ${
        progression
          ? `
        <div class="p-3 rounded-xl bg-lime-950/30 border border-lime-400/30 text-xs space-y-1">
          <div class="font-mono font-bold text-lime-300">${escapeHtml(progression.lastTimeText)}</div>
          <div class="text-zinc-300 leading-relaxed">${escapeHtml(progression.nextTimeSuggestion)}</div>
        </div>
      `
          : ''
      }

      <div class="space-y-1.5">
        <span class="text-[10px] uppercase font-mono tracking-wider text-zinc-400 block font-semibold">
          Log Completed ${glossaryInlineButton('sets', 'Sets')}:
        </span>
        <div class="flex flex-wrap gap-2" id="setsWrapper-${idx}"></div>
      </div>
    `;

    container.appendChild(card);

    // Swap Drawer Logic
    const swapBtn = document.getElementById(`btnSwapEx-${idx}`);
    const cantDoBtn = document.getElementById(`btnCantDo-${idx}`);
    const closeSwapBtn = document.getElementById(`btnCloseSwap-${idx}`);
    const swapDrawer = document.getElementById(`swapDrawer-${idx}`);
    const swapOptionsEl = document.getElementById(`swapOptions-${idx}`);

    const toggleSwapDrawer = (forceOpen = null) => {
      if (!swapDrawer || !swapOptionsEl) return;
      const isHidden = swapDrawer.classList.contains('hidden');
      const openNow = forceOpen !== null ? forceOpen : isHidden;
      if (!openNow) {
        swapDrawer.classList.add('hidden');
        swapBtn?.setAttribute('aria-expanded', 'false');
        return;
      }

      const { easier, harder } = getSwapAlternatives(ex, {
        selectedEquipment: routine.selectedEquipment || appState.selectedEquipment,
        difficulty: routine.difficulty,
        excludeIds: routine.exercises.map(i => i.exercise.id)
      });

      const choices = [
        easier ? { label: 'Easier option', badgeClass: 'text-lime-300 bg-lime-950 border-lime-500/40', alt: easier } : null,
        harder ? { label: 'Harder option', badgeClass: 'text-amber-300 bg-amber-950/60 border-amber-500/40', alt: harder } : null
      ].filter(Boolean);

      if (choices.length === 0) {
        swapOptionsEl.innerHTML =
          '<p class="text-xs text-zinc-400 col-span-2">No other exercises match your selected gear and level for this slot.</p>';
      } else {
        swapOptionsEl.innerHTML = '';
        choices.forEach(({ label, badgeClass, alt }) => {
          const optBtn = document.createElement('button');
          optBtn.type = 'button';
          optBtn.className =
            'min-h-[44px] p-3 rounded-xl bg-[#12151b] border border-zinc-800 hover:border-lime-400 text-left transition-all space-y-1';
          optBtn.innerHTML = `
            <span class="inline-block text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${badgeClass} font-bold">${escapeHtml(label)}</span>
            <span class="text-xs font-bold text-white block">${escapeHtml(alt.name)}</span>
            <span class="text-[11px] text-zinc-400 block">${escapeHtml(alt.equipment)} · ${escapeHtml(alt.primaryMuscles.map(m => MUSCLES[m]?.commonName || m).join(', '))}</span>
          `;
          optBtn.onclick = () => {
            appState.currentRoutine = swapRoutineExercise(appState.currentRoutine, idx, alt);
            storageManager.saveActiveRoutine(appState.currentRoutine);
            renderResults();
            const live = document.getElementById('appLiveRegion');
            if (live) live.textContent = `Swapped exercise ${idx + 1} to ${alt.name}.`;
          };
          swapOptionsEl.appendChild(optBtn);
        });
      }

      swapDrawer.classList.remove('hidden');
      swapBtn?.setAttribute('aria-expanded', 'true');
    };

    swapBtn?.addEventListener('click', () => toggleSwapDrawer());
    cantDoBtn?.addEventListener('click', () => toggleSwapDrawer(true));
    closeSwapBtn?.addEventListener('click', () => toggleSwapDrawer(false));

    // Toggle interactive animation visualizer
    const toggleBtn = document.getElementById(`btnToggleAnim-${idx}`);
    const toggleText = document.getElementById(`toggleAnimText-${idx}`);
    const visWrapper = document.getElementById(`visWrapper-${idx}`);
    let visualizerController = null;

    toggleBtn?.addEventListener('click', () => {
      if (!visWrapper) return;
      const isHidden = visWrapper.classList.contains('hidden');
      if (isHidden) {
        visWrapper.classList.remove('hidden');
        toggleBtn.setAttribute('aria-expanded', 'true');
        if (toggleText) toggleText.textContent = 'Hide Form Guide';
        if (!visualizerController) {
          visualizerController = mountExerciseVisualizer(ex, visWrapper, { trainingMode: routine.trainingMode });
        }
      } else {
        visWrapper.classList.add('hidden');
        toggleBtn.setAttribute('aria-expanded', 'false');
        if (toggleText) toggleText.textContent = 'Know your form';
      }
    });

    // Render interactive checkboxes + any logged reps/weight
    const setsWrapper = document.getElementById(`setsWrapper-${idx}`);
    if (setsWrapper) {
      item.completedSets.forEach((done, sIdx) => {
        const logged = Array.isArray(item.loggedSets) ? item.loggedSets[sIdx] : null;
        let logDetail = '';
        if (logged && (logged.reps !== null && logged.reps !== undefined)) {
          logDetail =
            logged.weightKg !== null && logged.weightKg !== undefined
              ? ` · ${logged.reps}×${logged.weightKg}kg`
              : ` · ${logged.reps}r`;
        }
        const setBtn = document.createElement('button');
        setBtn.type = 'button';
        setBtn.setAttribute('aria-pressed', done.toString());
        setBtn.className = `min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-mono font-semibold transition-all ${
          done
            ? 'bg-lime-950 border-lime-400 text-lime-300'
            : 'bg-[#090a0d] border-zinc-800 text-zinc-400 hover:border-zinc-700'
        }`;
        setBtn.innerHTML = `
          <div class="w-3.5 h-3.5 rounded flex items-center justify-center border ${
            done ? 'bg-lime-400 border-lime-400 text-zinc-950' : 'border-zinc-700'
          }">
            ${done ? '✓' : ''}
          </div>
          <span>Set ${sIdx + 1}${escapeHtml(logDetail)}</span>
        `;
        setBtn.onclick = () => {
          item.completedSets[sIdx] = !item.completedSets[sIdx];
          storageManager.saveActiveRoutine(routine);
          renderResults();
        };
        setsWrapper.appendChild(setBtn);
      });
    }
  });
}

function switchPage(page) {
  appState.activePage = page;
  const configEl = document.getElementById('configPage');
  const resultsEl = document.getElementById('resultsPage');
  const btnBack = document.getElementById('btnHeaderBack');

  if (page === 'config') {
    if (configEl) configEl.classList.remove('hidden');
    if (resultsEl) resultsEl.classList.add('hidden');
    if (btnBack) {
      btnBack.classList.add('hidden');
      btnBack.classList.remove('flex');
    }
  } else {
    if (configEl) configEl.classList.add('hidden');
    if (resultsEl) resultsEl.classList.remove('hidden');
    if (btnBack) {
      btnBack.classList.remove('hidden');
      btnBack.classList.add('flex');
    }
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================
// 1RM CALCULATOR
// ==========================================
function openCalculatorModal() {
  const modal = document.getElementById('calculatorModal');
  if (modal) {
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
    run1RMCalculation();
  }
}

function closeCalculatorModal() {
  const modal = document.getElementById('calculatorModal');
  if (modal) {
    modal.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }
}

function run1RMCalculation() {
  const weightInput = document.getElementById('calcWeight');
  const repsInput = document.getElementById('calcReps');
  const resultDisplay = document.getElementById('calc1RMResult');
  const explanationDisplay = document.getElementById('calc1RMExplanation');
  const calcErrorEl = document.getElementById('calcErrorNotice');
  const tableContainer = document.getElementById('calcPercentagesContainer');

  const weight = parseFloat(weightInput?.value);
  const reps = parseInt(repsInput?.value, 10);

  const validation = validate1RMInput(weight, reps);
  if (!validation.isValid) {
    if (calcErrorEl) {
      calcErrorEl.textContent = validation.error;
      calcErrorEl.classList.remove('hidden');
    }
    if (resultDisplay) resultDisplay.textContent = '---';
    if (explanationDisplay) explanationDisplay.textContent = '';
    if (tableContainer) tableContainer.innerHTML = '';
    return;
  }

  if (calcErrorEl) calcErrorEl.classList.add('hidden');

  try {
    const calc = calculateOneRepMax(weight, reps);
    if (resultDisplay) resultDisplay.textContent = `${calc.average} lbs`;
    if (explanationDisplay) explanationDisplay.textContent = calc.formulaExplanation;

    if (tableContainer) {
      tableContainer.innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-zinc-800 text-xs">
          ${calc.percentages
            .map(
              p => `
            <div class="p-2 rounded-xl bg-[#090a0d] border border-zinc-800 text-center">
              <span class="text-[10px] font-mono text-lime-400 block font-bold">${p.percent}% (${p.targetReps})</span>
              <span class="text-sm font-black font-mono text-white">${p.load} lbs</span>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    }
  } catch (err) {
    if (calcErrorEl) {
      calcErrorEl.textContent = err.message;
      calcErrorEl.classList.remove('hidden');
    }
  }
}

// ==========================================
// WORKOUT HISTORY MODAL
// ==========================================
function formatSessionDate(session) {
  const raw = session.timestamp || session.dateIso;
  const date = raw ? new Date(raw) : new Date();
  if (Number.isNaN(date.getTime())) return 'Recent session';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function formatLoggedSetSummary(sets) {
  if (!Array.isArray(sets) || sets.length === 0) {
    return 'No sets logged';
  }
  return sets
    .map((s, i) => {
      const hasReps = Number.isFinite(s?.reps) && s.reps > 0;
      const hasWeight = Number.isFinite(s?.weightKg) && s.weightKg > 0;
      if (hasWeight && hasReps) return `${s.weightKg} kg × ${s.reps}`;
      if (hasReps) return `${s.reps} reps`;
      return `Set ${i + 1} ✓`;
    })
    .join(', ');
}

function openHistoryModal() {
  const modal = document.getElementById('historyModal');
  const listEl = document.getElementById('historySessionsList');
  const subtitleEl = document.getElementById('historySummarySubtitle');
  if (!modal || !listEl) return;

  const sessions = storageManager.getCompletedSessions();
  const stats = storageManager.getCompletionStats();
  if (subtitleEl) {
    subtitleEl.textContent = `${stats.totalCompleted} ${stats.totalCompleted === 1 ? 'workout' : 'workouts'} completed · ${stats.thisWeekCount} of ${stats.weeklyGoal} this week`;
  }

  if (sessions.length === 0) {
    listEl.innerHTML = `
      <div class="p-5 rounded-2xl bg-[#090a0d] border border-zinc-800 text-center space-y-1.5">
        <p class="text-sm font-bold text-white">No completed workouts logged yet</p>
        <p class="text-xs text-zinc-400 leading-relaxed">Finish a session inside the Guided Workout Player and your exercises, reps, and weights will appear here.</p>
      </div>
    `;
  } else {
    listEl.innerHTML = sessions
      .map(sess => {
        const exRows = (sess.exercises || [])
          .map(
            ex => `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-1.5 border-t border-zinc-800/70 text-xs">
              <span class="font-semibold text-zinc-200">${escapeHtml(ex.name || 'Exercise')}</span>
              <span class="font-mono text-[11px] text-lime-300">${escapeHtml(formatLoggedSetSummary(ex.sets))}</span>
            </div>
          `
          )
          .join('');

        return `
          <article class="p-4 rounded-2xl bg-[#090a0d] border border-zinc-800 space-y-2.5">
            <div class="flex items-start justify-between gap-2 flex-wrap">
              <div>
                <span class="text-[11px] font-mono text-lime-400 font-bold block">${escapeHtml(formatSessionDate(sess))} · ${escapeHtml(sess.modeDisplay || sess.trainingMode || 'Workout')}</span>
                <h4 class="text-sm font-bold text-white">${escapeHtml(sess.title || 'Knewbie Workout')}</h4>
              </div>
              <span class="text-[11px] font-mono text-zinc-400 px-2 py-1 rounded-lg bg-[#12151b] border border-zinc-800">
                ${escapeHtml(sess.difficulty || 'Beginner')} · ${formatSeconds(sess.durationSeconds || 0)}
              </span>
            </div>
            <div>${exRows}</div>
          </article>
        `;
      })
      .join('');
  }

  modal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}

function closeHistoryModal() {
  const modal = document.getElementById('historyModal');
  if (!modal) return;
  modal.classList.add('hidden');
  const playerOpen = !document.getElementById('playerModal')?.classList.contains('hidden');
  const calcOpen = !document.getElementById('calculatorModal')?.classList.contains('hidden');
  const glossaryOpen = !document.getElementById('glossaryModal')?.classList.contains('hidden');
  if (!playerOpen && !calcOpen && !glossaryOpen) {
    document.body.classList.remove('overflow-hidden');
  }
}

// ==========================================
// APP DATA RESET & ERROR HANDLING
// ==========================================
function showResetConfirm() {
  const bar = document.getElementById('resetConfirmBar');
  const btn = document.getElementById('btnResetAppData');
  const status = document.getElementById('resetStatusMsg');
  if (status) status.classList.add('hidden');
  if (bar) {
    bar.classList.remove('hidden');
    bar.classList.add('flex');
  }
  if (btn) btn.classList.add('hidden');
}

function cancelResetAppData() {
  const bar = document.getElementById('resetConfirmBar');
  const btn = document.getElementById('btnResetAppData');
  if (bar) {
    bar.classList.add('hidden');
    bar.classList.remove('flex');
  }
  if (btn) btn.classList.remove('hidden');
}

function confirmResetAppData() {
  storageManager.clearAllData();
  appState = {
    durationMinutes: 45,
    trainingMode: 'strength',
    difficulty: 'Experienced',
    loadPreference: 'Light',
    bodyWeightKg: null,
    selectedMuscles: [],
    selectedEquipment: [...ALL_EQUIPMENT],
    viewSide: 'front',
    currentRoutine: null,
    activePage: 'config'
  };

  renderConfigUI();
  setViewSide('front');
  switchPage('config');
  cancelResetAppData();

  const status = document.getElementById('resetStatusMsg');
  if (status) {
    status.classList.remove('hidden');
    setTimeout(() => status.classList.add('hidden'), 4000);
  }
  const live = document.getElementById('appLiveRegion');
  if (live) live.textContent = 'Saved Knewbie preferences and workout history reset to factory defaults.';
}

function showError(message) {
  const alertEl = document.getElementById('globalAlertBox');
  const alertMsg = document.getElementById('globalAlertMessage');
  if (alertEl && alertMsg) {
    alertMsg.textContent = message;
    alertEl.classList.remove('hidden');
    alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function clearError() {
  const alertEl = document.getElementById('globalAlertBox');
  if (alertEl) alertEl.classList.add('hidden');
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}
