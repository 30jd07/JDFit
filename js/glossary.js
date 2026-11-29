/**
 * Knewbie Plain-English Glossary & Tempo Explainer
 * Makes every fitness term one tap away in plain, beginner-friendly English.
 */

import { escapeHtml } from './utils.js';

export const GLOSSARY_TERMS = {
  sets: {
    key: 'sets',
    label: 'Sets',
    category: 'Basics',
    summary: 'Groups of reps you do with a rest break in between (for example, 3 sets of 10 reps).'
  },
  reps: {
    key: 'reps',
    label: 'Reps',
    category: 'Basics',
    summary: 'Short for repetitions — how many times you lift and lower the weight without stopping.'
  },
  tempo: {
    key: 'tempo',
    label: 'Tempo',
    category: 'Basics',
    summary: 'How fast you do each rep — numbers tell you seconds down, pause, up, and pause at the top (for example, 3-1-1-0 = 3s down, 1s pause, 1s up, no pause at top).'
  },
  '1RM': {
    key: '1RM',
    label: '1RM (One-Rep Max)',
    category: 'Strength',
    summary: 'The heaviest weight you could lift once with good form — beginners should estimate it from 5–10 reps, never test a true max.'
  },
  METs: {
    key: 'METs',
    label: 'METs',
    category: 'Calories',
    summary: 'METs = how hard your body is working; higher means more effort.'
  },
  compound: {
    key: 'compound',
    label: 'Compound',
    category: 'Exercise Types',
    summary: 'An exercise that works several muscles and joints at once (like a squat, row, or chest press).'
  },
  hypertrophy: {
    key: 'hypertrophy',
    label: 'Hypertrophy',
    category: 'Training Goals',
    summary: 'Training with moderate weight (usually 8–12 reps) to build muscle size and shape.'
  },
  'circuit-style': {
    key: 'circuit-style',
    label: 'Circuit-style',
    category: 'Training Goals',
    summary: 'Moving from one exercise to the next with short rest breaks to burn more energy and keep your heart rate up.'
  },
  intervals: {
    key: 'intervals',
    label: 'Intervals',
    category: 'Training Goals',
    summary: 'Timed bursts of effort (like 40 seconds or 1 minute of work) followed by short rest breaks.'
  },
  selectorized: {
    key: 'selectorized',
    label: 'Selectorized machines',
    category: 'Equipment',
    summary: 'Gym machines with a stack of rectangular weights where you move a pin to pick how heavy it feels.'
  },
  'plate-loaded': {
    key: 'plate-loaded',
    label: 'Plate-loaded machines',
    category: 'Equipment',
    summary: 'Gym machines where you slide round weight plates onto metal pegs yourself.'
  },
  calisthenics: {
    key: 'calisthenics',
    label: 'Calisthenics',
    category: 'Equipment',
    summary: 'Exercises that use your own bodyweight instead of machines or weights (like push-ups, pull-ups, and dips).'
  },
  Anterior: {
    key: 'Anterior',
    label: 'Anterior (Front)',
    category: 'Body Map',
    summary: 'The front side of your body — chest, abs, quads, shoulders, and biceps.'
  },
  Posterior: {
    key: 'Posterior',
    label: 'Posterior (Back)',
    category: 'Body Map',
    summary: 'The back side of your body — upper back, lats, lower back, glutes, hamstrings, and calves.'
  },
  superset: {
    key: 'superset',
    label: 'Superset',
    category: 'Training Methods',
    summary: 'Doing two different exercises back-to-back with little or no rest before taking a break.'
  },
  Push: {
    key: 'Push',
    label: 'Push',
    category: 'Movement Patterns',
    summary: 'Pressing weight away from your chest or overhead — mainly trains chest, shoulders, and triceps.'
  },
  Pull: {
    key: 'Pull',
    label: 'Pull',
    category: 'Movement Patterns',
    summary: 'Pulling weight toward your body — mainly trains your back, lats, and biceps.'
  },
  Hinge: {
    key: 'Hinge',
    label: 'Hinge',
    category: 'Movement Patterns',
    summary: 'Bending forward at your hips with a flat back (like a deadlift or hip thrust) — trains glutes and hamstrings.'
  },
  Squat: {
    key: 'Squat',
    label: 'Squat',
    category: 'Movement Patterns',
    summary: 'Bending your knees and hips together as if sitting back into a chair — trains your thighs (quads) and glutes.'
  }
};

