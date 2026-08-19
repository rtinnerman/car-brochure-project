import { IMAGE_PROCESSING_VERSION } from './imageProcessingVersion';

const DEFAULT_BORDER_CROP_ROW_THRESHOLD = 0.35;
const DEFAULT_BORDER_CROP_COL_THRESHOLD = 0.60;
const DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO = 0.035;
const DEFAULT_BORDER_CROP_MIN_CONTENT_AREA_RATIO = 0.001;
const DEFAULT_DIRECTIONAL_CROP_LINE_THRESHOLD = 0.62;
const DEFAULT_DIRECTIONAL_CROP_COLOR_DISTANCE = 82;
const DEFAULT_MAX_DIMENSION = 1500;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;
const EBAY_PROCESSING_MAX_DIMENSION = 1280;
const EBAY_LISTING_LONGEST_SIDE = 500;
const EBAY_PROCESSING_MAX_BYTES = 480 * 1024;
const EBAY_EARLY_MAX_BYTES = 900 * 1024;
export { IMAGE_PROCESSING_VERSION };

const defaultIsRedPixel = (r, g, b) =>
  // Bright red (original)
  (r > 155 && g < 95 && b < 95 && r > g * 1.8) ||
  // Dark / shadowed red — lower absolute floor but red must strongly dominate both channels
  (r > 80 && g < 75 && b < 75 && r > g * 2.2 && r > b * 2.2);
const redBackgroundToleranceProfiles = {
  default: (r, g, b) => (
    defaultIsRedPixel(r, g, b)
    || (r > 120 && g < 115 && b < 115 && r > g * 1.35 && r > b * 1.35)
  ),
  borderCrop: (r, g, b) => (
    defaultIsRedPixel(r, g, b)
    || (r > 105 && g < 125 && b < 125 && r > g * 1.18 && r > b * 1.18)
    || (r > 65 && g < 95 && b < 105 && r > g * 1.12 && r > b * 1.12)
    || (r > 45 && g < 70 && b < 85 && r > g * 1.08 && r > b * 1.08)
  ),
};

const IMAGE_PROCESSING_RECORD_LIMIT = 200;
const IMAGE_PROCESSING_RECORD_STORAGE_KEY = 'expwaste.imageProcessing.selectionRecords';
const imageProcessingSelectionRecords = [];

const getPerformanceNow = () => (
  typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now()
);

const persistSelectionRecords = () => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      IMAGE_PROCESSING_RECORD_STORAGE_KEY,
      JSON.stringify(imageProcessingSelectionRecords.slice(-IMAGE_PROCESSING_RECORD_LIMIT)),
    );
  } catch {
    // Telemetry should never block image processing.
  }
};

export const getImageProcessingSelectionRecords = () => [...imageProcessingSelectionRecords];

export const clearImageProcessingSelectionRecords = () => {
  imageProcessingSelectionRecords.length = 0;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(IMAGE_PROCESSING_RECORD_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
};

const recordImageProcessingSelection = (record, options = {}) => {
  const fullRecord = {
    imageProcessingVersion: options.imageProcessingVersion ?? IMAGE_PROCESSING_VERSION,
    recordedAt: new Date().toISOString(),
    ...record,
  };
  imageProcessingSelectionRecords.push(fullRecord);
  while (imageProcessingSelectionRecords.length > IMAGE_PROCESSING_RECORD_LIMIT) {
    imageProcessingSelectionRecords.shift();
  }
  persistSelectionRecords();

  if (typeof options.onSelectionRecord === 'function') {
    try {
      options.onSelectionRecord(fullRecord);
    } catch {
      // External observers are optional.
    }
  }

  if (options.logSelectionRecords ?? true) {
    console.debug('[imageProcessing:selection]', fullRecord);
  }

  return fullRecord;
};

const summarizeCandidate = candidate => ({
  id: candidate.id,
  name: candidate.name,
  library: candidate.library,
  method: candidate.method,
  degrees: candidate.degrees,
  score: Number(candidate.score ?? 0),
  durationMs: Math.round(candidate.durationMs ?? 0),
  areaRatio: candidate.areaRatio,
  metrics: candidate.metrics
    ? {
        width: candidate.metrics.width,
        height: candidate.metrics.height,
        aspect: candidate.metrics.aspect,
        edgeRedRatio: candidate.metrics.edgeRedRatio,
        cornerRedRatio: candidate.metrics.cornerRedRatio,
        edgeWarmRatio: candidate.metrics.edgeWarmRatio,
        cornerWarmRatio: candidate.metrics.cornerWarmRatio,
      }
    : undefined,
  marginProfile: candidate.marginProfile
    ? {
        top: Number(candidate.marginProfile.top?.toFixed?.(4) ?? candidate.marginProfile.top ?? 0),
        right: Number(candidate.marginProfile.right?.toFixed?.(4) ?? candidate.marginProfile.right ?? 0),
        bottom: Number(candidate.marginProfile.bottom?.toFixed?.(4) ?? candidate.marginProfile.bottom ?? 0),
        left: Number(candidate.marginProfile.left?.toFixed?.(4) ?? candidate.marginProfile.left ?? 0),
        minMargin: Number(candidate.marginProfile.minMargin?.toFixed?.(4) ?? candidate.marginProfile.minMargin ?? 0),
        maxMargin: Number(candidate.marginProfile.maxMargin?.toFixed?.(4) ?? candidate.marginProfile.maxMargin ?? 0),
        edgeTouchRisk: Number(candidate.marginProfile.edgeTouchRisk?.toFixed?.(4) ?? candidate.marginProfile.edgeTouchRisk ?? 0),
        oversizedMarginRisk: Number(candidate.marginProfile.oversizedMarginRisk?.toFixed?.(4) ?? candidate.marginProfile.oversizedMarginRisk ?? 0),
        bottomEmptyRisk: Number(candidate.marginProfile.bottomEmptyRisk?.toFixed?.(4) ?? candidate.marginProfile.bottomEmptyRisk ?? 0),
      }
    : undefined,
  textScore: candidate.textScore
    ? {
        total: Math.round(candidate.textScore.total),
        horizontalStructure: Math.round(candidate.textScore.horizontalStructure),
        verticalStructure: Math.round(candidate.textScore.verticalStructure),
        totalTextPixels: candidate.textScore.totalTextPixels,
        upperHorizontalTextPixels: candidate.textScore.upperHorizontalTextPixels,
        lowerHorizontalTextPixels: candidate.textScore.lowerHorizontalTextPixels,
      }
    : undefined,
});

const normalizeScore = (score, minScore, maxScore) => {
  if (!Number.isFinite(score)) return 0;
  if (!Number.isFinite(minScore) || !Number.isFinite(maxScore) || Math.abs(maxScore - minScore) < 0.0001) {
    return 50;
  }
  return Math.max(0, Math.min(100, ((score - minScore) / (maxScore - minScore)) * 100));
};

const chooseByWeightedJudges = (stage, candidates, judges, options = {}) => {
  const candidateById = new Map(candidates.map(candidate => [candidate.id, candidate]));
  const totals = new Map(candidates.map(candidate => [candidate.id, {
    id: candidate.id,
    points: 0,
    selections: 0,
    firstPlaceSelections: 0,
    judges: [],
  }]));

  const normalizedJudges = judges.map(judge => {
    const rawScores = candidates.map(candidate => ({
      candidate,
      rawScore: Number(judge.score(candidate) ?? 0),
    }));
    const finiteScores = rawScores.map(entry => entry.rawScore).filter(Number.isFinite);
    const minScore = Math.min(...finiteScores);
    const maxScore = Math.max(...finiteScores);
    const ranked = rawScores
      .map(entry => ({
        id: entry.candidate.id,
        score: entry.rawScore,
        normalizedScore: normalizeScore(entry.rawScore, minScore, maxScore),
      }))
      .sort((a, b) => b.normalizedScore - a.normalizedScore || b.score - a.score);

    ranked.forEach((entry, index) => {
      const total = totals.get(entry.id);
      if (!total) return;
      const weightedScore = entry.normalizedScore * (judge.weight ?? 1);
      total.points += weightedScore;
      total.selections += entry.normalizedScore > (judge.selectionThreshold ?? 50) ? 1 : 0;
      if (index === 0) total.firstPlaceSelections += 1;
      total.judges.push({
        name: judge.name,
        rank: index + 1,
        score: entry.score,
        normalizedScore: entry.normalizedScore,
        confidence: judge.weight ?? 1,
        reason: judge.reason,
      });
    });

    return {
      name: judge.name,
      weight: judge.weight ?? 1,
      reason: judge.reason,
      picks: ranked.slice(0, options.pickCount ?? 3).map((entry, index) => ({
        id: entry.id,
        score: entry.score,
        normalizedScore: entry.normalizedScore,
        rank: index + 1,
        confidence: judge.weight ?? 1,
        reason: judge.reason,
      })),
    };
  });

  const rankedVotes = [...totals.values()].sort((a, b) => (
    b.points - a.points
    || b.firstPlaceSelections - a.firstPlaceSelections
    || b.selections - a.selections
    || (candidateById.get(b.id)?.score ?? 0) - (candidateById.get(a.id)?.score ?? 0)
  ));
  const fallbackId = options.fallbackId ?? candidates[0]?.id;
  const winnerVote = rankedVotes[0];
  const runnerUpVote = rankedVotes[1];
  const pointLead = winnerVote && runnerUpVote ? winnerVote.points - runnerUpVote.points : winnerVote?.points ?? 0;
  const shouldUseWinner = winnerVote && pointLead >= (options.minimumPointLead ?? 0);
  const winnerId = shouldUseWinner ? winnerVote.id : fallbackId;
  const winner = candidateById.get(winnerId) ?? candidates[0];

  return {
    winner,
    record: {
      stage,
      winnerId: winner?.id,
      winnerName: winner?.name,
      winnerLibrary: winner?.library,
      fallbackUsed: winnerId !== winnerVote?.id,
      decisionMode: 'weighted-judges',
      votes: rankedVotes,
      judges: normalizedJudges,
      candidates: candidates.map(summarizeCandidate),
    },
  };
};

const getVoteById = (record, id) => (
  (record?.votes ?? []).find(vote => vote.id === id) ?? null
);

const applyRotationFeedbackBias = (decision, candidates, options = {}) => {
  const original = candidates.find(candidate => candidate.degrees === 0) ?? candidates[0];
  const winner = decision.winner;
  if (!original || !winner || winner.degrees === 0) return decision;

  const winnerVote = getVoteById(decision.record, winner.id);
  const originalVote = getVoteById(decision.record, original.id);
  const pointLead = (winnerVote?.points ?? 0) - (originalVote?.points ?? 0);
  const firstPlaceSelections = winnerVote?.firstPlaceSelections ?? 0;
  const originalTotal = Math.max(1, original.textScore?.total ?? 1);
  const winnerTotal = winner.textScore?.total ?? 0;
  const textRatio = winnerTotal / originalTotal;
  const requiredPointLead = winner.degrees === 180
    ? (options.rotate180PointLeadOverOriginal ?? 3.5)
    : (options.nonZeroPointLeadOverOriginal ?? 2.25);
  const requiredTextRatio = winner.degrees === 180
    ? (options.rotate180TextRatioOverOriginal ?? 1.9)
    : (options.nonZeroTextRatioOverOriginal ?? 1.35);
  const hasEnoughFirstPlaceSupport = firstPlaceSelections >= (options.nonZeroMinimumFirstPlaceSelections ?? 2);
  const hasEnoughPointLead = pointLead >= requiredPointLead;
  const hasEnoughTextLead = textRatio >= requiredTextRatio;

  if (hasEnoughFirstPlaceSupport && hasEnoughPointLead && hasEnoughTextLead) return decision;

  return {
    ...decision,
    winner: original,
    record: {
      ...decision.record,
      winnerId: original.id,
      winnerName: original.name,
      winnerLibrary: original.library,
      fallbackUsed: true,
      feedbackBiasApplied: {
        type: 'prefer-original-rotation',
        originalWinnerId: winner.id,
        pointLead,
        firstPlaceSelections,
        textRatio,
        requiredPointLead,
        requiredTextRatio,
      },
    },
  };
};

const applyRotation180SafetyGuard = (decision, candidates, options = {}) => {
  const original = candidates.find(candidate => candidate.degrees === 0) ?? candidates[0];
  const winner = decision.winner;
  if (!original || !winner || winner.degrees !== 180) return decision;

  const winnerText = winner.textScore ?? {};
  const originalText = original.textScore ?? {};
  const winnerUpper = winnerText.upperHorizontalTextPixels ?? 0;
  const winnerLower = winnerText.lowerHorizontalTextPixels ?? 0;
  const originalUpper = originalText.upperHorizontalTextPixels ?? 0;
  const originalLower = originalText.lowerHorizontalTextPixels ?? 0;
  const winnerScore = Math.max(1, winnerText.total ?? 1);
  const originalScore = Math.max(1, originalText.total ?? 1);
  const winnerUpperBias = winnerUpper / Math.max(1, winnerLower);
  const originalLowerBias = originalLower / Math.max(1, originalUpper);
  const textGain = winnerScore / originalScore;
  const looksLikeInvertedOriginal = winnerUpperBias >= (options.rotate180InvertedUpperBias ?? 1.35)
    && originalLowerBias >= (options.rotate180OriginalLowerBias ?? 1.25);
  const hasExceptionalTextGain = textGain >= (options.rotate180ExceptionalTextGain ?? 8);
  const allowRotate180 = !looksLikeInvertedOriginal && hasExceptionalTextGain;

  if (allowRotate180) return decision;

  return {
    ...decision,
    winner: original,
    record: {
      ...decision.record,
      winnerId: original.id,
      winnerName: original.name,
      winnerLibrary: original.library,
      fallbackUsed: true,
      rotationSafetyGuardApplied: {
        type: 'block-180-upside-down-selection',
        originalWinnerId: winner.id,
        winnerUpperBias,
        originalLowerBias,
        textGain,
        looksLikeInvertedOriginal,
        hasExceptionalTextGain,
      },
    },
  };
};

const scoreConservativeFloodFillPattern = (candidate, originalMetrics, options = {}) => {
  if (!candidate || candidate.name !== 'edge-background-conservative') return 0;

  const minimumAreaRatio = options.minimumAreaRatio ?? 0.48;
  const preferredMinimumAreaRatio = options.preferredMinimumAreaRatio ?? 0.62;
  const cropAmount = Math.max(0, 1 - candidate.areaRatio);
  const edgeImprovement = Math.max(0, (originalMetrics?.edgeRedRatio ?? 0) - (candidate.metrics?.edgeRedRatio ?? 0));
  const cornerImprovement = Math.max(0, (originalMetrics?.cornerRedRatio ?? 0) - (candidate.metrics?.cornerRedRatio ?? 0));
  const aspectDelta = Math.abs((candidate.metrics?.aspect ?? 0) - (originalMetrics?.aspect ?? 0));
  const usefulCropFit = Math.max(0, 1 - Math.abs(cropAmount - 0.12) / 0.18);
  const areaSafety = candidate.areaRatio >= preferredMinimumAreaRatio
    ? 1
    : Math.max(0, (candidate.areaRatio - minimumAreaRatio) / Math.max(0.01, preferredMinimumAreaRatio - minimumAreaRatio));
  const aspectSafety = Math.max(0, 1 - aspectDelta / 0.32);
  const noCropPenalty = candidate.areaRatio > 0.985 ? 18 : 0;
  const excessiveCropPenalty = candidate.areaRatio < minimumAreaRatio ? 42 : 0;

  return (edgeImprovement * 95)
    + (cornerImprovement * 115)
    + (usefulCropFit * 26)
    + (areaSafety * 22)
    + (aspectSafety * 18)
    - noCropPenalty
    - excessiveCropPenalty;
};

const classifyCropImage = (metrics = {}, marginProfile = {}) => {
  const aspect = metrics.aspect ?? 1;
  const edgeWarmRatio = Math.max(metrics.edgeWarmRatio ?? 0, metrics.edgeRedRatio ?? 0);
  const cornerWarmRatio = Math.max(metrics.cornerWarmRatio ?? 0, metrics.cornerRedRatio ?? 0);
  const hasWarmBorderConflict = edgeWarmRatio >= 0.055 || cornerWarmRatio >= 0.085;
  const isWide = aspect >= 2.15;
  const hasBottomGutter = (marginProfile.bottomEmptyRisk ?? 0) >= 0.08
    || (isWide && (marginProfile.bottom ?? 0) >= 0.12);

  if (isWide && hasBottomGutter) return 'wide-horizontal-bottom-gutter';
  if (isWide) return 'wide-horizontal';
  if (hasWarmBorderConflict) return 'red-brown-border-conflict';
  if ((marginProfile.oversizedMarginRisk ?? 0) >= 0.12) return 'oversized-margin';
  if ((marginProfile.edgeTouchRisk ?? 0) >= 0.35) return 'edge-touch-risk';
  return 'standard-balanced';
};

let smartcropModulePromise = null;
let opencvModulePromise = null;

const loadOptionalSmartcrop = () => {
  if (!smartcropModulePromise) {
    smartcropModulePromise = import('smartcrop')
      .then(module => module.default ?? module)
      .catch(() => null);
  }
  return smartcropModulePromise;
};

const loadOptionalOpenCv = () => {
  if (!opencvModulePromise) {
    opencvModulePromise = import('@techstark/opencv-js')
      .then(module => module.default ?? module)
      .catch(() => null);
  }
  return opencvModulePromise;
};

const loadImageElement = dataUrl => (
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image.'));
    img.src = dataUrl;
  })
);

