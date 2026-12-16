import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import bundledPortfolio from "../../data/portfolio.json";
import { projects as seedProjects } from "@/data/projects";
import { profile as seedProfile } from "@/data/profile";
import { getPortfolioKV } from "@/lib/cloudflare-bindings";
import type { Json } from "@/lib/database.types";
import {
  getSupabaseAdminClient,
  getSupabaseReadClient,
  getSupabaseTokenWriter,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type {
  NavigationLink,
  PortfolioData,
  ProfileData,
  Project,
  SiteSettings,
  SkillItem,
} from "@/lib/types";
import {
  clampInt,
  INPUT_LIMITS,
  sanitizeExternalUrl,
  sanitizeMediaUrl,
  sanitizeText,
} from "@/lib/validation";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "portfolio.json");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const KV_PORTFOLIO_KEY = "portfolio:v1";

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  brand: "KHEVCRAFT",
  siteTitle: "KHEVCRAFT — King Khevin L. Curso | Developer Portfolio & Resume",
  siteDescription:
    "Interactive 3D web developer portfolio and resume of King Khevin L. Curso, BSIT in Business Analytics student at Laguna University.",
  heroEyebrow: "Selected Projects",
  contactHeading: "Let's build something memorable.",
  copyrightYear: 2026,
};

export const DEFAULT_NAVIGATION: NavigationLink[] = [
  { label: "Work", href: "#work" },
  { label: "Resume", href: "#resume" },
  { label: "Reviews", href: "#reviews" },
  { label: "Contact", href: "#contact" },
];

export class StorageUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageUnavailableError";
  }
}

function getFallbackSeedData(): PortfolioData {
  return {
    profile: structuredClone(seedProfile),
    projects: seedProjects.map((p) => ({
      ...p,
      published: p.published ?? true,
    })),
    site: { ...DEFAULT_SITE_SETTINGS },
    navigation: DEFAULT_NAVIGATION.map((link) => ({ ...link })),
  };
}

function getBundledSeedData(): PortfolioData {
  return normalizePortfolioData(bundledPortfolio as Partial<PortfolioData>);
}

function sanitizeSlug(raw: string, fallback: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, INPUT_LIMITS.projectSlugMax)
    .replace(/-+$/g, "");
  return cleaned || fallback;
}