function formatDurationPart(val) {
  const num = parseFloat(val);
  if (!Number.isFinite(num) || num <= 0) return 'no pause';
  if (num === 1) return '1 second';
  return `${num} seconds`;
}

/**
 * Converts a tempo string like "3-1-1", "3-1-1-0", or "Hold 45s" into plain English.
 * @param {string} tempoStr
 * @returns {string}
 */
export function explainTempo(tempoStr) {
  if (!tempoStr || typeof tempoStr !== 'string') {
    return GLOSSARY_TERMS.tempo.summary;
  }

  const trimmed = tempoStr.trim();
  if (/hold|iso|continuous/i.test(trimmed)) {
    return `${trimmed}: hold steady with tight abs and smooth breathing for the whole timer.`;
  }

  const parts = trimmed.split('-').map(p => p.trim()).filter(Boolean);
  if (parts.length >= 3 && parts.every(p => !Number.isNaN(parseFloat(p)))) {
    const down = formatDurationPart(parts[0]);
    const bottomPause = formatDurationPart(parts[1]);
    const up = formatDurationPart(parts[2]);
    if (parts.length >= 4) {
      const topPause = formatDurationPart(parts[3]);
      return `${trimmed} means: ${down} down, ${bottomPause === 'no pause' ? 'no pause at the bottom' : `${bottomPause} pause`}, ${up} up, ${topPause === 'no pause' ? 'no pause at the top' : `${topPause} pause at the top`}.`;
    }
    return `${trimmed} means: ${down} down, ${bottomPause === 'no pause' ? 'no pause at the bottom' : `${bottomPause} pause`}, ${up} up.`;
  }

  return `${trimmed}: ${GLOSSARY_TERMS.tempo.summary}`;
}

/**
 * Looks up a glossary term explanation by key (case-insensitive fallback).
 * @param {string} termKey
 * @param {string} [contextValue]
 * @returns {{ key: string, label: string, summary: string }}
 */
export function getGlossaryExplanation(termKey, contextValue = '') {
  if (!termKey) {
    return {
      key: 'glossary',
      label: 'Gym Terms in Plain English',
      summary: 'Tap any highlighted gym word to see what it means.'
    };
  }

  const direct = GLOSSARY_TERMS[termKey];
  const normalizedKey = String(termKey).trim().toLowerCase();
  const matched =
    direct ||
    Object.values(GLOSSARY_TERMS).find(
      item => item.key.toLowerCase() === normalizedKey || item.label.toLowerCase() === normalizedKey
    );

  if (normalizedKey === 'tempo') {
    return {
      key: 'tempo',
      label: contextValue ? `Tempo (${contextValue})` : 'Tempo',
      summary: contextValue ? explainTempo(contextValue) : GLOSSARY_TERMS.tempo.summary
    };
  }

  if (matched) {
    return matched;
  }

  return {
    key: termKey,
    label: termKey,
    summary: 'A gym training term — tap any term in the list below to learn more.'
  };
}

/**
 * Generates an inline tap-to-explain button snippet for HTML strings.
 * @param {string} termKey
 * @param {string} [displayLabel]
 * @param {string} [contextValue]
 * @returns {string}
 */
export function glossaryInlineButton(termKey, displayLabel, contextValue = '') {
  const label = displayLabel || termKey;
  const valAttr = contextValue ? ` data-glossary-value="${escapeHtml(contextValue)}"` : '';
  return `<button type="button" data-glossary="${escapeHtml(termKey)}"${valAttr} class="inline-flex items-center gap-0.5 text-lime-300 underline decoration-dotted underline-offset-2 hover:text-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 rounded px-0.5 font-semibold" title="Tap for plain-English explanation">${escapeHtml(label)}<span aria-hidden="true" class="text-[9px] text-lime-400/90 font-mono">?</span></button>`;
}

