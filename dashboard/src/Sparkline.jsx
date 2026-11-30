export default function Sparkline({ values, color = "#8b6cff", height = 34 }) {
  if (!values.length) return <div className="spark empty">no data yet</div>;

  const w = 120;
  const data = values.length === 1 ? [values[0], values[0]] : values;
  const max = Math.max(...data, 1);
  const step = w / (data.length - 1);

  const points = data
    .map((v, i) => `${(i * step).toFixed(1)},${(height - 3 - (v / max) * (height - 8)).toFixed(1)}`)
    .join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="spark" preserveAspectRatio="none">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}