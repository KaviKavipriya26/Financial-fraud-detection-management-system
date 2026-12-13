// Features the trained model expects, in the order predict.py uses: Time, V1..V28, Amount.
// The dataset's Class label is never part of this list, so it is never sent to the model.
export const V_NAMES = Array.from({ length: 28 }, (_, i) => `V${i + 1}`);
export const FIELDS = ['Time', ...V_NAMES, 'Amount'];
// Order on screen: the two fields people understand first, then the PCA groups
export const SCREEN_ORDER = ['Amount', 'Time', ...V_NAMES];
export const V_GROUPS: string[][] = [0, 7, 14, 21].map(i => V_NAMES.slice(i, i + 7));

export type Values = Record<string, string>;

const LABELS: Record<string, string> = { Amount: 'Transaction amount', Time: 'Transaction time' };
export const labelOf = (name: string) => LABELS[name] ?? name;

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

// Returns an error message, or null when the value is acceptable
export function validateField(name: string, raw: string | undefined): string | null {
  const v = (raw ?? '').trim();
  if (v === '') return `${labelOf(name)} is required.`;
  if (/^[+-]?(nan|inf|infinity)$/i.test(v)) return 'NaN and Infinity are not valid. Enter a real number.';
  if (!NUMBER.test(v)) return 'Enter a valid number, using a dot for decimals (for example 149.62).';
  const n = Number(v);
  if (!Number.isFinite(n)) return 'This number is too large. Enter a smaller value.';
  // Same rule as the backend: Time and Amount cannot be negative
  if ((name === 'Amount' || name === 'Time') && n < 0) return `${labelOf(name)} cannot be negative.`;
  return null;
}

export const toPayload = (values: Values): Record<string, number> =>
  Object.fromEntries(FIELDS.map(n => [n, Number(values[n].trim())]));

// Illustrative sample only. It is NOT a real customer transaction. The prediction for it still comes from the real model.
export const SAMPLE: Values = {
  Time: '0', Amount: '149.62',
  V1: '-1.359807', V2: '-0.072781', V3: '2.536347', V4: '1.378155', V5: '-0.338321', V6: '0.462388', V7: '0.239599',
  V8: '0.098698', V9: '0.363787', V10: '0.090794', V11: '-0.551600', V12: '-0.617801', V13: '-0.991390', V14: '-0.311169',
  V15: '1.468177', V16: '-0.470401', V17: '0.207971', V18: '0.025791', V19: '0.403993', V20: '0.251412', V21: '-0.018307',
  V22: '0.277838', V23: '-0.110474', V24: '0.066928', V25: '0.128539', V26: '-0.189115', V27: '0.133558', V28: '-0.021053',
};
