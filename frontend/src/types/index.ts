export interface Transaction {
  id: number; transaction_time: number; amount: number;
  prediction: 'Genuine' | 'Fraudulent'; fraud_probability: number | null;
  created_at: string; [feature: string]: string | number | null;
}
export interface Stats { total: number; fraud: number; genuine: number; fraudPercentage: number }
export interface Group { label: string; fraud: number; genuine: number; amount: number }
export interface Analytics extends Stats {
  monthly: Group[]; daily: Group[]; amounts: Group[]; metrics: Record<string, number> | null;
}
export interface Page { rows: Transaction[]; page: number; pages: number; total: number }
// Result of one prediction. id is null when the run was not saved (sample data).
export interface PredictionResult {
  id: number | null; transaction_time: number; amount: number;
  prediction: 'Genuine' | 'Fraudulent'; fraud_probability: number | null;
  created_at: string; saved: boolean;
}