export const cropImageRect = async (dataUrl, rect, options = {}) => {
  const img = await loadImageElement(dataUrl);
  const left = Math.max(0, Math.round(rect.x ?? rect.left ?? 0));
  const top = Math.max(0, Math.round(rect.y ?? rect.top ?? 0));
  const width = Math.max(1, Math.min(img.width - left, Math.round(rect.width ?? img.width)));
  const height = Math.max(1, Math.min(img.height - top, Math.round(rect.height ?? img.height)));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(img, left, top, width, height, 0, 0, width, height);
  return canvas.toDataURL(options.outputType ?? 'image/jpeg', options.quality ?? 0.92);
};

const createImagePreviewDataUrl = async (dataUrl, options = {}) => {
  try {
    const img = await loadImageElement(dataUrl);
    const maxDimension = options.maxDimension ?? 220;
    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(img, 0, 0, width, height);
    return canvas.toDataURL(options.outputType ?? 'image/jpeg', options.quality ?? 0.78);
  } catch {
    return '';
  }
};

const attachCandidatePreviews = async (record, candidates, options = {}) => {
  if (!options.includeCandidateImages) return record;
  const candidateById = new Map(candidates.map(candidate => [candidate.id, candidate]));
  const previewOptions = options.candidatePreviewOptions ?? {};
  return {
    ...record,
    candidatePreviews: await Promise.all(record.candidates.map(async candidate => ({
      id: candidate.id,
      outputDataUrl: candidateById.get(candidate.id)?.output ?? candidateById.get(candidate.id)?.dataUrl ?? '',
      previewDataUrl: await createImagePreviewDataUrl(
        candidateById.get(candidate.id)?.output ?? candidateById.get(candidate.id)?.dataUrl ?? '',
        previewOptions,
      ),
    }))),
  };
};

export const blobToDataUrl = (blob) => (
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read image blob.'));
    reader.readAsDataURL(blob);
  })
);

export const readExifOrientation = (dataUrl) => {
  try {
    const bin = atob(dataUrl.split(',')[1]);
    const u8 = Uint8Array.from(bin, c => c.charCodeAt(0));
    if (u8[0] !== 0xFF || u8[1] !== 0xD8) return 1;
    let i = 2;
    while (i < u8.length - 3) {
      if (u8[i] !== 0xFF) break;
      const marker = u8[i + 1];
      const segLen = (u8[i + 2] << 8) | u8[i + 3];
      if (marker === 0xE1 && segLen > 6) {
        const hdr = String.fromCharCode(...u8.slice(i + 4, i + 10));
        if (hdr === 'Exif\0\0') {
          const t = i + 10;
          const le = u8[t] === 0x49;
          const r16 = p => le ? u8[t + p] | (u8[t + p + 1] << 8) : (u8[t + p] << 8) | u8[t + p + 1];
          const r32 = p => le
            ? u8[t + p] | (u8[t + p + 1] << 8) | (u8[t + p + 2] << 16) | (u8[t + p + 3] << 24)
            : (u8[t + p] << 24) | (u8[t + p + 1] << 16) | (u8[t + p + 2] << 8) | u8[t + p + 3];
          const ifd = r32(4);
          const cnt = r16(ifd);
          for (let e = 0; e < cnt; e++) {
            const off = ifd + 2 + e * 12;
            if (r16(off) === 0x0112) return r16(off + 8);
          }
        }
      }
      i += 2 + segLen;
    }
  } catch {
    return 1;
  }
  return 1;
};

export const applyExifOrientation = (dataUrl, orientation = readExifOrientation(dataUrl), options = {}) => {
  const outputType = options.outputType ?? 'image/jpeg';
  const quality = options.quality ?? 0.92;
  if (orientation <= 1) return Promise.resolve(dataUrl);
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const swap = orientation >= 5;
      const canvas = document.createElement('canvas');
      canvas.width = swap ? img.height : img.width;
      canvas.height = swap ? img.width : img.height;
      const ctx = canvas.getContext('2d');
      switch (orientation) {
        case 2: ctx.transform(-1, 0, 0, 1, canvas.width, 0); break;
        case 3: ctx.transform(-1, 0, 0, -1, canvas.width, canvas.height); break;
        case 4: ctx.transform(1, 0, 0, -1, 0, canvas.height); break;
        case 5: ctx.transform(0, 1, 1, 0, 0, 0); break;
        case 6: ctx.transform(0, -1, 1, 0, 0, canvas.height); break;
        case 7: ctx.transform(0, -1, -1, 0, canvas.height, canvas.width); break;
        case 8: ctx.transform(0, 1, -1, 0, canvas.width, 0); break;
        default: break;
      }
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL(outputType, quality));
    };
    img.src = dataUrl;
  });
};

export const rotateImage = (dataUrl, degrees = 0, options = {}) => {
  const outputType = options.outputType ?? 'image/jpeg';
  const quality = options.quality ?? 0.92;
  const normalizedDegrees = ((degrees % 360) + 360) % 360;

  if (normalizedDegrees === 0) return Promise.resolve(dataUrl);

  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const swap = normalizedDegrees === 90 || normalizedDegrees === 270;
      const canvas = document.createElement('canvas');
      canvas.width = swap ? img.height : img.width;
      canvas.height = swap ? img.width : img.height;
      const ctx = canvas.getContext('2d');

      if (normalizedDegrees === 90) {
        ctx.translate(canvas.width, 0);
        ctx.rotate(Math.PI / 2);
      } else if (normalizedDegrees === 180) {
        ctx.translate(canvas.width, canvas.height);
        ctx.rotate(Math.PI);
      } else if (normalizedDegrees === 270) {
        ctx.translate(0, canvas.height);
        ctx.rotate((3 * Math.PI) / 2);
      }

      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL(outputType, quality));
    };
    img.src = dataUrl;
  });
};

export const createOrientationCompositeDataUrl = async (dataUrl, options = {}) => {
  const outputType = options.outputType ?? 'image/jpeg';
  const quality = options.quality ?? 0.84;
  const panelSize = options.panelSize ?? 420;
  const labelHeight = options.labelHeight ?? 42;
  const gap = options.gap ?? 14;
  const degreesList = options.degreesList ?? [0, 90, 180, 270];
  const candidates = await Promise.all(degreesList.map(async degrees => ({
    degrees,
    dataUrl: degrees === 0 ? dataUrl : await rotateImage(dataUrl, degrees, {
      outputType,
      quality: options.rotateQuality ?? 0.88,
    }),
  })));

  const loaded = await Promise.all(candidates.map(candidate => (
    new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve({ ...candidate, img });
      img.onerror = () => resolve(null);
      img.src = candidate.dataUrl;
    })
  )));

  const valid = loaded.filter(Boolean);
  if (valid.length === 0) return dataUrl;

  const columns = 2;
  const rows = Math.ceil(valid.length / columns);
  const canvas = document.createElement('canvas');
  canvas.width = (columns * panelSize) + ((columns + 1) * gap);
  canvas.height = (rows * (panelSize + labelHeight)) + ((rows + 1) * gap);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = options.background ?? '#111827';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = options.labelFont ?? 'bold 24px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  valid.forEach((candidate, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = gap + col * (panelSize + gap);
    const y = gap + row * (panelSize + labelHeight + gap);
    ctx.fillStyle = options.panelBackground ?? '#f8fafc';
    ctx.fillRect(x, y + labelHeight, panelSize, panelSize);
    ctx.fillStyle = options.labelBackground ?? '#1f2937';
    ctx.fillRect(x, y, panelSize, labelHeight);
    ctx.fillStyle = options.labelColor ?? '#ffffff';
    ctx.fillText(`${candidate.degrees} degrees`, x + panelSize / 2, y + labelHeight / 2);

    const scale = Math.min(panelSize / candidate.img.width, panelSize / candidate.img.height);
    const drawWidth = Math.round(candidate.img.width * scale);
    const drawHeight = Math.round(candidate.img.height * scale);
    const drawX = x + Math.round((panelSize - drawWidth) / 2);
    const drawY = y + labelHeight + Math.round((panelSize - drawHeight) / 2);
    ctx.drawImage(candidate.img, drawX, drawY, drawWidth, drawHeight);
  });

  return canvas.toDataURL(outputType, quality);
};

export const autoRotateLandscape = (dataUrl, options = {}) => {
  const tallRatio = options.tallRatio ?? 1.12;
  const direction = String(options.direction ?? 'ccw').toLowerCase();
  const preferTextOrientation = Boolean(options.preferTextOrientation);
  const fallbackToShape = options.fallbackToShape ?? !preferTextOrientation;
  const textOrientationOptions = options.textOrientationOptions ?? {};
  const aiOrientationResolver = typeof options.aiOrientationResolver === 'function'
    ? options.aiOrientationResolver
    : null;
  const aiMinimumConfidence = options.aiMinimumConfidence ?? 0.78;

  return new Promise(resolve => {
    const img = new Image();
    img.onload = async () => {
      if (preferTextOrientation) {
        const textOriented = await chooseTextOrientedRotation(dataUrl, options.rotateOptions, textOrientationOptions);
        if (textOriented) {
          resolve(textOriented);
          return;
        }
      }

      if (aiOrientationResolver) {
        try {
          const aiResult = await aiOrientationResolver(dataUrl);
          const degrees = Number(aiResult?.degrees ?? 0);
          const confidence = Number(aiResult?.confidence ?? 0);
          const normalizedDegrees = ((degrees % 360) + 360) % 360;
          if ([90, 180, 270].includes(normalizedDegrees) && confidence >= aiMinimumConfidence) {
            resolve(await rotateImage(dataUrl, normalizedDegrees, options.rotateOptions));
            return;
          }
        } catch {
          // AI orientation is a best-effort fallback; local processing should continue.
        }
      }

      if (!fallbackToShape || img.height <= img.width * tallRatio) {
        resolve(dataUrl);
        return;
      }

      resolve(await rotateImage(dataUrl, direction === 'cw' ? 90 : 270, options.rotateOptions));
    };
    img.src = dataUrl;
  });
};

