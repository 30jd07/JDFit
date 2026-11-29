/**
 * Knewbie Per-Exercise Skeletal Animation Definitions & Parametric SVG Pose Engine
 * Every exercise in the 185-exercise catalog maps to its own distinct joint keyframes
 * (setup, stretch, lockout, plus optional alternating unilateral poses), implement props,
 * muscle tension regions, visual cues, and tempo timing.
 */

// Helper to create a clean joint pose object with sensible defaults
function pose(joints) {
  return {
    head: joints.head || [160, 48],
    neck: joints.neck || [160, 62],
    shoulderL: joints.shoulderL || [144, 70],
    shoulderR: joints.shoulderR || [176, 70],
    elbowL: joints.elbowL || [132, 95],
    elbowR: joints.elbowR || [188, 95],
    wristL: joints.wristL || [130, 118],
    wristR: joints.wristR || [190, 118],
    hipL: joints.hipL || [150, 115],
    hipR: joints.hipR || [170, 115],
    kneeL: joints.kneeL || [146, 140],
    kneeR: joints.kneeR || [174, 140],
    ankleL: joints.ankleL || [144, 164],
    ankleR: joints.ankleR || [176, 164]
  };
}

/**
 * Parses tempo string (e.g., '3-1-1', '1-0-1', 'Isometric') into millisecond phase durations.
 * @param {string} tempoStr
 * @param {string} [mode]
 */
export function parseTempoTiming(tempoStr = '3-1-1', mode = 'strength') {
  const speedBoost = mode === 'cardio' || mode === 'fat_loss' ? 0.72 : 1.0;
  const normalized = String(tempoStr || '3-1-1').trim();

  if (/^isometric/i.test(normalized)) {
    const secMatch = normalized.match(/(\d+(?:\.\d+)?)\s*s/i);
    const holdSeconds = secMatch ? parseFloat(secMatch[1]) : 30;
    const scale = Math.max(0.75, Math.min(1.6, holdSeconds / 30));
    const eccentricMs = Math.round(700 * scale);
    const holdBottomMs = Math.round(1300 * scale);
    const concentricMs = Math.round(700 * scale);
    const holdTopMs = Math.round(450 * scale);
    return {
      isIsometric: true,
      eccentricMs,
      holdBottomMs,
      concentricMs,
      holdTopMs,
      totalMs: eccentricMs + holdBottomMs + concentricMs + holdTopMs,
      label: secMatch ? normalized : 'Isometric Brace'
    };
  }

  const parts = normalized.split('-').map(n => parseFloat(n));
  if ((parts.length === 3 || parts.length === 4) && parts.every(n => !Number.isNaN(n))) {
    const [ecc, pauseB, conc, pauseT = 0.35] = parts;
    const eccentricMs = Math.max(250, Math.round(ecc * 1000 * speedBoost));
    const holdBottomMs = Math.max(80, Math.round(pauseB * 900 * speedBoost));
    const concentricMs = Math.max(250, Math.round(conc * 1000 * speedBoost));
    const holdTopMs = Math.max(150, Math.round(pauseT * 900 * speedBoost));
    return {
      isIsometric: false,
      eccentricMs,
      holdBottomMs,
      concentricMs,
      holdTopMs,
      totalMs: eccentricMs + holdBottomMs + concentricMs + holdTopMs,
      label: `${normalized} Tempo`
    };
  }

  return {
    isIsometric: false,
    eccentricMs: 2400,
    holdBottomMs: 800,
    concentricMs: 1200,
    holdTopMs: 400,
    totalMs: 4800,
    label: `${normalized || '3-1-1'} Tempo`
  };
}

/**
 * Generates an explicit per-exercise animation spec by combining archetype pose builders
 * with exercise-specific offsets, joint angles, implement geometry, and unique cues.
 */
function buildBenchPressAnim({ angleDeg = 0, gripHalfWidth = 34, elbowFlare = 14, prop = 'barbell', arcIn = 0 }) {
  // Bench orientation: flat (0), incline (+32), decline (-18)
  const rad = (angleDeg * Math.PI) / 180;
  const cx = 160;
  const cy = 116;
  const torsoLen = 42;
  const headOff = angleDeg === 0 ? [cx, 102] : [cx - Math.sin(rad) * 34, cy - Math.cos(rad) * 26 - angleDeg * 0.55];
  const neckP = angleDeg === 0 ? [cx, 112] : [cx - Math.sin(rad) * 22, cy - Math.cos(rad) * 16 - angleDeg * 0.35];

  if (angleDeg === 0) {
    // Front-angled bench press view showing exact grip width & elbow angle clearly
    const shL = [142, 114];
    const shR = [178, 114];
    const wLxTop = 160 - gripHalfWidth;
    const wRxTop = 160 + gripHalfWidth;
    const wLxLock = 160 - Math.max(10, gripHalfWidth - arcIn);
    const wRxLock = 160 + Math.max(10, gripHalfWidth - arcIn);

    return {
      view: 'front-bench',
      prop,
      benchAngle: 0,
      gripWidth: gripHalfWidth * 2,
      elbowAngleDeg: gripHalfWidth < 20 ? 25 : gripHalfWidth > 36 ? 65 : 45,
      setup: pose({
        head: [160, 104], neck: [160, 114],
        shoulderL: shL, shoulderR: shR,
        elbowL: [shL[0] - elbowFlare * 0.6, 86], elbowR: [shR[0] + elbowFlare * 0.6, 86],
        wristL: [wLxTop, 64], wristR: [wRxTop, 64],
        hipL: [152, 126], hipR: [168, 126],
        kneeL: [136, 144], kneeR: [184, 144],
        ankleL: [136, 166], ankleR: [184, 166]
      }),
      stretch: pose({
        head: [160, 104], neck: [160, 114],
        shoulderL: shL, shoulderR: shR,
        elbowL: [shL[0] - elbowFlare * 1.4, 124], elbowR: [shR[0] + elbowFlare * 1.4, 124],
        wristL: [wLxTop, 106], wristR: [wRxTop, 106],
        hipL: [152, 126], hipR: [168, 126],
        kneeL: [136, 144], kneeR: [184, 144],
        ankleL: [136, 166], ankleR: [184, 166]
      }),
      lockout: pose({
        head: [160, 104], neck: [160, 114],
        shoulderL: shL, shoulderR: shR,
        elbowL: [wLxLock - 3, 84], elbowR: [wRxLock + 3, 84],
        wristL: [wLxLock, 56], wristR: [wRxLock, 56],
        hipL: [152, 126], hipR: [168, 126],
        kneeL: [136, 144], kneeR: [184, 144],
        ankleL: [136, 166], ankleR: [184, 166]
      })
    };
  }

  // Side view for incline (+35) or decline (-20)
  const dir = angleDeg > 0 ? 1 : -1;
  const shY = angleDeg > 0 ? 86 : 128;
  const shX = angleDeg > 0 ? 124 : 112;
  const hipX = 166;
  const hipY = angleDeg > 0 ? 122 : 112;
  const headX = angleDeg > 0 ? 114 : 96;
  const headY = angleDeg > 0 ? 70 : 138;

  return {
    view: 'side-bench',
    prop,
    benchAngle: angleDeg,
    gripWidth: gripHalfWidth * 2,
    setup: pose({
      head: [headX, headY], neck: [shX, shY],
      shoulderL: [shX, shY], shoulderR: [shX + 4, shY + 2],
      elbowL: [shX + 4, shY - 22], elbowR: [shX + 8, shY - 20],
      wristL: [shX + 6, shY - 42], wristR: [shX + 10, shY - 40],
      hipL: [hipX, hipY], hipR: [hipX + 4, hipY],
      kneeL: [198, hipY + 12], kneeR: [204, hipY + 14],
      ankleL: [204, angleDeg > 0 ? 164 : 96], ankleR: [210, angleDeg > 0 ? 164 : 96]
    }),
    stretch: pose({
      head: [headX, headY], neck: [shX, shY],
      shoulderL: [shX, shY], shoulderR: [shX + 4, shY + 2],
      elbowL: [shX - 10 * dir, shY + 14], elbowR: [shX - 6 * dir, shY + 16],
      wristL: [shX + 4, shY - 12], wristR: [shX + 8, shY - 10],
      hipL: [hipX, hipY], hipR: [hipX + 4, hipY],
      kneeL: [198, hipY + 12], kneeR: [204, hipY + 14],
      ankleL: [204, angleDeg > 0 ? 164 : 96], ankleR: [210, angleDeg > 0 ? 164 : 96]
    }),
    lockout: pose({
      head: [headX, headY], neck: [shX, shY],
      shoulderL: [shX, shY], shoulderR: [shX + 4, shY + 2],
      elbowL: [shX + 5, shY - 26], elbowR: [shX + 9, shY - 24],
      wristL: [shX + 6, shY - 50], wristR: [shX + 10, shY - 48],
      hipL: [hipX, hipY], hipR: [hipX + 4, hipY],
      kneeL: [198, hipY + 12], kneeR: [204, hipY + 14],
      ankleL: [204, angleDeg > 0 ? 164 : 96], ankleR: [210, angleDeg > 0 ? 164 : 96]
    })
  };
}

function buildPushupAnim({ handSpread = 22, elbowOut = 16, footElev = 0, alternating = false, mode = 'front-angle' }) {
  if (mode === 'front-angle' || handSpread > 26 || handSpread < 12) {
    // 3/4 Front-facing pushup so hand width & elbow flare are unmistakably clear
    const wL = 160 - handSpread;
    const wR = 160 + handSpread;
    const shTopY = 98;
    const shBotY = 138;
    return {
      view: 'front-floor',
      prop: 'floor_mat',
      handSpread,
      elbowAngleDeg: handSpread > 30 ? 72 : handSpread < 12 ? 22 : 45,
      setup: pose({
        head: [160, 82], neck: [160, 96],
        shoulderL: [142, shTopY], shoulderR: [178, shTopY],
        elbowL: [wL - 4, 126], elbowR: [wR + 4, 126],
        wristL: [wL, 156], wristR: [wR, 156],
        hipL: [148, 124], hipR: [172, 124],
        kneeL: [150, 144], kneeR: [170, 144],
        ankleL: [152, 162], ankleR: [168, 162]
      }),
      stretch: pose({
        head: [160, 124], neck: [160, 136],
        shoulderL: [142, shBotY], shoulderR: [178, shBotY],
        elbowL: [wL - elbowOut, 136], elbowR: [wR + elbowOut, 136],
        wristL: [wL, 156], wristR: [wR, 156],
        hipL: [148, 148], hipR: [172, 148],
        kneeL: [150, 156], kneeR: [170, 156],
        ankleL: [152, 162], ankleR: [168, 162]
      }),
      lockout: pose({
        head: [160, 78], neck: [160, 92],
        shoulderL: [142, shTopY - 4], shoulderR: [178, shTopY - 4],
        elbowL: [wL - 2, 124], elbowR: [wR + 2, 124],
        wristL: [wL, 156], wristR: [wR, 156],
        hipL: [148, 122], hipR: [172, 122],
        kneeL: [150, 143], kneeR: [170, 143],
        ankleL: [152, 162], ankleR: [168, 162]
      }),
      ...(alternating
        ? {
            altStretch: pose({
              head: [192, 124], neck: [192, 136],
              shoulderL: [174, shBotY], shoulderR: [210, shBotY],
              elbowL: [142, 146], elbowR: [224, 136],
              wristL: [wL, 156], wristR: [wR, 156],
              hipL: [174, 146], hipR: [192, 146],
              kneeL: [168, 154], kneeR: [184, 154],
              ankleL: [156, 162], ankleR: [174, 162]
            })
          }
        : {})
    };
  }

  // Side view pushup (standard or decline feet-elevated)
  const footY = 160 - footElev;
  const hipTopY = 132 - footElev * 0.5;
  const shTopY = 104;
  return {
    view: footElev > 0 ? 'side-elevated-bench' : 'side-floor',
    prop: footElev > 0 ? 'decline_step' : 'floor_mat',
    handSpread,
    elbowAngleDeg: 45,
    setup: pose({
      head: [82, 92], neck: [94, 102],
      shoulderL: [104, shTopY], shoulderR: [110, shTopY + 2],
      elbowL: [98, 132], elbowR: [104, 134],
      wristL: [104, 160], wristR: [110, 160],
      hipL: [164, hipTopY], hipR: [168, hipTopY + 2],
      kneeL: [196, (hipTopY + footY) / 2], kneeR: [200, (hipTopY + footY) / 2 + 2],
      ankleL: [228, footY], ankleR: [232, footY]
    }),
    stretch: pose({
      head: [82, 126], neck: [94, 136],
      shoulderL: [104, 138], shoulderR: [110, 140],
      elbowL: [84, 142], elbowR: [90, 144],
      wristL: [104, 160], wristR: [110, 160],
      hipL: [164, 148 - footElev * 0.3], hipR: [168, 150 - footElev * 0.3],
      kneeL: [196, (148 + footY) / 2], kneeR: [200, (148 + footY) / 2],
      ankleL: [228, footY], ankleR: [232, footY]
    }),
    lockout: pose({
      head: [82, 88], neck: [94, 98],
      shoulderL: [104, 100], shoulderR: [110, 102],
      elbowL: [102, 130], elbowR: [108, 132],
      wristL: [104, 160], wristR: [110, 160],
      hipL: [164, hipTopY - 2], hipR: [168, hipTopY],
      kneeL: [196, (hipTopY + footY) / 2], kneeR: [200, (hipTopY + footY) / 2],
      ankleL: [228, footY], ankleR: [232, footY]
    })
  };
}

function buildSquatAnim({ depthY = 38, stanceHalfWidth = 18, prop = 'barbell', splitStance = false, unilateral = false, pistol = false }) {
  if (pistol) {
    return {
      view: 'side-standing',
      prop: 'floor_mat',
      stanceWidth: 12,
      setup: pose({
        head: [152, 42], neck: [152, 56],
        shoulderL: [148, 64], shoulderR: [156, 64],
        elbowL: [176, 68], elbowR: [182, 70],
        wristL: [202, 70], wristR: [208, 72],
        hipL: [150, 106], hipR: [156, 106],
        kneeL: [152, 134], kneeR: [172, 128],
        ankleL: [150, 164], ankleR: [190, 152]
      }),
      stretch: pose({
        head: [146, 86], neck: [144, 100],
        shoulderL: [140, 108], shoulderR: [148, 108],
        elbowL: [174, 106], elbowR: [180, 108],
        wristL: [204, 104], wristR: [210, 106],
        hipL: [134, 144], hipR: [140, 144],
        kneeL: [168, 132], kneeR: [178, 146],
        ankleL: [150, 164], ankleR: [212, 150]
      }),
      lockout: pose({
        head: [152, 38], neck: [152, 52],
        shoulderL: [148, 60], shoulderR: [156, 60],
        elbowL: [176, 66], elbowR: [182, 68],
        wristL: [202, 68], wristR: [208, 70],
        hipL: [150, 102], hipR: [156, 102],
        kneeL: [152, 132], kneeR: [168, 132],
        ankleL: [150, 164], ankleR: [186, 156]
      })
    };
  }

  if (splitStance || unilateral) {
    // Side/3-quarter view showing split lunge or Bulgarian split squat + dumbbells if equipped
    const rearFootY = prop === 'dumbbells_bench' ? 124 : 162;
    const armY = prop === 'barbell' ? 66 : 118;
    const armElbowY = prop === 'barbell' ? 76 : 96;
    return {
      view: prop === 'dumbbells_bench' ? 'side-split-bench' : 'side-lunge',
      prop,
      stanceWidth: 68,
      isAlternating: unilateral && prop !== 'dumbbells_bench',
      setup: pose({
        head: [156, 44], neck: [156, 58],
        shoulderL: [148, 66], shoulderR: [164, 66],
        elbowL: [144, armElbowY], elbowR: [168, armElbowY],
        wristL: [144, armY], wristR: [168, armY],
        hipL: [152, 106], hipR: [162, 106],
        kneeL: [172, 134], kneeR: [136, 134],
        ankleL: [182, 164], ankleR: [122, rearFootY]
      }),
      stretch: pose({
        head: [158, 72], neck: [158, 86],
        shoulderL: [150, 94], shoulderR: [166, 94],
        elbowL: [146, armElbowY + 28], elbowR: [170, armElbowY + 28],
        wristL: [146, armY + 28], wristR: [170, armY + 28],
        hipL: [154, 134], hipR: [164, 134],
        kneeL: [192, 134], kneeR: [142, 154],
        ankleL: [190, 164], ankleR: [118, rearFootY]
      }),
      lockout: pose({
        head: [156, 42], neck: [156, 56],
        shoulderL: [148, 64], shoulderR: [164, 64],
        elbowL: [144, armElbowY - 2], elbowR: [168, armElbowY - 2],
        wristL: [144, armY - 2], wristR: [168, armY - 2],
        hipL: [152, 104], hipR: [162, 104],
        kneeL: [170, 133], kneeR: [138, 133],
        ankleL: [180, 164], ankleR: [124, rearFootY]
      }),
      altStretch: pose({
        head: [164, 72], neck: [164, 86],
        shoulderL: [156, 94], shoulderR: [172, 94],
        elbowL: [152, armElbowY + 28], elbowR: [176, armElbowY + 28],
        wristL: [152, armY + 28], wristR: [176, armY + 28],
        hipL: [160, 134], hipR: [170, 134],
        kneeL: [144, 154], kneeR: [198, 134],
        ankleL: [118, 162], ankleR: [196, 164]
      }),
      altLockout: pose({
        head: [162, 42], neck: [162, 56],
        shoulderL: [154, 64], shoulderR: [170, 64],
        elbowL: [150, armElbowY - 2], elbowR: [174, armElbowY - 2],
        wristL: [150, armY - 2], wristR: [174, armY - 2],
        hipL: [158, 104], hipR: [168, 104],
        kneeL: [140, 133], kneeR: [174, 133],
        ankleL: [126, 164], ankleR: [184, 164]
      })
    };
  }

  // Bilateral squat (air squat, goblet, front squat, back squat, box squat)
  const isGoblet = prop === 'single_dumbbell' || prop === 'cable_low';
  const isBar = prop === 'barbell' || prop === 'barbell_front';
  const isAir = prop === 'none';

  return {
    view: 'front-standing',
    prop,
    stanceWidth: stanceHalfWidth * 2,
    setup: pose({
      head: [160, 42], neck: [160, 56],
      shoulderL: [144, 64], shoulderR: [176, 64],
      elbowL: isAir ? [140, 68] : isGoblet ? [146, 86] : [126, 76],
      elbowR: isAir ? [180, 68] : isGoblet ? [174, 86] : [194, 76],
      wristL: isAir ? [136, 92] : isGoblet ? [154, 76] : [132, 62],
      wristR: isAir ? [184, 92] : isGoblet ? [166, 76] : [188, 62],
      hipL: [148, 106], hipR: [172, 106],
      kneeL: [160 - stanceHalfWidth, 134], kneeR: [160 + stanceHalfWidth, 134],
      ankleL: [160 - stanceHalfWidth, 164], ankleR: [160 + stanceHalfWidth, 164]
    }),
    stretch: pose({
      head: [160, 42 + depthY], neck: [160, 56 + depthY],
      shoulderL: [144, 64 + depthY], shoulderR: [176, 64 + depthY],
      elbowL: isAir ? [138, 66 + depthY] : isGoblet ? [144, 86 + depthY] : [126, 76 + depthY],
      elbowR: isAir ? [182, 66 + depthY] : isGoblet ? [176, 86 + depthY] : [194, 76 + depthY],
      wristL: isAir ? [134, 64 + depthY] : isGoblet ? [154, 76 + depthY] : [132, 62 + depthY],
      wristR: isAir ? [186, 64 + depthY] : isGoblet ? [166, 76 + depthY] : [188, 62 + depthY],
      hipL: [148, 106 + depthY], hipR: [172, 106 + depthY],
      kneeL: [160 - stanceHalfWidth - 10, 124 + depthY * 0.4], kneeR: [160 + stanceHalfWidth + 10, 124 + depthY * 0.4],
      ankleL: [160 - stanceHalfWidth, 164], ankleR: [160 + stanceHalfWidth, 164]
    }),
    lockout: pose({
      head: [160, 40], neck: [160, 54],
      shoulderL: [144, 62], shoulderR: [176, 62],
      elbowL: isAir ? [138, 86] : isGoblet ? [146, 84] : [126, 74],
      elbowR: isAir ? [182, 86] : isGoblet ? [174, 84] : [194, 74],
      wristL: isAir ? [136, 108] : isGoblet ? [154, 74] : [132, 60],
      wristR: isAir ? [184, 108] : isGoblet ? [166, 74] : [188, 60],
      hipL: [148, 104], hipR: [172, 104],
      kneeL: [160 - stanceHalfWidth, 134], kneeR: [160 + stanceHalfWidth, 134],
      ankleL: [160 - stanceHalfWidth, 164], ankleR: [160 + stanceHalfWidth, 164]
    })
  };
}

