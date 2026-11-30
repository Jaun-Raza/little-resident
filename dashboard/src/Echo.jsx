const SKIN = "#ffe0cc";
const HAIR = "#8b6cff";
const DRESS = "#6ec6ff";
const SHOE = "#ff7eb6";
const INK = "#2b2d42";

export default function Echo({ action, glow }) {
  const closed = ["sleep", "offline", "yawn"].includes(action);
  const mouthOpen = ["talk", "yawn", "cheer", "wake", "ring"].includes(action);
  const glasses = ["type", "pin", "browse"].includes(action);

  return (
    <svg viewBox="0 0 16 24" className={`echo a-${action}`} shapeRendering="crispEdges">
      <g className="e-body">
        <g className="e-leg l">
          <rect x="5" y="18" width="2" height="4" fill={SKIN} />
          <rect x="4" y="22" width="3" height="2" fill={SHOE} />
        </g>
        <g className="e-leg r">
          <rect x="9" y="18" width="2" height="4" fill={SKIN} />
          <rect x="9" y="22" width="3" height="2" fill={SHOE} />
        </g>

        <rect x="4" y="13" width="8" height="5" fill={DRESS} />
        <rect x="6" y="13" width="4" height="1" fill="#fff" />
        <rect x="7" y="15" width="2" height="1" fill={SHOE} />

        <g className="e-arm l">
          <rect x="2" y="13" width="2" height="4" fill={SKIN} />
          {action === "browse" && (
            <>
              <rect x="0" y="16" width="4" height="4" fill="#fff" />
              <rect x="1" y="17" width="2" height="1" fill={SHOE} />
            </>
          )}
        </g>
        <g className="e-arm r">
          <rect x="12" y="13" width="2" height="4" fill={SKIN} />
          {action === "pin" && <rect x="13" y="16" width="1" height="4" fill={SHOE} />}
          {action === "ring" && (
            <>
              <rect x="12" y="17" width="4" height="3" fill="#ffd24a" />
              <rect x="13" y="16" width="2" height="1" fill={INK} />
            </>
          )}
        </g>

        <g className="e-head">
          <rect className="e-glow" x="7" y="0" width="2" height="2" fill={glow} />
          <rect x="7" y="2" width="2" height="1" fill={HAIR} />
          <rect x="3" y="4" width="10" height="9" fill={HAIR} />
          <rect x="4" y="5" width="8" height="7" fill="#ffe8d9" />
          <rect x="3" y="3" width="10" height="3" fill={HAIR} />
          <rect x="3" y="5" width="2" height="3" fill={HAIR} />
          <rect x="11" y="5" width="2" height="3" fill={HAIR} />

          {closed ? (
            <>
              <rect x="5" y="9" width="2" height="1" fill={INK} />
              <rect x="9" y="9" width="2" height="1" fill={INK} />
            </>
          ) : (
            <>
              <g className="e-eye l">
                <rect x="5" y="8" width="2" height="2" fill={INK} />
                <rect x="6" y="8" width="1" height="1" fill="#fff" />
              </g>
              <g className="e-eye r">
                <rect x="9" y="8" width="2" height="2" fill={INK} />
                <rect x="10" y="8" width="1" height="1" fill="#fff" />
              </g>
            </>
          )}

          {glasses && (
            <>
              <rect x="4" y="7" width="4" height="4" fill="none" stroke={INK} strokeWidth=".6" />
              <rect x="8" y="7" width="4" height="4" fill="none" stroke={INK} strokeWidth=".6" />
              <rect x="8" y="8" width="0.6" height="1" fill={INK} />
            </>
          )}

          {action === "type" && (
            <>
              <rect x="2" y="6" width="1" height="4" fill={INK} />
              <rect x="2" y="10" width="3" height="1" fill={INK} />
            </>
          )}

          <rect x="4" y="10" width="1" height="1" fill="#ffb3c6" />
          <rect x="11" y="10" width="1" height="1" fill="#ffb3c6" />
          <rect className="e-mouth" x="7" y="11" width="2" height={mouthOpen ? 2 : 1} fill="#b5495f" />
        </g>
      </g>
    </svg>
  );
}