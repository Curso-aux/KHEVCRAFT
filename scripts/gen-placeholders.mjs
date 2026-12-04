import fs from "node:fs";
import path from "node:path";

const PROJECTS = [
  {
    slug: "nova-bank",
    title: "NOVA BANK",
    subtitle: "TREASURY & GLOBAL FX OPERATING SYSTEM",
    accent: "#E8173A",
    nav: ["Treasury", "Cards", "FX Desk", "API"],
    stats: ["$4.2B Volume", "42 Currencies", "0.2s Settlement"],
  },
  {
    slug: "brew-co",
    title: "BREW & CO",
    subtitle: "SMALL-BATCH ROASTERY & SUBSCRIPTIONS",
    accent: "#F59E0B",
    nav: ["Origins", "Roasts", "Subscriptions", "Journal"],
    stats: ["18 Farms", "92pt Cupping", "48h Dispatch"],
  },
  {
    slug: "pulse-fit",
    title: "PULSE FIT",
    subtitle: "ADAPTIVE BIOMETRICS & RECOVERY TELEMETRY",
    accent: "#22C55E",
    nav: ["Readiness", "Sessions", "Strain", "Devices"],
    stats: ["94% Readiness", "168 BPM Peak", "8h 12m Sleep"],
  },
  {
    slug: "atlas-travel",
    title: "ATLAS TRAVEL",
    subtitle: "ARCHITECTURAL STAYS & CURATED ROUTES",
    accent: "#3B82F6",
    nav: ["Destinations", "Stays", "Routes", "Concierge"],
    stats: ["240 Villas", "38 Countries", "4.98 Rating"],
  },
  {
    slug: "lumen-studio",
    title: "LUMEN STUDIO",
    subtitle: "SPATIAL INTERACTION & MOTION DIRECTION",
    accent: "#A855F7",
    nav: ["Selected", "Lab", "Capabilities", "Contact"],
    stats: ["60 FPS WebGL", "14 Awards", "Global Clients"],
  },
  {
    slug: "orbit-crm",
    title: "ORBIT CRM",
    subtitle: "REVENUE PIPELINE & DEAL INTELLIGENCE",
    accent: "#06B6D4",
    nav: ["Pipeline", "Deal Rooms", "Forecast", "Automations"],
    stats: ["$12.8M ARR", "3.4x Velocity", "99.98% Uptime"],
  },
];

