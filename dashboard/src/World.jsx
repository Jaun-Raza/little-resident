import { memo } from "react";

const INK = "#2b2d42";
const BOOKS = ["#ff7eb6", "#6ec6ff", "#ffd24a", "#8b6cff", "#5fd08f", "#ff9f6b"];

export const ROOMS = {
  bedroom: { label: "Bedroom", icon: "🛏️", x: 0, y: 0, w: 250, h: 280, doorX: 125, inY: 245 },
  computer: { label: "Computer room", icon: "💻", x: 250, y: 0, w: 300, h: 280, doorX: 400, inY: 245 },
  reminder: { label: "Reminder room", icon: "⏰", x: 550, y: 0, w: 230, h: 280, doorX: 665, inY: 245 },
  contacts: { label: "Contact room", icon: "📇", x: 780, y: 0, w: 220, h: 280, doorX: 890, inY: 245 },
  living: { label: "Living room", icon: "🛋️", x: 0, y: 360, w: 500, h: 280, doorX: 250, inY: 395 },
  garden: { label: "Garden", icon: "🌳", x: 500, y: 360, w: 500, h: 280, doorX: 750, inY: 395 }
};

export function roomOf(x, y) {
  for (const [key, r] of Object.entries(ROOMS)) {
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return key;
  }
  return "hall";
}

function Books({ x, y, count }) {
  return Array.from({ length: count }, (_, i) => (
    <rect
      key={i}
      x={x + i * 9}
      y={y + (i % 3) * 2}
      width="8"
      height={22 - (i % 3) * 2}
      fill={BOOKS[i % BOOKS.length]}
      stroke={INK}
      strokeWidth="1.5"
    />
  ));
}

function Plant({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cx="0" cy="-26" r="14" fill="#5fd08f" stroke={INK} strokeWidth="3" />
      <circle cx="-10" cy="-18" r="9" fill="#7fe0a5" stroke={INK} strokeWidth="2" />
      <rect x="-9" y="-12" width="18" height="14" fill="#ff9f6b" stroke={INK} strokeWidth="3" />
    </g>
  );
}

function Tree({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-6" y="-10" width="12" height="30" fill="#b98a5e" stroke={INK} strokeWidth="3" />
      <circle cx="0" cy="-30" r="28" fill="#4fc27f" stroke={INK} strokeWidth="3" />
      <circle cx="-12" cy="-22" r="12" fill="#6fdc9a" />
    </g>
  );
}

function Label({ room }) {
  const r = ROOMS[room];
  const width = r.label.length * 9 + 44;
  return (
    <g transform={`translate(${r.x + 12} ${r.y + 12})`}>
      <rect width={width} height="26" rx="6" fill={INK} opacity=".78" />
      <text x="10" y="18" fill="#fff" fontSize="14" fontWeight="700" fontFamily="'Courier New', monospace">
        {r.icon} {r.label}
      </text>
    </g>
  );
}

const CARDS = [
  [794, "#ff9fcb"],
  [846, "#6ec6ff"],
  [898, "#ffd24a"],
  [950, "#5fd08f"]
];

const NOTES = [
  [676, 66, 28, 26, "#ffd24a"],
  [712, 64, 28, 28, "#ff9fcb"],
  [744, 72, 20, 24, "#6ec6ff"],
  [684, 108, 28, 26, "#5fd08f"],
  [722, 106, 30, 28, "#c9b8ff"]
];

