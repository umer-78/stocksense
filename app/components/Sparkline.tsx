/** Weekly units sold, as a tiny bar chart for a table row. The numbers are in the label for screen readers. */
export function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length === 0) {
    return null;
  }
  const max = Math.max(1, ...values);
  const slot = 72 / values.length;
  return (
    <svg viewBox="0 0 72 24" width="72" height="24" role="img" aria-label={`${label}: ${values.map((v) => Math.round(v)).join(", ")} units per week`} style={{ display: "block" }}>
      <title>{`${values.map((v) => Math.round(v)).join(", ")} units per week, oldest first`}</title>
      {values.map((value, i) => {
        const height = value > 0 ? Math.max(2, (value / max) * 22) : 1;
        return (
          <rect
            key={i}
            x={i * slot + 1}
            y={24 - height}
            width={Math.max(2, slot - 2)}
            height={height}
            rx="1"
            fill={value > 0 ? (i === values.length - 1 ? "#2c6ecb" : "#a4c3f0") : "#d4d4d4"}
          />
        );
      })}
    </svg>
  );
}
