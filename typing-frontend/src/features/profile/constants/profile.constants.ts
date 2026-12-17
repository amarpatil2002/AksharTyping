// profile.constants.ts
import type { ExamOption } from "../types/profile.types";

export const STATE_DISTRICTS: Record<string, string[]> = {
  Maharashtra: [
    "Pune",
    "Mumbai Suburban",
    "Mumbai City",
    "Nagpur",
    "Nashik",
    "Thane",
    "Chhatrapati Sambhajinagar",
  ],
  Rajasthan: ["Jaipur", "Jodhpur", "Udaipur", "Kota"],
  Gujarat: ["Ahmedabad", "Surat", "Vadodara", "Gandhinagar"],
  Karnataka: ["Bengaluru Urban", "Mysuru", "Belagavi"],
  Delhi: ["New Delhi", "Central Delhi"],
};

export const PREFERRED_POSTS = [
  "Junior Clerk",
  "Clerk-Typist",
  "Data Entry Operator",
  "Senior Clerk",
] as const;

// Ideally load this from your exam list API; static fallback for now.
export const AVAILABLE_EXAMS: ExamOption[] = [
  {
    id: "BHC_JUNIOR_CLERK_ENGLISH",
    label: "Bombay High Court Junior Clerk (EN • 40 WPM)",
  },
  {
    id: "MPSC_GROUP_C_CLERK_TYPIST_ENGLISH",
    label: "MPSC Group-C Clerk-Typist (EN • 40 WPM)",
  },
  {
    id: "RSSB_LDC_JUNIOR_ASSISTANT_HINDI",
    label: "RSSB LDC / Junior Assistant (HI • 25 WPM)",
  },
  {
    id: "MPSC_GROUP_C_CLERK_TYPIST_MARATHI",
    label: "MPSC Group-C Clerk-Typist (MR • 30 WPM)",
  },
  {
    id: "SSC_CHSL_DEO_ENGLISH",
    label: "SSC CHSL Data Entry Operator (8,000 KDPH)",
  },
  {
    id: "DISTRICT_COURT_JUNIOR_CLERK",
    label: "District Court Junior Clerk (EN/MR)",
  },
];
