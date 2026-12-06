"use client";

import type { ContactData } from "@/lib/types";
import { INPUT_LIMITS } from "@/lib/validation";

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
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted mb-1">
          Public Contact Cards
        </p>
        <p className="text-sm text-muted">
          These details appear in the Contact section at the bottom of your
          portfolio.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
            Email Address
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
          <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
            Phone Number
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
          <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
            Facebook Display Name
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
          <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
            Facebook Profile URL (Optional)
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
            placeholder="https://facebook.com/yourprofile"
            className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 font-mono text-xs text-fg placeholder:text-muted/50 focus:border-fg/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="pt-4 border-t border-line/70 space-y-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted mb-1">
            Optional Developer Socials
          </p>
          <p className="text-xs text-muted">
            Leave blank to hide. Adding links displays clean GitHub / LinkedIn
            pills in your Contact section.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
              GitHub URL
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
            <label className="block font-mono text-[11px] uppercase tracking-widest text-muted mb-1.5">
              LinkedIn URL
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