function World({ night, lampOn, active, activity }) {
  const sky = night ? "#1d1b3a" : "#bfe6ff";
  const wall = { stroke: INK, strokeWidth: 4 };
  const glowRoom = active && active !== "hall" ? ROOMS[active] : null;
  const mailing = activity === "email";
  const pinning = activity === "pin";
  const ringing = activity === "ring";
  const browsing = activity === "contact";

  return (
    <svg viewBox="0 0 1000 640" className="world" shapeRendering="crispEdges">
      <defs>
        <pattern id="wood" width="48" height="24" patternUnits="userSpaceOnUse">
          <rect width="48" height="24" fill="#f3c999" />
          <rect y="22" width="48" height="2" fill="#e0a96d" />
          <rect x="24" width="2" height="22" fill="#e0a96d" />
        </pattern>
        <pattern id="tile" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="#e8fbf2" />
          <rect width="20" height="20" fill="#d3f3e4" />
          <rect x="20" y="20" width="20" height="20" fill="#d3f3e4" />
        </pattern>
        <pattern id="carpet" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#ffd9b3" />
          <rect width="8" height="8" fill="#ffcfa0" />
          <rect x="8" y="8" width="8" height="8" fill="#ffcfa0" />
        </pattern>
        <pattern id="grass" width="32" height="32" patternUnits="userSpaceOnUse">
          <rect width="32" height="32" fill="#a6e57f" />
          <rect x="6" y="8" width="4" height="4" fill="#8ed667" />
          <rect x="20" y="22" width="4" height="4" fill="#8ed667" />
        </pattern>
        <pattern id="hall" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="#fff1e0" />
          <rect width="20" height="20" fill="#ffe5cc" />
          <rect x="20" y="20" width="20" height="20" fill="#ffe5cc" />
        </pattern>
        <radialGradient id="lampglow">
          <stop offset="0" stopColor="#fff2a8" stopOpacity=".95" />
          <stop offset="1" stopColor="#ffe27a" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1000" height="640" fill="#a6e57f" />

      <rect x="0" y="280" width="1000" height="80" fill="url(#hall)" />
      <rect x="0" y="302" width="1000" height="36" fill="#ffc2dd" opacity=".5" />

      <g>
        <rect x="24" y="296" width="52" height="48" rx="6" fill="#8b6cff" stroke={INK} strokeWidth="3" />
        <rect x="34" y="306" width="32" height="14" fill="#c9b8ff" />
        <rect x="46" y="326" width="8" height="10" fill="#2fbf84" />
        <text x="50" y="358" textAnchor="middle" fontSize="11" fontWeight="700" fill={INK} fontFamily="'Courier New', monospace">DOCK</text>
      </g>

      <rect x="0" y="0" width="250" height="280" fill="url(#wood)" {...wall} />
      <rect x="2" y="2" width="246" height="42" fill="#ffc2dd" />
      <rect x="140" y="8" width="60" height="30" fill={sky} stroke={INK} strokeWidth="3" />
      <rect x="168" y="8" width="3" height="30" fill={INK} />
      <ellipse cx="185" cy="244" rx="50" ry="18" fill="#e2d9ff" stroke={INK} strokeWidth="3" />
      <rect x="20" y="104" width="140" height="124" rx="8" fill="#fff" stroke={INK} strokeWidth="4" />
      <rect x="70" y="110" width="84" height="112" fill="#ff9fcb" />
      <rect x="28" y="122" width="40" height="34" rx="8" fill="#fff" stroke={INK} strokeWidth="3" />
      <rect x="170" y="126" width="30" height="40" fill="#b98a5e" stroke={INK} strokeWidth="3" />
      <polygon points="174,124 196,124 192,102 178,102" fill={lampOn ? "#ffe27a" : "#ddd"} stroke={INK} strokeWidth="3" />
      <rect x="208" y="54" width="38" height="100" fill="#d9b38c" stroke={INK} strokeWidth="3" />
      <rect x="226" y="58" width="2" height="92" fill={INK} />

      <rect x="250" y="0" width="300" height="280" fill="url(#wood)" {...wall} />
      <rect x="252" y="2" width="296" height="42" fill="#cbb8ff" />
      <ellipse cx="400" cy="262" rx="120" ry="14" fill="#e2d9ff" stroke={INK} strokeWidth="3" />
      <rect x="270" y="156" width="230" height="8" fill="#b98a5e" stroke={INK} strokeWidth="3" />
      <rect x="366" y="172" width="68" height="62" rx="14" fill="#8b6cff" stroke={INK} strokeWidth="3" />

      <g className={`w-comp ${mailing ? "on" : ""}`}>
        <rect x="278" y="86" width="82" height="62" rx="3" fill={INK} />
        <rect className="scr" x="283" y="91" width="72" height="52" fill="#0f1b2d" />
        <rect x="283" y="91" width="72" height="8" fill="#6ec6ff" />
        <circle cx="288" cy="95" r="2" fill="#fff" />
        <rect className="scr-line l1" x="289" y="105" width="58" height="3" fill="#bfe6ff" />
        <rect className="scr-line l2" x="289" y="113" width="48" height="3" fill="#bfe6ff" />
        <rect className="scr-line l3" x="289" y="121" width="54" height="3" fill="#bfe6ff" />
        <rect className="scr-line l4" x="289" y="129" width="30" height="3" fill="#ffd24a" />
        <rect className="cursor" x="322" y="129" width="4" height="3" fill="#fff" />
        <rect x="312" y="148" width="14" height="8" fill={INK} />

        <rect x="440" y="86" width="82" height="62" rx="3" fill={INK} />
        <rect className="scr" x="445" y="91" width="72" height="52" fill="#0f1b2d" />
        {[0, 1, 2].map((i) => (
          <g key={i} className={`mail-row r${i}`}>
            <rect x="450" y={97 + i * 15} width="10" height="8" fill="#fff" />
            <polyline points={`450,${97 + i * 15} 455,${102 + i * 15} 460,${97 + i * 15}`} fill="none" stroke={INK} strokeWidth="1" />
            <rect x="464" y={98 + i * 15} width="44" height="3" fill="#6ec6ff" />
            <rect x="464" y={104 + i * 15} width="30" height="2" fill="#5a6b85" />
          </g>
        ))}
        <rect x="474" y="148" width="14" height="8" fill={INK} />

        <g transform="translate(319 116)">
          <g className="plane">
            <polygon points="0,0 18,-7 11,9" fill="#fff" stroke={INK} strokeWidth="1.5" />
            <polygon points="0,0 11,9 7,2" fill="#bfe6ff" />
          </g>
        </g>
        <g transform="translate(398 70)">
          <g className="sent">
            <rect x="-30" y="-12" width="60" height="22" rx="6" fill="#5fd08f" stroke={INK} strokeWidth="2" />
            <text x="0" y="4" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff" fontFamily="'Courier New', monospace">✓ Sent</text>
          </g>
        </g>
      </g>

      <rect x="500" y="56" width="40" height="100" fill={INK} stroke={INK} strokeWidth="3" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x="506" y={62 + i * 18} width="28" height="12" fill="#3b3e5c" />
          <circle className="led" cx="512" cy={68 + i * 18} r="2.5" fill={["#5fd08f", "#ffd24a", "#6ec6ff", "#ff7eb6", "#5fd08f"][i]} />
          <rect x="519" y={67 + i * 18} width="10" height="2" fill="#8b90b5" />
        </g>
      ))}

      <rect x="550" y="0" width="230" height="280" fill="url(#wood)" {...wall} />
      <rect x="552" y="2" width="226" height="42" fill="#ffe9a8" />
      <ellipse cx="665" cy="262" rx="90" ry="14" fill="#ffe0cc" stroke={INK} strokeWidth="3" />

      <g className={`w-rem ${pinning ? "pin" : ""} ${ringing ? "ring" : ""}`}>
        <rect x="566" y="50" width="48" height="62" fill="#fff" stroke={INK} strokeWidth="3" />
        <rect x="566" y="50" width="48" height="14" fill="#ff7eb6" stroke={INK} strokeWidth="3" />
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x={572 + (i % 4) * 10} y={70 + Math.floor(i / 4) * 12} width="6" height="6" fill={i === 5 ? "#ff7eb6" : "#d9dbe8"} />
        ))}

        <circle className="clockface" cx="640" cy="82" r="20" fill="#fff" stroke={INK} strokeWidth="3" />
        {[0, 90, 180, 270].map((a) => (
          <rect key={a} x="639" y="64" width="2" height="4" fill={INK} transform={`rotate(${a} 640 82)`} />
        ))}
        <g transform="translate(640 82)">
          <g className="hand h"><rect x="-1" y="-10" width="2" height="10" fill={INK} /></g>
          <g className="hand m"><rect x="-1" y="-15" width="2" height="15" fill="#ff7eb6" /></g>
        </g>
        <circle cx="640" cy="82" r="2" fill={INK} />

        <g className="board">
          <rect x="668" y="56" width="100" height="100" fill="#d9a066" stroke={INK} strokeWidth="4" />
          <rect x="674" y="62" width="88" height="88" fill="#f0c48a" />
          {NOTES.map(([x, y, w, h, c], i) => (
            <g key={i} className={`note n${i + 1}`}>
              <rect x={x} y={y} width={w} height={h} fill={c} stroke={INK} strokeWidth="1.5" />
              <rect x={x + 4} y={y + 8} width={w - 8} height="2" fill={INK} opacity=".5" />
              <rect x={x + 4} y={y + 14} width={w - 14} height="2" fill={INK} opacity=".5" />
              <circle cx={x + w / 2} cy={y + 2} r="2.5" fill="#ff5d5d" stroke={INK} strokeWidth="1" />
            </g>
          ))}
        </g>

        <g transform="translate(646 182)">
          <g className="fnote">
            <rect width="14" height="14" fill="#ffd24a" stroke={INK} strokeWidth="1.5" />
            <rect x="3" y="5" width="8" height="2" fill={INK} opacity=".5" />
          </g>
        </g>
      </g>

      <rect x="780" y="0" width="220" height="280" fill="url(#tile)" {...wall} />
      <rect x="782" y="2" width="216" height="42" fill="#b9f0d8" />
      <rect x="810" y="238" width="160" height="36" rx="8" fill="#ffe0cc" stroke={INK} strokeWidth="3" />

      <g className={`w-con ${browsing ? "on" : ""}`}>
        {CARDS.map(([x, c], i) => (
          <g key={x} className={`card c${i + 1}`}>
            <rect x={x} y="52" width="38" height="52" rx="4" fill="#fff" stroke={INK} strokeWidth="3" />
            <circle cx={x + 19} cy="71" r="8" fill={c} stroke={INK} strokeWidth="2" />
            <rect x={x + 6} y="84" width="26" height="3" fill={INK} opacity=".6" />
            <rect x={x + 10} y="91" width="18" height="3" fill={INK} opacity=".3" />
          </g>
        ))}
        <rect x="796" y="116" width="192" height="8" fill="#b98a5e" stroke={INK} strokeWidth="3" />
      </g>
      <Plant x={800} y={262} />
      <Plant x={982} y={262} />

      <rect x="0" y="360" width="500" height="280" fill="url(#wood)" {...wall} />
      <rect x="2" y="598" width="496" height="40" fill="#ffd9b3" />
      <rect x="230" y="424" width="250" height="136" rx="10" fill="url(#carpet)" stroke={INK} strokeWidth="3" />
      <rect x="48" y="436" width="176" height="78" rx="10" fill="#ff7eb6" stroke={INK} strokeWidth="4" />
      <rect x="58" y="468" width="156" height="42" rx="6" fill="#ff9fcb" />
      <rect x="352" y="494" width="104" height="38" fill="#b98a5e" stroke={INK} strokeWidth="3" />
      <rect x="190" y="562" width="120" height="38" fill={INK} />
      <rect x="196" y="568" width="108" height="26" fill="#8b6cff" />
      <rect x="20" y="546" width="90" height="54" fill="#b98a5e" stroke={INK} strokeWidth="3" />
      <Books x={26} y={552} count={9} />
      <Plant x={462} y={598} />

      <rect x="500" y="360" width="500" height="280" fill="url(#grass)" {...wall} />
      <rect x="730" y="362" width="40" height="110" fill="#eadbc3" />
      <rect x="738" y="392" width="10" height="8" fill="#d3c1a3" />
      <rect x="752" y="428" width="10" height="8" fill="#d3c1a3" />
      <ellipse cx="640" cy="540" rx="74" ry="38" fill="#6ec6ff" stroke={INK} strokeWidth="4" />
      <ellipse cx="620" cy="536" rx="12" ry="6" fill="#5fd08f" />
      <rect x="800" y="548" width="90" height="22" fill="#b98a5e" stroke={INK} strokeWidth="3" />
      <rect x="806" y="570" width="8" height="14" fill={INK} />
      <rect x="876" y="570" width="8" height="14" fill={INK} />
      <Tree x={950} y={430} />
      <Tree x={540} y={420} />
      <Tree x={965} y={590} />
      {[[560, 600, "#ff7eb6"], [580, 612, "#ffd24a"], [900, 480, "#ff7eb6"], [930, 500, "#fff"], [700, 440, "#ffd24a"], [520, 560, "#8b6cff"]].map(([x, y, c], i) => (
        <g key={i}>
          <rect x={x} y={y} width="8" height="8" fill={c} stroke={INK} strokeWidth="1.5" />
          <rect x={x + 3} y={y + 8} width="2" height="8" fill="#4fc27f" />
        </g>
      ))}

      {[["bedroom", 274], ["computer", 274], ["reminder", 274], ["contacts", 274], ["living", 354], ["garden", 354]].map(([key, y]) => (
        <rect key={key} x={ROOMS[key].doorX - 30} y={y} width="60" height="12" fill="#fff1e0" />
      ))}

      {night && <rect width="1000" height="640" fill="#1b1a50" opacity=".3" pointerEvents="none" />}
      {lampOn && <circle cx="185" cy="108" r="85" fill="url(#lampglow)" pointerEvents="none" />}

      {glowRoom && (
        <rect
          className="room-glow"
          x={glowRoom.x + 3}
          y={glowRoom.y + 3}
          width={glowRoom.w - 6}
          height={glowRoom.h - 6}
          rx="4"
          fill="none"
          stroke="#4aa8ff"
          strokeWidth="6"
          pointerEvents="none"
        />
      )}

      {Object.keys(ROOMS).map((key) => <Label key={key} room={key} />)}
    </svg>
  );
}

