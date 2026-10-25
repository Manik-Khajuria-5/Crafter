import type { ReactNode } from "react";

const bars = [26, 44, 34, 58, 48, 70, 62];
const columns = [
  { x: 52, color: "#f9a8d4", cards: 3 },
  { x: 126, color: "#fde68a", cards: 2 },
  { x: 200, color: "#a7f3d0", cards: 1 },
];

const ART: Record<string, { ground: string; scene: ReactNode }> = {
  dashboard: {
    ground: "#c9d0ff",
    scene: (
      <>
        {[58, 128, 198].map((x) => (
          <rect key={x} x={x} y="50" width="62" height="26" rx="6" fill="#eef0fb" />
        ))}
        <path d="M58 140 92 118 126 128 160 102 194 112 228 88 260 94V170H58z" fill="#e4e7ff" />
        <path d="M58 140 92 118 126 128 160 102 194 112 228 88 260 94" fill="none" stroke="#5560e6" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      </>
    ),
  },
  store: {
    ground: "#ffc9b8",
    scene: [
      { x: 58, color: "#d9674a" },
      { x: 130, color: "#4f8a8b" },
      { x: 202, color: "#e0a23c" },
    ].map(({ x, color }) => (
      <g key={x}>
        <rect x={x} y="50" width="60" height="72" rx="8" fill="#f5f1ee" />
        <path d={`M${x + 22} 64h16l-3 10c10 6 10 34-1 38h-8c-11-4-11-32-1-38z`} fill={color} />
        <rect x={x} y="130" width="42" height="6" rx="3" fill="#4a3b35" />
        <rect x={x} y="142" width="24" height="6" rx="3" fill="#cdbfb8" />
      </g>
    )),
  },
  habits: {
    ground: "#bfe8cf",
    scene: Array.from({ length: 28 }, (_, index) => (
      <rect key={index} x={58 + (index % 7) * 30} y={52 + Math.floor(index / 7) * 27} width="23" height="20" rx="6" fill={index % 5 === 3 || index > 24 ? "#e5efe8" : index % 3 === 0 ? "#34a36a" : "#176b45"} />
    )),
  },
  budget: {
    ground: "#bcd7ff",
    scene: (
      <>
        <rect x="56" y="54" width="70" height="9" rx="4" fill="#1d3f8f" />
        <rect x="56" y="70" width="44" height="6" rx="3" fill="#b9c7e4" />
        {bars.map((height, index) => (
          <rect key={index} x={56 + index * 31} y={158 - height} width="20" height={height} rx="5" fill={index === 5 ? "#f2683c" : "#4d82ee"} />
        ))}
      </>
    ),
  },
  board: {
    ground: "#ffd3c2",
    scene: columns.map(({ x, color, cards }) => (
      <g key={x}>
        <rect x={x} y="50" width="68" height="112" rx="8" fill="#f4f1ef" />
        <rect x={x + 8} y="58" width="28" height="5" rx="2.5" fill="#8c7f78" />
        {Array.from({ length: cards }, (_, index) => (
          <rect key={index} x={x + 7} y={70 + index * 29} width="54" height="23" rx="5" fill={color} />
        ))}
      </g>
    )),
  },
  crm: {
    ground: "#d5ccff",
    scene: ["#6d55d9", "#e0678f", "#2f9c95", "#e2963a"].map((color, index) => (
      <g key={color}>
        <circle cx="68" cy={62 + index * 28} r="9" fill={color} />
        <rect x="86" y={54 + index * 28} width={[72, 58, 80, 50][index]} height="6" rx="3" fill="#39345c" />
        <rect x="86" y={65 + index * 28} width="40" height="5" rx="2.5" fill="#cbc7de" />
        <rect x="218" y={55 + index * 28} width="44" height="14" rx="7" fill={color} opacity="0.25" />
      </g>
    )),
  },
  recipes: {
    ground: "#ffe08a",
    scene: (
      <>
        <circle cx="102" cy="106" r="44" fill="#f0ece4" />
        <circle cx="102" cy="106" r="32" fill="#e4572e" />
        <path d="M72 96a32 32 0 0 1 56-9c-14 16-34 20-56 9z" fill="#f0764f" />
        <path d="M94 104q12-18 26-6-10 16-26 6zM86 118q-10-12 2-20 8 10-2 20z" fill="#3f8f4f" />
        {[62, 84, 106, 128].map((y, index) => (
          <g key={y}>
            <rect x="172" y={y} width="12" height="12" rx="4" fill={index < 2 ? "#3f8f4f" : "#e9e5db"} />
            <rect x="192" y={y + 3} width={[66, 48, 58, 40][index]} height="6" rx="3" fill="#5d5340" />
          </g>
        ))}
      </>
    ),
  },
  landing: {
    ground: "#e3cfc0",
    scene: (
      <>
        <rect x="42" y="42" width="236" height="76" fill="#5a3425" />
        <rect x="58" y="60" width="92" height="9" rx="4" fill="#fff4ea" />
        <rect x="58" y="75" width="66" height="9" rx="4" fill="#fff4ea" />
        <rect x="58" y="95" width="40" height="12" rx="6" fill="#f2a65a" />
        <path d="M196 66h44v24a20 20 0 0 1-20 20h-4a20 20 0 0 1-20-20z" fill="#fff4ea" />
        <path d="M240 72h6a9 9 0 0 1 0 18h-7" fill="none" stroke="#fff4ea" strokeWidth="5" />
        <ellipse cx="218" cy="67" rx="22" ry="5" fill="#2e180f" />
        {[58, 130, 202].map((x) => (
          <rect key={x} x={x} y="130" width="60" height="30" rx="6" fill="#f3e9e2" />
        ))}
      </>
    ),
  },
};

export function TemplateArt({ id }: { id: string }) {
  const art = ART[id];
  if (!art) return null;
  return (
    <svg aria-hidden viewBox="0 0 320 168" preserveAspectRatio="xMidYMin slice" className="block h-40 w-full">
      <rect width="320" height="168" fill={art.ground} />
      <rect x="42" y="30" width="236" height="160" rx="12" fill="#1b1b1f" opacity="0.14" />
      <path d="M42 180V36a12 12 0 0 1 12-12h212a12 12 0 0 1 12 12v144z" fill="#ffffff" />
      {["#f2683c", "#f3bf4d", "#5fb878"].map((color, index) => (
        <circle key={color} cx={56 + index * 10} cy="34" r="3" fill={color} />
      ))}
      {art.scene}
    </svg>
  );
}
