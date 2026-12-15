/** أنواع بيانات تطابق واجهات API في الويب (src/app/api) */

export interface Client {
  id: number;
  name: string;
  company?: string | null;
  phone?: string | null;
  email?: string | null;
  country?: string | null;
  city?: string | null;
  category?: string | null;
  site?: string | null;
  source: string;
  score: number;
  weaknesses: string[];
  suggestedServices: string[];
  status: string;
  notes?: string | null;
  createdAt: string;
}

export interface Approval {
  id: number;
  clientId?: number | null;
  channel: string;
  subject?: string | null;
  body: string;
  status: string;
  createdAt: string;
  decidedAt?: string | null;
  clientName?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
}

export interface Task {
  id: number;
  clientId?: number | null;
  type: string;
  title: string;
  brief?: string | null;
  status: string;
  draft?: string | null;
  createdAt: string;
}

export interface Activity {
  id: number;
  type: string;
  textAr: string;
  textEn: string;
  at: string;
}

export interface Stats {
  clients: {
    total: number;
    newToday: number;
    byCountry: { code: string; value: number }[];
    avgScore: number;
    scoreBands: { weak: number; mid: number; strong: number };
  };
  approvals: {
    pending: number;
    recent: {
      id: number;
      subject?: string | null;
      channel: string;
      createdAt: string;
      clientName?: string | null;
    }[];
  };
  tasks: { pending: number; drafted: number };
  bots: { live: number };
  prospecting: { target: number; newToday: number };
  activities: Activity[];
}

export interface ClientDetail {
  client: Client;
  tasks: Task[];
  approvals: Approval[];
}
