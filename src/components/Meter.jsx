// ▰▰▱ How much of something is done, e.g. how much of a loan is paid back
function Meter({ value, max, label }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-indigo-100 dark:bg-slate-800">
      <div className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400" style={{ width: percent + "%" }} />
    </div>
  );
}

export default Meter;
