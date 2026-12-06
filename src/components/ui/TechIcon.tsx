"use client";

import type { SkillCategory } from "@/lib/types";

type TechIconProps = {
  name: string;
  category?: SkillCategory;
  className?: string;
};

function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

export function TechIcon({
  name,
  category,
  className = "h-4 w-4",
}: TechIconProps) {
  const key = normalizeKey(name);

  // React
  if (key === "react" || key === "react.js" || key === "reactjs" || key === "react native") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="2.1" fill="#61DAFB" />
        <ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="#61DAFB" strokeWidth="1.4" />
        <ellipse
          cx="12"
          cy="12"
          rx="9.5"
          ry="3.8"
          stroke="#61DAFB"
          strokeWidth="1.4"
          transform="rotate(60 12 12)"
        />
        <ellipse
          cx="12"
          cy="12"
          rx="9.5"
          ry="3.8"
          stroke="#61DAFB"
          strokeWidth="1.4"
          transform="rotate(120 12 12)"
        />
      </svg>
    );
  }

  // HTML / HTML5
  if (key === "html" || key === "html5") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M3.5 2.5h17l-1.55 17.2L12 21.8l-6.95-2.1L3.5 2.5Z" fill="#E34F26" />
        <path d="M12 4.1v16.1l5.55-1.65L18.8 4.1H12Z" fill="#EF652A" />
        <path
          d="M16.2 7.2H8.4l.22 2.45h7.36l-.58 6.4L12 17.1l-3.4-1.05-.22-2.6h2.15l.12 1.25 1.35.4 1.35-.4.18-2.05H6.65L6.1 5.1h10.3l-.2 2.1Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // CSS / CSS3
  if (key === "css" || key === "css3") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M3.5 2.5h17l-1.55 17.2L12 21.8l-6.95-2.1L3.5 2.5Z" fill="#1572B6" />
        <path d="M12 4.1v16.1l5.55-1.65L18.8 4.1H12Z" fill="#33A9DC" />
        <path
          d="M16.4 6.7H7.6l.22 2.1h6.35l-.2 2.15H8.05l.2 2.05h5.52l-.2 2.15L12 15.6l-1.6-.45-.12-1.2H8.15l.24 2.75L12 17.8l3.6-1.1.8-10Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // XML
  if (key === "xml") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="3.5" width="20" height="17" rx="3.5" fill="#F97316" fillOpacity="0.16" stroke="#F97316" strokeWidth="1.5" />
        <path d="M8.5 8.5 5.2 12l3.3 3.5" stroke="#F97316" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15.5 8.5 18.8 12l-3.3 3.5" stroke="#F97316" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m13.3 7.8-2.6 8.4" stroke="#FB923C" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }

  // JavaScript
  if (key === "javascript" || key === "js") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="19" height="19" rx="3.2" fill="#F7DF1E" />
        <path
          d="M10.8 11.2v5.4c0 1.45-.82 2.25-2.18 2.25-.92 0-1.56-.38-1.97-.98l1.2-.82c.22.34.48.55.83.55.44 0 .68-.26.68-.9v-5.5h1.44Zm4.85 7.65c-1.42 0-2.36-.66-2.82-1.58l1.2-.74c.32.54.76.96 1.54.96.65 0 1.07-.32 1.07-.77 0-.54-.43-.73-1.18-1.06l-.4-.17c-1.15-.49-1.92-1.1-1.92-2.4 0-1.2.92-2.11 2.35-2.11 1.02 0 1.76.36 2.29 1.29l-1.24.79c-.27-.49-.57-.68-1.05-.68-.48 0-.78.3-.78.68 0 .48.3.67 1.01.98l.4.17c1.36.58 2.13 1.18 2.13 2.52 0 1.44-1.13 2.12-2.6 2.12Z"
          fill="#1A1A1E"
        />
      </svg>
    );
  }

  // TypeScript
  if (key === "typescript" || key === "ts") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="19" height="19" rx="3.2" fill="#3178C6" />
        <path
          d="M6.2 12.6h2.25v6.1h1.5v-6.1h2.25v-1.3H6.2v1.3Zm9.7 6.25c-1.36 0-2.25-.57-2.73-1.4l1.16-.76c.32.49.77.88 1.5.88.62 0 1.02-.29 1.02-.72 0-.5-.39-.68-1.12-.99l-.4-.17c-1.12-.47-1.86-1.06-1.86-2.3 0-1.14.88-2.01 2.26-2.01.98 0 1.69.34 2.2 1.22l-1.18.76c-.26-.46-.55-.64-1.02-.64-.46 0-.75.29-.75.64 0 .46.29.64.96.93l.4.17c1.3.55 2.05 1.13 2.05 2.41 0 1.38-1.09 1.98-2.49 1.98Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // Dart
  if (key === "dart") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M6.2 6.2 13.8 2.8l7.4 7.4v7.5l-3.4 3.5H10L6.2 17.4V6.2Z" fill="#0175C2" />
        <path d="M6.2 6.2 13.8 2.8 18 7l-11.8 10.4V6.2Z" fill="#13B9FD" />
        <path d="M2.8 10.4 6.2 6.2v11.2l3.8 3.8H6.4L2.8 17.6v-7.2Z" fill="#02569B" />
        <path d="M10 21.2h7.8l3.4-3.5-3.4-3.4L10 21.2Z" fill="#40C4FF" />
      </svg>
    );
  }

  // Flutter
  if (key === "flutter") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M14.2 2.5 4.8 11.9l2.9 2.9L20 2.5h-5.8Z" fill="#47C5FB" />
        <path d="M14.2 11.2 9.1 16.3l2.9 2.9 8-8h-5.8Z" fill="#47C5FB" />
        <path d="M12 19.2 14.9 22h5.1l-5.1-5.1L12 19.2Z" fill="#00569E" />
        <path d="M9.1 16.3 12 13.4l2.9 2.9L12 19.2l-2.9-2.9Z" fill="#00B5F8" />
      </svg>
    );
  }

  // Python
  if (key === "python" || key === "py") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M11.9 2.5c-4.4 0-4.1 1.9-4.1 1.9v2h4.2v.6H6.1S3.2 6.7 3.2 11.2c0 4.5 2.5 4.3 2.5 4.3h1.5v-2.1s-.1-2.5 2.4-2.5h4.2s2.3 0 2.3-2.3V4.8s.4-2.3-4.2-2.3Zm-2.3 1.4a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6Z"
          fill="#3776AB"
        />
        <path
          d="M12.1 21.5c4.4 0 4.1-1.9 4.1-1.9v-2H12V17h5.9s2.9.3 2.9-4.2c0-4.5-2.5-4.3-2.5-4.3h-1.5v2.1s.1 2.5-2.4 2.5h-4.2s-2.3 0-2.3 2.3v3.8s-.4 2.3 4.2 2.3Zm2.3-1.4a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6Z"
          fill="#FFD43B"
        />
      </svg>
    );
  }

  // Java
  if (key === "java") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M10.4 3.2c1.4 1.2-1.4 2.5-.3 3.9M13.6 2.5c1.5 1.3-1.3 2.8-.2 4.3"
          stroke="#F89820"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M6.2 9.5h9.6v5.2a4.6 4.6 0 0 1-4.6 4.6h-.4a4.6 4.6 0 0 1-4.6-4.6V9.5Z"
          fill="#5382A1"
        />
        <path
          d="M15.8 10.7h1.5a2.1 2.1 0 0 1 0 4.2h-1.5"
          stroke="#5382A1"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M5 20.8c2.6.9 9.4.9 12.2 0" stroke="#E76F00" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  // C / C++ / C#
  if (key === "c" || key === "c++" || key === "cpp" || key === "c#" || key === "csharp") {
    const badge = key === "c++" || key === "cpp" ? "++" : key === "c#" || key === "csharp" ? "#" : "";
    const fill = key === "c#" || key === "csharp" ? "#68217A" : "#00599C";
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 2.2 20.5 7.1v9.8L12 21.8 3.5 16.9V7.1L12 2.2Z"
          fill={fill}
        />
        <path
          d="M14.7 9.4a3.6 3.6 0 1 0 0 5.2"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        {badge === "++" && (
          <path
            d="M16.2 12h2.2M17.3 10.9v2.2"
            stroke="#93C5FD"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        )}
        {badge === "#" && (
          <path
            d="M16.1 11.3h2.4M16.1 12.8h2.4M16.8 10.6l-.3 2.9M18 10.6l-.3 2.9"
            stroke="#E9D5FF"
            strokeWidth="1"
            strokeLinecap="round"
          />
        )}
      </svg>
    );
  }

  // Supabase
  if (key.includes("supabase")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M13.55 21.15c-.55.69-1.66.31-1.67-.58l-.17-10.97h7.74c1.4 0 2.18 1.61 1.31 2.71l-7.21 8.84Z"
          fill="#3ECF8E"
        />
        <path
          d="M10.45 2.85c.55-.69 1.66-.31 1.67.58l.17 10.97H4.55c-1.4 0-2.18-1.61-1.31-2.71l7.21-8.84Z"
          fill="#24B47E"
        />
      </svg>
    );
  }

  // Cloudflare
  if (key.includes("cloudflare")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M16.7 16.8H6.1a3.2 3.2 0 0 1-.4-6.37 4.9 4.9 0 0 1 9.45-1.15 3.6 3.6 0 0 1 1.55 7.52Z"
          fill="#F38020"
        />
        <path
          d="M18.3 16.8h1.5a2.1 2.1 0 0 0 .2-4.18 2.9 2.9 0 0 0-2.4-2.62 3.8 3.8 0 0 1 .7 6.8Z"
          fill="#FAAE40"
        />
      </svg>
    );
  }

  // Firebase
  if (key.includes("firebase")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M5.2 17.6 7.8 3.8c.1-.6.9-.8 1.2-.2l2.7 5.1-6.5 8.9Z" fill="#FFA000" />
        <path d="m18.8 17.6-1.8-11c-.1-.6-.8-.8-1.2-.4L5.2 17.6l6.3 3.6c.3.2.7.2 1 0l6.3-3.6Z" fill="#FFCA28" />
        <path d="M12.9 10.4 11.7 8.7 5.2 17.6l7.7-7.2Z" fill="#F57C00" />
      </svg>
    );
  }

  // Render
  if (key === "render") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M17.8 3.5a5.2 5.2 0 0 0-5.1 4.1 4.2 4.2 0 0 1-4.1 3.4H5.2v9.5h4.3v-3.8a3.2 3.2 0 0 1 3.2-3.2h5.1a5 5 0 0 0 0-10Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  // Cloud Database
  if (key.includes("cloud database") || key.includes("cloud db")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M17.5 14.2a3.3 3.3 0 0 0 .5-6.56 5.2 5.2 0 0 0-10.1-1.2 3.8 3.8 0 0 0 .4 7.56"
          stroke="#06B6D4"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <ellipse cx="12" cy="14.5" rx="4.5" ry="1.6" fill="#06B6D4" fillOpacity="0.25" stroke="#22D3EE" strokeWidth="1.4" />
        <path d="M7.5 14.5v5c0 .9 2 1.6 4.5 1.6s4.5-.7 4.5-1.6v-5" stroke="#22D3EE" strokeWidth="1.4" />
        <path d="M7.5 17c0 .9 2 1.6 4.5 1.6s4.5-.7 4.5-1.6" stroke="#22D3EE" strokeWidth="1.3" />
      </svg>
    );
  }

  // SQL / PostgreSQL / MySQL / SQLite
  if (
    key === "sql" ||
    key.includes("postgres") ||
    key.includes("mysql") ||
    key.includes("sqlite") ||
    key.includes("mariadb")
  ) {
    const accent = key.includes("mysql")
      ? "#00758F"
      : key.includes("postgres")
        ? "#336791"
        : "#3B82F6";
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <ellipse cx="12" cy="6" rx="7.2" ry="2.8" fill={accent} fillOpacity="0.24" stroke={accent} strokeWidth="1.6" />
        <path d="M4.8 6v12c0 1.55 3.22 2.8 7.2 2.8s7.2-1.25 7.2-2.8V6" stroke={accent} strokeWidth="1.6" />
        <path d="M4.8 12c0 1.55 3.22 2.8 7.2 2.8s7.2-1.25 7.2-2.8" stroke={accent} strokeWidth="1.5" />
      </svg>
    );
  }

  // MongoDB
  if (key.includes("mongo")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12.2 2.5C9.3 6.2 7.2 9.4 7.2 13.4c0 3.3 2.1 5.8 4.8 7l.2 1.1.3-1.1c2.7-1.2 4.8-3.7 4.8-7 0-4-2.1-7.2-5.1-10.9Z"
          fill="#47A248"
        />
        <path d="M12.2 6.8v13.8" stroke="#A7F3D0" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
    );
  }

  // Next.js
  if (key.includes("next")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.6" />
        <path d="M8.8 15.8V8.4l7.6 9.8M15.2 8.4v4.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Tailwind CSS
  if (key.includes("tailwind")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 6.5c-2.6 0-4.2 1.3-4.9 3.9 1-1.3 2.1-1.8 3.4-1.5.7.2 1.3.7 1.9 1.3 1 1 2.1 2.2 4.6 2.2 2.6 0 4.2-1.3 4.9-3.9-1 1.3-2.1 1.8-3.4 1.5-.7-.2-1.3-.7-1.9-1.3C15.6 7.7 14.5 6.5 12 6.5Zm-4.9 5.9c-2.6 0-4.2 1.3-4.9 3.9 1-1.3 2.1-1.8 3.4-1.5.7.2 1.3.7 1.9 1.3 1 1 2.1 2.2 4.6 2.2 2.6 0 4.2-1.3 4.9-3.9-1 1.3-2.1 1.8-3.4 1.5-.7-.2-1.3-.7-1.9-1.3-1-1-2.1-2.2-4.6-2.2Z"
          fill="#38BDF8"
        />
      </svg>
    );
  }

  // Node.js
  if (key.includes("node")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M12 2.3 20.4 7.1v9.8L12 21.7 3.6 16.9V7.1L12 2.3Z" fill="#5FA04E" fillOpacity="0.2" stroke="#5FA04E" strokeWidth="1.6" />
        <path d="M9.4 14.8V9.2l5.2 5.6V9.2" stroke="#5FA04E" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Vue
  if (key === "vue" || key === "vue.js" || key === "vuejs") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M2.5 4.2h4.2L12 13.5l5.3-9.3h4.2L12 20.5 2.5 4.2Z" fill="#42B883" />
        <path d="M6.7 4.2h3.4L12 7.8l1.9-3.6h3.4L12 13.5 6.7 4.2Z" fill="#35495E" />
      </svg>
    );
  }

  // PHP
  if (key === "php") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <ellipse cx="12" cy="12" rx="9.8" ry="6.2" fill="#777BB4" />
        <path d="M6.5 14.5v-5h2a1.4 1.4 0 0 1 0 2.8h-2M11 14.5v-5m0 2.4h2.2m0-2.4v5m2.3 0v-5h2a1.4 1.4 0 0 1 0 2.8h-2" stroke="#FFFFFF" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Git / GitHub
  if (key === "git" || key === "github") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="7" cy="6.5" r="2" stroke="#F05032" strokeWidth="1.6" />
        <circle cx="17" cy="8.5" r="2" stroke="#F05032" strokeWidth="1.6" />
        <circle cx="7" cy="17.5" r="2" stroke="#F05032" strokeWidth="1.6" />
        <path d="M7 8.5v7M17 10.5c0 3-3 3-10 5" stroke="#F05032" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  // Figma
  if (key === "figma") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M9.5 3h2.5v5.5H9.5a2.75 2.75 0 0 1 0-5.5Z" fill="#F24E1E" />
        <path d="M12 3h2.5a2.75 2.75 0 0 1 0 5.5H12V3Z" fill="#FF7262" />
        <circle cx="14.75" cy="11.75" r="2.75" fill="#1ABCFE" />
        <path d="M9.5 9h2.5v5.5H9.5a2.75 2.75 0 0 1 0-5.5Z" fill="#A259FF" />
        <path d="M9.5 15h2.5v2.75a2.75 2.75 0 1 1-2.5-2.75Z" fill="#0ACF83" />
      </svg>
    );
  }

  // Docker
  if (key === "docker") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M6 10h2.5v2.2H6V10Zm3.2 0h2.5v2.2H9.2V10Zm3.2 0h2.5v2.2h-2.5V10Zm-3.2-2.8h2.5v2.2H9.2V7.2Zm3.2 0h2.5v2.2h-2.5V7.2Z" fill="#2496ED" />
        <path d="M3.2 13.4h14.5c.8 0 1.9-.3 2.5-1 .5.8.6 1.8.2 2.7-.9 2.5-3.6 4.4-7.8 4.4-5.4 0-9.2-2.5-9.4-6.1Z" fill="#2496ED" />
      </svg>
    );
  }

  // Vercel
  if (key === "vercel") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M12 4.2 21 19.8H3L12 4.2Z" fill="currentColor" />
      </svg>
    );
  }

  // Category-aware clean fallback for any custom skill added later
  if (category === "Back-End & Database") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="4" y="4" width="16" height="6" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
        <rect x="4" y="14" width="16" height="6" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="8" cy="7" r="1" fill="currentColor" />
        <circle cx="8" cy="17" r="1" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M8.5 7.5 4 12l4.5 4.5M15.5 7.5 20 12l-4.5 4.5M13.5 6l-3 12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