const chooseTextOrientedRotation = async (dataUrl, rotateOptions = {}, scoreOptions = {}) => {
  const candidateDegrees = scoreOptions.candidateDegrees ?? [0, 90, 180, 270];
  const candidates = await Promise.all(candidateDegrees.map(async degrees => ({
    degrees,
    dataUrl: degrees === 0 ? dataUrl : await rotateImage(dataUrl, degrees, rotateOptions),
  })));
  const scoredCandidates = await Promise.all(candidates.map(async candidate => ({
    ...candidate,
    score: await scoreReadableTextOrientation(candidate.dataUrl, scoreOptions),
  })));
  const original = scoredCandidates.find(candidate => candidate.degrees === 0) ?? scoredCandidates[0];
  const sorted = [...scoredCandidates].sort((a, b) => b.score.total - a.score.total);
  const best = sorted[0];
  const second = sorted[1];
  const confidenceRatio = scoreOptions.confidenceRatio ?? 1.2;
  const currentConfidenceRatio = scoreOptions.currentConfidenceRatio ?? 1.32;
  const upsideDownConfidenceRatio = scoreOptions.upsideDownConfidenceRatio ?? 1.75;
  const upsideDownMinimumMargin = scoreOptions.upsideDownMinimumMargin ?? 260;
  const upsideDownMinimumTopBias = scoreOptions.upsideDownMinimumTopBias ?? 1.25;
  const upsideDownMinimumLineBias = scoreOptions.upsideDownMinimumLineBias ?? 1.45;
  const upsideDownOriginalUpperLineGuardRatio = scoreOptions.upsideDownOriginalUpperLineGuardRatio ?? 0.72;
  const minimumScore = scoreOptions.minimumScore ?? 120;

  if (!best || best.degrees === 0) return null;
  if (best.score.total < minimumScore) return null;
  if (second && second.score.total > 0 && best.score.total / second.score.total < confidenceRatio) return null;
  if (original && original.score.total > 0 && best.score.total / original.score.total < currentConfidenceRatio) return null;

  if (best.degrees === 180 && original) {
    const originalTotal = Math.max(1, original.score.total);
    const margin = best.score.total - original.score.total;
    const topBias = best.score.upperTextPixels / Math.max(1, best.score.lowerTextPixels);
    const lineBias = best.score.upperHorizontalTextPixels / Math.max(1, best.score.lowerHorizontalTextPixels);
    const originalAlreadyHasUpperText = original.score.upperHorizontalTextPixels >= best.score.upperHorizontalTextPixels * upsideDownOriginalUpperLineGuardRatio;
    if (best.score.total / originalTotal < upsideDownConfidenceRatio) return null;
    if (margin < upsideDownMinimumMargin) return null;
    if (topBias < upsideDownMinimumTopBias) return null;
    if (lineBias < upsideDownMinimumLineBias) return null;
    if (originalAlreadyHasUpperText) return null;
  }

  return best.dataUrl;
};

const scoreReadableTextOrientation = (dataUrl, options = {}) => (
  new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const maxDimension = options.maxDimension ?? 420;
      const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const rowCounts = new Array(height).fill(0);
      const colCounts = new Array(width).fill(0);
      let totalTextPixels = 0;
      let upperTextPixels = 0;
      let lowerTextPixels = 0;
      let centerBandTextPixels = 0;
      let upperHorizontalTextPixels = 0;
      let lowerHorizontalTextPixels = 0;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const { data } = ctx.getImageData(0, 0, width, height);

      const luminanceAt = (x, y) => {
        const i = (y * width + x) * 4;
        return (data[i] * 0.2126) + (data[i + 1] * 0.7152) + (data[i + 2] * 0.0722);
      };
      const isTextLikePixel = (x, y) => {
        const lum = luminanceAt(x, y);

        let brightNeighbors = 0;
        let darkNeighbors = 0;
        let contrastSum = 0;
        let neighborCount = 0;
        const radius = 2;
        for (let yy = Math.max(0, y - radius); yy <= Math.min(height - 1, y + radius); yy++) {
          for (let xx = Math.max(0, x - radius); xx <= Math.min(width - 1, x + radius); xx++) {
            if (xx === x && yy === y) continue;
            const neighborLum = luminanceAt(xx, yy);
            if (neighborLum >= (options.lightNeighborThreshold ?? 150)) brightNeighbors++;
            if (neighborLum <= (options.darkNeighborThreshold ?? 95)) darkNeighbors++;
            contrastSum += Math.abs(lum - neighborLum);
            neighborCount++;
          }
        }

        const averageContrast = contrastSum / Math.max(1, neighborCount);
        const darkStroke = lum <= (options.darkThreshold ?? 105) && brightNeighbors >= (options.minBrightNeighbors ?? 3);
        const lightStroke = lum >= (options.lightTextThreshold ?? 172) && darkNeighbors >= (options.minDarkNeighbors ?? 3);
        return averageContrast >= (options.minLocalContrast ?? 22) && (darkStroke || lightStroke);
      };

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (!isTextLikePixel(x, y)) continue;
          rowCounts[y]++;
          colCounts[x]++;
          totalTextPixels++;
          if (y < height * 0.38) upperTextPixels++;
          if (y > height * 0.62) lowerTextPixels++;
          if (x > width * 0.12 && x < width * 0.88) centerBandTextPixels++;
        }
      }

      const strongRows = rowCounts
        .filter(count => count >= width * (options.minRowTextRatio ?? 0.018))
        .sort((a, b) => b - a)
        .slice(0, 18);
      const strongCols = colCounts
        .filter(count => count >= height * (options.minColumnTextRatio ?? 0.018))
        .sort((a, b) => b - a)
        .slice(0, 18);
      rowCounts.forEach((count, y) => {
        if (count < width * (options.minRowTextRatio ?? 0.018)) return;
        if (y < height * 0.42) upperHorizontalTextPixels += count;
        if (y > height * 0.58) lowerHorizontalTextPixels += count;
      });
      const horizontalStructure = strongRows.reduce((sum, count) => sum + Math.pow(count, 1.18), 0);
      const verticalStructure = strongCols.reduce((sum, count) => sum + Math.pow(count, 1.18), 0);
      const upperBias = upperTextPixels / Math.max(1, lowerTextPixels);
      const upperLineBias = upperHorizontalTextPixels / Math.max(1, lowerHorizontalTextPixels);
      const readableBias = Math.min(1.45, Math.max(0.8, upperBias));
      const readableLineBias = Math.min(1.55, Math.max(0.75, upperLineBias));
      const textVolumeBonus = Math.sqrt(totalTextPixels) * 2.2;
      const centerBonus = Math.sqrt(centerBandTextPixels) * 0.8;
      const total = Math.max(0, (horizontalStructure * readableBias * readableLineBias) - (verticalStructure * 0.52) + textVolumeBonus + centerBonus);

      resolve({
        total,
        horizontalStructure,
        verticalStructure,
        totalTextPixels,
        upperTextPixels,
        lowerTextPixels,
        upperHorizontalTextPixels,
        lowerHorizontalTextPixels,
      });
    };
    img.onerror = () => resolve({
      total: 0,
      horizontalStructure: 0,
      verticalStructure: 0,
      totalTextPixels: 0,
      upperTextPixels: 0,
      lowerTextPixels: 0,
      upperHorizontalTextPixels: 0,
      lowerHorizontalTextPixels: 0,
    });
    img.src = dataUrl;
  })
);