function FrontBase({ activity }) {
  const mailing = activity === "email";
  const pinning = activity === "pin";
  const ringing = activity === "ring";
  const browsing = activity === "contact";

  return (
    <svg viewBox="0 0 1000 640" className="front" shapeRendering="crispEdges">
      <g className={`f-comp ${mailing ? "on" : ""}`}>
        <rect x="296" y="212" width="208" height="34" fill="#d9a066" stroke={INK} strokeWidth="3" />
        <rect x="298" y="214" width="204" height="9" fill="#f0c48a" />
        <rect x="366" y="214" width="68" height="9" rx="2" fill="#fff" stroke={INK} strokeWidth="1.5" />
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} className={`key k${i}`} x={369 + i * 8} y="216" width="6" height="4" fill="#d9dbe8" />
        ))}
        <rect x="446" y="215" width="10" height="8" rx="4" fill="#fff" stroke={INK} strokeWidth="1.5" />
        <rect x="312" y="200" width="16" height="16" fill="#ff7eb6" stroke={INK} strokeWidth="2" />
        <rect x="328" y="204" width="5" height="8" fill="none" stroke={INK} strokeWidth="2" />
        <rect className="steam s1" x="316" y="190" width="2" height="8" fill="#fff" />
        <rect className="steam s2" x="322" y="190" width="2" height="8" fill="#fff" />
      </g>

      <g className={`f-rem ${pinning ? "pin" : ""} ${ringing ? "ring" : ""}`}>
        <rect x="572" y="214" width="136" height="32" fill="#e0a96d" stroke={INK} strokeWidth="3" />
        <rect x="574" y="216" width="132" height="8" fill="#f3c999" />
        <rect x="590" y="204" width="26" height="12" fill="#fff" stroke={INK} strokeWidth="2" />
        <rect x="594" y="208" width="16" height="2" fill="#6ec6ff" />
        <rect x="620" y="206" width="3" height="10" fill="#ff7eb6" stroke={INK} strokeWidth="1" />
        <g transform="translate(682 214)">
          <g className="bell">
            <path d="M-12 0 Q-12 -18 0 -18 Q12 -18 12 0 Z" fill="#ffd24a" stroke={INK} strokeWidth="2.5" />
            <circle cx="0" cy="-20" r="3" fill="#ffd24a" stroke={INK} strokeWidth="2" />
            <circle cx="0" cy="3" r="3" fill={INK} />
          </g>
          <g className="arc a1"><path d="M16 -14 Q22 -8 16 -2" fill="none" stroke="#ff7eb6" strokeWidth="2.5" /></g>
          <g className="arc a2"><path d="M22 -18 Q32 -8 22 2" fill="none" stroke="#ff7eb6" strokeWidth="2.5" /></g>
          <g className="arc a3"><path d="M-16 -14 Q-22 -8 -16 -2" fill="none" stroke="#ff7eb6" strokeWidth="2.5" /></g>
          <g className="arc a4"><path d="M-22 -18 Q-32 -8 -22 2" fill="none" stroke="#ff7eb6" strokeWidth="2.5" /></g>
        </g>
        <g transform="translate(620 120)">
          <g className="excl">
            <circle r="13" fill="#ff5d5d" stroke={INK} strokeWidth="2.5" />
            <text y="6" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff" fontFamily="'Courier New', monospace">!</text>
          </g>
        </g>
      </g>

      <g className={`f-con ${browsing ? "on" : ""}`}>
        <rect x="820" y="214" width="124" height="32" fill="#7ad9b2" stroke={INK} strokeWidth="3" />
        <rect x="822" y="216" width="120" height="8" fill="#a8ecd0" />
        <rect x="846" y="202" width="32" height="14" fill="#fff" stroke={INK} strokeWidth="2" />
        <rect x="878" y="202" width="32" height="14" fill="#fff" stroke={INK} strokeWidth="2" />
        <rect x="877" y="201" width="2" height="16" fill={INK} />
        <rect x="851" y="206" width="22" height="2" fill="#6ec6ff" />
        <rect x="851" y="210" width="16" height="2" fill="#d9dbe8" />
        <g transform="translate(878 202)">
          <g className="pg">
            <rect width="32" height="14" fill="#fff" stroke={INK} strokeWidth="2" />
            <rect x="5" y="4" width="22" height="2" fill="#ff7eb6" />
            <rect x="5" y="8" width="14" height="2" fill="#d9dbe8" />
          </g>
        </g>
        <g transform="translate(836 205)">
          <g className="rolo">
            <circle r="9" fill="#fff" stroke={INK} strokeWidth="2.5" />
            {[0, 60, 120].map((a) => (
              <rect key={a} x="-1" y="-8" width="2" height="16" fill="#ff7eb6" transform={`rotate(${a})`} />
            ))}
            <circle r="2" fill={INK} />
          </g>
        </g>
        <g transform="translate(928 208)">
          <g className="phone">
            <rect x="-11" y="-6" width="22" height="12" rx="3" fill={INK} />
            <rect x="-14" y="-9" width="28" height="4" rx="2" fill="#ff7eb6" stroke={INK} strokeWidth="1.5" />
            <rect x="-4" y="-1" width="8" height="4" fill="#6ec6ff" />
          </g>
        </g>
        <g transform="translate(928 188)">
          <g className="ringfx"><text textAnchor="middle" fontSize="14">📞</text></g>
        </g>
      </g>
    </svg>
  );
}

export const Front = memo(FrontBase);
export default memo(World);