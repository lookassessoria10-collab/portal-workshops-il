export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type WorkshopShiftOption = {
  label: string;
  isActive: boolean;
};

export type Profile = {
  id: string;
  fullName: string;
  email: string;
  role: "admin" | "editor" | "support" | "readOnly";
  isActive: boolean;
  lastLoginAt: string | null;
};

export type PublicWorkshop = {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  fullDescription: string | null;
  format: "presential" | "online";
  unitName: string | null;
  locationName: string | null;
  coverUrl: string | null;
  coverStoragePath?: string | null;
  coverWidth?: number | null;
  coverHeight?: number | null;
  coverAlt?: string | null;
  startsAt: string;
  endsAt: string;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  capacity: number;
  registrationLimit: number | null;
  shiftSelectionEnabled: boolean;
  shiftOptions: Json;
  receivedCount: number;
  confirmedCount: number;
  lastSpotsThreshold: number | null;
  waitlistEnabled: boolean;
  publicCapacityEnabled: boolean;
  certificateEnabled: boolean;
  featured: boolean;
  status: string;
  scheduleContent: string | null;
  targetAudience: string | null;
  prerequisites: string | null;
  participantInstructions: string | null;
  category: { id: string; name: string; slug: string; colorToken: string | null } | null;
  unit: { id: string; name: string; city: string; state: string; address: string | null } | null;
  venue: { id: string; name: string; city: string; state: string; address: string | null; mapsUrl: string | null } | null;
  instructors?: Array<{
    roleLabel: string | null;
    displayOrder: number;
    instructor: {
      id: string;
      fullName: string;
      jobTitle: string | null;
      specialty: string | null;
      bio: string | null;
      photoUrl: string | null;
      instagramUrl: string | null;
    } | null;
  }>;
};