export const cropRedBorder = (dataUrl, options = {}) => {
  const method = String(options.method ?? 'edge-scan').toLowerCase();
  const rowThreshold = options.rowThreshold ?? DEFAULT_BORDER_CROP_ROW_THRESHOLD;
  const colThreshold = options.colThreshold ?? DEFAULT_BORDER_CROP_COL_THRESHOLD;
  const restorePaddingRatio = options.restorePaddingRatio ?? 0.05;
  const contentPaddingRatio = options.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO;
  const minContentAreaRatio = options.minContentAreaRatio ?? DEFAULT_BORDER_CROP_MIN_CONTENT_AREA_RATIO;
  const directionalLineThreshold = options.directionalLineThreshold ?? DEFAULT_DIRECTIONAL_CROP_LINE_THRESHOLD;
  const directionalColorDistance = options.directionalColorDistance ?? DEFAULT_DIRECTIONAL_CROP_COLOR_DISTANCE;
  const directionalShadowSupport = options.directionalShadowSupport ?? true;
  const directionalShadowLuminance = options.directionalShadowLuminance ?? 62;
  const directionalShadowMaxChannelSpread = options.directionalShadowMaxChannelSpread ?? 58;
  const directionalPartialBackgroundThreshold = options.directionalPartialBackgroundThreshold ?? 0.32;
  const directionalCombinedLineThreshold = options.directionalCombinedLineThreshold ?? 0.58;
  const directionalSegmentLineThreshold = options.directionalSegmentLineThreshold ?? 0.60;
  const directionalSegmentCount = options.directionalSegmentCount ?? 14;
  const directionalRequireBackgroundColoredEdge = options.directionalRequireBackgroundColoredEdge ?? true;
  const directionalEdgeRedRatioThreshold = options.directionalEdgeRedRatioThreshold ?? 0.28;
  const edgeBackgroundShadowSupport = options.edgeBackgroundShadowSupport ?? true;
  const edgeBackgroundShadowLuminance = options.edgeBackgroundShadowLuminance ?? 88;
  const edgeBackgroundShadowMinRedBias = options.edgeBackgroundShadowMinRedBias ?? 8;
  const edgeBackgroundMinComponentRatio = options.edgeBackgroundMinComponentRatio ?? 0.004;
  const edgeBackgroundKeepLargestRatio = options.edgeBackgroundKeepLargestRatio ?? 0.018;
  const edgeBackgroundDirectionalCleanup = options.edgeBackgroundDirectionalCleanup ?? true;
  const edgeBackgroundCleanupLineThreshold = options.edgeBackgroundCleanupLineThreshold ?? 0.54;
  const edgeBackgroundCleanupSegmentThreshold = options.edgeBackgroundCleanupSegmentThreshold ?? 0.72;
  const edgeBackgroundCleanupSegmentCount = options.edgeBackgroundCleanupSegmentCount ?? 12;
  const edgeBackgroundCleanupMaxTrimRatio = options.edgeBackgroundCleanupMaxTrimRatio ?? 0.18;
  const edgeBackgroundCleanupAdjacencyRadius = options.edgeBackgroundCleanupAdjacencyRadius ?? 2;
  const contrastSearchRatio = options.contrastSearchRatio ?? 0.28;
  const contrastBandSize = options.contrastBandSize ?? 5;
  const contrastSampleStep = options.contrastSampleStep ?? 5;
  const contrastMinimumScore = options.contrastMinimumScore ?? 9;
  const contrastStrongPixelDistance = options.contrastStrongPixelDistance ?? 24;
  const outputType = options.outputType ?? 'image/jpeg';
  const quality = options.quality ?? 0.92;
  const isRedPixel = options.isRedPixel
    ?? (method === 'edge-background' || method === 'directional-edge-scan'
      ? redBackgroundToleranceProfiles.borderCrop
      : method === 'content-bounds'
        ? redBackgroundToleranceProfiles.default
        : defaultIsRedPixel);

  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = img;
      const off = document.createElement('canvas');
      off.width = width;
      off.height = height;
      const ctx = off.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, width, height);

      if (method === 'content-bounds') {
        let top = height;
        let bot = -1;
        let lft = width;
        let rgt = -1;

        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            if (isRedPixel(data[i], data[i + 1], data[i + 2], data[i + 3])) continue;
            if (x < lft) lft = x;
            if (x > rgt) rgt = x;
            if (y < top) top = y;
            if (y > bot) bot = y;
          }
        }

        if (rgt < lft || bot < top) {
          resolve(dataUrl);
          return;
        }

        const padX = Math.round(width * contentPaddingRatio);
        const padY = Math.round(height * contentPaddingRatio);
        top = Math.max(0, top - padY);
        bot = Math.min(height - 1, bot + padY);
        lft = Math.max(0, lft - padX);
        rgt = Math.min(width - 1, rgt + padX);

        const cw = rgt - lft + 1;
        const ch = bot - top + 1;
        const out = document.createElement('canvas');
        out.width = cw;
        out.height = ch;
        out.getContext('2d').drawImage(off, lft, top, cw, ch, 0, 0, cw, ch);
        resolve(out.toDataURL(outputType, quality));
        return;
      }

      if (method === 'edge-contrast-rectangle') {
        const colorAt = (x, y) => {
          const i = (Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))) * 4;
          return [data[i], data[i + 1], data[i + 2]];
        };
        const colorDistance = (a, b) => {
          const dr = a[0] - b[0];
          const dg = a[1] - b[1];
          const db = a[2] - b[2];
          return Math.sqrt((dr * dr) + (dg * dg) + (db * db));
        };
        const averageBandColor = (x, y, horizontal) => {
          const radius = Math.max(1, Math.floor(contrastBandSize / 2));
          const total = [0, 0, 0];
          let count = 0;

          for (let offset = -radius; offset <= radius; offset++) {
            const sample = horizontal ? colorAt(x + offset, y) : colorAt(x, y + offset);
            total[0] += sample[0];
            total[1] += sample[1];
            total[2] += sample[2];
            count++;
          }

          return total.map(value => value / Math.max(1, count));
        };
        const lineContrastScore = (side, position) => {
          let total = 0;
          let strong = 0;
          let count = 0;

          const countTransition = (outside, inside) => {
            const distance = colorDistance(outside, inside);
            total += distance;
            if (distance >= contrastStrongPixelDistance) strong++;
            count++;
          };

          if (side === 'top' || side === 'bottom') {
            const outsideY = side === 'top'
              ? Math.max(0, position - contrastBandSize)
              : Math.min(height - 1, position + contrastBandSize);
            const insideY = side === 'top'
              ? Math.min(height - 1, position + contrastBandSize)
              : Math.max(0, position - contrastBandSize);
            const startX = Math.round(width * 0.035);
            const endX = Math.round(width * 0.965);
            for (let x = startX; x <= endX; x += contrastSampleStep) {
              countTransition(
                averageBandColor(x, outsideY, true),
                averageBandColor(x, insideY, true),
              );
            }
          } else {
            const outsideX = side === 'left'
              ? Math.max(0, position - contrastBandSize)
              : Math.min(width - 1, position + contrastBandSize);
            const insideX = side === 'left'
              ? Math.min(width - 1, position + contrastBandSize)
              : Math.max(0, position - contrastBandSize);
            const startY = Math.round(height * 0.035);
            const endY = Math.round(height * 0.965);
            for (let y = startY; y <= endY; y += contrastSampleStep) {
              countTransition(
                averageBandColor(outsideX, y, false),
                averageBandColor(insideX, y, false),
              );
            }
          }

          if (!count) return 0;
          const averageDistance = total / count;
          const continuity = strong / count;
          const maxSearch = side === 'top' || side === 'bottom'
            ? Math.max(1, Math.round(height * contrastSearchRatio))
            : Math.max(1, Math.round(width * contrastSearchRatio));
          const distanceFromEdge = side === 'top' || side === 'left'
            ? position
            : (side === 'bottom' ? height - 1 - position : width - 1 - position);
          const edgeBias = Math.max(0, 1 - (distanceFromEdge / maxSearch)) * 4;

          return averageDistance + (continuity * 18) + edgeBias;
        };
        const findBoundary = side => {
          const horizontal = side === 'top' || side === 'bottom';
          const length = horizontal ? height : width;
          const maxSearch = Math.max(contrastBandSize + 2, Math.round(length * contrastSearchRatio));
          const minPosition = contrastBandSize + 1;
          const maxPosition = Math.min(length - contrastBandSize - 2, maxSearch);
          let bestPosition = null;
          let bestScore = -Infinity;

          if (side === 'top' || side === 'left') {
            for (let position = minPosition; position <= maxPosition; position++) {
              const score = lineContrastScore(side, position);
              if (score > bestScore) {
                bestScore = score;
                bestPosition = position;
              }
            }
          } else {
            const startPosition = length - 1 - minPosition;
            const stopPosition = Math.max(contrastBandSize + 1, length - 1 - maxSearch);
            for (let position = startPosition; position >= stopPosition; position--) {
              const score = lineContrastScore(side, position);
              if (score > bestScore) {
                bestScore = score;
                bestPosition = position;
              }
            }
          }

          return bestScore >= contrastMinimumScore ? bestPosition : null;
        };

        let top = findBoundary('top') ?? 0;
        let bot = findBoundary('bottom') ?? height - 1;
        let lft = findBoundary('left') ?? 0;
        let rgt = findBoundary('right') ?? width - 1;

        const padX = Math.round(width * contentPaddingRatio);
        const padY = Math.round(height * contentPaddingRatio);
        top = Math.max(0, top - padY);
        bot = Math.min(height - 1, bot + padY);
        lft = Math.max(0, lft - padX);
        rgt = Math.min(width - 1, rgt + padX);

        const cw = rgt - lft + 1;
        const ch = bot - top + 1;
        const areaRatio = (cw * ch) / Math.max(1, width * height);
        if (cw <= 0 || ch <= 0 || (cw === width && ch === height) || areaRatio < 0.42) {
          resolve(dataUrl);
          return;
        }

        const out = document.createElement('canvas');
        out.width = cw;
        out.height = ch;
        out.getContext('2d').drawImage(off, lft, top, cw, ch, 0, 0, cw, ch);
        resolve(out.toDataURL(outputType, quality));
        return;
      }

      if (method === 'directional-edge-scan') {
        const colorAt = (x, y) => {
          const i = (y * width + x) * 4;
          return [data[i], data[i + 1], data[i + 2]];
        };
        const averageColors = colors => {
          if (colors.length === 0) return [0, 0, 0];
          const total = colors.reduce((acc, color) => {
            acc[0] += color[0];
            acc[1] += color[1];
            acc[2] += color[2];
            return acc;
          }, [0, 0, 0]);
          return total.map(value => value / colors.length);
        };
        const edgeColor = side => {
          const samples = [];
          const sampleCount = 80;
          const edgeInset = Math.max(1, Math.round(Math.min(width, height) * 0.006));
          let redCount = 0;

          for (let i = 0; i < sampleCount; i++) {
            const t = sampleCount <= 1 ? 0 : i / (sampleCount - 1);
            let sample = null;
            if (side === 'top') sample = colorAt(Math.round(t * (width - 1)), Math.min(height - 1, edgeInset));
            if (side === 'bottom') sample = colorAt(Math.round(t * (width - 1)), Math.max(0, height - 1 - edgeInset));
            if (side === 'left') sample = colorAt(Math.min(width - 1, edgeInset), Math.round(t * (height - 1)));
            if (side === 'right') sample = colorAt(Math.max(0, width - 1 - edgeInset), Math.round(t * (height - 1)));
            if (!sample) continue;
            samples.push(sample);
            if (isRedPixel(sample[0], sample[1], sample[2], 255)) redCount++;
          }

          const redRatio = samples.length ? redCount / samples.length : 0;
          return {
            color: averageColors(samples),
            redRatio,
            trusted: !directionalRequireBackgroundColoredEdge || redRatio >= directionalEdgeRedRatioThreshold,
          };
        };
        const nearColor = (r, g, b, color) => {
          const dr = r - color[0];
          const dg = g - color[1];
          const db = b - color[2];
          return Math.sqrt((dr * dr) + (dg * dg) + (db * db)) <= directionalColorDistance;
        };
        const isEdgeShadowPixel = (r, g, b) => {
          const lum = (r * 0.2126) + (g * 0.7152) + (b * 0.0722);
          const spread = Math.max(r, g, b) - Math.min(r, g, b);
          return lum <= directionalShadowLuminance && spread <= directionalShadowMaxChannelSpread;
        };
        const lineBackgroundStats = (side, position, edgeSample) => {
          let backgroundCount = 0;
          let combinedBackgroundCount = 0;
          let totalCount = 0;
          const segmentTotals = new Array(directionalSegmentCount).fill(0);
          const segmentBackgrounds = new Array(directionalSegmentCount).fill(0);
          const countPixel = (x, y) => {
            const i = (y * width + x) * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const normalBackground = isRedPixel(r, g, b, data[i + 3])
              || (edgeSample.trusted && nearColor(r, g, b, edgeSample.color));
            const shadowBackground = directionalShadowSupport && isEdgeShadowPixel(r, g, b);
            const segmentIndex = side === 'top' || side === 'bottom'
              ? Math.min(directionalSegmentCount - 1, Math.floor((x / Math.max(1, width)) * directionalSegmentCount))
              : Math.min(directionalSegmentCount - 1, Math.floor((y / Math.max(1, height)) * directionalSegmentCount));
            if (normalBackground) backgroundCount++;
            if (normalBackground || shadowBackground) {
              combinedBackgroundCount++;
              segmentBackgrounds[segmentIndex]++;
            }
            segmentTotals[segmentIndex]++;
            totalCount++;
          };

          if (side === 'top' || side === 'bottom') {
            for (let x = 0; x < width; x++) countPixel(x, position);
          } else {
            for (let y = 0; y < height; y++) countPixel(position, y);
          }

          const maxSegmentBackgroundRatio = segmentTotals.reduce((max, total, index) => (
            total > 0 ? Math.max(max, segmentBackgrounds[index] / total) : max
          ), 0);

          return {
            backgroundRatio: totalCount ? backgroundCount / totalCount : 0,
            combinedBackgroundRatio: totalCount ? combinedBackgroundCount / totalCount : 0,
            maxSegmentBackgroundRatio,
          };
        };
        const shouldTrimLine = (side, position, color) => {
          const stats = lineBackgroundStats(side, position, color);
          if (stats.backgroundRatio >= directionalLineThreshold) return true;
          return directionalShadowSupport
            && stats.backgroundRatio >= directionalPartialBackgroundThreshold
            && stats.combinedBackgroundRatio >= directionalCombinedLineThreshold
            && stats.maxSegmentBackgroundRatio >= directionalSegmentLineThreshold;
        };

        let top = 0;
        let bot = height - 1;
        let lft = 0;
        let rgt = width - 1;
        const maxTrimX = Math.round(width * 0.48);
        const maxTrimY = Math.round(height * 0.48);
        const colors = {
          top: edgeColor('top'),
          bottom: edgeColor('bottom'),
          left: edgeColor('left'),
          right: edgeColor('right'),
        };

        while (top < height - 1 && top < maxTrimY && shouldTrimLine('top', top, colors.top)) top++;
        while (bot > top && height - 1 - bot < maxTrimY && shouldTrimLine('bottom', bot, colors.bottom)) bot--;
        while (lft < width - 1 && lft < maxTrimX && shouldTrimLine('left', lft, colors.left)) lft++;
        while (rgt > lft && width - 1 - rgt < maxTrimX && shouldTrimLine('right', rgt, colors.right)) rgt--;

        const padX = Math.round(width * contentPaddingRatio);
        const padY = Math.round(height * contentPaddingRatio);
        top = Math.max(0, top - padY);
        bot = Math.min(height - 1, bot + padY);
        lft = Math.max(0, lft - padX);
        rgt = Math.min(width - 1, rgt + padX);

        const cw = rgt - lft + 1;
        const ch = bot - top + 1;
        if (cw <= 0 || ch <= 0 || cw === width && ch === height) {
          resolve(dataUrl);
          return;
        }

        const out = document.createElement('canvas');
        out.width = cw;
        out.height = ch;
        out.getContext('2d').drawImage(off, lft, top, cw, ch, 0, 0, cw, ch);
        resolve(out.toDataURL(outputType, quality));
        return;
      }

      if (method === 'edge-background') {
        const totalPixels = width * height;
        const background = new Uint8Array(totalPixels);
        const visited = new Uint8Array(totalPixels);
        const queue = new Int32Array(totalPixels);
        let cursor = 0;
        let end = 0;

        const pixelIsRedBackground = pixelIndex => {
          const i = pixelIndex * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (isRedPixel(r, g, b, a)) return true;
          if (!edgeBackgroundShadowSupport) return false;

          const lum = (r * 0.2126) + (g * 0.7152) + (b * 0.0722);
          const redBias = r - Math.max(g, b);
          const redDominant = redBias >= edgeBackgroundShadowMinRedBias
            || (r >= 45 && r >= g * 1.14 && r >= b * 1.08);
          return lum <= edgeBackgroundShadowLuminance && redDominant;
        };
        const enqueueBackground = pixelIndex => {
          if (pixelIndex < 0 || pixelIndex >= totalPixels || background[pixelIndex] || !pixelIsRedBackground(pixelIndex)) return;
          background[pixelIndex] = 1;
          queue[end] = pixelIndex;
          end++;
        };

        for (let x = 0; x < width; x++) {
          enqueueBackground(x);
          enqueueBackground((height - 1) * width + x);
        }
        for (let y = 1; y < height - 1; y++) {
          enqueueBackground(y * width);
          enqueueBackground(y * width + width - 1);
        }

        while (cursor < end) {
          const current = queue[cursor];
          const x = current % width;
          const y = Math.floor(current / width);
          cursor++;

          if (x > 0) enqueueBackground(current - 1);
          if (x < width - 1) enqueueBackground(current + 1);
          if (y > 0) enqueueBackground(current - width);
          if (y < height - 1) enqueueBackground(current + width);
        }

        const minContentArea = Math.max(500, Math.round(totalPixels * Math.max(minContentAreaRatio, edgeBackgroundMinComponentRatio)));
        const components = [];

        for (let pixelIndex = 0; pixelIndex < totalPixels; pixelIndex++) {
          if (visited[pixelIndex] || background[pixelIndex]) continue;

          let componentCursor = 0;
          let componentEnd = 0;
          let componentSize = 0;
          let componentTop = height;
          let componentBot = -1;
          let componentLft = width;
          let componentRgt = -1;

          const addContentNeighbor = next => {
            if (next < 0 || next >= totalPixels || visited[next] || background[next]) return;
            visited[next] = 1;
            queue[componentEnd] = next;
            componentEnd++;
          };

          visited[pixelIndex] = 1;
          queue[componentEnd] = pixelIndex;
          componentEnd++;

          while (componentCursor < componentEnd) {
            const current = queue[componentCursor];
            const x = current % width;
            const y = Math.floor(current / width);
            componentCursor++;
            componentSize++;

            if (x < componentLft) componentLft = x;
            if (x > componentRgt) componentRgt = x;
            if (y < componentTop) componentTop = y;
            if (y > componentBot) componentBot = y;

            if (x > 0) addContentNeighbor(current - 1);
            if (x < width - 1) addContentNeighbor(current + 1);
            if (y > 0) addContentNeighbor(current - width);
            if (y < height - 1) addContentNeighbor(current + width);
          }

          components.push({
            size: componentSize,
            top: componentTop,
            bot: componentBot,
            lft: componentLft,
            rgt: componentRgt,
          });
        }

        if (components.length === 0) {
          resolve(dataUrl);
          return;
        }

        const largestSize = Math.max(...components.map(component => component.size));
        const keptComponents = components.filter(component =>
          component.size >= minContentArea || component.size >= largestSize * edgeBackgroundKeepLargestRatio);

        if (keptComponents.length === 0) {
          resolve(dataUrl);
          return;
        }

        let top = Math.min(...keptComponents.map(component => component.top));
        let bot = Math.max(...keptComponents.map(component => component.bot));
        let lft = Math.min(...keptComponents.map(component => component.lft));
        let rgt = Math.max(...keptComponents.map(component => component.rgt));

        if (edgeBackgroundDirectionalCleanup) {
          const isConnectedBackdropPixel = pixelIndex => {
            if (background[pixelIndex]) return true;
            if (!pixelIsRedBackground(pixelIndex)) return false;

            const x = pixelIndex % width;
            const y = Math.floor(pixelIndex / width);
            for (let yy = Math.max(0, y - edgeBackgroundCleanupAdjacencyRadius); yy <= Math.min(height - 1, y + edgeBackgroundCleanupAdjacencyRadius); yy++) {
              for (let xx = Math.max(0, x - edgeBackgroundCleanupAdjacencyRadius); xx <= Math.min(width - 1, x + edgeBackgroundCleanupAdjacencyRadius); xx++) {
                if (background[yy * width + xx]) return true;
              }
            }

            return false;
          };

          const lineBackdropStats = (side, position) => {
            let backgroundCount = 0;
            let totalCount = 0;
            const segmentTotals = new Array(edgeBackgroundCleanupSegmentCount).fill(0);
            const segmentBackgrounds = new Array(edgeBackgroundCleanupSegmentCount).fill(0);

            const countPixel = (x, y) => {
              const pixelIndex = y * width + x;
              const isBackdrop = isConnectedBackdropPixel(pixelIndex);
              const segmentIndex = side === 'top' || side === 'bottom'
                ? Math.min(edgeBackgroundCleanupSegmentCount - 1, Math.floor(((x - lft) / Math.max(1, rgt - lft + 1)) * edgeBackgroundCleanupSegmentCount))
                : Math.min(edgeBackgroundCleanupSegmentCount - 1, Math.floor(((y - top) / Math.max(1, bot - top + 1)) * edgeBackgroundCleanupSegmentCount));

              if (isBackdrop) {
                backgroundCount++;
                segmentBackgrounds[segmentIndex]++;
              }
              segmentTotals[segmentIndex]++;
              totalCount++;
            };

            if (side === 'top' || side === 'bottom') {
              for (let x = lft; x <= rgt; x++) countPixel(x, position);
            } else {
              for (let y = top; y <= bot; y++) countPixel(position, y);
            }

            const maxSegmentBackgroundRatio = segmentTotals.reduce((max, total, index) => (
              total > 0 ? Math.max(max, segmentBackgrounds[index] / total) : max
            ), 0);

            return {
              backgroundRatio: totalCount ? backgroundCount / totalCount : 0,
              maxSegmentBackgroundRatio,
            };
          };

          const shouldCleanupLine = (side, position) => {
            const stats = lineBackdropStats(side, position);
            return stats.backgroundRatio >= edgeBackgroundCleanupLineThreshold
              || (
                stats.backgroundRatio >= edgeBackgroundCleanupLineThreshold * 0.72
                && stats.maxSegmentBackgroundRatio >= edgeBackgroundCleanupSegmentThreshold
              );
          };

          const maxCleanupX = Math.round(width * edgeBackgroundCleanupMaxTrimRatio);
          const maxCleanupY = Math.round(height * edgeBackgroundCleanupMaxTrimRatio);
          const startTop = top;
          const startBot = bot;
          const startLft = lft;
          const startRgt = rgt;

          while (top < bot && top - startTop < maxCleanupY && shouldCleanupLine('top', top)) top++;
          while (bot > top && startBot - bot < maxCleanupY && shouldCleanupLine('bottom', bot)) bot--;
          while (lft < rgt && lft - startLft < maxCleanupX && shouldCleanupLine('left', lft)) lft++;
          while (rgt > lft && startRgt - rgt < maxCleanupX && shouldCleanupLine('right', rgt)) rgt--;
        }

        const padX = Math.round(width * contentPaddingRatio);
        const padY = Math.round(height * contentPaddingRatio);
        top = Math.max(0, top - padY);
        bot = Math.min(height - 1, bot + padY);
        lft = Math.max(0, lft - padX);
        rgt = Math.min(width - 1, rgt + padX);

        const cw = rgt - lft + 1;
        const ch = bot - top + 1;
        const out = document.createElement('canvas');
        out.width = cw;
        out.height = ch;
        out.getContext('2d').drawImage(off, lft, top, cw, ch, 0, 0, cw, ch);
        resolve(out.toDataURL(outputType, quality));
        return;
      }

      const rowRed = y => {
        let n = 0;
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          if (isRedPixel(data[i], data[i + 1], data[i + 2], data[i + 3])) n++;
        }
        return n / width;
      };
      const colRed = x => {
        let n = 0;
        for (let y = 0; y < height; y++) {
          const i = (y * width + x) * 4;
          if (isRedPixel(data[i], data[i + 1], data[i + 2], data[i + 3])) n++;
        }
        return n / height;
      };

      let top = 0;
      let bot = height - 1;
      let lft = 0;
      let rgt = width - 1;
      while (top < height - 1 && rowRed(top) >= rowThreshold) top++;
      while (bot > top && rowRed(bot) >= rowThreshold) bot--;
      while (lft < width - 1 && colRed(lft) >= colThreshold) lft++;
      while (rgt > lft && colRed(rgt) >= colThreshold) rgt--;

      const padX = Math.round(width * restorePaddingRatio);
      const padY = Math.round(height * restorePaddingRatio);
      top = Math.max(0, top - padY);
      bot = Math.min(height - 1, bot + padY);
      lft = Math.max(0, lft - padX);
      rgt = Math.min(width - 1, rgt + padX);

      const cw = rgt - lft + 1;
      const ch = bot - top + 1;
      const out = document.createElement('canvas');
      out.width = cw;
      out.height = ch;
      out.getContext('2d').drawImage(off, lft, top, cw, ch, 0, 0, cw, ch);
      resolve(out.toDataURL(outputType, quality));
    };
    img.src = dataUrl;
  });
};

