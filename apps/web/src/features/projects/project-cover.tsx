const COVERS = [
  ["#ffd3c2", "#8f2d10"],
  ["#bcd7ff", "#1d3f8f"],
  ["#bfe8cf", "#14573a"],
  ["#d5ccff", "#43329c"],
  ["#ffe08a", "#6b4a00"],
  ["#ffc9dc", "#8d1f4c"],
] as const;

const coverOf = (name: string) => COVERS[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % COVERS.length]!;

export function ProjectCover({ name }: { name: string }) {
  const [ground, ink] = coverOf(name);
  return (
    <div aria-hidden className="flex h-32 items-end justify-center overflow-hidden px-8 pt-7" style={{ background: ground }}>
      <div className="flex h-full w-full flex-col rounded-t-lg bg-white shadow-float">
        <div className="flex gap-1 p-2.5">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="size-1.5 rounded-full opacity-40" style={{ background: ink }} />
          ))}
        </div>
        <div className="flex items-center gap-3 px-4 pt-1">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg text-xl font-semibold uppercase" style={{ background: ground, color: ink }}>
            {name.trim().slice(0, 1)}
          </span>
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-2 w-3/5 rounded-full opacity-70" style={{ background: ink }} />
            <span className="h-2 w-2/5 rounded-full" style={{ background: ground }} />
          </span>
        </div>
      </div>
    </div>
  );
}
