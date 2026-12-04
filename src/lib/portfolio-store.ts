import "server-only";
import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { cacheLife, cacheTag, revalidatePath, revalidateTag } from "next/cache";
import { projects as seedProjects } from "@/data/projects";
import { profile as seedProfile } from "@/data/profile";
import type { PortfolioData, ProfileData, Project, SkillItem } from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "portfolio.json");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

function getSeedData(): PortfolioData {
  return {
    profile: structuredClone(seedProfile),
    projects: seedProjects.map((p) => ({
      ...p,
      published: p.published ?? true,
    })),
  };
}

function sanitizeSlug(raw: string, fallback: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

function sanitizeHexColor(raw: string, fallback = "#E8173A"): string {
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

function normalizePortfolioData(input: Partial<PortfolioData>): PortfolioData {
  const seed = getSeedData();
  const inProfile = input.profile ?? seed.profile;

  const skills: SkillItem[] = Array.isArray(inProfile.skills)
    ? inProfile.skills
        .filter(
          (s): s is SkillItem =>
            Boolean(s) &&
            typeof s.name === "string" &&
            s.name.trim().length > 0 &&
            (s.category === "Front-End" || s.category === "Back-End & Database")
        )
        .map((s) => ({
          name: s.name.trim(),
          category: s.category,
        }))
    : seed.profile.skills;

  const profile: ProfileData = {
    brand: String(inProfile.brand || seed.profile.brand).trim(),
    name: String(inProfile.name || seed.profile.name).trim(),
    shortName: String(inProfile.shortName || seed.profile.shortName).trim(),
    age: Number.isFinite(Number(inProfile.age))
      ? Math.max(1, Math.min(120, Math.round(Number(inProfile.age))))
      : seed.profile.age,
    address: String(inProfile.address || seed.profile.address).trim(),
    currentYear: String(inProfile.currentYear || seed.profile.currentYear).trim(),
    school: String(inProfile.school || seed.profile.school).trim(),
    program: String(inProfile.program || seed.profile.program).trim(),
    photo: String(inProfile.photo || seed.profile.photo).trim(),
    objective: String(inProfile.objective || seed.profile.objective).trim(),
    contact: {
      email: String(inProfile.contact?.email ?? seed.profile.contact.email).trim(),
      facebook: String(
        inProfile.contact?.facebook ?? seed.profile.contact.facebook
      ).trim(),
      facebookUrl: String(inProfile.contact?.facebookUrl ?? "").trim(),
      phone: String(inProfile.contact?.phone ?? seed.profile.contact.phone).trim(),
      githubUrl: String(inProfile.contact?.githubUrl ?? "").trim(),
      linkedinUrl: String(inProfile.contact?.linkedinUrl ?? "").trim(),
    },
    skills,
  };

  const usedSlugs = new Set<string>();
  const rawProjects =
    Array.isArray(input.projects) && input.projects.length > 0
      ? input.projects
      : seed.projects;

  const projects: Project[] = rawProjects.map((p, idx) => {
    const baseSlug = sanitizeSlug(
      String(p.slug || p.title || `project-${idx + 1}`),
      `project-${idx + 1}`
    );
    let slug = baseSlug;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }
    usedSlugs.add(slug);

    const cover =
      String(p.cover || "").trim() || "/projects/nova-bank/cover.svg";
    const gallery = Array.isArray(p.gallery)
      ? p.gallery.map((g) => String(g).trim()).filter(Boolean)
      : [];

    const stack = Array.isArray(p.stack)
      ? p.stack.map((s) => String(s).trim()).filter(Boolean)
      : [];

    return {
      slug,
      title: String(p.title || `PROJECT ${idx + 1}`).trim(),
      tagline: String(p.tagline || "").trim(),
      description: String(p.description || "").trim(),
      role: String(p.role || "Developer").trim(),
      year: Number.isFinite(Number(p.year))
        ? Math.round(Number(p.year))
        : 2026,
      stack,
      cover,
      gallery: gallery.length > 0 ? gallery : [cover],
      accent: sanitizeHexColor(String(p.accent || "#E8173A")),
      liveUrl: String(p.liveUrl ?? "").trim() || undefined,
      repoUrl: String(p.repoUrl ?? "").trim() || undefined,
      published: p.published !== false,
    };
  });

  return { profile, projects };
}

export async function readPortfolioData(): Promise<PortfolioData> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PortfolioData>;
    return normalizePortfolioData(parsed);
  } catch {
    const seeded = getSeedData();
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(DATA_FILE, JSON.stringify(seeded, null, 2), "utf8");
    } catch {
      // Read-only filesystem fallback (e.g. serverless without external DB)
    }
    return seeded;
  }
}

export async function getCachedPortfolioData(): Promise<PortfolioData> {
  "use cache";
  cacheTag("portfolio");
  cacheLife("hours");
  return readPortfolioData();
}

export async function writePortfolioData(
  input: Partial<PortfolioData>
): Promise<PortfolioData> {
  const normalized = normalizePortfolioData(input);
  await fs.mkdir(DATA_DIR, { recursive: true });

  const tmpPath = `${DATA_FILE}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(normalized, null, 2), "utf8");
  await fs.rename(tmpPath, DATA_FILE);

  revalidateTag("portfolio", { expire: 0 });
  revalidatePath("/");

  return normalized;
}