/**
 * Maps an exercise's internal movementPattern or visualizer pattern to one of the 4 plain-English pattern glossary keys.
 * @param {string} movementPattern
 * @returns {'Push'|'Pull'|'Hinge'|'Squat'|null}
 */
export function getPlainPatternGlossaryKey(movementPattern) {
  const p = String(movementPattern || '').toLowerCase();
  if (p.includes('push')) return 'Push';
  if (p.includes('pull')) return 'Pull';
  if (p.includes('hinge') || p.includes('hip-dominant')) return 'Hinge';
  if (p.includes('squat') || p.includes('knee-dominant')) return 'Squat';
  return null;
}

/**
 * Opens the shared plain-English glossary modal, optionally focused on a specific term.
 * @param {string} [termKey]
 * @param {string} [contextValue]
 */
export function openGlossaryModal(termKey = '', contextValue = '') {
  if (typeof document === 'undefined') return;
  const modal = document.getElementById('glossaryModal');
  if (!modal) return;

  const focusBox = document.getElementById('glossaryFocusBox');
  const focusTitle = document.getElementById('glossaryFocusTitle');
  const focusText = document.getElementById('glossaryFocusText');
  const listEl = document.getElementById('glossaryAllTermsList');

  if (termKey) {
    const info = getGlossaryExplanation(termKey, contextValue);
    if (focusBox) focusBox.classList.remove('hidden');
    if (focusTitle) focusTitle.textContent = info.label;
    if (focusText) focusText.textContent = info.summary;
  } else if (focusBox) {
    focusBox.classList.add('hidden');
  }

  if (listEl) {
    const activeLower = String(termKey || '').toLowerCase();
    listEl.innerHTML = Object.values(GLOSSARY_TERMS)
      .map(item => {
        const isCurrent = activeLower && item.key.toLowerCase() === activeLower;
        return `
          <div class="p-3 rounded-xl border ${
            isCurrent ? 'bg-lime-950/60 border-lime-400' : 'bg-[#090a0d] border-zinc-800'
          } space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold ${isCurrent ? 'text-lime-300' : 'text-white'}">${escapeHtml(item.label)}</span>
              <span class="text-[10px] font-mono text-zinc-500 uppercase">${escapeHtml(item.category)}</span>
            </div>
            <p class="text-xs text-zinc-300 leading-relaxed">${escapeHtml(item.summary)}</p>
          </div>
        `;
      })
      .join('');
  }

  modal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}

export function closeGlossaryModal() {
  if (typeof document === 'undefined') return;
  const modal = document.getElementById('glossaryModal');
  if (!modal) return;
  modal.classList.add('hidden');
  const playerOpen = !document.getElementById('playerModal')?.classList.contains('hidden');
  const calcOpen = !document.getElementById('calculatorModal')?.classList.contains('hidden');
  const histOpen = !document.getElementById('historyModal')?.classList.contains('hidden');
  if (!playerOpen && !calcOpen && !histOpen) {
    document.body.classList.remove('overflow-hidden');
  }
}

let glossaryDelegationAttached = false;

/**
 * Attaches global click delegation for any `[data-glossary]` trigger across setup, cards, 1RM modal, and Guided Player.
 */
export function initGlossaryDelegation() {
  if (typeof document === 'undefined' || glossaryDelegationAttached) return;
  glossaryDelegationAttached = true;

  document.addEventListener('click', event => {
    const trigger = event.target?.closest?.('[data-glossary]');
    if (trigger) {
      event.preventDefault();
      event.stopPropagation();
      const term = trigger.getAttribute('data-glossary') || '';
      const val = trigger.getAttribute('data-glossary-value') || '';
      openGlossaryModal(term, val);
    }
  });

  document.getElementById('btnOpenGlossary')?.addEventListener('click', () => openGlossaryModal());
  document.getElementById('btnOpenGlossaryResults')?.addEventListener('click', () => openGlossaryModal());
  document.getElementById('btnCloseGlossary')?.addEventListener('click', closeGlossaryModal);
  document.getElementById('glossaryModal')?.addEventListener('click', event => {
    if (event.target?.id === 'glossaryModal') {
      closeGlossaryModal();
    }
  });
}
