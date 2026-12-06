export type Project = {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  role: string;
  year: number;
  stack: string[];
  cover: string;
  gallery: string[];
  accent: string;
  liveUrl?: string;
  repoUrl?: string;
  published?: boolean;
};

export type SkillCategory = "Front-End" | "Back-End & Database";

export type SkillItem = {
  name: string;
  category: SkillCategory;
};

export type ContactData = {
  email: string;
  facebook: string;
  facebookUrl: string;
  phone: string;
  githubUrl: string;
  linkedinUrl: string;
};

export type ProfileData = {
  brand: string;
  name: string;
  shortName: string;
  age: number;
  address: string;
  currentYear: string;
  school: string;
  program: string;
  photo: string;
  objective: string;
  contact: ContactData;
  skills: SkillItem[];
};

export type SiteSettings = {
  brand: string;
  siteTitle: string;
  siteDescription: string;
  heroEyebrow: string;
  contactHeading: string;
  copyrightYear: number;
};

export type NavigationLink = {
  label: string;
  href: string;
};

export type PortfolioData = {
  profile: ProfileData;
  projects: Project[];
  site?: SiteSettings;
  navigation?: NavigationLink[];
};

export type ReviewAuthProvider = "google" | "anonymous";

export type ClientReview = {
  id: number;
  authorName: string;
  authorRole: string;
  avatarUrl: string;
  authProvider: ReviewAuthProvider;
  rating: number;
  comment: string;
  originalComment: string | null;
  originalRating: number | null;
  editedAt: string | null;
  editCount: number;
  isAnonymous: boolean;
  isVisible: boolean;
  canEdit?: boolean;
  createdAt: string;
};

export type ReviewerCooldownState = {
  editableReviewIds: number[];
  accountNextAllowedAt: string | null;
  anonymousNextAllowedAt: string | null;
  cooldownResetAt: string | null;
};

export type ReviewsSummary = {
  average: number;
  total: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
};

export type ReviewsData = {
  reviews: ClientReview[];
  summary: ReviewsSummary;
};

export type ReviewerProfile = {
  name: string;
  avatarUrl: string;
};

export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "rejected";

export type AvailabilityRule = {
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  slotTime: string; // "HH:MM" (24h, PHT)
  isActive: boolean;
};

export type AvailabilityOverride = {
  overrideDate: string; // "YYYY-MM-DD"
  isBlocked: boolean;
  reason: string;
};

export type BookedSlot = {
  slotDate: string;
  slotTime: string;
  slotEndTime: string;
  status: ReservationStatus;
};

export type PublicQueueItem = {
  id: number;
  queueNumber: number;
  displayName: string;
  avatarUrl: string;
  slotDate: string;
  slotTime: string;
  slotEndTime: string;
  projectCategory: string;
  status: ReservationStatus;
};

export type ClientReservation = {
  id: number;
  clientName: string;
  clientEmail: string;
  avatarUrl: string;
  slotDate: string;
  slotTime: string;
  slotEndTime: string;
  projectCategory: string;
  projectTitle: string;
  projectDetails: string;
  targetTimeline: string;
  budgetRange: string;
  preferredChannel: string;
  contactHandle: string;
  attachmentName: string;
  attachmentSize: number;
  status: ReservationStatus;
  isArchived: boolean;
  archivedAt: string | null;
  adminNote: string;
  meetingUrl: string;
  createdAt: string;
};

export type ReservationAttachment = {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  contentBase64: string;
};

export type PublicScheduleQueueData = {
  rules: AvailabilityRule[];
  overrides: AvailabilityOverride[];
  bookedSlots: BookedSlot[];
  queue: PublicQueueItem[];
};

export type AdminReservationsPayload = {
  reservations: ClientReservation[];
  rules: AvailabilityRule[];
  overrides: AvailabilityOverride[];
};
