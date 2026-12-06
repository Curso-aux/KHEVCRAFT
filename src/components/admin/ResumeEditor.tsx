"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import type { ProfileData, SkillCategory } from "@/lib/types";
import { TechIcon } from "@/components/ui/TechIcon";
import { INPUT_LIMITS } from "@/lib/validation";

type ResumeEditorProps = {
  profile: ProfileData;
  onChange: (next: ProfileData) => void;
  onUploadFile: (file: File) => Promise<string | null>;
};

export function ResumeEditor({
  profile,
  onChange,
  onUploadFile,
}: ResumeEditorProps) {
  const [skillName, setSkillName] = useState("");
  const [skillCategory, setSkillCategory] =
    useState<SkillCategory>("Front-End");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);

  const update = (patch: Partial<ProfileData>) => {
    onChange({ ...profile, ...patch });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const url = await onUploadFile(file);
      if (url) update({ photo: url });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = skillName.trim().slice(0, INPUT_LIMITS.skillNameMax);
    if (!trimmed || profile.skills.length >= INPUT_LIMITS.maxSkillsCount) return;
    if (
      profile.skills.some(
        (s) =>
          s.name.toLowerCase() === trimmed.toLowerCase() &&
          s.category === skillCategory
      )
    ) {
      setSkillName("");
      return;
    }
    update({
      skills: [...profile.skills, { name: trimmed, category: skillCategory }],
    });
    setSkillName("");
  };

  const removeSkill = (index: number) => {
    update({
      skills: profile.skills.filter((_, i) => i !== index),
    });
  };

  const categories: SkillCategory[] = ["Front-End", "Back-End & Database"];

  return (
    <div className="grid gap-4 sm:gap-5 md:grid-cols-[260px_1fr] items-start">
      {/* Left: Portrait Card */}
      <div className="w-full max-w-xs mx-auto md:max-w-none md:mx-0 rounded-2xl border border-line bg-surface p-4 space-y-3.5">
        <p className="font-mono text-[11px] uppercase tracking-widest text-muted">
          Profile Portrait
        </p>

        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl border border-line bg-bg">
          <Image
            src={profile.photo}
            alt={profile.name}
            fill
            unoptimized
            sizes="300px"
            className="object-cover object-[44%_26%] scale-[1.06]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent"
          />
        </div>

        <button
          type="button"
          disabled={uploadingPhoto}
          onClick={() => photoInputRef.current?.click()}
          className="w-full rounded-full border border-line bg-surface-2 px-4 py-2 font-mono text-xs uppercase tracking-wider text-fg hover:border-fg disabled:opacity-50"
        >
          {uploadingPhoto ? "Uploading..." : "Upload New Photo"}
        </button>
        <input
          ref={photoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handlePhotoUpload}
          className="hidden"
        />

        <div>
          <label className="block font-mono text-[10px] uppercase tracking-widest text-muted mb-1">
            Photo Path / URL
          </label>
          <input
            type="text"
            maxLength={INPUT_LIMITS.mediaPathMax}
            value={profile.photo}
            onChange={(e) =>
              update({ photo: e.target.value.slice(0, INPUT_LIMITS.mediaPathMax) })
            }
            className="w-full rounded-xl border border-line bg-input px-3 py-2 font-mono text-xs text-fg focus:border-fg/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Right: Profile Fields & Skills */}
      <div className="space-y-4 sm:space-y-5 min-w-0">
        <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:p-6 space-y-4">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
            Personal &amp; Academic Details
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
                Brand Name (Navbar &amp; Intro)
              </label>
              <input
                type="text"
                maxLength={INPUT_LIMITS.brandMax}
                value={profile.brand}
                onChange={(e) =>
                  update({
                    brand: e.target.value.slice(0, INPUT_LIMITS.brandMax),
                  })
                }
                className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                maxLength={INPUT_LIMITS.fullNameMax}
                value={profile.name}
                onChange={(e) =>
                  update({
                    name: e.target.value.slice(0, INPUT_LIMITS.fullNameMax),
                  })
                }
                className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
                Age
              </label>
              <input
                type="number"
                min={INPUT_LIMITS.ageMin}
                max={INPUT_LIMITS.ageMax}
                value={profile.age}
                onChange={(e) => update({ age: Number(e.target.value) || 20 })}
                className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-sm text-fg focus:border-fg/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
                Address
              </label>
              <input
                type="text"
                maxLength={INPUT_LIMITS.addressMax}
                value={profile.address}
                onChange={(e) =>
                  update({
                    address: e.target.value.slice(0, INPUT_LIMITS.addressMax),
                  })
                }
                className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
                Current Year
              </label>
              <input
                type="text"
                maxLength={INPUT_LIMITS.currentYearMax}
                value={profile.currentYear}
                onChange={(e) =>
                  update({
                    currentYear: e.target.value.slice(
                      0,
                      INPUT_LIMITS.currentYearMax
                    ),
                  })
                }
                className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
                Studying At
              </label>
              <input
                type="text"
                maxLength={INPUT_LIMITS.schoolMax}
                value={profile.school}
                onChange={(e) =>
                  update({
                    school: e.target.value.slice(0, INPUT_LIMITS.schoolMax),
                  })
                }
                className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
              Current Program
            </label>
            <input
              type="text"
              maxLength={INPUT_LIMITS.programMax}
              value={profile.program}
              onChange={(e) =>
                update({
                  program: e.target.value.slice(0, INPUT_LIMITS.programMax),
                })
              }
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-mono text-[11px] uppercase tracking-widest text-muted">
                Objective / About Me
              </label>
              <span className="font-mono text-[10px] text-muted tabular-nums">
                {profile.objective.length} / {INPUT_LIMITS.objectiveMax}
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={INPUT_LIMITS.objectiveMax}
              value={profile.objective}
              onChange={(e) =>
                update({
                  objective: e.target.value.slice(0, INPUT_LIMITS.objectiveMax),
                })
              }
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg leading-relaxed focus:border-fg/60 focus:outline-none"
            />
          </div>
        </div>

        {/* Skills Manager */}
        <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:p-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
            Programming Languages &amp; Technologies ({profile.skills.length} /{" "}
            {INPUT_LIMITS.maxSkillsCount})
          </p>

          <form
            onSubmit={handleAddSkill}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              maxLength={INPUT_LIMITS.skillNameMax}
              value={skillName}
              onChange={(e) =>
                setSkillName(e.target.value.slice(0, INPUT_LIMITS.skillNameMax))
              }
              placeholder="Add skill (e.g. Next.js, Flutter, PostgreSQL)"
              className="flex-1 rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg placeholder:text-muted/60 focus:border-fg/60 focus:outline-none"
            />
            <select
              value={skillCategory}
              onChange={(e) => setSkillCategory(e.target.value as SkillCategory)}
              className="rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-xs text-fg focus:border-fg/60 focus:outline-none"
            >
              <option value="Front-End">Front-End</option>
              <option value="Back-End & Database">Back-End &amp; Database</option>
            </select>
            <button
              type="submit"
              className="rounded-xl bg-accent px-5 py-2.5 font-mono text-xs uppercase tracking-wider text-white hover:opacity-90"
            >
              + Add Skill
            </button>
          </form>

          <div className="space-y-4">
            {categories.map((cat) => {
              const items = profile.skills
                .map((skill, index) => ({ skill, index }))
                .filter(({ skill }) => skill.category === cat);

              return (
                <div key={cat}>
                  <p className="font-mono text-[11px] uppercase tracking-widest text-muted mb-2">
                    {cat} ({items.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {items.map(({ skill, index }) => (
                      <span
                        key={`${skill.name}-${index}`}
                        className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3 py-1.5 font-mono text-xs text-fg"
                      >
                        <TechIcon
                          name={skill.name}
                          category={skill.category}
                          className="h-3.5 w-3.5 shrink-0"
                        />
                        <span>{skill.name}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${skill.name}`}
                          onClick={() => removeSkill(index)}
                          className="text-muted hover:text-red-500"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