export const removeRedBackground = (dataUrl, options = {}) => {
  const outputType = options.outputType ?? 'image/png';
  const mode = String(options.mode ?? options.scope ?? 'all').toLowerCase();
  const toleranceProfile = options.toleranceProfile ?? options.tolerance ?? 'default';
  const isRedPixel = options.isRedPixel
    ?? redBackgroundToleranceProfiles[toleranceProfile]
    ?? redBackgroundToleranceProfiles.default;

  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const { data } = imageData;

      if (mode === 'outside') {
        makeOutsideRedTransparent(data, canvas.width, canvas.height, isRedPixel);
      } else {
        for (let i = 0; i < data.length; i += 4) {
          if (isRedPixel(data[i], data[i + 1], data[i + 2], data[i + 3])) {
            data[i + 3] = 0;
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL(outputType));
    };
    img.src = dataUrl;
  });
};

const makeOutsideRedTransparent = (data, width, height, isRedPixel) => {
  const totalPixels = width * height;
  const visited = new Uint8Array(totalPixels);
  const queue = [];

  const isPixelRed = (pixelIndex) => {
    const dataIndex = pixelIndex * 4;
    return isRedPixel(
      data[dataIndex],
      data[dataIndex + 1],
      data[dataIndex + 2],
      data[dataIndex + 3]
    );
  };

  const enqueueIfOutsideRed = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const pixelIndex = y * width + x;
    if (visited[pixelIndex] || !isPixelRed(pixelIndex)) return;
    visited[pixelIndex] = 1;
    queue.push(pixelIndex);
  };

  for (let x = 0; x < width; x++) {
    enqueueIfOutsideRed(x, 0);
    enqueueIfOutsideRed(x, height - 1);
  }

  for (let y = 1; y < height - 1; y++) {
    enqueueIfOutsideRed(0, y);
    enqueueIfOutsideRed(width - 1, y);
  }

  for (let cursor = 0; cursor < queue.length; cursor++) {
    const pixelIndex = queue[cursor];
    const x = pixelIndex % width;
    const y = Math.floor(pixelIndex / width);
    data[(pixelIndex * 4) + 3] = 0;

    enqueueIfOutsideRed(x + 1, y);
    enqueueIfOutsideRed(x - 1, y);
    enqueueIfOutsideRed(x, y + 1);
    enqueueIfOutsideRed(x, y - 1);
  }
};

export const removeOutlyingPieces = (dataUrl, options = {}) => {
  const outputType = options.outputType ?? 'image/png';
  const alphaThreshold = options.alphaThreshold ?? 10;
  const minAreaPixels = options.minAreaPixels ?? 160;
  const minAreaRatio = options.minAreaRatio ?? 0.001;
  const keepLargestComponent = options.keepLargestComponent ?? false;

  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const { data } = imageData;
      const width = canvas.width;
      const height = canvas.height;
      const totalPixels = width * height;
      const visited = new Uint8Array(totalPixels);
      const queue = new Int32Array(totalPixels);
      const components = [];
      let queueLength = 0;
      let largestComponentIndex = -1;

      const isOpaque = pixelIndex => data[(pixelIndex * 4) + 3] > alphaThreshold;
      const enqueue = (pixelIndex, endRef) => {
        if (pixelIndex < 0 || pixelIndex >= totalPixels || visited[pixelIndex] || !isOpaque(pixelIndex)) return endRef;
        visited[pixelIndex] = 1;
        queue[endRef] = pixelIndex;
        return endRef + 1;
      };

      for (let pixelIndex = 0; pixelIndex < totalPixels; pixelIndex++) {
        if (visited[pixelIndex] || !isOpaque(pixelIndex)) continue;

        const start = queueLength;
        let cursor = start;
        let end = enqueue(pixelIndex, queueLength);

        while (cursor < end) {
          const current = queue[cursor];
          const x = current % width;
          const y = Math.floor(current / width);
          cursor++;

          if (x > 0) end = enqueue(current - 1, end);
          if (x < width - 1) end = enqueue(current + 1, end);
          if (y > 0) end = enqueue(current - width, end);
          if (y < height - 1) end = enqueue(current + width, end);
        }

        queueLength = end;
        const component = { start, end, size: end - start };
        components.push(component);

        if (
          largestComponentIndex === -1
          || component.size > components[largestComponentIndex].size
        ) {
          largestComponentIndex = components.length - 1;
        }
      }

      const largestSize = largestComponentIndex === -1 ? 0 : components[largestComponentIndex].size;
      const minimumArea = Math.max(minAreaPixels, Math.round(largestSize * minAreaRatio));

      components.forEach((component, componentIndex) => {
        const shouldRemove = keepLargestComponent
          ? componentIndex !== largestComponentIndex
          : component.size < minimumArea;

        if (!shouldRemove) return;

        for (let i = component.start; i < component.end; i++) {
          data[(queue[i] * 4) + 3] = 0;
        }
      });

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL(outputType));
    };
    img.src = dataUrl;
  });
};

export const resizeImage = (dataUrl, options = {}) => {
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const minDimension = options.minDimension ?? options.minLongestSide ?? 0;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const outputType = options.outputType ?? 'image/jpeg';
  const initialQuality = options.quality ?? 0.88;
  const minQuality = options.minQuality ?? 0.58;
  const qualityStep = options.qualityStep ?? 0.04;

  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      const longestSide = Math.max(width, height);
      let targetLongestSide = longestSide;
      if (maxDimension && targetLongestSide > maxDimension) {
        targetLongestSide = maxDimension;
      }
      if (minDimension && targetLongestSide < minDimension) {
        targetLongestSide = minDimension;
      }
      if (targetLongestSide !== longestSide) {
        const scale = targetLongestSide / longestSide;
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);

      if (outputType === 'image/png') {
        resolve(canvas.toDataURL('image/png'));
        return;
      }

      let quality = initialQuality;
      let result;
      do {
        result = canvas.toDataURL(outputType, quality);
        if (!maxBytes || result.length * 0.75 <= maxBytes) break;
        quality -= qualityStep;
      } while (quality > minQuality);
      resolve(result);
    };
    img.src = dataUrl;
  });
};

export const resizeForEbay = (dataUrl, outputType = 'image/jpeg', options = {}) => (
  resizeImage(dataUrl, { ...options, outputType })
);

const getImageMetrics = (dataUrl, options = {}) => (
  new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const maxDimension = options.maxDimension ?? 360;
      const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const { data } = ctx.getImageData(0, 0, width, height);
      const isRedPixel = options.isRedPixel ?? redBackgroundToleranceProfiles.borderCrop;
      const isWarmBorderPixel = options.isWarmBorderPixel ?? ((r, g, b) => (
        isRedPixel(r, g, b)
        || (r > 92 && g > 38 && g < 150 && b < 125 && r >= g * 0.92 && r > b * 1.12)
        || (r > 74 && g > 34 && g < 122 && b < 96 && r >= g * 0.82 && g >= b * 0.8)
      ));
      const edgeBand = Math.max(2, Math.round(Math.min(width, height) * (options.edgeBandRatio ?? 0.025)));

      let edgeRed = 0;
      let edgeWarm = 0;
      let edgeTotal = 0;
      let cornerRed = 0;
      let cornerWarm = 0;
      let cornerTotal = 0;
      const cornerBand = Math.max(edgeBand * 2, Math.round(Math.min(width, height) * 0.065));

      const countPixel = (x, y) => {
        const i = (y * width + x) * 4;
        const red = isRedPixel(data[i], data[i + 1], data[i + 2], data[i + 3]);
        const isEdge = x < edgeBand || x >= width - edgeBand || y < edgeBand || y >= height - edgeBand;
        const isCorner = (x < cornerBand || x >= width - cornerBand) && (y < cornerBand || y >= height - cornerBand);
        if (isEdge) {
          edgeTotal++;
          if (red) edgeRed++;
          if (isWarmBorderPixel(data[i], data[i + 1], data[i + 2], data[i + 3])) edgeWarm++;
        }
        if (isCorner) {
          cornerTotal++;
          if (red) cornerRed++;
          if (isWarmBorderPixel(data[i], data[i + 1], data[i + 2], data[i + 3])) cornerWarm++;
        }
      };

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) countPixel(x, y);
      }

      resolve({
        width: img.width,
        height: img.height,
        sampledWidth: width,
        sampledHeight: height,
        area: img.width * img.height,
        aspect: img.width / Math.max(1, img.height),
        edgeRedRatio: edgeTotal ? edgeRed / edgeTotal : 0,
        cornerRedRatio: cornerTotal ? cornerRed / cornerTotal : 0,
        edgeWarmRatio: edgeTotal ? edgeWarm / edgeTotal : 0,
        cornerWarmRatio: cornerTotal ? cornerWarm / cornerTotal : 0,
      });
    };
    img.onerror = () => resolve({
      width: 0,
      height: 0,
      sampledWidth: 0,
      sampledHeight: 0,
      area: 0,
      aspect: 1,
      edgeRedRatio: 1,
      cornerRedRatio: 1,
      edgeWarmRatio: 1,
      cornerWarmRatio: 1,
    });
    img.src = dataUrl;
  })
);