function esc(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function headerBar(p, activePage) {
  const navItems = p.nav
    .map(
      (item, idx) =>
        `<text x="${840 + idx * 118}" y="72" font-size="16" font-weight="500" fill="${
          idx === 0 ? "#F5F5F5" : "#8A8A8F"
        }">${esc(item)}</text>`
    )
    .join("\n");

  return `
  <rect x="0" y="0" width="1440" height="112" fill="#0E0E11" fill-opacity="0.88" />
  <line x1="0" y1="112" x2="1440" y2="112" stroke="#222228" stroke-width="1" />
  <circle cx="84" cy="66" r="10" fill="${p.accent}" />
  <text x="108" y="73" font-size="22" font-weight="800" letter-spacing="2" fill="#F5F5F5">${esc(p.title)}</text>
  ${navItems}
  <rect x="1280" y="45" width="104" height="40" rx="20" fill="${p.accent}" />
  <text x="1332" y="70" text-anchor="middle" font-size="14" font-weight="700" fill="#FFFFFF">${esc(activePage)}</text>`;
}

function baseDefs(p) {
  return `
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1440" y2="900" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0B0B0D" />
      <stop offset="60%" stop-color="#111116" />
      <stop offset="100%" stop-color="#09090B" />
    </linearGradient>
    <radialGradient id="glow" cx="78%" cy="22%" r="55%">
      <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.34" />
      <stop offset="55%" stop-color="${p.accent}" stop-opacity="0.08" />
      <stop offset="100%" stop-color="${p.accent}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="accentBar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${p.accent}" />
      <stop offset="100%" stop-color="${p.accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  <rect width="1440" height="900" fill="url(#bgGrad)" />
  <rect width="1440" height="900" fill="url(#glow)" />`;
}

function makeCoverSvg(p) {
  const cards = p.stats
    .map((stat, i) => {
      const x = 80 + i * 432;
      return `
      <rect x="${x}" y="610" width="400" height="210" rx="18" fill="#15151A" stroke="#26262E" stroke-width="1.5" />
      <rect x="${x + 28}" y="642" width="48" height="6" rx="3" fill="${p.accent}" />
      <text x="${x + 28}" y="708" font-size="34" font-weight="800" fill="#F5F5F5">${esc(stat)}</text>
      <text x="${x + 28}" y="746" font-size="16" fill="#8A8A8F">Real-time metric synced across edge clusters</text>
      <rect x="${x + 28}" y="772" width="344" height="8" rx="4" fill="#23232A" />
      <rect x="${x + 28}" y="772" width="${180 + i * 60}" height="8" rx="4" fill="url(#accentBar)" />`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" font-family="Arial, Helvetica, sans-serif">
  ${baseDefs(p)}
  ${headerBar(p, "Launch")}
  <rect x="80" y="190" width="290" height="34" rx="17" fill="${p.accent}" fill-opacity="0.16" stroke="${p.accent}" stroke-opacity="0.5" />
  <text x="225" y="212" text-anchor="middle" font-size="13" font-weight="700" letter-spacing="2" fill="${p.accent}">RELEASE 2026 · PRODUCTION</text>
  <text x="80" y="346" font-size="122" font-weight="900" letter-spacing="-2" fill="#F5F5F5">${esc(p.title)}</text>
  <text x="82" y="406" font-size="24" font-weight="500" letter-spacing="1.5" fill="#A1A1AA">${esc(p.subtitle)}</text>
  <rect x="80" y="458" width="210" height="58" rx="29" fill="${p.accent}" />
  <text x="185" y="494" text-anchor="middle" font-size="18" font-weight="700" fill="#FFFFFF">Get Started</text>
  <rect x="310" y="458" width="210" height="58" rx="29" fill="#17171C" stroke="#303038" stroke-width="1.5" />
  <text x="415" y="494" text-anchor="middle" font-size="18" font-weight="600" fill="#E4E4E7">View Demo</text>
  ${cards}
</svg>`;
}

function makeDashboardSvg(p) {
  const bars = [140, 210, 175, 260, 225, 310, 285, 345, 295, 375, 340, 410];
  const barEls = bars
    .map((h, i) => {
      const x = 136 + i * 74;
      const y = 760 - h;
      const active = i >= 9;
      return `<rect x="${x}" y="${y}" width="46" height="${h}" rx="8" fill="${
        active ? p.accent : "#27272F"
      }" fill-opacity="${active ? "0.95" : "0.85"}" />`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" font-family="Arial, Helvetica, sans-serif">
  ${baseDefs(p)}
  ${headerBar(p, "Analytics")}
  <text x="80" y="182" font-size="15" font-weight="700" letter-spacing="2" fill="${p.accent}">LIVE TELEMETRY OVERVIEW</text>
  <text x="80" y="232" font-size="46" font-weight="800" fill="#F5F5F5">${esc(p.title)} · Performance Console</text>
  <rect x="80" y="276" width="940" height="540" rx="20" fill="#131318" stroke="#25252E" stroke-width="1.5" />
  <text x="120" y="328" font-size="20" font-weight="700" fill="#F5F5F5">Monthly Growth Velocity</text>
  <text x="120" y="356" font-size="15" fill="#8A8A8F">Rolling 12-month throughput index</text>
  <line x1="120" y1="760" x2="980" y2="760" stroke="#26262E" stroke-width="1.5" />
  ${barEls}
  <rect x="1048" y="276" width="312" height="256" rx="20" fill="#131318" stroke="#25252E" stroke-width="1.5" />
  <text x="1080" y="328" font-size="16" font-weight="700" fill="#8A8A8F">PRIMARY KPI</text>
  <text x="1080" y="396" font-size="42" font-weight="900" fill="#F5F5F5">${esc(p.stats[0])}</text>
  <rect x="1080" y="432" width="120" height="32" rx="16" fill="${p.accent}" fill-opacity="0.2" />
  <text x="1140" y="453" text-anchor="middle" font-size="14" font-weight="700" fill="${p.accent}">+28.4% MoM</text>
  <rect x="1048" y="560" width="312" height="256" rx="20" fill="#131318" stroke="#25252E" stroke-width="1.5" />
  <text x="1080" y="612" font-size="16" font-weight="700" fill="#8A8A8F">SYSTEM STATUS</text>
  <text x="1080" y="676" font-size="36" font-weight="800" fill="#F5F5F5">${esc(p.stats[2])}</text>
  <circle cx="1090" cy="740" r="7" fill="${p.accent}" />
  <text x="1110" y="746" font-size="16" fill="#D4D4D8">All global nodes healthy</text>
</svg>`;
}

function makeGridSvg(p) {
  const items = Array.from({ length: 6 }, (_, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 80 + col * 434;
    const y = 266 + row * 284;
    return `
    <rect x="${x}" y="${y}" width="406" height="256" rx="18" fill="#141419" stroke="${
      i === 1 ? p.accent : "#25252E"
    }" stroke-width="${i === 1 ? "2" : "1.5"}" />
    <rect x="${x + 24}" y="${y + 24}" width="358" height="120" rx="12" fill="#1D1D24" />
    <circle cx="${x + 64}" cy="${y + 84}" r="24" fill="${p.accent}" fill-opacity="${0.3 + i * 0.1}" />
    <rect x="${x + 106}" y="${y + 68}" width="160" height="12" rx="6" fill="#32323D" />
    <rect x="${x + 106}" y="${y + 92}" width="108" height="10" rx="5" fill="#26262F" />
    <text x="${x + 24}" y="${y + 184}" font-size="22" font-weight="700" fill="#F5F5F5">Module 0${i + 1}</text>
    <text x="${x + 24}" y="${y + 216}" font-size="15" fill="#8A8A8F">${esc(p.nav[i % p.nav.length])} · Interactive workflow</text>`;
  }).join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" font-family="Arial, Helvetica, sans-serif">
  ${baseDefs(p)}
  ${headerBar(p, "Explore")}
  <text x="80" y="182" font-size="15" font-weight="700" letter-spacing="2" fill="${p.accent}">MODULAR CATALOG</text>
  <text x="80" y="230" font-size="44" font-weight="800" fill="#F5F5F5">${esc(p.title)} · Core Experience</text>
  ${items}
</svg>`;
}

function makePricingSvg(p) {
  const tiers = [
    { name: "Starter", price: "$29", desc: "For solo builders & prototypes", featured: false },
    { name: "Pro Studio", price: "$89", desc: "Full stack velocity for growing teams", featured: true },
    { name: "Enterprise", price: "Custom", desc: "Dedicated infrastructure & SLA", featured: false },
  ];

  const tierEls = tiers
    .map((t, i) => {
      const x = 80 + i * 434;
      return `
      <rect x="${x}" y="290" width="406" height="510" rx="22" fill="${
        t.featured ? "#17171F" : "#121216"
      }" stroke="${t.featured ? p.accent : "#25252E"}" stroke-width="${t.featured ? "2.5" : "1.5"}" />
      <text x="${x + 36}" y="352" font-size="22" font-weight="700" fill="${
        t.featured ? p.accent : "#F5F5F5"
      }">${t.name}</text>
      <text x="${x + 36}" y="428" font-size="60" font-weight="900" fill="#F5F5F5">${t.price}</text>
      <text x="${x + 36}" y="468" font-size="16" fill="#8A8A8F">${t.desc}</text>
      <line x1="${x + 36}" y1="504" x2="${x + 370}" y2="504" stroke="#26262F" stroke-width="1" />
      <circle cx="${x + 46}" cy="552" r="6" fill="${p.accent}" />
      <text x="${x + 68}" y="558" font-size="17" fill="#D4D4D8">${esc(p.stats[0])}</text>
      <circle cx="${x + 46}" cy="602" r="6" fill="${p.accent}" />
      <text x="${x + 68}" y="608" font-size="17" fill="#D4D4D8">${esc(p.stats[1])}</text>
      <circle cx="${x + 46}" cy="652" r="6" fill="${p.accent}" />
      <text x="${x + 68}" y="658" font-size="17" fill="#D4D4D8">${esc(p.stats[2])}</text>
      <rect x="${x + 36}" y="712" width="334" height="52" rx="26" fill="${
        t.featured ? p.accent : "#202028"
      }" />
      <text x="${x + 203}" y="744" text-anchor="middle" font-size="16" font-weight="700" fill="#FFFFFF">Select ${t.name}</text>`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" font-family="Arial, Helvetica, sans-serif">
  ${baseDefs(p)}
  ${headerBar(p, "Plans")}
  <text x="80" y="182" font-size="15" font-weight="700" letter-spacing="2" fill="${p.accent}">TRANSPARENT SCALING</text>
  <text x="80" y="234" font-size="48" font-weight="800" fill="#F5F5F5">${esc(p.title)} · Plans &amp; Capabilities</text>
  ${tierEls}
</svg>`;
}

for (const project of PROJECTS) {
  const dir = path.join(process.cwd(), "public", "projects", project.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "cover.svg"), makeCoverSvg(project), "utf8");
  fs.writeFileSync(path.join(dir, "01.svg"), makeDashboardSvg(project), "utf8");
  fs.writeFileSync(path.join(dir, "02.svg"), makeGridSvg(project), "utf8");
  fs.writeFileSync(path.join(dir, "03.svg"), makePricingSvg(project), "utf8");
}

console.log(`Generated placeholder SVGs for ${PROJECTS.length} projects.`);
