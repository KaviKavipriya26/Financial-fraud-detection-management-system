import type { Transaction } from '../types';

export type Level = 'High' | 'Medium' | 'Low';
type Scored = Pick<Transaction, 'prediction' | 'fraud_probability'>;

// Risk bands are based on the model's fraud probability.
export function riskOf(t: Scored): Level {
  const p = t.fraud_probability;
  let level: Level = p === null ? (t.prediction === 'Fraudulent' ? 'High' : 'Low') : p >= 0.7 ? 'High' : p >= 0.3 ? 'Medium' : 'Low';
  if (t.prediction === 'Fraudulent' && level === 'Low') level = 'Medium';
  return level;
}

export const score = (t: Scored) => t.fraud_probability ?? (t.prediction === 'Fraudulent' ? 1 : 0);

export const TONE: Record<Level, { text: string; soft: string; bar: string; hex: string }> = {
  High: { text: 'text-high', soft: 'bg-high-soft', bar: 'bg-high', hex: '#C9283E' },
  Medium: { text: 'text-mid', soft: 'bg-mid-soft', bar: 'bg-mid', hex: '#A86A00' },
  Low: { text: 'text-safe', soft: 'bg-safe-soft', bar: 'bg-safe', hex: '#16795A' },
};

export const ADVICE: Record<Level, string> = {
  High: 'Hold this transaction and review it before approving.',
  Medium: 'Worth a second look before it is approved.',
  Low: 'No action needed. This looks like normal activity.',
};