const analyzeCropMarginProfile = (dataUrl, options = {}) => (
  new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const maxDimension = options.maxDimension ?? 220;
      const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, width, height);
      const { data } = ctx.getImageData(0, 0, width, height);
      const activity = new Float32Array(width * height);

      const pixelIndex = (x, y) => (y * width + x) * 4;
      const getLum = (x, y) => {
        const idx = pixelIndex(x, y);
        return (data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114) / 255;
      };
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const idx = pixelIndex(x, y);
          const r = data[idx] / 255;
          const g = data[idx + 1] / 255;
          const b = data[idx + 2] / 255;
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = (r * 0.299) + (g * 0.587) + (b * 0.114);
          const saturation = max <= 0 ? 0 : (max - min) / max;
          const darkness = Math.max(0, 0.74 - lum);
          const gradX = x > 0 ? Math.abs(lum - getLum(x - 1, y)) : 0;
          const gradY = y > 0 ? Math.abs(lum - getLum(x, y - 1)) : 0;
          activity[y * width + x] = (saturation * 0.42) + (darkness * 0.34) + ((gradX + gradY) * 1.15);
        }
      }

      const rowActivity = y => {
        let total = 0;
        for (let x = 0; x < width; x += 1) total += activity[y * width + x];
        return total / width;
      };
      const colActivity = x => {
        let total = 0;
        for (let y = 0; y < height; y += 1) total += activity[y * width + x];
        return total / height;
      };
      const threshold = options.contentActivityThreshold ?? 0.082;
      const sustained = options.sustainedBands ?? 2;
      const findMargin = (count, sampleFn, reverse = false) => {
        let run = 0;
        for (let i = 0; i < count; i += 1) {
          const idx = reverse ? count - 1 - i : i;
          if (sampleFn(idx) >= threshold) {
            run += 1;
            if (run >= sustained) return Math.max(0, i - sustained + 1) / count;
          } else {
            run = 0;
          }
        }
        return 0.5;
      };
      const top = findMargin(height, rowActivity);
      const bottom = findMargin(height, rowActivity, true);
      const left = findMargin(width, colActivity);
      const right = findMargin(width, colActivity, true);
      const margins = [top, right, bottom, left];
      const minMargin = Math.min(...margins);
      const maxMargin = Math.max(...margins);
      const sideAverage = (left + right) / 2;
      const topAverage = top;
      const preferredMin = options.preferredMinMargin ?? 0.018;
      const preferredMax = options.preferredMaxMargin ?? 0.105;
      const bottomPreferredMax = options.bottomPreferredMaxMargin ?? 0.095;
      const edgeTouchRisk = margins.reduce((total, margin) => (
        total + Math.max(0, preferredMin - margin) / preferredMin
      ), 0) / margins.length;
      const oversizedMarginRisk = margins.reduce((total, margin) => (
        total + Math.max(0, margin - preferredMax) / preferredMax
      ), 0) / margins.length;
      const bottomEmptyRisk = Math.max(
        Math.max(0, bottom - bottomPreferredMax) / bottomPreferredMax,
        Math.max(0, bottom - Math.max(topAverage, sideAverage) - 0.045) / 0.12,
      );

      resolve({
        top,
        right,
        bottom,
        left,
        minMargin,
        maxMargin,
        edgeTouchRisk,
        oversizedMarginRisk,
        bottomEmptyRisk,
      });
    };
    img.onerror = () => resolve({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      minMargin: 0,
      maxMargin: 0,
      edgeTouchRisk: 1,
      oversizedMarginRisk: 0,
      bottomEmptyRisk: 0,
    });
    img.src = dataUrl;
  })
);

const autoRotateEnsemble = async (dataUrl, options = {}) => {
  const rotateOptions = options.rotateOptions ?? {};
  const scoreOptions = options.textOrientationOptions ?? {};
  const candidateDegrees = options.candidateDegrees ?? [0, 90, 180, 270];
  const startedAt = getPerformanceNow();
  const candidates = await Promise.all(candidateDegrees.map(async degrees => {
    const candidateStartedAt = getPerformanceNow();
    const rotated = degrees === 0 ? dataUrl : await rotateImage(dataUrl, degrees, rotateOptions);
    const [textScore, metrics] = await Promise.all([
      scoreReadableTextOrientation(rotated, scoreOptions),
      getImageMetrics(rotated, { maxDimension: 160 }),
    ]);
    return {
      id: `rotate-${degrees}`,
      name: `${degrees} degrees`,
      library: degrees === 0 ? 'browser-canvas/native' : 'browser-canvas/rotate',
      method: degrees === 0 ? 'identity' : 'canvas-transform',
      degrees,
      dataUrl: rotated,
      output: rotated,
      textScore,
      score: textScore.total,
      metrics,
      durationMs: getPerformanceNow() - candidateStartedAt,
    };
  }));

  const original = candidates.find(candidate => candidate.degrees === 0) ?? candidates[0];
  const aiPickDegrees = await (async () => {
    if (typeof options.aiOrientationResolver !== 'function') return null;
    try {
      const composite = await createOrientationCompositeDataUrl(dataUrl, options.compositeOptions);
      const result = await options.aiOrientationResolver(composite);
      const degrees = ((Number(result?.degrees ?? 0) % 360) + 360) % 360;
      const confidence = Number(result?.confidence ?? 0);
      if (![0, 90, 180, 270].includes(degrees) || confidence < (options.aiMinimumConfidence ?? 0.68)) return null;
      return {
        degrees,
        confidence,
        reason: result?.reason ?? 'AI orientation resolver',
      };
    } catch {
      return null;
    }
  })();

  const minimumScore = options.minimumScore ?? scoreOptions.minimumScore ?? 120;
  const originalTotal = Math.max(1, original?.textScore?.total ?? 1);
  const bestTextTotal = Math.max(...candidates.map(candidate => candidate.textScore.total), 1);
  const tallOriginal = original && original.metrics.height > original.metrics.width * (options.tallRatio ?? 1.12);
  const preferredShapeDegrees = String(options.direction ?? 'ccw').toLowerCase() === 'cw' ? 90 : 270;

  const scoreTextStructure = candidate => {
    const text = candidate.textScore;
    const topBias = text.upperHorizontalTextPixels / Math.max(1, text.lowerHorizontalTextPixels);
    const score = text.total + (text.horizontalStructure * 0.28) - (text.verticalStructure * 0.2);
    const currentPenalty = candidate.degrees !== 0 && score < minimumScore ? 120 : 0;
    const upsideDownPenalty = candidate.degrees === 180 && topBias < 1.25 ? 180 : 0;
    return score - currentPenalty - upsideDownPenalty;
  };
  const scoreLayoutGeometry = candidate => {
    const landscapeReward = candidate.metrics.width >= candidate.metrics.height ? 55 : 0;
    const tallFixReward = tallOriginal && candidate.degrees === preferredShapeDegrees ? 40 : 0;
    const originalReward = candidate.degrees === 0 ? 18 : 0;
    const aspectComfort = -Math.abs(candidate.metrics.aspect - 1.42) * 12;
    return landscapeReward + tallFixReward + originalReward + aspectComfort;
  };
  const scoreTextConfidenceGain = candidate => {
    const textGain = candidate.textScore.total / originalTotal;
    const horizontalGain = candidate.textScore.horizontalStructure / Math.max(1, original?.textScore?.horizontalStructure ?? 1);
    const weakRotationPenalty = candidate.degrees !== 0 && textGain < 1.18 ? 65 : 0;
    const originalStabilityReward = candidate.degrees === 0 ? 18 : 0;
    return (textGain * 85) + (horizontalGain * 22) + originalStabilityReward - weakRotationPenalty;
  };
  const scoreReadingBias = candidate => {
    const text = candidate.textScore;
    const upperBias = text.upperHorizontalTextPixels / Math.max(1, text.lowerHorizontalTextPixels);
    const topBias = text.upperTextPixels / Math.max(1, text.lowerTextPixels);
    const upsideDownPenalty = candidate.degrees === 180 && upperBias < 1.35 ? 120 : 0;
    return (upperBias * 34) + (topBias * 18) + (text.total / Math.max(1, bestTextTotal) * 45) - upsideDownPenalty;
  };
  const scoreRotationRisk = candidate => {
    const textGain = candidate.textScore.total / originalTotal;
    const originalReward = candidate.degrees === 0 ? 75 : 0;
    const strongEvidenceReward = candidate.degrees !== 0 && textGain >= 1.45 ? 95 : 0;
    const moderateEvidenceReward = candidate.degrees !== 0 && textGain >= 1.25 ? 38 : 0;
    const weakFlipPenalty = candidate.degrees !== 0 && textGain < 1.25 ? 85 : 0;
    return originalReward + strongEvidenceReward + moderateEvidenceReward - weakFlipPenalty;
  };
  const scoreSemanticGuard = candidate => {
    if (aiPickDegrees) {
      const aiReward = candidate.degrees === aiPickDegrees.degrees ? 100 * aiPickDegrees.confidence : 0;
      const localBackup = candidate.textScore.total / Math.max(1, originalTotal);
      return aiReward + localBackup;
    }
    const text = candidate.textScore;
    const currentRatio = text.total / originalTotal;
    const upperBias = text.upperTextPixels / Math.max(1, text.lowerTextPixels);
    const originalReward = candidate.degrees === 0 ? 28 : 0;
    const upsideDownPenalty = candidate.degrees === 180 && currentRatio < 1.9 ? 80 : 0;
    return (currentRatio * 70) + (upperBias * 14) + originalReward - upsideDownPenalty;
  };

  const useLayoutPrimaryRotation = options.rotationDecisionMode !== 'weighted-text';
  let decision = chooseByWeightedJudges('rotate', candidates, useLayoutPrimaryRotation ? [
    {
      name: 'layout-geometry',
      weight: options.layoutGeometryWeight ?? 1,
      reason: 'primary rotation signal; current feedback shows this outperforms text-heavy rotation judges',
      score: scoreLayoutGeometry,
    },
  ] : [
    {
      name: 'layout-geometry',
      weight: options.layoutGeometryWeight ?? 1.6,
      reason: 'primary orientation signal based on brochure geometry and observed feedback accuracy',
      score: scoreLayoutGeometry,
    },
    {
      name: 'rotation-risk-control',
      weight: options.rotationRiskWeight ?? 0.45,
      reason: 'small original-orientation prior and weak-evidence rotation guard',
      score: scoreRotationRisk,
    },
    {
      name: 'semantic-guard',
      weight: options.semanticGuardWeight ?? 0.35,
      reason: 'supporting semantic/text proxy or AI orientation when available',
      score: scoreSemanticGuard,
    },
    {
      name: 'text-structure',
      weight: options.textStructureWeight ?? 0.25,
      reason: 'supporting readable text structure signal',
      score: scoreTextStructure,
    },
    {
      name: 'text-confidence-gain',
      weight: options.textConfidenceGainWeight ?? 0.25,
      reason: 'supporting score for rotations that improve readable text confidence',
      score: scoreTextConfidenceGain,
    },
    {
      name: 'reading-bias',
      weight: options.readingBiasWeight ?? 0.2,
      reason: 'small support for top-heavy title/text placement',
      score: scoreReadingBias,
    },
  ], {
    fallbackId: original?.id,
    pickCount: options.pickCount ?? 2,
    minimumPointLead: options.minimumPointLead ?? 0,
  });
  decision.record.rotationDecisionMode = useLayoutPrimaryRotation ? 'layout-primary' : 'weighted-text';
  decision = useLayoutPrimaryRotation
    ? applyRotation180SafetyGuard(decision, candidates, options)
    : applyRotationFeedbackBias(decision, candidates, options);
  decision.record.durationMs = Math.round(getPerformanceNow() - startedAt);
  decision.record = await attachCandidatePreviews(decision.record, candidates, options);
  recordImageProcessingSelection(decision.record, options);

  return {
    output: decision.winner?.output ?? dataUrl,
    record: decision.record,
  };
};

const cropWithOptionalSmartcrop = async (dataUrl, options = {}) => {
  const smartcrop = await loadOptionalSmartcrop();
  if (!smartcrop?.crop) return null;

  const img = await loadImageElement(dataUrl);
  const targetAspect = options.targetAspect ?? (img.width / Math.max(1, img.height));
  const targetWidth = Math.max(1, Math.round(Math.min(img.width, img.height * targetAspect)));
  const targetHeight = Math.max(1, Math.round(targetWidth / targetAspect));
  const result = await smartcrop.crop(img, {
    width: targetWidth,
    height: Math.min(img.height, targetHeight),
    minScale: options.minScale ?? 0.78,
    ruleOfThirds: options.ruleOfThirds ?? false,
  });
  const crop = result?.topCrop;
  if (!crop || crop.width <= 0 || crop.height <= 0) return null;

  const paddingRatio = options.contentPaddingRatio ?? 0.035;
  const padX = Math.round(img.width * paddingRatio);
  const padY = Math.round(img.height * paddingRatio);
  return cropImageRect(dataUrl, {
    x: Math.max(0, crop.x - padX),
    y: Math.max(0, crop.y - padY),
    width: Math.min(img.width, crop.width + padX * 2),
    height: Math.min(img.height, crop.height + padY * 2),
  }, options);
};

const cropWithOptionalOpenCv = async (dataUrl, options = {}) => {
  const cv = await loadOptionalOpenCv();
  if (!cv?.matFromImageData) return null;

  const img = await loadImageElement(dataUrl);
  const maxDimension = options.maxDimension ?? 700;
  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);

  let src;
  let gray;
  let edges;
  let contours;
  let hierarchy;
  try {
    src = cv.matFromImageData(imageData);
    gray = new cv.Mat();
    edges = new cv.Mat();
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
    cv.Canny(gray, edges, options.lowThreshold ?? 45, options.highThreshold ?? 130);
    contours = new cv.MatVector();
    hierarchy = new cv.Mat();
    cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

    let bestRect = null;
    let bestArea = 0;
    for (let index = 0; index < contours.size(); index++) {
      const contour = contours.get(index);
      const rect = cv.boundingRect(contour);
      const area = rect.width * rect.height;
      contour.delete();
      if (area <= bestArea) continue;
      if (area < width * height * (options.minimumContourAreaRatio ?? 0.08)) continue;
      bestArea = area;
      bestRect = rect;
    }

    if (!bestRect) return null;
    const padX = Math.round(width * (options.contentPaddingRatio ?? 0.045));
    const padY = Math.round(height * (options.contentPaddingRatio ?? 0.045));
    const scaledRect = {
      x: Math.max(0, (bestRect.x - padX) / scale),
      y: Math.max(0, (bestRect.y - padY) / scale),
      width: Math.min(width, bestRect.width + padX * 2) / scale,
      height: Math.min(height, bestRect.height + padY * 2) / scale,
    };
    return cropImageRect(dataUrl, scaledRect, options);
  } catch {
    return null;
  } finally {
    src?.delete?.();
    gray?.delete?.();
    edges?.delete?.();
    contours?.delete?.();
    hierarchy?.delete?.();
  }
};

