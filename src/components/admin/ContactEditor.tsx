"use client";

import type { ContactData } from "@/lib/types";
import { INPUT_LIMITS } from "@/lib/validation";
import {
  IconGithub,
  IconGlobe,
  IconLink,
  IconLinkedin,
  IconMail,
  IconPhone,
  IconShare,
  IconUser,
} from "./AdminIcons";

type ContactEditorProps = {
  contact: ContactData;
  onChange: (next: ContactData) => void;
};

export function ContactEditor({ contact, onChange }: ContactEditorProps) {
  const update = (patch: Partial<ContactData>) => {
    onChange({ ...contact, ...patch });
  };

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:p-6 space-y-5">
      <div className="flex items-center gap-2.5 border-b border-line pb-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg">
          <IconShare className="h-4 w-4" />
        </span>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-fg">
          Contact
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            <IconMail className="h-3.5 w-3.5" />
            <span>Email</span>
          </label>
          <input
            type="email"
            maxLength={INPUT_LIMITS.emailMax}
            value={contact.email}
            onChange={(e) =>
              update({ email: e.target.value.slice(0, INPUT_LIMITS.emailMax) })
            }
            placeholder="you@gmail.com"
            className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            <IconPhone className="h-3.5 w-3.5" />
            <span>Phone</span>
          </label>
          <input
            type="text"
            maxLength={INPUT_LIMITS.phoneMax}
            value={contact.phone}
            onChange={(e) =>
              update({ phone: e.target.value.slice(0, INPUT_LIMITS.phoneMax) })
            }
            placeholder="09061543611"
            className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-sm text-fg focus:border-fg/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            <IconUser className="h-3.5 w-3.5" />
            <span>Facebook</span>
          </label>
          <input
            type="text"
            maxLength={INPUT_LIMITS.facebookNameMax}
            value={contact.facebook}
            onChange={(e) =>
              update({
                facebook: e.target.value.slice(0, INPUT_LIMITS.facebookNameMax),
              })
            }
            placeholder="Khevin Curso"
            className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-sm text-fg focus:border-fg/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            <IconLink className="h-3.5 w-3.5" />
            <span>Facebook URL</span>
          </label>
          <input
            type="url"
            maxLength={INPUT_LIMITS.urlMax}
            value={contact.facebookUrl}
            onChange={(e) =>
              update({
                facebookUrl: e.target.value.slice(0, INPUT_LIMITS.urlMax),
              })
            }
            placeholder="https://facebook.com/..."
            className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-xs text-fg placeholder:text-muted/50 focus:border-fg/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="pt-4 border-t border-line/70 space-y-4">
        <div className="flex items-center gap-2">
          <IconGlobe className="h-3.5 w-3.5 text-muted" />
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
            Socials
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              <IconGithub className="h-3.5 w-3.5" />
              <span>GitHub</span>
            </label>
            <input
              type="url"
              maxLength={INPUT_LIMITS.urlMax}
              value={contact.githubUrl}
              onChange={(e) =>
                update({ githubUrl: e.target.value.slice(0, INPUT_LIMITS.urlMax) })
              }
              placeholder="https://github.com/username"
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-xs text-fg placeholder:text-muted/50 focus:border-fg/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              <IconLinkedin className="h-3.5 w-3.5" />
              <span>LinkedIn</span>
            </label>
            <input
              type="url"
              maxLength={INPUT_LIMITS.urlMax}
              value={contact.linkedinUrl}
              onChange={(e) =>
                update({
                  linkedinUrl: e.target.value.slice(0, INPUT_LIMITS.urlMax),
                })
              }
              placeholder="https://linkedin.com/in/username"
              className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-xs text-fg placeholder:text-muted/50 focus:border-fg/60 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
