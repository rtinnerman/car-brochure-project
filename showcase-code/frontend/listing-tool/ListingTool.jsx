import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminMaster, { adminMenuIcons } from '../Master/AdminMaster';
import AdminPage from '../Components/AdminPage';
import ModelDictionaryModal from './ModelDictionaryModal';
import Tooltip from '../../../../../global/components/tooltips/Tooltip';
import MessageBar from '../../../../../global/components/message_bar/MessageBar';
import DropDownList from '../../../../../global/components/form_objects/drop_down_list/DropDownList';
import IconButton from '../../../../../global/components/icon_button/IconButton';
import {
  APPRAISAL_FORMULA_VERSION,
  computeSimilarityDetails,
  containsDictionaryTerm,
  DEFAULT_FORMULA_SETTINGS,
  getSelectionOutcome,
  scoreAppraisalResults,
} from '../Components/AppraisalEngine';
import heic2any from 'heic2any';
import { API_BASE_URL } from '../../../../../global/config/api';
import { IMAGE_PROCESSING_VERSION } from '../../../../../global/components/image_processing/imageProcessingVersion';
import './ListingTool.css';

const toModelDisplay = (s) =>
  String(s ?? '');
const loadImageProcessing = () => import('../../../../../global/components/image_processing/imageProcessing');

const FULL_LINE_MODEL = 'Full Line';
const NO_MATCHING_RELATED_LISTING_ID = '__NO_MATCHING_LISTINGS__';
const NO_MATCHING_RELATED_LISTING = {
  ebayListingId: NO_MATCHING_RELATED_LISTING_ID,
  title: 'No Matching Listings',
  mainImageUrl: '',
  price: null,
  sellerId: '',
};

const normalizeSellerId = value => String(value ?? '').trim().toLowerCase();

const getResultSellerId = item => normalizeSellerId(item?.sellerId ?? item?.ebaySellerId ?? item?.sellerUsername);

const withAlwaysAvailableModels = (models) => {
  const seen = new Set();
  return [FULL_LINE_MODEL, ...(models ?? [])]
    .map(model => String(model ?? '').trim())
    .filter(Boolean)
    .filter(model => {
      const key = model.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => {
      if (a.toLowerCase() === FULL_LINE_MODEL.toLowerCase()) return -1;
      if (b.toLowerCase() === FULL_LINE_MODEL.toLowerCase()) return 1;
      return b.length - a.length;
    });
};

const CATEGORY_OPTIONS = [
  { value: 'car',        label: 'Car' },
  { value: 'truck',      label: 'Truck' },
  { value: 'van',        label: 'Van' },
  { value: 'bus',        label: 'Bus' },
  { value: 'motorcycle', label: 'Motorcycle' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'scooters',   label: 'Scooters' },
  { value: 'other',      label: 'Other' },
];

const TYPE_OPTIONS = [
  { value: 'brochure', label: 'Brochure' },
  { value: 'book',     label: 'Book' },
  { value: 'magazine', label: 'Magazine' },
  { value: 'om',       label: "Owner's Manual" },
  { value: 'sd',       label: 'Showroom Display' },
];

const PINNED_COUNTRIES_OF_ORIGIN = [
  'United States',
  'United Kingdom',
  'Germany',
  'Japan',
  'Italy',
];

const COUNTRY_OF_ORIGIN_NAMES = [
  'Afghanistan', 'Aland Islands', 'Albania', 'Algeria', 'American Samoa', 'Andorra', 'Angola', 'Anguilla',
  'Antarctica', 'Antigua and Barbuda', 'Argentina', 'Armenia', 'Aruba', 'Australia', 'Austria', 'Azerbaijan',
  'Bahamas', 'Bahrain', 'Bangladesh', 'Barbados', 'Belarus', 'Belgium', 'Belize', 'Benin',
  'Bermuda', 'Bhutan', 'Bolivia', 'Bonaire, Sint Eustatius, and Saba', 'Bosnia and Herzegovina', 'Botswana', 'Bouvet Island', 'Brazil',
  'British Indian Ocean Territory', 'British Virgin Islands', 'Brunei Darussalam', 'Bulgaria', 'Burkina Faso', 'Burundi',
  'Cambodia', 'Cameroon', 'Canada', 'Cape Verde', 'Cayman Islands', 'Central African Republic',
  'Chad', 'Chile', 'China', 'Christmas Island', 'Cocos (Keeling) Islands', 'Colombia', 'Comoros', 'Congo', 'Cook Islands', 'Costa Rica',
  "Cote d'Ivoire", 'Croatia', 'Cuba', 'Cyprus', 'Czech Republic', 'Democratic Republic of the Congo',
  'Denmark', 'Djibouti', 'Dominica', 'Dominican Republic', 'Ecuador', 'Egypt', 'El Salvador',
  'Equatorial Guinea', 'Eritrea', 'Estonia', 'Eswatini', 'Ethiopia', 'Falkland Islands', 'French Southern Territories',
  'Faroe Islands', 'Fiji', 'Finland', 'France', 'French Guiana', 'French Polynesia', 'Gabon',
  'Gambia', 'Georgia', 'Ghana', 'Gibraltar', 'Greece', 'Greenland', 'Grenada', 'Guadeloupe',
  'Guam', 'Guatemala', 'Guernsey', 'Guinea', 'Guinea-Bissau', 'Guyana', 'Haiti', 'Heard Island and McDonald Islands', 'Honduras',
  'Hong Kong', 'Hungary', 'Iceland', 'India', 'Indonesia', 'Iran', 'Iraq', 'Ireland', 'Isle of Man', 'Israel',
  'Jamaica', 'Jersey', 'Jordan', 'Kazakhstan', 'Kenya', 'Kiribati', 'Korea, South', 'Kuwait',
  'Kyrgyzstan', 'Laos', 'Latvia', 'Lebanon', 'Lesotho', 'Liberia', 'Liechtenstein', 'Lithuania',
  'Luxembourg', 'Libya', 'Macao', 'Macau', 'Madagascar', 'Malawi', 'Malaysia', 'Maldives', 'Mali', 'Malta',
  'Marshall Islands', 'Martinique', 'Mauritania', 'Mauritius', 'Mayotte', 'Mexico', 'Micronesia',
  'Moldova', 'Monaco', 'Mongolia', 'Montenegro', 'Montserrat', 'Morocco', 'Mozambique', 'Myanmar',
  'Namibia', 'Nauru', 'Nepal', 'Netherlands', 'New Caledonia', 'New Zealand', 'Nicaragua',
  'Netherlands Antilles', 'Niger', 'Nigeria', 'Niue', 'Norfolk Island', 'North Korea', 'North Macedonia', 'Northern Mariana Islands', 'Norway', 'Oman', 'Pakistan', 'Palau',
  'Panama', 'Papua New Guinea', 'Paraguay', 'Peru', 'Philippines', 'Poland', 'Portugal',
  'Pitcairn', 'Puerto Rico', 'Qatar', 'Reunion', 'Romania', 'Russia', 'Rwanda', 'Saint Barthelemy', 'Saint Helena',
  'Saint Kitts and Nevis', 'Saint Lucia', 'Saint Pierre and Miquelon', 'Palestinian Territory',
  'Saint Vincent and the Grenadines', 'Samoa', 'San Marino', 'Sao Tome and Principe',
  'Saudi Arabia', 'Senegal', 'Serbia', 'Seychelles', 'Sierra Leone', 'Singapore', 'Slovakia',
  'Slovenia', 'Solomon Islands', 'Somalia', 'South Africa', 'South Georgia and the South Sandwich Islands', 'Spain', 'Sri Lanka', 'Sudan', 'Suriname',
  'Svalbard and Jan Mayen', 'Swaziland', 'Sweden', 'Switzerland', 'Syria', 'Taiwan', 'Tajikistan', 'Tanzania', 'Thailand', 'Timor-Leste', 'Togo', 'Tokelau', 'Tonga',
  'Trinidad and Tobago', 'Tunisia', 'Turkey', 'Turkmenistan', 'Turks and Caicos Islands',
  'Tuvalu', 'Uganda', 'Ukraine', 'United Arab Emirates', 'United States Minor Outlying Islands', 'Uruguay', 'Uzbekistan', 'Vanuatu',
  'Vatican City State', 'Venezuela', 'Vietnam', 'Virgin Islands (U.S.)', 'Wallis and Futuna',
  'Western Sahara', 'Yemen', 'Zambia', 'Zimbabwe',
];

const COUNTRY_OF_ORIGIN_OPTIONS = [
  ...PINNED_COUNTRIES_OF_ORIGIN,
  ...COUNTRY_OF_ORIGIN_NAMES
    .filter(country => !PINNED_COUNTRIES_OF_ORIGIN.some(pinned => pinned.toLowerCase() === country.toLowerCase()))
    .sort((a, b) => a.localeCompare(b)),
].map(country => ({ value: country, label: country }));

const QUALITY_OPTIONS = [
  { value: 'excellent',  label: '(E) Excellent',  color: '#22c55e' },
  { value: 'very_good',  label: '(VG) Very Good', color: '#84cc16' },
  { value: 'good_plus',  label: '(G+) Good+',     color: '#eab308' },
  { value: 'good',       label: '(G) Good',        color: '#f97316' },
  { value: 'good_minus', label: '(G-) Good-',      color: '#ea580c' },
  { value: 'fair',       label: '(F) Fair',        color: '#ef4444' },
  { value: 'poor',       label: '(P) Poor',        color: '#dc2626' },
];

const DEFAULT_QUALITY_TEMPLATES = {
  excellent:  'This item is showing little to no handling wear.',
  very_good:  'This item is only showing minimal handling wear.',
  good_plus:  'This item is showing very mild handling wear.',
  good:       'This item is showing mild handling wear.',
  good_minus: 'This item is showing moderate handling wear.',
  fair:       '',
  poor:       '',
};

const parseQualityTemplates = (val) => {
  if (!val) return { ...DEFAULT_QUALITY_TEMPLATES };
  if (typeof val === 'object' && !Array.isArray(val)) return { ...DEFAULT_QUALITY_TEMPLATES, ...val };
  try { return { ...DEFAULT_QUALITY_TEMPLATES, ...JSON.parse(val) }; } catch { return { ...DEFAULT_QUALITY_TEMPLATES }; }
};

const formatEbayConditionDescription = (qualityValue, qualityDetails) => {
  const qualityLabel = QUALITY_OPTIONS.find(opt => opt.value === qualityValue)?.label ?? qualityValue;
  const details = String(qualityDetails ?? '').trim();
  return `The item is in ${qualityLabel} condition.${details ? ` ${details}` : ''}`;
};

const VARIABLE_FIELDS = [
  { value: 'year',         label: 'Year' },
  { value: 'make',         label: 'Make' },
  { value: 'models',       label: 'Model(s)' },
  { value: 'type',         label: 'Type' },
  { value: 'category',     label: 'Category' },
  { value: 'listingTitle', label: 'Listing Title' },
  { value: 'itemWidth',    label: 'Item width' },
  { value: 'itemHeight',   label: 'Item height' },
  { value: 'pageCount',    label: 'Page count' },
  { value: 'quality',      label: 'Quality' },
  { value: 'qualityDetails', label: 'Quality details' },
  { value: 'itemImage',    label: 'Item image' },
];

const AUCTION_DURATION_OPTIONS = [
  { value: '1', label: '1 day' },
  { value: '3', label: '3 days' },
  { value: '5', label: '5 days' },
  { value: '7', label: '7 days' },
  { value: '10', label: '10 days' },
];

const formatTemplatePrice = (value) => {
  if (value === null || value === undefined || value === '') return '';
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(2) : '';
};

const priceInputToNumber = (value) => {
  const cleaned = String(value ?? '').replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
};

const isPositiveNumber = (value) => {
  const parsed = Number(String(value ?? '').trim());
  return Number.isFinite(parsed) && parsed > 0;
};

const isPositiveInteger = (value) => {
  const parsed = Number(String(value ?? '').trim());
  return Number.isInteger(parsed) && parsed > 0;
};

const fetchWithTimeout = async (url, options = {}, timeoutMs = 90000) => {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('The eBay appraisal request timed out before the server responded.');
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
};

const readApiJson = async (response, actionLabel = 'Request') => {
  const contentType = response.headers.get('content-type') || '';
  const bodyText = await response.text();
  const looksLikeHtml = /^\s*</.test(bodyText);
  let data = null;

  if (contentType.toLowerCase().includes('application/json') && bodyText) {
    try {
      data = JSON.parse(bodyText);
    } catch {
      throw new Error(`${actionLabel} returned invalid JSON.`);
    }
  }

  if (looksLikeHtml) {
    throw new Error(`${actionLabel} returned the website HTML instead of API JSON. Check VITE_API_BASE_URL and make sure it points to the backend API service.`);
  }

  if (!response.ok) {
    throw new Error(data?.details || data?.message || bodyText || `${actionLabel} failed (${response.status})`);
  }

  if (!data && bodyText) {
    throw new Error(`${actionLabel} returned a non-JSON response: ${bodyText.slice(0, 180)}`);
  }

  return data ?? {};
};

const EBAY_INVENTORY_DESCRIPTION_MAX = 4000;
const EBAY_SELLER_NOTE_MAX = 255;
const EBAY_PRIMARY_IMAGE_PLACEHOLDER = '%%EBAY_PRIMARY_IMAGE%%';

const compactListingDescriptionHtml = (html) => String(html ?? '')
  .replace(/@import\s+url\([^)]+\)\s*;?/gi, '')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/>\s+</g, '><')
  .replace(/\s{2,}/g, ' ')
  .trim();

const listingDescriptionTextLength = (html) => {
  const text = String(html ?? '')
    .replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length;
};

const computeImageDataHash = async (dataUrl) => {
  const text = String(dataUrl ?? '').slice(0, 240000);
  if (!window.crypto?.subtle) return text.replace(/^data:image\/[^;]+;base64,/, '').slice(0, 64);
  const bytes = new TextEncoder().encode(text);
  const digest = await window.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
};

const stripCandidatePreviews = record => ({
  ...record,
  candidatePreviews: undefined,
});

const getCandidateOutputDataUrl = (record, candidateId) => (
  (record?.candidatePreviews ?? []).find(candidate => candidate.id === candidateId)?.outputDataUrl ?? ''
);

const getProcessingRecordByStage = (image, stage) => (
  (image?.imageProcessingSelectionRecords ?? []).find(record => record.stage === stage) ?? null
);

const normalizeRotationDegrees = (degrees = 0) => {
  const value = Number(degrees);
  if (!Number.isFinite(value)) return 0;
  return ((Math.round(value) % 360) + 360) % 360;
};

const getMarkedProcessingCandidateId = (image, stage) => {
  const correction = image?.imageProcessingFeedbackCorrections?.[stage];
  if (correction?.allCandidatesIncorrect) return '';
  return correction?.selectedCandidateId
    ?? getProcessingRecordByStage(image, stage)?.winnerId
    ?? '';
};

const getCorrectProcessingCandidateIds = (image, stage) => {
  const correction = image?.imageProcessingFeedbackCorrections?.[stage];
  if (correction?.allCandidatesIncorrect) return [];
  if (Array.isArray(correction?.selectedCandidateIds)) {
    return correction.selectedCandidateIds.filter(Boolean);
  }
  return correction?.selectedCandidateId ? [correction.selectedCandidateId] : [];
};

const getRotationDegreesForCandidate = (record, candidateId) => {
  if (!record || !candidateId) return 0;
  const degrees = Number((record.candidates ?? []).find(candidate => candidate.id === candidateId)?.degrees ?? 0);
  return normalizeRotationDegrees(Number.isFinite(degrees) ? degrees : 0);
};

const getRotationCandidateIdForDegrees = (record, degrees) => {
  const targetDegrees = normalizeRotationDegrees(degrees);
  return (record?.candidates ?? []).find(candidate => (
    normalizeRotationDegrees(candidate.degrees ?? 0) === targetDegrees
  ))?.id ?? '';
};

