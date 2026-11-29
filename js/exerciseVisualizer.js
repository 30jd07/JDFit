/**
 * Knewbie Exercise Biomechanical Visualizer & Per-Exercise Skeletal Animation Engine
 * Renders exercise-specific articulated SVG demonstrations driven by each exercise's
 * bespoke joint keyframes, implement props, tempo cadence, biomechanical breakdown, and breathing cue.
 */

import { EXERCISES } from './exerciseData.js';
import {
  EXERCISE_ANIMATION_SPECS,
  getExerciseAnimationSpec,
  parseTempoTiming,
  interpolatePose,
  renderSkeletalFrameSvg
} from './exerciseAnimations.js';
import { glossaryInlineButton } from './glossary.js';

// =========================================================================
// 1. MOVEMENT PATTERNS CATALOG & METADATA
// =========================================================================
export const MOVEMENT_PATTERNS = {
  push: {
    id: 'push',
    label: 'Upper Body Push',
    subPatterns: ['Horizontal Press', 'Vertical Press', 'Chest Isolation', 'Tricep Extension'],
    description: 'Pressing mechanics engaging pectorals, anterior deltoids, and triceps brachii.',
    primaryMuscles: ['chest', 'shoulders', 'triceps'],
    jointActions: 'Shoulder flexion/horizontal adduction & elbow extension',
    tempoGuide: '3-1-1 Tempo · 3s controlled lowering, 1s pause, explosive drive',
    breathingGuide: 'Inhale on descent · Exhale forcefully through sticking point',
    accentColor: '#a3e635'
  },
  pull: {
    id: 'pull',
    label: 'Upper Body Pull',
    subPatterns: ['Vertical Traction', 'Horizontal Row', 'Scapular Retraction', 'Bicep Flexion'],
    description: 'Traction mechanics engaging latissimus dorsi, rhomboids, rear deltoids, and biceps.',
    primaryMuscles: ['lats', 'upper_back', 'traps', 'biceps', 'forearms'],
    jointActions: 'Scapular retraction, shoulder extension/adduction & elbow flexion',
    tempoGuide: '2-1-2 Tempo · 2s pull, 1s peak squeeze, 2s eccentric control',
    breathingGuide: 'Inhale to brace ribcage · Exhale as you drive elbows back/down',
    accentColor: '#bef264'
  },
  squat: {
    id: 'squat',
    label: 'Knee-Dominant Lower Body',
    subPatterns: ['Bilateral Squat', 'Unilateral Lunge', 'Machine Press', 'Plantarflexion'],
    description: 'Knee-dominant flexion mechanics engaging quadriceps, glutes, and gastrocnemius.',
    primaryMuscles: ['quadriceps', 'glutes', 'calves'],
    jointActions: 'Simultaneous knee flexion/extension & hip flexion/extension',
    tempoGuide: '3-1-1 Tempo · 3s descent below parallel, 1s pause, drive through mid-foot',
    breathingGuide: 'Deep diaphragmatic inhale at top · Hold descent · Exhale ascending',
    accentColor: '#84cc16'
  },
  hinge: {
    id: 'hinge',
    label: 'Hip-Dominant Posterior Chain',
    subPatterns: ['Conventional Hinge', 'Romanian Deadlift', 'Supine Hip Thrust'],
    description: 'Pelvic hip-hinge mechanics engaging hamstrings, gluteus maximus, and spinal erectors.',
    primaryMuscles: ['hamstrings', 'glutes', 'lower_back'],
    jointActions: 'Hip flexion with minimal knee flexion & powerful hip extension',
    tempoGuide: '3-1-1 Tempo · 3s hinge push back, 1s hamstring stretch, snap hips forward',
    breathingGuide: 'Brace abdominal wall prior to hinge · Exhale as hips lock out',
    accentColor: '#a3e635'
  },
  core: {
    id: 'core',
    label: 'Trunk & Core Stabilization',
    subPatterns: ['Anti-Extension Hold', 'Dynamic Rotation', 'Spinal Flexion'],
    description: 'Anti-extension, anti-rotation, and intra-abdominal stabilization mechanics.',
    primaryMuscles: ['abs', 'obliques', 'lower_back'],
    jointActions: 'Isometric lumbar stabilization & controlled thoracic articulation',
    tempoGuide: 'Continuous Tension · Isometric holds with active hollow-body bracing',
    breathingGuide: 'Maintain intra-abdominal pressure · Breathe rhythmically through pursed lips',
    accentColor: '#bef264'
  },
  cardio: {
    id: 'cardio',
    label: 'High-Cadence Conditioning',
    subPatterns: ['Plyometric Circuit', 'Full-Body Interval'],
    description: 'Multi-joint explosive intervals maximizing cardiovascular output and VO2 kinetics.',
    primaryMuscles: ['quadriceps', 'calves', 'abs', 'chest'],
    jointActions: 'Multi-joint triple extension & rapid rhythmic cadence',
    tempoGuide: 'Explosive Continuous Pacing · Max cadence with disciplined form',
    breathingGuide: 'Synchronized 2-count rhythmic breathing',
    accentColor: '#d9f99d'
  }
};

