"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import type { Project } from "@/lib/types";
import { TechIcon } from "@/components/ui/TechIcon";
import { INPUT_LIMITS } from "@/lib/validation";
import {
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconCode,
  IconEdit,
  IconEye,
  IconEyeOff,
  IconGithub,
  IconGlobe,
  IconImage,
  IconLayers,
  IconLink,
  IconMessage,
  IconPlus,
  IconSliders,
  IconTag,
  IconTrash,
  IconUpload,
  IconUser,
  IconX,
} from "./AdminIcons";

type ProjectsEditorProps = {
  projects: Project[];
  onChange: (next: Project[]) => void;
  onUploadFile: (file: File) => Promise<string | null>;
};

export function ProjectsEditor({
  projects,
  onChange,
  onUploadFile,
}: ProjectsEditorProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [newTech, setNewTech] = useState("");
  const [newGalleryUrl, setNewGalleryUrl] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingLiveUrlByIdx, setEditingLiveUrlByIdx] = useState<
    Record<number, boolean>
  >({});

  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const liveUrlInputRef = useRef<HTMLInputElement>(null);
  const stashedLiveUrlRef = useRef<Record<number, string>>({});

  const safeIdx = Math.min(selectedIndex, Math.max(0, projects.length - 1));
  const current = projects[safeIdx];

  const hasValidLiveUrl = Boolean(
    current?.liveUrl &&
      current.liveUrl.trim() !== "" &&
      current.liveUrl.trim() !== "#"
  );
  const isLocalOnly = !hasValidLiveUrl && !editingLiveUrlByIdx[safeIdx];

  const handleToggleLocalOnly = (checked: boolean) => {
    if (checked) {
      if (hasValidLiveUrl && current?.liveUrl) {
        stashedLiveUrlRef.current[safeIdx] = current.liveUrl;
      }
      setEditingLiveUrlByIdx((prev) => ({ ...prev, [safeIdx]: false }));
      updateCurrent({ liveUrl: "" });
    } else {
      const restored = stashedLiveUrlRef.current[safeIdx] ?? "";
      setEditingLiveUrlByIdx((prev) => ({ ...prev, [safeIdx]: true }));
      if (restored) {
        updateCurrent({ liveUrl: restored });
      }
      setTimeout(() => liveUrlInputRef.current?.focus(), 20);
    }
  };

  const updateCurrent = (patch: Partial<Project>) => {
    const next = projects.map((p, idx) =>
      idx === safeIdx ? { ...p, ...patch } : p
    );
    onChange(next);
  };

  const addProject = () => {
    if (projects.length >= INPUT_LIMITS.maxProjectsCount) return;
    const n = projects.length + 1;
    const created: Project = {
      slug: `new-project-${n}`,
      title: `NEW PROJECT ${n}`,
      tagline: "Short one-line summary describing this project.",
      description:
        "Add a detailed overview of the problem, architecture, and results for this project.",
      role: "Full-stack Developer",
      year: 2026,
      stack: ["Next.js", "TypeScript", "Tailwind"],
      cover: "/api/uploads/nova-bank-cover.svg",
      gallery: ["/api/uploads/nova-bank-01.svg"],
      accent: "#E8173A",
      liveUrl: "",
      repoUrl: "",
      published: true,
    };
    const next = [...projects, created];
    onChange(next);
    setSelectedIndex(next.length - 1);
    setConfirmDelete(false);
  };

  const moveProject = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= projects.length) return;
    const next = [...projects];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    onChange(next);
    if (selectedIndex === idx) setSelectedIndex(targetIdx);
    else if (selectedIndex === targetIdx) setSelectedIndex(idx);
  };

  const deleteCurrent = () => {
    if (projects.length <= 1) return;
    const next = projects.filter((_, idx) => idx !== safeIdx);
    onChange(next);
    setSelectedIndex(Math.max(0, safeIdx - 1));
    setConfirmDelete(false);
  };

  const handleAddTech = () => {
    const trimmed = newTech.trim().slice(0, INPUT_LIMITS.projectTechMax);
    if (!trimmed || !current) return;
    if (current.stack.length >= INPUT_LIMITS.maxProjectTechCount) return;
    if (current.stack.includes(trimmed)) {
      setNewTech("");
      return;
    }
    updateCurrent({ stack: [...current.stack, trimmed] });
    setNewTech("");
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingCover(true);
    try {
      const url = await onUploadFile(file);
      if (url) updateCurrent({ cover: url });
    } finally {
      setUploadingCover(false);
    }
  };

  const handleGalleryUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0 || !current) return;
    setUploadingGallery(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const url = await onUploadFile(file);
        if (url) uploaded.push(url);
      }
      if (uploaded.length > 0) {
        updateCurrent({ gallery: [...current.gallery, ...uploaded] });
      }
    } finally {
      setUploadingGallery(false);
    }
  };

  if (!current) return null;

  return (
    <div className="grid gap-4 sm:gap-5 md:grid-cols-[260px_1fr] items-start">
      {/* Left Column: Project Selector & Reorder */}
      <div className="rounded-2xl border border-line bg-surface p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-line/70">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-muted">
            <IconLayers className="h-3.5 w-3.5" />
            <span>Projects ({projects.length})</span>
          </span>
          <button
            type="button"
            onClick={addProject}
            title="Add project"
            aria-label="Add project"
            className="inline-flex h-7 items-center gap-1 rounded-full border border-line bg-input px-2.5 font-mono text-[10px] uppercase tracking-wider text-fg transition-colors hover:border-fg"
          >
            <IconPlus className="h-3 w-3" />
            <span>New</span>
          </button>
        </div>

        <div className="flex md:flex-col gap-2 overflow-x-auto md:overflow-visible pb-1 md:pb-0 no-scrollbar">
          {projects.map((p, idx) => {
            const isSelected = idx === safeIdx;
            const isDraft = p.published === false;
            return (
              <div
                key={`${p.slug}-${idx}`}
                className={`flex items-center gap-2 rounded-xl border p-2.5 min-w-[200px] md:min-w-0 shrink-0 md:shrink transition-colors ${
                  isSelected
                    ? "border-fg/40 bg-surface-2"
                    : "border-line/70 bg-input/70 hover:border-line-strong"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIndex(idx);
                    setConfirmDelete(false);
                  }}
                  className="flex flex-1 items-center gap-2.5 text-left min-w-0"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: p.accent }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-fg">
                      {p.title || "Untitled"}
                    </p>
                    <p className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                      <span>
                        {String(idx + 1).padStart(2, "0")} · {p.year}
                      </span>
                      {isDraft && <IconEyeOff className="h-3 w-3 text-amber-500" />}
                    </p>
                  </div>
                </button>

                <div className="flex flex-col gap-0.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Move ${p.title} up`}
                    disabled={idx === 0}
                    onClick={() => moveProject(idx, -1)}
                    className="flex h-5 w-6 items-center justify-center rounded border border-line text-muted hover:border-fg hover:text-fg disabled:opacity-30"
                  >
                    <IconChevronUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${p.title} down`}
                    disabled={idx === projects.length - 1}
                    onClick={() => moveProject(idx, 1)}
                    className="flex h-5 w-6 items-center justify-center rounded border border-line text-muted hover:border-fg hover:text-fg disabled:opacity-30"
                  >
                    <IconChevronDown className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Column: Active Project Editor */}
      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:p-6 space-y-5 min-w-0">
        {/* Mini Laptop Bezel Live Preview */}
        <div className="rounded-2xl border border-line bg-input p-4 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              background: `radial-gradient(circle at 50% 45%, ${current.accent}, transparent 68%)`,
            }}
          />
          <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6">
            <div className="w-full max-w-[300px] shrink-0">
              <div className="rounded-t-xl border-[5px] border-[#242429] bg-[#09090b] p-1 shadow-2xl">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[4px] bg-bg">
                  <Image
                    src={current.cover}
                    alt={`${current.title} cover preview`}
                    fill
                    unoptimized
                    sizes="300px"
                    className="object-cover"
                  />
                </div>
              </div>
              <div className="mx-auto h-2.5 w-full sm:w-[106%] sm:-ml-[3%] rounded-b-lg bg-gradient-to-b from-[#2b2b31] to-[#1a1a1e] border-t border-white/10" />
            </div>

            <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
              <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: current.accent }}
                />
                <span>16:10 Preview</span>
              </span>
              <h3 className="font-display text-4xl uppercase leading-none text-fg truncate">
                {current.title || "UNTITLED"}
              </h3>
              <p className="text-xs text-muted line-clamp-2">
                {current.tagline || "Short summary..."}
              </p>
            </div>
          </div>
        </div>

        {/* Core Metadata Grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              <IconTag className="h-3.5 w-3.5" />
              <span>Title</span>
            </label>
            <input
              type="text"
              maxLength={INPUT_LIMITS.projectTitleMax}
              value={current.title}
              onChange={(e) =>
                updateCurrent({
                  title: e.target.value.slice(0, INPUT_LIMITS.projectTitleMax),
                })
              }
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              <IconLink className="h-3.5 w-3.5" />
              <span>Slug</span>
            </label>
            <input
              type="text"
              maxLength={INPUT_LIMITS.projectSlugMax}
              value={current.slug}
              onChange={(e) =>
                updateCurrent({
                  slug: e.target.value.slice(0, INPUT_LIMITS.projectSlugMax),
                })
              }
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-xs text-fg focus:border-fg/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              <IconUser className="h-3.5 w-3.5" />
              <span>Role</span>
            </label>
            <input
              type="text"
              maxLength={INPUT_LIMITS.projectRoleMax}
              value={current.role}
              onChange={(e) =>
                updateCurrent({
                  role: e.target.value.slice(0, INPUT_LIMITS.projectRoleMax),
                })
              }
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                <IconCalendar className="h-3.5 w-3.5" />
                <span>Year</span>
              </label>
              <input
                type="number"
                min={INPUT_LIMITS.projectYearMin}
                max={INPUT_LIMITS.projectYearMax}
                value={current.year}
                onChange={(e) =>
                  updateCurrent({ year: Number(e.target.value) || 2026 })
                }
                className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-sm text-fg focus:border-fg/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                <IconSliders className="h-3.5 w-3.5" />
                <span>Accent</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={
                    /^#[0-9a-fA-F]{6}$/.test(current.accent)
                      ? current.accent
                      : "#E8173A"
                  }
                  onChange={(e) =>
                    updateCurrent({ accent: e.target.value.toUpperCase() })
                  }
                  className="h-10 w-10 shrink-0 rounded-lg border border-line bg-input p-1 cursor-pointer"
                />
                <input
                  type="text"
                  maxLength={INPUT_LIMITS.accentColorMax}
                  value={current.accent}
                  onChange={(e) =>
                    updateCurrent({
                      accent: e.target.value.slice(0, INPUT_LIMITS.accentColorMax),
                    })
                  }
                  className="w-full rounded-xl border border-line bg-input px-2.5 py-2.5 font-mono text-xs text-fg focus:border-fg/60 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Visibility & Local-Only Compact Toggles */}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-input px-3.5 py-2.5 cursor-pointer">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-fg">
              {current.published !== false ? (
                <IconEye className="h-4 w-4 text-emerald-500" />
              ) : (
                <IconEyeOff className="h-4 w-4 text-amber-500" />
              )}
              <span>{current.published !== false ? "Published" : "Draft"}</span>
            </span>
            <input
              type="checkbox"
              checked={current.published !== false}
              onChange={(e) => updateCurrent({ published: e.target.checked })}
              className="h-4 w-4 accent-[#E8173A]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-input px-3.5 py-2.5 cursor-pointer">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-fg">
              <IconGlobe
                className={`h-4 w-4 ${isLocalOnly ? "text-muted" : "text-sky-500"}`}
              />
              <span>Local-only</span>
            </span>
            <input
              type="checkbox"
              checked={isLocalOnly}
              onChange={(e) => handleToggleLocalOnly(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[#E8173A]"
            />
          </label>
        </div>

        {/* Tagline & Description */}
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                <IconEdit className="h-3.5 w-3.5" />
                <span>Tagline</span>
              </label>
              <span className="font-mono text-[10px] text-muted tabular-nums">
                {current.tagline.length}/{INPUT_LIMITS.projectTaglineMax}
              </span>
            </div>
            <input
              type="text"
              maxLength={INPUT_LIMITS.projectTaglineMax}
              value={current.tagline}
              onChange={(e) =>
                updateCurrent({
                  tagline: e.target.value.slice(0, INPUT_LIMITS.projectTaglineMax),
                })
              }
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                <IconMessage className="h-3.5 w-3.5" />
                <span>Description</span>
              </label>
              <span className="font-mono text-[10px] text-muted tabular-nums">
                {current.description.length}/{INPUT_LIMITS.projectDescriptionMax}
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={INPUT_LIMITS.projectDescriptionMax}
              value={current.description}
              onChange={(e) =>
                updateCurrent({
                  description: e.target.value.slice(
                    0,
                    INPUT_LIMITS.projectDescriptionMax
                  ),
                })
              }
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg leading-relaxed focus:border-fg/60 focus:outline-none"
            />
          </div>
        </div>

        {/* Tech Stack Tags */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              <IconCode className="h-3.5 w-3.5" />
              <span>Tech Stack</span>
            </label>
            <span className="font-mono text-[10px] text-muted tabular-nums">
              {current.stack.length}/{INPUT_LIMITS.maxProjectTechCount}
            </span>
          </div>
          <div className="flex flex-wrap gap-2 mb-3">
            {current.stack.map((tech, i) => (
              <span
                key={`${tech}-${i}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1 font-mono text-xs text-fg"
              >
                <TechIcon name={tech} className="h-3.5 w-3.5 shrink-0" />
                <span>{tech}</span>
                <button
                  type="button"
                  aria-label={`Remove ${tech}`}
                  onClick={() =>
                    updateCurrent({
                      stack: current.stack.filter((_, idx) => idx !== i),
                    })
                  }
                  className="text-muted hover:text-red-400"
                >
                  <IconX className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={INPUT_LIMITS.projectTechMax}
              value={newTech}
              onChange={(e) =>
                setNewTech(e.target.value.slice(0, INPUT_LIMITS.projectTechMax))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddTech();
                }
              }}
              placeholder="Add tech (e.g. Supabase, React)"
              className="flex-1 min-w-0 rounded-xl border border-line bg-input px-3.5 py-2.5 sm:py-2 text-sm text-fg placeholder:text-muted/60 focus:border-fg/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddTech}
              disabled={current.stack.length >= INPUT_LIMITS.maxProjectTechCount}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-2 px-4 py-2.5 sm:py-2 font-mono text-xs uppercase tracking-wider text-fg hover:border-fg disabled:opacity-45 shrink-0"
            >
              <IconPlus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Links */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="project-live-url-input"
                className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted"
              >
                <IconGlobe className="h-3.5 w-3.5" />
                <span>Live URL</span>
              </label>
              {isLocalOnly && (
                <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-muted">
                  Local
                </span>
              )}
            </div>
            <input
              ref={liveUrlInputRef}
              id="project-live-url-input"
              type="url"
              maxLength={INPUT_LIMITS.urlMax}
              disabled={isLocalOnly}
              value={
                isLocalOnly
                  ? ""
                  : current.liveUrl === "#"
                    ? ""
                    : (current.liveUrl ?? "")
              }
              onChange={(e) =>
                updateCurrent({
                  liveUrl: e.target.value.slice(0, INPUT_LIMITS.urlMax),
                })
              }
              placeholder={isLocalOnly ? "Disabled (Local)" : "https://..."}
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-xs text-fg placeholder:text-muted/50 focus:border-fg/60 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          <div>
            <label
              htmlFor="project-repo-url-input"
              className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted"
            >
              <IconGithub className="h-3.5 w-3.5" />
              <span>Repo URL</span>
            </label>
            <input
              id="project-repo-url-input"
              type="url"
              maxLength={INPUT_LIMITS.urlMax}
              value={current.repoUrl === "#" ? "" : (current.repoUrl ?? "")}
              onChange={(e) =>
                updateCurrent({
                  repoUrl: e.target.value.slice(0, INPUT_LIMITS.urlMax),
                })
              }
              placeholder="https://github.com/..."
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-xs text-fg placeholder:text-muted/50 focus:border-fg/60 focus:outline-none"
            />
          </div>
        </div>

        {/* Cover Image Upload */}
        <div className="pt-2 border-t border-line/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              <IconImage className="h-3.5 w-3.5" />
              <span>Cover · 1440×900</span>
            </p>
            <button
              type="button"
              disabled={uploadingCover}
              onClick={() => coverInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg disabled:opacity-50"
            >
              <IconUpload className="h-3.5 w-3.5" />
              <span>{uploadingCover ? "Uploading..." : "Upload"}</span>
            </button>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={handleCoverUpload}
              className="hidden"
            />
          </div>
          <input
            type="text"
            maxLength={INPUT_LIMITS.mediaPathMax}
            value={current.cover}
            onChange={(e) =>
              updateCurrent({
                cover: e.target.value.slice(0, INPUT_LIMITS.mediaPathMax),
              })
            }
            placeholder="/api/uploads/..."
            className="w-full rounded-xl border border-line bg-input px-3.5 py-2 font-mono text-xs text-fg focus:border-fg/60 focus:outline-none"
          />
        </div>

        {/* Gallery Images */}
        <div className="pt-2 border-t border-line/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              <IconImage className="h-3.5 w-3.5" />
              <span>
                Gallery · {current.gallery.length}/
                {INPUT_LIMITS.maxProjectGalleryCount}
              </span>
            </p>
            <button
              type="button"
              disabled={
                uploadingGallery ||
                current.gallery.length >= INPUT_LIMITS.maxProjectGalleryCount
              }
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg disabled:opacity-50"
            >
              <IconUpload className="h-3.5 w-3.5" />
              <span>{uploadingGallery ? "Uploading..." : "Upload"}</span>
            </button>
            <input
              ref={galleryInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={handleGalleryUpload}
              className="hidden"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {current.gallery.map((src, idx) => (
              <div
                key={`${src}-${idx}`}
                className="group relative overflow-hidden rounded-xl border border-line bg-input"
              >
                <div className="relative aspect-[16/10] w-full">
                  <Image
                    src={src}
                    alt={`Gallery ${idx + 1}`}
                    fill
                    unoptimized
                    sizes="240px"
                    className="object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-1 border-t border-line/70 px-2.5 py-1.5">
                  <span className="font-mono text-[10px] text-muted">
                    #{idx + 1}
                  </span>
                  <button
                    type="button"
                    title="Remove image"
                    aria-label={`Remove gallery image ${idx + 1}`}
                    onClick={() =>
                      updateCurrent({
                        gallery: current.gallery.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-red-400 hover:text-red-300"
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={INPUT_LIMITS.mediaPathMax}
              value={newGalleryUrl}
              onChange={(e) =>
                setNewGalleryUrl(
                  e.target.value.slice(0, INPUT_LIMITS.mediaPathMax)
                )
              }
              placeholder="Paste image URL..."
              className="flex-1 min-w-0 rounded-xl border border-line bg-input px-3.5 py-2.5 sm:py-2 font-mono text-xs text-fg placeholder:text-muted/50 focus:border-fg/60 focus:outline-none"
            />
            <button
              type="button"
              disabled={
                current.gallery.length >= INPUT_LIMITS.maxProjectGalleryCount
              }
              onClick={() => {
                const url = newGalleryUrl
                  .trim()
                  .slice(0, INPUT_LIMITS.mediaPathMax);
                if (
                  !url ||
                  current.gallery.length >= INPUT_LIMITS.maxProjectGalleryCount
                ) {
                  return;
                }
                updateCurrent({ gallery: [...current.gallery, url] });
                setNewGalleryUrl("");
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-2 px-4 py-2.5 sm:py-2 font-mono text-xs uppercase tracking-wider text-fg hover:border-fg disabled:opacity-45 shrink-0"
            >
              <IconPlus className="h-3.5 w-3.5" />
              <span>URL</span>
            </button>
          </div>
        </div>

        {/* Danger Zone */}
        <div className="pt-4 border-t border-line/70 flex items-center justify-between gap-3">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
            {projects.length <= 1 ? "Min 1 project" : "Click Save to publish"}
          </span>

          {projects.length > 1 &&
            (confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title="Cancel"
                  aria-label="Cancel delete"
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:text-fg"
                >
                  <IconX className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={deleteCurrent}
                  className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3.5 py-1.5 font-mono text-[10px] uppercase text-white hover:bg-red-500"
                >
                  <IconCheck className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-red-500 hover:bg-red-500/10"
              >
                <IconTrash className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
