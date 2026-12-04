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

export type PortfolioData = {
  profile: ProfileData;
  projects: Project[];
};