// =========================================================================
// 2. EXERCISE TO MOVEMENT PATTERN MAPPING TABLE
// =========================================================================
const EXERCISE_PATTERN_MAP = {
  'barbell-bench-press': { pattern: 'push', subType: 'Horizontal Press', animKey: 'bench_press' },
  'incline-dumbbell-press': { pattern: 'push', subType: 'Incline Press', animKey: 'incline_bench' },
  'pushup-classic': { pattern: 'push', subType: 'Horizontal Floor Push', animKey: 'pushup' },
  'wide-pushups': { pattern: 'push', subType: 'Wide-Grip Floor Push', animKey: 'wide_pushup' },
  'diamond-pushups': { pattern: 'push', subType: 'Close-Grip Tricep Push', animKey: 'pushup_diamond' },
  'cable-chest-fly': { pattern: 'push', subType: 'Chest Isolation Arc', animKey: 'chest_fly' },
  'dips-chest-focus': { pattern: 'push', subType: 'Vertical Parallel Dip', animKey: 'dip' },
  'overhead-barbell-press': { pattern: 'push', subType: 'Vertical Overhead Press', animKey: 'overhead_press' },
  'dumbbell-lateral-raise': { pattern: 'push', subType: 'Shoulder Abduction', animKey: 'lateral_raise' },
  'pike-pushups': { pattern: 'push', subType: 'Inverted Shoulder Push', animKey: 'pike_pushup' },
  'cable-tricep-pushdown': { pattern: 'push', subType: 'Elbow Extension', animKey: 'tricep_pushdown' },
  'overhead-dumbbell-tricep-extension': { pattern: 'push', subType: 'Overhead Tricep Extension', animKey: 'overhead_tricep' },

  'lat-pulldown': { pattern: 'pull', subType: 'Vertical Traction', animKey: 'lat_pulldown' },
  'pullups': { pattern: 'pull', subType: 'Vertical Bodyweight Pull', animKey: 'pullup' },
  'superman-pull': { pattern: 'pull', subType: 'Prone Scapular Retraction', animKey: 'superman' },
  'doorframe-rows': { pattern: 'pull', subType: 'Horizontal Bodyweight Row', animKey: 'doorframe_rows' },
  'bent-over-barbell-row': { pattern: 'pull', subType: 'Horizontal Barbell Row', animKey: 'bent_over_row' },
  'seated-cable-row': { pattern: 'pull', subType: 'Horizontal Cable Row', animKey: 'seated_cable_row' },
  'face-pull': { pattern: 'pull', subType: 'Rear Delt & Rotator Cuff Row', animKey: 'face_pull' },
  'barbell-bicep-curl': { pattern: 'pull', subType: 'Elbow Flexion', animKey: 'bicep_curl' },
  'hammer-curl': { pattern: 'pull', subType: 'Neutral-Grip Bicep Curl', animKey: 'hammer_curl' },

  'barbell-back-squat': { pattern: 'squat', subType: 'Bilateral Squat', animKey: 'squat' },
  'air-squats': { pattern: 'squat', subType: 'Bodyweight Bilateral Squat', animKey: 'air_squat' },
  'dumbbell-walking-lunges': { pattern: 'squat', subType: 'Unilateral Dynamic Lunge', animKey: 'lunges' },
  'leg-press': { pattern: 'squat', subType: '45-Degree Machine Sled Press', animKey: 'leg_press' },
  'standing-calf-raise': { pattern: 'squat', subType: 'Ankle Plantarflexion', animKey: 'calf_raise' },

  'barbell-deadlift': { pattern: 'hinge', subType: 'Conventional Floor Deadlift', animKey: 'deadlift' },
  'romanian-deadlift': { pattern: 'hinge', subType: 'Hip Hinge (RDL)', animKey: 'rdl' },
  'glute-bridges': { pattern: 'hinge', subType: 'Supine Hip Extension', animKey: 'glute_bridge' },
  'hip-thrust': { pattern: 'hinge', subType: 'Barbell Glute Hip Thrust', animKey: 'hip_thrust' },

  'plank-classic': { pattern: 'core', subType: 'Anti-Extension Isometric Hold', animKey: 'plank' },
  'hanging-leg-raise': { pattern: 'core', subType: 'Vertical Pelvic Tuck', animKey: 'hanging_leg_raise' },
  'bicycle-crunches': { pattern: 'core', subType: 'Thoracic Rotational Flexion', animKey: 'bicycle_crunch' },
  'cable-woodchopper': { pattern: 'core', subType: 'Rotational Diagonal Power', animKey: 'woodchopper' },
  'mountain-climbers': { pattern: 'core', subType: 'Dynamic Core Knee Drive', animKey: 'mountain_climber' },

  'jumping-jacks': { pattern: 'cardio', subType: 'Full-Body Plyometric', animKey: 'jumping_jacks' },
  'burpees': { pattern: 'cardio', subType: 'High-Intensity Calisthenic Chain', animKey: 'burpee' }
};