function sanitizeHexColor(raw: string, fallback = "#E8173A"): string {
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

function normalizePortfolioData(input: Partial<PortfolioData>): PortfolioData {
  const seed = getFallbackSeedData();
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
        .slice(0, INPUT_LIMITS.maxSkillsCount)
        .map((s) => ({
          name: sanitizeText(s.name, INPUT_LIMITS.skillNameMax),
          category: s.category,
        }))
        .filter((s) => s.name.length > 0)
    : seed.profile.skills;

  const profile: ProfileData = {
    brand:
      sanitizeText(inProfile.brand || seed.profile.brand, INPUT_LIMITS.brandMax) ||
      seed.profile.brand,
    name:
      sanitizeText(inProfile.name || seed.profile.name, INPUT_LIMITS.fullNameMax) ||
      seed.profile.name,
    shortName:
      sanitizeText(
        inProfile.shortName || seed.profile.shortName,
        INPUT_LIMITS.shortNameMax
      ) || seed.profile.shortName,
    age: clampInt(
      inProfile.age,
      INPUT_LIMITS.ageMin,
      INPUT_LIMITS.ageMax,
      seed.profile.age
    ),
    address:
      sanitizeText(
        inProfile.address || seed.profile.address,
        INPUT_LIMITS.addressMax
      ) || seed.profile.address,
    currentYear:
      sanitizeText(
        inProfile.currentYear || seed.profile.currentYear,
        INPUT_LIMITS.currentYearMax
      ) || seed.profile.currentYear,
    school:
      sanitizeText(inProfile.school || seed.profile.school, INPUT_LIMITS.schoolMax) ||
      seed.profile.school,
    program:
      sanitizeText(
        inProfile.program || seed.profile.program,
        INPUT_LIMITS.programMax
      ) || seed.profile.program,
    photo: sanitizeMediaUrl(
      inProfile.photo,
      seed.profile.photo,
      INPUT_LIMITS.mediaPathMax
    ),
    objective:
      sanitizeText(
        inProfile.objective || seed.profile.objective,
        INPUT_LIMITS.objectiveMax,
        { multiline: true }
      ) || seed.profile.objective,
    contact: {
      email: sanitizeText(
        inProfile.contact?.email ?? seed.profile.contact.email,
        INPUT_LIMITS.emailMax
      ),
      facebook: sanitizeText(
        inProfile.contact?.facebook ?? seed.profile.contact.facebook,
        INPUT_LIMITS.facebookNameMax
      ),
      facebookUrl: sanitizeExternalUrl(
        inProfile.contact?.facebookUrl ?? "",
        INPUT_LIMITS.urlMax
      ),
      phone: sanitizeText(
        inProfile.contact?.phone ?? seed.profile.contact.phone,
        INPUT_LIMITS.phoneMax
      ),
      githubUrl: sanitizeExternalUrl(
        inProfile.contact?.githubUrl ?? "",
        INPUT_LIMITS.urlMax
      ),
      linkedinUrl: sanitizeExternalUrl(
        inProfile.contact?.linkedinUrl ?? "",
        INPUT_LIMITS.urlMax
      ),
    },
    skills,
  };

  const usedSlugs = new Set<string>();
  const rawProjects =
    Array.isArray(input.projects) && input.projects.length > 0
      ? input.projects.slice(0, INPUT_LIMITS.maxProjectsCount)
      : seed.projects;

  const projects: Project[] = rawProjects.map((p, idx) => {
    const baseSlug = sanitizeSlug(
      String(p.slug || p.title || `project-${idx + 1}`),
      `project-${idx + 1}`
    );
    let slug = baseSlug;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${baseSlug.slice(0, INPUT_LIMITS.projectSlugMax - 4)}-${suffix++}`;
    }
    usedSlugs.add(slug);

    const cover = sanitizeMediaUrl(
      p.cover,
      "/api/uploads/nova-bank-cover.svg",
      INPUT_LIMITS.mediaPathMax
    );
    const gallery = Array.isArray(p.gallery)
      ? p.gallery
          .map((g) => sanitizeMediaUrl(g, "", INPUT_LIMITS.mediaPathMax))
          .filter(Boolean)
          .slice(0, INPUT_LIMITS.maxProjectGalleryCount)
      : [];

    const stack = Array.isArray(p.stack)
      ? p.stack
          .map((s) => sanitizeText(s, INPUT_LIMITS.projectTechMax))
          .filter(Boolean)
          .slice(0, INPUT_LIMITS.maxProjectTechCount)
      : [];

    const liveUrl = sanitizeExternalUrl(p.liveUrl ?? "", INPUT_LIMITS.urlMax);
    const repoUrl = sanitizeExternalUrl(p.repoUrl ?? "", INPUT_LIMITS.urlMax);

    return {
      slug,
      title:
        sanitizeText(
          p.title || `PROJECT ${idx + 1}`,
          INPUT_LIMITS.projectTitleMax
        ) || `PROJECT ${idx + 1}`,
      tagline: sanitizeText(p.tagline || "", INPUT_LIMITS.projectTaglineMax),
      description: sanitizeText(
        p.description || "",
        INPUT_LIMITS.projectDescriptionMax,
        { multiline: true }
      ),
      role:
        sanitizeText(p.role || "Developer", INPUT_LIMITS.projectRoleMax) ||
        "Developer",
      year: clampInt(
        p.year,
        INPUT_LIMITS.projectYearMin,
        INPUT_LIMITS.projectYearMax,
        2026
      ),
      stack,
      cover,
      gallery: gallery.length > 0 ? gallery : [cover],
      accent: sanitizeHexColor(String(p.accent || "#E8173A")),
      liveUrl: liveUrl || undefined,
      repoUrl: repoUrl || undefined,
      published: p.published !== false,
    };
  });

  const inSite = input.site;
  const site: SiteSettings = {
    brand: String(inSite?.brand || profile.brand || DEFAULT_SITE_SETTINGS.brand).trim(),
    siteTitle: String(inSite?.siteTitle || DEFAULT_SITE_SETTINGS.siteTitle).trim(),
    siteDescription: String(
      inSite?.siteDescription || DEFAULT_SITE_SETTINGS.siteDescription
    ).trim(),
    heroEyebrow: String(
      inSite?.heroEyebrow || DEFAULT_SITE_SETTINGS.heroEyebrow
    ).trim(),
    contactHeading: String(
      inSite?.contactHeading || DEFAULT_SITE_SETTINGS.contactHeading
    ).trim(),
    copyrightYear: Number.isFinite(Number(inSite?.copyrightYear))
      ? Math.round(Number(inSite?.copyrightYear))
      : DEFAULT_SITE_SETTINGS.copyrightYear,
  };

  const navigation: NavigationLink[] =
    Array.isArray(input.navigation) && input.navigation.length > 0
      ? input.navigation
          .filter(
            (n): n is NavigationLink =>
              Boolean(n) &&
              typeof n.label === "string" &&
              n.label.trim().length > 0 &&
              typeof n.href === "string" &&
              n.href.trim().length > 0
          )
          .map((n) => ({
            label: n.label.trim(),
            href: n.href.trim(),
          }))
      : DEFAULT_NAVIGATION.map((link) => ({ ...link }));

  return { profile, projects, site, navigation };
}

async function readPortfolioFromSupabase(
  includeDrafts: boolean
): Promise<PortfolioData | null> {
  const supabaseAdmin = includeDrafts ? getSupabaseAdminClient() : null;
  const tokenWriter = includeDrafts && !supabaseAdmin ? getSupabaseTokenWriter() : null;
  const supabase = supabaseAdmin ?? getSupabaseReadClient();

  if (!supabase) return null;

  try {
    const projectsQuery = supabase
      .from("projects")
      .select(
        "id, slug, title, tagline, description, role, year, accent_color, cover_url, live_url, repo_url, published, sort_order"
      )
      .order("sort_order", { ascending: true });

    if (!includeDrafts) {
      projectsQuery.eq("published", true);
    }

    const [
      siteRes,
      navRes,
      profileRes,
      contactRes,
      skillsRes,
      projectsRes,
      stackRes,
      galleryRes,
      adminProjectsRes,
    ] = await Promise.all([
      supabase
        .from("site_settings")
        .select(
          "brand, site_title, site_description, hero_eyebrow, contact_heading, copyright_year"
        )
        .eq("slug", "default")
        .maybeSingle(),
      supabase
        .from("navigation_links")
        .select("label, href, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("profiles")
        .select(
          "id, brand, full_name, short_name, age, address, current_year, school, program, objective, photo_url"
        )
        .eq("slug", "owner")
        .maybeSingle(),
      supabase
        .from("contact_info")
        .select(
          "profile_id, email, phone, facebook_name, facebook_url, github_url, linkedin_url"
        )
        .limit(1)
        .maybeSingle(),
      supabase
        .from("skills")
        .select("profile_id, name, category, sort_order")
        .order("sort_order", { ascending: true }),
      projectsQuery,
      supabase
        .from("project_tech_stack")
        .select("project_id, technology, sort_order")
        .order("sort_order", { ascending: true }),
      supabase
        .from("project_gallery")
        .select("project_id, image_url, sort_order")
        .order("sort_order", { ascending: true }),
      tokenWriter
        ? tokenWriter.client.rpc("admin_get_projects", {
            p_token: tokenWriter.token,
          })
        : Promise.resolve({ data: null, error: null }),
    ]);

    const firstError =
      siteRes.error ||
      navRes.error ||
      profileRes.error ||
      contactRes.error ||
      skillsRes.error ||
      projectsRes.error ||
      stackRes.error ||
      galleryRes.error ||
      adminProjectsRes.error;

    if (firstError) {
      throw firstError;
    }

    const profileRow = profileRes.data;
    const adminProjects = Array.isArray(adminProjectsRes.data)
      ? (adminProjectsRes.data as unknown as Project[])
      : null;
    const projectRows = projectsRes.data ?? [];

    if (!profileRow || (adminProjects ? adminProjects.length === 0 : projectRows.length === 0)) {
      return null;
    }

    const contactRow = contactRes.data;
    const skillRows = (skillsRes.data ?? []).filter(
      (s) => s.profile_id === profileRow.id
    );

    const stackByProject = new Map<number, string[]>();
    for (const row of stackRes.data ?? []) {
      const list = stackByProject.get(row.project_id) ?? [];
      list.push(row.technology);
      stackByProject.set(row.project_id, list);
    }

    const galleryByProject = new Map<number, string[]>();
    for (const row of galleryRes.data ?? []) {
      const list = galleryByProject.get(row.project_id) ?? [];
      list.push(row.image_url);
      galleryByProject.set(row.project_id, list);
    }

    const profile: ProfileData = {
      brand: profileRow.brand,
      name: profileRow.full_name,
      shortName: profileRow.short_name,
      age: profileRow.age,
      address: profileRow.address,
      currentYear: profileRow.current_year,
      school: profileRow.school,
      program: profileRow.program,
      photo: profileRow.photo_url,
      objective: profileRow.objective,
      contact: {
        email: contactRow?.email ?? "",
        phone: contactRow?.phone ?? "",
        facebook: contactRow?.facebook_name ?? "",
        facebookUrl: contactRow?.facebook_url ?? "",
        githubUrl: contactRow?.github_url ?? "",
        linkedinUrl: contactRow?.linkedin_url ?? "",
      },
      skills: skillRows.map((s) => ({
        name: s.name,
        category: s.category as SkillItem["category"],
      })),
    };

    const projects: Project[] =
      adminProjects ??
      projectRows.map((row) => ({
        slug: row.slug,
        title: row.title,
        tagline: row.tagline,
        description: row.description,
        role: row.role,
        year: row.year,
        stack: stackByProject.get(row.id) ?? [],
        cover: row.cover_url,
        gallery: galleryByProject.get(row.id) ?? [row.cover_url],
        accent: row.accent_color,
        liveUrl: row.live_url || undefined,
        repoUrl: row.repo_url || undefined,
        published: row.published,
      }));

    const site: SiteSettings | undefined = siteRes.data
      ? {
          brand: siteRes.data.brand,
          siteTitle: siteRes.data.site_title,
          siteDescription: siteRes.data.site_description,
          heroEyebrow: siteRes.data.hero_eyebrow,
          contactHeading: siteRes.data.contact_heading,
          copyrightYear: siteRes.data.copyright_year,
        }
      : undefined;

    const navigation: NavigationLink[] | undefined =
      navRes.data && navRes.data.length > 0
        ? navRes.data.map((n) => ({ label: n.label, href: n.href }))
        : undefined;

    return normalizePortfolioData({ profile, projects, site, navigation });
  } catch (err) {
    console.error(
      JSON.stringify({
        message: "Failed to read portfolio data from Supabase",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return null;
  }
}

const SITE_CACHE_TTL_MS = 60_000;
const PUBLIC_PORTFOLIO_CACHE_TTL_MS = 30_000;
let cachedSiteSettings: { value: SiteSettings; expiresAt: number } | null = null;
let cachedOwnerIdentity: {
  value: { brand: string; name: string };
  expiresAt: number;
} | null = null;
let cachedPublicPortfolio: { value: PortfolioData; expiresAt: number } | null =
  null;

function clearSiteIdentityCache() {
  cachedSiteSettings = null;
  cachedOwnerIdentity = null;
  cachedPublicPortfolio = null;
}

export async function readOwnerIdentity(): Promise<{
  brand: string;
  name: string;
}> {
  const now = Date.now();
  if (cachedOwnerIdentity && cachedOwnerIdentity.expiresAt > now) {
    return cachedOwnerIdentity.value;
  }

  const supabase = getSupabaseReadClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("brand, full_name")
        .eq("slug", "owner")
        .maybeSingle();

      if (!error && data) {
        const value = {
          brand: data.brand || seedProfile.brand,
          name: data.full_name || seedProfile.name,
        };
        cachedOwnerIdentity = { value, expiresAt: now + SITE_CACHE_TTL_MS };
        return value;
      }
    } catch (err) {
      console.error(
        JSON.stringify({
          message: "Failed to read owner identity from Supabase",
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }

  const fallback = { brand: seedProfile.brand, name: seedProfile.name };
  cachedOwnerIdentity = { value: fallback, expiresAt: now + SITE_CACHE_TTL_MS };
  return fallback;
}

export async function readSiteSettings(): Promise<SiteSettings> {
  const now = Date.now();
  if (cachedSiteSettings && cachedSiteSettings.expiresAt > now) {
    return cachedSiteSettings.value;
  }

  const supabase = getSupabaseReadClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("site_settings")
        .select(
          "brand, site_title, site_description, hero_eyebrow, contact_heading, copyright_year"
        )
        .eq("slug", "default")
        .maybeSingle();

      if (!error && data) {
        const value: SiteSettings = {
          brand: data.brand,
          siteTitle: data.site_title,
          siteDescription: data.site_description,
          heroEyebrow: data.hero_eyebrow,
          contactHeading: data.contact_heading,
          copyrightYear: data.copyright_year,
        };
        cachedSiteSettings = { value, expiresAt: now + SITE_CACHE_TTL_MS };
        return value;
      }
    } catch (err) {
      console.error(
        JSON.stringify({
          message: "Failed to read site_settings from Supabase",
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }

  return { ...DEFAULT_SITE_SETTINGS };
}

export async function readPortfolioData(options?: {
  includeDrafts?: boolean;
}): Promise<PortfolioData> {
  const includeDrafts = options?.includeDrafts === true;
  const now = Date.now();

  if (
    !includeDrafts &&
    cachedPublicPortfolio &&
    cachedPublicPortfolio.expiresAt > now
  ) {
    return cachedPublicPortfolio.value;
  }

  const fromSupabase = await readPortfolioFromSupabase(includeDrafts);
  if (fromSupabase) {
    if (!includeDrafts) {
      cachedPublicPortfolio = {
        value: fromSupabase,
        expiresAt: now + PUBLIC_PORTFOLIO_CACHE_TTL_MS,
      };
    }
    return fromSupabase;
  }

  const kv = await getPortfolioKV();
  if (kv) {
    try {
      const raw = await kv.get(KV_PORTFOLIO_KEY, "text");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PortfolioData>;
        return normalizePortfolioData(parsed);
      }
    } catch (err) {
      console.error(
        JSON.stringify({
          message: "Failed to read portfolio data from PORTFOLIO_KV",
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }

  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PortfolioData>;
    return normalizePortfolioData(parsed);
  } catch {
    return getBundledSeedData();
  }
}

export async function getCachedPortfolioData(): Promise<PortfolioData> {
  return readPortfolioData();
}

export async function writePortfolioData(
  input: Partial<PortfolioData>
): Promise<PortfolioData> {
  clearSiteIdentityCache();
  const normalized = normalizePortfolioData(input);

  if (isSupabaseConfigured()) {
    const payload = {
      profile: normalized.profile,
      projects: normalized.projects,
    } as unknown as Json;

    const supabaseAdmin = getSupabaseAdminClient();
    const tokenWriter = getSupabaseTokenWriter();

    let error: { message: string } | null = null;
    if (supabaseAdmin) {
      ({ error } = await supabaseAdmin.rpc("replace_portfolio_data", {
        payload,
      }));
    } else if (tokenWriter) {
      ({ error } = await tokenWriter.client.rpc("admin_save_portfolio", {
        p_token: tokenWriter.token,
        payload,
      }));
    } else {
      throw new StorageUnavailableError(
        "Supabase write access requires SUPABASE_ADMIN_WRITE_TOKEN or SUPABASE_SECRET_KEY in your server environment variables."
      );
    }

    if (error) {
      throw new Error(`Supabase save failed: ${error.message}`);
    }

    try {
      revalidatePath("/");
      revalidatePath("/admin");
    } catch {
      // Ignore revalidation errors outside request cache context
    }

    const refreshed = await readPortfolioFromSupabase(true);
    return refreshed ?? normalized;
  }

  const serialized = JSON.stringify(
    { profile: normalized.profile, projects: normalized.projects },
    null,
    2
  );

  const kv = await getPortfolioKV();
  if (kv) {
    await kv.put(KV_PORTFOLIO_KEY, serialized);
    try {
      revalidatePath("/");
    } catch {
      // Ignore revalidation errors outside request cache context
    }
    return normalized;
  }

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${DATA_FILE}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, serialized, "utf8");
    await fs.rename(tmpPath, DATA_FILE);
  } catch {
    throw new StorageUnavailableError(
      "Persistent storage is not configured yet. Set SUPABASE_URL + SUPABASE_SECRET_KEY (or bind PORTFOLIO_KV on Cloudflare) to save /admin edits live."
    );
  }

  try {
    revalidatePath("/");
  } catch {
    // Ignore revalidation errors outside request cache context
  }

  return normalized;
}