const cropRedBorderEnsemble = async (dataUrl, options = {}) => {
  const startedAt = getPerformanceNow();
  const [originalMetrics, originalMarginProfile] = await Promise.all([
    getImageMetrics(dataUrl),
    analyzeCropMarginProfile(dataUrl, options.marginProfileOptions),
  ]);
  const cropImageCategory = classifyCropImage(originalMetrics, originalMarginProfile);
  const isWideCropCategory = cropImageCategory === 'wide-horizontal' || cropImageCategory === 'wide-horizontal-bottom-gutter';
  const isWarmBorderCategory = cropImageCategory === 'red-brown-border-conflict';
  const isRiskCategory = isWideCropCategory || isWarmBorderCategory;
  const baseOptions = { ...options };
  delete baseOptions.enabled;
  delete baseOptions.candidates;
  delete baseOptions.method;
  delete baseOptions.onSelectionRecord;
  delete baseOptions.logSelectionRecords;

  const defaultCandidates = [
    {
      name: 'original-safety',
      library: 'browser-canvas/native',
      scoreBoost: -42,
      fallbackOnly: true,
      options: null,
    },
    {
      name: 'red-content-bounds',
      library: 'image-data/red-mask',
      scoreBoost: -18,
      dormant: true,
      options: {
        ...baseOptions,
        method: 'content-bounds',
        toleranceProfile: 'default',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.045),
      },
    },
    {
      name: 'smartcrop-saliency',
      library: 'smartcrop/lazy',
      scoreBoost: -4,
      optional: true,
      heavy: true,
      runner: cropWithOptionalSmartcrop,
      options: {
        ...baseOptions,
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.04),
      },
    },
    {
      name: 'opencv-contour',
      library: 'opencv-js/lazy',
      scoreBoost: 2,
      optional: true,
      heavy: true,
      runner: cropWithOptionalOpenCv,
      options: {
        ...baseOptions,
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.045),
      },
    },
    {
      name: 'edge-background-balanced',
      library: 'image-data/flood-fill',
      scoreBoost: 8,
      options: {
        ...baseOptions,
        method: 'edge-background',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.052),
        edgeBackgroundCleanupLineThreshold: 0.56,
        edgeBackgroundCleanupSegmentThreshold: 0.76,
        edgeBackgroundCleanupMaxTrimRatio: 0.16,
      },
    },
    {
      name: 'edge-background-conservative',
      library: 'image-data/flood-fill',
      scoreBoost: 18,
      options: {
        ...baseOptions,
        method: 'edge-background',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.06),
        edgeBackgroundCleanupLineThreshold: 0.62,
        edgeBackgroundCleanupSegmentThreshold: 0.82,
        edgeBackgroundCleanupMaxTrimRatio: 0.12,
      },
    },
    {
      name: 'edge-background-soft-guard',
      library: 'image-data/flood-fill',
      scoreBoost: 6,
      options: {
        ...baseOptions,
        method: 'edge-background',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.072),
        edgeBackgroundCleanupLineThreshold: 0.66,
        edgeBackgroundCleanupSegmentThreshold: 0.86,
        edgeBackgroundCleanupMaxTrimRatio: 0.09,
      },
    },
    {
      name: 'edge-background-aggressive',
      library: 'image-data/flood-fill',
      scoreBoost: 4,
      experimental: true,
      options: {
        ...baseOptions,
        method: 'edge-background',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.038),
        edgeBackgroundCleanupLineThreshold: 0.48,
        edgeBackgroundCleanupSegmentThreshold: 0.66,
        edgeBackgroundCleanupMaxTrimRatio: 0.22,
      },
    },
    {
      name: 'shape-tight-rectangle',
      library: 'canvas/contrast-scan',
      scoreBoost: 8,
      experimental: true,
      options: {
        ...baseOptions,
        method: 'edge-contrast-rectangle',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.04),
        contrastSearchRatio: 0.26,
        contrastBandSize: 4,
        contrastSampleStep: 4,
        contrastMinimumScore: 11,
        contrastStrongPixelDistance: 26,
      },
    },
    {
      name: 'shape-balanced-rectangle',
      library: 'canvas/contrast-scan',
      scoreBoost: 12,
      options: {
        ...baseOptions,
        method: 'edge-contrast-rectangle',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.052),
        contrastSearchRatio: 0.3,
        contrastBandSize: 5,
        contrastSampleStep: 5,
        contrastMinimumScore: 9,
      },
    },
    {
      name: 'shape-margin-rectangle',
      library: 'canvas/contrast-scan',
      scoreBoost: 9,
      options: {
        ...baseOptions,
        method: 'edge-contrast-rectangle',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.068),
        contrastSearchRatio: 0.34,
        contrastBandSize: 6,
        contrastSampleStep: 6,
        contrastMinimumScore: 8,
        contrastStrongPixelDistance: 22,
      },
    },
    {
      name: 'shape-wide-rectangle',
      library: 'canvas/contrast-scan',
      scoreBoost: 14,
      experimental: true,
      options: {
        ...baseOptions,
        method: 'edge-contrast-rectangle',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.058),
        contrastSearchRatio: 0.38,
        contrastBandSize: 7,
        contrastSampleStep: 6,
        contrastMinimumScore: 8,
        contrastStrongPixelDistance: 20,
      },
    },
    {
      name: 'shape-deep-rectangle',
      library: 'canvas/contrast-scan',
      scoreBoost: 6,
      experimental: true,
      options: {
        ...baseOptions,
        method: 'edge-contrast-rectangle',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.06),
        contrastSearchRatio: 0.45,
        contrastBandSize: 8,
        contrastSampleStep: 7,
        contrastMinimumScore: 7,
        contrastStrongPixelDistance: 18,
      },
    },
    {
      name: 'directional-red-line-scan',
      library: 'image-data/directional-scan',
      scoreBoost: -8,
      options: {
        ...baseOptions,
        method: 'directional-edge-scan',
        contentPaddingRatio: Math.max(baseOptions.contentPaddingRatio ?? DEFAULT_BORDER_CROP_CONTENT_PADDING_RATIO, 0.048),
      },
    },
    {
      name: 'simple-red-row-column-scan',
      library: 'image-data/row-column-scan',
      scoreBoost: -2,
      experimental: true,
      options: {
        ...baseOptions,
        method: 'edge-scan',
        restorePaddingRatio: Math.max(baseOptions.restorePaddingRatio ?? 0.05, 0.055),
      },
    },
  ];

  const candidates = options.candidates ?? defaultCandidates.filter(candidate => (
    (!candidate.heavy || options.enableHeavyCandidates)
    && (!candidate.experimental || options.enableExperimentalCandidates)
    && (!candidate.dormant || options.enableDormantCandidates)
  ));
  const evaluated = (await Promise.all(candidates.map(async candidate => {
    const candidateStartedAt = getPerformanceNow();
    const output = candidate.runner
      ? await candidate.runner(dataUrl, candidate.options ?? candidate)
      : candidate.options === null
        ? dataUrl
        : await cropRedBorder(dataUrl, candidate.options ?? candidate);
    if (!output) {
      return {
        id: `crop-${candidate.name ?? 'candidate'}`,
        name: candidate.name ?? 'candidate',
        library: candidate.library ?? 'unknown',
        method: candidate.options?.method ?? candidate.method ?? 'optional-skipped',
        skipped: true,
        skipReason: 'optional library unavailable or no crop found',
        output: dataUrl,
        metrics: originalMetrics,
        marginProfile: {
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          minMargin: 0,
          maxMargin: 0,
          edgeTouchRisk: 1,
          oversizedMarginRisk: 0,
          bottomEmptyRisk: 0,
        },
        areaRatio: 1,
        score: -Infinity,
        scoreBoost: candidate.scoreBoost ?? 0,
        durationMs: getPerformanceNow() - candidateStartedAt,
      };
    }
    const [metrics, marginProfile] = await Promise.all([
      getImageMetrics(output),
      analyzeCropMarginProfile(output, options.marginProfileOptions),
    ]);
    const areaRatio = originalMetrics.area ? metrics.area / originalMetrics.area : 1;
    const tooSmallPenalty = areaRatio < (options.minimumAreaRatio ?? 0.48)
      ? ((options.minimumAreaRatio ?? 0.48) - areaRatio) * 220
      : 0;
    const conservativeAreaPenalty = areaRatio < (options.preferredMinimumAreaRatio ?? 0.62)
      ? ((options.preferredMinimumAreaRatio ?? 0.62) - areaRatio) * 55
      : 0;
    const tooLargePenalty = areaRatio > 0.98 ? 10 : 0;
    const aspectPenalty = Math.abs(metrics.aspect - originalMetrics.aspect) > 0.42 ? 18 : 0;
    const cropReward = Math.min(14, Math.max(0, 1 - areaRatio) * 28);
    const marginPenalty = (marginProfile.edgeTouchRisk * 70)
      + (marginProfile.oversizedMarginRisk * 42)
      + (marginProfile.bottomEmptyRisk * 46);
    const score = 100 - tooSmallPenalty - conservativeAreaPenalty - tooLargePenalty - aspectPenalty - marginPenalty + cropReward + (candidate.scoreBoost ?? 0);
    return {
      id: `crop-${candidate.name ?? 'candidate'}`,
      name: candidate.name ?? 'candidate',
      library: candidate.library ?? 'unknown',
      method: candidate.options?.method ?? candidate.method ?? 'identity',
      output,
      metrics,
      marginProfile,
      areaRatio,
      score,
      scoreBoost: candidate.scoreBoost ?? 0,
      durationMs: getPerformanceNow() - candidateStartedAt,
    };
  }))).filter(candidate => !candidate.skipped || options.includeSkippedCandidates);

  const original = evaluated.find(candidate => candidate.name === 'original-safety') ?? evaluated[0];
  const minimumAreaRatio = options.minimumAreaRatio ?? 0.48;
  const preferredMinimumAreaRatio = options.preferredMinimumAreaRatio ?? 0.62;
  const cropReliability = candidate => {
    if (isRiskCategory) {
      switch (candidate.name) {
        case 'edge-background-balanced':
          return isWideCropCategory ? 112 : 108;
        case 'edge-background-conservative':
          return isWideCropCategory ? 102 : 104;
        case 'edge-background-soft-guard':
          return 88;
        case 'directional-red-line-scan':
          return isWideCropCategory ? 58 : 34;
        case 'shape-margin-rectangle':
          return 42;
        case 'shape-balanced-rectangle':
          return 18;
        case 'shape-wide-rectangle':
          return isWideCropCategory ? 36 : 12;
        case 'original-safety':
          return -28;
        default:
          return 0;
      }
    }
    switch (candidate.name) {
      case 'shape-balanced-rectangle':
        return 100;
      case 'shape-margin-rectangle':
        return 88;
      case 'shape-wide-rectangle':
        return 72;
      case 'edge-background-conservative':
        return 72;
      case 'edge-background-balanced':
        return 62;
      case 'edge-background-soft-guard':
        return 56;
      case 'directional-red-line-scan':
        return 8;
      case 'red-content-bounds':
        return -28;
      case 'original-safety':
        return -36;
      default:
        return 0;
    }
  };
  const borderCompletenessScore = candidate => {
    const profile = candidate.marginProfile ?? {};
    const edgeTouchPenalty = (profile.edgeTouchRisk ?? 0) * 145;
    const zeroSidePenalty = (profile.minMargin ?? 0) < 0.012 ? 70 : 0;
    const aspectPenalty = Math.abs(candidate.metrics.aspect - originalMetrics.aspect) * 34;
    const dangerousAreaPenalty = candidate.areaRatio < minimumAreaRatio ? 130 : 0;
    return 145 - edgeTouchPenalty - zeroSidePenalty - aspectPenalty - dangerousAreaPenalty;
  };
  const marginBalanceScore = candidate => {
    const profile = candidate.marginProfile ?? {};
    const margins = [profile.top ?? 0, profile.right ?? 0, profile.bottom ?? 0, profile.left ?? 0];
    const mean = margins.reduce((total, margin) => total + margin, 0) / Math.max(1, margins.length);
    const imbalance = margins.reduce((total, margin) => total + Math.abs(margin - mean), 0) / Math.max(1, margins.length);
    const oversizedPenalty = (profile.oversizedMarginRisk ?? 0) * 115;
    const bottomPenalty = (profile.bottomEmptyRisk ?? 0) * 130;
    const touchPenalty = (profile.edgeTouchRisk ?? 0) * 74;
    const tooTightPenalty = (profile.minMargin ?? 0) < 0.018 ? 38 : 0;
    return 150 - (imbalance * 410) - oversizedPenalty - bottomPenalty - touchPenalty - tooTightPenalty;
  };

  const judges = [
    {
      name: 'historical-reliability',
      weight: isRiskCategory ? 0.45 : 0.7,
      reason: isRiskCategory
        ? 'uses bucket-specific feedback to prefer flood-fill crops on wide or warm-border images'
        : 'keeps feedback-derived family preference as a weak prior only; border and margin geometry must approve the crop',
      score: candidate => cropReliability(candidate),
    },
    {
      name: 'category-fit',
      weight: isRiskCategory ? 1.35 : 0.35,
      reason: 'routes known crop failure buckets toward candidate families that human corrections select more often',
      score: candidate => {
        const usefulCrop = Math.max(0, 1 - candidate.areaRatio);
        const bottomPenalty = (candidate.marginProfile?.bottomEmptyRisk ?? 0) * (isWideCropCategory ? 165 : 84);
        const oversizedPenalty = (candidate.marginProfile?.oversizedMarginRisk ?? 0) * 72;
        const edgePenalty = (candidate.marginProfile?.edgeTouchRisk ?? 0) * 82;
        const redResidualPenalty = isWarmBorderCategory
          ? ((candidate.metrics.edgeWarmRatio ?? candidate.metrics.edgeRedRatio ?? 0) * 130)
            + ((candidate.metrics.cornerWarmRatio ?? candidate.metrics.cornerRedRatio ?? 0) * 120)
          : 0;
        const usefulCropReward = Math.min(40, usefulCrop * (isWideCropCategory ? 160 : 120));
        return cropReliability(candidate)
          + usefulCropReward
          - bottomPenalty
          - oversizedPenalty
          - edgePenalty
          - redResidualPenalty;
      },
    },
    {
      name: 'border-completeness',
      weight: isRiskCategory ? 1.05 : 1.55,
      reason: 'requires a complete visible border around the brochure and penalizes crops that press content against any edge',
      score: borderCompletenessScore,
    },
    {
      name: 'margin-band-balance',
      weight: isRiskCategory ? 0.95 : 1.35,
      reason: 'penalizes oversized empty margins in any direction, with extra pressure against bottom-heavy gutters',
      score: marginBalanceScore,
    },
    {
      name: 'contrast-rectangle-fit',
      weight: isRiskCategory ? 0.42 : 0.95,
      reason: 'uses contrast-scan rectangle detection only when border completeness and margin balance stay safe',
      score: candidate => {
        const isContrast = candidate.library === 'canvas/contrast-scan';
        const aspectDelta = Math.abs(candidate.metrics.aspect - originalMetrics.aspect);
        const usefulCrop = Math.max(0, 1 - candidate.areaRatio);
        const targetCrop = 0.13;
        const cropFitPenalty = Math.abs(usefulCrop - targetCrop) * 92;
        const overCropPenalty = candidate.areaRatio < preferredMinimumAreaRatio ? 70 : 0;
        const nonContrastPenalty = isContrast ? 0 : 46;
        const edgePenalty = (candidate.marginProfile?.edgeTouchRisk ?? 0) * 120;
        const oversizedPenalty = (candidate.marginProfile?.oversizedMarginRisk ?? 0) * 74;
        const bottomPenalty = (candidate.marginProfile?.bottomEmptyRisk ?? 0) * 80;
        return cropReliability(candidate)
          + (usefulCrop * 72)
          - (aspectDelta * 78)
          - cropFitPenalty
          - overCropPenalty
          - nonContrastPenalty
          - edgePenalty
          - oversizedPenalty
          - bottomPenalty
          + (candidate.scoreBoost ?? 0);
      },
    },
    {
      name: 'flood-fill-background-fit',
      weight: isRiskCategory ? 1.45 : 0.95,
      reason: 'keeps flood-fill as the secondary background-tracing judge for connected edge/corner cleanup',
      score: candidate => {
        const edgeImprovement = Math.max(0, originalMetrics.edgeRedRatio - candidate.metrics.edgeRedRatio);
        const cornerImprovement = Math.max(0, originalMetrics.cornerRedRatio - candidate.metrics.cornerRedRatio);
        const floodFillAlignment = scoreConservativeFloodFillPattern(candidate, originalMetrics, options);
        const nonFloodPenalty = candidate.library !== 'image-data/flood-fill' ? 46 : 0;
        return floodFillAlignment + (edgeImprovement * 110) + (cornerImprovement * 125) + cropReliability(candidate) - nonFloodPenalty;
      },
    },
    {
      name: 'content-safety',
      weight: 1.15,
      reason: 'keeps enough brochure content and rejects dangerous crops',
      score: candidate => {
        const tooSmallPenalty = candidate.areaRatio < minimumAreaRatio ? 220 : 0;
        const preferredPenalty = candidate.areaRatio < preferredMinimumAreaRatio
          ? (preferredMinimumAreaRatio - candidate.areaRatio) * 130
          : 0;
        const aspectPenalty = Math.abs(candidate.metrics.aspect - originalMetrics.aspect) * 55;
        const fallbackPenalty = candidate.name === 'original-safety' ? 36 : 0;
        const edgeTouchPenalty = (candidate.marginProfile?.edgeTouchRisk ?? 0) * 105;
        return 160 - tooSmallPenalty - preferredPenalty - aspectPenalty - fallbackPenalty - edgeTouchPenalty;
      },
    },
    {
      name: 'crop-efficiency',
      weight: 0.9,
      reason: 'prefers useful background removal without tiny or excessive crops',
      score: candidate => {
        const usefulCrop = Math.max(0, 1 - candidate.areaRatio);
        const targetCrop = candidate.library === 'image-data/flood-fill' ? 0.11 : 0.13;
        const efficiencyPenalty = Math.abs(usefulCrop - targetCrop) * 120;
        const leftoverPenalty = (candidate.metrics.edgeRedRatio * 70) + (candidate.metrics.cornerRedRatio * 45);
        const noCropPenalty = candidate.areaRatio > 0.985 ? 44 : 0;
        const overCropPenalty = candidate.areaRatio < minimumAreaRatio ? 160 : 0;
        const oversizedMarginPenalty = (candidate.marginProfile?.oversizedMarginRisk ?? 0) * 90;
        const bottomPenalty = (candidate.marginProfile?.bottomEmptyRisk ?? 0) * 112;
        return 140 - efficiencyPenalty - leftoverPenalty - noCropPenalty - overCropPenalty - oversizedMarginPenalty - bottomPenalty + (candidate.scoreBoost ?? 0);
      },
    },
    {
      name: 'contrast-rectangle-backstop',
      weight: isRiskCategory ? 0.35 : 0.9,
      reason: 'backs up contrast-scan preference with a simpler rectangle quality check',
      score: candidate => {
        const isContrast = candidate.library === 'canvas/contrast-scan';
        const aspectDelta = Math.abs(candidate.metrics.aspect - originalMetrics.aspect);
        const usefulCrop = Math.max(0, 1 - candidate.areaRatio);
        const contrastReward = isContrast ? 76 : 0;
        const overCropPenalty = candidate.areaRatio < preferredMinimumAreaRatio ? 60 : 0;
        const edgePenalty = (candidate.marginProfile?.edgeTouchRisk ?? 0) * 110;
        const bottomPenalty = (candidate.marginProfile?.bottomEmptyRisk ?? 0) * 75;
        return contrastReward + (usefulCrop * 45) - (aspectDelta * 70) - overCropPenalty - edgePenalty - bottomPenalty + (candidate.scoreBoost ?? 0);
      },
    },
    {
      name: 'residual-background-cleanup',
      weight: isRiskCategory ? 1.05 : 0.85,
      reason: 'penalizes remaining edge/corner background after the crop',
      score: candidate => {
        const cropAmount = Math.max(0, 1 - candidate.areaRatio);
        const remainingPenalty = (candidate.metrics.edgeRedRatio * 125) + (candidate.metrics.cornerRedRatio * 160);
        const overCropPenalty = candidate.areaRatio < minimumAreaRatio ? 140 : 0;
        const marginPenalty = ((candidate.marginProfile?.edgeTouchRisk ?? 0) * 82)
          + ((candidate.marginProfile?.oversizedMarginRisk ?? 0) * 70)
          + ((candidate.marginProfile?.bottomEmptyRisk ?? 0) * 86);
        return (cropAmount * 58) - remainingPenalty - overCropPenalty - marginPenalty + cropReliability(candidate) * 0.16;
      },
    },
  ];

  let decision = chooseByWeightedJudges('crop', evaluated, judges, {
    fallbackId: original?.id,
    pickCount: 3,
    minimumPointLead: options.minimumPointLead ?? 0,
  });
  decision.record.cropImageCategory = cropImageCategory;
  decision.record.originalMetrics = {
    width: originalMetrics.width,
    height: originalMetrics.height,
    aspect: originalMetrics.aspect,
    edgeRedRatio: originalMetrics.edgeRedRatio,
    cornerRedRatio: originalMetrics.cornerRedRatio,
    edgeWarmRatio: originalMetrics.edgeWarmRatio,
    cornerWarmRatio: originalMetrics.cornerWarmRatio,
  };
  decision.record.originalMarginProfile = {
    top: originalMarginProfile.top,
    right: originalMarginProfile.right,
    bottom: originalMarginProfile.bottom,
    left: originalMarginProfile.left,
    minMargin: originalMarginProfile.minMargin,
    maxMargin: originalMarginProfile.maxMargin,
    edgeTouchRisk: originalMarginProfile.edgeTouchRisk,
    oversizedMarginRisk: originalMarginProfile.oversizedMarginRisk,
    bottomEmptyRisk: originalMarginProfile.bottomEmptyRisk,
  };
  decision.record.durationMs = Math.round(getPerformanceNow() - startedAt);
  decision.record = await attachCandidatePreviews(decision.record, evaluated, options);
  recordImageProcessingSelection(decision.record, options);

  return {
    output: decision.winner?.output ?? dataUrl,
    record: decision.record,
  };
};