function mapDetailedPatternToCategory(detailedPattern) {
  switch (detailedPattern) {
    case 'horizontal push':
    case 'vertical push':
      return 'push';
    case 'horizontal pull':
    case 'vertical pull':
      return 'pull';
    case 'knee-dominant':
      return 'squat';
    case 'hip-dominant':
      return 'hinge';
    case 'core stability':
      return 'core';
    case 'conditioning':
      return 'cardio';
    default:
      return null;
  }
}

function classifyBiomechanicalSubType(exObj, fallbackDetailedPattern) {
  if (!exObj || !exObj.id) return formatSubTypeTitle(fallbackDetailedPattern, exObj);
  const id = exObj.id;
  const primary = exObj.primaryMuscles || [];

  // Lower-body curls & calves first (so hamstring curls are never treated as bicep curls)
  if (
    id.includes('leg-curl') ||
    id.includes('hamstring-curl') ||
    id.includes('nordic') ||
    (id.includes('curl') && primary.includes('hamstrings'))
  ) {
    return 'Knee Flexion (Hamstring)';
  }
  if (id.includes('calf-raise') || id.includes('tibialis')) return 'Ankle Plantarflexion';

  // Arm & Forearm Isolations (never mislabel as Vertical Pull / Horizontal Pull)
  if (id.includes('wrist-curl')) return 'Wrist Flexion';
  if (id === 'dead-hang') return 'Isometric Grip Hang';
  if (id === 'barbell-farmers-hold') return 'Isometric Grip Hold';
  if (id === 'dumbbell-farmers-walk') return 'Grip & Loaded Carry';
  if (id.includes('reverse-curl')) return 'Reverse-Grip Elbow Flexion';
  if (id.includes('hammer-curl')) return 'Neutral-Grip Elbow Flexion';
  if (id.includes('preacher-curl')) return 'Preacher Elbow Flexion';
  if (id.includes('bayesian-curl')) return 'Bayesian Elbow Flexion';
  if (id.includes('spider-curl')) return 'Spider Elbow Flexion';
  if (id.includes('drag-curl')) return 'Drag Elbow Flexion';
  if (id.includes('concentration-curl')) return 'Strict Elbow Flexion';
  if (id.includes('curl')) return 'Elbow Flexion';

  // Triceps & Shoulder Isolations (never mislabel as Vertical/Horizontal Push)
  if (id.includes('skullcrusher') || id.includes('tricep-kickback') || id.includes('tricep-ext') || id.includes('tricep-pushdown')) {
    return 'Elbow Extension';
  }
  if (id.includes('tricep-dip') || id.includes('dips-tricep')) return 'Tricep Dip';
  if (id === 'close-grip-bench-press') return 'Close-Grip Tricep Press';
  if (id.includes('lateral-raise')) return 'Shoulder Abduction';
  if (id.includes('rear-delt') || id.includes('ytw') || id.includes('face-pull')) return 'Horizontal Abduction (Rear Delt)';

  // Traps / Scapular
  if (id === 'scapular-wall-pushup') return 'Scapular Protraction';
  if (id.includes('shrug')) return 'Scapular Elevation';
  if (id === 'prone-trap-cobra') return 'Prone Scapular Retraction';
  if (id.includes('high-pull') || id.includes('upright-row')) return 'Vertical Upright Pull';

  // Chest Isolations
  if (id.includes('chest-fly')) return 'Horizontal Adduction Fly';
  if (id.includes('incline')) return 'Incline Horizontal Press';
  if (id.includes('decline')) return 'Decline Horizontal Press';

  // Remaining Lower Isolations
  if (id === 'machine-leg-extension') return 'Knee Extension Isolation';
  if (id.includes('glute-kickback') || id.includes('donkey-kick')) return 'Hip Extension Isolation';
  if (id.includes('glute-bridge')) return 'Supine Hip Extension';
  if (id.includes('hip-thrust')) return 'Loaded Hip Thrust';
  if (id.includes('good-morning') || id.includes('back-extension') || id === 'reverse-hyper-bw') {
    return 'Spinal & Hip Hinge';
  }
  if (id.includes('rdl') || id.includes('deadlift') || id.includes('rack-pull') || id.includes('pull-through')) {
    return 'Hip Hinge Posterior Chain';
  }

  // Squat / Lunge variations
  if (id.includes('split-squat') || id.includes('lunge') || id.includes('step-up')) return 'Unilateral Lunge / Split Squat';
  if (id.includes('cossack') || id.includes('pistol')) return 'Single-Leg Squat';
  if (id.includes('squat')) return 'Bilateral Squat';

  // Back pulls
  if (id.includes('pullover')) return 'Shoulder Extension Pullover';
  if (id.includes('pulldown') || id.includes('pullup') || id.includes('chin-up') || id.includes('snow-angel')) {
    return 'Vertical Lat Traction';
  }
  if (id.includes('row')) return 'Horizontal Scapular Row';

  // Core
  if (id.includes('plank') || id.includes('hollow-body') || id.includes('bird-dog')) return 'Anti-Extension Core Hold';
  if (id.includes('ab-rollout') || id.includes('dragon-flag')) return 'Dynamic Anti-Extension';
  if (id.includes('crunch') || id.includes('leg-raise') || id.includes('toes-to-bar')) return 'Spinal Flexion Core';
  if (id.includes('twist') || id.includes('rotation') || id.includes('windshield') || id.includes('pallof')) {
    return 'Rotational / Anti-Rotation Core';
  }
  if (id.includes('suitcase-carry')) return 'Lateral Anti-Flexion Carry';

  // Vertical Push / Conditioning
  if (id.includes('dive-bomber') || id.includes('handstand') || id.includes('push-press') || id.includes('shoulder-press') || id.includes('arnold-press')) {
    return 'Vertical Overhead Press';
  }
  if (id.includes('thruster')) return 'Full-Body Squat-to-Press';
  if (id.includes('swing')) return 'Ballistic Hip Hinge';
  if (fallbackDetailedPattern === 'conditioning') return 'High-Cadence Conditioning';

  if (primary.includes('biceps') && exObj.mechanics === 'Isolation') return 'Elbow Flexion';
  if (primary.includes('triceps') && exObj.mechanics === 'Isolation') return 'Elbow Extension';
  if (primary.includes('calves')) return 'Ankle Plantarflexion';

  return formatSubTypeTitle(fallbackDetailedPattern, exObj);
}