const DescVarManager = ({ variables, setVariables, newCode, setNewCode, newField, setNewField }) => {
  const handleAdd = () => {
    const code = newCode.trim();
    if (!code) return;
    setVariables(prev => {
      const idx = prev.findIndex(v => v.code === code);
      if (idx >= 0) return prev.map((v, i) => i === idx ? { ...v, field: newField } : v);
      return [...prev, { code, field: newField }];
    });
    setNewCode('');
  };

  return (
    <div className="lt-desc-vars">
      <div className="lt-desc-vars-head">
        <span className="lt-desc-vars-title">Variables</span>
        <span className="lt-desc-vars-hint">Use <code>%%variable_code%%</code> as a placeholder in the template</span>
      </div>
      <div className="lt-desc-var-add-row">
        <span className="lt-desc-var-delim">%%</span>
        <input
          className="lt-desc-var-code-input"
          type="text"
          value={newCode}
          onChange={e => setNewCode(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAdd(); } }}
          placeholder="variable_code"
          maxLength={50}
        />
        <span className="lt-desc-var-delim">%%</span>
        <span className="lt-desc-var-arrow">→</span>
        <div className="lt-desc-var-field-wrap">
          <DropDownList
            value={newField}
            onChange={setNewField}
            options={VARIABLE_FIELDS}
          />
        </div>
        <button
          type="button"
          className="lt-desc-var-add-btn"
          onClick={handleAdd}
          disabled={!newCode.trim()}
        >Add</button>
      </div>
      {variables.length > 0 && (
        <ul className="lt-desc-var-list">
          {variables.map((v, i) => (
            <li key={i} className="lt-desc-var-row">
              <code className="lt-desc-var-tag">%%{v.code}%%</code>
              <span className="lt-desc-var-arrow">→</span>
              <span className="lt-desc-var-label">
                {VARIABLE_FIELDS.find(f => f.value === v.field)?.label ?? v.field}
              </span>
              <IconButton
                icon="delete"
                tone="danger"
                size="sm"
                width="1.45rem"
                className="lt-desc-var-remove"
                onClick={() => setVariables(prev => prev.filter((_, idx) => idx !== i))}
                label={`Remove %%${v.code}%%`}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const generateTitle = (year, make, modelChips, category, itemType, format = 'standard') => {
  const catLabel = {
    car:        'Car',
    truck:      'Truck',
    van:        'Van',
    bus:        'Bus',
    motorcycle: 'Motorcycle',
    commercial: 'Commercial',
    scooters:   'Scooter',
    other:      '',
  }[category] ?? '';

  const typeLabel = {
    brochure: 'Brochure',
    book:     'Book',
    magazine: 'Magazine',
    om:       "Owner's Manual",
    sd:       'Showroom Display',
  }[itemType] ?? 'Brochure';

  const makeDisplay = String(make ?? '').trim();

  // Most-matched models first; removed models are popped from the end (fewest matches)
  const sorted = [...modelChips].sort((a, b) => (b.count ?? 0) - (a.count ?? 0));

  const isCB = format === 'car-brochures';

  const build = (models, useSales, useDealer, useCatalog) => {
    const prefix   = [year, makeDisplay].filter(Boolean).join(' ');
    const sep      = isCB ? ' - ' : ' • ';
    const modelStr = models.length > 0
      ? isCB
        ? '"' + models.map(m => m.name.toUpperCase()).join(' / ') + '"'
        : models.map(m => m.name).join(' ')
      : '';
    const ending = ['Original'];
    if (catLabel)  ending.push(catLabel);
    if (useDealer) ending.push('Dealer');
    if (useSales)  ending.push('Sales');
    ending.push(typeLabel);
    return [prefix, modelStr].filter(Boolean).join(' ')
      + sep + ending.join(' ')
      + (useCatalog ? ' Catalog' : '');
  };

  // Trim least-matched models until base title fits in 80 chars
  let models = [...sorted];
  while (build(models, false, false, false).length > 80 && models.length > 0) models.pop();

  // Greedily add extras while still under 80 — Sales → Catalog → Dealer
  let useCatalog = false, useSales = false, useDealer = false;
  const cur = () => build(models, useSales, useDealer, useCatalog);

  if (cur().length < 80 && build(models, true,     useDealer, useCatalog).length <= 80) useSales   = true;
  if (cur().length < 80 && build(models, useSales, useDealer, true      ).length <= 80) useCatalog = true;
  if (cur().length < 80 && build(models, useSales, true,      useCatalog).length <= 80) useDealer  = true;

  return cur();
};

// Safely parse description_variables whether it arrives as a JSON string or
// an already-decoded array (depends on ASP.NET Core serialiser settings).
const parseVars = (v) => {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  try { return JSON.parse(v); } catch { return []; }
};

// ── Image processing ─────────────────────────────────────────────────────
// Row threshold  (top/bottom): fraction of pixels in a row that must be "red" to treat it as border.
// Col threshold  (left/right): separate — raise to be less aggressive on sides.
// Raise to trim less; lower to trim more. Reference key: borderCropThreshold

const findDictionaryMakeKey = (mergedModels, value) => {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (!normalized) return '';
  return Object.keys(mergedModels).find(make => make.toLowerCase() === normalized) ?? '';
};

const ModelChipsInput = ({ chips, onChipsChange, mergedModels, currentMake, deducedMake, modelOccurrences }) => {
  const [inputVal,     setInputVal]     = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIdx,    setActiveIdx]    = useState(-1);
  const containerRef = useRef(null);

  const suggestions = useMemo(() => {
    const q = inputVal.trim().toLowerCase();
    if (!q) return [];
    const existing = new Set(chips.map(c => c.name.toLowerCase()));
    const primary  = findDictionaryMakeKey(mergedModels, currentMake) || findDictionaryMakeKey(mergedModels, deducedMake) || null;
    const hits = [];
    const scan = (models) => {
      for (const m of models) {
        if (m.toLowerCase().includes(q) && !existing.has(m.toLowerCase()) && !hits.some(h => h.model.toLowerCase() === m.toLowerCase()))
          hits.push({ model: m, display: toModelDisplay(m) });
        if (hits.length >= 10) break;
      }
    };
    if (primary && mergedModels[primary]) scan(mergedModels[primary]);
    if (hits.length < 10) {
      for (const [mk, models] of Object.entries(mergedModels)) {
        if (mk !== primary) scan(models);
        if (hits.length >= 10) break;
      }
    }
    return hits;
  }, [inputVal, mergedModels, currentMake, deducedMake, chips]);

  const commit = (s) => {
    onChipsChange([...chips, { name: s.display, count: modelOccurrences[s.model] ?? 0 }]);
    setInputVal('');
    setShowDropdown(false);
    setActiveIdx(-1);
  };

  const removeChip = (idx) => onChipsChange(chips.filter((_, i) => i !== idx));

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      if (suggestions[activeIdx]) commit(suggestions[activeIdx]);
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
      setActiveIdx(-1);
    } else if (e.key === 'Backspace' && !inputVal && chips.length > 0) {
      removeChip(chips.length - 1);
    }
  };

  return (
    <div
      ref={containerRef}
      className="lt-chips-wrap"
      onBlur={e => {
        if (!containerRef.current?.contains(e.relatedTarget)) {
          setShowDropdown(false);
          setActiveIdx(-1);
        }
      }}
    >
      <div className={`lt-chips-field${showDropdown && suggestions.length > 0 ? ' lt-chips-field--open' : ''}`}>
        {chips.map((chip, i) => (
          <span key={i} className="lt-chip">
            <span className="lt-chip-name">{chip.name}</span>
            <span className="lt-chip-count">{chip.count}</span>
            <button
              type="button"
              className="lt-chip-remove"
              onMouseDown={e => e.preventDefault()}
              onClick={() => removeChip(i)}
              tabIndex={-1}
              aria-label={`Remove ${chip.name}`}
            >
              ×
            </button>
          </span>
        ))}
        <input
          id="lt-model"
          className="lt-chips-input"
          type="text"
          value={inputVal}
          onChange={e => { setInputVal(e.target.value); setShowDropdown(true); setActiveIdx(-1); }}
          onFocus={() => { if (inputVal) setShowDropdown(true); }}
          onKeyDown={handleKeyDown}
          placeholder={chips.length === 0 ? 'Type to search models…' : ''}
          autoComplete="off"
        />
      </div>
      {showDropdown && suggestions.length > 0 && (
        <ul className="lt-chips-dropdown">
          {suggestions.map((s, i) => (
            <li
              key={i}
              className={`lt-chips-option${i === activeIdx ? ' lt-chips-option--active' : ''}`}
              onMouseDown={e => e.preventDefault()}
              onClick={() => commit(s)}
            >
              <span className="lt-chips-option-name">{s.display}</span>
              {(modelOccurrences[s.model] ?? 0) > 0 && (
                <span className="lt-chips-option-count">{modelOccurrences[s.model]}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const ListingTool = () => {
  const [images,              setImages]              = useState([]);
  const [imagesProcessed,     setImagesProcessed]     = useState(false);
  const [heicConverting,      setHeicConverting]      = useState(false);
  const [isDragOver,          setIsDragOver]          = useState(false);
  const [appraising,          setAppraising]          = useState(false);
  const [appraisalScoring,    setAppraisalScoring]    = useState(false);
  const [appraisalStarted,    setAppraisalStarted]    = useState(false);
  const [appraisalMsg,        setAppraisalMsg]        = useState('');
  const [appraisalMsgVariant, setAppraisalMsgVariant] = useState('info');
  const [error,               setError]               = useState('');
  const [results,             setResults]             = useState([]);
  const [selected,            setSelected]            = useState(new Set());
  const [listingsModalOpen,   setListingsModalOpen]   = useState(false);
  const [soldResults,         setSoldResults]         = useState([]);
  const [soldVisualScores,    setSoldVisualScores]    = useState({});
  const [soldVisualDetails,   setSoldVisualDetails]   = useState({});
  const [soldFinalScores,     setSoldFinalScores]     = useState({});
  const [soldSelected,        setSoldSelected]        = useState(new Set());
  const [soldModalOpen,       setSoldModalOpen]       = useState(false);
  const [dragIdx,             setDragIdx]             = useState(null);
  const [dragOverIdx,         setDragOverIdx]         = useState(null);
  const [visualScores,        setVisualScores]        = useState({});
  const [visualDetails,       setVisualDetails]       = useState({});
  const [finalScores,         setFinalScores]         = useState({});
  const [deducedYear,         setDeducedYear]         = useState('');
  const [deducedMake,         setDeducedMake]         = useState('');
  const [appraisedImageUrl,   setAppraisedImageUrl]   = useState('');
  const [dbModels,            setDbModels]            = useState({});
  const [modelModalOpen,      setModelModalOpen]      = useState(false);
  const [outlierSigma,        setOutlierSigma]        = useState(1.5);
  const [recZ,                setRecZ]                = useState(-1);
  const [helpTopic,           setHelpTopic]           = useState(null); // 'sigma' | 'z' | null
  const [year,                setYear]                = useState('');
  const [make,                setMake]                = useState('');
  const [modelChips,          setModelChips]          = useState([]);
  const [modelOccurrences,    setModelOccurrences]    = useState({});
  const [category,            setCategory]            = useState('car');
  const [itemType,            setItemType]            = useState('brochure');
  const [itemHeight,          setItemHeight]          = useState('11');
  const [itemWidth,           setItemWidth]           = useState('8.5');
  const [pageCount,           setPageCount]           = useState('');
  const [quantityAvailable,   setQuantityAvailable]   = useState('1');
  const [countryOfOrigin,     setCountryOfOrigin]     = useState('United States');
  const [shippingWidth,       setShippingWidth]       = useState('10');
  const [shippingHeight,      setShippingHeight]      = useState('12');
  const [shippingWeight,      setShippingWeight]      = useState('8');
  const [itemQuality,         setItemQuality]         = useState('very_good');
  const [qualityDetails,      setQualityDetails]      = useState('');
  const [qualityDetailTemplates, setQualityDetailTemplates] = useState({ ...DEFAULT_QUALITY_TEMPLATES });
  const [qualityTplEditOpen,  setQualityTplEditOpen]  = useState(false);
  const [qualityTplDraft,     setQualityTplDraft]     = useState({});
  const [qualityTplSaving,    setQualityTplSaving]    = useState(false);
  const [qualityTplError,     setQualityTplError]     = useState('');
  const [listingTitle,        setListingTitle]        = useState('');
  const [sellerNote,          setSellerNote]          = useState('');
  const [titleOutOfDate,      setTitleOutOfDate]      = useState(false);
  const [titleFormat,         setTitleFormat]         = useState('standard');
  const [saleFormat,          setSaleFormat]          = useState('buy_it_now');
  const [auctionDurationDays, setAuctionDurationDays] = useState(7);
  const [listingPrice,        setListingPrice]        = useState('');
  const [allowOffers,         setAllowOffers]         = useState(false);
  const [defaultBuyItNowPrice, setDefaultBuyItNowPrice] = useState('');
  const [defaultBuyItNowUseRecommended, setDefaultBuyItNowUseRecommended] = useState(true);
  const [defaultAuctionStartingPrice, setDefaultAuctionStartingPrice] = useState('');
  const [defaultAuctionUseRecommended, setDefaultAuctionUseRecommended] = useState(true);
  const [priceSettingsOpen,   setPriceSettingsOpen]   = useState(false);
  const [priceSettingsSaving, setPriceSettingsSaving] = useState(false);
  const [priceSettingsDraft,  setPriceSettingsDraft]  = useState(null);
  const [copied,              setCopied]              = useState(false);
  const [copiedDesc,          setCopiedDesc]          = useState(false);
  const [formulaSettings, setFormulaSettings] = useState({ ...DEFAULT_FORMULA_SETTINGS });
  const [appraisalPhash, setAppraisalPhash] = useState('');
  const [scoreDetails, setScoreDetails] = useState({});
  const titleManualRef = useRef(false);
  const lastRecommendedPriceRef = useRef('');
  const autoSelectedRef = useRef(new Set());

  // eBay stores
  const [stores,              setStores]              = useState([]);
  const [selectedStoreId,     setSelectedStoreId]     = useState('');
  const [addStoreOpen,        setAddStoreOpen]        = useState(false);
  const [newStoreName,        setNewStoreName]        = useState('');
  const [storeConnecting,     setStoreConnecting]     = useState(false);
  const [storeError,          setStoreError]          = useState('');
  const [sellerPolicies,      setSellerPolicies]      = useState(null);
  const [sellerPoliciesLoading, setSellerPoliciesLoading] = useState(false);
  const [sellerPoliciesRefreshing, setSellerPoliciesRefreshing] = useState(false);
  const [sellerPoliciesError, setSellerPoliciesError] = useState('');

  // Description templates
  const [descriptions,        setDescriptions]        = useState([]);
  const [selectedDescId,      setSelectedDescId]      = useState('');
  const [addDescOpen,         setAddDescOpen]         = useState(false);
  const [deleteDescOpen,      setDeleteDescOpen]      = useState(false);
  const [descName,            setDescName]            = useState('');
  const [descHtml,            setDescHtml]            = useState('');
  const [descSaving,          setDescSaving]          = useState(false);
  const [descDeleting,        setDescDeleting]        = useState(false);
  const [descError,           setDescError]           = useState('');
  const [deleteConfirmText,   setDeleteConfirmText]   = useState('');
  const [descMsg,             setDescMsg]             = useState('');
  const [descMsgVariant,      setDescMsgVariant]      = useState('info');
  const [descMsgKey,          setDescMsgKey]          = useState(0);
  const [descVariables,       setDescVariables]       = useState([]);
  const [newVarCode,          setNewVarCode]          = useState('');
  const [newVarField,         setNewVarField]         = useState('year');
  const [editDescOpen,        setEditDescOpen]        = useState(false);
  const [editDescId,          setEditDescId]          = useState('');
  const [processing,          setProcessing]          = useState(false);
  const [processMsg,          setProcessMsg]          = useState('');
  const [processMsgVar,       setProcessMsgVar]       = useState('info');
  const [processMsgKey,       setProcessMsgKey]       = useState(0);
  const [listingValidationAttempted, setListingValidationAttempted] = useState(false);
  const [invalidListingFields, setInvalidListingFields] = useState(new Set());
  const [listingSubmitMsg,    setListingSubmitMsg]    = useState('');
  const [listingSubmitting,   setListingSubmitting]   = useState(false);
  const [lastListingUrl,      setLastListingUrl]      = useState('');
  const [inventoryLocationOpen, setInventoryLocationOpen] = useState(false);
  const [inventoryLocationSaving, setInventoryLocationSaving] = useState(false);
  const [inventoryLocationError, setInventoryLocationError] = useState('');
  const [inventoryLocationReady, setInventoryLocationReady] = useState(false);
  const [pendingListingPayload, setPendingListingPayload] = useState(null);
  const [inventoryLocationForm, setInventoryLocationForm] = useState({
    merchantLocationKey: 'car-brochure-warehouse',
    name: 'Car Brochure Warehouse',
    postalCode: '',
    country: 'US',
    city: '',
    stateOrProvince: '',
  });
  const [previewImgId,        setPreviewImgId]        = useState(null);
  const [imageFeedbackSaving, setImageFeedbackSaving] = useState('');
  const [imageFeedbackMsg,    setImageFeedbackMsg]    = useState('');
  const [manualCropActive,    setManualCropActive]    = useState(false);
  const [manualCropRect,      setManualCropRect]      = useState(null);
  const [manualCropDragging,  setManualCropDragging]  = useState(false);
  const [pendingDescId,       setPendingDescId]       = useState('');
  const [switchTemplateOpen,  setSwitchTemplateOpen]  = useState(false);
  const [listingDescOpen,     setListingDescOpen]     = useState(false);
  const [descPreviewOpen,     setDescPreviewOpen]     = useState(false);
  const [descPreviewHtml,     setDescPreviewHtml]     = useState('');
  const descFileInputRef    = useRef(null);
  const listingDescFileRef  = useRef(null);

  const fileInputRef = useRef(null);
  const dropZoneRef  = useRef(null);
  const previewImageElementRef = useRef(null);
  const manualCropStartRef = useRef(null);
  const modalOverlayPointerStartedRef = useRef(false);

  const getModalOverlayCloseProps = useCallback((onClose) => ({
    onPointerDown: event => {
      modalOverlayPointerStartedRef.current = event.target === event.currentTarget;
    },
    onClick: event => {
      if (modalOverlayPointerStartedRef.current && event.target === event.currentTarget) {
        onClose(event);
      }
      modalOverlayPointerStartedRef.current = false;
    },
  }), []);

  // Database dictionary is the single source of make/model terms.
  const mergedModels = useMemo(() => {
    const merged = {};
    Object.entries(dbModels).forEach(([make, models]) => {
      const displayMake = String(make ?? '').trim();
      if (!displayMake) return;
      merged[displayMake] = withAlwaysAvailableModels(models);
    });
    return merged;
  }, [dbModels]);

  const dictionaryMakes = useMemo(
    () => Object.keys(mergedModels).sort((a, b) => b.length - a.length),
    [mergedModels]
  );
  const mainListingImageUrl = images[0]?.dataUrl ?? '';
  const previewImage = useMemo(
    () => images.find(img => img.id === previewImgId) ?? null,
    [images, previewImgId],
  );
  const previewImageRecords = useMemo(
    () => previewImage?.imageProcessingSelectionRecords ?? [],
    [previewImage],
  );
  const previewCropRecords = useMemo(
    () => previewImageRecords.filter(record => record.stage !== 'rotate'),
    [previewImageRecords],
  );
  const previewRotateRecord = useMemo(
    () => getProcessingRecordByStage(previewImage, 'rotate'),
    [previewImage],
  );
  const previewProcessedRotationDegrees = useMemo(() => {
    const processedCandidateId = getMarkedProcessingCandidateId(previewImage, 'rotate');
    return getRotationDegreesForCandidate(previewRotateRecord, processedCandidateId);
  }, [previewImage, previewRotateRecord]);
  const previewAuditRotationDeltaDegrees = normalizeRotationDegrees(previewImage?.imageAuditRotationDeltaDegrees ?? 0);
  const previewFinalRotationDegrees = normalizeRotationDegrees(
    previewProcessedRotationDegrees + previewAuditRotationDeltaDegrees,
  );

  useEffect(() => {
    setManualCropActive(false);
    setManualCropRect(null);
    setManualCropDragging(false);
    manualCropStartRef.current = null;
  }, [previewImgId]);

  // Processed description — %%code%% placeholders replaced with live form values
  const processedDesc = useMemo(() => {
    if (!descHtml) return '';
    if (!descVariables?.length) return compactListingDescriptionHtml(descHtml);
    const typeLabel     = { brochure: 'Brochure', book: 'Book', magazine: 'Magazine', om: "Owner's Manual", sd: 'Showroom Display' }[itemType] ?? itemType;
    const categoryLabel = { car: 'Car', truck: 'Truck', van: 'Van', bus: 'Bus', motorcycle: 'Motorcycle', commercial: 'Commercial', scooters: 'Scooter', other: '' }[category] ?? category;
    const modelNames = modelChips.map(m => m.name);
    const modelStr   = modelNames.length === 0 ? ''
      : modelNames.length === 1 ? modelNames[0]
      : modelNames.length === 2 ? `${modelNames[0]} and ${modelNames[1]}`
      : `${modelNames.slice(0, -1).join(', ')}, and ${modelNames[modelNames.length - 1]}`;
    const qualityLabel = QUALITY_OPTIONS.find(opt => opt.value === itemQuality)?.label ?? itemQuality;
    const itemImageHtml = mainListingImageUrl ? EBAY_PRIMARY_IMAGE_PLACEHOLDER : '';
    const fieldValues   = {
      year, make, models: modelStr,
      type: typeLabel,
      category: categoryLabel,
      listingTitle,
      itemWidth,
      itemHeight,
      pageCount,
      quality: qualityLabel,
      qualityDetails,
      itemImage: itemImageHtml,
    };
    const replaced = descVariables.reduce(
      (html, { code, field }) => html.replaceAll(`%%${code}%%`, fieldValues[field] ?? ''),
      descHtml
    );
    return compactListingDescriptionHtml(replaced);
  }, [descHtml, descVariables, year, make, modelChips, itemType, category, listingTitle, itemWidth, itemHeight, pageCount, itemQuality, qualityDetails, mainListingImageUrl]);

  const descriptionUsesItemImageVariable = useMemo(() => (
    descVariables?.some(variable => variable?.field === 'itemImage')
    || /%%\s*(?:image|itemImage|item_image|primaryImage|primary_image)\s*%%/i.test(descHtml ?? '')
  ), [descHtml, descVariables]);

  const processedDescTextLength = useMemo(
    () => listingDescriptionTextLength(processedDesc),
    [processedDesc]
  );

  // Fetch dictionary entries from the database on mount
  useEffect(() => {
    (async () => {
      try {
        const res  = await fetch(`${API_BASE_URL}/CarMakesModels`, { headers: getAuthHeaders() });
        if (!res.ok) return;
        const entries = await res.json(); // [{ make, models[] }]
        const dict = {};
        entries.forEach(({ make, models }) => {
          const displayMake = String(make ?? '').trim();
          if (!displayMake) return;
          dict[displayMake] = (models ?? []).map(m => String(m ?? '').trim()).filter(Boolean);
        });
        setDbModels(dict);
      } catch { /* silently ignore */ }
    })();
  }, []);

  const handleEntryAdded = useCallback((make, model) => {
    const mk = String(make ?? '').trim();
    const mo = String(model ?? '').trim();
    setDbModels(prev => {
      if (!mk || !mo) return prev;
      const existingKey = Object.keys(prev).find(key => key.toLowerCase() === mk.toLowerCase()) ?? mk;
      const updated = { ...prev };
      if (!updated[existingKey]) updated[existingKey] = [];
      if (!updated[existingKey].some(value => value.toLowerCase() === mo.toLowerCase())) {
        updated[existingKey] = [...updated[existingKey], mo];
      }
      return updated;
    });
    if (mk) setMake(mk);
    if (mo) {
      setModelChips(prev => {
        if (prev.some(chip => String(chip.name ?? '').trim().toLowerCase() === mo.toLowerCase())) {
          return prev;
        }
        const occurrenceKey = Object.keys(modelOccurrences).find(key => key.toLowerCase() === mo.toLowerCase());
        return [...prev, { name: toModelDisplay(mo), count: occurrenceKey ? modelOccurrences[occurrenceKey] : 0 }];
      });
    }
  }, [modelOccurrences]);

  const handleEntryRemoved = useCallback((make, model) => {
    setDbModels(prev => {
      const mk = String(make ?? '').trim();
      const mo = String(model ?? '').trim();
      const existingKey = Object.keys(prev).find(key => key.toLowerCase() === mk.toLowerCase());
      if (!existingKey) return prev;
      const updated = { ...prev };
      updated[existingKey] = updated[existingKey].filter(m => m.toLowerCase() !== mo.toLowerCase());
      if (updated[existingKey].length === 0) delete updated[existingKey];
      return updated;
    });
  }, []);

  const handleMakeRenamed = useCallback((oldMake, newMake) => {
    const oldKey = String(oldMake ?? '').trim();
    const newKey = String(newMake ?? '').trim();
    if (!oldKey || !newKey) return;
    setDbModels(prev => {
      const existingOldKey = Object.keys(prev).find(key => key.toLowerCase() === oldKey.toLowerCase());
      if (!existingOldKey) return prev;
      const existingNewKey = Object.keys(prev).find(key => key.toLowerCase() === newKey.toLowerCase());
      const next = { ...prev };
      const models = next[existingOldKey] ?? [];
      delete next[existingOldKey];
      const targetKey = existingNewKey && existingNewKey !== existingOldKey ? existingNewKey : newKey;
      const merged = [...(next[targetKey] ?? []), ...models];
      const seen = new Set();
      next[targetKey] = merged.filter(model => {
        const key = String(model ?? '').toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return next;
    });
    setMake(prev => prev && prev.toLowerCase() === oldKey.toLowerCase() ? newKey : prev);
    setDeducedMake(prev => prev && prev.toLowerCase() === oldKey.toLowerCase() ? newKey : prev);
  }, []);

  // Auto-populate listing title whenever brochure details or format change
  useEffect(() => {
    const anyChanged = year !== '' || make !== '' || modelChips.length > 0
      || category !== 'car' || itemType !== 'brochure';
    if (titleManualRef.current) {
      setTitleOutOfDate(true);
    } else {
      setListingTitle(anyChanged ? generateTitle(year, make, modelChips, category, itemType, titleFormat) : '');
    }
  }, [year, make, modelChips, category, itemType, titleFormat]);

  const handleTitleChange = (e) => {
    titleManualRef.current = true;
    setTitleOutOfDate(false);
    setListingTitle(e.target.value);
  };

  const handleTitleFormatChange = useCallback((fmt) => {
    setTitleFormat(fmt);
    if (!selectedDescId) return;
    fetch(`${API_BASE_URL}/DescriptionTemplates/${selectedDescId}/title-format`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ value: fmt }),
    }).catch(() => {});
  }, [selectedDescId]);

  const selectedItems     = results.filter(r => selected.has(r.itemId));
  const soldSelectedItems = soldResults.filter(r => soldSelected.has(r.itemId));
  const allSelectedItems  = [...selectedItems, ...soldSelectedItems];
  const selectedRelatedListings = allSelectedItems
    .filter(item => item?.itemId)
    .map(item => ({
      ebayListingId: item.itemId,
      mainImageUrl: item.imageUrl ?? '',
      price: Number(item.price) || null,
      title: item.title ?? '',
      sellerId: item.sellerId ?? item.ebaySellerId ?? '',
    }));
  const currentResultsLabel = appraisalStarted ? `${results.length} listings found` : 'Appraisal not run';
  const soldResultsLabel = appraisalStarted
    ? `${soldResults.length} sold item${soldResults.length !== 1 ? 's' : ''} found`
    : 'Appraisal not run';
  const appraisalBusy = appraising || appraisalScoring;

  const appraisalStats = (() => {
    if (allSelectedItems.length === 0) return null;
    const prices = allSelectedItems.map(r => r.price).filter(p => p > 0);
    if (prices.length === 0) return null;

    const mean     = prices.reduce((s, p) => s + p, 0) / prices.length;
    const variance = prices.reduce((s, p) => s + (p - mean) ** 2, 0) / prices.length;
    const stddev   = Math.sqrt(variance);
    const lowerThreshold = Math.max(0, mean - outlierSigma * stddev);
    const upperThreshold = mean + outlierSigma * stddev;

    const inRange = prices.filter(p => p >= lowerThreshold && p <= upperThreshold);
    const base    = inRange.length > 0 ? inRange : prices;
    const sorted  = [...base].sort((a, b) => a - b);
    const avg     = base.reduce((s, p) => s + p, 0) / base.length;
    const median  = sorted.length % 2 === 0
      ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
      : sorted[Math.floor(sorted.length / 2)];

    const inRangeVariance = base.reduce((s, p) => s + (p - avg) ** 2, 0) / base.length;
    const inRangeStddev   = Math.sqrt(inRangeVariance);
    const raw = Math.max(0, avg + recZ * inRangeStddev);
    const recommendedPrice = Math.max(0.97, Math.round(raw - 0.97) + 0.97);

    return {
      avg, median,
      max: sorted[sorted.length - 1],
      min: sorted[0],
      lowerThreshold,
      upperThreshold,
      recommendedPrice,
    };
  })();

  const recommendedPriceText = useCallback(() => (
    appraisalStats ? appraisalStats.recommendedPrice.toFixed(2) : ''
  ), [appraisalStats]);

  const applyTemplateSaleSettings = useCallback((template) => {
    const nextSaleFormat = template?.listing_sale_format === 'auction' ? 'auction' : 'buy_it_now';
    const nextDuration = [1, 3, 5, 7, 10].includes(Number(template?.auction_duration_days))
      ? Number(template.auction_duration_days)
      : 7;
    const nextBuyPrice = formatTemplatePrice(template?.default_buy_it_now_price);
    const nextAuctionPrice = formatTemplatePrice(template?.default_auction_starting_price);
    const nextBuyUseRecommended = template?.default_buy_it_now_use_recommended !== false;
    const nextAuctionUseRecommended = template?.default_auction_use_recommended !== false;

    setSaleFormat(nextSaleFormat);
    setAuctionDurationDays(nextDuration);
    setDefaultBuyItNowPrice(nextBuyPrice);
    setDefaultBuyItNowUseRecommended(nextBuyUseRecommended);
    setDefaultAuctionStartingPrice(nextAuctionPrice);
    setDefaultAuctionUseRecommended(nextAuctionUseRecommended);

    if (nextSaleFormat === 'auction') {
      setListingPrice(nextAuctionUseRecommended ? recommendedPriceText() : nextAuctionPrice);
    } else {
      setListingPrice(nextBuyUseRecommended ? recommendedPriceText() : nextBuyPrice);
    }
  }, [recommendedPriceText]);

  const saveSaleSettings = useCallback((overrides = {}) => {
    if (!selectedDescId) return;
    const payload = {
      saleFormat,
      auctionDurationDays,
      defaultBuyItNowPrice: priceInputToNumber(defaultBuyItNowPrice),
      defaultBuyItNowUseRecommended,
      defaultAuctionStartingPrice: priceInputToNumber(defaultAuctionStartingPrice),
      defaultAuctionUseRecommended,
      ...overrides,
    };
    fetch(`${API_BASE_URL}/DescriptionTemplates/${selectedDescId}/sale-settings`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    }).catch(() => {});
  }, [
    selectedDescId,
    saleFormat,
    auctionDurationDays,
    defaultBuyItNowPrice,
    defaultBuyItNowUseRecommended,
    defaultAuctionStartingPrice,
    defaultAuctionUseRecommended,
  ]);

  const handleSaleFormatChange = useCallback((nextSaleFormat) => {
    setSaleFormat(nextSaleFormat);
    if (nextSaleFormat === 'auction') {
      setAllowOffers(false);
    }
    const nextPrice = nextSaleFormat === 'auction'
      ? (defaultAuctionUseRecommended ? recommendedPriceText() : defaultAuctionStartingPrice)
      : (defaultBuyItNowUseRecommended ? recommendedPriceText() : defaultBuyItNowPrice);
    setListingPrice(nextPrice);
    saveSaleSettings({ saleFormat: nextSaleFormat });
    setDescriptions(prev => prev.map(template =>
      String(template.id) === selectedDescId
        ? { ...template, listing_sale_format: nextSaleFormat }
        : template));
  }, [
    defaultAuctionStartingPrice,
    defaultAuctionUseRecommended,
    defaultBuyItNowPrice,
    defaultBuyItNowUseRecommended,
    recommendedPriceText,
    saveSaleSettings,
    selectedDescId,
  ]);

  const handleAuctionDurationChange = useCallback((nextDurationDays) => {
    const parsedDuration = Number(nextDurationDays);
    setAuctionDurationDays(parsedDuration);
    saveSaleSettings({ auctionDurationDays: parsedDuration });
    setDescriptions(prev => prev.map(template =>
      String(template.id) === selectedDescId
        ? { ...template, auction_duration_days: parsedDuration }
        : template));
  }, [saveSaleSettings, selectedDescId]);

  const applyTemplateFormulaSettings = useCallback((template) => {
    if (!template?.appraisal_settings) return;
    try {
      const parsed = typeof template.appraisal_settings === 'string'
        ? JSON.parse(template.appraisal_settings)
        : template.appraisal_settings;
      setFormulaSettings(prev => ({ ...DEFAULT_FORMULA_SETTINGS, ...prev, ...parsed }));
    } catch { /* silently ignore malformed JSON */ }
  }, []);

  const openPriceSettings = useCallback(() => {
    setPriceSettingsDraft({
      defaultBuyItNowPrice,
      defaultBuyItNowUseRecommended,
      defaultAuctionStartingPrice,
      defaultAuctionUseRecommended,
      auctionDurationDays,
      formulaSettings: { ...formulaSettings },
    });
    setPriceSettingsOpen(true);
  }, [
    defaultBuyItNowPrice,
    defaultBuyItNowUseRecommended,
    defaultAuctionStartingPrice,
    defaultAuctionUseRecommended,
    auctionDurationDays,
    formulaSettings,
  ]);

  const handleSavePriceSettings = useCallback(async () => {
    if (!selectedDescId || !priceSettingsDraft) return;
    const nextDuration = Number(priceSettingsDraft.auctionDurationDays) || 7;
    const payload = {
      saleFormat,
      auctionDurationDays: nextDuration,
      defaultBuyItNowPrice: priceInputToNumber(priceSettingsDraft.defaultBuyItNowPrice),
      defaultBuyItNowUseRecommended: priceSettingsDraft.defaultBuyItNowUseRecommended,
      defaultAuctionStartingPrice: priceInputToNumber(priceSettingsDraft.defaultAuctionStartingPrice),
      defaultAuctionUseRecommended: priceSettingsDraft.defaultAuctionUseRecommended,
    };

    setPriceSettingsSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/DescriptionTemplates/${selectedDescId}/sale-settings`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);

      const nextBuyPrice = formatTemplatePrice(payload.defaultBuyItNowPrice);
      const nextAuctionPrice = formatTemplatePrice(payload.defaultAuctionStartingPrice);
      setDefaultBuyItNowPrice(nextBuyPrice);
      setDefaultBuyItNowUseRecommended(payload.defaultBuyItNowUseRecommended);
      setDefaultAuctionStartingPrice(nextAuctionPrice);
      setDefaultAuctionUseRecommended(payload.defaultAuctionUseRecommended);
      setAuctionDurationDays(nextDuration);
      if (saleFormat === 'auction' && !payload.defaultAuctionUseRecommended) {
        setListingPrice(nextAuctionPrice);
      } else if (saleFormat !== 'auction' && !payload.defaultBuyItNowUseRecommended) {
        setListingPrice(nextBuyPrice);
      }

      setDescriptions(prev => prev.map(template =>
        String(template.id) === selectedDescId
          ? {
              ...template,
              auction_duration_days: nextDuration,
              default_buy_it_now_price: payload.defaultBuyItNowPrice,
              default_buy_it_now_use_recommended: payload.defaultBuyItNowUseRecommended,
              default_auction_starting_price: payload.defaultAuctionStartingPrice,
              default_auction_use_recommended: payload.defaultAuctionUseRecommended,
            }
          : template));
      // Also save formula settings to the template (fire-and-forget)
      if (priceSettingsDraft.formulaSettings) {
        const nextFormula = priceSettingsDraft.formulaSettings;
        fetch(`${API_BASE_URL}/DescriptionTemplates/${selectedDescId}/appraisal-settings`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify({ settingsJson: JSON.stringify(nextFormula) }),
        }).then(r => {
          if (r.ok) {
            setFormulaSettings({ ...DEFAULT_FORMULA_SETTINGS, ...nextFormula });
            setDescriptions(prev => prev.map(t =>
              String(t.id) === selectedDescId
                ? { ...t, appraisal_settings: JSON.stringify(nextFormula) }
                : t
            ));
          }
        }).catch(() => {});
      }

      setPriceSettingsOpen(false);
      setPriceSettingsDraft(null);
      showDescMessage('Appraisal settings saved to template.', 'success');
    } catch (err) {
      showDescMessage(`Settings failed to save: ${err.message}`, 'error');
    } finally {
      setPriceSettingsSaving(false);
    }
  }, [priceSettingsDraft, recommendedPriceText, saleFormat, selectedDescId]);

  useEffect(() => {
    const nextRecommendedPrice = recommendedPriceText();
    if (!nextRecommendedPrice || lastRecommendedPriceRef.current === nextRecommendedPrice) return;

    lastRecommendedPriceRef.current = nextRecommendedPrice;

    if (saleFormat === 'auction' && defaultAuctionUseRecommended) {
      setListingPrice(nextRecommendedPrice);
    }
    if (saleFormat !== 'auction' && defaultBuyItNowUseRecommended) {
      setListingPrice(nextRecommendedPrice);
    }
  }, [
    saleFormat,
    defaultAuctionUseRecommended,
    defaultBuyItNowUseRecommended,
    recommendedPriceText,
  ]);

  const handleSuggestTitle = () => {
    titleManualRef.current = false;
    setTitleOutOfDate(false);
    const anyChanged = year !== '' || make !== '' || modelChips.length > 0
      || category !== 'car' || itemType !== 'brochure';
    setListingTitle(anyChanged ? generateTitle(year, make, modelChips, category, itemType, titleFormat) : '');
  };

  // Auto-populate quality details when grade changes
  useEffect(() => {
    setQualityDetails(qualityDetailTemplates[itemQuality] ?? '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemQuality]);

  const handleCopyTitle = () => {
    navigator.clipboard.writeText(listingTitle).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const showProcessMessage = (text, variant) => {
    setProcessMsg(text);
    setProcessMsgVar(variant);
    setProcessMsgKey(k => k + 1);
  };

  const handleProcessImages = async () => {
    if (images.length === 0) return;
    setProcessing(true);
    showProcessMessage('', 'info');
    try {
      const { processListingImageDataUrl } = await loadImageProcessing();
      const processed = [];
      const juryFeedbackRecords = [];
      for (const img of images) {
        const selectionRecords = [];
        const imageHash = await computeImageDataHash(img.dataUrl);
        const url = await processListingImageDataUrl(img.dataUrl, {
          rotateEnsemble: true,
          cropEnsemble: true,
          includeCandidateImages: true,
          candidatePreviewOptions: {
            maxDimension: 180,
            quality: 0.68,
          },
          onSelectionRecord: record => {
            selectionRecords.push({
              ...record,
              sourceImageName: img.name ?? img.fileName ?? '',
            });
          },
          autoRotateLandscape: true,
          autoRotateLandscapeOptions: {
            preferTextOrientation: true,
            fallbackToShape: false,
            direction: 'ccw',
            textOrientationOptions: {
              confidenceRatio: 1.18,
              currentConfidenceRatio: 1.32,
              upsideDownConfidenceRatio: 1.9,
              upsideDownMinimumMargin: 320,
              upsideDownMinimumTopBias: 1.35,
              minimumScore: 120,
            },
          },
          cropRedBorderOptions: {
            method: 'edge-background',
            contentPaddingRatio: 0.052,
            edgeBackgroundShadowSupport: true,
            edgeBackgroundShadowLuminance: 88,
            edgeBackgroundShadowMinRedBias: 8,
            edgeBackgroundMinComponentRatio: 0.004,
            edgeBackgroundKeepLargestRatio: 0.018,
            edgeBackgroundDirectionalCleanup: true,
            edgeBackgroundCleanupLineThreshold: 0.54,
            edgeBackgroundCleanupSegmentThreshold: 0.72,
            edgeBackgroundCleanupMaxTrimRatio: 0.18,
            edgeBackgroundCleanupAdjacencyRadius: 3,
          },
        });
        if (selectionRecords.length > 0) {
          selectionRecords.forEach(record => {
            juryFeedbackRecords.push({
              sourceImageName: img.name ?? img.fileName ?? '',
              imageHash,
              imageProcessingVersion: IMAGE_PROCESSING_VERSION,
              recordType: 'jury',
              stage: record.stage,
              winnerCandidateId: record.winnerId ?? '',
              selectedCandidateId: record.winnerId ?? '',
              allCandidatesIncorrect: false,
              selectionRecord: stripCandidatePreviews(record),
              imageContext: {
                imageId: img.id,
                imageIndex: images.findIndex(item => item.id === img.id),
                imageProcessed: true,
              },
            });
          });
        }
        processed.push({
          ...img,
          originalDataUrl: img.originalDataUrl ?? img.dataUrl,
          dataUrl: url,
          imageProcessingSelectionRecords: selectionRecords,
        });
      }
      setImages(processed);
      setImagesProcessed(true);
      const n = processed.length;
      showProcessMessage(
        `${n} image${n !== 1 ? 's' : ''} processed - auto-rotated where needed, safely cropped, and resized for eBay.`,
        'success',
      );
      setProcessing(false);

      if (juryFeedbackRecords.length > 0) {
        void (async () => {
          try {
            const res = await fetch(`${API_BASE_URL}/ImageProcessingFeedback/record-jury-batch`, {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({ records: juryFeedbackRecords }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.success === false) {
              throw new Error(data.details || data.message || `HTTP ${res.status}`);
            }
          } catch (err) {
            console.warn('[ImageProcessingFeedback] Jury batch save failed:', err);
          }
        })();
      }
    } catch (err) {
      showProcessMessage(`Image processing failed: ${err.message}`, 'error');
    } finally {
      setProcessing(false);
    }
  };

  const getAuthHeaders = () => {
    const lr = JSON.parse(localStorage.getItem('loginResponse') || 'null');
    return {
      'Content-Type': 'application/json',
      ...(lr?.token            && { Authorization:  `Bearer ${lr.token}` }),
      ...(lr?.user?.id         && { 'X-User-Id':    lr.user.id }),
      ...(lr?.user?.role != null && { 'X-User-Role': String(lr.user.role) }),
    };
  };

  // Load stores + description templates on mount, restore saved selections,
  // and handle the OAuth return redirect (?ebayConnected=true&ebaySellerId=…).
  useEffect(() => {
    (async () => {
      // ── Handle OAuth return ──────────────────────────────────────────────
      const params = new URLSearchParams(window.location.search);
      const oauthConnected   = params.get('ebayConnected') === 'true';
      const oauthSellerId    = params.get('ebaySellerId') ?? '';
      if (oauthConnected) {
        window.history.replaceState({}, '', window.location.pathname);
      }

      // ── Load eBay stores ─────────────────────────────────────────────────
      try {
        const storeRes = await fetch(`${API_BASE_URL}/ebay/sellers`, { headers: getAuthHeaders() });
        if (storeRes.ok) {
          const storeData = await storeRes.json();
          const storeList = Array.isArray(storeData) ? storeData : [];
          setStores(storeList);

          if (oauthConnected && oauthSellerId) {
            // Auto-select the newly connected store and persist the preference
            const match = storeList.find(s => s.ebaySellerId === oauthSellerId);
            if (match) {
              setSelectedStoreId(oauthSellerId);
              fetch(`${API_BASE_URL}/DescriptionTemplates/settings/selected-store`, {
                method: 'PUT', headers: getAuthHeaders(),
                body: JSON.stringify({ value: oauthSellerId }),
              }).catch(() => {});
            }
          } else {
            // Restore previously saved store selection
            try {
              const storePrefRes = await fetch(`${API_BASE_URL}/DescriptionTemplates/settings/selected-store`, { headers: getAuthHeaders() });
              if (storePrefRes.ok) {
                const storePref = await storePrefRes.json();
                if (storePref.value && storeList.find(s => s.ebaySellerId === storePref.value)) {
                  setSelectedStoreId(storePref.value);
                }
              }
            } catch { /* silently ignore */ }
          }
        }
      } catch { /* silently ignore */ }

      // ── Load description templates ───────────────────────────────────────
      try {
        const res = await fetch(`${API_BASE_URL}/DescriptionTemplates`, { headers: getAuthHeaders() });
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setDescriptions(list);
        try {
          const prefRes = await fetch(`${API_BASE_URL}/DescriptionTemplates/settings/selected-template`, { headers: getAuthHeaders() });
          if (prefRes.ok) {
            const pref = await prefRes.json();
            const saved = list.find(d => String(d.id) === pref.value);
            if (saved) {
              setSelectedDescId(pref.value);
              setDescHtml(saved.description_content ?? '');
              setDescVariables(parseVars(saved.description_variables));
              setTitleFormat(saved.title_format ?? 'standard');
              applyTemplateSaleSettings(saved);
              applyTemplateFormulaSettings(saved);
              setQualityDetailTemplates(parseQualityTemplates(saved.quality_detail_templates));
            }
          }
        } catch { /* silently ignore */ }
      } catch { /* silently ignore */ }

      if (oauthConnected) {
        showDescMessage('eBay store connected successfully.', 'success');
      }
    })();
  }, []);

  const handleDescIdChange = useCallback((id) => {
    if (id === selectedDescId) return;
    setPendingDescId(id);
    setSwitchTemplateOpen(true);
  }, [selectedDescId]);

  const handleConfirmSwitch = useCallback(() => {
    const t = descriptions.find(d => String(d.id) === pendingDescId);
    setSelectedDescId(pendingDescId);
    setDescHtml(t ? (t.description_content ?? '') : '');
    setDescVariables(t ? parseVars(t.description_variables) : []);
    setTitleFormat(t ? (t.title_format ?? 'standard') : 'standard');
    applyTemplateSaleSettings(t);
    applyTemplateFormulaSettings(t);
    setQualityDetailTemplates(t ? parseQualityTemplates(t.quality_detail_templates) : { ...DEFAULT_QUALITY_TEMPLATES });
    setSwitchTemplateOpen(false);
    setPendingDescId('');
    fetch(`${API_BASE_URL}/DescriptionTemplates/settings/selected-template`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ value: pendingDescId }),
    }).catch(() => {});
  }, [descriptions, pendingDescId]);

  const handleCancelSwitch = useCallback(() => {
    setSwitchTemplateOpen(false);
    setPendingDescId('');
  }, []);

  const handleStoreSelect = useCallback((id) => {
    setSelectedStoreId(id);
    fetch(`${API_BASE_URL}/DescriptionTemplates/settings/selected-store`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ value: id }),
    }).catch(() => {});
  }, []);

  const handleConnectStore = async () => {
    if (!newStoreName.trim()) return;
    setStoreConnecting(true);
    setStoreError('');
    try {
      const createRes = await fetch(`${API_BASE_URL}/ebay/sellers`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ name: newStoreName.trim() }),
      });
      const createData = await createRes.json();
      if (!createRes.ok) throw new Error(createData.message || `HTTP ${createRes.status}`);

      const returnUrl = window.location.href.split('?')[0];
      const oauthRes = await fetch(
        `${API_BASE_URL}/ebay/oauth/start?ebaySellerId=${encodeURIComponent(createData.ebay_seller_id)}&returnUrl=${encodeURIComponent(returnUrl)}`,
        { headers: getAuthHeaders() },
      );
      const oauthData = await oauthRes.json();
      if (!oauthRes.ok) throw new Error(oauthData.message || `HTTP ${oauthRes.status}`);

      window.location.href = oauthData.authorizationUrl;
    } catch (err) {
      setStoreError(`Failed to connect: ${err.message}`);
      setStoreConnecting(false);
    }
  };

  const handleReconnectStore = async () => {
    if (!selectedStoreId) return;
    try {
      const returnUrl = window.location.href.split('?')[0];
      const res = await fetch(
        `${API_BASE_URL}/ebay/oauth/start?ebaySellerId=${encodeURIComponent(selectedStoreId)}&returnUrl=${encodeURIComponent(returnUrl)}`,
        { headers: getAuthHeaders() },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      window.location.href = data.authorizationUrl;
    } catch (err) {
      showDescMessage(`Failed to start reconnect: ${err.message}`, 'error');
    }
  };

  const showDescMessage = (text, variant) => {
    setDescMsg(text);
    setDescMsgVariant(variant);
    setDescMsgKey(k => k + 1);
  };

  const loadSellerPolicies = useCallback(async ({ forceRefresh = false } = {}) => {
    if (!selectedStoreId) {
      setSellerPolicies(null);
      setSellerPoliciesError('');
      return;
    }

    forceRefresh ? setSellerPoliciesRefreshing(true) : setSellerPoliciesLoading(true);
    setSellerPoliciesError('');
    try {
      const endpoint = `${API_BASE_URL}/ebay/sellers/${encodeURIComponent(selectedStoreId)}/policies${forceRefresh ? '/refresh' : ''}`;
      const res = await fetch(endpoint, {
        method: forceRefresh ? 'POST' : 'GET',
        headers: getAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.error || data.message || `HTTP ${res.status}`);
      }
      setSellerPolicies(data);
      setInventoryLocationReady(Boolean(data?.inventoryLocation?.exists));
      if (forceRefresh) {
        showDescMessage(`eBay business policies refreshed for ${selectedStoreId}.`, 'success');
      }
    } catch (err) {
      const message = err?.message || 'Unable to load eBay business policies.';
      setSellerPoliciesError(message);
      if (forceRefresh) showDescMessage(`Policy refresh failed: ${message}`, 'error');
    } finally {
      setSellerPoliciesLoading(false);
      setSellerPoliciesRefreshing(false);
    }
  }, [selectedStoreId]);

  useEffect(() => {
    setInventoryLocationReady(false);
    loadSellerPolicies();
  }, [loadSellerPolicies]);

  const resetDescModalState = useCallback(() => {
    setDescName('');
    setDescHtml('');
    setDescVariables([]);
    setNewVarCode('');
    setNewVarField('year');
    setDescError('');
  }, []);

  useEffect(() => {
    const handleModalEscape = (event) => {
      if (event.key !== 'Escape') return;

      let handled = true;
      if (previewImgId) {
        setPreviewImgId(null);
      } else if (helpTopic) {
        setHelpTopic(null);
      } else if (modelModalOpen) {
        setModelModalOpen(false);
      } else if (soldModalOpen) {
        setSoldModalOpen(false);
      } else if (listingsModalOpen) {
        setListingsModalOpen(false);
      } else if (deleteDescOpen && !descDeleting) {
        setDeleteDescOpen(false);
      } else if (switchTemplateOpen) {
        setSwitchTemplateOpen(false);
        setPendingDescId('');
      } else if (editDescOpen && !descSaving) {
        setEditDescOpen(false);
        resetDescModalState();
      } else if (qualityTplEditOpen && !qualityTplSaving) {
        setQualityTplEditOpen(false);
      } else if (addStoreOpen && !storeConnecting) {
        setAddStoreOpen(false);
      } else if (addDescOpen && !descSaving) {
        setAddDescOpen(false);
        resetDescModalState();
      } else if (listingDescOpen && !descSaving) {
        setListingDescOpen(false);
      } else if (descPreviewOpen) {
        setDescPreviewOpen(false);
      } else if (priceSettingsOpen && !priceSettingsSaving) {
        setPriceSettingsOpen(false);
      } else if (inventoryLocationOpen && !inventoryLocationSaving) {
        setInventoryLocationOpen(false);
      } else {
        handled = false;
      }

      if (handled) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener('keydown', handleModalEscape);
    return () => window.removeEventListener('keydown', handleModalEscape);
  }, [
    addDescOpen,
    addStoreOpen,
    deleteDescOpen,
    descDeleting,
    descPreviewOpen,
    descSaving,
    editDescOpen,
    helpTopic,
    inventoryLocationOpen,
    inventoryLocationSaving,
    listingDescOpen,
    listingsModalOpen,
    modelModalOpen,
    previewImgId,
    priceSettingsOpen,
    priceSettingsSaving,
    qualityTplEditOpen,
    qualityTplSaving,
    resetDescModalState,
    soldModalOpen,
    storeConnecting,
    switchTemplateOpen,
  ]);

  const handleSaveDesc = async () => {
    if (!descName.trim()) { setDescError('A template name is required.'); return; }
    setDescSaving(true);
    setDescError('');
    try {
      const res = await fetch(`${API_BASE_URL}/DescriptionTemplates`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ name: descName.trim(), content: '', variables: '[]' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      setDescriptions(prev => [...prev, data]);
      setSelectedDescId(String(data.id));
      setDescHtml(data.description_content ?? '');
      setDescVariables(parseVars(data.description_variables));
      setSaleFormat('buy_it_now');
      setAuctionDurationDays(7);
      setDefaultBuyItNowPrice('');
      setDefaultBuyItNowUseRecommended(true);
      setDefaultAuctionStartingPrice('');
      setDefaultAuctionUseRecommended(true);
      setListingPrice(recommendedPriceText());
      setAddDescOpen(false);
      resetDescModalState();
      showDescMessage(`Template "${data.name}" created.`, 'success');
    } catch (err) {
      setDescError(`Failed to create: ${err.message}`);
    } finally {
      setDescSaving(false);
    }
  };

  const handleEditDesc = async () => {
    if (!descName.trim()) { setDescError('A template name is required.'); return; }
    setDescSaving(true);
    setDescError('');
    try {
      const existing = descriptions.find(d => String(d.id) === editDescId);
      const res = await fetch(`${API_BASE_URL}/DescriptionTemplates/${editDescId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: descName.trim(),
          content: existing?.description_content ?? '',
          variables: existing?.description_variables ?? '[]',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      const updated = { ...existing, ...data };
      setDescriptions(prev => prev.map(d => String(d.id) === editDescId ? updated : d));
      setEditDescOpen(false);
      resetDescModalState();
      // Restore active template fields that resetDescModalState just cleared
      setDescHtml(updated.description_content ?? '');
      setDescVariables(parseVars(updated.description_variables));
      setTitleFormat(updated.title_format ?? 'standard');
      showDescMessage(`Template renamed to "${data.name}".`, 'success');
    } catch (err) {
      setDescError(`Failed to rename: ${err.message}`);
    } finally {
      setDescSaving(false);
    }
  };

  const handleDeleteDesc = async () => {
    if (deleteConfirmText !== 'DELETE DESCRIPTION') return;
    setDescDeleting(true);
    const deletedName = descriptions.find(d => String(d.id) === selectedDescId)?.name ?? 'template';
    try {
      const res = await fetch(`${API_BASE_URL}/DescriptionTemplates/${selectedDescId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = data.message || `HTTP ${res.status}`;
        // 404 means global / not-owned — surface as a warning rather than an error
        if (res.status === 404) throw Object.assign(new Error(msg), { warn: true });
        throw new Error(msg);
      }
      setDescriptions(prev => prev.filter(d => String(d.id) !== selectedDescId));
      setSelectedDescId('');
      setDeleteDescOpen(false);
      setDeleteConfirmText('');
      showDescMessage(`Template "${deletedName}" deleted.`, 'success');
    } catch (err) {
      setDescError(err.message);
      showDescMessage(
        err.warn
          ? `Could not delete "${deletedName}" — it may be a shared system template.`
          : `Failed to delete template: ${err.message}`,
        err.warn ? 'warning' : 'error',
      );
    } finally {
      setDescDeleting(false);
    }
  };

  const handleSaveListingDesc = async () => {
    if (!selectedDescId || !descHtml.trim()) return;
    const t = descriptions.find(d => String(d.id) === selectedDescId);
    if (!t) return;
    setDescSaving(true);
    setDescError('');
    try {
      const res = await fetch(`${API_BASE_URL}/DescriptionTemplates/${selectedDescId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ name: t.name, content: descHtml, variables: JSON.stringify(descVariables) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      setDescriptions(prev => prev.map(d => String(d.id) === selectedDescId ? { ...d, ...data } : d));
      showDescMessage(`Template "${data.name}" saved successfully.`, 'success');
    } catch (err) {
      showDescMessage(`Failed to save: ${err.message}`, 'error');
    } finally {
      setDescSaving(false);
    }
  };

  const handleSaveQualityTemplates = async () => {
    if (!selectedDescId) return;
    const t = descriptions.find(d => String(d.id) === selectedDescId);
    if (!t) return;
    setQualityTplSaving(true);
    setQualityTplError('');
    try {
      const res = await fetch(`${API_BASE_URL}/DescriptionTemplates/${selectedDescId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: t.name,
          content: t.description_content ?? '',
          variables: t.description_variables ?? '[]',
          qualityDetailTemplates: JSON.stringify(qualityTplDraft),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      const parsed = parseQualityTemplates(data.quality_detail_templates ?? JSON.stringify(qualityTplDraft));
      setQualityDetailTemplates(parsed);
      setDescriptions(prev => prev.map(d => String(d.id) === selectedDescId ? { ...d, ...data } : d));
      setQualityTplEditOpen(false);
      showDescMessage('Quality detail templates saved.', 'success');
    } catch (err) {
      setQualityTplError(`Failed to save: ${err.message}`);
    } finally {
      setQualityTplSaving(false);
    }
  };

  const handleDescFileImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setDescHtml(ev.target.result ?? '');
    reader.readAsText(file);
    e.target.value = '';
  };

  // ── Canvas histogram similarity ───────────────────────────────────────────
  // 2D DCT → take top-left 8×8 low-frequency coefficients (skip DC) → median-threshold to 63 bits.
  // This is the standard perceptual hash (pHash) algorithm.
  // Primary: pHash structural similarity (0-1).
  // Secondary: edge-density ratio similarity — penalises pairing a text-heavy image with a plain one.
  // Run comparisons whenever a new set of results arrives.
  useEffect(() => {
    if (!results.length || !appraisedImageUrl) return;

    const initial = {};
    results.forEach(r => { if (r.imageUrl) initial[r.itemId] = 'loading'; });
    setAppraisalScoring(Object.keys(initial).length > 0);
    setVisualScores(initial);
    setVisualDetails({});

    results.forEach(async (item) => {
      if (!item.imageUrl) return;
      const proxyUrl = `${API_BASE_URL}/EbayListingTool/proxy-image?url=${encodeURIComponent(item.imageUrl)}`;
      try {
        const details = await computeSimilarityDetails(appraisedImageUrl, proxyUrl);
        setVisualScores(prev => ({ ...prev, [item.itemId]: details.score }));
        setVisualDetails(prev => ({ ...prev, [item.itemId]: details }));
      } catch {
        setVisualScores(prev => ({ ...prev, [item.itemId]: 'error' }));
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, appraisedImageUrl]);

  // Once ALL image scores have resolved, build deduction pool from results above the
  // likeness threshold, deduce year/make/model from that pool, apply bonuses + penalties,
  // run a consensus gap check, then auto-select if both year and make are confirmed.
  useEffect(() => {
    if (!results.length) {
      setAppraisalScoring(false);
      return;
    }

    const itemsWithImages = results.filter(r => r.imageUrl);
    const allComparisonsFinished = itemsWithImages.length === 0 || itemsWithImages.every(
      r => r.itemId in visualScores && visualScores[r.itemId] !== 'loading'
    );
    if (!allComparisonsFinished) {
      setAppraisalScoring(true);
      return;
    }

    const scored = scoreAppraisalResults({
      results: results.map(item => ({ ...item, similarityDetails: visualDetails[item.itemId] })),
      visualScores,
      formulaSettings,
      dictionaryMakes,
      mergedModels,
    });
    if (!scored) {
      autoSelectedRef.current = new Set();
      setSelected(new Set());
      setAppraisalScoring(false);
      return;
    }

    setDeducedYear(scored.bestYear);
    setDeducedMake(scored.bestMakeLower);
    setFinalScores(scored.finalScores);
    setScoreDetails(scored.scoreDetails ?? {});
    autoSelectedRef.current = scored.autoSelected;
    setSelected(scored.autoSelected);
    setAppraisalScoring(false);
    setAppraisalMsg(`${results.length} eBay listing${results.length === 1 ? '' : 's'} scored. ${scored.autoSelected.size} selected automatically.`);
    setAppraisalMsgVariant('success');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visualScores, visualDetails, results]);

  // Visual scoring for sold results (same pHash pipeline as active listings).
  useEffect(() => {
    if (!soldResults.length || !appraisedImageUrl) return;
    const initial = {};
    soldResults.forEach(r => { if (r.imageUrl) initial[r.itemId] = 'loading'; });
    setSoldVisualScores(initial);
    setSoldVisualDetails({});
    soldResults.forEach(async (item) => {
      if (!item.imageUrl) return;
      const proxyUrl = `${API_BASE_URL}/EbayListingTool/proxy-image?url=${encodeURIComponent(item.imageUrl)}`;
      try {
        const details = await computeSimilarityDetails(appraisedImageUrl, proxyUrl);
        setSoldVisualScores(prev => ({ ...prev, [item.itemId]: details.score }));
        setSoldVisualDetails(prev => ({ ...prev, [item.itemId]: details }));
      } catch {
        setSoldVisualScores(prev => ({ ...prev, [item.itemId]: 'error' }));
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soldResults, appraisedImageUrl]);

  // Final scoring for sold results — same formula as active listings, uses already-deduced year/make.
  useEffect(() => {
    const itemsWithImages = soldResults.filter(r => r.imageUrl);
    if (!itemsWithImages.length) return;
    const allScored = itemsWithImages.every(
      r => r.itemId in soldVisualScores && soldVisualScores[r.itemId] !== 'loading'
    );
    if (!allScored) return;

    const fs = formulaSettings;
    const final = {};
    soldResults.forEach(r => {
      const imgScore = typeof soldVisualScores[r.itemId] === 'number' ? soldVisualScores[r.itemId] : null;
      if (imgScore === null) return;
      const tl = r.title.toLowerCase();
      let score = imgScore;
      if (deducedYear && tl.includes(deducedYear)) score += fs.yearMatchBonus;
      if (deducedMake && containsDictionaryTerm(r.title, deducedMake)) score += fs.makeMatchBonus;
      if ((Number(soldVisualDetails[r.itemId]?.jury?.spread) || 0) > 34) score += fs.visualUncertaintyPenalty ?? 0;
      final[r.itemId] = Math.min(100, Math.max(0, score));
    });
    setSoldFinalScores(final);

    const scoreValues = Object.values(final).filter(s => typeof s === 'number').sort((a, b) => b - a);
    const topScore = scoreValues[0] ?? 0;
    const medianIdx = Math.floor(scoreValues.length / 2);
    const medianScore = scoreValues[medianIdx] ?? 0;
    const hasStandout = topScore >= fs.autoSelectThreshold && (topScore - medianScore) >= fs.standoutGapRequired;

    setSoldSelected(new Set(
      hasStandout
        ? soldResults.filter(r => {
            const s = final[r.itemId];
            if (typeof s !== 'number' || s < fs.autoSelectThreshold) return false;
            const imageScore = typeof soldVisualScores[r.itemId] === 'number' ? soldVisualScores[r.itemId] : 0;
            if (imageScore < fs.minimumAutoSelectImageScore) return false;
            const tl = r.title.toLowerCase();
            const yearOk = !deducedYear || tl.includes(deducedYear);
            const makeOk = !deducedMake || containsDictionaryTerm(r.title, deducedMake);
            return yearOk && makeOk;
          }).map(r => r.itemId)
        : []
    ));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soldVisualScores, soldVisualDetails, soldResults]);

  // Re-run year / make / model deduction whenever the user's selection changes in either panel.
  useEffect(() => {
    const pool = [
      ...results.filter(r => selected.has(r.itemId)),
      ...soldResults.filter(r => soldSelected.has(r.itemId)),
    ];
    if (pool.length === 0) return;

    // Year: most frequent 4-digit token
    const yearCounts = {};
    pool.forEach(r =>
      r.title.split(/\s+/).forEach(w => {
        if (/^\d{4}$/.test(w)) yearCounts[w] = (yearCounts[w] || 0) + 1;
      })
    );
    const bestYear = Object.entries(yearCounts).sort(([, a], [, b]) => b - a)[0]?.[0] ?? '';

    // Make: most frequent known make
    const makeCounts = {};
    pool.forEach(r => {
      dictionaryMakes.forEach(m => { if (containsDictionaryTerm(r.title, m)) makeCounts[m] = (makeCounts[m] || 0) + 1; });
    });
    const bestMakeLower = Object.entries(makeCounts).sort(([, a], [, b]) => b - a)[0]?.[0] ?? '';
    const bestMakeDisplay = bestMakeLower;

    // Models: only those appearing in ≥50% of pool titles, capped at 5
    const modelList = mergedModels[bestMakeLower] ?? [];
    const modelCounts = {};
    pool.forEach(r => {
      modelList.forEach(m => { if (containsDictionaryTerm(r.title, m)) modelCounts[m] = (modelCounts[m] || 0) + 1; });
    });
    const matchedModels = Object.entries(modelCounts)
      .filter(([, count]) => count >= Math.ceil(pool.length * 0.5))
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([m]) => m);

    if (bestYear)        setYear(bestYear);
    if (bestMakeDisplay) setMake(bestMakeDisplay);
    setModelOccurrences(modelCounts);
    if (matchedModels.length > 0)
      setModelChips(matchedModels.map(m => ({ name: toModelDisplay(m), count: modelCounts[m] })));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, soldSelected]);

  const addImages = useCallback(async (files) => {
    setImagesProcessed(false);

    const isHeicFile = (f) => {
      const type = f.type.toLowerCase();
      const name = f.name.toLowerCase();
      return type === 'image/heic' || type === 'image/heif'
        || name.endsWith('.heic') || name.endsWith('.heif');
    };

    const readAsDataUrl = (blob) => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = e => resolve(e.target.result);
      reader.readAsDataURL(blob);
    });

    const fileArray = Array.from(files).filter(f =>
      f.type.startsWith('image/') || isHeicFile(f)
    );
    if (fileArray.length === 0) return;

    const regularFiles = fileArray.filter(f => !isHeicFile(f));
    const heicFiles    = fileArray.filter(isHeicFile);

    // Regular images — existing fire-and-forget behaviour
    regularFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = e =>
        setImages(prev => [...prev, {
          id: crypto.randomUUID(),
          name: file.name,
          dataUrl: e.target.result,
          originalDataUrl: e.target.result,
        }]);
      reader.readAsDataURL(file);
    });

    // HEIC files — convert to JPEG first, then add
    if (heicFiles.length > 0) {
      setHeicConverting(true);
      try {
        for (const file of heicFiles) {
          try {
            const result = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
            const blob   = Array.isArray(result) ? result[0] : result;
            const dataUrl = await readAsDataUrl(blob);
            setImages(prev => [...prev, {
              id: crypto.randomUUID(),
              name: file.name,
              dataUrl,
              originalDataUrl: dataUrl,
            }]);
          } catch (err) {
            console.error('[HEIC] Conversion failed for', file.name, err);
          }
        }
      } finally {
        setHeicConverting(false);
      }
    }
  }, []);

  const removeImage = useCallback((id) => {
    setImages(prev => {
      const next = prev.filter(img => img.id !== id);
      if (next.length === 0) setImagesProcessed(false);
      if (!next.some(img => img.id === previewImgId)) setPreviewImgId(null);
      return next;
    });
  }, [previewImgId]);

  const buildImageFromProcessingSelection = useCallback(async (image, record, candidateId) => {
    if (!image || !record || !candidateId) return '';
    const cropRecord = getProcessingRecordByStage(image, 'crop');
    const rotateRecord = getProcessingRecordByStage(image, 'rotate');
    const cropCandidateId = record.stage === 'crop'
      ? candidateId
      : getMarkedProcessingCandidateId(image, 'crop');
    const rotateCandidateId = record.stage === 'rotate'
      ? candidateId
      : getMarkedProcessingCandidateId(image, 'rotate');

    let nextDataUrl = image.originalDataUrl ?? image.dataUrl;
    if (cropCandidateId && cropRecord) {
      const cropOutput = getCandidateOutputDataUrl(cropRecord, cropCandidateId);
      if (cropOutput) {
        nextDataUrl = cropOutput;
      } else if (record.stage === 'crop') {
        return '';
      }
    }

    const rotationDegrees = getRotationDegreesForCandidate(rotateRecord, rotateCandidateId);
    if (rotationDegrees) {
      const { rotateImage } = await loadImageProcessing();
      nextDataUrl = await rotateImage(nextDataUrl, rotationDegrees, { outputType: 'image/jpeg', quality: 0.92 });
    }
    return nextDataUrl;
  }, []);

  const applyImageProcessingSelection = useCallback(async (record, candidateId, successMessage) => {
    if (!previewImage || !record || !candidateId) return false;
    const nextDataUrl = await buildImageFromProcessingSelection(previewImage, record, candidateId);
    if (!nextDataUrl) {
      setImageFeedbackMsg('Candidate image is not available to apply.');
      return false;
    }
    setImages(prev => prev.map(img => (
      img.id === previewImage.id ? { ...img, dataUrl: nextDataUrl } : img
    )));
    if (successMessage) setImageFeedbackMsg(successMessage);
    return true;
  }, [buildImageFromProcessingSelection, previewImage]);

  const recordRotationAuditFeedback = useCallback(async ({
    image,
    targetDataUrl,
    action,
    appliedRotationDegrees = 0,
    auditRotationDeltaDegrees = 0,
    finalRotationDegrees = 0,
  }) => {
    const rotateRecord = getProcessingRecordByStage(image, 'rotate');
    if (!image || !rotateRecord) {
      setImageFeedbackMsg(action === 'original'
        ? 'Original image restored for this slot.'
        : 'Image rotated.');
      return;
    }

    const processedCandidateId = getMarkedProcessingCandidateId(image, 'rotate');
    const processedRotationDegrees = getRotationDegreesForCandidate(rotateRecord, processedCandidateId);
    const selectedCandidateId = getRotationCandidateIdForDegrees(rotateRecord, finalRotationDegrees);
    const feedbackKey = `${image.id}:rotate:${action}:${normalizeRotationDegrees(finalRotationDegrees)}`;
    setImageFeedbackSaving(feedbackKey);
    setImageFeedbackMsg('');

    try {
      const imageHash = await computeImageDataHash(targetDataUrl);
      const payload = {
        sourceImageName: image.name ?? '',
        imageHash,
        imageProcessingVersion: rotateRecord.imageProcessingVersion ?? IMAGE_PROCESSING_VERSION,
        recordType: 'human',
        stage: 'rotate',
        winnerCandidateId: rotateRecord.winnerId ?? '',
        selectedCandidateId,
        allCandidatesIncorrect: false,
        selectionRecord: stripCandidatePreviews(rotateRecord),
        imageContext: {
          imageId: image.id,
          imageIndex: images.findIndex(img => img.id === image.id),
          imageProcessed: imagesProcessed,
          auditAction: action,
          appliedRotationDegrees: normalizeRotationDegrees(appliedRotationDegrees),
          processedCandidateId,
          processedRotationDegrees,
          auditRotationDeltaDegrees: normalizeRotationDegrees(auditRotationDeltaDegrees),
          finalRotationDegrees: normalizeRotationDegrees(finalRotationDegrees),
        },
      };

      const res = await fetch(`${API_BASE_URL}/ImageProcessingFeedback/record`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.details || data.message || `HTTP ${res.status}`);
      }

      setImages(prev => prev.map(img => {
        if (img.id !== image.id) return img;
        const corrections = {
          ...(img.imageProcessingFeedbackCorrections ?? {}),
          rotate: {
            selectedCandidateId: selectedCandidateId || null,
            allCandidatesIncorrect: false,
            recordedAt: new Date().toISOString(),
            auditAction: action,
            processedRotationDegrees,
            auditRotationDeltaDegrees: normalizeRotationDegrees(auditRotationDeltaDegrees),
            finalRotationDegrees: normalizeRotationDegrees(finalRotationDegrees),
          },
        };
        return {
          ...img,
          imageProcessingFeedbackCorrections: corrections,
        };
      }));

      setImageFeedbackMsg('Rotation feedback saved.');
    } catch (err) {
      setImageFeedbackMsg(`Rotation feedback failed to save: ${err.message}`);
    } finally {
      setImageFeedbackSaving('');
    }
  }, [images, imagesProcessed]);

  const rotatePreviewImage = useCallback(async (degrees) => {
    if (!previewImage) return;
    const { rotateImage } = await loadImageProcessing();
    const rotated = await rotateImage(previewImage.dataUrl, degrees, { outputType: 'image/jpeg', quality: 0.92 });
    const processedCandidateId = getMarkedProcessingCandidateId(previewImage, 'rotate');
    const processedRotationDegrees = getRotationDegreesForCandidate(
      getProcessingRecordByStage(previewImage, 'rotate'),
      processedCandidateId,
    );
    const nextAuditDelta = normalizeRotationDegrees((previewImage.imageAuditRotationDeltaDegrees ?? 0) + degrees);
    const finalRotationDegrees = normalizeRotationDegrees(processedRotationDegrees + nextAuditDelta);
    setImages(prev => prev.map(img =>
      img.id === previewImage.id ? {
        ...img,
        dataUrl: rotated,
        imageAuditRotationDeltaDegrees: nextAuditDelta,
      } : img));
    await recordRotationAuditFeedback({
      image: previewImage,
      targetDataUrl: rotated,
      action: 'rotate',
      appliedRotationDegrees: degrees,
      auditRotationDeltaDegrees: nextAuditDelta,
      finalRotationDegrees,
    });
  }, [previewImage, recordRotationAuditFeedback]);

  const restoreOriginalPreviewImage = useCallback(() => {
    if (!previewImage) return;
    const originalDataUrl = previewImage.originalDataUrl ?? previewImage.dataUrl;
    const processedCandidateId = getMarkedProcessingCandidateId(previewImage, 'rotate');
    const processedRotationDegrees = getRotationDegreesForCandidate(
      getProcessingRecordByStage(previewImage, 'rotate'),
      processedCandidateId,
    );
    const nextAuditDelta = normalizeRotationDegrees(0 - processedRotationDegrees);
    setImages(prev => prev.map(img => (
      img.id === previewImage.id ? {
        ...img,
        dataUrl: originalDataUrl,
        imageAuditRotationDeltaDegrees: nextAuditDelta,
      } : img
    )));
    recordRotationAuditFeedback({
      image: previewImage,
      targetDataUrl: originalDataUrl,
      action: 'original',
      appliedRotationDegrees: nextAuditDelta,
      auditRotationDeltaDegrees: nextAuditDelta,
      finalRotationDegrees: 0,
    });
  }, [previewImage, recordRotationAuditFeedback]);

  const recordManualCropAuditFeedback = useCallback(async ({
    image,
    targetDataUrl,
    cropRectImagePixels,
    cropRectDisplayPixels,
    sourceNaturalWidth,
    sourceNaturalHeight,
  }) => {
    if (!image || !targetDataUrl) return false;

    const cropRecord = getProcessingRecordByStage(image, 'crop');
    const feedbackKey = `${image.id}:crop:manual`;
    setImageFeedbackSaving(feedbackKey);
    setImageFeedbackMsg('');

    try {
      const imageHash = await computeImageDataHash(targetDataUrl);
      const selectionRecord = cropRecord
        ? stripCandidatePreviews(cropRecord)
        : {
          stage: 'crop',
          winnerId: '',
          winnerName: 'Manual crop',
          decisionMode: 'manual-audit',
          candidates: [],
          votes: [],
          imageProcessingVersion: IMAGE_PROCESSING_VERSION,
        };
      const payload = {
        sourceImageName: image.name ?? '',
        imageHash,
        imageProcessingVersion: cropRecord?.imageProcessingVersion ?? IMAGE_PROCESSING_VERSION,
        recordType: 'human',
        stage: 'crop',
        winnerCandidateId: cropRecord?.winnerId ?? '',
        selectedCandidateId: 'manual-crop',
        allCandidatesIncorrect: false,
        selectionRecord,
        imageContext: {
          imageId: image.id,
          imageIndex: images.findIndex(img => img.id === image.id),
          imageProcessed: imagesProcessed,
          auditAction: 'manual-crop',
          cropRectImagePixels,
          cropRectDisplayPixels,
          sourceNaturalWidth,
          sourceNaturalHeight,
          manualCropResultDataUrl: targetDataUrl,
        },
        notes: 'Manual crop target saved from image audit.',
      };

      const res = await fetch(`${API_BASE_URL}/ImageProcessingFeedback/record`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.details || data.message || `HTTP ${res.status}`);
      }

      setImages(prev => prev.map(img => {
        if (img.id !== image.id) return img;
        const corrections = {
          ...(img.imageProcessingFeedbackCorrections ?? {}),
          crop: {
            selectedCandidateId: 'manual-crop',
            allCandidatesIncorrect: false,
            recordedAt: new Date().toISOString(),
            auditAction: 'manual-crop',
            cropRectImagePixels,
          },
        };
        return {
          ...img,
          imageProcessingFeedbackCorrections: corrections,
        };
      }));

      setImageFeedbackMsg('Manual crop saved to audit.');
      return true;
    } catch (err) {
      setImageFeedbackMsg(`Manual crop audit failed to save: ${err.message}`);
      return false;
    } finally {
      setImageFeedbackSaving('');
    }
  }, [images, imagesProcessed]);

  const getManualCropPoint = useCallback((event) => {
    const img = previewImageElementRef.current;
    if (!img) return null;
    const imageBounds = img.getBoundingClientRect();
    const wrapperBounds = event.currentTarget.getBoundingClientRect();
    const imageX = Math.max(0, Math.min(imageBounds.width, event.clientX - imageBounds.left));
    const imageY = Math.max(0, Math.min(imageBounds.height, event.clientY - imageBounds.top));
    return {
      x: imageX,
      y: imageY,
      displayX: imageX + imageBounds.left - wrapperBounds.left,
      displayY: imageY + imageBounds.top - wrapperBounds.top,
    };
  }, []);

  const handleManualCropPointerDown = useCallback((event) => {
    if (!manualCropActive) return;
    const point = getManualCropPoint(event);
    if (!point) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    manualCropStartRef.current = point;
    setManualCropDragging(true);
    setManualCropRect({
      x: point.x,
      y: point.y,
      displayX: point.displayX,
      displayY: point.displayY,
      width: 0,
      height: 0,
    });
  }, [getManualCropPoint, manualCropActive]);

  const handleManualCropPointerMove = useCallback((event) => {
    if (!manualCropActive || !manualCropDragging || !manualCropStartRef.current) return;
    const point = getManualCropPoint(event);
    if (!point) return;
    const start = manualCropStartRef.current;
    setManualCropRect({
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      displayX: Math.min(start.displayX, point.displayX),
      displayY: Math.min(start.displayY, point.displayY),
      width: Math.abs(point.x - start.x),
      height: Math.abs(point.y - start.y),
    });
  }, [getManualCropPoint, manualCropActive, manualCropDragging]);

  const handleManualCropPointerUp = useCallback((event) => {
    if (!manualCropActive) return;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    setManualCropDragging(false);
  }, [manualCropActive]);

  const applyManualCrop = useCallback(async () => {
    const img = previewImageElementRef.current;
    if (!previewImage || !img || !manualCropRect || manualCropRect.width < 8 || manualCropRect.height < 8) {
      setImageFeedbackMsg('Drag a crop box on the image before applying.');
      return;
    }
    const bounds = img.getBoundingClientRect();
    const scaleX = img.naturalWidth / bounds.width;
    const scaleY = img.naturalHeight / bounds.height;
    const cropRectImagePixels = {
      x: Math.round(manualCropRect.x * scaleX),
      y: Math.round(manualCropRect.y * scaleY),
      width: Math.round(manualCropRect.width * scaleX),
      height: Math.round(manualCropRect.height * scaleY),
    };
    const cropRectDisplayPixels = {
      x: Math.round(manualCropRect.x),
      y: Math.round(manualCropRect.y),
      width: Math.round(manualCropRect.width),
      height: Math.round(manualCropRect.height),
    };
    const { cropImageRect } = await loadImageProcessing();
    const cropped = await cropImageRect(previewImage.dataUrl, cropRectImagePixels, { outputType: 'image/jpeg', quality: 0.92 });
    setImages(prev => prev.map(item => (
      item.id === previewImage.id ? { ...item, dataUrl: cropped } : item
    )));
    await recordManualCropAuditFeedback({
      image: previewImage,
      targetDataUrl: cropped,
      cropRectImagePixels,
      cropRectDisplayPixels,
      sourceNaturalWidth: img.naturalWidth,
      sourceNaturalHeight: img.naturalHeight,
    });
    setManualCropActive(false);
    setManualCropRect(null);
  }, [manualCropRect, previewImage, recordManualCropAuditFeedback]);

  const saveImageProcessingFeedback = useCallback(async (record, selectedCandidateId, allCandidatesIncorrect = false, options = {}) => {
    if (!previewImage || !record) return;

    const selectedCandidateIds = Array.isArray(options.selectedCandidateIds)
      ? [...new Set(options.selectedCandidateIds.filter(Boolean))]
      : selectedCandidateId ? [selectedCandidateId] : [];
    const selectedCandidateSummary = selectedCandidateIds.join('|');
    const feedbackKey = `${previewImage.id}:${record.stage}:${selectedCandidateSummary || selectedCandidateId || 'all-incorrect'}`;
    setImageFeedbackSaving(feedbackKey);
    setImageFeedbackMsg('');

    try {
      const imageHash = await computeImageDataHash(previewImage.dataUrl);
      const payload = {
        sourceImageName: previewImage.name ?? '',
        imageHash,
        imageProcessingVersion: record.imageProcessingVersion ?? IMAGE_PROCESSING_VERSION,
        recordType: 'human',
        stage: record.stage,
        winnerCandidateId: record.winnerId ?? '',
        selectedCandidateId: allCandidatesIncorrect ? '' : (selectedCandidateSummary || selectedCandidateId),
        allCandidatesIncorrect,
        selectionRecord: stripCandidatePreviews(record),
        imageContext: {
          imageId: previewImage.id,
          imageIndex: images.findIndex(img => img.id === previewImage.id),
          imageProcessed: imagesProcessed,
          correctCandidateIds: selectedCandidateIds,
          feedbackMode: selectedCandidateIds.length > 1 ? 'multi-correct' : 'single-correct',
        },
      };

      const res = await fetch(`${API_BASE_URL}/ImageProcessingFeedback/record`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.details || data.message || `HTTP ${res.status}`);
      }

      if (!options.feedbackOnly && !allCandidatesIncorrect && selectedCandidateId) {
        await applyImageProcessingSelection(record, selectedCandidateId);
      }

      setImages(prev => prev.map(img => {
        if (img.id !== previewImage.id) return img;
        const hasExplicitCandidateSet = Array.isArray(options.selectedCandidateIds);
        const corrections = {
          ...(img.imageProcessingFeedbackCorrections ?? {}),
          [record.stage]: {
            selectedCandidateId: allCandidatesIncorrect
              ? null
              : hasExplicitCandidateSet
                ? (selectedCandidateIds[0] ?? null)
                : selectedCandidateId,
            selectedCandidateIds: allCandidatesIncorrect ? [] : selectedCandidateIds,
            allCandidatesIncorrect,
            recordedAt: new Date().toISOString(),
          },
        };
        return {
          ...img,
          imageProcessingFeedbackCorrections: corrections,
        };
      }));
      setImageFeedbackMsg(allCandidatesIncorrect
        ? `${record.stage} feedback saved: all candidates incorrect.`
        : selectedCandidateIds.length === 0
          ? `${record.stage} feedback saved: no correct candidates marked.`
        : selectedCandidateIds.length > 1
          ? `${record.stage} feedback saved: ${selectedCandidateIds.length} correct candidates.`
          : `${record.stage} feedback saved.`);
    } catch (err) {
      setImageFeedbackMsg(`Feedback failed to save: ${err.message}`);
    } finally {
      setImageFeedbackSaving('');
    }
  }, [applyImageProcessingSelection, images, imagesProcessed, previewImage]);

  const toggleCropCandidateFeedback = useCallback((record, candidateId) => {
    if (!previewImage || !record || record.stage !== 'crop') return;
    const currentIds = getCorrectProcessingCandidateIds(previewImage, record.stage);
    const nextIds = currentIds.includes(candidateId)
      ? currentIds.filter(id => id !== candidateId)
      : [...currentIds, candidateId];
    saveImageProcessingFeedback(record, nextIds[0] ?? candidateId, false, {
      selectedCandidateIds: nextIds,
      feedbackOnly: true,
    });
  }, [previewImage, saveImageProcessingFeedback]);

  const useImageProcessingCandidate = useCallback((record, candidateId) => {
    applyImageProcessingSelection(record, candidateId, `${record.stage} candidate applied as the image to use.`);
  }, [applyImageProcessingSelection]);

  const handleTileDragStart = useCallback((e, idx) => {
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/tile-drag', String(idx));
  }, []);

  const handleTileDragOver = useCallback((e, idx) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIdx(idx);
  }, []);

  const handleTileDrop = useCallback((e, targetIdx) => {
    e.preventDefault();
    e.stopPropagation();
    const sourceIdx = parseInt(e.dataTransfer.getData('application/tile-drag'), 10);
    if (!isNaN(sourceIdx) && sourceIdx !== targetIdx) {
      setImages(prev => {
        const next = [...prev];
        const [moved] = next.splice(sourceIdx, 1);
        next.splice(targetIdx, 0, moved);
        return next;
      });
    }
    setDragIdx(null);
    setDragOverIdx(null);
  }, []);

  const handleTileDragEnd = useCallback(() => {
    setDragIdx(null);
    setDragOverIdx(null);
  }, []);

  const handleDragOver  = useCallback((e) => { e.preventDefault(); setIsDragOver(true); }, []);
  const handleDragLeave = useCallback((e) => {
    if (!dropZoneRef.current?.contains(e.relatedTarget)) setIsDragOver(false);
  }, []);
  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(false);
    addImages(e.dataTransfer.files);
  }, [addImages]);

  const handleFileChange = useCallback((e) => { addImages(e.target.files); e.target.value = ''; }, [addImages]);
  const handleZoneClick  = useCallback(() => { if (images.length === 0) fileInputRef.current?.click(); }, [images.length]);

  const handleReset = useCallback(async () => {
    setImages([]);
    setPreviewImgId(null);
    setImagesProcessed(false);
    setIsDragOver(false);
    setAppraising(false);
    setAppraisalScoring(false);
    setAppraisalStarted(false);
    setError('');
    setResults([]);
    setSelected(new Set());
    setSoldResults([]);
    setSoldVisualScores({});
    setSoldVisualDetails({});
    setSoldFinalScores({});
    setSoldSelected(new Set());
    setDragIdx(null);
    setDragOverIdx(null);
    setVisualScores({});
    setVisualDetails({});
    setFinalScores({});
    setScoreDetails({});
    setDeducedYear('');
    setDeducedMake('');
    setAppraisedImageUrl('');
    setAppraisalPhash('');
    autoSelectedRef.current = new Set();
    setYear('');
    setMake('');
    setModelChips([]);
    setModelOccurrences({});
    setCategory('car');
    setItemType('brochure');
    setItemHeight('11');
    setItemWidth('8.5');
    setPageCount('');
    setQuantityAvailable('1');
    setCountryOfOrigin('United States');
    setShippingWidth('10');
    setShippingHeight('12');
    setShippingWeight('8');
    setItemQuality('very_good');
    setQualityDetails(qualityDetailTemplates.very_good ?? DEFAULT_QUALITY_TEMPLATES.very_good);
    setListingTitle('');
    setSellerNote('');
    setTitleOutOfDate(false);
    setSaleFormat('buy_it_now');
    setAuctionDurationDays(7);
    setListingPrice('');
    setAllowOffers(false);
    setListingValidationAttempted(false);
    setInvalidListingFields(new Set());
    setListingSubmitMsg('');
    lastRecommendedPriceRef.current = '';
    titleManualRef.current = false;

    // Restore the saved template preference
    setSelectedDescId('');
    setDescHtml('');
    setDescVariables([]);
    try {
      const prefRes = await fetch(`${API_BASE_URL}/DescriptionTemplates/settings/selected-template`, { headers: getAuthHeaders() });
      if (prefRes.ok) {
        const pref = await prefRes.json();
        const saved = descriptions.find(d => String(d.id) === pref.value);
        if (saved) {
          setSelectedDescId(pref.value);
          setDescHtml(saved.description_content ?? '');
          setDescVariables(parseVars(saved.description_variables));
          setTitleFormat(saved.title_format ?? 'standard');
          applyTemplateSaleSettings(saved);
          applyTemplateFormulaSettings(saved);
        }
      }
    } catch { /* silently ignore */ }
  }, [descriptions, qualityDetailTemplates]);

  const appraiseViaEbay = async () => {
    if (images.length === 0) { setError('Upload at least one image first.'); return; }
    setAppraisalStarted(true);
    setAppraising(true);
    setAppraisalScoring(true);
    setError('');
    setAppraisalMsg('Submitting the main image to eBay image search...');
    setAppraisalMsgVariant('info');
    setResults([]);
    setSelected(new Set());
    setVisualScores({});
    setVisualDetails({});
    setFinalScores({});
    setScoreDetails({});
    setDeducedYear('');
    setDeducedMake('');
    setSoldResults([]);
    setSoldVisualScores({});
    setSoldVisualDetails({});
    setSoldFinalScores({});
    setSoldSelected(new Set());
    setAppraisedImageUrl(images[0].dataUrl);
    setAppraisalPhash(images[0].dataUrl.replace(/^data:image\/[^;]+;base64,/, '').slice(0, 48));

    const base64 = images[0].dataUrl.replace(/^data:image\/[^;]+;base64,/, '');
    try {
      const res  = await fetchWithTimeout(`${API_BASE_URL}/EbayListingTool/appraise-by-image`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          imageBase64: base64,
          year,
          make,
          models: modelChips,
          listingTitle,
          category,
          itemType,
        }),
      }, 120000);
      const data = await readApiJson(res, 'eBay image appraisal');
      const items = data.items ?? [];
      setResults(items);
      const sourceLabel = data.source === 'keyword-fallback'
        ? ` Keyword fallback used${data.fallbackQuery ? `: "${data.fallbackQuery}".` : '.'}`
        : '';
      setAppraisalMsg(items.length > 0
        ? `${items.length} eBay listing${items.length === 1 ? '' : 's'} found.${sourceLabel} Comparing image similarity...`
        : 'eBay returned no active listing matches for this image.');
      setAppraisalMsgVariant(items.length > 0 ? 'success' : 'warning');
      if (items.length === 0) setAppraisalScoring(false);
      if (data.suggestedYear) setYear(data.suggestedYear);
    } catch (err) {
      const message = err.message || 'Appraisal failed. Please try again.';
      setError(message);
      setAppraisalMsg(`Appraisal failed: ${message}`);
      setAppraisalMsgVariant('error');
      setAppraisalScoring(false);
    } finally {
      setAppraising(false);
    }
  };

  const toggleSelected = useCallback((itemId) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(itemId) ? next.delete(itemId) : next.add(itemId);
      return next;
    });
  }, []);

  const toggleSoldSelected = useCallback((itemId) => {
    setSoldSelected(prev => {
      const next = new Set(prev);
      next.has(itemId) ? next.delete(itemId) : next.add(itemId);
      return next;
    });
  }, []);

  const selectedStore = stores.find(s => s.ebaySellerId === selectedStoreId) ?? null;
  const policyGroups = sellerPolicies?.policies ?? {};
  const fulfillmentPolicies = Array.isArray(policyGroups.fulfillment) ? policyGroups.fulfillment : [];
  const paymentPolicies = Array.isArray(policyGroups.payment) ? policyGroups.payment : [];
  const returnPolicies = Array.isArray(policyGroups.returns) ? policyGroups.returns : [];
  const inventoryLocationButtonClass = inventoryLocationReady
    ? 'lt-ebay-policy-refresh lt-inventory-location-btn lt-inventory-location-btn--ready'
    : 'lt-ebay-policy-refresh lt-inventory-location-btn lt-inventory-location-btn--needed';
  const policyPulledAt = sellerPolicies?.pulledAt
    ? new Date(sellerPolicies.pulledAt).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

  const renderPolicyGroup = (title, policies, emptyText) => (
    <div className="lt-ebay-policy-card">
      <div className="lt-ebay-policy-card-title">{title}</div>
      {policies.length === 0 ? (
        <div className="lt-ebay-policy-empty">{emptyText}</div>
      ) : (
        <div className="lt-ebay-policy-list">
          {policies.map(policy => (
            <div className="lt-ebay-policy-row" key={`${policy.policyType}-${policy.policyId}`}>
              <div className="lt-ebay-policy-main">
                <span className="lt-ebay-policy-name">{policy.name || policy.policyId}</span>
                {policy.isDefault && <span className="lt-ebay-policy-default">Default</span>}
              </div>
              <div className="lt-ebay-policy-meta">
                <span>{policy.summary || 'Policy loaded from eBay.'}</span>
                <span className="lt-ebay-policy-id">{policy.policyId}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // Sort by final score if available, otherwise visual score; unscored items go to the end.
  const getDisplayScore = (itemId) =>
    finalScores[itemId] ?? (typeof visualScores[itemId] === 'number' ? visualScores[itemId] : -1);

  const getSoldDisplayScore = (itemId) =>
    soldFinalScores[itemId] ?? (typeof soldVisualScores[itemId] === 'number' ? soldVisualScores[itemId] : -1);

  const sortedResults = useMemo(() =>
    [...results].sort((a, b) => getDisplayScore(b.itemId) - getDisplayScore(a.itemId)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [results, visualScores, finalScores]);

  const sortedSoldResults = useMemo(() =>
    [...soldResults].sort((a, b) => getSoldDisplayScore(b.itemId) - getSoldDisplayScore(a.itemId)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [soldResults, soldVisualScores, soldFinalScores]);

  const currentComparisonPending = results.some(item => (
    item.imageUrl && (!(item.itemId in visualScores) || visualScores[item.itemId] === 'loading')
  ));
  const soldComparisonPending = soldResults.some(item => (
    item.imageUrl && (!(item.itemId in soldVisualScores) || soldVisualScores[item.itemId] === 'loading')
  ));

  const scoreClass = (s) => s >= 70 ? 'high' : s >= 45 ? 'mid' : 'low';

  const fmt$  = n => `$${Number(n).toFixed(2)}`;
  const renderAppraisalValue = (value, className = '') => (
    appraisalBusy ? (
      <span className={`lt-stat-loading${className ? ` ${className}` : ''}`}>
        <span className="lt-spinner lt-spinner--mini" />
        Calculating
      </span>
    ) : (
      <span className={`lt-stat-value${className ? ` ${className}` : ''}`}>
        {value}
      </span>
    )
  );
  const fmtShipping = s => {
    if (s === 'FREE') return 'Free shipping';
    if (s === 'CALC.') return 'Shipping: calc.';
    const n = parseFloat(s);
    return Number.isFinite(n) ? `+ $${n.toFixed(2)} ship.` : `+ ${s}`;
  };

  const listingValidationRules = useMemo(() => ([
    { key: 'images', label: 'Images', elementId: 'lt-image-dropzone', isValid: images.length > 0 },
    { key: 'store', label: 'Store', elementId: 'lt-store-pick', isValid: Boolean(selectedStoreId) },
    { key: 'template', label: 'Template', elementId: 'lt-desc-pick', isValid: Boolean(selectedDescId) },
    { key: 'title', label: 'Listing Title', elementId: 'lt-title', isValid: listingTitle.trim().length > 0 },
    { key: 'description', label: 'Listing Description', elementId: 'lt-processed-description', isValid: processedDesc.trim().length > 0 },
    { key: 'price', label: saleFormat === 'auction' ? 'Starting Price' : 'Price', elementId: 'lt-listing-price', isValid: isPositiveNumber(listingPrice) },
    { key: 'quantity', label: 'Quantity Available', elementId: 'lt-qty-available', isValid: isPositiveInteger(quantityAvailable) },
    { key: 'itemWidth', label: 'Item Width', elementId: 'lt-width', isValid: isPositiveNumber(itemWidth) },
    { key: 'itemHeight', label: 'Item Height', elementId: 'lt-height', isValid: isPositiveNumber(itemHeight) },
    { key: 'pageCount', label: 'Pages', elementId: 'lt-pages', isValid: pageCount.trim().length > 0 },
    { key: 'shippingWidth', label: 'Shipping Width', elementId: 'lt-ship-width', isValid: isPositiveNumber(shippingWidth) },
    { key: 'shippingHeight', label: 'Shipping Height', elementId: 'lt-ship-height', isValid: isPositiveNumber(shippingHeight) },
    { key: 'shippingWeight', label: 'Shipping Weight', elementId: 'lt-ship-weight', isValid: isPositiveNumber(shippingWeight) },
    { key: 'quality', label: 'Quality Grade', elementId: 'lt-quality', isValid: Boolean(itemQuality) },
    { key: 'qualityDetails', label: 'Quality Details', elementId: 'lt-quality-details', isValid: qualityDetails.trim().length > 0 },
    { key: 'policies', label: 'eBay Business Policies', elementId: 'lt-ebay-policy-panel', isValid: Boolean(selectedStoreId) && !sellerPoliciesError && fulfillmentPolicies.length > 0 && paymentPolicies.length > 0 && returnPolicies.length > 0 },
  ]), [
    images.length,
    selectedStoreId,
    selectedDescId,
    listingTitle,
    processedDesc,
    saleFormat,
    listingPrice,
    quantityAvailable,
    itemWidth,
    itemHeight,
    pageCount,
    countryOfOrigin,
    shippingWidth,
    shippingHeight,
    shippingWeight,
    itemQuality,
    qualityDetails,
    sellerNote,
    descriptionUsesItemImageVariable,
    sellerPoliciesError,
    fulfillmentPolicies.length,
    paymentPolicies.length,
    returnPolicies.length,
  ]);

  const firstInvalidListingField = listingValidationRules.find(rule => !rule.isValid) ?? null;
  const listingActionMessage = listingSubmitMsg
    || (images.length === 0 ? 'Upload images to begin.'
      : !imagesProcessed ? 'Process your images.'
      : !appraisalStarted || !isPositiveNumber(listingPrice) ? 'Appraise your item and set price.'
      : firstInvalidListingField ? `Fill in ${firstInvalidListingField.label} field to complete your listing.`
      : 'Ready to list.');

  const buildListingProgressMessages = useCallback((listingPayload) => {
    const messages = [
      'Preparing your eBay listing payload...',
      'Uploading item photos to eBay Picture Services...',
      'Creating the eBay inventory item record...',
      'Creating the marketplace offer with your selected policies...',
      'Publishing the offer as an active eBay listing...',
    ];
    if (listingPayload.usesItemImageVariable) {
      messages.splice(3, 0, 'Replacing the item-image variable with the eBay-hosted image URL...');
    }
    if (listingPayload.sellerNote?.trim()) {
      messages.push('Adding your private seller-only note in eBay Seller Hub...');
    }
    return messages;
  }, []);

  useEffect(() => {
    if (!listingValidationAttempted) return;
    setInvalidListingFields(new Set(listingValidationRules.filter(rule => !rule.isValid).map(rule => rule.key)));
  }, [listingValidationAttempted, listingValidationRules]);

  useEffect(() => {
    if (listingSubmitMsg) setListingSubmitMsg('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    images.length,
    imagesProcessed,
    selectedStoreId,
    selectedDescId,
    listingTitle,
    processedDesc,
    listingPrice,
    quantityAvailable,
    itemWidth,
    itemHeight,
    pageCount,
    shippingWidth,
    shippingHeight,
    shippingWeight,
    itemQuality,
    qualityDetails,
    sellerPoliciesError,
    fulfillmentPolicies.length,
    paymentPolicies.length,
    returnPolicies.length,
  ]);

  const scrollToListingField = useCallback((rule) => {
    if (!rule) return;
    const el = document.getElementById(rule.elementId);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      if (typeof el?.focus === 'function') el.focus({ preventScroll: true });
    }, 250);
  }, []);

  const scrollListingToolToTop = useCallback(() => {
    const page = document.querySelector('.lt-page');
    if (page) {
      page.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const submitListingPayload = useCallback(async (listingPayload, { allowLocationRecovery = true } = {}) => {
    setListingSubmitting(true);
    const progressMessages = buildListingProgressMessages(listingPayload);
    let progressIndex = 0;
    setListingSubmitMsg(progressMessages[progressIndex]);
    const progressTimer = window.setInterval(() => {
      progressIndex = Math.min(progressIndex + 1, progressMessages.length - 1);
      setListingSubmitMsg(progressMessages[progressIndex]);
    }, 2400);
    try {
      const response = await fetch(`${API_BASE_URL}/ebay/create-listing`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(listingPayload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.success === false) {
        const detail = data.message || data.error || `HTTP ${response.status}`;
        const errors = Array.isArray(data.errors) && data.errors.length > 0
          ? ` ${data.errors.join(' ')}`
          : '';
        throw new Error(`${detail}${errors}`);
      }

      setPendingListingPayload(null);
      const listingUrl = data.listingUrl || (data.listingId ? `https://www.ebay.com/itm/${data.listingId}` : '');
      if (listingUrl) console.info('[eBay Listing Tool] Created listing', listingUrl);

      await handleReset();
      setLastListingUrl(listingUrl);
      setListingSubmitMsg(`Listed on eBay. Listing ID ${data.listingId}.`);
      const warningText = Array.isArray(data.warnings) && data.warnings.length > 0
        ? ` ${data.warnings.join(' ')}`
        : '';
      showDescMessage(`eBay listing created successfully: ${data.listingId}.${warningText}`, warningText ? 'warning' : 'success');
      window.requestAnimationFrame(scrollListingToolToTop);
    } catch (err) {
      if (allowLocationRecovery && /No enabled eBay inventory locations were found/i.test(err.message || '')) {
        setPendingListingPayload(listingPayload);
        setInventoryLocationError('');
        setInventoryLocationOpen(true);
        setListingSubmitMsg('Create an eBay inventory location to continue listing.');
        showDescMessage('An eBay inventory location is required before this item can be listed.', 'warning');
        return;
      }

      setListingSubmitMsg(`Listing failed: ${err.message}`);
      showDescMessage(`Listing failed: ${err.message}`, 'error');
    } finally {
      window.clearInterval(progressTimer);
      setListingSubmitting(false);
    }
  }, [buildListingProgressMessages, handleReset, scrollListingToolToTop]);

  const handleListItem = useCallback(async () => {
    if (listingSubmitting) return;
    setListingSubmitMsg('');
    setListingValidationAttempted(true);
    const invalid = listingValidationRules.filter(rule => !rule.isValid);
    setInvalidListingFields(new Set(invalid.map(rule => rule.key)));

    if (invalid.length > 0) {
      scrollToListingField(invalid[0]);
      return;
    }

    const relatedListingsForPayload = selectedRelatedListings.length > 0
      ? selectedRelatedListings
      : appraisalStarted
        ? [NO_MATCHING_RELATED_LISTING]
        : [];
    const { resizeForEbay } = await loadImageProcessing();
    const listingImages = await Promise.all(images.map(img => resizeForEbay(img.dataUrl, 'image/jpeg', {
      maxDimension: 500,
      minDimension: 500,
      maxBytes: 480 * 1024,
      quality: 0.78,
      minQuality: 0.6,
      qualityStep: 0.04,
    })));

    const listingPayload = {
      ebaySellerId: selectedStoreId,
      saleFormat,
      allowOffers: saleFormat === 'buy_it_now' && allowOffers,
      price: priceInputToNumber(listingPrice),
      auctionDurationDays: saleFormat === 'auction' ? auctionDurationDays : null,
      quantityAvailable: Number(quantityAvailable),
      title: listingTitle.trim(),
      descriptionHtml: processedDesc,
      usesItemImageVariable: descriptionUsesItemImageVariable,
      sellerNote: sellerNote.trim(),
      images: listingImages,
      condition: itemQuality,
      conditionDescription: formatEbayConditionDescription(itemQuality, qualityDetails),
      relatedListings: relatedListingsForPayload,
      itemDetails: {
        year,
        make,
        models: modelChips.map(chip => chip.name),
        category,
        itemType,
        width: Number(itemWidth),
        height: Number(itemHeight),
        pageCount: pageCount.trim(),
        countryOfOrigin,
      },
      packageDimensions: {
        width: Number(shippingWidth),
        height: Number(shippingHeight),
        weightOz: Number(shippingWeight),
      },
    };

    // Log appraisal feedback (fire-and-forget, never blocks the listing)
    if (appraisalStarted && results.length > 0 && appraisalPhash) {
      const feedbackEntries = results.map(r => ({
        ...(scoreDetails[r.itemId] ?? {}),
        resultItemId: r.itemId,
        resultTitle: r.title,
        imageScore: typeof visualScores[r.itemId] === 'number' ? visualScores[r.itemId] : 0,
        finalScore: typeof finalScores[r.itemId] === 'number' ? finalScores[r.itemId] : 0,
        imageComparisonMethod: visualDetails[r.itemId]?.jury?.method ?? '',
        imageJudgeSpread: Number(visualDetails[r.itemId]?.jury?.spread) || 0,
        imageSourceVariant: visualDetails[r.itemId]?.jury?.sourceVariant ?? '',
        imageCandidateVariant: visualDetails[r.itemId]?.jury?.candidateVariant ?? '',
        imageJudgeScores: visualDetails[r.itemId]?.judges ?? [],
        imageUncertain: Boolean(visualDetails[r.itemId]?.jury?.uncertain),
        suggestedMatch: autoSelectedRef.current.has(r.itemId),
        actualMatch: selected.has(r.itemId),
        selectionOutcome: getSelectionOutcome(autoSelectedRef.current.has(r.itemId), selected.has(r.itemId)),
        autoSelected: autoSelectedRef.current.has(r.itemId),
        userConfirmed: selected.has(r.itemId),
      }));
      fetch(`${API_BASE_URL}/EbayListingTool/appraise-feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imagePhash: appraisalPhash,
          templateId: selectedDescId ? Number(selectedDescId) : null,
          sourceEbayListingId: '',
          sourceImageUrl: '',
          formulaVersion: APPRAISAL_FORMULA_VERSION,
          formulaSettings,
          feedbackSource: 'listing_tool_list_item',
          entries: feedbackEntries,
        }),
      }).catch(() => {});
    }

    await submitListingPayload(listingPayload);
  }, [
    listingSubmitting,
    listingValidationRules,
    scrollToListingField,
    submitListingPayload,
    appraisalStarted,
    results,
    appraisalPhash,
    visualScores,
    visualDetails,
    finalScores,
    scoreDetails,
    formulaSettings,
    selected,
    selectedDescId,
    selectedStoreId,
    saleFormat,
    allowOffers,
    listingPrice,
    auctionDurationDays,
    quantityAvailable,
    listingTitle,
    processedDesc,
    descriptionUsesItemImageVariable,
    sellerNote,
    images,
    itemQuality,
    qualityDetails,
    selectedRelatedListings,
    year,
    make,
    modelChips,
    category,
    itemType,
    itemWidth,
    itemHeight,
    pageCount,
    shippingWidth,
    shippingHeight,
    shippingWeight,
  ]);

  const updateInventoryLocationField = useCallback((field, value) => {
    setInventoryLocationForm(prev => ({ ...prev, [field]: value }));
    setInventoryLocationError('');
  }, []);

  const openInventoryLocationSetup = useCallback(() => {
    setInventoryLocationError('');
    setInventoryLocationOpen(true);
  }, []);

  const handleCreateInventoryLocation = useCallback(async () => {
    if (inventoryLocationSaving || !selectedStoreId) return;

    const payload = {
      ebaySellerId: selectedStoreId,
      merchantLocationKey: inventoryLocationForm.merchantLocationKey.trim(),
      name: inventoryLocationForm.name.trim(),
      postalCode: inventoryLocationForm.postalCode.trim(),
      country: inventoryLocationForm.country.trim().toUpperCase(),
      city: inventoryLocationForm.city.trim(),
      stateOrProvince: inventoryLocationForm.stateOrProvince.trim(),
    };

    if (!payload.merchantLocationKey || !payload.name || !payload.postalCode || !payload.country) {
      setInventoryLocationError('Location key, name, postal code, and country are required.');
      return;
    }

    setInventoryLocationSaving(true);
    setInventoryLocationError('');
    setListingSubmitMsg('Creating eBay inventory location...');
    try {
      const response = await fetch(`${API_BASE_URL}/ebay/inventory-location`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.success === false) {
        throw new Error(data.message || data.error || `HTTP ${response.status}`);
      }

      setInventoryLocationOpen(false);
      setInventoryLocationReady(true);
      if (pendingListingPayload) {
        showDescMessage(`eBay inventory location created: ${data.merchantLocationKey || payload.merchantLocationKey}. Retrying listing...`, 'success');
        await submitListingPayload(pendingListingPayload, { allowLocationRecovery: false });
      } else {
        showDescMessage(`eBay inventory location created: ${data.merchantLocationKey || payload.merchantLocationKey}.`, 'success');
        setListingSubmitMsg('eBay inventory location is ready.');
      }
    } catch (err) {
      const message = err.message || 'Inventory location creation failed.';
      setInventoryLocationError(message);
      setListingSubmitMsg(`Inventory location failed: ${message}`);
      showDescMessage(`Inventory location failed: ${message}`, 'error');
    } finally {
      setInventoryLocationSaving(false);
    }
  }, [
    inventoryLocationSaving,
    pendingListingPayload,
    selectedStoreId,
    inventoryLocationForm,
    submitListingPayload,
  ]);

  return (
    <AdminMaster>
      <AdminPage
        className="lt-page"
        title="eBay Listing Tool"
        icon={adminMenuIcons.listingTool}
        subtitle="Upload a brochure image to find comparable eBay listings and estimate appraisal value."
      >
        {error && <div className="lt-alert">{error}</div>}
        <MessageBar key={processMsgKey} message={processMsg} variant={processMsgVar} />

        {/* ── eBay Store & Listing Template ── */}
        <div className="lt-details-row">
          <h2 className="lt-section-title">eBay Store &amp; Listing Template</h2>
          <div className="lt-form">
            <MessageBar key={descMsgKey} message={descMsg} variant={descMsgVariant} />

            {/* Store selector */}
            <div className="lt-field-row">
              <div className={`lt-field lt-field--store-select${invalidListingFields.has('store') ? ' lt-field--invalid' : ''}`}>
                <label htmlFor="lt-store-pick">Store</label>
                <div className="lt-field-with-action">
                  <DropDownList
                    id="lt-store-pick"
                    value={selectedStoreId}
                    onChange={handleStoreSelect}
                    placeholder="— Select a store —"
                    options={stores.map(s => ({
                      value: s.ebaySellerId,
                      label: s.name || s.sellerUsername || s.ebaySellerId,
                      color: s.connected ? '#22c55e' : s.hasRefreshToken ? '#eab308' : '#ef4444',
                    }))}
                  />
                  <IconButton
                    icon="add"
                    tone="success"
                    width="2.38rem"
                    className="lt-field-action-btn lt-field-action-btn--add"
                    onClick={() => { setNewStoreName(''); setStoreError(''); setAddStoreOpen(true); }}
                    label="Add eBay store"
                    tooltip={{ text: 'Add Store', placement: 'top', delay: 1, offsetX: 0 }}
                  />
                </div>
              </div>
            </div>

            {/* Reconnect alert — shown when the refresh token has lapsed */}
            {selectedStore && !selectedStore.connected && selectedStore.hasRefreshToken && (
              <div className="lt-store-reconnect-alert">
                <svg className="lt-store-reconnect-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
                </svg>
                <span>Store connection requires re-authorisation — the eBay refresh token is no longer valid.</span>
                <button type="button" className="lt-store-reconnect-btn" onClick={handleReconnectStore}>
                  Reconnect to eBay
                </button>
              </div>
            )}

            <div className="lt-field-row lt-field-row--template">
              <div className={`lt-field lt-field--grow${invalidListingFields.has('template') ? ' lt-field--invalid' : ''}`}>
                <label htmlFor="lt-desc-pick">Template</label>
                <div className="lt-field-with-action">
                  <DropDownList
                    id="lt-desc-pick"
                    value={selectedDescId}
                    onChange={handleDescIdChange}
                    placeholder="— Select a template —"
                    options={descriptions.map(d => ({ value: String(d.id), label: d.name }))}
                  />
                  <IconButton
                    icon="add"
                    tone="success"
                    width="2.38rem"
                    className="lt-field-action-btn lt-field-action-btn--add"
                    onClick={() => { resetDescModalState(); setAddDescOpen(true); }}
                    label="Add listing template"
                    tooltip={{ text: 'Add Template', placement: 'top', delay: 1, offsetX: 12.5 }}
                  />
                  <IconButton
                    icon="edit"
                    tone="primary"
                    width="2.38rem"
                    className={`lt-field-action-btn lt-field-action-btn--edit${!selectedDescId ? ' lt-field-action-btn--edit--disabled' : ''}`}
                    onClick={() => {
                      if (!selectedDescId) return;
                      const t = descriptions.find(d => String(d.id) === selectedDescId);
                      if (!t) return;
                      setDescName(t.name);
                      setDescError('');
                      setEditDescId(selectedDescId);
                      setEditDescOpen(true);
                    }}
                    disabled={!selectedDescId}
                    label="Edit listing template"
                    tooltip={{ text: 'Edit Template', placement: 'top', delay: 1, offsetX: 25 }}
                  />
                  <IconButton
                    icon="delete"
                    tone="danger"
                    width="2.38rem"
                    className={`lt-field-action-btn lt-field-action-btn--delete${!selectedDescId ? ' lt-field-action-btn--delete--disabled' : ''}`}
                    onClick={() => { if (selectedDescId) { setDeleteConfirmText(''); setDescError(''); setDeleteDescOpen(true); } }}
                    disabled={!selectedDescId}
                    label="Delete listing template"
                    tooltip={{ text: 'Delete Template', placement: 'top', delay: 1, offsetX: 12.5 }}
                  />
                </div>
              </div>
              <button type="button" className="lt-reset-btn lt-template-reset" onClick={handleReset}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/></svg>
                Reset
              </button>
            </div>
          </div>
        </div>

        <div className="lt-workspace">

          {/* ── Left: upload + appraise button ── */}
          <div className="lt-left">
            <div className="lt-dropzone-wrap">
            <div
              ref={dropZoneRef}
              id="lt-image-dropzone"
              className={`lt-dropzone${isDragOver ? ' drag-over' : ''}${images.length > 0 ? ' has-images' : ''}${invalidListingFields.has('images') ? ' lt-field--invalid' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={handleZoneClick}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && handleZoneClick()}
              aria-label="Image upload area"
            >
              {images.length === 0 ? (
                <span className="lt-dropzone-placeholder">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z" /></svg>
                  Drag & drop images or click to browse
                </span>
              ) : (
                <div className="lt-previews">
                  {/* Main image — centered on its own row */}
                  <div className="lt-previews-main">
                    <div
                      className={[
                        'lt-preview', 'lt-preview--main',
                        dragIdx === 0                          ? 'lt-preview--dragging'  : '',
                        dragOverIdx === 0 && dragIdx !== 0     ? 'lt-preview--drag-over' : '',
                      ].filter(Boolean).join(' ')}
                      draggable
                      onDragStart={e => handleTileDragStart(e, 0)}
                      onDragOver={e => handleTileDragOver(e, 0)}
                      onDragLeave={() => setDragOverIdx(null)}
                      onDrop={e => handleTileDrop(e, 0)}
                      onDragEnd={handleTileDragEnd}
                    >
                      <img src={images[0].dataUrl} alt="" draggable={false} className="lt-preview-zoomable" onClick={e => { e.stopPropagation(); setPreviewImgId(images[0].id); }} />
                      <span className="lt-preview-main-label">Main</span>
                      <button
                        type="button"
                        className="lt-preview-remove"
                        onClick={e => { e.stopPropagation(); removeImage(images[0].id); }}
                        aria-label="Remove image"
                      >
                        ×
                      </button>
                    </div>
                  </div>

                  {/* Thumbnails + add button — accumulate below the main image */}
                  <div className="lt-previews-thumbs">
                    {images.slice(1).map((img, i) => {
                      const idx = i + 1;
                      return (
                        <div
                          key={img.id}
                          className={[
                            'lt-preview',
                            dragIdx === idx                            ? 'lt-preview--dragging'  : '',
                            dragOverIdx === idx && dragIdx !== idx     ? 'lt-preview--drag-over' : '',
                          ].filter(Boolean).join(' ')}
                          draggable
                          onDragStart={e => handleTileDragStart(e, idx)}
                          onDragOver={e => handleTileDragOver(e, idx)}
                          onDragLeave={() => setDragOverIdx(null)}
                          onDrop={e => handleTileDrop(e, idx)}
                          onDragEnd={handleTileDragEnd}
                        >
                          <img src={img.dataUrl} alt="" draggable={false} className="lt-preview-zoomable" onClick={e => { e.stopPropagation(); setPreviewImgId(img.id); }} />
                          <button
                            type="button"
                            className="lt-preview-remove"
                            onClick={e => { e.stopPropagation(); removeImage(img.id); }}
                            aria-label="Remove image"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                    <IconButton
                      icon="add"
                      tone="success"
                      width="96px"
                      className="lt-preview-add"
                      onClick={e => { e.stopPropagation(); fileInputRef.current?.click(); }}
                      label="Add more images"
                    />
                  </div>
                </div>
              )}
            </div>
            {(processing || heicConverting) && (
              <div className="lt-process-overlay">
                <span className="lt-process-overlay-spinner" />
                <span className="lt-process-overlay-text">
                  {heicConverting ? 'Converting HEIC…' : 'Processing images…'}
                </span>
              </div>
            )}
            </div>{/* lt-dropzone-wrap */}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              multiple
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />

            <div className="lt-action-row">
              <button
                type="button"
                className="lt-process-btn"
                onClick={handleProcessImages}
                disabled={processing || images.length === 0}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14l-5-5 1.41-1.41L12 14.17l7.59-7.59L21 8l-9 9z"/></svg>
                Process Images
              </button>

              <button
                type="button"
                className="lt-appraise-btn"
                onClick={appraiseViaEbay}
                disabled={appraisalBusy || processing || images.length === 0}
              >
                {appraisalBusy ? (
                  <><span className="lt-spinner" />{appraising ? 'Searching eBay...' : 'Comparing listings...'}</>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" /></svg>
                    Appraise via eBay
                  </>
                )}
              </button>
            </div>

            {/* ── View Listings button ── */}
            {appraisalMsg && (
              <MessageBar
                key={`${appraisalMsgVariant}-${appraisalMsg}`}
                message={appraisalMsg}
                variant={appraisalMsgVariant}
              />
            )}

            <button
              type="button"
              className={`lt-view-btn lt-view-btn--listings${appraisalBusy ? ' lt-view-btn--loading' : results.length === 0 ? ' lt-view-btn--inactive' : selectedItems.length === 0 ? ' lt-view-btn--empty' : ''}`}
              onClick={() => setListingsModalOpen(true)}
              disabled={appraisalBusy || results.length === 0}
            >
              <div className="lt-view-btn-left">
                <span className="lt-view-btn-label">View Listings</span>
                <span className="lt-view-btn-meta">
                  {appraisalBusy ? (
                    <span className="lt-inline-loading"><span className="lt-spinner lt-spinner--mini" />Comparing results</span>
                  ) : results.length === 0 ? 'Appraisal not run' : `${results.length} result${results.length !== 1 ? 's' : ''} found`}
                </span>
              </div>
              <div className="lt-view-btn-right">
                {selectedItems.length > 0 && (
                  <span className="lt-view-btn-badge">{selectedItems.length} selected</span>
                )}
                <svg className="lt-view-btn-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
              </div>
            </button>

            {/* ── View Sold Items button ── */}
            <button
              type="button"
              className={`lt-view-btn lt-view-btn--sold${appraisalBusy ? ' lt-view-btn--loading' : soldResults.length === 0 ? ' lt-view-btn--inactive' : soldSelectedItems.length === 0 ? ' lt-view-btn--empty' : ''}`}
              onClick={() => setSoldModalOpen(true)}
              disabled={appraisalBusy || soldResults.length === 0}
            >
              <div className="lt-view-btn-left">
                <span className="lt-view-btn-label">View Sold Items</span>
                <span className="lt-view-btn-meta">
                  {appraisalBusy ? (
                    <span className="lt-inline-loading"><span className="lt-spinner lt-spinner--mini" />Sold lookup disabled</span>
                  ) : soldResults.length === 0 ? 'Disabled for now' : `${soldResults.length} result${soldResults.length !== 1 ? 's' : ''} found`}
                </span>
              </div>
              <div className="lt-view-btn-right">
                {soldSelectedItems.length > 0 && (
                  <span className="lt-view-btn-badge">{soldSelectedItems.length} selected</span>
                )}
                <svg className="lt-view-btn-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
              </div>
            </button>
          </div>

          {/* ── Right: appraisal stats ── */}
          <div className="lt-right lt-right--stats-only">
            <div className="lt-stats">
              <div className="lt-stats-title-row">
                <h2 className="lt-section-title">
                  Appraisal Value
                  <span className="lt-stats-count">
                    {selectedItems.length} active
                  </span>
                  <span className="lt-stats-count lt-stats-count--sold">
                    {soldSelectedItems.length} sold
                  </span>
                </h2>
                <IconButton
                  icon="settings"
                  tone="primary"
                  width="2.38rem"
                  className="lt-sale-settings-btn lt-stats-settings-btn"
                  onClick={openPriceSettings}
                  disabled={!selectedDescId}
                  label="Appraisal settings"
                  tooltip={{ text: 'Appraisal settings', placement: 'top', delay: 0.4 }}
                />
              </div>
              <div className="lt-stats-grid">
                <button
                  type="button"
                  className="lt-stat lt-stat--recommended lt-stat--clickable"
                  onClick={() => {
                    if (appraisalStats) setListingPrice(appraisalStats.recommendedPrice.toFixed(2));
                  }}
                  disabled={!appraisalStats || appraisalBusy}
                >
                  <span className="lt-stat-label">Recommended Price</span>
                  {renderAppraisalValue(appraisalStats ? fmt$(appraisalStats.recommendedPrice) : '-', 'lt-stat-value--recommended')}
                </button>
                <div className="lt-stat lt-stat--compact">
                  <span className="lt-stat-label">Average</span>
                  {renderAppraisalValue(appraisalStats ? fmt$(appraisalStats.avg) : '-')}
                </div>
                <div className="lt-stat lt-stat--compact">
                  <span className="lt-stat-label">Median</span>
                  {renderAppraisalValue(appraisalStats ? fmt$(appraisalStats.median) : '-')}
                </div>
                <div className="lt-stat lt-stat--compact">
                  <span className="lt-stat-label">Max</span>
                  {renderAppraisalValue(appraisalStats ? fmt$(appraisalStats.max) : '-')}
                </div>
                <div className="lt-stat lt-stat--compact">
                  <span className="lt-stat-label">Min</span>
                  {renderAppraisalValue(appraisalStats ? fmt$(appraisalStats.min) : '-')}
                </div>
                <div className="lt-stat lt-stat--threshold">
                  <span className="lt-stat-label">Ignoring below</span>
                  {renderAppraisalValue(appraisalStats ? fmt$(appraisalStats.lowerThreshold) : '-', 'lt-stat-value--threshold')}
                </div>
                <div className="lt-stat lt-stat--threshold">
                  <span className="lt-stat-label">Ignoring above</span>
                  {renderAppraisalValue(appraisalStats ? fmt$(appraisalStats.upperThreshold) : '-', 'lt-stat-value--threshold')}
                </div>
              </div>
              <div className="lt-sliders">
                <div className="lt-slider-row">
                  <span className="lt-slider-label">Outlier cutoff</span>
                  <input
                    type="range"
                    className="lt-slider"
                    min="0.5" max="3.0" step="0.25"
                    value={outlierSigma}
                    onChange={e => setOutlierSigma(parseFloat(e.target.value))}
                  />
                  <span className="lt-slider-value">{outlierSigma}σ</span>
                  <button
                    type="button"
                    className="lt-help-btn"
                    onClick={() => setHelpTopic('sigma')}
                    aria-label="About outlier cutoff"
                  >?</button>
                </div>
                <div className="lt-slider-row">
                  <span className="lt-slider-label">Rec. price z</span>
                  <input
                    type="range"
                    className="lt-slider"
                    min="-2.0" max="0.5" step="0.25"
                    value={recZ}
                    onChange={e => setRecZ(parseFloat(e.target.value))}
                  />
                  <span className="lt-slider-value">{recZ >= 0 ? '+' : ''}{recZ.toFixed(2)}</span>
                  <button
                    type="button"
                    className="lt-help-btn"
                    onClick={() => setHelpTopic('z')}
                    aria-label="About z-score"
                  >?</button>
                </div>
              </div>
              <div className="lt-sale-settings">
                <div className="lt-sale-type-row" role="radiogroup" aria-label="Listing sale format">
                  <label className="lt-sale-type-option">
                    <input
                      type="radio"
                      name="lt-sale-format"
                      value="buy_it_now"
                      checked={saleFormat === 'buy_it_now'}
                      onChange={() => handleSaleFormatChange('buy_it_now')}
                    />
                    Buy it Now
                  </label>
                  <label className="lt-sale-type-option">
                    <input
                      type="radio"
                      name="lt-sale-format"
                      value="auction"
                      checked={saleFormat === 'auction'}
                      onChange={() => handleSaleFormatChange('auction')}
                    />
                    Auction
                  </label>
                </div>
                <div className="lt-sale-input-row">
                  <div className="lt-sale-price-stack">
                    <div className={`lt-field lt-field--sale-price${invalidListingFields.has('price') ? ' lt-field--invalid' : ''}`}>
                      <label htmlFor="lt-listing-price">{saleFormat === 'auction' ? 'Starting Price' : 'Price'}</label>
                      <div className="lt-price-input-wrap">
                        <span aria-hidden="true">$</span>
                        <input
                          id="lt-listing-price"
                          type="text"
                          value={listingPrice}
                          onChange={e => setListingPrice(e.target.value)}
                          placeholder={appraisalStats ? appraisalStats.recommendedPrice.toFixed(2) : '0.00'}
                        />
                      </div>
                    </div>
                    {saleFormat === 'buy_it_now' && (
                      <label className="lt-allow-offers-option" htmlFor="lt-allow-offers">
                        <input
                          id="lt-allow-offers"
                          type="checkbox"
                          checked={allowOffers}
                          onChange={e => setAllowOffers(e.target.checked)}
                        />
                        <span>Allow Offers</span>
                      </label>
                    )}
                  </div>
                  {saleFormat === 'auction' && (
                    <div className="lt-field lt-field--auction-duration">
                      <label htmlFor="lt-auction-duration">Duration</label>
                      <DropDownList
                        id="lt-auction-duration"
                        value={String(auctionDurationDays)}
                        onChange={value => handleAuctionDurationChange(Number(value))}
                        options={AUCTION_DURATION_OPTIONS}
                      />
                    </div>
                  )}
                </div>
              </div>
              {results.length > 0 && selectedItems.length === 0 && (
                <p className="lt-hint">Click result tiles to select comparable listings.</p>
              )}
            </div>
          </div>
        </div>

        {/* ── Brochure Details row ── */}
        <div className="lt-details-row">
          <h2 className="lt-section-title">Item Details</h2>
          <div className="lt-form">
            <div className="lt-field-row">
              <div className="lt-field lt-field--narrow">
                <label htmlFor="lt-year">Year</label>
                <input id="lt-year" type="text" value={year} onChange={e => setYear(e.target.value)} placeholder="-" maxLength={4} />
              </div>
              <div className="lt-field lt-field--grow">
                <label htmlFor="lt-make">Make</label>
                <input id="lt-make" type="text" value={make} onChange={e => setMake(e.target.value)} placeholder="-" />
              </div>
              <div className="lt-field lt-field--grow">
                <label htmlFor="lt-cat">Category</label>
                <DropDownList
                  id="lt-cat"
                  value={category}
                  onChange={setCategory}
                  options={CATEGORY_OPTIONS}
                />
              </div>
              <div className="lt-field lt-field--grow">
                <label htmlFor="lt-type">Type</label>
                <DropDownList
                  id="lt-type"
                  value={itemType}
                  onChange={setItemType}
                  options={TYPE_OPTIONS}
                />
              </div>
            </div>
            <div className="lt-field-row">
              <div className="lt-field lt-field--grow">
                <label htmlFor="lt-model">Model(s)</label>
                <div className="lt-field-with-action">
                  <ModelChipsInput
                    chips={modelChips}
                    onChipsChange={setModelChips}
                    mergedModels={mergedModels}
                    currentMake={make}
                    deducedMake={deducedMake}
                    modelOccurrences={modelOccurrences}
                  />
                  <IconButton
                    icon="add"
                    tone="success"
                    width="2.38rem"
                    className="lt-field-action-btn"
                    onClick={() => setModelModalOpen(true)}
                    label="Add Make / Model"
                    tooltip={{ text: 'Add Make / Model', placement: 'top', delay: 1 }}
                  />
                </div>
              </div>
            </div>
            <div className="lt-form-group">
              <div className="lt-field-row lt-field-row--dims lt-field-row--item-measures">
                <div className={`lt-field lt-field--narrow-md${invalidListingFields.has('itemWidth') ? ' lt-field--invalid' : ''}`}>
                  <label htmlFor="lt-width">Width (in)</label>
                  <input
                    id="lt-width"
                    type="text"
                    value={itemWidth}
                    onChange={e => setItemWidth(e.target.value)}
                    placeholder="8.5"
                  />
                </div>
                <span className="lt-dim-separator">×</span>
                <div className={`lt-field lt-field--narrow-md${invalidListingFields.has('itemHeight') ? ' lt-field--invalid' : ''}`}>
                  <label htmlFor="lt-height">Height (in)</label>
                  <input
                    id="lt-height"
                    type="text"
                    value={itemHeight}
                    onChange={e => setItemHeight(e.target.value)}
                    placeholder="11"
                  />
                </div>
                <span className="lt-measure-divider" aria-hidden="true" />
                <div className={`lt-field lt-field--narrow-md${invalidListingFields.has('pageCount') ? ' lt-field--invalid' : ''}`}>
                  <label htmlFor="lt-pages">Pages</label>
                  <input
                    id="lt-pages"
                    type="text"
                    value={pageCount}
                    onChange={e => setPageCount(e.target.value)}
                    placeholder="-"
                  />
                </div>
                <span className="lt-measure-divider" aria-hidden="true" />
                <div className={`lt-field lt-field--narrow-md lt-field--quantity-available${invalidListingFields.has('quantity') ? ' lt-field--invalid' : ''}`}>
                  <label htmlFor="lt-qty-available">Quantity Available</label>
                  <input
                    id="lt-qty-available"
                    type="text"
                    value={quantityAvailable}
                    onChange={e => setQuantityAvailable(e.target.value)}
                    placeholder="1"
                  />
                </div>
                <span className="lt-measure-divider" aria-hidden="true" />
                <div className="lt-field lt-field--grow lt-field--country-origin">
                  <label htmlFor="lt-country-origin">Country of Origin</label>
                  <DropDownList
                    id="lt-country-origin"
                    value={countryOfOrigin}
                    onChange={setCountryOfOrigin}
                    options={COUNTRY_OF_ORIGIN_OPTIONS}
                    searchable
                    searchPlaceholder="Search countries..."
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Item Quality ── */}
        <div className="lt-details-row">
          <h2 className="lt-section-title">Listing Title</h2>
          <div className="lt-form">
            <div className="lt-title-format-row">
              <label className="lt-title-format-option">
                <input type="radio" name="titleFormat" value="standard" checked={titleFormat === 'standard'} onChange={() => handleTitleFormatChange('standard')} />
                Standard Format
              </label>
              <label className="lt-title-format-option">
                <input type="radio" name="titleFormat" value="car-brochures" checked={titleFormat === 'car-brochures'} onChange={() => handleTitleFormatChange('car-brochures')} />
                Car-Brochures Format
              </label>
            </div>
            {titleOutOfDate && (
              <div className="lt-title-alert">
                <svg className="lt-title-alert-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <line x1="12" y1="0.5" x2="12" y2="3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="17.5" y1="2.2" x2="16.1" y2="4.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="21.5" y1="8.5" x2="19.3" y2="9.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="20.2" y1="15" x2="18.2" y2="13.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="6.5" y1="2.2" x2="7.9" y2="4.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="2.5" y1="8.5" x2="4.7" y2="9.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="3.8" y1="15" x2="5.8" y2="13.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <circle cx="12" cy="10" r="5.5" fill="currentColor"/>
                  <rect fill="currentColor" x="9.5" y="14.5" width="5" height="2.5"/>
                  <rect fill="currentColor" x="10" y="17" width="4" height="1.5" rx="0.4"/>
                  <rect fill="currentColor" x="10.5" y="18.5" width="3" height="1.5" rx="0.75"/>
                </svg>
                <span className="lt-title-alert-text">Brochure details have changed â€” would you like a new suggested title?</span>
                <button type="button" className="lt-title-alert-confirm" onClick={handleSuggestTitle}>Update Title</button>
                <button type="button" className="lt-title-alert-dismiss" onClick={() => setTitleOutOfDate(false)} aria-label="Dismiss">Ã—</button>
              </div>
            )}
            <div className={`lt-field lt-field--full${invalidListingFields.has('title') ? ' lt-field--invalid' : ''}`}>
              <div className="lt-title-input-row">
                <div className="lt-title-input-wrap">
                  <input id="lt-title" type="text" value={listingTitle} onChange={handleTitleChange} maxLength={80} placeholder="eBay Listing Title..." className="lt-title-input" />
                  <span className={`lt-title-charcount${listingTitle.length >= 80 ? ' lt-title-charcount--full' : ''}`}>{listingTitle.length}/80</span>
                </div>
                <Tooltip text="Copy to Clipboard" placement="top" delay={1}>
                  <button type="button" className={`lt-copy-btn${copied ? ' lt-copy-btn--copied' : ''}`} onClick={handleCopyTitle} aria-label="Copy to clipboard">
                    {copied ? (
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                    ) : (
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
                    )}
                  </button>
                </Tooltip>
              </div>
            </div>
          </div>
        </div>

        <div className="lt-details-row">
          <h2 className="lt-section-title">Listing Description</h2>
          <div className="lt-form">
            <div className="lt-desc-btn-row">
              <button type="button" className={`lt-desc-btn lt-desc-btn--preview${!selectedDescId ? ' lt-desc-btn--disabled' : ''}`} onClick={() => { if (selectedDescId) { setDescPreviewHtml(processedDesc); setDescPreviewOpen(true); } }} disabled={!selectedDescId} aria-label="Preview listing description">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
                Preview
              </button>
              <button type="button" className={`lt-desc-btn lt-desc-btn--edit${!selectedDescId ? ' lt-desc-btn--disabled' : ''}`} onClick={() => { if (selectedDescId) setListingDescOpen(true); }} disabled={!selectedDescId} aria-label="Edit listing description">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                Edit Template
              </button>
            </div>
            <div className={`lt-title-input-row${invalidListingFields.has('description') ? ' lt-field--invalid' : ''}`}>
              <div className="lt-title-input-wrap">
                <input id="lt-processed-description" type="text" readOnly className="lt-title-input lt-desc-processed-input" value={processedDesc} placeholder={selectedDescId ? 'Processed description will appear hereâ€¦' : 'Select a template aboveâ€¦'} />
              </div>
              <span className={`lt-desc-charcount${processedDescTextLength > EBAY_INVENTORY_DESCRIPTION_MAX ? ' lt-desc-charcount--over' : ''}`}>
                {processedDescTextLength.toLocaleString()}/{EBAY_INVENTORY_DESCRIPTION_MAX.toLocaleString()}
              </span>
              <Tooltip text="Copy to Clipboard" placement="top" delay={1}>
                <button
                  type="button"
                  className={`lt-copy-btn${copiedDesc ? ' lt-copy-btn--copied' : ''}`}
                  onClick={() => {
                    if (!processedDesc) return;
                    navigator.clipboard.writeText(processedDesc).then(() => {
                      setCopiedDesc(true);
                      setTimeout(() => setCopiedDesc(false), 1500);
                    });
                  }}
                  aria-label="Copy processed description"
                >
                  {copiedDesc ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
                  )}
                </button>
              </Tooltip>
            </div>
          </div>
        </div>

        <div className="lt-details-row">
          <h2 className="lt-section-title">Item Quality</h2>
          <div className="lt-form">
            <div className="lt-field-row">
              <div className={`lt-field lt-field--grow lt-field--quality-select${invalidListingFields.has('quality') ? ' lt-field--invalid' : ''}`}>
                <label htmlFor="lt-quality">Quality Grade</label>
                <div className="lt-field-with-action">
                  <DropDownList
                    id="lt-quality"
                    value={itemQuality}
                    onChange={setItemQuality}
                    options={QUALITY_OPTIONS}
                    placeholder="— Select grade —"
                  />
                  <button
                    type="button"
                    className={`lt-field-action-btn lt-field-action-btn--edit lt-field-action-btn--with-text${!selectedDescId ? ' lt-field-action-btn--edit--disabled' : ''}`}
                    onClick={() => {
                      if (!selectedDescId) return;
                      setQualityTplDraft({ ...qualityDetailTemplates });
                      setQualityTplError('');
                      setQualityTplEditOpen(true);
                    }}
                    disabled={!selectedDescId}
                    aria-label="Edit quality detail templates"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                    Edit Defaults
                  </button>
                </div>
              </div>
            </div>
            <div className="lt-field-row">
              <div className={`lt-field lt-field--grow${invalidListingFields.has('qualityDetails') ? ' lt-field--invalid' : ''}`}>
                <label htmlFor="lt-quality-details">Quality Details</label>
                <textarea
                  id="lt-quality-details"
                  className="lt-quality-details-input"
                  value={qualityDetails}
                  onChange={e => setQualityDetails(e.target.value)}
                  placeholder="Describe any issues or notable details about the item's condition..."
                  rows={3}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Shipping Details ── */}
        <div className="lt-details-row">
          <h2 className="lt-section-title">Private Seller Note</h2>
          <div className="lt-form">
            <div className="lt-field lt-field--full lt-seller-note-field">
              <label htmlFor="lt-seller-note">Seller Hub Note</label>
              <div className="lt-title-input-row lt-title-input-row--single">
                <div className="lt-title-input-wrap">
                  <input
                    id="lt-seller-note"
                    type="text"
                    className="lt-title-input"
                    value={sellerNote}
                    onChange={event => setSellerNote(event.target.value.slice(0, EBAY_SELLER_NOTE_MAX))}
                    maxLength={EBAY_SELLER_NOTE_MAX}
                    placeholder="Optional note visible only to you in eBay Seller Hub..."
                  />
                  <span className={`lt-title-charcount${sellerNote.length >= EBAY_SELLER_NOTE_MAX ? ' lt-title-charcount--full' : ''}`}>
                    {sellerNote.length}/{EBAY_SELLER_NOTE_MAX}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lt-details-row lt-details-row--shipping">
          <h2 className="lt-section-title">Shipping Details</h2>
          <div className="lt-shipping-layout">
          <div className="lt-form lt-shipping-inputs">
            <div className="lt-form-group">
              <p className="lt-form-sublabel">Item Dimensions</p>
              <div className="lt-field-row lt-field-row--dims">
                <div className={`lt-field lt-field--narrow-md${invalidListingFields.has('shippingWidth') ? ' lt-field--invalid' : ''}`}>
                  <label htmlFor="lt-ship-width">Width (in)</label>
                  <input
                    id="lt-ship-width"
                    type="text"
                    value={shippingWidth}
                    onChange={e => setShippingWidth(e.target.value)}
                    placeholder="8.5"
                  />
                </div>
                <span className="lt-dim-separator">×</span>
                <div className={`lt-field lt-field--narrow-md${invalidListingFields.has('shippingHeight') ? ' lt-field--invalid' : ''}`}>
                  <label htmlFor="lt-ship-height">Height (in)</label>
                  <input
                    id="lt-ship-height"
                    type="text"
                    value={shippingHeight}
                    onChange={e => setShippingHeight(e.target.value)}
                    placeholder="11"
                  />
                </div>
              </div>
            </div>
            <div className="lt-field-row">
              <div className={`lt-field lt-field--narrow-md${invalidListingFields.has('shippingWeight') ? ' lt-field--invalid' : ''}`}>
                <label htmlFor="lt-ship-weight">Weight</label>
                <div className="lt-input-with-suffix">
                  <input
                    id="lt-ship-weight"
                    type="text"
                    value={shippingWeight}
                    onChange={e => setShippingWeight(e.target.value)}
                    placeholder="8"
                  />
                  <span>oz.</span>
                </div>
              </div>
            </div>
          </div>

          <div id="lt-ebay-policy-panel" className={`lt-ebay-policy-panel${invalidListingFields.has('policies') ? ' lt-field--invalid' : ''}`}>
            <div className="lt-ebay-policy-header">
              <div>
                <h3>eBay Business Policies</h3>
                <p>
                  Read-only shipping, payment, and return policy defaults from the selected eBay seller account.
                </p>
              </div>
              <div className="lt-ebay-policy-actions">
                <button
                  type="button"
                  className={inventoryLocationButtonClass}
                  onClick={openInventoryLocationSetup}
                  disabled={!selectedStoreId || inventoryLocationSaving}
                >
                  <svg className="lt-ebay-policy-refresh-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
                  </svg>
                  {inventoryLocationReady ? 'Inventory Loc. Ready' : 'Set Inventory Loc.'}
                </button>
                <button
                  type="button"
                  className="lt-ebay-policy-refresh"
                  onClick={() => loadSellerPolicies({ forceRefresh: true })}
                  disabled={!selectedStoreId || sellerPoliciesLoading || sellerPoliciesRefreshing}
                >
                  <svg className="lt-ebay-policy-refresh-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.1A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h8V3l-3.35 3.35z" />
                  </svg>
                  {sellerPoliciesRefreshing ? 'Refreshing...' : 'Refresh Policies'}
                </button>
              </div>
            </div>

            {!selectedStoreId && (
              <div className="lt-ebay-policy-placeholder">
                Select an eBay store to view cached business policies.
              </div>
            )}

            {selectedStoreId && sellerPoliciesLoading && (
              <div className="lt-ebay-policy-placeholder">
                Loading eBay business policies...
              </div>
            )}

            {selectedStoreId && sellerPoliciesError && !sellerPoliciesLoading && (
              <div className="lt-ebay-policy-error">
                <span>{sellerPoliciesError}</span>
                <div className="lt-ebay-policy-error-actions">
                  <button
                    type="button"
                    className="lt-ebay-policy-reconnect"
                    onClick={() => loadSellerPolicies({ forceRefresh: true })}
                    disabled={sellerPoliciesRefreshing}
                  >
                    {sellerPoliciesRefreshing ? 'Retrying...' : 'Retry Refresh'}
                  </button>
                  <button
                    type="button"
                    className="lt-ebay-policy-reconnect"
                    onClick={handleReconnectStore}
                  >
                    Reconnect Seller
                  </button>
                </div>
              </div>
            )}

            {selectedStoreId && !sellerPoliciesLoading && !sellerPoliciesError && (
              <>
                <div className="lt-ebay-policy-status">
                  <span>{sellerPolicies?.source === 'ebay' ? 'Pulled from eBay' : 'Loaded from cache'}</span>
                  {policyPulledAt && <span>Updated {policyPulledAt}</span>}
                </div>
                <div className="lt-ebay-policy-grid">
                  {renderPolicyGroup('Shipping', fulfillmentPolicies, 'No fulfillment policies cached.')}
                  {renderPolicyGroup('Payment', paymentPolicies, 'No payment policies cached.')}
                  {renderPolicyGroup('Returns', returnPolicies, 'No return policies cached.')}
                </div>
              </>
            )}
          </div>
          </div>
        </div>

        {/* ── Listing Title ── */}
        <div className="lt-listing-action-bar" role="status" aria-live="polite">
          <div className="lt-listing-action-message">
            <span className={`lt-listing-action-dot${firstInvalidListingField ? ' lt-listing-action-dot--warning' : ' lt-listing-action-dot--ready'}`} />
            <span>{listingActionMessage}</span>
          </div>
          <div className="lt-listing-action-buttons">
            {lastListingUrl && (
              <a
                className="lt-list-item-btn lt-list-item-btn--view"
                href={lastListingUrl}
                target="_blank"
                rel="noreferrer"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M14 3h7v7h-2V6.41l-9.29 9.3-1.42-1.42 9.3-9.29H14V3zM5 5h6v2H7v10h10v-4h2v6H5V5z" />
                </svg>
                <span>View Last Listing</span>
              </a>
            )}
            <button
              type="button"
              className="lt-list-item-btn"
              onClick={handleListItem}
              disabled={listingSubmitting}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M4 5.75C4 4.78 4.78 4 5.75 4h6.95c.46 0 .91.18 1.24.51l5.55 5.55c.68.68.68 1.79 0 2.47l-6.96 6.96c-.68.68-1.79.68-2.47 0L4.51 13.94A1.75 1.75 0 0 1 4 12.7V5.75Zm3.25 2.85a1.35 1.35 0 1 0 0-2.7 1.35 1.35 0 0 0 0 2.7Zm3.3 3.18c-.42 0-.77.28-.77.62 0 .31.23.5.94.66l.93.2c1.26.28 1.98.91 1.98 1.88 0 .95-.72 1.65-1.78 1.84v.92h-1.18v-.9c-.95-.13-1.72-.61-2.13-1.37l1.02-.58c.31.52.8.8 1.45.8.5 0 .86-.26.86-.64 0-.33-.27-.52-.96-.68l-.92-.2c-1.2-.27-1.91-.89-1.91-1.83 0-.9.68-1.59 1.68-1.79v-.91h1.18v.9c.86.12 1.52.53 1.92 1.18l-.98.6c-.3-.45-.73-.69-1.33-.69Z"
                />
              </svg>
              {listingSubmitting ? 'Listing...' : 'List Item'}
            </button>
            {selectedStoreId && /inventory location/i.test(listingActionMessage) && (
              <button
                type="button"
                className="lt-list-item-btn lt-list-item-btn--secondary lt-list-item-btn--inventory"
                onClick={openInventoryLocationSetup}
                disabled={inventoryLocationSaving}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
                </svg>
                Set Inventory Loc.
              </button>
            )}
          </div>
        </div>

        {inventoryLocationOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => { if (!inventoryLocationSaving) setInventoryLocationOpen(false); })}>
            <div className="lt-modal-panel lt-modal-panel--inventory-location" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title">Create eBay Inventory Location</h2>
                  <span className="lt-modal-meta">Required once before Inventory API listings can be published.</span>
                </div>
                <button
                  type="button"
                  className="lt-modal-close"
                  onClick={() => setInventoryLocationOpen(false)}
                  disabled={inventoryLocationSaving}
                  aria-label="Close"
                >
                  ×
                </button>
              </header>
              <div className="lt-modal-body">
                <p className="lt-inventory-location-note">
                  eBay needs a warehouse location for this seller account. A warehouse can usually be created with just a location key, name, postal code, and country.
                </p>
                <div className="lt-inventory-location-grid">
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-key">Location Key</label>
                    <input
                      id="lt-inv-location-key"
                      type="text"
                      value={inventoryLocationForm.merchantLocationKey}
                      onChange={e => updateInventoryLocationField('merchantLocationKey', e.target.value)}
                      maxLength={36}
                      placeholder="car-brochure-warehouse"
                    />
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-name">Name</label>
                    <input
                      id="lt-inv-location-name"
                      type="text"
                      value={inventoryLocationForm.name}
                      onChange={e => updateInventoryLocationField('name', e.target.value)}
                      placeholder="Car Brochure Warehouse"
                    />
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-postal">Postal Code</label>
                    <input
                      id="lt-inv-location-postal"
                      type="text"
                      value={inventoryLocationForm.postalCode}
                      onChange={e => updateInventoryLocationField('postalCode', e.target.value)}
                      placeholder="44114"
                    />
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-country">Country Code</label>
                    <select
                      id="lt-inv-location-country"
                      value={inventoryLocationForm.country}
                      onChange={e => updateInventoryLocationField('country', e.target.value)}
                    >
                      <option value="US">US - United States</option>
                      <option value="CA">CA - Canada</option>
                      <option value="GB">GB - United Kingdom</option>
                    </select>
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-city">City</label>
                    <input
                      id="lt-inv-location-city"
                      type="text"
                      value={inventoryLocationForm.city}
                      onChange={e => updateInventoryLocationField('city', e.target.value)}
                      placeholder="Optional"
                    />
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-state">State / Province</label>
                    <input
                      id="lt-inv-location-state"
                      type="text"
                      value={inventoryLocationForm.stateOrProvince}
                      onChange={e => updateInventoryLocationField('stateOrProvince', e.target.value)}
                      placeholder="Optional"
                    />
                  </div>
                </div>
                {inventoryLocationError && (
                  <div className="lt-inventory-location-error">{inventoryLocationError}</div>
                )}
              </div>
              <footer className="lt-modal-footer">
                <button
                  type="button"
                  className="lt-modal-cancel"
                  onClick={() => setInventoryLocationOpen(false)}
                  disabled={inventoryLocationSaving}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="lt-modal-save"
                  onClick={handleCreateInventoryLocation}
                  disabled={inventoryLocationSaving}
                >
                  {inventoryLocationSaving ? 'Creating...' : pendingListingPayload ? 'Create Location & Retry' : 'Create Location'}
                </button>
              </footer>
            </div>
          </div>
        )}

        {false && (
        <>
        <div className="lt-details-row">
          <h2 className="lt-section-title">Listing Title</h2>
          <div className="lt-form">
            <div className="lt-title-format-row">
              <label className="lt-title-format-option">
                <input
                  type="radio"
                  name="titleFormat"
                  value="standard"
                  checked={titleFormat === 'standard'}
                  onChange={() => handleTitleFormatChange('standard')}
                />
                Standard Format
              </label>
              <label className="lt-title-format-option">
                <input
                  type="radio"
                  name="titleFormat"
                  value="car-brochures"
                  checked={titleFormat === 'car-brochures'}
                  onChange={() => handleTitleFormatChange('car-brochures')}
                />
                Car-Brochures Format
              </label>
            </div>
            {titleOutOfDate && (
              <div className="lt-title-alert">
                <svg className="lt-title-alert-icon" viewBox="0 0 24 24" aria-hidden="true">
                  {/* 7 rays */}
                  <line x1="12"   y1="0.5"  x2="12"   y2="3"    stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="17.5" y1="2.2"  x2="16.1" y2="4.1"  stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="21.5" y1="8.5"  x2="19.3" y2="9.2"  stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="20.2" y1="15"   x2="18.2" y2="13.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="6.5"  y1="2.2"  x2="7.9"  y2="4.1"  stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="2.5"  y1="8.5"  x2="4.7"  y2="9.2"  stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  <line x1="3.8"  y1="15"   x2="5.8"  y2="13.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  {/* Glass bulb */}
                  <circle cx="12" cy="10" r="5.5" fill="currentColor"/>
                  {/* Socket — three bands narrowing to the base */}
                  <rect fill="currentColor" x="9.5"  y="14.5" width="5"   height="2.5"/>
                  <rect fill="currentColor" x="10"   y="17"   width="4"   height="1.5" rx="0.4"/>
                  <rect fill="currentColor" x="10.5" y="18.5" width="3"   height="1.5" rx="0.75"/>
                </svg>
                <span className="lt-title-alert-text">
                  Brochure details have changed — would you like a new suggested title?
                </span>
                <button type="button" className="lt-title-alert-confirm" onClick={handleSuggestTitle}>
                  Update Title
                </button>
                <button
                  type="button"
                  className="lt-title-alert-dismiss"
                  onClick={() => setTitleOutOfDate(false)}
                  aria-label="Dismiss"
                >×</button>
              </div>
            )}
            <div className="lt-field lt-field--full">
              <div className="lt-title-input-row">
                <div className="lt-title-input-wrap">
                  <input
                    id="lt-title"
                    type="text"
                    value={listingTitle}
                    onChange={handleTitleChange}
                    maxLength={80}
                    placeholder="eBay Listing Title..."
                    className="lt-title-input"
                  />
                  <span className={`lt-title-charcount${listingTitle.length >= 80 ? ' lt-title-charcount--full' : ''}`}>
                    {listingTitle.length}/80
                  </span>
                </div>
                <Tooltip text="Copy to Clipboard" placement="top" delay={1}>
                  <button
                    type="button"
                    className={`lt-copy-btn${copied ? ' lt-copy-btn--copied' : ''}`}
                    onClick={handleCopyTitle}
                    aria-label="Copy to clipboard"
                  >
                    {copied ? (
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                    ) : (
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
                    )}
                  </button>
                </Tooltip>
              </div>
            </div>
          </div>
        </div>

        {/* ── Listing Description ── */}
        <div className="lt-details-row">
          <h2 className="lt-section-title">Listing Description</h2>
          <div className="lt-form">
            <div className="lt-desc-btn-row">
              <button
                type="button"
                className={`lt-desc-btn lt-desc-btn--preview${!selectedDescId ? ' lt-desc-btn--disabled' : ''}`}
                onClick={() => { if (selectedDescId) { setDescPreviewHtml(processedDesc); setDescPreviewOpen(true); } }}
                disabled={!selectedDescId}
                aria-label="Preview listing description"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
                Preview
              </button>
              <button
                type="button"
                className={`lt-desc-btn lt-desc-btn--edit${!selectedDescId ? ' lt-desc-btn--disabled' : ''}`}
                onClick={() => { if (selectedDescId) setListingDescOpen(true); }}
                disabled={!selectedDescId}
                aria-label="Edit listing description"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                Edit Template
              </button>
            </div>
            <div className="lt-title-input-row">
              <div className="lt-title-input-wrap">
                <input
                  type="text"
                  readOnly
                  className="lt-title-input lt-desc-processed-input"
                  value={processedDesc}
                  placeholder={selectedDescId ? 'Processed description will appear here…' : 'Select a template above…'}
                />
              </div>
              <Tooltip text="Copy to Clipboard" placement="top" delay={1}>
                <button
                  type="button"
                  className={`lt-copy-btn${copiedDesc ? ' lt-copy-btn--copied' : ''}`}
                  onClick={() => {
                    if (!processedDesc) return;
                    navigator.clipboard.writeText(processedDesc).then(() => {
                      setCopiedDesc(true);
                      setTimeout(() => setCopiedDesc(false), 1500);
                    });
                  }}
                  aria-label="Copy processed description"
                >
                  {copiedDesc ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
                  )}
                </button>
              </Tooltip>
            </div>
          </div>
        </div>

        {inventoryLocationOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => { if (!inventoryLocationSaving) setInventoryLocationOpen(false); })}>
            <div className="lt-modal-panel lt-modal-panel--inventory-location" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title">Create eBay Inventory Location</h2>
                  <span className="lt-modal-meta">Required once before Inventory API listings can be published.</span>
                </div>
                <button
                  type="button"
                  className="lt-modal-close"
                  onClick={() => setInventoryLocationOpen(false)}
                  disabled={inventoryLocationSaving}
                  aria-label="Close"
                >
                  ×
                </button>
              </header>
              <div className="lt-modal-body">
                <p className="lt-inventory-location-note">
                  eBay needs a warehouse location for this seller account. A warehouse can usually be created with just a location key, name, postal code, and country.
                </p>
                <div className="lt-inventory-location-grid">
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-key">Location Key</label>
                    <input
                      id="lt-inv-location-key"
                      type="text"
                      value={inventoryLocationForm.merchantLocationKey}
                      onChange={e => updateInventoryLocationField('merchantLocationKey', e.target.value)}
                      maxLength={36}
                      placeholder="car-brochure-warehouse"
                    />
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-name">Name</label>
                    <input
                      id="lt-inv-location-name"
                      type="text"
                      value={inventoryLocationForm.name}
                      onChange={e => updateInventoryLocationField('name', e.target.value)}
                      placeholder="Car Brochure Warehouse"
                    />
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-postal">Postal Code</label>
                    <input
                      id="lt-inv-location-postal"
                      type="text"
                      value={inventoryLocationForm.postalCode}
                      onChange={e => updateInventoryLocationField('postalCode', e.target.value)}
                      placeholder="44114"
                    />
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-country">Country Code</label>
                    <select
                      id="lt-inv-location-country"
                      value={inventoryLocationForm.country}
                      onChange={e => updateInventoryLocationField('country', e.target.value)}
                    >
                      <option value="US">US - United States</option>
                      <option value="CA">CA - Canada</option>
                      <option value="GB">GB - United Kingdom</option>
                    </select>
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-city">City</label>
                    <input
                      id="lt-inv-location-city"
                      type="text"
                      value={inventoryLocationForm.city}
                      onChange={e => updateInventoryLocationField('city', e.target.value)}
                      placeholder="Optional"
                    />
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-inv-location-state">State / Province</label>
                    <input
                      id="lt-inv-location-state"
                      type="text"
                      value={inventoryLocationForm.stateOrProvince}
                      onChange={e => updateInventoryLocationField('stateOrProvince', e.target.value)}
                      placeholder="Optional"
                    />
                  </div>
                </div>
                {inventoryLocationError && (
                  <div className="lt-inventory-location-error">{inventoryLocationError}</div>
                )}
              </div>
              <footer className="lt-modal-footer">
                <button
                  type="button"
                  className="lt-modal-cancel"
                  onClick={() => setInventoryLocationOpen(false)}
                  disabled={inventoryLocationSaving}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="lt-modal-save"
                  onClick={handleCreateInventoryLocation}
                  disabled={inventoryLocationSaving}
                >
                  {inventoryLocationSaving ? 'Creating...' : pendingListingPayload ? 'Create Location & Retry' : 'Create Location'}
                </button>
              </footer>
            </div>
          </div>
        )}

        {/* ── Description Preview modal ── */}
        </>
        )}

        {descPreviewOpen && (
          <div className="lt-modal-overlay lt-modal-overlay--above" {...getModalOverlayCloseProps(() => setDescPreviewOpen(false))}>
            <div className="lt-modal-panel lt-modal-panel--preview" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title" style={{ color: '#e5e7eb', textTransform: 'none', letterSpacing: 0, fontSize: '0.95rem' }}>Description Preview</h2>
                </div>
                <button type="button" className="lt-modal-close" onClick={() => setDescPreviewOpen(false)} aria-label="Close">×</button>
              </header>
              <div className="lt-modal-body lt-modal-body--preview">
                <iframe
                  title="Description Preview"
                  srcDoc={descPreviewHtml}
                  className="lt-desc-preview-iframe"
                  sandbox="allow-same-origin"
                />
              </div>
            </div>
          </div>
        )}

        {priceSettingsOpen && priceSettingsDraft && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => { if (!priceSettingsSaving) setPriceSettingsOpen(false); })}>
            <div className="lt-modal-panel lt-modal-panel--price-settings" onClick={e => e.stopPropagation()}>
              <div className="lt-modal-header">
                <h3>Appraisal Settings</h3>
                <button
                  type="button"
                  className="lt-modal-close"
                  onClick={() => { if (!priceSettingsSaving) setPriceSettingsOpen(false); }}
                  aria-label="Close"
                >
                  x
                </button>
              </div>

              <div className="lt-price-settings-body">
                <div className="lt-price-settings-card">
                  <h4>Buy It Now</h4>
                  <label className="lt-price-default-option">
                    <input
                      type="checkbox"
                      checked={priceSettingsDraft.defaultBuyItNowUseRecommended}
                      onChange={e => setPriceSettingsDraft(prev => ({ ...prev, defaultBuyItNowUseRecommended: e.target.checked }))}
                    />
                    Use Recommended
                  </label>
                  <div className="lt-field">
                    <label htmlFor="lt-default-bin-price">Price</label>
                    <div className="lt-price-input-wrap">
                      <span aria-hidden="true">$</span>
                      <input
                        id="lt-default-bin-price"
                        type="text"
                        value={priceSettingsDraft.defaultBuyItNowPrice}
                        onChange={e => setPriceSettingsDraft(prev => ({ ...prev, defaultBuyItNowPrice: e.target.value }))}
                        disabled={priceSettingsDraft.defaultBuyItNowUseRecommended}
                        placeholder={recommendedPriceText() || '0.00'}
                      />
                    </div>
                  </div>
                </div>

                <div className="lt-price-settings-card">
                  <h4>Auction</h4>
                  <label className="lt-price-default-option">
                    <input
                      type="checkbox"
                      checked={priceSettingsDraft.defaultAuctionUseRecommended}
                      onChange={e => setPriceSettingsDraft(prev => ({ ...prev, defaultAuctionUseRecommended: e.target.checked }))}
                    />
                    Use Recommended
                  </label>
                  <div className="lt-field">
                    <label htmlFor="lt-default-auction-price">Starting Price</label>
                    <div className="lt-price-input-wrap">
                      <span aria-hidden="true">$</span>
                      <input
                        id="lt-default-auction-price"
                        type="text"
                        value={priceSettingsDraft.defaultAuctionStartingPrice}
                        onChange={e => setPriceSettingsDraft(prev => ({ ...prev, defaultAuctionStartingPrice: e.target.value }))}
                        disabled={priceSettingsDraft.defaultAuctionUseRecommended}
                        placeholder={recommendedPriceText() || '0.00'}
                      />
                    </div>
                  </div>
                  <div className="lt-field">
                    <label htmlFor="lt-default-auction-duration">Auction Duration</label>
                    <DropDownList
                      id="lt-default-auction-duration"
                      value={String(priceSettingsDraft.auctionDurationDays)}
                      onChange={value => setPriceSettingsDraft(prev => ({ ...prev, auctionDurationDays: Number(value) }))}
                      options={AUCTION_DURATION_OPTIONS}
                    />
                  </div>
                </div>
              </div>

              {priceSettingsDraft.formulaSettings && (
                <div className="lt-formula-settings-section">
                  <h4 className="lt-formula-settings-heading">Comparison Formula</h4>
                  <div className="lt-formula-settings-grid">

                    <div className="lt-formula-field lt-formula-field--full">
                      <label>
                        Image Likeness Threshold
                        <span className="lt-formula-hint">Results below this raw % are excluded from year/make/model deduction</span>
                      </label>
                      <div className="lt-formula-input-wrap">
                        <input
                          type="number" min="20" max="90" step="1"
                          value={priceSettingsDraft.formulaSettings.imageLikenessThreshold}
                          onChange={e => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...prev.formulaSettings, imageLikenessThreshold: Number(e.target.value) } }))}
                        />
                        <span>%</span>
                      </div>
                    </div>

                    <div className="lt-formula-field">
                      <label>Year Match Bonus</label>
                      <div className="lt-formula-input-wrap">
                        <span>+</span>
                        <input
                          type="number" min="0" max="50" step="1"
                          value={priceSettingsDraft.formulaSettings.yearMatchBonus}
                          onChange={e => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...prev.formulaSettings, yearMatchBonus: Number(e.target.value) } }))}
                        />
                      </div>
                    </div>
                    <div className="lt-formula-field">
                      <label>Year Mismatch Penalty</label>
                      <div className="lt-formula-input-wrap">
                        <input
                          type="number" min="-100" max="0" step="1"
                          value={priceSettingsDraft.formulaSettings.yearMismatchPenalty}
                          onChange={e => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...prev.formulaSettings, yearMismatchPenalty: Number(e.target.value) } }))}
                        />
                      </div>
                    </div>

                    <div className="lt-formula-field">
                      <label>Make Match Bonus</label>
                      <div className="lt-formula-input-wrap">
                        <span>+</span>
                        <input
                          type="number" min="0" max="50" step="1"
                          value={priceSettingsDraft.formulaSettings.makeMatchBonus}
                          onChange={e => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...prev.formulaSettings, makeMatchBonus: Number(e.target.value) } }))}
                        />
                      </div>
                    </div>
                    <div className="lt-formula-field">
                      <label>Make Mismatch Penalty</label>
                      <div className="lt-formula-input-wrap">
                        <input
                          type="number" min="-100" max="0" step="1"
                          value={priceSettingsDraft.formulaSettings.makeMismatchPenalty}
                          onChange={e => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...prev.formulaSettings, makeMismatchPenalty: Number(e.target.value) } }))}
                        />
                      </div>
                    </div>

                    <div className="lt-formula-field">
                      <label>Model Match Bonus</label>
                      <div className="lt-formula-input-wrap">
                        <span>+</span>
                        <input
                          type="number" min="0" max="50" step="1"
                          value={priceSettingsDraft.formulaSettings.modelMatchBonus}
                          onChange={e => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...prev.formulaSettings, modelMatchBonus: Number(e.target.value) } }))}
                        />
                      </div>
                    </div>
                    <div className="lt-formula-field">
                      <label>No Brochure Keyword Penalty</label>
                      <div className="lt-formula-input-wrap">
                        <input
                          type="number" min="-100" max="0" step="1"
                          value={priceSettingsDraft.formulaSettings.noBrochurePenalty}
                          onChange={e => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...prev.formulaSettings, noBrochurePenalty: Number(e.target.value) } }))}
                        />
                      </div>
                    </div>

                    <div className="lt-formula-field">
                      <label>
                        Auto-Select Threshold
                        <span className="lt-formula-hint">Min final score to auto-select</span>
                      </label>
                      <div className="lt-formula-input-wrap">
                        <input
                          type="number" min="50" max="100" step="1"
                          value={priceSettingsDraft.formulaSettings.autoSelectThreshold}
                          onChange={e => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...prev.formulaSettings, autoSelectThreshold: Number(e.target.value) } }))}
                        />
                        <span>%</span>
                      </div>
                    </div>
                    <div className="lt-formula-field">
                      <label>
                        Min Auto Image Score
                        <span className="lt-formula-hint">Raw image likeness required before auto-select</span>
                      </label>
                      <div className="lt-formula-input-wrap">
                        <input
                          type="number" min="40" max="100" step="1"
                          value={priceSettingsDraft.formulaSettings.minimumAutoSelectImageScore}
                          onChange={e => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...prev.formulaSettings, minimumAutoSelectImageScore: Number(e.target.value) } }))}
                        />
                        <span>%</span>
                      </div>
                    </div>
                    <div className="lt-formula-field">
                      <label>
                        Standout Gap Required
                        <span className="lt-formula-hint">Top vs. median gap to trigger auto-select</span>
                      </label>
                      <div className="lt-formula-input-wrap">
                        <input
                          type="number" min="0" max="50" step="1"
                          value={priceSettingsDraft.formulaSettings.standoutGapRequired}
                          onChange={e => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...prev.formulaSettings, standoutGapRequired: Number(e.target.value) } }))}
                        />
                      </div>
                    </div>

                  </div>
                  <button
                    type="button"
                    className="lt-formula-reset-btn"
                    onClick={() => setPriceSettingsDraft(prev => ({ ...prev, formulaSettings: { ...DEFAULT_FORMULA_SETTINGS } }))}
                  >
                    Reset to Defaults
                  </button>
                </div>
              )}

              <div className="lt-modal-actions">
                <button
                  type="button"
                  className="lt-modal-cancel"
                  onClick={() => setPriceSettingsOpen(false)}
                  disabled={priceSettingsSaving}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="lt-modal-save"
                  onClick={handleSavePriceSettings}
                  disabled={priceSettingsSaving}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4zM12 19a3 3 0 1 1 0-6 3 3 0 0 1 0 6zM6 8V5h9v3H6z" />
                  </svg>
                  {priceSettingsSaving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Listing Description modal ── */}
        {listingDescOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => setListingDescOpen(false))}>
            <div className="lt-modal-panel lt-modal-panel--desc" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title">Listing Description</h2>
                  <span className="lt-modal-meta">{descriptions.find(d => String(d.id) === selectedDescId)?.name}</span>
                </div>
                <button type="button" className="lt-modal-close" onClick={() => setListingDescOpen(false)} aria-label="Close">×</button>
              </header>
              <div className="lt-modal-body lt-modal-body--desc">
                <div className="lt-field lt-desc-content-field">
                  <div className="lt-desc-content-header">
                    <label htmlFor="lt-listing-desc-html">HTML Content</label>
                    <button
                      type="button"
                      className="lt-desc-import-btn"
                      onClick={() => listingDescFileRef.current?.click()}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z"/></svg>
                      Import .html / .txt
                    </button>
                    <input
                      ref={listingDescFileRef}
                      type="file"
                      accept=".html,.txt"
                      style={{ display: 'none' }}
                      onChange={handleDescFileImport}
                    />
                  </div>
                  <textarea
                    id="lt-listing-desc-html"
                    className="lt-desc-textarea"
                    value={descHtml}
                    onChange={e => setDescHtml(e.target.value)}
                    placeholder="Paste HTML here or import a file above…"
                    spellCheck={false}
                  />
                </div>
                <DescVarManager
                  variables={descVariables}
                  setVariables={setDescVariables}
                  newCode={newVarCode}
                  setNewCode={setNewVarCode}
                  newField={newVarField}
                  setNewField={setNewVarField}
                />
              </div>
              <footer className="lt-modal-footer">
                <button type="button" className="lt-modal-cancel" onClick={() => setListingDescOpen(false)}>Cancel</button>
                <button
                  type="button"
                  className="lt-desc-btn lt-desc-btn--preview"
                  onClick={() => { setDescPreviewHtml(processedDesc); setDescPreviewOpen(true); }}
                  disabled={!descHtml?.trim()}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
                  Preview
                </button>
                <button
                  type="button"
                  className="lt-modal-save"
                  onClick={async () => { await handleSaveListingDesc(); setListingDescOpen(false); }}
                  disabled={descSaving || !descHtml?.trim()}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm3-10H5V5h10v4z"/></svg>
                  {descSaving ? 'Saving…' : 'Save Changes'}
                </button>
              </footer>
            </div>
          </div>
        )}

        {/* ── Add Listing Template modal ── */}
        {addDescOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => { setAddDescOpen(false); resetDescModalState(); })}>
            <div className="lt-modal-panel lt-modal-panel--desc lt-modal-panel--name-only" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title">New Listing Template</h2>
                </div>
                <button type="button" className="lt-modal-close" onClick={() => { setAddDescOpen(false); resetDescModalState(); }} aria-label="Close">×</button>
              </header>
              <div className="lt-modal-body">
                {descError && <p className="lt-desc-error">{descError}</p>}
                <div className="lt-field">
                  <label htmlFor="lt-desc-name">Template Name</label>
                  <input
                    id="lt-desc-name"
                    type="text"
                    value={descName}
                    onChange={e => setDescName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSaveDesc()}
                    maxLength={200}
                    placeholder="e.g. Car-Brochures.com Description"
                    autoFocus
                  />
                </div>
              </div>
              <footer className="lt-modal-footer">
                <button type="button" className="lt-modal-cancel" onClick={() => { setAddDescOpen(false); resetDescModalState(); }}>Cancel</button>
                <button
                  type="button"
                  className="lt-modal-save"
                  onClick={handleSaveDesc}
                  disabled={descSaving || !descName.trim()}
                >
                  {descSaving ? 'Creating…' : 'Create Template'}
                </button>
              </footer>
            </div>
          </div>
        )}

        {/* ── Add eBay Store modal ── */}
        {addStoreOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => { if (!storeConnecting) setAddStoreOpen(false); })}>
            <div className="lt-modal-panel lt-modal-panel--name-only" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title">Add eBay Store</h2>
                </div>
                <button
                  type="button"
                  className="lt-modal-close"
                  onClick={() => { if (!storeConnecting) setAddStoreOpen(false); }}
                  aria-label="Close"
                >×</button>
              </header>
              <div className="lt-modal-body">
                {storeError && <p className="lt-desc-error">{storeError}</p>}
                <div className="lt-field">
                  <label htmlFor="lt-new-store-name">Store Name</label>
                  <input
                    id="lt-new-store-name"
                    type="text"
                    value={newStoreName}
                    onChange={e => setNewStoreName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && !storeConnecting) handleConnectStore(); }}
                    placeholder="e.g. Car Brochure Archive"
                    maxLength={100}
                    autoFocus
                    disabled={storeConnecting}
                  />
                </div>
                <p className="lt-store-oauth-note">
                  You'll be redirected to eBay to authorise this store. You'll return here automatically when done.
                </p>
              </div>
              <footer className="lt-modal-footer">
                <button
                  type="button"
                  className="lt-modal-cancel"
                  onClick={() => setAddStoreOpen(false)}
                  disabled={storeConnecting}
                >Cancel</button>
                <button
                  type="button"
                  className="lt-modal-save"
                  onClick={handleConnectStore}
                  disabled={storeConnecting || !newStoreName.trim()}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.99 11L3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z"/></svg>
                  {storeConnecting ? 'Connecting…' : 'Connect to eBay'}
                </button>
              </footer>
            </div>
          </div>
        )}

        {/* ── Quality Detail Templates modal ── */}
        {qualityTplEditOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => setQualityTplEditOpen(false))}>
            <div className="lt-modal-panel lt-modal-panel--quality-tpl" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title">Quality Detail Templates</h2>
                  <span className="lt-modal-meta">
                    {descriptions.find(d => String(d.id) === selectedDescId)?.name}
                  </span>
                </div>
                <button type="button" className="lt-modal-close" onClick={() => setQualityTplEditOpen(false)} aria-label="Close">×</button>
              </header>
              <div className="lt-modal-body lt-modal-body--quality-tpl">
                <p className="lt-quality-tpl-hint">
                  Set the default Quality Details text that populates when each grade is selected.
                </p>
                {QUALITY_OPTIONS.map(opt => (
                  <div key={opt.value} className="lt-quality-tpl-row">
                    <div className="lt-quality-tpl-label">
                      <span className="lt-quality-tpl-swatch" style={{ background: opt.color }} />
                      <span>{opt.label}</span>
                    </div>
                    <textarea
                      className="lt-quality-tpl-input"
                      value={qualityTplDraft[opt.value] ?? ''}
                      onChange={e => setQualityTplDraft(prev => ({ ...prev, [opt.value]: e.target.value }))}
                      placeholder="Leave blank for no default text…"
                      rows={2}
                    />
                  </div>
                ))}
                {qualityTplError && <p className="lt-desc-error">{qualityTplError}</p>}
              </div>
              <footer className="lt-modal-footer">
                <button type="button" className="lt-modal-cancel" onClick={() => setQualityTplEditOpen(false)}>Cancel</button>
                <button
                  type="button"
                  className="lt-modal-save"
                  onClick={handleSaveQualityTemplates}
                  disabled={qualityTplSaving}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm3-10H5V5h10v4z"/></svg>
                  {qualityTplSaving ? 'Saving…' : 'Save'}
                </button>
              </footer>
            </div>
          </div>
        )}

        {/* ── Rename Listing Template modal ── */}
        {editDescOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => { setEditDescOpen(false); resetDescModalState(); })}>
            <div className="lt-modal-panel lt-modal-panel--desc lt-modal-panel--name-only" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title">Rename Template</h2>
                </div>
                <button type="button" className="lt-modal-close" onClick={() => { setEditDescOpen(false); resetDescModalState(); }} aria-label="Close">×</button>
              </header>
              <div className="lt-modal-body">
                {descError && <p className="lt-desc-error">{descError}</p>}
                <div className="lt-field">
                  <label htmlFor="lt-edit-desc-name">Template Name</label>
                  <input
                    id="lt-edit-desc-name"
                    type="text"
                    value={descName}
                    onChange={e => setDescName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleEditDesc()}
                    maxLength={200}
                    placeholder="Template name"
                    autoFocus
                  />
                </div>
              </div>
              <footer className="lt-modal-footer">
                <button type="button" className="lt-modal-cancel" onClick={() => { setEditDescOpen(false); resetDescModalState(); }}>Cancel</button>
                <button
                  type="button"
                  className="lt-modal-save"
                  onClick={handleEditDesc}
                  disabled={descSaving || !descName.trim()}
                >
                  {descSaving ? 'Saving…' : 'Save Name'}
                </button>
              </footer>
            </div>
          </div>
        )}

        {/* ── Switch template confirmation modal ── */}
        {switchTemplateOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(handleCancelSwitch)}>
            <div className="lt-modal-panel lt-modal-panel--name-only" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title" style={{ color: '#e5e7eb', textTransform: 'none', letterSpacing: 0, fontSize: '0.95rem' }}>Load Template</h2>
                </div>
                <button type="button" className="lt-modal-close" onClick={handleCancelSwitch} aria-label="Close">×</button>
              </header>
              <div className="lt-modal-body">
                <p style={{ margin: 0, color: '#e5e7eb', fontSize: '0.95rem' }}>
                  Load <strong>{descriptions.find(d => String(d.id) === pendingDescId)?.name}</strong>?
                </p>
                <p style={{ margin: '0.5rem 0 0', fontSize: '0.82rem', color: '#6b7280' }}>
                  Unsaved changes to the current template will be lost.
                </p>
              </div>
              <footer className="lt-modal-footer">
                <button type="button" className="lt-modal-cancel" onClick={handleCancelSwitch}>Cancel</button>
                <button type="button" className="lt-modal-save" onClick={handleConfirmSwitch}>Load</button>
              </footer>
            </div>
          </div>
        )}

        {/* ── Delete Description Template modal ── */}
        {deleteDescOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => setDeleteDescOpen(false))}>
            <div className="lt-modal-panel lt-modal-panel--delete-desc" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title">Delete Template</h2>
                </div>
                <button type="button" className="lt-modal-close" onClick={() => setDeleteDescOpen(false)} aria-label="Close">×</button>
              </header>
              <div className="lt-modal-body">
                {descError && <p className="lt-desc-error">{descError}</p>}
                <p className="lt-delete-desc-instructions">
                  This will permanently delete the template <strong>{descriptions.find(d => String(d.id) === selectedDescId)?.name}</strong>.
                  Type <strong>DELETE DESCRIPTION</strong> to confirm.
                </p>
                <div className="lt-field">
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={e => setDeleteConfirmText(e.target.value)}
                    placeholder="DELETE DESCRIPTION"
                    autoFocus
                  />
                </div>
              </div>
              <footer className="lt-modal-footer">
                <button type="button" className="lt-modal-cancel" onClick={() => setDeleteDescOpen(false)}>Cancel</button>
                <button
                  type="button"
                  className="lt-modal-delete"
                  onClick={handleDeleteDesc}
                  disabled={descDeleting || deleteConfirmText !== 'DELETE DESCRIPTION'}
                >
                  {descDeleting ? 'Deleting…' : 'Delete'}
                </button>
              </footer>
            </div>
          </div>
        )}

        {/* ── Current Listings modal ── */}
        {listingsModalOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => setListingsModalOpen(false))}>
            <div className="lt-modal-panel lt-modal-panel--listings" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title">Current eBay Listings</h2>
                  <span className="lt-modal-meta">{currentResultsLabel} · {selectedItems.length} selected</span>
                </div>
                <button type="button" className="lt-modal-close" onClick={() => setListingsModalOpen(false)} aria-label="Close">×</button>
              </header>
              <div className="lt-modal-body">
                {sortedResults.length > 0 ? (
                  <div className={`lt-comparison-results-shell${currentComparisonPending ? ' is-comparing' : ''}`} aria-busy={currentComparisonPending}>
                    <div className="lt-results-grid">
                      {sortedResults.map(item => {
                        const isSelected = selected.has(item.itemId);
                        const isSameSeller = Boolean(selectedStoreId) && getResultSellerId(item) === normalizeSellerId(selectedStoreId);
                        return (
                          <div
                            key={item.itemId}
                            className={`lt-result${isSelected ? ' lt-result--selected' : ''}${isSameSeller ? ' lt-result--same-seller' : ''}`}
                            onClick={() => toggleSelected(item.itemId)}
                            role="checkbox"
                            aria-checked={isSelected}
                            tabIndex={0}
                            onKeyDown={e => e.key === 'Enter' && toggleSelected(item.itemId)}
                            title={item.title}
                          >
                            <div className="lt-result-img">
                              {item.imageUrl && <img src={item.imageUrl} alt="" draggable={false} />}
                            </div>
                            {isSameSeller && <span className="lt-result-seller-badge">Same Seller</span>}
                            {isSelected && <div className="lt-result-selected-overlay" aria-hidden="true" />}
                            <span className="lt-result-check" aria-hidden="true">
                              <svg viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                            </span>
                            {visualScores[item.itemId] === 'loading' && (
                              <span className="lt-score lt-score--loading" aria-label="Calculating similarity">
                                <span className="lt-score-pulse" />
                              </span>
                            )}
                            {(() => {
                              const display = getDisplayScore(item.itemId);
                              if (display < 0) return null;
                              const isFinal = item.itemId in finalScores;
                              return (
                                <span className={`lt-score lt-score--${scoreClass(display)}${isFinal ? ' lt-score--final' : ''}`}>
                                  {display}%
                                </span>
                              );
                            })()}
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="lt-result-price" onClick={e => e.stopPropagation()}>
                              {fmt$(item.price)}
                              <span>{fmtShipping(item.shipping)}</span>
                            </a>
                          </div>
                        );
                      })}
                    </div>
                    {currentComparisonPending && (
                      <div className="lt-comparison-loading-overlay" role="status" aria-live="polite">
                        <span className="lt-spinner" />
                        <strong>Comparing images</strong>
                        <span>Scoring candidate listings...</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="lt-modal-empty">No listings found.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Sold Items modal ── */}
        {soldModalOpen && (
          <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => setSoldModalOpen(false))}>
            <div className="lt-modal-panel lt-modal-panel--sold" onClick={e => e.stopPropagation()}>
              <header className="lt-modal-header">
                <div className="lt-modal-header-text">
                  <h2 className="lt-modal-title">Sold eBay Items</h2>
                  <span className="lt-modal-meta">{soldResultsLabel} · {soldSelectedItems.length} selected</span>
                </div>
                <button type="button" className="lt-modal-close" onClick={() => setSoldModalOpen(false)} aria-label="Close">×</button>
              </header>
              <div className="lt-modal-body">
                {sortedSoldResults.length > 0 ? (
                  <div className={`lt-comparison-results-shell${soldComparisonPending ? ' is-comparing' : ''}`} aria-busy={soldComparisonPending}>
                    <div className="lt-results-grid">
                      {sortedSoldResults.map(item => {
                        const isSelected = soldSelected.has(item.itemId);
                        const isSameSeller = Boolean(selectedStoreId) && getResultSellerId(item) === normalizeSellerId(selectedStoreId);
                        return (
                          <div
                            key={item.itemId}
                            className={`lt-result${isSelected ? ' lt-result--selected lt-result--selected-sold' : ''}${isSameSeller ? ' lt-result--same-seller' : ''}`}
                            onClick={() => toggleSoldSelected(item.itemId)}
                            role="checkbox"
                            aria-checked={isSelected}
                            tabIndex={0}
                            onKeyDown={e => e.key === 'Enter' && toggleSoldSelected(item.itemId)}
                            title={item.title}
                          >
                            <div className="lt-result-img">
                              {item.imageUrl && <img src={item.imageUrl} alt="" draggable={false} />}
                            </div>
                            {isSameSeller && <span className="lt-result-seller-badge">Same Seller</span>}
                            {isSelected && <div className="lt-result-selected-overlay lt-result-selected-overlay--sold" aria-hidden="true" />}
                            <span className="lt-result-check lt-result-check--sold" aria-hidden="true">
                              <svg viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                            </span>
                            {soldVisualScores[item.itemId] === 'loading' && (
                              <span className="lt-score lt-score--loading" aria-label="Calculating similarity">
                                <span className="lt-score-pulse" />
                              </span>
                            )}
                            {(() => {
                              const display = getSoldDisplayScore(item.itemId);
                              if (display < 0) return null;
                              const isFinal = item.itemId in soldFinalScores;
                              return (
                                <span className={`lt-score lt-score--${scoreClass(display)}${isFinal ? ' lt-score--final' : ''}`}>
                                  {display}%
                                </span>
                              );
                            })()}
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="lt-result-price" onClick={e => e.stopPropagation()}>
                              {fmt$(item.price)}
                              <span>Sold price</span>
                            </a>
                          </div>
                        );
                      })}
                    </div>
                    {soldComparisonPending && (
                      <div className="lt-comparison-loading-overlay" role="status" aria-live="polite">
                        <span className="lt-spinner" />
                        <strong>Comparing images</strong>
                        <span>Scoring sold item candidates...</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="lt-modal-empty">No sold items found.</p>
                )}
              </div>
            </div>
          </div>
        )}

      </AdminPage>

      <ModelDictionaryModal
        open={modelModalOpen}
        onClose={() => setModelModalOpen(false)}
        mergedModels={mergedModels}
        preferredMake={make || deducedMake}
        onEntryAdded={handleEntryAdded}
        onEntryRemoved={handleEntryRemoved}
        onMakeRenamed={handleMakeRenamed}
      />

      {/* ── Slider help modals ── */}
      {helpTopic && (
        <div className="lt-modal-overlay" {...getModalOverlayCloseProps(() => setHelpTopic(null))}>
          <div className="lt-modal-panel lt-help-modal-panel" onClick={e => e.stopPropagation()}>
            <header className="lt-modal-header">
              <h2 className="lt-modal-title" style={{ color: '#e5e7eb', textTransform: 'none', letterSpacing: 0, fontSize: '0.95rem' }}>
                {helpTopic === 'sigma' ? 'Standard Deviation Cutoff (σ)' : 'Z-Score — Recommended Price'}
              </h2>
              <button type="button" className="lt-modal-close" onClick={() => setHelpTopic(null)} aria-label="Close">×</button>
            </header>
            <div className="lt-help-modal-body">
              {helpTopic === 'sigma' ? (
                <>
                  <p>Controls how aggressively outlier prices are excluded before statistics are calculated. Any selected price that falls further than <strong>σ × standard deviation</strong> from the mean is treated as an outlier and ignored.</p>
                  <div className="lt-help-table">
                    <div className="lt-help-row"><span className="lt-help-val">0.5σ</span><span>Strict — only prices very close to the mean are kept. Best when results are noisy.</span></div>
                    <div className="lt-help-row"><span className="lt-help-val">1.5σ</span><span>Default — standard statistical cutoff, removes significant outliers.</span></div>
                    <div className="lt-help-row"><span className="lt-help-val">3.0σ</span><span>Permissive — only extreme outliers removed. Best when the dataset is already clean.</span></div>
                  </div>
                  <p className="lt-help-note">The Ignoring Above / Below values in the stats cards reflect the current cutoff.</p>
                </>
              ) : (
                <>
                  <p>Positions the Recommended Price within the distribution of non-outlier prices. Calculated as <strong>mean + z × standard deviation</strong>.</p>
                  <div className="lt-help-table">
                    <div className="lt-help-row"><span className="lt-help-val">−2.0</span><span>Aggressive — well below average. Prices to move inventory quickly.</span></div>
                    <div className="lt-help-row"><span className="lt-help-val">−0.75</span><span>Default — slightly below average. Competitive without undervaluing.</span></div>
                    <div className="lt-help-row"><span className="lt-help-val">0.0</span><span>Mean price — right at the average of the comparable listings.</span></div>
                    <div className="lt-help-row"><span className="lt-help-val">+0.5</span><span>Premium — above average. For high-condition or rare items.</span></div>
                  </div>
                  <p className="lt-help-note">The price is always rounded to the nearest $X.97 after the z-score calculation.</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Image preview modal ── */}
      {previewImage && (
        <div className="lt-img-preview-overlay" {...getModalOverlayCloseProps(() => setPreviewImgId(null))}>
          <button type="button" className="lt-img-preview-close" onClick={() => setPreviewImgId(null)} aria-label="Close preview">×</button>
          <div className="lt-img-review-panel" onMouseDown={e => e.stopPropagation()}>
            <div className="lt-img-review-main">
              <div className="lt-img-preview-tools">
                <div className="lt-img-tool-group lt-img-tool-group--rotation" aria-label="Rotation controls">
                  <span className="lt-img-tool-group-label">Rotate</span>
                  <div className="lt-img-tool-button-row">
                    <button
                      type="button"
                      className="lt-img-preview-tool lt-img-preview-tool--icon"
                      onClick={() => rotatePreviewImage(270)}
                      disabled={imageFeedbackSaving !== ''}
                      aria-label="Rotate image left"
                      title="Rotate left"
                    >
                      <svg className="lt-img-rotate-degree-icon" viewBox="0 0 28 24" aria-hidden="true">
                        <path className="lt-img-rotate-degree-arrow" d="M9 5.5 5.4 9 9 12.5" />
                        <path className="lt-img-rotate-degree-arrow" d="M6.2 9h9.3c3.4 0 6.1 2.7 6.1 6.1 0 3.3-2.7 5.9-6.1 5.9H9.7" />
                        <text className="lt-img-rotate-degree-text" x="12.8" y="5.2">-90</text>
                      </svg>
                      <span className="lt-sr-only">Rotate Left</span>
                    </button>
                    <button
                      type="button"
                      className="lt-img-preview-tool lt-img-preview-tool--icon"
                      onClick={() => rotatePreviewImage(180)}
                      disabled={imageFeedbackSaving !== ''}
                      aria-label="Rotate image 180 degrees"
                      title="Rotate 180"
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 4a8 8 0 0 1 8 8h3l-4 4-4-4h3a6 6 0 1 0-6 6v2a8 8 0 0 1 0-16z" />
                      </svg>
                      <span className="lt-sr-only">Rotate 180</span>
                    </button>
                    <button
                      type="button"
                      className="lt-img-preview-tool lt-img-preview-tool--icon"
                      onClick={() => rotatePreviewImage(90)}
                      disabled={imageFeedbackSaving !== ''}
                      aria-label="Rotate image right"
                      title="Rotate right"
                    >
                      <svg className="lt-img-rotate-degree-icon" viewBox="0 0 28 24" aria-hidden="true">
                        <path className="lt-img-rotate-degree-arrow" d="M19 5.5 22.6 9 19 12.5" />
                        <path className="lt-img-rotate-degree-arrow" d="M21.8 9h-9.3c-3.4 0-6.1 2.7-6.1 6.1 0 3.3 2.7 5.9 6.1 5.9h5.8" />
                        <text className="lt-img-rotate-degree-text" x="5.1" y="5.2">90</text>
                      </svg>
                      <span className="lt-sr-only">Rotate Right</span>
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  className="lt-img-preview-tool lt-img-preview-tool--original"
                  onClick={restoreOriginalPreviewImage}
                  disabled={imageFeedbackSaving !== ''}
                >
                  Original
                </button>
                <div className="lt-img-tool-divider" aria-hidden="true" />
                <div className="lt-img-tool-group lt-img-tool-group--crop" aria-label="Manual crop controls">
                  <span className="lt-img-tool-group-label">Crop</span>
                  <div className="lt-img-tool-button-row">
                    <button
                      type="button"
                      className={`lt-img-preview-tool lt-img-preview-tool--icon${manualCropActive ? ' lt-img-preview-tool--active' : ''}`}
                      onClick={() => {
                        setManualCropActive(active => !active);
                        setManualCropRect(null);
                      }}
                      aria-label="Toggle manual crop"
                      title="Manual crop"
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6 2h2v4h10v10h4v2h-4v4h-2v-4H6V8H2V6h4V2zm2 6v8h8V8H8z" />
                      </svg>
                      <span className="lt-sr-only">Manual Crop</span>
                    </button>
                    {manualCropActive && (
                      <>
                        <button
                          type="button"
                          className="lt-img-preview-tool lt-img-preview-tool--apply"
                          onClick={applyManualCrop}
                          disabled={imageFeedbackSaving !== ''}
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          className="lt-img-preview-tool lt-img-preview-tool--quiet"
                          onClick={() => {
                            setManualCropActive(false);
                            setManualCropRect(null);
                          }}
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {previewRotateRecord && (
                  <div className="lt-img-rotation-audit" aria-live="polite">
                    <span>Processed <strong>{previewProcessedRotationDegrees}&deg;</strong></span>
                    <span>Final <strong>{previewFinalRotationDegrees}&deg;</strong></span>
                  </div>
                )}
              </div>
              <div
                className={`lt-img-preview-image-wrap${manualCropActive ? ' lt-img-preview-image-wrap--cropping' : ''}`}
                onPointerDown={handleManualCropPointerDown}
                onPointerMove={handleManualCropPointerMove}
                onPointerUp={handleManualCropPointerUp}
                onPointerCancel={handleManualCropPointerUp}
              >
                <img
                  ref={previewImageElementRef}
                  src={previewImage.dataUrl}
                  alt=""
                  className="lt-img-preview-img"
                  draggable={false}
                />
                {manualCropActive && manualCropRect && (
                  <div
                    className="lt-img-manual-crop-rect"
                    style={{
                      left: manualCropRect.displayX ?? manualCropRect.x,
                      top: manualCropRect.displayY ?? manualCropRect.y,
                      width: manualCropRect.width,
                      height: manualCropRect.height,
                    }}
                  />
                )}
              </div>
            </div>

            <aside className="lt-img-candidate-panel">
              <div className="lt-img-candidate-head">
                <div>
                  <h2>Image Processing Review</h2>
                  <span>{previewImage.name ?? 'Uploaded image'}</span>
                </div>
                {imageFeedbackMsg && <p className="lt-img-feedback-msg">{imageFeedbackMsg}</p>}
              </div>

              {previewCropRecords.length === 0 ? (
                <div className="lt-img-candidate-empty">
                  {previewImageRecords.length === 0
                    ? 'Process this image first to review generated candidates.'
                    : 'No crop candidates to review. Rotation feedback is recorded with the controls below the image.'}
                </div>
              ) : (
                <div className="lt-img-record-list">
                  {previewCropRecords.map(record => {
                    const previewById = new Map((record.candidatePreviews ?? []).map(candidate => [candidate.id, candidate.previewDataUrl]));
                    const correction = previewImage.imageProcessingFeedbackCorrections?.[record.stage];
                    const correctCandidateIds = getCorrectProcessingCandidateIds(previewImage, record.stage);
                    return (
                      <section key={`${record.stage}-${record.recordedAt ?? record.winnerId}`} className="lt-img-record-section">
                        <div className="lt-img-record-title-row">
                          <div>
                            <h3>Crop candidates</h3>
                            <span>Winner: {record.winnerName ?? record.winnerId ?? 'none'}{record.fallbackUsed ? ' (fallback)' : ''}</span>
                          </div>
                          <button
                            type="button"
                            className={`lt-img-all-wrong${correction?.allCandidatesIncorrect ? ' lt-img-all-wrong--selected' : ''}`}
                            disabled={imageFeedbackSaving !== ''}
                            onClick={() => saveImageProcessingFeedback(record, '', true)}
                          >
                            All Incorrect
                          </button>
                        </div>
                        <div className="lt-img-candidate-grid">
                          {(record.candidates ?? []).map(candidate => {
                            const isWinner = candidate.id === record.winnerId;
                            const isCorrection = correctCandidateIds.includes(candidate.id);
                            const vote = (record.votes ?? []).find(item => item.id === candidate.id);
                            const candidateOutputDataUrl = getCandidateOutputDataUrl(record, candidate.id);
                            const saveKey = `${previewImage.id}:${record.stage}:${candidate.id}`;
                            return (
                              <article
                                key={candidate.id}
                                className={`lt-img-candidate-card${isWinner ? ' lt-img-candidate-card--winner' : ''}${isCorrection ? ' lt-img-candidate-card--corrected' : ''}`}
                              >
                                <div className="lt-img-candidate-media">
                                  {previewById.get(candidate.id)
                                    ? <img src={previewById.get(candidate.id)} alt="" draggable={false} />
                                    : <span>No preview</span>}
                                </div>
                                <div className="lt-img-candidate-meta">
                                  <div className="lt-img-candidate-name">
                                    <span>{candidate.name}</span>
                                    {isWinner && <strong>Winner</strong>}
                                    {isCorrection && <strong>Correct</strong>}
                                  </div>
                                  <div className="lt-img-candidate-stats">
                                    <span>{candidate.library}</span>
                                    {typeof candidate.areaRatio === 'number' && <span>Area {(candidate.areaRatio * 100).toFixed(0)}%</span>}
                                    {candidate.degrees !== undefined && <span>{candidate.degrees}°</span>}
                                    {vote && (
                                      <span>
                                        {record.decisionMode === 'weighted-judges'
                                          ? `${Math.round(vote.points)} pts`
                                          : `${vote.selections} votes`}
                                      </span>
                                    )}
                                  </div>
                                  <div className="lt-img-candidate-actions">
                                    <button
                                      type="button"
                                      className="lt-img-candidate-select"
                                      disabled={imageFeedbackSaving !== '' || !candidateOutputDataUrl}
                                      onClick={() => toggleCropCandidateFeedback(record, candidate.id)}
                                    >
                                      {imageFeedbackSaving === saveKey
                                        ? 'Saving...'
                                        : isCorrection ? 'Unmark Correct' : 'Mark Correct'}
                                    </button>
                                    <button
                                      type="button"
                                      className="lt-img-candidate-use"
                                      disabled={!candidateOutputDataUrl}
                                      onClick={() => useImageProcessingCandidate(record, candidate.id)}
                                    >
                                      Use
                                    </button>
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        </div>
      )}

    </AdminMaster>
  );
};

export default ListingTool;