export const processImageDataUrl = async (dataUrl, options = {}) => {
  let output = dataUrl;

  if (options.applyOrientation) {
    output = await applyExifOrientation(output, options.orientation ?? readExifOrientation(output), options.orientationOptions);
  }

  if (options.resizeBeforeProcessing) {
    output = await resizeImage(output, options.earlyResizeOptions ?? options.resizeOptions);
  }

  if (options.cropEnsemble) {
    const result = await cropRedBorderEnsemble(output, {
      ...(options.cropRedBorderOptions ?? {}),
      onSelectionRecord: options.onSelectionRecord,
      logSelectionRecords: options.logSelectionRecords,
      includeCandidateImages: options.includeCandidateImages,
      candidatePreviewOptions: options.candidatePreviewOptions,
    });
    output = result.output;
  } else if (options.cropRedBorder) {
    output = await cropRedBorder(output, options.cropRedBorderOptions);
  }

  if (options.rotateEnsemble) {
    const result = await autoRotateEnsemble(output, {
      ...(options.autoRotateLandscapeOptions ?? {}),
      ...(options.rotateEnsembleOptions ?? {}),
      onSelectionRecord: options.onSelectionRecord,
      logSelectionRecords: options.logSelectionRecords,
      includeCandidateImages: options.includeCandidateImages,
      candidatePreviewOptions: options.candidatePreviewOptions,
    });
    output = result.output;
  } else if (options.autoRotateLandscape) {
    output = await autoRotateLandscape(output, options.autoRotateLandscapeOptions);
  }

  if (options.resizeBeforeRedRemoval) {
    output = await resizeImage(output, options.resizeOptions);
  }

  if (options.removeRedBackground) {
    output = await removeRedBackground(output, options.removeRedBackgroundOptions);
  }

  if (options.removeOutlyingPieces) {
    output = await removeOutlyingPieces(output, options.removeOutlyingPiecesOptions);
  }

  if (options.resize && !options.resizeBeforeRedRemoval) {
    output = await resizeImage(output, options.resizeOptions);
  }

  return output;
};

export const processListingImageDataUrl = (dataUrl, options = {}) => (
  processImageDataUrl(dataUrl, {
    applyOrientation: true,
    resizeBeforeProcessing: options.resizeBeforeProcessing ?? true,
    earlyResizeOptions: {
      maxDimension: options.earlyResizeOptions?.maxDimension ?? options.resizeOptions?.earlyMaxDimension ?? EBAY_PROCESSING_MAX_DIMENSION,
      maxBytes: options.earlyResizeOptions?.maxBytes ?? EBAY_EARLY_MAX_BYTES,
      outputType: 'image/jpeg',
      quality: options.earlyResizeOptions?.quality ?? 0.84,
      minQuality: options.earlyResizeOptions?.minQuality ?? 0.68,
      qualityStep: options.earlyResizeOptions?.qualityStep ?? 0.04,
      ...(options.earlyResizeOptions ?? {}),
    },
    rotateEnsemble: Boolean(options.rotateEnsemble),
    rotateEnsembleOptions: options.rotateEnsembleOptions ?? options.autoRotateLandscapeOptions,
    autoRotateLandscape: Boolean(options.autoRotateLandscape),
    autoRotateLandscapeOptions: options.autoRotateLandscapeOptions,
    cropEnsemble: Boolean(options.cropEnsemble),
    cropRedBorder: true,
    cropRedBorderOptions: options.cropRedBorderOptions,
    removeRedBackground: Boolean(options.transparentRed),
    resize: true,
    resizeOptions: {
      outputType: options.transparentRed ? 'image/png' : 'image/jpeg',
      maxDimension: options.resizeOptions?.maxDimension ?? EBAY_LISTING_LONGEST_SIDE,
      minDimension: options.resizeOptions?.minDimension ?? options.resizeOptions?.minLongestSide ?? EBAY_LISTING_LONGEST_SIDE,
      maxBytes: options.resizeOptions?.maxBytes ?? EBAY_PROCESSING_MAX_BYTES,
      quality: options.resizeOptions?.quality ?? 0.78,
      minQuality: options.resizeOptions?.minQuality ?? 0.6,
      qualityStep: options.resizeOptions?.qualityStep ?? 0.04,
      ...(options.resizeOptions ?? {}),
    },
    onSelectionRecord: options.onSelectionRecord,
    logSelectionRecords: options.logSelectionRecords,
    includeCandidateImages: options.includeCandidateImages,
    candidatePreviewOptions: options.candidatePreviewOptions,
    ...(options.pipelineOptions ?? {}),
  })
);

export const processListingDisplayImageDataUrl = (dataUrl, options = {}) => (
  processImageDataUrl(dataUrl, {
    resizeBeforeRedRemoval: true,
    removeRedBackground: true,
    resizeOptions: {
      outputType: 'image/png',
      ...(options.resizeOptions ?? {}),
    },
    removeRedBackgroundOptions: options.removeRedBackgroundOptions,
    ...(options.pipelineOptions ?? {}),
  })
);