function buildHingeAnim({ hingeDepth = 36, kneeBend = 10, prop = 'barbell', singleLeg = false, supineBridge = false }) {
  if (supineBridge) {
    const isSingle = singleLeg;
    const isBench = prop === 'barbell_bench' || prop === 'dumbbells_bench';
    const shY = isBench ? 116 : 154;
    return {
      view: isBench ? 'side-bench-bridge' : 'side-floor',
      prop,
      setup: pose({
        head: [78, shY - 8], neck: [94, shY],
        shoulderL: [104, shY], shoulderR: [108, shY + 2],
        elbowL: [116, shY + 6], elbowR: [122, shY + 6],
        wristL: [134, 152], wristR: [140, 152],
        hipL: [152, 150], hipR: [156, 150],
        kneeL: [192, 118], kneeR: [196, 120],
        ankleL: [206, 162], ankleR: [212, 162]
      }),
      stretch: pose({
        head: [78, shY - 6], neck: [94, shY + 2],
        shoulderL: [104, shY + 2], shoulderR: [108, shY + 4],
        elbowL: [116, shY + 8], elbowR: [122, shY + 8],
        wristL: [134, 156], wristR: [140, 156],
        hipL: [152, 156], hipR: [156, 156],
        kneeL: [192, 122], kneeR: isSingle ? [216, 112] : [196, 124],
        ankleL: [206, 162], ankleR: isSingle ? [238, 96] : [212, 162]
      }),
      lockout: pose({
        head: [78, shY - 8], neck: [94, shY],
        shoulderL: [104, shY], shoulderR: [108, shY + 2],
        elbowL: [120, 118], elbowR: [126, 118],
        wristL: [146, 118], wristR: [152, 118],
        hipL: [154, 116], hipR: [158, 116],
        kneeL: [196, 116], kneeR: isSingle ? [220, 86] : [200, 118],
        ankleL: [204, 162], ankleR: isSingle ? [242, 68] : [210, 162]
      })
    };
  }

  if (singleLeg) {
    return {
      view: 'side-standing',
      prop,
      setup: pose({
        head: [154, 44], neck: [154, 58],
        shoulderL: [150, 66], shoulderR: [158, 66],
        elbowL: [148, 90], elbowR: [158, 90],
        wristL: [148, 114], wristR: [158, 114],
        hipL: [152, 108], hipR: [158, 108],
        kneeL: [154, 136], kneeR: [146, 136],
        ankleL: [154, 164], ankleR: [138, 160]
      }),
      stretch: pose({
        head: [212, 92], neck: [198, 96],
        shoulderL: [190, 98], shoulderR: [194, 102],
        elbowL: [190, 122], elbowR: [194, 124],
        wristL: [190, 144], wristR: [194, 146],
        hipL: [148, 104], hipR: [152, 104],
        kneeL: [154, 136], kneeR: [112, 102],
        ankleL: [154, 164], ankleR: [76, 98]
      }),
      lockout: pose({
        head: [154, 42], neck: [154, 56],
        shoulderL: [150, 64], shoulderR: [158, 64],
        elbowL: [148, 88], elbowR: [158, 88],
        wristL: [148, 112], wristR: [158, 112],
        hipL: [152, 106], hipR: [158, 106],
        kneeL: [154, 136], kneeR: [144, 136],
        ankleL: [154, 164], ankleR: [134, 158]
      })
    };
  }

  // Side hip-hinge (Deadlift, RDL, Good Morning, Rack Pull, Cable Pull-Through)
  const isBarOnBack = prop === 'barbell_back';
  const dropY = hingeDepth;
  const hipPushBack = 22;
  return {
    view: 'side-standing',
    prop,
    setup: pose({
      head: [158, 42], neck: [158, 56],
      shoulderL: [154, 64], shoulderR: [162, 64],
      elbowL: isBarOnBack ? [140, 74] : [156, 88],
      elbowR: isBarOnBack ? [168, 74] : [164, 88],
      wristL: isBarOnBack ? [144, 62] : [160, 112],
      wristR: isBarOnBack ? [166, 62] : [168, 112],
      hipL: [156, 106], hipR: [162, 106],
      kneeL: [160, 136], kneeR: [166, 136],
      ankleL: [158, 164], ankleR: [164, 164]
    }),
    stretch: pose({
      head: [188, 64 + dropY * 0.8], neck: [178, 74 + dropY * 0.8],
      shoulderL: [172, 80 + dropY * 0.8], shoulderR: [178, 82 + dropY * 0.8],
      elbowL: isBarOnBack ? [162, 90 + dropY * 0.7] : [174, 104 + dropY * 0.75],
      elbowR: isBarOnBack ? [174, 90 + dropY * 0.7] : [180, 106 + dropY * 0.75],
      wristL: isBarOnBack ? [166, 78 + dropY * 0.8] : [174, 126 + dropY * 0.75],
      wristR: isBarOnBack ? [176, 78 + dropY * 0.8] : [180, 128 + dropY * 0.75],
      hipL: [156 - hipPushBack, 106 + kneeBend * 0.4], hipR: [162 - hipPushBack, 106 + kneeBend * 0.4],
      kneeL: [160 - kneeBend * 0.2, 136 + kneeBend * 0.2], kneeR: [166 - kneeBend * 0.2, 136 + kneeBend * 0.2],
      ankleL: [158, 164], ankleR: [164, 164]
    }),
    lockout: pose({
      head: [158, 40], neck: [158, 54],
      shoulderL: [154, 62], shoulderR: [162, 62],
      elbowL: isBarOnBack ? [140, 72] : [156, 86],
      elbowR: isBarOnBack ? [168, 72] : [164, 86],
      wristL: isBarOnBack ? [144, 60] : [160, 110],
      wristR: isBarOnBack ? [166, 60] : [168, 110],
      hipL: [158, 104], hipR: [164, 104],
      kneeL: [160, 135], kneeR: [166, 135],
      ankleL: [158, 164], ankleR: [164, 164]
    })
  };
}

