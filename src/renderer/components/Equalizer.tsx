interface EqualizerProps {
  active: boolean;
  bars?: number;
  height?: number;
}

const DURATIONS = [0.72, 0.58, 0.84, 0.64, 0.78];
const DELAYS = [0, 0.18, 0.08, 0.28, 0.14];

export function Equalizer({ active, bars = 4, height = 14 }: EqualizerProps) {
  return (
    <div className="flex items-end gap-[2.5px]" style={{ height }}>
      {Array.from({ length: bars }).map((_, i) => (
        <span
          key={i}
          className={
            active
              ? 'vanta-eq-bar block w-[2.5px] rounded-full bg-vanta-orange'
              : 'block w-[2.5px] rounded-full bg-vanta-orange opacity-45'
          }
          style={
            active
              ? {
                  height: `${height}px`,
                  animationDuration: `${DURATIONS[i % DURATIONS.length]}s`,
                  animationDelay: `${DELAYS[i % DELAYS.length]}s`,
                }
              : { height: '3px' }
          }
        />
      ))}
    </div>
  );
}