function formatSubTypeTitle(detailedPattern, exObj) {
  if (!detailedPattern) return exObj?.mechanics === 'Isolation' ? 'Targeted Isolation' : 'Compound Movement';
  return detailedPattern
    .split(/[\s-]+/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Returns movement pattern categorization and exercise-specific biomechanical metadata.
 * @param {object|string} exercise - Exercise object or exercise ID
 * @returns {object}
 */
export function getExerciseMovementPattern(exercise) {
  const exId = typeof exercise === 'string' ? exercise : exercise?.id;
  const catalogMatch = exId ? EXERCISES.find(e => e.id === exId) : null;
  const exObj = typeof exercise === 'object' && exercise !== null ? exercise : catalogMatch;

  let patternKey = null;
  let subType = null;
  let animKey = exObj?.animationType || exId || 'pushup-classic';

  if (exId && EXERCISE_PATTERN_MAP[exId]) {
    const entry = EXERCISE_PATTERN_MAP[exId];
    patternKey = entry.pattern;
    subType = entry.subType;
    animKey = entry.animKey;
  } else if (exObj?.movementPattern) {
    patternKey = mapDetailedPatternToCategory(exObj.movementPattern);
    subType = classifyBiomechanicalSubType(exObj, exObj.movementPattern);
  }

  if (!patternKey && exObj?.primaryMuscles) {
    const muscles = exObj.primaryMuscles;
    if (muscles.includes('chest') || muscles.includes('shoulders') || muscles.includes('triceps')) {
      patternKey = 'push';
    } else if (muscles.includes('lats') || muscles.includes('upper_back') || muscles.includes('traps') || muscles.includes('biceps') || muscles.includes('forearms')) {
      patternKey = 'pull';
    } else if (muscles.includes('quadriceps') || muscles.includes('calves')) {
      patternKey = 'squat';
    } else if (muscles.includes('hamstrings') || muscles.includes('glutes') || muscles.includes('lower_back')) {
      patternKey = 'hinge';
    } else if (muscles.includes('abs') || muscles.includes('obliques')) {
      patternKey = 'core';
    }
  }

  if (!patternKey) patternKey = 'push';

  const patternMeta = MOVEMENT_PATTERNS[patternKey] || MOVEMENT_PATTERNS.push;
  const tempoLabel = exObj?.tempo ? `${exObj.tempo} Tempo` : patternMeta.tempoGuide;

  return {
    pattern: patternKey,
    detailedPattern: exObj?.movementPattern || patternKey,
    subType: subType || classifyBiomechanicalSubType(exObj, exObj?.movementPattern) || patternMeta.subPatterns[0],
    animKey,
    label: patternMeta.label,
    description: exObj?.biomechanicalBreakdown || patternMeta.description,
    primaryMuscles: exObj?.primaryMuscles || patternMeta.primaryMuscles,
    jointActions: patternMeta.jointActions,
    tempoGuide: tempoLabel,
    breathingGuide: exObj?.breathingCue || patternMeta.breathingGuide,
    accentColor: patternMeta.accentColor
  };
}

// =========================================================================
// 3. EXERCISE-SPECIFIC SVG RENDERER
// =========================================================================

const LEGACY_ANIMKEY_TO_ID = {
  bench_press: 'barbell-bench-press',
  incline_bench: 'incline-dumbbell-press',
  pushup: 'pushup-classic',
  wide_pushup: 'wide-pushups',
  pushup_diamond: 'diamond-pushups',
  chest_fly: 'cable-chest-fly',
  dip: 'dips-chest-focus',
  overhead_press: 'overhead-barbell-press',
  lateral_raise: 'dumbbell-lateral-raise',
  pike_pushup: 'pike-pushups',
  tricep_pushdown: 'cable-tricep-pushdown',
  overhead_tricep: 'overhead-dumbbell-tricep-extension',
  lat_pulldown: 'lat-pulldown',
  pullup: 'pullups',
  superman: 'superman-pull',
  bent_over_row: 'bent-over-barbell-row',
  seated_cable_row: 'seated-cable-row',
  face_pull: 'face-pull',
  bicep_curl: 'barbell-bicep-curl',
  hammer_curl: 'hammer-curl',
  squat: 'barbell-back-squat',
  air_squat: 'air-squats',
  lunges: 'dumbbell-walking-lunges',
  leg_press: 'leg-press',
  calf_raise: 'standing-calf-raise',
  deadlift: 'barbell-deadlift',
  rdl: 'romanian-deadlift',
  glute_bridge: 'glute-bridges',
  hip_thrust: 'hip-thrust',
  plank: 'plank-classic',
  hanging_leg_raise: 'hanging-leg-raise',
  bicycle_crunch: 'bicycle-crunches',
  woodchopper: 'cable-woodchopper',
  mountain_climber: 'mountain-climbers',
  jumping_jacks: 'jumping-jacks',
  burpee: 'burpees'
};

/**
 * Renders a specific static skeletal phase ('setup' | 'stretch' | 'lockout') for an exercise.
 * @param {object|string} exercise
 * @param {'setup'|'stretch'|'lockout'} phase
 * @param {string} [accentColor]
 * @returns {string} SVG inner markup
 */
export function renderExercisePhaseSvg(exercise, phase = 'stretch', accentColor) {
  const exId = typeof exercise === 'string' ? LEGACY_ANIMKEY_TO_ID[exercise] || exercise : exercise?.id;
  const exObj = typeof exercise === 'object' && exercise !== null ? exercise : EXERCISES.find(e => e.id === exId) || { id: exId };
  const patternInfo = getExerciseMovementPattern(exObj);
  const spec = getExerciseAnimationSpec(exObj);
  const color = accentColor || patternInfo.accentColor;

  const pose = phase === 'setup' ? spec.setup : phase === 'lockout' ? spec.lockout : spec.stretch;
  const tension = phase === 'lockout' ? 0.95 : phase === 'stretch' ? 0.7 : 0.35;
  return renderSkeletalFrameSvg(pose, spec, color, tension, exObj);
}

/**
 * Generates initial SVG markup for an exercise object, exercise ID, or legacy animKey.
 * @param {object|string} exerciseOrKey
 * @param {string} [accentColor]
 * @returns {string} SVG inner markup
 */
export function getSvgAnimationMarkup(exerciseOrKey, accentColor = '#a3e635') {
  return renderExercisePhaseSvg(exerciseOrKey, 'stretch', accentColor);
}

// =========================================================================
// 4. INTERACTIVE VISUALIZER COMPONENT MOUNTER & RAF TEMPO CONTROLLER
// =========================================================================

/**
 * Mounts an interactive Exercise Animation Visualizer with real per-exercise poses,
 * tempo-matched requestAnimationFrame playback, speed controls, and unique cues.
 * @param {object} exercise
 * @param {HTMLElement} containerEl
 * @param {object} [options]
 * @returns {object|null}
 */
export function mountExerciseVisualizer(exercise, containerEl, options = {}) {
  if (!containerEl || !exercise) return null;

  const patternInfo = getExerciseMovementPattern(exercise);
  const spec = getExerciseAnimationSpec(exercise);
  const tempoTiming = parseTempoTiming(exercise.tempo || '3-1-1', options.trainingMode);
  const accentColor = patternInfo.accentColor;

  let isPlaying = true;
  let currentSpeed = 1.0;
  let activeStep = 'loop'; // 'loop' | 'setup' | 'inflection' | 'lockout'
  let rafId = null;
  let lastTs = null;
  let elapsedMs = 0;
  let repCycleCount = 0;

  const isPlayerMode = Boolean(options.compactForPlayer);
  const wrapperId = `vis-card-${Math.random().toString(36).slice(2, 8)}`;
  const initialSvg = renderSkeletalFrameSvg(spec.setup, spec, accentColor, 0.4, exercise);
  const breakdownText = exercise.biomechanicalBreakdown || patternInfo.description;
  const breathingText = exercise.breathingCue || patternInfo.breathingGuide;
  const tempoVal = exercise.tempo || '3-1-1';
  const lateralityLabel = exercise.laterality === 'unilateral' ? 'Unilateral' : 'Bilateral';
  const mechanicsTagHtml =
    exercise.mechanics === 'Compound'
      ? glossaryInlineButton('compound', 'Compound')
      : 'Isolation';
  const tempoMetaHtml = `${glossaryInlineButton('tempo', `${tempoVal} Tempo`, tempoVal)} · ${lateralityLabel}`;

  containerEl.innerHTML = `
    <div id="${wrapperId}" class="rounded-2xl bg-[#090a0d] border border-zinc-800 overflow-hidden shadow-lg transition-all" data-exercise-id="${exercise.id || ''}">
      <!-- Header Strip -->
      <div class="px-3.5 py-2.5 bg-[#12151b] border-b border-zinc-800 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${accentColor}; box-shadow: 0 0 8px ${accentColor};"></span>
          <div class="min-w-0">
            <span class="text-[10px] uppercase font-mono tracking-wider font-bold text-zinc-400 block leading-none">
              ${patternInfo.subType}
            </span>
            <span class="text-xs font-bold text-white truncate block mt-0.5">
              ${exercise.name || patternInfo.label}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" class="btn-vis-speed min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono font-bold transition-colors" title="Cycle Playback Speed">
            1x
          </button>
          <button type="button" class="btn-vis-play min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl bg-lime-950/90 hover:bg-lime-900 border border-lime-400/40 text-lime-300 flex items-center justify-center text-sm transition-colors" aria-label="Pause or play form animation">
            ⏸️
          </button>
        </div>
      </div>

      <!-- Interactive SVG Animation Stage -->
      <div class="relative w-full aspect-[16/9] min-h-[200px] sm:max-h-56 bg-[#090a0d] flex items-center justify-center p-2 pb-10 sm:pb-8">
        <svg id="${wrapperId}-svg" class="w-full h-full max-h-52 object-contain" viewBox="0 0 320 190" aria-label="Biomechanical exercise form animation for ${exercise.name}">
          ${initialSvg}
        </svg>

        <!-- Live Cadence Wave Overlay -->
        <div class="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-400 bg-zinc-900/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-zinc-800/80">
          <span class="vis-phase-badge text-lime-300 font-bold flex items-center gap-1.5 truncate">
            <span class="w-1.5 h-1.5 rounded-full bg-lime-400 animate-ping shrink-0"></span>
            <span class="truncate">Live Form Loop (${tempoTiming.label})</span>
          </span>
          ${isPlayerMode ? '' : `<span class="vis-tempo-text text-zinc-300 shrink-0">${tempoMetaHtml}</span>`}
        </div>
      </div>

      <!-- Know Your Form Breakdown & Unique Exercise Cues -->
      <div class="p-3 sm:p-3.5 bg-[#12151b]/80 border-t border-zinc-800 space-y-2.5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] font-mono text-zinc-400 gap-2">
          <span class="text-lime-400 font-bold uppercase tracking-wider">Know your form</span>
          <div class="grid grid-cols-4 sm:flex items-center gap-1.5 w-full sm:w-auto">
            <button type="button" data-step="setup" class="btn-step-pos min-h-[44px] sm:min-h-[36px] px-2 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-mono border border-zinc-800 bg-[#090a0d] text-zinc-300 hover:border-lime-400/50 text-center">
              1. Setup
            </button>
            <button type="button" data-step="inflection" class="btn-step-pos min-h-[44px] sm:min-h-[36px] px-2 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-mono border border-zinc-800 bg-[#090a0d] text-zinc-300 hover:border-lime-400/50 text-center">
              2. Stretch
            </button>
            <button type="button" data-step="lockout" class="btn-step-pos min-h-[44px] sm:min-h-[36px] px-2 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-mono border border-zinc-800 bg-[#090a0d] text-zinc-300 hover:border-lime-400/50 text-center">
              3. Lockout
            </button>
            <button type="button" data-step="loop" class="btn-step-pos min-h-[44px] sm:min-h-[36px] px-2 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-mono border border-lime-400/60 bg-lime-950/80 text-lime-300 font-bold text-center">
              Loop ↺
            </button>
          </div>
        </div>

        <p class="vis-breakdown-text text-xs text-zinc-300 leading-relaxed">
          <strong class="text-lime-400">Mechanics${isPlayerMode ? '' : ` (${mechanicsTagHtml})`}:</strong> ${breakdownText}
        </p>

        <div class="vis-breathing-text text-xs text-zinc-300 leading-relaxed flex items-start gap-2">
          <span class="text-lime-400 font-bold shrink-0">Breathing Cue:</span>
          <span>${breathingText}</span>
        </div>
      </div>
    </div>
  `;

  const cardEl = document.getElementById(wrapperId);
  const svgEl = document.getElementById(`${wrapperId}-svg`);
  const playBtn = cardEl?.querySelector('.btn-vis-play');
  const speedBtn = cardEl?.querySelector('.btn-vis-speed');
  const phaseBadge = cardEl?.querySelector('.vis-phase-badge');
  const stepBtns = cardEl?.querySelectorAll('.btn-step-pos');

  function renderPoseSnapshot(poseObj, tensionAlpha) {
    if (!svgEl) return;
    svgEl.innerHTML = renderSkeletalFrameSvg(poseObj, spec, accentColor, tensionAlpha, exercise);
  }

  function computeLoopPose(ms) {
    const total = tempoTiming.totalMs;
    const cycleIndex = Math.floor(ms / total);
    const localMs = ms % total;
    const useAlt = Boolean(spec.isAlternating && spec.altStretch && cycleIndex % 2 === 1);
    const stretchPose = useAlt ? spec.altStretch : spec.stretch;
    const lockoutPose = useAlt && spec.altLockout ? spec.altLockout : spec.lockout;

    const t1 = tempoTiming.eccentricMs;
    const t2 = t1 + tempoTiming.holdBottomMs;
    const t3 = t2 + tempoTiming.concentricMs;

    if (localMs < t1) {
      const ratio = localMs / Math.max(1, tempoTiming.eccentricMs);
      return {
        pose: interpolatePose(lockoutPose, stretchPose, ratio),
        tension: 0.4 + 0.35 * ratio,
        phaseText: tempoTiming.isIsometric ? 'Bracing Hold' : `Eccentric Control (${tempoTiming.label})`
      };
    }
    if (localMs < t2) {
      return {
        pose: stretchPose,
        tension: 0.8,
        phaseText: tempoTiming.isIsometric ? 'Isometric Peak Brace' : 'Bottom Stretch Pause'
      };
    }
    if (localMs < t3) {
      const ratio = (localMs - t2) / Math.max(1, tempoTiming.concentricMs);
      return {
        pose: interpolatePose(stretchPose, lockoutPose, ratio),
        tension: 0.75 + 0.25 * ratio,
        phaseText: tempoTiming.isIsometric ? 'Active Stabilization' : 'Concentric Drive'
      };
    }
    return {
      pose: lockoutPose,
      tension: 0.95,
      phaseText: tempoTiming.isIsometric ? 'Sustained Alignment' : 'Peak Contraction Lockout'
    };
  }

  function tick(ts) {
    if (!isPlaying || activeStep !== 'loop') return;
    if (!svgEl || !svgEl.isConnected) {
      stopRafLoop();
      return;
    }
    if (lastTs === null) lastTs = ts;
    const dt = Math.min(100, Math.max(0, ts - lastTs));
    lastTs = ts;
    elapsedMs += dt * currentSpeed;

    const nextCycle = Math.floor(elapsedMs / tempoTiming.totalMs);
    if (nextCycle !== repCycleCount) {
      repCycleCount = nextCycle;
    }

    const frame = computeLoopPose(elapsedMs);
    renderPoseSnapshot(frame.pose, frame.tension);
    if (phaseBadge) {
      phaseBadge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-lime-400 animate-ping"></span> ${frame.phaseText}`;
    }

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function startRafLoop() {
    stopRafLoop();
    lastTs = null;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(tick);
    } else {
      const frame = computeLoopPose(elapsedMs);
      renderPoseSnapshot(frame.pose, frame.tension);
    }
  }

  function stopRafLoop() {
    if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function updatePlayState(play) {
    isPlaying = play;
    if (playBtn) playBtn.textContent = isPlaying ? '⏸️' : '▶️';
    if (isPlaying && activeStep === 'loop') {
      startRafLoop();
    } else {
      stopRafLoop();
      if (phaseBadge && activeStep === 'loop') {
        phaseBadge.innerHTML = '⏸ Form Frame Paused';
      }
    }
  }

  function setStep(step) {
    activeStep = step;
    stepBtns?.forEach(b => {
      const isMatch = b.getAttribute('data-step') === step;
      b.className = isMatch
        ? 'btn-step-pos min-h-[44px] sm:min-h-[36px] px-2 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-mono border border-lime-400/60 bg-lime-950/80 text-lime-300 font-bold text-center'
        : 'btn-step-pos min-h-[44px] sm:min-h-[36px] px-2 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-mono border border-zinc-800 bg-[#090a0d] text-zinc-300 hover:border-lime-400/50 text-center';
    });

    if (step === 'loop') {
      updatePlayState(true);
    } else {
      stopRafLoop();
      isPlaying = false;
      if (playBtn) playBtn.textContent = '▶️';

      if (step === 'setup') {
        renderPoseSnapshot(spec.setup, 0.35);
        if (phaseBadge) phaseBadge.textContent = 'Frame 1: Starting Alignment & Grip';
      } else if (step === 'inflection') {
        renderPoseSnapshot(spec.stretch, 0.75);
        if (phaseBadge) phaseBadge.textContent = 'Frame 2: Peak Stretch / Eccentric Bottom';
      } else if (step === 'lockout') {
        renderPoseSnapshot(spec.lockout, 0.98);
        if (phaseBadge) phaseBadge.textContent = 'Frame 3: Concentric Contraction Lockout';
      }
    }
  }

  playBtn?.addEventListener('click', () => {
    if (activeStep !== 'loop') {
      setStep('loop');
    } else {
      updatePlayState(!isPlaying);
    }
  });

  speedBtn?.addEventListener('click', () => {
    currentSpeed = currentSpeed === 1.0 ? 0.5 : currentSpeed === 0.5 ? 1.5 : 1.0;
    if (speedBtn) speedBtn.textContent = `${currentSpeed}x`;
  });

  stepBtns?.forEach(btn => {
    btn.addEventListener('click', () => {
      setStep(btn.getAttribute('data-step') || 'loop');
    });
  });

  // Start live animation immediately
  startRafLoop();

  return {
    cleanup: () => {
      stopRafLoop();
      if (containerEl) containerEl.innerHTML = '';
    },
    setSpeed: s => {
      currentSpeed = s;
      if (speedBtn) speedBtn.textContent = `${s}x`;
    },
    setStep,
    getState: () => ({
      exerciseId: exercise.id,
      isPlaying,
      currentSpeed,
      activeStep,
      tempoTiming
    })
  };
}