function buildCurlAnim({ prop = 'barbell', alternating = false, incline = false, preacher = false, reverse = false }) {
  const leanBack = incline ? -18 : 0;
  const shY = preacher ? 76 : 68;
  const elX = preacher ? 174 : 154 + leanBack * 0.3;
  const elY = preacher ? 94 : 96;
  const wStartY = preacher ? 114 : 124;
  const wStartX = preacher ? 196 : elX + (incline ? -12 : 4);
  const wTopX = preacher ? 170 : elX + 10;
  const wTopY = preacher ? 66 : 64;

  return {
    view: incline || preacher ? 'side-bench' : 'front-standing',
    prop,
    isAlternating: alternating,
    gripType: reverse ? 'pronated' : prop === 'dumbbells' ? 'supinating' : 'supinated',
    setup: pose({
      head: [160 + leanBack, 44], neck: [160 + leanBack * 0.8, 58],
      shoulderL: [144 + leanBack * 0.6, shY], shoulderR: [176 + leanBack * 0.6, shY],
      elbowL: [incline || preacher ? elX : 142, elY], elbowR: [incline || preacher ? elX + 6 : 178, elY],
      wristL: [incline || preacher ? wStartX : 140, wStartY], wristR: [incline || preacher ? wStartX + 6 : 180, wStartY],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [150, 138], kneeR: [170, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    }),
    stretch: pose({
      head: [160 + leanBack, 44], neck: [160 + leanBack * 0.8, 58],
      shoulderL: [144 + leanBack * 0.6, shY], shoulderR: [176 + leanBack * 0.6, shY],
      elbowL: [incline || preacher ? elX : 142, elY], elbowR: [incline || preacher ? elX + 6 : 178, elY],
      wristL: [incline || preacher ? wStartX : 140, wStartY + 4], wristR: [incline || preacher ? wStartX + 6 : 180, wStartY + 4],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [150, 138], kneeR: [170, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    }),
    lockout: pose({
      head: [160 + leanBack, 44], neck: [160 + leanBack * 0.8, 58],
      shoulderL: [144 + leanBack * 0.6, shY], shoulderR: [176 + leanBack * 0.6, shY],
      elbowL: [incline || preacher ? elX : 142, elY - 2], elbowR: [incline || preacher ? elX + 6 : 178, elY - 2],
      wristL: [incline || preacher ? wTopX : 144, wTopY],
      wristR: alternating ? [180, wStartY] : [incline || preacher ? wTopX + 6 : 176, wTopY],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [150, 138], kneeR: [170, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    }),
    ...(alternating
      ? {
          altLockout: pose({
            head: [160 + leanBack, 44], neck: [160 + leanBack * 0.8, 58],
            shoulderL: [144 + leanBack * 0.6, shY], shoulderR: [176 + leanBack * 0.6, shY],
            elbowL: [142, elY - 2], elbowR: [178, elY - 2],
            wristL: [140, wStartY], wristR: [176, wTopY],
            hipL: [152, 110], hipR: [168, 110],
            kneeL: [150, 138], kneeR: [170, 138],
            ankleL: [148, 164], ankleR: [172, 164]
          })
        }
      : {})
  };
}

function buildOverheadPressAnim({ prop = 'barbell', seated = false, lateral = false, wideGrip = 28 }) {
  const hipY = seated ? 122 : 110;
  const kneeY = seated ? 124 : 138;
  const ankleX = seated ? 26 : 14;
  if (lateral) {
    return {
      view: 'front-standing',
      prop,
      setup: pose({
        head: [160, 44], neck: [160, 58],
        shoulderL: [144, 66], shoulderR: [176, 66],
        elbowL: [138, 94], elbowR: [182, 94],
        wristL: [136, 120], wristR: [184, 120],
        hipL: [150, hipY], hipR: [170, hipY],
        kneeL: [148, kneeY], kneeR: [172, kneeY],
        ankleL: [146, 164], ankleR: [174, 164]
      }),
      stretch: pose({
        head: [160, 44], neck: [160, 58],
        shoulderL: [144, 66], shoulderR: [176, 66],
        elbowL: [142, 96], elbowR: [178, 96],
        wristL: [144, 124], wristR: [176, 124],
        hipL: [150, hipY], hipR: [170, hipY],
        kneeL: [148, kneeY], kneeR: [172, kneeY],
        ankleL: [146, 164], ankleR: [174, 164]
      }),
      lockout: pose({
        head: [160, 44], neck: [160, 58],
        shoulderL: [144, 66], shoulderR: [176, 66],
        elbowL: [116, 64], elbowR: [204, 64],
        wristL: [88, 66], wristR: [232, 66],
        hipL: [150, hipY], hipR: [170, hipY],
        kneeL: [148, kneeY], kneeR: [172, kneeY],
        ankleL: [146, 164], ankleR: [174, 164]
      })
    };
  }

  return {
    view: seated ? 'front-seated-bench' : 'front-standing',
    prop,
    setup: pose({
      head: [160, 50], neck: [160, 64],
      shoulderL: [144, 72], shoulderR: [176, 72],
      elbowL: [160 - wideGrip - 4, 92], elbowR: [160 + wideGrip + 4, 92],
      wristL: [160 - wideGrip, 68], wristR: [160 + wideGrip, 68],
      hipL: [150, hipY], hipR: [170, hipY],
      kneeL: [160 - ankleX, kneeY], kneeR: [160 + ankleX, kneeY],
      ankleL: [160 - ankleX, 164], ankleR: [160 + ankleX, 164]
    }),
    stretch: pose({
      head: [160, 50], neck: [160, 64],
      shoulderL: [144, 72], shoulderR: [176, 72],
      elbowL: [160 - wideGrip - 6, 98], elbowR: [160 + wideGrip + 6, 98],
      wristL: [160 - wideGrip, 72], wristR: [160 + wideGrip, 72],
      hipL: [150, hipY], hipR: [170, hipY],
      kneeL: [160 - ankleX, kneeY], kneeR: [160 + ankleX, kneeY],
      ankleL: [160 - ankleX, 164], ankleR: [160 + ankleX, 164]
    }),
    lockout: pose({
      head: [160, 50], neck: [160, 64],
      shoulderL: [144, 72], shoulderR: [176, 72],
      elbowL: [160 - wideGrip + 6, 48], elbowR: [160 + wideGrip - 6, 48],
      wristL: [160 - wideGrip + 10, 26], wristR: [160 + wideGrip - 10, 26],
      hipL: [150, hipY], hipR: [170, hipY],
      kneeL: [160 - ankleX, kneeY], kneeR: [160 + ankleX, kneeY],
      ankleL: [160 - ankleX, 164], ankleR: [160 + ankleX, 164]
    })
  };
}

function buildPullupAnim({ gripHalfWidth = 34, supinated = false, prop = 'pullup_bar' }) {
  const wL = 160 - gripHalfWidth;
  const wR = 160 + gripHalfWidth;
  return {
    view: 'front-hanging',
    prop,
    gripWidth: gripHalfWidth * 2,
    gripType: supinated ? 'supinated' : 'pronated',
    setup: pose({
      head: [160, 74], neck: [160, 86],
      shoulderL: [144, 92], shoulderR: [176, 92],
      elbowL: [134, 62], elbowR: [186, 62],
      wristL: [wL, 34], wristR: [wR, 34],
      hipL: [152, 126], hipR: [168, 126],
      kneeL: [154, 146], kneeR: [166, 146],
      ankleL: [156, 166], ankleR: [164, 166]
    }),
    stretch: pose({
      head: [160, 78], neck: [160, 90],
      shoulderL: [146, 96], shoulderR: [174, 96],
      elbowL: [wL + 4, 64], elbowR: [wR - 4, 64],
      wristL: [wL, 34], wristR: [wR, 34],
      hipL: [152, 130], hipR: [168, 130],
      kneeL: [154, 150], kneeR: [166, 150],
      ankleL: [156, 170], ankleR: [164, 170]
    }),
    lockout: pose({
      head: [160, 28], neck: [160, 42],
      shoulderL: [144, 50], shoulderR: [176, 50],
      elbowL: [124, 64], elbowR: [196, 64],
      wristL: [wL, 34], wristR: [wR, 34],
      hipL: [152, 86], hipR: [168, 86],
      kneeL: [154, 108], kneeR: [166, 108],
      ankleL: [156, 130], ankleR: [164, 130]
    })
  };
}

function buildRowAnim({ prop = 'barbell', torsoAngle = 45, seated = false, unilateral = false }) {
  if (seated) {
    return {
      view: 'side-seated-cable',
      prop,
      setup: pose({
        head: [184, 58], neck: [184, 72],
        shoulderL: [180, 78], shoulderR: [186, 80],
        elbowL: [144, 92], elbowR: [148, 94],
        wristL: [112, 98], wristR: [116, 100],
        hipL: [186, 120], hipR: [192, 120],
        kneeL: [148, 124], kneeR: [152, 126],
        ankleL: [112, 136], ankleR: [116, 138]
      }),
      stretch: pose({
        head: [164, 62], neck: [168, 76],
        shoulderL: [168, 82], shoulderR: [172, 84],
        elbowL: [134, 92], elbowR: [138, 94],
        wristL: [100, 98], wristR: [104, 100],
        hipL: [186, 120], hipR: [192, 120],
        kneeL: [148, 124], kneeR: [152, 126],
        ankleL: [112, 136], ankleR: [116, 138]
      }),
      lockout: pose({
        head: [190, 56], neck: [188, 70],
        shoulderL: [184, 78], shoulderR: [190, 80],
        elbowL: [212, 92], elbowR: [216, 94],
        wristL: [182, 102], wristR: [186, 104],
        hipL: [186, 120], hipR: [192, 120],
        kneeL: [148, 124], kneeR: [152, 126],
        ankleL: [112, 136], ankleR: [116, 138]
      })
    };
  }

  const headY = torsoAngle > 65 ? 92 : 76;
  const shY = torsoAngle > 65 ? 94 : 84;
  return {
    view: unilateral ? 'side-bench-row' : 'side-standing',
    prop,
    isAlternating: false,
    setup: pose({
      head: [112, headY], neck: [122, shY],
      shoulderL: [128, shY + 4], shoulderR: [134, shY + 6],
      elbowL: [126, 118], elbowR: [132, 120],
      wristL: [126, 140], wristR: [132, 142],
      hipL: [176, 112], hipR: [182, 112],
      kneeL: [170, 138], kneeR: [176, 138],
      ankleL: [174, 164], ankleR: [180, 164]
    }),
    stretch: pose({
      head: [110, headY + 4], neck: [120, shY + 4],
      shoulderL: [126, shY + 8], shoulderR: [132, shY + 10],
      elbowL: [126, 122], elbowR: [132, 124],
      wristL: [126, 146], wristR: [132, 148],
      hipL: [176, 112], hipR: [182, 112],
      kneeL: [170, 138], kneeR: [176, 138],
      ankleL: [174, 164], ankleR: [180, 164]
    }),
    lockout: pose({
      head: [112, headY], neck: [122, shY],
      shoulderL: [128, shY + 2], shoulderR: [134, shY + 4],
      elbowL: [152, shY - 6], elbowR: [158, shY - 4],
      wristL: [148, 108], wristR: [154, 110],
      hipL: [176, 112], hipR: [182, 112],
      kneeL: [170, 138], kneeR: [176, 138],
      ankleL: [174, 164], ankleR: [180, 164]
    })
  };
}

function buildCoreFloorAnim({ variant = 'plank', prop = 'floor_mat' }) {
  if (variant === 'bicycle') {
    return {
      view: 'side-floor',
      prop,
      isAlternating: true,
      setup: pose({
        head: [98, 128], neck: [112, 136],
        shoulderL: [118, 134], shoulderR: [124, 138],
        elbowL: [112, 118], elbowR: [120, 122],
        wristL: [98, 122], wristR: [104, 124],
        hipL: [164, 152], hipR: [168, 152],
        kneeL: [192, 128], kneeR: [200, 132],
        ankleL: [222, 130], ankleR: [226, 138]
      }),
      stretch: pose({
        head: [104, 120], neck: [116, 130],
        shoulderL: [124, 126], shoulderR: [128, 136],
        elbowL: [146, 122], elbowR: [112, 134],
        wristL: [106, 114], wristR: [104, 124],
        hipL: [164, 152], hipR: [168, 152],
        kneeL: [158, 122], kneeR: [204, 144],
        ankleL: [184, 132], ankleR: [242, 146]
      }),
      lockout: pose({
        head: [106, 118], neck: [118, 128],
        shoulderL: [126, 124], shoulderR: [130, 134],
        elbowL: [152, 120], elbowR: [114, 134],
        wristL: [108, 114], wristR: [106, 124],
        hipL: [164, 152], hipR: [168, 152],
        kneeL: [152, 120], kneeR: [208, 146],
        ankleL: [180, 134], ankleR: [246, 148]
      }),
      altStretch: pose({
        head: [104, 120], neck: [116, 130],
        shoulderL: [124, 136], shoulderR: [128, 126],
        elbowL: [112, 134], elbowR: [146, 122],
        wristL: [104, 124], wristR: [106, 114],
        hipL: [164, 152], hipR: [168, 152],
        kneeL: [204, 144], kneeR: [158, 122],
        ankleL: [242, 146], ankleR: [184, 132]
      })
    };
  }

  if (variant === 'climber') {
    return {
      view: 'side-floor',
      prop,
      isAlternating: true,
      setup: pose({
        head: [82, 98], neck: [94, 106],
        shoulderL: [104, 108], shoulderR: [110, 110],
        elbowL: [102, 134], elbowR: [108, 136],
        wristL: [102, 160], wristR: [108, 160],
        hipL: [164, 126], hipR: [168, 128],
        kneeL: [196, 144], kneeR: [198, 146],
        ankleL: [228, 160], ankleR: [232, 160]
      }),
      stretch: pose({
        head: [82, 98], neck: [94, 106],
        shoulderL: [104, 108], shoulderR: [110, 110],
        elbowL: [102, 134], elbowR: [108, 136],
        wristL: [102, 160], wristR: [108, 160],
        hipL: [164, 124], hipR: [168, 126],
        kneeL: [134, 134], kneeR: [200, 146],
        ankleL: [152, 154], ankleR: [232, 160]
      }),
      lockout: pose({
        head: [82, 98], neck: [94, 106],
        shoulderL: [104, 108], shoulderR: [110, 110],
        elbowL: [102, 134], elbowR: [108, 136],
        wristL: [102, 160], wristR: [108, 160],
        hipL: [164, 124], hipR: [168, 126],
        kneeL: [196, 144], kneeR: [134, 134],
        ankleL: [228, 160], ankleR: [152, 154]
      })
    };
  }

  // Plank / Hollow Hold / Supine Leg Raise
  if (variant === 'leg_raise' || variant === 'hollow') {
    return {
      view: 'side-floor',
      prop,
      setup: pose({
        head: [78, 144], neck: [94, 150],
        shoulderL: [104, 152], shoulderR: [108, 154],
        elbowL: variant === 'hollow' ? [76, 138] : [120, 156],
        elbowR: variant === 'hollow' ? [80, 140] : [124, 156],
        wristL: variant === 'hollow' ? [56, 128] : [142, 158],
        wristR: variant === 'hollow' ? [60, 130] : [146, 158],
        hipL: [158, 154], hipR: [162, 154],
        kneeL: [196, 150], kneeR: [200, 150],
        ankleL: [232, 144], ankleR: [236, 144]
      }),
      stretch: pose({
        head: [78, 142], neck: [94, 150],
        shoulderL: [104, 152], shoulderR: [108, 154],
        elbowL: variant === 'hollow' ? [72, 134] : [120, 156],
        elbowR: variant === 'hollow' ? [76, 136] : [124, 156],
        wristL: variant === 'hollow' ? [52, 124] : [142, 158],
        wristR: variant === 'hollow' ? [56, 126] : [146, 158],
        hipL: [158, 154], hipR: [162, 154],
        kneeL: [196, 154], kneeR: [200, 154],
        ankleL: [236, 156], ankleR: [240, 156]
      }),
      lockout: pose({
        head: [78, variant === 'hollow' ? 132 : 144], neck: [94, 146],
        shoulderL: [104, 148], shoulderR: [108, 150],
        elbowL: variant === 'hollow' ? [76, 128] : [120, 156],
        elbowR: variant === 'hollow' ? [80, 130] : [124, 156],
        wristL: variant === 'hollow' ? [56, 114] : [142, 158],
        wristR: variant === 'hollow' ? [60, 116] : [146, 158],
        hipL: [158, 152], hipR: [162, 152],
        kneeL: variant === 'hollow' ? [196, 142] : [162, 118],
        kneeR: variant === 'hollow' ? [200, 142] : [166, 118],
        ankleL: variant === 'hollow' ? [232, 132] : [160, 84],
        ankleR: variant === 'hollow' ? [236, 132] : [164, 84]
      })
    };
  }

  // Forearm Plank Hold (setup -> brace engage -> peak tension hold)
  return {
    view: 'side-floor',
    prop,
    setup: pose({
      head: [84, 112], neck: [96, 118],
      shoulderL: [108, 120], shoulderR: [112, 122],
      elbowL: [108, 156], elbowR: [112, 156],
      wristL: [88, 158], wristR: [92, 158],
      hipL: [168, 134], hipR: [172, 134],
      kneeL: [200, 146], kneeR: [204, 146],
      ankleL: [232, 158], ankleR: [236, 158]
    }),
    stretch: pose({
      head: [84, 114], neck: [96, 120],
      shoulderL: [108, 122], shoulderR: [112, 124],
      elbowL: [108, 156], elbowR: [112, 156],
      wristL: [88, 158], wristR: [92, 158],
      hipL: [168, 132], hipR: [172, 132],
      kneeL: [200, 145], kneeR: [204, 145],
      ankleL: [232, 158], ankleR: [236, 158]
    }),
    lockout: pose({
      head: [84, 110], neck: [96, 116],
      shoulderL: [108, 118], shoulderR: [112, 120],
      elbowL: [108, 156], elbowR: [112, 156],
      wristL: [88, 158], wristR: [92, 158],
      hipL: [168, 128], hipR: [172, 128],
      kneeL: [200, 143], kneeR: [204, 143],
      ankleL: [232, 158], ankleR: [236, 158]
    })
  };
}

/**
 * Complete dictionary of bespoke animation specs for all exercises.
 * Every exercise ID in EXERCISES has an entry or custom parameter override.
 */
export const EXERCISE_ANIMATION_SPECS = {
  // 1. CHEST
  'barbell-bench-press': buildBenchPressAnim({ angleDeg: 0, gripHalfWidth: 34, elbowFlare: 14, prop: 'barbell' }),
  'barbell-incline-bench': buildBenchPressAnim({ angleDeg: 35, gripHalfWidth: 34, elbowFlare: 14, prop: 'barbell' }),
  'barbell-decline-bench': buildBenchPressAnim({ angleDeg: -20, gripHalfWidth: 34, elbowFlare: 14, prop: 'barbell' }),
  'dumbbell-bench-press': buildBenchPressAnim({ angleDeg: 0, gripHalfWidth: 30, elbowFlare: 14, prop: 'dumbbells', arcIn: 14 }),
  'incline-dumbbell-press': buildBenchPressAnim({ angleDeg: 35, gripHalfWidth: 28, elbowFlare: 12, prop: 'dumbbells', arcIn: 14 }),
  'dumbbell-chest-fly': buildBenchPressAnim({ angleDeg: 0, gripHalfWidth: 52, elbowFlare: 26, prop: 'dumbbells', arcIn: 40 }),
  'machine-chest-press': buildOverheadPressAnim({ prop: 'machine_chest', seated: true, wideGrip: 26 }),
  'machine-incline-press': buildBenchPressAnim({ angleDeg: 35, gripHalfWidth: 30, elbowFlare: 14, prop: 'machine_chest' }),
  'cable-chest-fly': buildOverheadPressAnim({ prop: 'cable_fly', seated: false, lateral: true }),
  'cable-chest-press': buildRowAnim({ prop: 'cable_press', seated: false, torsoAngle: 12 }),
  'pushup-classic': buildPushupAnim({ handSpread: 20, elbowOut: 12, mode: 'side' }),
  'wide-pushups': buildPushupAnim({ handSpread: 44, elbowOut: 22, mode: 'front-angle' }),
  'decline-pushups': buildPushupAnim({ handSpread: 20, elbowOut: 12, footElev: 34, mode: 'side' }),
  'archer-pushups': buildPushupAnim({ handSpread: 48, elbowOut: 24, alternating: true, mode: 'front-angle' }),
  'dips-chest-focus': {
    view: 'side-dip-bars',
    prop: 'dip_bars',
    setup: pose({
      head: [168, 40], neck: [164, 54],
      shoulderL: [158, 60], shoulderR: [166, 62],
      elbowL: [152, 80], elbowR: [160, 82],
      wristL: [152, 98], wristR: [160, 98],
      hipL: [150, 98], hipR: [156, 98],
      kneeL: [158, 126], kneeR: [164, 126],
      ankleL: [142, 146], ankleR: [148, 146]
    }),
    stretch: pose({
      head: [176, 66], neck: [170, 78],
      shoulderL: [164, 84], shoulderR: [172, 86],
      elbowL: [138, 86], elbowR: [144, 88],
      wristL: [152, 98], wristR: [160, 98],
      hipL: [148, 122], hipR: [154, 122],
      kneeL: [156, 146], kneeR: [162, 146],
      ankleL: [140, 162], ankleR: [146, 162]
    }),
    lockout: pose({
      head: [168, 36], neck: [164, 50],
      shoulderL: [158, 56], shoulderR: [166, 58],
      elbowL: [154, 78], elbowR: [162, 80],
      wristL: [152, 98], wristR: [160, 98],
      hipL: [150, 94], hipR: [156, 94],
      kneeL: [158, 122], kneeR: [164, 122],
      ankleL: [142, 142], ankleR: [148, 142]
    })
  },

  // 2. LATS
  'lat-pulldown': {
    view: 'front-pulldown',
    prop: 'cable_pulldown',
    setup: pose({
      head: [160, 68], neck: [160, 82],
      shoulderL: [144, 90], shoulderR: [176, 90],
      elbowL: [126, 60], elbowR: [194, 60],
      wristL: [116, 36], wristR: [204, 36],
      hipL: [150, 128], hipR: [170, 128],
      kneeL: [144, 142], kneeR: [176, 142],
      ankleL: [144, 166], ankleR: [176, 166]
    }),
    stretch: pose({
      head: [160, 68], neck: [160, 82],
      shoulderL: [146, 86], shoulderR: [174, 86],
      elbowL: [124, 56], elbowR: [196, 56],
      wristL: [116, 30], wristR: [204, 30],
      hipL: [150, 128], hipR: [170, 128],
      kneeL: [144, 142], kneeR: [176, 142],
      ankleL: [144, 166], ankleR: [176, 166]
    }),
    lockout: pose({
      head: [160, 68], neck: [160, 82],
      shoulderL: [144, 92], shoulderR: [176, 92],
      elbowL: [122, 114], elbowR: [198, 114],
      wristL: [122, 82], wristR: [198, 82],
      hipL: [150, 128], hipR: [170, 128],
      kneeL: [144, 142], kneeR: [176, 142],
      ankleL: [144, 166], ankleR: [176, 166]
    })
  },
  'close-grip-lat-pulldown': {
    view: 'front-pulldown',
    prop: 'cable_pulldown_v',
    setup: pose({
      head: [160, 68], neck: [160, 82],
      shoulderL: [144, 90], shoulderR: [176, 90],
      elbowL: [146, 58], elbowR: [174, 58],
      wristL: [154, 32], wristR: [166, 32],
      hipL: [150, 128], hipR: [170, 128],
      kneeL: [144, 142], kneeR: [176, 142],
      ankleL: [144, 166], ankleR: [176, 166]
    }),
    stretch: pose({
      head: [160, 68], neck: [160, 82],
      shoulderL: [146, 86], shoulderR: [174, 86],
      elbowL: [146, 54], elbowR: [174, 54],
      wristL: [154, 28], wristR: [166, 28],
      hipL: [150, 128], hipR: [170, 128],
      kneeL: [144, 142], kneeR: [176, 142],
      ankleL: [144, 166], ankleR: [176, 166]
    }),
    lockout: pose({
      head: [160, 68], neck: [160, 82],
      shoulderL: [144, 92], shoulderR: [176, 92],
      elbowL: [136, 118], elbowR: [184, 118],
      wristL: [154, 92], wristR: [166, 92],
      hipL: [150, 128], hipR: [170, 128],
      kneeL: [144, 142], kneeR: [176, 142],
      ankleL: [144, 166], ankleR: [176, 166]
    })
  },
  'straight-arm-cable-pulldown': {
    view: 'side-standing-cable',
    prop: 'cable_high',
    setup: pose({
      head: [184, 54], neck: [182, 68],
      shoulderL: [178, 76], shoulderR: [184, 78],
      elbowL: [146, 62], elbowR: [150, 64],
      wristL: [116, 48], wristR: [120, 50],
      hipL: [192, 114], hipR: [198, 114],
      kneeL: [186, 140], kneeR: [192, 140],
      ankleL: [186, 164], ankleR: [192, 164]
    }),
    stretch: pose({
      head: [182, 56], neck: [180, 70],
      shoulderL: [176, 78], shoulderR: [182, 80],
      elbowL: [144, 58], elbowR: [148, 60],
      wristL: [114, 38], wristR: [118, 40],
      hipL: [192, 114], hipR: [198, 114],
      kneeL: [186, 140], kneeR: [192, 140],
      ankleL: [186, 164], ankleR: [192, 164]
    }),
    lockout: pose({
      head: [186, 52], neck: [184, 66],
      shoulderL: [180, 74], shoulderR: [186, 76],
      elbowL: [178, 98], elbowR: [184, 100],
      wristL: [182, 122], wristR: [188, 124],
      hipL: [192, 114], hipR: [198, 114],
      kneeL: [186, 140], kneeR: [192, 140],
      ankleL: [186, 164], ankleR: [192, 164]
    })
  },
  'pullups': buildPullupAnim({ gripHalfWidth: 36, supinated: false }),
  'neutral-grip-pullups': buildPullupAnim({ gripHalfWidth: 20, supinated: false }),
  'chin-ups': buildPullupAnim({ gripHalfWidth: 18, supinated: true }),
  'machine-assisted-pullup': buildPullupAnim({ gripHalfWidth: 32, supinated: false, prop: 'machine_pulldown' }),
  'dumbbell-pullover': buildBenchPressAnim({ angleDeg: 0, gripHalfWidth: 8, elbowFlare: 6, prop: 'single_dumbbell' }),
  'barbell-pullover': buildBenchPressAnim({ angleDeg: 0, gripHalfWidth: 16, elbowFlare: 8, prop: 'barbell' }),
  'superman-pull': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [114, 144], neck: [128, 150],
      shoulderL: [136, 150], shoulderR: [140, 152],
      elbowL: [104, 150], elbowR: [108, 152],
      wristL: [74, 150], wristR: [78, 152],
      hipL: [180, 154], hipR: [184, 154],
      kneeL: [212, 154], kneeR: [216, 154],
      ankleL: [244, 154], ankleR: [248, 154]
    }),
    stretch: pose({
      head: [112, 134], neck: [126, 142],
      shoulderL: [134, 144], shoulderR: [138, 146],
      elbowL: [102, 134], elbowR: [106, 136],
      wristL: [72, 128], wristR: [76, 130],
      hipL: [180, 154], hipR: [184, 154],
      kneeL: [212, 148], kneeR: [216, 148],
      ankleL: [244, 140], ankleR: [248, 140]
    }),
    lockout: pose({
      head: [112, 130], neck: [126, 140],
      shoulderL: [134, 142], shoulderR: [138, 144],
      elbowL: [164, 132], elbowR: [168, 134],
      wristL: [144, 136], wristR: [148, 138],
      hipL: [180, 154], hipR: [184, 154],
      kneeL: [212, 148], kneeR: [216, 148],
      ankleL: [244, 140], ankleR: [248, 140]
    })
  },

  // 3. UPPER BACK & RHOMBOIDS
  'bent-over-barbell-row': buildRowAnim({ prop: 'barbell', torsoAngle: 45 }),
  'pendlay-barbell-row': buildRowAnim({ prop: 'barbell_floor', torsoAngle: 80 }),
  't-bar-barbell-row': buildRowAnim({ prop: 'tbar', torsoAngle: 40 }),
  'single-arm-dumbbell-row': buildRowAnim({ prop: 'single_dumbbell_bench', torsoAngle: 72, unilateral: true }),
  'dumbbell-incline-row': buildRowAnim({ prop: 'dumbbells_incline', torsoAngle: 45 }),
  'seated-cable-row': buildRowAnim({ prop: 'cable_low', seated: true }),
  'wide-cable-row': buildRowAnim({ prop: 'cable_mid', seated: true }),
  'machine-chest-supported-row': buildRowAnim({ prop: 'machine_row', seated: true }),
  'doorframe-rows': {
    view: 'side-bar-row',
    prop: 'doorframe_anchor',
    setup: pose({
      head: [136, 76], neck: [142, 88],
      shoulderL: [146, 94], shoulderR: [152, 96],
      elbowL: [122, 94], elbowR: [126, 96],
      wristL: [98, 94], wristR: [102, 96],
      hipL: [164, 126], hipR: [170, 126],
      kneeL: [184, 146], kneeR: [190, 146],
      ankleL: [204, 164], ankleR: [210, 164]
    }),
    stretch: pose({
      head: [148, 86], neck: [152, 98],
      shoulderL: [156, 104], shoulderR: [162, 106],
      elbowL: [126, 98], elbowR: [130, 100],
      wristL: [98, 94], wristR: [102, 96],
      hipL: [172, 132], hipR: [178, 132],
      kneeL: [190, 150], kneeR: [196, 150],
      ankleL: [204, 164], ankleR: [210, 164]
    }),
    lockout: pose({
      head: [118, 66], neck: [124, 78],
      shoulderL: [128, 84], shoulderR: [134, 86],
      elbowL: [154, 88], elbowR: [158, 90],
      wristL: [102, 92], wristR: [106, 94],
      hipL: [152, 120], hipR: [158, 120],
      kneeL: [178, 142], kneeR: [184, 142],
      ankleL: [204, 164], ankleR: [210, 164]
    })
  },
  'prone-ytw-raises': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [114, 144], neck: [128, 150],
      shoulderL: [136, 150], shoulderR: [140, 152],
      elbowL: [120, 152], elbowR: [124, 154],
      wristL: [100, 154], wristR: [104, 156],
      hipL: [182, 154], hipR: [186, 154],
      kneeL: [214, 156], kneeR: [218, 156],
      ankleL: [246, 158], ankleR: [250, 158]
    }),
    stretch: pose({
      head: [114, 144], neck: [128, 150],
      shoulderL: [136, 150], shoulderR: [140, 152],
      elbowL: [122, 156], elbowR: [126, 158],
      wristL: [104, 158], wristR: [108, 160],
      hipL: [182, 154], hipR: [186, 154],
      kneeL: [214, 156], kneeR: [218, 156],
      ankleL: [246, 158], ankleR: [250, 158]
    }),
    lockout: pose({
      head: [112, 134], neck: [126, 142],
      shoulderL: [134, 144], shoulderR: [138, 146],
      elbowL: [116, 124], elbowR: [120, 126],
      wristL: [92, 112], wristR: [96, 114],
      hipL: [182, 154], hipR: [186, 154],
      kneeL: [214, 156], kneeR: [218, 156],
      ankleL: [246, 158], ankleR: [250, 158]
    })
  },

  // 4. TRAPS
  'barbell-shrug': buildOverheadPressAnim({ prop: 'barbell_low', wideGrip: 24 }),
  'barbell-high-pull': buildOverheadPressAnim({ prop: 'barbell', wideGrip: 20 }),
  'dumbbell-shrug': buildOverheadPressAnim({ prop: 'dumbbells_low', lateral: false, wideGrip: 22 }),
  'dumbbell-upright-row': buildOverheadPressAnim({ prop: 'dumbbells', wideGrip: 18 }),
  'dumbbell-kelso-shrug': {
    view: 'side-bench-row',
    prop: 'dumbbells_incline',
    setup: pose({
      head: [112, 74], neck: [122, 84],
      shoulderL: [128, 92], shoulderR: [134, 94],
      elbowL: [128, 120], elbowR: [134, 122],
      wristL: [128, 146], wristR: [134, 148],
      hipL: [174, 114], hipR: [180, 114],
      kneeL: [172, 140], kneeR: [178, 140],
      ankleL: [174, 164], ankleR: [180, 164]
    }),
    stretch: pose({
      head: [112, 76], neck: [122, 88],
      shoulderL: [124, 98], shoulderR: [130, 100],
      elbowL: [126, 124], elbowR: [132, 126],
      wristL: [126, 150], wristR: [132, 152],
      hipL: [174, 114], hipR: [180, 114],
      kneeL: [172, 140], kneeR: [178, 140],
      ankleL: [174, 164], ankleR: [180, 164]
    }),
    lockout: pose({
      head: [112, 72], neck: [122, 82],
      shoulderL: [134, 80], shoulderR: [140, 82],
      elbowL: [134, 112], elbowR: [140, 114],
      wristL: [134, 138], wristR: [140, 140],
      hipL: [174, 114], hipR: [180, 114],
      kneeL: [172, 140], kneeR: [178, 140],
      ankleL: [174, 164], ankleR: [180, 164]
    })
  },
  'cable-shrug': buildOverheadPressAnim({ prop: 'cable_low_bar', wideGrip: 22 }),
  'cable-face-pull-high': {
    view: 'side-standing-cable',
    prop: 'cable_high',
    setup: pose({
      head: [186, 46], neck: [184, 60],
      shoulderL: [180, 68], shoulderR: [186, 70],
      elbowL: [144, 60], elbowR: [148, 62],
      wristL: [112, 48], wristR: [116, 50],
      hipL: [188, 112], hipR: [194, 112],
      kneeL: [182, 138], kneeR: [194, 138],
      ankleL: [174, 164], ankleR: [198, 164]
    }),
    stretch: pose({
      head: [182, 48], neck: [180, 62],
      shoulderL: [176, 70], shoulderR: [182, 72],
      elbowL: [138, 56], elbowR: [142, 58],
      wristL: [104, 44], wristR: [108, 46],
      hipL: [188, 112], hipR: [194, 112],
      kneeL: [182, 138], kneeR: [194, 138],
      ankleL: [174, 164], ankleR: [198, 164]
    }),
    lockout: pose({
      head: [190, 46], neck: [188, 60],
      shoulderL: [184, 68], shoulderR: [190, 70],
      elbowL: [204, 58], elbowR: [208, 62],
      wristL: [184, 46], wristR: [192, 48],
      hipL: [188, 112], hipR: [194, 112],
      kneeL: [182, 138], kneeR: [194, 138],
      ankleL: [174, 164], ankleR: [198, 164]
    })
  },
  'machine-shrug': buildOverheadPressAnim({ prop: 'machine_shrug', wideGrip: 26 }),
  'pike-scapular-shrug': buildOverheadPressAnim({ prop: 'floor_mat', wideGrip: 20 }),
  'prone-trap-cobra': buildRowAnim({ prop: 'floor_mat', torsoAngle: 85 }),

  // 5. SHOULDERS
  'overhead-barbell-press': buildOverheadPressAnim({ prop: 'barbell', wideGrip: 26 }),
  'push-press-barbell': {
    view: 'front-standing',
    prop: 'barbell',
    setup: pose({
      head: [160, 50], neck: [160, 64],
      shoulderL: [144, 72], shoulderR: [176, 72],
      elbowL: [130, 88], elbowR: [190, 88],
      wristL: [134, 66], wristR: [186, 66],
      hipL: [150, 110], hipR: [170, 110],
      kneeL: [146, 138], kneeR: [174, 138],
      ankleL: [146, 164], ankleR: [174, 164]
    }),
    stretch: pose({
      head: [160, 64], neck: [160, 78],
      shoulderL: [144, 86], shoulderR: [176, 86],
      elbowL: [128, 102], elbowR: [192, 102],
      wristL: [134, 78], wristR: [186, 78],
      hipL: [148, 122], hipR: [172, 122],
      kneeL: [138, 142], kneeR: [182, 142],
      ankleL: [146, 164], ankleR: [174, 164]
    }),
    lockout: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [144, 66], shoulderR: [176, 66],
      elbowL: [134, 42], elbowR: [186, 42],
      wristL: [134, 18], wristR: [186, 18],
      hipL: [150, 104], hipR: [170, 104],
      kneeL: [146, 132], kneeR: [174, 132],
      ankleL: [146, 158], ankleR: [174, 158]
    })
  },
  'dumbbell-shoulder-press': buildOverheadPressAnim({ prop: 'dumbbells', seated: true, wideGrip: 24 }),
  'dumbbell-arnold-press': buildOverheadPressAnim({ prop: 'dumbbells', seated: true, wideGrip: 18 }),
  'dumbbell-lateral-raise': buildOverheadPressAnim({ prop: 'dumbbells', lateral: true }),
  'dumbbell-rear-delt-fly': {
    view: 'front-hinge',
    prop: 'dumbbells',
    setup: pose({
      head: [160, 78], neck: [160, 88],
      shoulderL: [144, 92], shoulderR: [176, 92],
      elbowL: [144, 118], elbowR: [176, 118],
      wristL: [148, 140], wristR: [172, 140],
      hipL: [148, 114], hipR: [172, 114],
      kneeL: [144, 140], kneeR: [176, 140],
      ankleL: [144, 164], ankleR: [176, 164]
    }),
    stretch: pose({
      head: [160, 80], neck: [160, 90],
      shoulderL: [144, 94], shoulderR: [176, 94],
      elbowL: [148, 120], elbowR: [172, 120],
      wristL: [154, 144], wristR: [166, 144],
      hipL: [148, 114], hipR: [172, 114],
      kneeL: [144, 140], kneeR: [176, 140],
      ankleL: [144, 164], ankleR: [176, 164]
    }),
    lockout: pose({
      head: [160, 76], neck: [160, 86],
      shoulderL: [144, 90], shoulderR: [176, 90],
      elbowL: [110, 86], elbowR: [210, 86],
      wristL: [80, 84], wristR: [240, 84],
      hipL: [148, 114], hipR: [172, 114],
      kneeL: [144, 140], kneeR: [176, 140],
      ankleL: [144, 164], ankleR: [176, 164]
    })
  },
  'cable-lateral-raise': buildOverheadPressAnim({ prop: 'cable_lateral', lateral: true }),
  'face-pull': buildRowAnim({ prop: 'cable_high', seated: true }),
  'machine-shoulder-press': buildOverheadPressAnim({ prop: 'machine_shoulder', seated: true, wideGrip: 26 }),
  'pike-pushups': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [112, 108], neck: [122, 98],
      shoulderL: [126, 98], shoulderR: [132, 100],
      elbowL: [114, 128], elbowR: [120, 130],
      wristL: [104, 160], wristR: [110, 160],
      hipL: [162, 62], hipR: [168, 62],
      kneeL: [192, 112], kneeR: [198, 112],
      ankleL: [218, 160], ankleR: [224, 160]
    }),
    stretch: pose({
      head: [96, 148], neck: [108, 136],
      shoulderL: [112, 132], shoulderR: [118, 134],
      elbowL: [118, 144], elbowR: [124, 146],
      wristL: [104, 160], wristR: [110, 160],
      hipL: [158, 74], hipR: [164, 74],
      kneeL: [190, 118], kneeR: [196, 118],
      ankleL: [218, 160], ankleR: [224, 160]
    }),
    lockout: pose({
      head: [114, 106], neck: [124, 96],
      shoulderL: [128, 96], shoulderR: [134, 98],
      elbowL: [116, 128], elbowR: [122, 130],
      wristL: [104, 160], wristR: [110, 160],
      hipL: [162, 60], hipR: [168, 60],
      kneeL: [192, 110], kneeR: [198, 110],
      ankleL: [218, 160], ankleR: [224, 160]
    })
  },
  'handstand-wall-pushup': {
    view: 'side-wall',
    prop: 'wall_mat',
    setup: pose({
      head: [154, 130], neck: [154, 118],
      shoulderL: [148, 112], shoulderR: [160, 112],
      elbowL: [144, 136], elbowR: [164, 136],
      wristL: [142, 160], wristR: [166, 160],
      hipL: [150, 74], hipR: [158, 74],
      kneeL: [150, 48], kneeR: [158, 48],
      ankleL: [150, 24], ankleR: [158, 24]
    }),
    stretch: pose({
      head: [154, 152], neck: [154, 140],
      shoulderL: [148, 136], shoulderR: [160, 136],
      elbowL: [130, 148], elbowR: [178, 148],
      wristL: [142, 160], wristR: [166, 160],
      hipL: [150, 96], hipR: [158, 96],
      kneeL: [150, 70], kneeR: [158, 70],
      ankleL: [150, 44], ankleR: [158, 44]
    }),
    lockout: pose({
      head: [154, 128], neck: [154, 116],
      shoulderL: [148, 110], shoulderR: [160, 110],
      elbowL: [144, 136], elbowR: [164, 136],
      wristL: [142, 160], wristR: [166, 160],
      hipL: [150, 72], hipR: [158, 72],
      kneeL: [150, 46], kneeR: [158, 46],
      ankleL: [150, 22], ankleR: [158, 22]
    })
  },

  // 6. BICEPS
  'barbell-bicep-curl': buildCurlAnim({ prop: 'barbell', alternating: false }),
  'ez-bar-preacher-curl': buildCurlAnim({ prop: 'ez_bar_preacher', preacher: true }),
  'dumbbell-bicep-curl': buildCurlAnim({ prop: 'dumbbells', alternating: true }),
  'incline-dumbbell-curl': buildCurlAnim({ prop: 'dumbbells_incline', incline: true }),
  'dumbbell-concentration-curl': buildCurlAnim({ prop: 'single_dumbbell', alternating: false }),
  'hammer-curl': buildCurlAnim({ prop: 'dumbbells_hammer', alternating: true }),
  'cable-bicep-curl': buildCurlAnim({ prop: 'cable_low_bar', alternating: false }),
  'cable-bayesian-curl': buildCurlAnim({ prop: 'cable_behind', incline: true }),
  'machine-preacher-curl': buildCurlAnim({ prop: 'machine_preacher', preacher: true }),
  'towel-isometric-curl': buildCurlAnim({ prop: 'towel', alternating: false }),
  'pelican-curl-bw': buildRowAnim({ prop: 'pullup_bar_low', torsoAngle: 35 }),

  // 7. TRICEPS
  'close-grip-bench-press': buildBenchPressAnim({ angleDeg: 0, gripHalfWidth: 16, elbowFlare: 6, prop: 'barbell' }),
  'barbell-skullcrusher': buildBenchPressAnim({ angleDeg: 0, gripHalfWidth: 18, elbowFlare: 8, prop: 'ez_bar' }),
  'overhead-dumbbell-tricep-extension': buildOverheadPressAnim({ prop: 'single_dumbbell_oh', seated: true, wideGrip: 10 }),
  'dumbbell-tricep-kickback': {
    view: 'side-standing',
    prop: 'dumbbells',
    setup: pose({
      head: [118, 72], neck: [128, 82],
      shoulderL: [134, 88], shoulderR: [140, 90],
      elbowL: [158, 92], elbowR: [164, 94],
      wristL: [156, 122], wristR: [162, 124],
      hipL: [172, 112], hipR: [178, 112],
      kneeL: [168, 138], kneeR: [174, 138],
      ankleL: [170, 164], ankleR: [176, 164]
    }),
    stretch: pose({
      head: [118, 72], neck: [128, 82],
      shoulderL: [134, 88], shoulderR: [140, 90],
      elbowL: [158, 92], elbowR: [164, 94],
      wristL: [148, 124], wristR: [154, 126],
      hipL: [172, 112], hipR: [178, 112],
      kneeL: [168, 138], kneeR: [174, 138],
      ankleL: [170, 164], ankleR: [176, 164]
    }),
    lockout: pose({
      head: [118, 72], neck: [128, 82],
      shoulderL: [134, 88], shoulderR: [140, 90],
      elbowL: [158, 92], elbowR: [164, 94],
      wristL: [194, 90], wristR: [200, 92],
      hipL: [172, 112], hipR: [178, 112],
      kneeL: [168, 138], kneeR: [174, 138],
      ankleL: [170, 164], ankleR: [176, 164]
    })
  },
  'dumbbell-skullcrusher': buildBenchPressAnim({ angleDeg: 0, gripHalfWidth: 16, elbowFlare: 8, prop: 'dumbbells' }),
  'cable-tricep-pushdown': {
    view: 'side-standing-cable',
    prop: 'cable_high_rope',
    setup: pose({
      head: [176, 46], neck: [174, 60],
      shoulderL: [170, 68], shoulderR: [176, 70],
      elbowL: [164, 96], elbowR: [170, 98],
      wristL: [138, 88], wristR: [144, 90],
      hipL: [178, 112], hipR: [184, 112],
      kneeL: [174, 138], kneeR: [180, 138],
      ankleL: [172, 164], ankleR: [178, 164]
    }),
    stretch: pose({
      head: [176, 46], neck: [174, 60],
      shoulderL: [170, 68], shoulderR: [176, 70],
      elbowL: [164, 96], elbowR: [170, 98],
      wristL: [142, 74], wristR: [148, 76],
      hipL: [178, 112], hipR: [184, 112],
      kneeL: [174, 138], kneeR: [180, 138],
      ankleL: [172, 164], ankleR: [178, 164]
    }),
    lockout: pose({
      head: [176, 46], neck: [174, 60],
      shoulderL: [170, 68], shoulderR: [176, 70],
      elbowL: [164, 96], elbowR: [170, 98],
      wristL: [158, 128], wristR: [164, 130],
      hipL: [178, 112], hipR: [184, 112],
      kneeL: [174, 138], kneeR: [180, 138],
      ankleL: [172, 164], ankleR: [178, 164]
    })
  },
  'cable-overhead-tricep-ext': buildOverheadPressAnim({ prop: 'cable_overhead_rope', seated: false, wideGrip: 12 }),
  'machine-tricep-dip': buildOverheadPressAnim({ prop: 'machine_dip', seated: true, wideGrip: 24 }),
  'diamond-pushups': buildPushupAnim({ handSpread: 7, elbowOut: 8, mode: 'front-angle' }),
  'dips-tricep-bench': buildBenchPressAnim({ angleDeg: 35, gripHalfWidth: 16, elbowFlare: 6, prop: 'bench_dip' }),

  // 8. FOREARMS & GRIP
  'barbell-wrist-curl': buildCurlAnim({ prop: 'barbell', preacher: true }),
  'barbell-reverse-curl': {
    view: 'front-standing',
    prop: 'barbell',
    gripType: 'pronated',
    setup: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [142, 68], shoulderR: [178, 68],
      elbowL: [136, 94], elbowR: [184, 94],
      wristL: [134, 122], wristR: [186, 122],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [150, 138], kneeR: [170, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    }),
    stretch: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [142, 68], shoulderR: [178, 68],
      elbowL: [136, 96], elbowR: [184, 96],
      wristL: [132, 126], wristR: [188, 126],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [150, 138], kneeR: [170, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    }),
    lockout: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [142, 68], shoulderR: [178, 68],
      elbowL: [134, 92], elbowR: [186, 92],
      wristL: [136, 66], wristR: [184, 66],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [150, 138], kneeR: [170, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    })
  },
  'barbell-farmers-hold': buildHingeAnim({ hingeDepth: 4, kneeBend: 4, prop: 'barbell' }),
  'dumbbell-farmers-walk': buildSquatAnim({ depthY: 6, stanceHalfWidth: 16, prop: 'dumbbells_carry', splitStance: true, unilateral: true }),
  'dumbbell-wrist-curl': buildCurlAnim({ prop: 'single_dumbbell', preacher: true }),
  'cable-rope-hammer-curl': buildCurlAnim({ prop: 'cable_low_rope' }),
  'cable-wrist-curl': {
    view: 'side-bench',
    prop: 'cable_low_bar',
    setup: pose({
      head: [174, 58], neck: [174, 72],
      shoulderL: [170, 80], shoulderR: [176, 82],
      elbowL: [146, 118], elbowR: [152, 120],
      wristL: [116, 122], wristR: [120, 124],
      hipL: [174, 122], hipR: [180, 122],
      kneeL: [142, 124], kneeR: [148, 124],
      ankleL: [144, 164], ankleR: [150, 164]
    }),
    stretch: pose({
      head: [174, 58], neck: [174, 72],
      shoulderL: [170, 80], shoulderR: [176, 82],
      elbowL: [146, 118], elbowR: [152, 120],
      wristL: [114, 134], wristR: [118, 136],
      hipL: [174, 122], hipR: [180, 122],
      kneeL: [142, 124], kneeR: [148, 124],
      ankleL: [144, 164], ankleR: [150, 164]
    }),
    lockout: pose({
      head: [174, 58], neck: [174, 72],
      shoulderL: [170, 80], shoulderR: [176, 82],
      elbowL: [146, 118], elbowR: [152, 120],
      wristL: [116, 104], wristR: [120, 106],
      hipL: [174, 122], hipR: [180, 122],
      kneeL: [142, 124], kneeR: [148, 124],
      ankleL: [144, 164], ankleR: [150, 164]
    })
  },
  'dead-hang': buildPullupAnim({ gripHalfWidth: 26 }),
  'fingertip-plank-hold': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [82, 92], neck: [94, 102],
      shoulderL: [104, 104], shoulderR: [110, 106],
      elbowL: [102, 132], elbowR: [108, 134],
      wristL: [102, 158], wristR: [108, 158],
      hipL: [166, 126], hipR: [170, 126],
      kneeL: [198, 144], kneeR: [202, 144],
      ankleL: [232, 158], ankleR: [236, 158]
    }),
    stretch: pose({
      head: [82, 94], neck: [94, 104],
      shoulderL: [104, 106], shoulderR: [110, 108],
      elbowL: [102, 134], elbowR: [108, 136],
      wristL: [102, 156], wristR: [108, 156],
      hipL: [166, 128], hipR: [170, 128],
      kneeL: [198, 145], kneeR: [202, 145],
      ankleL: [232, 158], ankleR: [236, 158]
    }),
    lockout: pose({
      head: [82, 90], neck: [94, 100],
      shoulderL: [104, 102], shoulderR: [110, 104],
      elbowL: [102, 130], elbowR: [108, 132],
      wristL: [102, 156], wristR: [108, 156],
      hipL: [166, 124], hipR: [170, 124],
      kneeL: [198, 142], kneeR: [202, 142],
      ankleL: [232, 158], ankleR: [236, 158]
    })
  },

  // 9. ABDOMINALS & CORE
  'plank-classic': buildCoreFloorAnim({ variant: 'plank' }),
  'hollow-body-hold': buildCoreFloorAnim({ variant: 'hollow' }),
  'lying-leg-raise-bw': buildCoreFloorAnim({ variant: 'leg_raise' }),
  'dragon-flag-negative': buildCoreFloorAnim({ variant: 'leg_raise', prop: 'flat_bench' }),
  'mountain-climbers': buildCoreFloorAnim({ variant: 'climber' }),
  'hanging-leg-raise': {
    view: 'side-hanging',
    prop: 'pullup_bar',
    setup: pose({
      head: [152, 58], neck: [150, 70],
      shoulderL: [148, 76], shoulderR: [152, 78],
      elbowL: [150, 56], elbowR: [154, 56],
      wristL: [152, 34], wristR: [156, 34],
      hipL: [148, 114], hipR: [152, 114],
      kneeL: [148, 140], kneeR: [152, 140],
      ankleL: [148, 164], ankleR: [152, 164]
    }),
    stretch: pose({
      head: [152, 58], neck: [150, 70],
      shoulderL: [148, 76], shoulderR: [152, 78],
      elbowL: [150, 56], elbowR: [154, 56],
      wristL: [152, 34], wristR: [156, 34],
      hipL: [148, 114], hipR: [152, 114],
      kneeL: [146, 142], kneeR: [150, 142],
      ankleL: [144, 166], ankleR: [148, 166]
    }),
    lockout: pose({
      head: [148, 58], neck: [146, 70],
      shoulderL: [144, 76], shoulderR: [148, 78],
      elbowL: [148, 56], elbowR: [152, 56],
      wristL: [152, 34], wristR: [156, 34],
      hipL: [148, 112], hipR: [152, 112],
      kneeL: [176, 102], kneeR: [180, 102],
      ankleL: [204, 92], ankleR: [208, 92]
    })
  },
  'toes-to-bar-strict': {
    view: 'side-hanging',
    prop: 'pullup_bar',
    setup: pose({
      head: [152, 58], neck: [150, 70],
      shoulderL: [148, 76], shoulderR: [152, 78],
      elbowL: [150, 56], elbowR: [154, 56],
      wristL: [152, 34], wristR: [156, 34],
      hipL: [148, 114], hipR: [152, 114],
      kneeL: [148, 140], kneeR: [152, 140],
      ankleL: [148, 164], ankleR: [152, 164]
    }),
    stretch: pose({
      head: [152, 58], neck: [150, 70],
      shoulderL: [148, 76], shoulderR: [152, 78],
      elbowL: [150, 56], elbowR: [154, 56],
      wristL: [152, 34], wristR: [156, 34],
      hipL: [148, 114], hipR: [152, 114],
      kneeL: [146, 142], kneeR: [150, 142],
      ankleL: [144, 166], ankleR: [148, 166]
    }),
    lockout: pose({
      head: [142, 62], neck: [140, 74],
      shoulderL: [138, 80], shoulderR: [142, 82],
      elbowL: [146, 56], elbowR: [150, 56],
      wristL: [152, 34], wristR: [156, 34],
      hipL: [136, 108], hipR: [140, 108],
      kneeL: [148, 70], kneeR: [152, 70],
      ankleL: [154, 38], ankleR: [158, 38]
    })
  },
  'cable-crunch': buildRowAnim({ prop: 'cable_high_rope', seated: true }),
  'barbell-ab-rollout': {
    view: 'side-floor',
    prop: 'barbell_wheel',
    setup: pose({
      head: [132, 86], neck: [138, 98],
      shoulderL: [144, 102], shoulderR: [148, 104],
      elbowL: [144, 130], elbowR: [148, 132],
      wristL: [144, 156], wristR: [148, 156],
      hipL: [176, 114], hipR: [180, 114],
      kneeL: [192, 158], kneeR: [196, 158],
      ankleL: [224, 158], ankleR: [228, 158]
    }),
    stretch: pose({
      head: [96, 124], neck: [108, 130],
      shoulderL: [116, 134], shoulderR: [120, 136],
      elbowL: [94, 144], elbowR: [98, 146],
      wristL: [74, 156], wristR: [78, 156],
      hipL: [158, 144], hipR: [162, 144],
      kneeL: [192, 158], kneeR: [196, 158],
      ankleL: [224, 158], ankleR: [228, 158]
    }),
    lockout: pose({
      head: [134, 84], neck: [140, 96],
      shoulderL: [146, 100], shoulderR: [150, 102],
      elbowL: [144, 128], elbowR: [148, 130],
      wristL: [142, 156], wristR: [146, 156],
      hipL: [176, 112], hipR: [180, 112],
      kneeL: [192, 158], kneeR: [196, 158],
      ankleL: [224, 158], ankleR: [228, 158]
    })
  },
  'dumbbell-weighted-crunch': buildCoreFloorAnim({ variant: 'hollow', prop: 'single_dumbbell' }),
  'machine-ab-crunch': buildRowAnim({ prop: 'machine_crunch', seated: true }),

  // 10. OBLIQUES
  'bicycle-crunches': buildCoreFloorAnim({ variant: 'bicycle' }),
  'side-plank-rotation-bw': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [94, 98], neck: [106, 106],
      shoulderL: [114, 116], shoulderR: [114, 102],
      elbowL: [114, 148], elbowR: [114, 74],
      wristL: [98, 156], wristR: [114, 46],
      hipL: [168, 126], hipR: [168, 118],
      kneeL: [198, 142], kneeR: [198, 136],
      ankleL: [228, 158], ankleR: [228, 152]
    }),
    stretch: pose({
      head: [96, 104], neck: [108, 112],
      shoulderL: [114, 118], shoulderR: [122, 110],
      elbowL: [114, 148], elbowR: [144, 128],
      wristL: [98, 156], wristR: [166, 140],
      hipL: [168, 126], hipR: [168, 120],
      kneeL: [198, 142], kneeR: [198, 136],
      ankleL: [228, 158], ankleR: [228, 152]
    }),
    lockout: pose({
      head: [94, 96], neck: [106, 104],
      shoulderL: [114, 116], shoulderR: [114, 100],
      elbowL: [114, 148], elbowR: [112, 70],
      wristL: [98, 156], wristR: [110, 40],
      hipL: [168, 124], hipR: [168, 116],
      kneeL: [198, 141], kneeR: [198, 135],
      ankleL: [228, 158], ankleR: [228, 152]
    })
  },
  'windshield-wipers-bar': buildPullupAnim({ gripHalfWidth: 28 }),
  'dumbbell-russian-twist': buildCoreFloorAnim({ variant: 'bicycle', prop: 'single_dumbbell' }),
  'dumbbell-suitcase-carry': buildSquatAnim({ depthY: 4, stanceHalfWidth: 16, prop: 'single_dumbbell_side', splitStance: true, unilateral: true }),
  'cable-woodchopper': {
    view: 'front-standing',
    prop: 'cable_high',
    setup: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [144, 66], shoulderR: [176, 66],
      elbowL: [132, 64], elbowR: [146, 64],
      wristL: [112, 54], wristR: [118, 56],
      hipL: [148, 110], hipR: [172, 110],
      kneeL: [142, 138], kneeR: [178, 138],
      ankleL: [138, 164], ankleR: [182, 164]
    }),
    stretch: pose({
      head: [154, 44], neck: [154, 58],
      shoulderL: [138, 66], shoulderR: [170, 66],
      elbowL: [122, 58], elbowR: [136, 58],
      wristL: [98, 44], wristR: [104, 46],
      hipL: [148, 110], hipR: [172, 110],
      kneeL: [142, 138], kneeR: [178, 138],
      ankleL: [138, 164], ankleR: [182, 164]
    }),
    lockout: pose({
      head: [166, 46], neck: [166, 60],
      shoulderL: [150, 68], shoulderR: [182, 68],
      elbowL: [178, 92], elbowR: [192, 92],
      wristL: [204, 116], wristR: [210, 118],
      hipL: [148, 110], hipR: [172, 110],
      kneeL: [142, 138], kneeR: [178, 138],
      ankleL: [138, 164], ankleR: [182, 164]
    })
  },
  'cable-pallof-press': buildRowAnim({ prop: 'cable_mid', seated: false, torsoAngle: 8 }),
  'barbell-landmine-rotation': buildOverheadPressAnim({ prop: 'tbar', wideGrip: 14 }),
  'machine-torso-rotation': {
    view: 'front-seated',
    prop: 'machine_torso',
    setup: pose({
      head: [160, 52], neck: [160, 66],
      shoulderL: [142, 74], shoulderR: [178, 74],
      elbowL: [136, 94], elbowR: [184, 94],
      wristL: [148, 86], wristR: [172, 86],
      hipL: [150, 120], hipR: [170, 120],
      kneeL: [144, 138], kneeR: [176, 138],
      ankleL: [144, 164], ankleR: [176, 164]
    }),
    stretch: pose({
      head: [160, 52], neck: [160, 66],
      shoulderL: [134, 74], shoulderR: [166, 74],
      elbowL: [126, 94], elbowR: [168, 94],
      wristL: [132, 86], wristR: [154, 86],
      hipL: [150, 120], hipR: [170, 120],
      kneeL: [144, 138], kneeR: [176, 138],
      ankleL: [144, 164], ankleR: [176, 164]
    }),
    lockout: pose({
      head: [160, 52], neck: [160, 66],
      shoulderL: [154, 74], shoulderR: [186, 74],
      elbowL: [152, 94], elbowR: [194, 94],
      wristL: [166, 86], wristR: [188, 86],
      hipL: [150, 120], hipR: [170, 120],
      kneeL: [144, 138], kneeR: [176, 138],
      ankleL: [144, 164], ankleR: [176, 164]
    })
  },

  // 11. LOWER BACK
  'barbell-good-morning': buildHingeAnim({ hingeDepth: 34, kneeBend: 8, prop: 'barbell_back' }),
  'barbell-rack-pull': buildHingeAnim({ hingeDepth: 20, kneeBend: 12, prop: 'barbell' }),
  'dumbbell-good-morning': buildHingeAnim({ hingeDepth: 32, kneeBend: 10, prop: 'single_dumbbell' }),
  'dumbbell-renegade-row': buildPushupAnim({ handSpread: 18, elbowOut: 8, alternating: true, mode: 'front-angle' }),
  'machine-back-extension': buildHingeAnim({ hingeDepth: 36, kneeBend: 10, prop: 'machine_back_ext' }),
  'cable-seated-good-morning': {
    view: 'side-seated-cable',
    prop: 'cable_low',
    setup: pose({
      head: [176, 56], neck: [178, 70],
      shoulderL: [176, 78], shoulderR: [182, 80],
      elbowL: [164, 94], elbowR: [168, 96],
      wristL: [170, 82], wristR: [174, 84],
      hipL: [184, 120], hipR: [190, 120],
      kneeL: [148, 124], kneeR: [152, 126],
      ankleL: [118, 146], ankleR: [122, 148]
    }),
    stretch: pose({
      head: [130, 88], neck: [142, 96],
      shoulderL: [148, 100], shoulderR: [154, 102],
      elbowL: [142, 114], elbowR: [146, 116],
      wristL: [142, 102], wristR: [146, 104],
      hipL: [184, 120], hipR: [190, 120],
      kneeL: [148, 124], kneeR: [152, 126],
      ankleL: [118, 146], ankleR: [122, 148]
    }),
    lockout: pose({
      head: [182, 54], neck: [182, 68],
      shoulderL: [180, 76], shoulderR: [186, 78],
      elbowL: [168, 92], elbowR: [172, 94],
      wristL: [174, 80], wristR: [178, 82],
      hipL: [184, 120], hipR: [190, 120],
      kneeL: [148, 124], kneeR: [152, 126],
      ankleL: [118, 146], ankleR: [122, 148]
    })
  },
  'superman-back-extension': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [114, 146], neck: [128, 152],
      shoulderL: [136, 152], shoulderR: [140, 154],
      elbowL: [104, 152], elbowR: [108, 154],
      wristL: [74, 152], wristR: [78, 154],
      hipL: [180, 156], hipR: [184, 156],
      kneeL: [212, 156], kneeR: [216, 156],
      ankleL: [244, 156], ankleR: [248, 156]
    }),
    stretch: pose({
      head: [114, 148], neck: [128, 154],
      shoulderL: [136, 154], shoulderR: [140, 156],
      elbowL: [104, 156], elbowR: [108, 158],
      wristL: [74, 156], wristR: [78, 158],
      hipL: [180, 156], hipR: [184, 156],
      kneeL: [212, 156], kneeR: [216, 156],
      ankleL: [244, 156], ankleR: [248, 156]
    }),
    lockout: pose({
      head: [110, 124], neck: [124, 134],
      shoulderL: [132, 138], shoulderR: [136, 140],
      elbowL: [102, 124], elbowR: [106, 126],
      wristL: [72, 112], wristR: [76, 114],
      hipL: [180, 156], hipR: [184, 156],
      kneeL: [212, 146], kneeR: [216, 146],
      ankleL: [244, 132], ankleR: [248, 132]
    })
  },
  'bird-dog-hold': {
    view: 'side-floor',
    prop: 'floor_mat',
    isAlternating: true,
    setup: pose({
      head: [100, 108], neck: [112, 116],
      shoulderL: [120, 118], shoulderR: [124, 120],
      elbowL: [120, 138], elbowR: [124, 140],
      wristL: [120, 158], wristR: [124, 158],
      hipL: [176, 118], hipR: [180, 120],
      kneeL: [176, 158], kneeR: [180, 158],
      ankleL: [204, 158], ankleR: [208, 158]
    }),
    stretch: pose({
      head: [100, 108], neck: [112, 116],
      shoulderL: [120, 118], shoulderR: [124, 120],
      elbowL: [92, 116], elbowR: [124, 140],
      wristL: [66, 114], wristR: [124, 158],
      hipL: [176, 118], hipR: [180, 120],
      kneeL: [176, 158], kneeR: [210, 118],
      ankleL: [204, 158], ankleR: [242, 116]
    }),
    lockout: pose({
      head: [100, 108], neck: [112, 116],
      shoulderL: [120, 118], shoulderR: [124, 120],
      elbowL: [120, 138], elbowR: [92, 116],
      wristL: [120, 158], wristR: [66, 114],
      hipL: [176, 118], hipR: [180, 120],
      kneeL: [210, 118], kneeR: [180, 158],
      ankleL: [242, 116], ankleR: [208, 158]
    })
  },
  'reverse-hyper-bw': buildHingeAnim({ hingeDepth: 28, kneeBend: 8, prop: 'flat_bench', supineBridge: true }),

  // 12. GLUTES
  'hip-thrust': buildHingeAnim({ prop: 'barbell_bench', supineBridge: true }),
  'barbell-sumo-deadlift': buildSquatAnim({ depthY: 30, stanceHalfWidth: 34, prop: 'barbell' }),
  'dumbbell-hip-thrust': buildHingeAnim({ prop: 'dumbbells_bench', supineBridge: true }),
  'dumbbell-step-up': {
    view: 'side-box',
    prop: 'dumbbells_box',
    setup: pose({
      head: [148, 52], neck: [148, 66],
      shoulderL: [142, 74], shoulderR: [154, 74],
      elbowL: [138, 98], elbowR: [158, 98],
      wristL: [136, 120], wristR: [160, 120],
      hipL: [146, 112], hipR: [154, 112],
      kneeL: [174, 116], kneeR: [144, 138],
      ankleL: [178, 138], ankleR: [138, 164]
    }),
    stretch: pose({
      head: [150, 56], neck: [150, 70],
      shoulderL: [144, 78], shoulderR: [156, 78],
      elbowL: [140, 102], elbowR: [160, 102],
      wristL: [138, 124], wristR: [162, 124],
      hipL: [148, 116], hipR: [156, 116],
      kneeL: [178, 116], kneeR: [144, 140],
      ankleL: [178, 138], ankleR: [136, 164]
    }),
    lockout: pose({
      head: [176, 26], neck: [176, 40],
      shoulderL: [170, 48], shoulderR: [182, 48],
      elbowL: [166, 72], elbowR: [186, 72],
      wristL: [164, 94], wristR: [188, 94],
      hipL: [174, 84], hipR: [182, 84],
      kneeL: [176, 112], kneeR: [190, 110],
      ankleL: [178, 138], ankleR: [188, 136]
    })
  },
  'cable-pull-through': buildHingeAnim({ hingeDepth: 36, kneeBend: 12, prop: 'cable_low' }),
  'cable-glute-kickback': {
    view: 'side-standing-cable',
    prop: 'cable_low',
    setup: pose({
      head: [146, 52], neck: [144, 66],
      shoulderL: [138, 72], shoulderR: [144, 74],
      elbowL: [118, 76], elbowR: [122, 78],
      wristL: [96, 80], wristR: [100, 82],
      hipL: [152, 110], hipR: [158, 110],
      kneeL: [150, 138], kneeR: [156, 138],
      ankleL: [150, 164], ankleR: [156, 164]
    }),
    stretch: pose({
      head: [146, 52], neck: [144, 66],
      shoulderL: [138, 72], shoulderR: [144, 74],
      elbowL: [118, 76], elbowR: [122, 78],
      wristL: [96, 80], wristR: [100, 82],
      hipL: [152, 110], hipR: [158, 110],
      kneeL: [150, 138], kneeR: [146, 138],
      ankleL: [150, 164], ankleR: [142, 162]
    }),
    lockout: pose({
      head: [142, 54], neck: [142, 68],
      shoulderL: [136, 74], shoulderR: [142, 76],
      elbowL: [116, 78], elbowR: [120, 80],
      wristL: [96, 80], wristR: [100, 82],
      hipL: [152, 110], hipR: [158, 110],
      kneeL: [150, 138], kneeR: [192, 114],
      ankleL: [150, 164], ankleR: [226, 108]
    })
  },
  'machine-glute-kickback': buildHingeAnim({ prop: 'machine_glute', singleLeg: true }),
  'glute-bridges': buildHingeAnim({ prop: 'floor_mat', supineBridge: true }),
  'single-leg-glute-bridge-bw': buildHingeAnim({ prop: 'floor_mat', supineBridge: true, singleLeg: true }),
  'donkey-kicks-bw': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [100, 108], neck: [112, 116],
      shoulderL: [120, 118], shoulderR: [124, 120],
      elbowL: [120, 138], elbowR: [124, 140],
      wristL: [120, 158], wristR: [124, 158],
      hipL: [176, 118], hipR: [180, 120],
      kneeL: [176, 158], kneeR: [180, 158],
      ankleL: [204, 158], ankleR: [208, 158]
    }),
    stretch: pose({
      head: [100, 108], neck: [112, 116],
      shoulderL: [120, 118], shoulderR: [124, 120],
      elbowL: [120, 138], elbowR: [124, 140],
      wristL: [120, 158], wristR: [124, 158],
      hipL: [176, 118], hipR: [180, 120],
      kneeL: [176, 158], kneeR: [164, 142],
      ankleL: [204, 158], ankleR: [188, 150]
    }),
    lockout: pose({
      head: [100, 108], neck: [112, 116],
      shoulderL: [120, 118], shoulderR: [124, 120],
      elbowL: [120, 138], elbowR: [124, 140],
      wristL: [120, 158], wristR: [124, 158],
      hipL: [176, 118], hipR: [180, 120],
      kneeL: [176, 158], kneeR: [212, 108],
      ankleL: [204, 158], ankleR: [206, 76]
    })
  },

  // 13. QUADRICEPS
  'barbell-back-squat': buildSquatAnim({ depthY: 42, stanceHalfWidth: 20, prop: 'barbell' }),
  'barbell-front-squat': buildSquatAnim({ depthY: 44, stanceHalfWidth: 18, prop: 'barbell_front' }),
  'barbell-box-squat': buildSquatAnim({ depthY: 36, stanceHalfWidth: 22, prop: 'barbell' }),
  'barbell-split-squat': buildSquatAnim({ depthY: 36, prop: 'barbell', splitStance: true, unilateral: true }),
  'dumbbell-goblet-squat': buildSquatAnim({ depthY: 42, stanceHalfWidth: 20, prop: 'single_dumbbell' }),
  'dumbbell-walking-lunges': buildSquatAnim({ depthY: 36, prop: 'dumbbells', splitStance: true, unilateral: true }),
  'dumbbell-bulgarian-split-squat': buildSquatAnim({ depthY: 38, prop: 'dumbbells_bench', splitStance: true, unilateral: true }),
  'leg-press': {
    view: 'side-leg-press',
    prop: 'leg_press_sled',
    setup: pose({
      head: [84, 108], neck: [94, 118],
      shoulderL: [100, 124], shoulderR: [106, 126],
      elbowL: [112, 138], elbowR: [116, 140],
      wristL: [122, 150], wristR: [126, 152],
      hipL: [130, 148], hipR: [134, 148],
      kneeL: [176, 106], kneeR: [182, 108],
      ankleL: [216, 70], ankleR: [222, 72]
    }),
    stretch: pose({
      head: [84, 108], neck: [94, 118],
      shoulderL: [100, 124], shoulderR: [106, 126],
      elbowL: [112, 138], elbowR: [116, 140],
      wristL: [122, 150], wristR: [126, 152],
      hipL: [130, 148], hipR: [134, 148],
      kneeL: [148, 104], kneeR: [154, 106],
      ankleL: [186, 92], ankleR: [192, 94]
    }),
    lockout: pose({
      head: [84, 108], neck: [94, 118],
      shoulderL: [100, 124], shoulderR: [106, 126],
      elbowL: [112, 138], elbowR: [116, 140],
      wristL: [122, 150], wristR: [126, 152],
      hipL: [130, 148], hipR: [134, 148],
      kneeL: [182, 102], kneeR: [188, 104],
      ankleL: [224, 62], ankleR: [230, 64]
    })
  },
  'machine-hack-squat': buildSquatAnim({ depthY: 42, stanceHalfWidth: 18, prop: 'machine_hack' }),
  'machine-leg-extension': {
    view: 'side-seated-machine',
    prop: 'machine_leg_ext',
    setup: pose({
      head: [114, 58], neck: [118, 72],
      shoulderL: [120, 80], shoulderR: [126, 82],
      elbowL: [124, 104], elbowR: [130, 106],
      wristL: [136, 122], wristR: [140, 124],
      hipL: [126, 120], hipR: [132, 120],
      kneeL: [172, 120], kneeR: [178, 120],
      ankleL: [174, 156], ankleR: [180, 156]
    }),
    stretch: pose({
      head: [114, 58], neck: [118, 72],
      shoulderL: [120, 80], shoulderR: [126, 82],
      elbowL: [124, 104], elbowR: [130, 106],
      wristL: [136, 122], wristR: [140, 124],
      hipL: [126, 120], hipR: [132, 120],
      kneeL: [172, 120], kneeR: [178, 120],
      ankleL: [164, 160], ankleR: [170, 160]
    }),
    lockout: pose({
      head: [114, 58], neck: [118, 72],
      shoulderL: [120, 80], shoulderR: [126, 82],
      elbowL: [124, 104], elbowR: [130, 106],
      wristL: [136, 122], wristR: [140, 124],
      hipL: [126, 120], hipR: [132, 120],
      kneeL: [172, 120], kneeR: [178, 120],
      ankleL: [216, 120], ankleR: [222, 120]
    })
  },
  'cable-goblet-squat': buildSquatAnim({ depthY: 40, stanceHalfWidth: 20, prop: 'cable_low' }),
  'air-squats': buildSquatAnim({ depthY: 40, stanceHalfWidth: 18, prop: 'none' }),
  'bulgarian-split-squat-bw': buildSquatAnim({ depthY: 36, prop: 'bench_bw', splitStance: true, unilateral: false }),
  'pistol-squat-bw': buildSquatAnim({ pistol: true, prop: 'none' }),

  // 14. HAMSTRINGS
  'barbell-deadlift': buildHingeAnim({ hingeDepth: 36, kneeBend: 22, prop: 'barbell' }),
  'romanian-deadlift': buildHingeAnim({ hingeDepth: 36, kneeBend: 6, prop: 'barbell' }),
  'barbell-stiff-leg-deadlift': buildHingeAnim({ hingeDepth: 30, kneeBend: 6, prop: 'barbell' }),
  'dumbbell-rdl': buildHingeAnim({ hingeDepth: 36, kneeBend: 8, prop: 'dumbbells' }),
  'dumbbell-single-leg-rdl': buildHingeAnim({ prop: 'dumbbells', singleLeg: true }),
  'lying-leg-curl': {
    view: 'side-prone-machine',
    prop: 'machine_leg_curl',
    setup: pose({
      head: [86, 114], neck: [100, 120],
      shoulderL: [110, 122], shoulderR: [114, 124],
      elbowL: [102, 140], elbowR: [106, 142],
      wristL: [94, 152], wristR: [98, 154],
      hipL: [152, 124], hipR: [156, 124],
      kneeL: [188, 124], kneeR: [192, 124],
      ankleL: [228, 124], ankleR: [232, 124]
    }),
    stretch: pose({
      head: [86, 114], neck: [100, 120],
      shoulderL: [110, 122], shoulderR: [114, 124],
      elbowL: [102, 140], elbowR: [106, 142],
      wristL: [94, 152], wristR: [98, 154],
      hipL: [152, 124], hipR: [156, 124],
      kneeL: [188, 124], kneeR: [192, 124],
      ankleL: [230, 128], ankleR: [234, 128]
    }),
    lockout: pose({
      head: [86, 114], neck: [100, 120],
      shoulderL: [110, 122], shoulderR: [114, 124],
      elbowL: [102, 140], elbowR: [106, 142],
      wristL: [94, 152], wristR: [98, 154],
      hipL: [152, 124], hipR: [156, 124],
      kneeL: [188, 124], kneeR: [192, 124],
      ankleL: [164, 92], ankleR: [168, 92]
    })
  },
  'seated-leg-curl-machine': {
    view: 'side-seated-machine',
    prop: 'machine_leg_curl',
    setup: pose({
      head: [114, 58], neck: [118, 72],
      shoulderL: [120, 80], shoulderR: [126, 82],
      elbowL: [124, 104], elbowR: [130, 106],
      wristL: [136, 122], wristR: [140, 124],
      hipL: [126, 120], hipR: [132, 120],
      kneeL: [172, 120], kneeR: [178, 120],
      ankleL: [212, 122], ankleR: [218, 122]
    }),
    stretch: pose({
      head: [114, 58], neck: [118, 72],
      shoulderL: [120, 80], shoulderR: [126, 82],
      elbowL: [124, 104], elbowR: [130, 106],
      wristL: [136, 122], wristR: [140, 124],
      hipL: [126, 120], hipR: [132, 120],
      kneeL: [172, 120], kneeR: [178, 120],
      ankleL: [216, 120], ankleR: [222, 120]
    }),
    lockout: pose({
      head: [114, 58], neck: [118, 72],
      shoulderL: [120, 80], shoulderR: [126, 82],
      elbowL: [124, 104], elbowR: [130, 106],
      wristL: [136, 122], wristR: [140, 124],
      hipL: [126, 120], hipR: [132, 120],
      kneeL: [172, 120], kneeR: [178, 120],
      ankleL: [152, 158], ankleR: [158, 158]
    })
  },
  'cable-single-leg-curl': {
    view: 'side-standing-cable',
    prop: 'cable_low',
    setup: pose({
      head: [146, 52], neck: [144, 66],
      shoulderL: [138, 72], shoulderR: [144, 74],
      elbowL: [118, 76], elbowR: [122, 78],
      wristL: [96, 80], wristR: [100, 82],
      hipL: [152, 110], hipR: [158, 110],
      kneeL: [150, 138], kneeR: [158, 138],
      ankleL: [150, 164], ankleR: [158, 164]
    }),
    stretch: pose({
      head: [146, 52], neck: [144, 66],
      shoulderL: [138, 72], shoulderR: [144, 74],
      elbowL: [118, 76], elbowR: [122, 78],
      wristL: [96, 80], wristR: [100, 82],
      hipL: [152, 110], hipR: [158, 110],
      kneeL: [150, 138], kneeR: [156, 138],
      ankleL: [150, 164], ankleR: [154, 164]
    }),
    lockout: pose({
      head: [146, 52], neck: [144, 66],
      shoulderL: [138, 72], shoulderR: [144, 74],
      elbowL: [118, 76], elbowR: [122, 78],
      wristL: [96, 80], wristR: [100, 82],
      hipL: [152, 110], hipR: [158, 110],
      kneeL: [150, 138], kneeR: [160, 138],
      ankleL: [150, 164], ankleR: [192, 120]
    })
  },
  'sliding-hamstring-curl': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [78, 146], neck: [94, 152],
      shoulderL: [104, 152], shoulderR: [108, 154],
      elbowL: [118, 156], elbowR: [124, 156],
      wristL: [136, 158], wristR: [142, 158],
      hipL: [152, 128], hipR: [156, 128],
      kneeL: [194, 126], kneeR: [198, 126],
      ankleL: [206, 162], ankleR: [212, 162]
    }),
    stretch: pose({
      head: [78, 146], neck: [94, 152],
      shoulderL: [104, 152], shoulderR: [108, 154],
      elbowL: [118, 156], elbowR: [124, 156],
      wristL: [136, 158], wristR: [142, 158],
      hipL: [152, 138], hipR: [156, 138],
      kneeL: [204, 148], kneeR: [208, 148],
      ankleL: [256, 160], ankleR: [260, 160]
    }),
    lockout: pose({
      head: [78, 146], neck: [94, 152],
      shoulderL: [104, 152], shoulderR: [108, 154],
      elbowL: [118, 156], elbowR: [124, 156],
      wristL: [136, 158], wristR: [142, 158],
      hipL: [154, 120], hipR: [158, 120],
      kneeL: [192, 118], kneeR: [196, 118],
      ankleL: [202, 162], ankleR: [208, 162]
    })
  },
  'nordic-hamstring-eccentric': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [138, 52], neck: [138, 66],
      shoulderL: [134, 72], shoulderR: [142, 72],
      elbowL: [134, 94], elbowR: [142, 94],
      wristL: [128, 112], wristR: [136, 112],
      hipL: [136, 110], hipR: [140, 110],
      kneeL: [138, 158], kneeR: [142, 158],
      ankleL: [192, 158], ankleR: [196, 158]
    }),
    stretch: pose({
      head: [78, 114], neck: [90, 120],
      shoulderL: [96, 124], shoulderR: [100, 126],
      elbowL: [86, 144], elbowR: [90, 146],
      wristL: [76, 158], wristR: [80, 160],
      hipL: [116, 140], hipR: [120, 140],
      kneeL: [138, 158], kneeR: [142, 158],
      ankleL: [192, 158], ankleR: [196, 158]
    }),
    lockout: pose({
      head: [138, 52], neck: [138, 66],
      shoulderL: [134, 72], shoulderR: [142, 72],
      elbowL: [134, 94], elbowR: [142, 94],
      wristL: [128, 112], wristR: [136, 112],
      hipL: [136, 110], hipR: [140, 110],
      kneeL: [138, 158], kneeR: [142, 158],
      ankleL: [192, 158], ankleR: [196, 158]
    })
  },
  'single-leg-rdl-bw': buildHingeAnim({ prop: 'none', singleLeg: true }),

  // 15. CALVES
  'barbell-standing-calf-raise': buildSquatAnim({ depthY: -10, stanceHalfWidth: 12, prop: 'barbell' }),
  'dumbbell-single-leg-calf-raise': buildSquatAnim({ depthY: -10, stanceHalfWidth: 10, prop: 'single_dumbbell_side' }),
  'dumbbell-seated-calf-raise': buildOverheadPressAnim({ prop: 'dumbbells_low', seated: true, wideGrip: 14 }),
  'machine-standing-calf-raise': buildSquatAnim({ depthY: -12, stanceHalfWidth: 12, prop: 'machine_calf' }),
  'machine-seated-calf-raise': buildOverheadPressAnim({ prop: 'machine_calf', seated: true, wideGrip: 14 }),
  'leg-press-calf-raise': buildSquatAnim({ depthY: -8, stanceHalfWidth: 12, prop: 'leg_press_sled' }),
  'cable-standing-calf-raise': buildSquatAnim({ depthY: -10, stanceHalfWidth: 12, prop: 'cable_low' }),
  'standing-calf-raise': buildSquatAnim({ depthY: -10, stanceHalfWidth: 10, prop: 'none' }),
  'bent-knee-calf-raise-bw': buildSquatAnim({ depthY: 22, stanceHalfWidth: 14, prop: 'wall_mat' }),

  // 16. CONDITIONING & CARDIO
  'jumping-jacks': {
    view: 'front-standing',
    prop: 'none',
    setup: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [144, 66], shoulderR: [176, 66],
      elbowL: [140, 94], elbowR: [180, 94],
      wristL: [138, 120], wristR: [182, 120],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [152, 138], kneeR: [168, 138],
      ankleL: [152, 164], ankleR: [168, 164]
    }),
    stretch: pose({
      head: [160, 34], neck: [160, 48],
      shoulderL: [144, 56], shoulderR: [176, 56],
      elbowL: [136, 36], elbowR: [184, 36],
      wristL: [150, 18], wristR: [170, 18],
      hipL: [150, 102], hipR: [170, 102],
      kneeL: [136, 132], kneeR: [184, 132],
      ankleL: [122, 158], ankleR: [198, 158]
    }),
    lockout: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [144, 66], shoulderR: [176, 66],
      elbowL: [140, 94], elbowR: [180, 94],
      wristL: [138, 120], wristR: [182, 120],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [152, 138], kneeR: [168, 138],
      ankleL: [152, 164], ankleR: [168, 164]
    })
  },
  'burpees': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [156, 44], neck: [156, 58],
      shoulderL: [150, 66], shoulderR: [162, 66],
      elbowL: [146, 92], elbowR: [166, 92],
      wristL: [144, 114], wristR: [168, 114],
      hipL: [152, 108], hipR: [160, 108],
      kneeL: [152, 138], kneeR: [160, 138],
      ankleL: [152, 164], ankleR: [160, 164]
    }),
    stretch: pose({
      head: [82, 104], neck: [94, 112],
      shoulderL: [104, 114], shoulderR: [110, 116],
      elbowL: [102, 138], elbowR: [108, 140],
      wristL: [102, 160], wristR: [108, 160],
      hipL: [164, 132], hipR: [168, 134],
      kneeL: [196, 146], kneeR: [200, 148],
      ankleL: [228, 160], ankleR: [232, 160]
    }),
    lockout: pose({
      head: [156, 26], neck: [156, 40],
      shoulderL: [150, 48], shoulderR: [162, 48],
      elbowL: [144, 28], elbowR: [168, 28],
      wristL: [148, 12], wristR: [164, 12],
      hipL: [152, 90], hipR: [160, 90],
      kneeL: [152, 118], kneeR: [160, 118],
      ankleL: [152, 144], ankleR: [160, 144]
    })
  },
  'high-knees-sprint': {
    view: 'side-standing',
    prop: 'none',
    isAlternating: true,
    setup: pose({
      head: [158, 42], neck: [158, 56],
      shoulderL: [152, 64], shoulderR: [164, 64],
      elbowL: [142, 84], elbowR: [174, 84],
      wristL: [160, 82], wristR: [184, 78],
      hipL: [154, 106], hipR: [162, 106],
      kneeL: [182, 102], kneeR: [154, 136],
      ankleL: [180, 130], ankleR: [152, 164]
    }),
    stretch: pose({
      head: [158, 40], neck: [158, 54],
      shoulderL: [152, 62], shoulderR: [164, 62],
      elbowL: [142, 82], elbowR: [174, 82],
      wristL: [162, 74], wristR: [186, 86],
      hipL: [154, 104], hipR: [162, 104],
      kneeL: [188, 96], kneeR: [154, 134],
      ankleL: [184, 124], ankleR: [152, 162]
    }),
    lockout: pose({
      head: [158, 40], neck: [158, 54],
      shoulderL: [152, 62], shoulderR: [164, 62],
      elbowL: [142, 82], elbowR: [174, 82],
      wristL: [134, 86], wristR: [178, 72],
      hipL: [154, 104], hipR: [162, 104],
      kneeL: [154, 134], kneeR: [188, 96],
      ankleL: [152, 162], ankleR: [184, 124]
    })
  },
  'skater-hops-bw': buildSquatAnim({ depthY: 22, prop: 'none', splitStance: true, unilateral: true }),
  'jump-squats-bw': buildSquatAnim({ depthY: 36, stanceHalfWidth: 20, prop: 'none' }),
  'sprawl-tuck-jump': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [156, 44], neck: [156, 58],
      shoulderL: [150, 66], shoulderR: [162, 66],
      elbowL: [146, 92], elbowR: [166, 92],
      wristL: [144, 114], wristR: [168, 114],
      hipL: [152, 108], hipR: [160, 108],
      kneeL: [152, 138], kneeR: [160, 138],
      ankleL: [152, 164], ankleR: [160, 164]
    }),
    stretch: pose({
      head: [82, 104], neck: [94, 112],
      shoulderL: [104, 114], shoulderR: [110, 116],
      elbowL: [102, 138], elbowR: [108, 140],
      wristL: [102, 160], wristR: [108, 160],
      hipL: [164, 132], hipR: [168, 134],
      kneeL: [196, 146], kneeR: [200, 148],
      ankleL: [228, 160], ankleR: [232, 160]
    }),
    lockout: pose({
      head: [156, 30], neck: [156, 44],
      shoulderL: [150, 52], shoulderR: [162, 52],
      elbowL: [138, 68], elbowR: [174, 68],
      wristL: [166, 86], wristR: [174, 86],
      hipL: [152, 92], hipR: [160, 92],
      kneeL: [178, 86], kneeR: [184, 88],
      ankleL: [162, 114], ankleR: [168, 116]
    })
  },
  'dumbbell-thruster': buildOverheadPressAnim({ prop: 'dumbbells', seated: false, wideGrip: 22 }),
  'dumbbell-swing': buildHingeAnim({ hingeDepth: 30, kneeBend: 14, prop: 'single_dumbbell' }),
  'barbell-thruster': buildOverheadPressAnim({ prop: 'barbell', seated: false, wideGrip: 24 }),
  'inchworm-walkout': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [176, 86], neck: [178, 96],
      shoulderL: [182, 100], shoulderR: [186, 102],
      elbowL: [194, 126], elbowR: [198, 128],
      wristL: [204, 156], wristR: [208, 156],
      hipL: [198, 86], hipR: [202, 86],
      kneeL: [212, 124], kneeR: [216, 124],
      ankleL: [222, 160], ankleR: [226, 160]
    }),
    stretch: pose({
      head: [76, 106], neck: [88, 114],
      shoulderL: [98, 116], shoulderR: [104, 118],
      elbowL: [86, 138], elbowR: [92, 140],
      wristL: [74, 158], wristR: [80, 158],
      hipL: [162, 132], hipR: [166, 132],
      kneeL: [194, 146], kneeR: [198, 146],
      ankleL: [224, 160], ankleR: [228, 160]
    }),
    lockout: pose({
      head: [184, 46], neck: [184, 60],
      shoulderL: [180, 68], shoulderR: [188, 68],
      elbowL: [176, 94], elbowR: [192, 94],
      wristL: [174, 118], wristR: [194, 118],
      hipL: [182, 110], hipR: [190, 110],
      kneeL: [198, 136], kneeR: [204, 136],
      ankleL: [222, 160], ankleR: [226, 160]
    })
  },

  // 17. EXPANDED BODYWEIGHT, INTERMEDIATE BICEPS & ADVANCED COVERAGE
  'incline-wall-pushup': {
    view: 'side-elevated-bench',
    prop: 'wall_mat',
    handSpread: 20,
    elbowAngleDeg: 40,
    setup: pose({
      head: [130, 56], neck: [136, 68],
      shoulderL: [142, 74], shoulderR: [146, 76],
      elbowL: [116, 80], elbowR: [120, 82],
      wristL: [92, 84], wristR: [96, 86],
      hipL: [164, 118], hipR: [168, 120],
      kneeL: [182, 142], kneeR: [186, 144],
      ankleL: [202, 164], ankleR: [206, 164]
    }),
    stretch: pose({
      head: [108, 62], neck: [116, 74],
      shoulderL: [122, 80], shoulderR: [126, 82],
      elbowL: [126, 102], elbowR: [130, 104],
      wristL: [92, 84], wristR: [96, 86],
      hipL: [152, 122], hipR: [156, 124],
      kneeL: [176, 144], kneeR: [180, 146],
      ankleL: [202, 164], ankleR: [206, 164]
    }),
    lockout: pose({
      head: [134, 54], neck: [140, 66],
      shoulderL: [146, 72], shoulderR: [150, 74],
      elbowL: [118, 78], elbowR: [122, 80],
      wristL: [92, 84], wristR: [96, 86],
      hipL: [168, 116], hipR: [172, 118],
      kneeL: [184, 140], kneeR: [188, 142],
      ankleL: [202, 164], ankleR: [206, 164]
    })
  },
  'scapular-wall-pushup': buildPushupAnim({ handSpread: 24, elbowOut: 6, footElev: 0, mode: 'front-angle' }),
  'towel-floor-lat-pulldown': {
    view: 'side-floor',
    prop: 'towel',
    setup: pose({
      head: [114, 140], neck: [128, 146],
      shoulderL: [136, 148], shoulderR: [140, 150],
      elbowL: [98, 144], elbowR: [102, 146],
      wristL: [68, 142], wristR: [72, 144],
      hipL: [182, 156], hipR: [186, 156],
      kneeL: [212, 156], kneeR: [216, 156],
      ankleL: [244, 156], ankleR: [248, 156]
    }),
    stretch: pose({
      head: [114, 142], neck: [128, 148],
      shoulderL: [136, 150], shoulderR: [140, 152],
      elbowL: [94, 142], elbowR: [98, 144],
      wristL: [62, 140], wristR: [66, 142],
      hipL: [182, 156], hipR: [186, 156],
      kneeL: [212, 156], kneeR: [216, 156],
      ankleL: [244, 156], ankleR: [248, 156]
    }),
    lockout: pose({
      head: [110, 126], neck: [124, 134],
      shoulderL: [132, 136], shoulderR: [136, 138],
      elbowL: [152, 126], elbowR: [156, 128],
      wristL: [130, 118], wristR: [134, 120],
      hipL: [182, 156], hipR: [186, 156],
      kneeL: [212, 156], kneeR: [216, 156],
      ankleL: [244, 156], ankleR: [248, 156]
    })
  },
  'prone-snow-angel-pull': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [112, 142], neck: [126, 148],
      shoulderL: [136, 150], shoulderR: [140, 152],
      elbowL: [106, 146], elbowR: [110, 148],
      wristL: [78, 144], wristR: [82, 146],
      hipL: [182, 156], hipR: [186, 156],
      kneeL: [214, 156], kneeR: [218, 156],
      ankleL: [246, 156], ankleR: [250, 156]
    }),
    stretch: pose({
      head: [112, 144], neck: [126, 150],
      shoulderL: [136, 152], shoulderR: [140, 154],
      elbowL: [104, 140], elbowR: [108, 142],
      wristL: [74, 134], wristR: [78, 136],
      hipL: [182, 156], hipR: [186, 156],
      kneeL: [214, 156], kneeR: [218, 156],
      ankleL: [246, 156], ankleR: [250, 156]
    }),
    lockout: pose({
      head: [108, 128], neck: [122, 136],
      shoulderL: [132, 138], shoulderR: [136, 140],
      elbowL: [158, 136], elbowR: [162, 138],
      wristL: [184, 138], wristR: [188, 140],
      hipL: [182, 156], hipR: [186, 156],
      kneeL: [214, 154], kneeR: [218, 154],
      ankleL: [246, 152], ankleR: [250, 152]
    })
  },
  'isometric-towel-row-bw': buildRowAnim({ prop: 'towel', seated: false, torsoAngle: 32 }),
  'reverse-lunge-bw': {
    view: 'side-standing',
    prop: 'none',
    isUnilateral: true,
    setup: pose({
      head: [158, 42], neck: [158, 56],
      shoulderL: [154, 66], shoulderR: [162, 66],
      elbowL: [150, 92], elbowR: [166, 92],
      wristL: [154, 114], wristR: [168, 114],
      hipL: [156, 108], hipR: [162, 108],
      kneeL: [156, 136], kneeR: [162, 136],
      ankleL: [156, 164], ankleR: [162, 164]
    }),
    stretch: pose({
      head: [154, 64], neck: [154, 78],
      shoulderL: [150, 88], shoulderR: [158, 88],
      elbowL: [144, 110], elbowR: [166, 110],
      wristL: [148, 124], wristR: [170, 124],
      hipL: [156, 128], hipR: [162, 128],
      kneeL: [122, 128], kneeR: [184, 152],
      ankleL: [122, 164], ankleR: [204, 160]
    }),
    lockout: pose({
      head: [158, 40], neck: [158, 54],
      shoulderL: [154, 64], shoulderR: [162, 64],
      elbowL: [150, 90], elbowR: [166, 90],
      wristL: [154, 112], wristR: [168, 112],
      hipL: [156, 106], hipR: [162, 106],
      kneeL: [156, 135], kneeR: [162, 135],
      ankleL: [156, 164], ankleR: [162, 164]
    })
  },
  'split-squat-bw': {
    view: 'side-standing',
    prop: 'none',
    setup: pose({
      head: [156, 46], neck: [156, 60],
      shoulderL: [152, 70], shoulderR: [160, 70],
      elbowL: [146, 94], elbowR: [166, 94],
      wristL: [152, 114], wristR: [170, 114],
      hipL: [154, 112], hipR: [160, 112],
      kneeL: [128, 138], kneeR: [182, 140],
      ankleL: [124, 164], ankleR: [196, 162]
    }),
    stretch: pose({
      head: [156, 70], neck: [156, 84],
      shoulderL: [152, 92], shoulderR: [160, 92],
      elbowL: [146, 116], elbowR: [166, 116],
      wristL: [154, 128], wristR: [172, 128],
      hipL: [154, 134], hipR: [160, 134],
      kneeL: [124, 132], kneeR: [182, 156],
      ankleL: [124, 164], ankleR: [198, 162]
    }),
    lockout: pose({
      head: [156, 44], neck: [156, 58],
      shoulderL: [152, 68], shoulderR: [160, 68],
      elbowL: [146, 92], elbowR: [166, 92],
      wristL: [152, 112], wristR: [170, 112],
      hipL: [154, 110], hipR: [160, 110],
      kneeL: [128, 136], kneeR: [182, 138],
      ankleL: [124, 164], ankleR: [196, 162]
    })
  },
  'cossack-squat-bw': buildSquatAnim({ depthY: 42, stanceHalfWidth: 38, prop: 'none' }),
  'hindu-dive-bomber-pushup': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [120, 110], neck: [130, 102],
      shoulderL: [134, 108], shoulderR: [138, 110],
      elbowL: [118, 134], elbowR: [122, 136],
      wristL: [104, 160], wristR: [110, 160],
      hipL: [162, 74], hipR: [166, 76],
      kneeL: [194, 118], kneeR: [198, 120],
      ankleL: [226, 160], ankleR: [230, 160]
    }),
    stretch: pose({
      head: [82, 136], neck: [96, 142],
      shoulderL: [104, 144], shoulderR: [108, 146],
      elbowL: [88, 150], elbowR: [94, 152],
      wristL: [104, 160], wristR: [110, 160],
      hipL: [162, 146], hipR: [166, 148],
      kneeL: [194, 154], kneeR: [198, 154],
      ankleL: [226, 160], ankleR: [230, 160]
    }),
    lockout: pose({
      head: [86, 78], neck: [98, 92],
      shoulderL: [104, 100], shoulderR: [108, 102],
      elbowL: [104, 130], elbowR: [108, 132],
      wristL: [104, 160], wristR: [110, 160],
      hipL: [162, 136], hipR: [166, 138],
      kneeL: [194, 148], kneeR: [198, 150],
      ankleL: [226, 160], ankleR: [230, 160]
    })
  },
  'barbell-drag-curl': {
    view: 'side-standing',
    prop: 'barbell',
    setup: pose({
      head: [152, 44], neck: [152, 58],
      shoulderL: [150, 68], shoulderR: [154, 68],
      elbowL: [148, 96], elbowR: [152, 96],
      wristL: [162, 122], wristR: [166, 122],
      hipL: [150, 110], hipR: [156, 110],
      kneeL: [148, 138], kneeR: [154, 138],
      ankleL: [146, 164], ankleR: [152, 164]
    }),
    stretch: pose({
      head: [152, 44], neck: [152, 58],
      shoulderL: [150, 68], shoulderR: [154, 68],
      elbowL: [146, 98], elbowR: [150, 98],
      wristL: [164, 126], wristR: [168, 126],
      hipL: [150, 110], hipR: [156, 110],
      kneeL: [148, 138], kneeR: [154, 138],
      ankleL: [146, 164], ankleR: [152, 164]
    }),
    lockout: pose({
      head: [152, 44], neck: [152, 58],
      shoulderL: [150, 68], shoulderR: [154, 68],
      elbowL: [128, 86], elbowR: [132, 86],
      wristL: [160, 88], wristR: [164, 88],
      hipL: [150, 110], hipR: [156, 110],
      kneeL: [148, 138], kneeR: [154, 138],
      ankleL: [146, 164], ankleR: [152, 164]
    })
  },
  'dumbbell-spider-curl': {
    view: 'side-bench',
    prop: 'dumbbells_bench',
    benchAngle: 35,
    setup: pose({
      head: [194, 62], neck: [182, 72],
      shoulderL: [176, 78], shoulderR: [180, 80],
      elbowL: [182, 106], elbowR: [186, 108],
      wristL: [188, 132], wristR: [192, 134],
      hipL: [138, 116], hipR: [142, 116],
      kneeL: [120, 142], kneeR: [126, 142],
      ankleL: [108, 164], ankleR: [114, 164]
    }),
    stretch: pose({
      head: [194, 62], neck: [182, 72],
      shoulderL: [176, 78], shoulderR: [180, 80],
      elbowL: [182, 108], elbowR: [186, 110],
      wristL: [186, 138], wristR: [190, 140],
      hipL: [138, 116], hipR: [142, 116],
      kneeL: [120, 142], kneeR: [126, 142],
      ankleL: [108, 164], ankleR: [114, 164]
    }),
    lockout: pose({
      head: [194, 62], neck: [182, 72],
      shoulderL: [176, 78], shoulderR: [180, 80],
      elbowL: [182, 104], elbowR: [186, 106],
      wristL: [204, 82], wristR: [208, 84],
      hipL: [138, 116], hipR: [142, 116],
      kneeL: [120, 142], kneeR: [126, 142],
      ankleL: [108, 164], ankleR: [114, 164]
    })
  },
  'cable-high-pulley-curl': {
    view: 'front-standing',
    prop: 'cable_fly',
    setup: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [142, 66], shoulderR: [178, 66],
      elbowL: [114, 66], elbowR: [206, 66],
      wristL: [88, 62], wristR: [232, 62],
      hipL: [150, 110], hipR: [170, 110],
      kneeL: [148, 138], kneeR: [172, 138],
      ankleL: [146, 164], ankleR: [174, 164]
    }),
    stretch: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [142, 66], shoulderR: [178, 66],
      elbowL: [112, 66], elbowR: [208, 66],
      wristL: [84, 64], wristR: [236, 64],
      hipL: [150, 110], hipR: [170, 110],
      kneeL: [148, 138], kneeR: [172, 138],
      ankleL: [146, 164], ankleR: [174, 164]
    }),
    lockout: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [142, 66], shoulderR: [178, 66],
      elbowL: [114, 64], elbowR: [206, 64],
      wristL: [132, 46], wristR: [188, 46],
      hipL: [150, 110], hipR: [170, 110],
      kneeL: [148, 138], kneeR: [172, 138],
      ankleL: [146, 164], ankleR: [174, 164]
    })
  },
  'dumbbell-seal-row': buildRowAnim({ prop: 'dumbbells_bench', seated: false, torsoAngle: 4 }),
  'dumbbell-push-press': buildOverheadPressAnim({ prop: 'dumbbells', seated: false, wideGrip: 26 }),
  'machine-plate-loaded-chest-press': {
    view: 'side-machine',
    prop: 'machine_chest',
    setup: pose({
      head: [132, 54], neck: [132, 68],
      shoulderL: [130, 76], shoulderR: [134, 78],
      elbowL: [122, 92], elbowR: [126, 94],
      wristL: [148, 84], wristR: [152, 86],
      hipL: [134, 118], hipR: [140, 118],
      kneeL: [168, 126], kneeR: [172, 126],
      ankleL: [170, 162], ankleR: [174, 162]
    }),
    stretch: pose({
      head: [132, 54], neck: [132, 68],
      shoulderL: [130, 76], shoulderR: [134, 78],
      elbowL: [112, 94], elbowR: [116, 96],
      wristL: [138, 86], wristR: [142, 88],
      hipL: [134, 118], hipR: [140, 118],
      kneeL: [168, 126], kneeR: [172, 126],
      ankleL: [170, 162], ankleR: [174, 162]
    }),
    lockout: pose({
      head: [132, 54], neck: [132, 68],
      shoulderL: [130, 76], shoulderR: [134, 78],
      elbowL: [158, 74], elbowR: [162, 76],
      wristL: [186, 70], wristR: [190, 72],
      hipL: [134, 118], hipR: [140, 118],
      kneeL: [168, 126], kneeR: [172, 126],
      ankleL: [170, 162], ankleR: [174, 162]
    })
  },
  'machine-plate-loaded-row': {
    view: 'side-machine',
    prop: 'machine_row',
    setup: pose({
      head: [174, 52], neck: [170, 66],
      shoulderL: [166, 76], shoulderR: [170, 78],
      elbowL: [140, 82], elbowR: [144, 84],
      wristL: [114, 82], wristR: [118, 84],
      hipL: [172, 118], hipR: [178, 118],
      kneeL: [142, 130], kneeR: [146, 130],
      ankleL: [142, 162], ankleR: [146, 162]
    }),
    stretch: pose({
      head: [170, 54], neck: [168, 68],
      shoulderL: [162, 78], shoulderR: [166, 80],
      elbowL: [134, 84], elbowR: [138, 86],
      wristL: [106, 84], wristR: [110, 86],
      hipL: [172, 118], hipR: [178, 118],
      kneeL: [142, 130], kneeR: [146, 130],
      ankleL: [142, 162], ankleR: [146, 162]
    }),
    lockout: pose({
      head: [176, 50], neck: [172, 64],
      shoulderL: [170, 74], shoulderR: [174, 76],
      elbowL: [194, 86], elbowR: [198, 88],
      wristL: [168, 88], wristR: [172, 90],
      hipL: [172, 118], hipR: [178, 118],
      kneeL: [142, 130], kneeR: [146, 130],
      ankleL: [142, 162], ankleR: [146, 162]
    })
  },
  'dumbbell-reverse-curl': {
    view: 'front-standing',
    prop: 'dumbbells',
    gripType: 'pronated',
    setup: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [142, 68], shoulderR: [178, 68],
      elbowL: [134, 94], elbowR: [186, 94],
      wristL: [132, 122], wristR: [188, 122],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [150, 138], kneeR: [170, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    }),
    stretch: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [142, 68], shoulderR: [178, 68],
      elbowL: [134, 96], elbowR: [186, 96],
      wristL: [130, 126], wristR: [190, 126],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [150, 138], kneeR: [170, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    }),
    lockout: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [142, 68], shoulderR: [178, 68],
      elbowL: [132, 92], elbowR: [188, 92],
      wristL: [136, 65], wristR: [184, 65],
      hipL: [152, 110], hipR: [168, 110],
      kneeL: [150, 138], kneeR: [170, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    })
  },
  'dumbbell-side-bend': {
    view: 'front-standing',
    prop: 'single_dumbbell_side',
    setup: pose({
      head: [160, 44], neck: [160, 58],
      shoulderL: [142, 68], shoulderR: [178, 68],
      elbowL: [136, 96], elbowR: [184, 92],
      wristL: [134, 124], wristR: [182, 72],
      hipL: [150, 110], hipR: [170, 110],
      kneeL: [148, 138], kneeR: [172, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    }),
    stretch: pose({
      head: [146, 50], neck: [150, 64],
      shoulderL: [134, 78], shoulderR: [172, 68],
      elbowL: [128, 108], elbowR: [178, 86],
      wristL: [124, 138], wristR: [176, 68],
      hipL: [152, 110], hipR: [172, 110],
      kneeL: [148, 138], kneeR: [172, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    }),
    lockout: pose({
      head: [164, 44], neck: [162, 58],
      shoulderL: [144, 66], shoulderR: [180, 70],
      elbowL: [138, 94], elbowR: [186, 94],
      wristL: [136, 120], wristR: [184, 74],
      hipL: [150, 110], hipR: [170, 110],
      kneeL: [148, 138], kneeR: [172, 138],
      ankleL: [148, 164], ankleR: [172, 164]
    })
  },
  'dumbbell-explosive-calf-raise': {
    view: 'side-standing',
    prop: 'single_dumbbell_side',
    setup: pose({
      head: [154, 44], neck: [154, 58],
      shoulderL: [150, 68], shoulderR: [158, 68],
      elbowL: [148, 96], elbowR: [158, 96],
      wristL: [148, 122], wristR: [158, 122],
      hipL: [150, 110], hipR: [158, 110],
      kneeL: [150, 138], kneeR: [164, 138],
      ankleL: [148, 164], ankleR: [172, 152]
    }),
    stretch: pose({
      head: [154, 50], neck: [154, 64],
      shoulderL: [150, 74], shoulderR: [158, 74],
      elbowL: [148, 102], elbowR: [158, 102],
      wristL: [148, 128], wristR: [158, 128],
      hipL: [150, 116], hipR: [158, 116],
      kneeL: [150, 144], kneeR: [164, 142],
      ankleL: [148, 170], ankleR: [172, 156]
    }),
    lockout: pose({
      head: [154, 34], neck: [154, 48],
      shoulderL: [150, 58], shoulderR: [158, 58],
      elbowL: [148, 86], elbowR: [158, 86],
      wristL: [148, 112], wristR: [158, 112],
      hipL: [150, 100], hipR: [158, 100],
      kneeL: [150, 128], kneeR: [164, 130],
      ankleL: [148, 154], ankleR: [172, 144]
    })
  },
  'prone-cobra-bw': {
    view: 'side-floor',
    prop: 'floor_mat',
    setup: pose({
      head: [112, 146], neck: [126, 152],
      shoulderL: [136, 152], shoulderR: [140, 154],
      elbowL: [152, 152], elbowR: [156, 154],
      wristL: [172, 154], wristR: [176, 156],
      hipL: [182, 154], hipR: [186, 154],
      kneeL: [214, 156], kneeR: [218, 156],
      ankleL: [246, 158], ankleR: [250, 158]
    }),
    stretch: pose({
      head: [112, 148], neck: [126, 154],
      shoulderL: [136, 154], shoulderR: [140, 156],
      elbowL: [152, 154], elbowR: [156, 156],
      wristL: [172, 156], wristR: [176, 158],
      hipL: [182, 154], hipR: [186, 154],
      kneeL: [214, 156], kneeR: [218, 156],
      ankleL: [246, 158], ankleR: [250, 158]
    }),
    lockout: pose({
      head: [110, 126], neck: [124, 136],
      shoulderL: [134, 138], shoulderR: [138, 140],
      elbowL: [156, 134], elbowR: [160, 136],
      wristL: [178, 136], wristR: [182, 138],
      hipL: [182, 154], hipR: [186, 154],
      kneeL: [214, 156], kneeR: [218, 156],
      ankleL: [246, 158], ankleR: [250, 158]
    })
  }
};

/**
 * Returns complete animation configuration for any exercise object.
 * @param {object} exercise
 */
export function getExerciseAnimationSpec(exercise) {
  const id = typeof exercise === 'string' ? exercise : exercise?.id;
  const spec = EXERCISE_ANIMATION_SPECS[id] || EXERCISE_ANIMATION_SPECS['pushup-classic'];
  const tempoTiming = parseTempoTiming(exercise?.tempo || '3-1-1');
  return {
    id: id || 'custom',
    ...spec,
    tempoTiming
  };
}

/**
 * Interpolates two joint poses linearly with cubic ease-in-out.
 */
export function interpolatePose(poseA, poseB, rawT) {
  const t = Math.max(0, Math.min(1, rawT));
  const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const out = {};
  for (const key of Object.keys(poseA)) {
    const [ax, ay] = poseA[key];
    const [bx, by] = poseB[key] || poseA[key];
    out[key] = [
      Math.round((ax + (bx - ax) * ease) * 10) / 10,
      Math.round((ay + (by - ay) * ease) * 10) / 10
    ];
  }
  return out;
}

/**
 * Renders an SVG stick-figure pose + equipment prop + active muscle highlight
 * for a given skeletal joint state.
 * @param {object} currentPose - Joint coordinates
 * @param {object} spec - Animation spec from getExerciseAnimationSpec
 * @param {string} accentColor - Active hex color
 * @param {number} tensionAlpha - 0..1 muscle glow intensity
 * @param {object} [exercise]
 * @returns {string} SVG inner markup
 */
export function renderSkeletalFrameSvg(currentPose, spec, accentColor = '#a3e635', tensionAlpha = 0.65, exercise = null) {
  const p = currentPose;
  const prop = spec.prop || 'none';
  const view = spec.view || 'front-standing';

  const defs = `
    <defs>
      <filter id="skelGlow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="3.5" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <linearGradient id="stageGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#090a0d" />
        <stop offset="100%" stop-color="#141820" />
      </linearGradient>
    </defs>
  `;

  const backdrop = `
    <rect width="320" height="190" fill="url(#stageGrad)" rx="16" />
    <line x1="20" y1="166" x2="300" y2="166" stroke="#363c48" stroke-width="2" stroke-dasharray="6,4" opacity="0.55" />
    <line x1="160" y1="18" x2="160" y2="166" stroke="#222630" stroke-width="1" stroke-dasharray="4,4" opacity="0.4" />
  `;

  // Environment / fixture props (benches, racks, pull-up bars, mats, machines)
  let envPropMarkup = '';
  if (view.includes('bench') || prop.includes('bench')) {
    if (spec.benchAngle > 15) {
      envPropMarkup += `
        <line x1="94" y1="138" x2="160" y2="128" stroke="#334155" stroke-width="5" stroke-linecap="round" />
        <line x1="110" y1="90" x2="154" y2="128" stroke="#475569" stroke-width="7" stroke-linecap="round" />
        <line x1="120" y1="135" x2="120" y2="166" stroke="#1e293b" stroke-width="4" />
        <line x1="176" y1="132" x2="176" y2="166" stroke="#1e293b" stroke-width="4" />
      `;
    } else if (spec.benchAngle < -5) {
      envPropMarkup += `
        <line x1="94" y1="142" x2="184" y2="112" stroke="#475569" stroke-width="7" stroke-linecap="round" />
        <line x1="120" y1="136" x2="120" y2="166" stroke="#1e293b" stroke-width="4" />
        <line x1="184" y1="112" x2="184" y2="166" stroke="#1e293b" stroke-width="4" />
      `;
    } else {
      envPropMarkup += `
        <rect x="116" y="122" width="88" height="8" rx="3" fill="#1e293b" stroke="#334155" stroke-width="1.5" />
        <rect x="156" y="130" width="8" height="36" fill="#1e293b" />
      `;
    }
  }
  if (prop === 'pullup_bar' || view.includes('hanging')) {
    envPropMarkup += `
      <line x1="72" y1="34" x2="248" y2="34" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round" />
      <line x1="80" y1="34" x2="80" y2="90" stroke="#334155" stroke-width="4" />
      <line x1="240" y1="34" x2="240" y2="90" stroke="#334155" stroke-width="4" />
    `;
  }
  if (prop === 'dip_bars') {
    envPropMarkup += `
      <line x1="100" y1="98" x2="220" y2="98" stroke="#cbd5e1" stroke-width="4.5" stroke-linecap="round" />
      <line x1="115" y1="98" x2="115" y2="166" stroke="#334155" stroke-width="4.5" />
      <line x1="205" y1="98" x2="205" y2="166" stroke="#334155" stroke-width="4.5" />
    `;
  }
  if (prop.startsWith('cable')) {
    envPropMarkup += `
      <rect x="52" y="24" width="12" height="142" rx="3" fill="#1e293b" stroke="#334155" stroke-width="1.5" />
      <circle cx="58" cy="${prop.includes('low') ? 142 : prop.includes('mid') ? 96 : 36}" r="4.5" fill="${accentColor}" opacity="0.8" />
      <line x1="58" y1="${prop.includes('low') ? 142 : prop.includes('mid') ? 96 : 36}" x2="${p.wristL[0]}" y2="${p.wristL[1]}" stroke="#94a3b8" stroke-width="1.8" stroke-dasharray="3,2" />
    `;
    if (prop === 'cable_fly') {
      envPropMarkup += `
        <rect x="256" y="24" width="12" height="142" rx="3" fill="#1e293b" stroke="#334155" stroke-width="1.5" />
        <line x1="262" y1="36" x2="${p.wristR[0]}" y2="${p.wristR[1]}" stroke="#94a3b8" stroke-width="1.8" stroke-dasharray="3,2" />
      `;
    }
  }
  if (prop === 'leg_press_sled') {
    envPropMarkup += `
      <line x1="115" y1="158" x2="255" y2="48" stroke="#334155" stroke-width="5" stroke-linecap="round" />
      <line x1="${p.ankleL[0] + 6}" y1="${p.ankleL[1] - 18}" x2="${p.ankleL[0] + 6}" y2="${p.ankleL[1] + 18}" stroke="#cbd5e1" stroke-width="6" stroke-linecap="round" />
    `;
  }
  if (prop.startsWith('machine_')) {
    envPropMarkup += `
      <rect x="242" y="42" width="22" height="124" rx="4" fill="#0f172a" stroke="#334155" stroke-width="1.5" />
      <line x1="246" y1="68" x2="260" y2="68" stroke="${accentColor}" stroke-width="3" />
      <line x1="246" y1="78" x2="260" y2="78" stroke="#475569" stroke-width="3" />
      <line x1="246" y1="88" x2="260" y2="88" stroke="#475569" stroke-width="3" />
    `;
  }
  if (prop === 'dumbbells_box') {
    envPropMarkup += `<rect x="160" y="138" width="44" height="28" rx="3" fill="#1e293b" stroke="#475569" stroke-width="1.5" />`;
  }
  if (prop === 'decline_step') {
    envPropMarkup += `<rect x="210" y="126" width="44" height="40" rx="4" fill="#1e293b" stroke="#475569" stroke-width="1.5" />`;
  }

  // Hand-held implement props (attached directly to live wrist coordinates!)
  let handPropMarkup = '';
  const wxL = p.wristL[0];
  const wyL = p.wristL[1];
  const wxR = p.wristR[0];
  const wyR = p.wristR[1];

  if (prop === 'barbell_wheel') {
    handPropMarkup = `
      <g data-prop="barbell_wheel">
        <circle cx="${wxL.toFixed(1)}" cy="${wyL.toFixed(1)}" r="10" fill="#0f172a" stroke="${accentColor}" stroke-width="3" />
        <circle cx="${wxL.toFixed(1)}" cy="${wyL.toFixed(1)}" r="3.5" fill="#f8fafc" />
      </g>
    `;
  } else if (prop === 'barbell' || prop === 'barbell_front' || prop === 'barbell_back' || prop === 'barbell_low' || prop === 'barbell_floor' || prop === 'ez_bar' || prop === 'ez_bar_preacher') {
    const dx = wxR - wxL;
    const dy = wyR - wyL;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const ext = view.startsWith('side') ? 16 : 26;
    const bx1 = wxL - ux * ext;
    const by1 = wyL - uy * ext;
    const bx2 = wxR + ux * ext;
    const by2 = wyR + uy * ext;
    handPropMarkup = `
      <g data-prop="barbell">
        <line x1="${bx1.toFixed(1)}" y1="${by1.toFixed(1)}" x2="${bx2.toFixed(1)}" y2="${by2.toFixed(1)}" stroke="#f8fafc" stroke-width="3.5" stroke-linecap="round" filter="url(#skelGlow)" />
        <circle cx="${bx1.toFixed(1)}" cy="${by1.toFixed(1)}" r="8" fill="#0f172a" stroke="${accentColor}" stroke-width="2.5" />
        <circle cx="${bx2.toFixed(1)}" cy="${by2.toFixed(1)}" r="8" fill="#0f172a" stroke="${accentColor}" stroke-width="2.5" />
      </g>
    `;
  } else if (prop.startsWith('dumbbells')) {
    handPropMarkup = `
      <g data-prop="dumbbells">
        <rect x="${(wxL - 8).toFixed(1)}" y="${(wyL - 4).toFixed(1)}" width="16" height="8" rx="2" fill="${accentColor}" stroke="#f8fafc" stroke-width="1.2" />
        <rect x="${(wxR - 8).toFixed(1)}" y="${(wyR - 4).toFixed(1)}" width="16" height="8" rx="2" fill="${accentColor}" stroke="#f8fafc" stroke-width="1.2" />
      </g>
    `;
  } else if (prop.startsWith('single_dumbbell')) {
    handPropMarkup = `
      <g data-prop="single_dumbbell">
        <rect x="${(wxL - 9).toFixed(1)}" y="${(wyL - 5).toFixed(1)}" width="18" height="10" rx="2.5" fill="${accentColor}" stroke="#f8fafc" stroke-width="1.3" />
      </g>
    `;
  } else if (prop === 'towel') {
    handPropMarkup = `<line x1="${wxL}" y1="${wyL}" x2="${wxR}" y2="${wyR}" stroke="${accentColor}" stroke-width="3" stroke-dasharray="2,2" />`;
  }

  // Primary muscle glow zone
  const midTorso = [(p.neck[0] + (p.hipL[0] + p.hipR[0]) / 2) / 2, (p.neck[1] + (p.hipL[1] + p.hipR[1]) / 2) / 2];
  const primary = exercise?.primaryMuscles?.[0] || '';
  let glowTarget = midTorso;
  if (primary === 'biceps') glowTarget = [(p.shoulderL[0] + p.elbowL[0]) / 2, (p.shoulderL[1] + p.elbowL[1]) / 2];
  else if (primary === 'triceps') glowTarget = [(p.shoulderR[0] + p.elbowR[0]) / 2, (p.shoulderR[1] + p.elbowR[1]) / 2];
  else if (primary === 'shoulders') glowTarget = p.shoulderL;
  else if (primary === 'quadriceps') glowTarget = [(p.hipL[0] + p.kneeL[0]) / 2, (p.hipL[1] + p.kneeL[1]) / 2];
  else if (primary === 'hamstrings') glowTarget = [(p.hipR[0] + p.kneeR[0]) / 2, (p.hipR[1] + p.kneeR[1]) / 2];
  else if (primary === 'glutes') glowTarget = p.hipL;
  else if (primary === 'calves') glowTarget = [(p.kneeL[0] + p.ankleL[0]) / 2, (p.kneeL[1] + p.ankleL[1]) / 2];
  else if (primary === 'forearms') glowTarget = [(p.elbowL[0] + p.wristL[0]) / 2, (p.elbowL[1] + p.wristL[1]) / 2];

  const hipMid = [(p.hipL[0] + p.hipR[0]) / 2, (p.hipL[1] + p.hipR[1]) / 2];
  const shMid = [(p.shoulderL[0] + p.shoulderR[0]) / 2, (p.shoulderL[1] + p.shoulderR[1]) / 2];

  // Visual cue markers (hand width span indicator on pushups / grip width)
  let markerMarkup = '';
  if (spec.handSpread) {
    markerMarkup = `
      <line x1="${p.wristL[0]}" y1="164" x2="${p.wristR[0]}" y2="164" stroke="${accentColor}" stroke-width="1.5" opacity="0.7" />
      <text x="160" y="177" text-anchor="middle" fill="#94a3b8" font-size="8.5" font-family="monospace">
        Hand Span: ${spec.handSpread * 2}px · Elbow Track: ${spec.elbowAngleDeg || 45}°
      </text>
    `;
  }

  return `
    ${defs}
    ${backdrop}
    ${envPropMarkup}

    <!-- Target Muscle Tension Aura -->
    <circle cx="${glowTarget[0]}" cy="${glowTarget[1]}" r="${12 + tensionAlpha * 8}" fill="${accentColor}" opacity="${(0.18 + tensionAlpha * 0.32).toFixed(2)}" filter="url(#skelGlow)" />

    <!-- Legs -->
    <polyline points="${p.hipL[0]},${p.hipL[1]} ${p.kneeL[0]},${p.kneeL[1]} ${p.ankleL[0]},${p.ankleL[1]}" stroke="#64748b" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    <polyline points="${p.hipR[0]},${p.hipR[1]} ${p.kneeR[0]},${p.kneeR[1]} ${p.ankleR[0]},${p.ankleR[1]}" stroke="#94a3b8" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round" />

    <!-- Spine / Torso & Shoulder Girdle -->
    <line x1="${shMid[0]}" y1="${shMid[1]}" x2="${hipMid[0]}" y2="${hipMid[1]}" stroke="#cbd5e1" stroke-width="6" stroke-linecap="round" />
    <line x1="${p.shoulderL[0]}" y1="${p.shoulderL[1]}" x2="${p.shoulderR[0]}" y2="${p.shoulderR[1]}" stroke="#94a3b8" stroke-width="4" stroke-linecap="round" />
    <line x1="${p.hipL[0]}" y1="${p.hipL[1]}" x2="${p.hipR[0]}" y2="${p.hipR[1]}" stroke="#64748b" stroke-width="4" stroke-linecap="round" />

    <!-- Arms (Primary Articulation Accent) -->
    <polyline points="${p.shoulderL[0]},${p.shoulderL[1]} ${p.elbowL[0]},${p.elbowL[1]} ${p.wristL[0]},${p.wristL[1]}" stroke="${accentColor}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    <polyline points="${p.shoulderR[0]},${p.shoulderR[1]} ${p.elbowR[0]},${p.elbowR[1]} ${p.wristR[0]},${p.wristR[1]}" stroke="${accentColor}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" />

    <!-- Head & Neck -->
    <line x1="${p.neck[0]}" y1="${p.neck[1]}" x2="${p.head[0]}" y2="${p.head[1]}" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
    <circle cx="${p.head[0]}" cy="${p.head[1]}" r="8.5" fill="#0f172a" stroke="#e2e8f0" stroke-width="2.2" />

    <!-- Joint Nodes -->
    <circle cx="${p.elbowL[0]}" cy="${p.elbowL[1]}" r="2.8" fill="#f8fafc" />
    <circle cx="${p.elbowR[0]}" cy="${p.elbowR[1]}" r="2.8" fill="#f8fafc" />
    <circle cx="${p.kneeL[0]}" cy="${p.kneeL[1]}" r="2.8" fill="#94a3b8" />
    <circle cx="${p.kneeR[0]}" cy="${p.kneeR[1]}" r="2.8" fill="#cbd5e1" />

    ${handPropMarkup}
    ${markerMarkup}
  `;
}
