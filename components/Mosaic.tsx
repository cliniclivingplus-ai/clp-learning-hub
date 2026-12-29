import { Heartbeat, ForkKnife, Plant, Moon, Brain, FlowerLotus } from "@phosphor-icons/react/ssr";

/** Position and size of each topic, in percent, along a loose arc over the water. */
const TOPICS = [
  { icon: Heartbeat, x: 24, y: 24, size: 25 },
  { icon: FlowerLotus, x: 60, y: 15, size: 19 },
  { icon: Brain, x: 80, y: 39, size: 27 },
  { icon: ForkKnife, x: 43, y: 47, size: 31 },
  { icon: Moon, x: 17, y: 65, size: 20 },
  { icon: Plant, x: 68, y: 74, size: 24 },
];

/** The brand picture: health topics as glass lenses over the landscape. Decorative. */
export default function Mosaic({ className = "" }: { className?: string }) {
  return (
    <div className={`scene relative overflow-hidden rounded-[20px] min-h-[24rem] ${className}`} aria-hidden="true">
      {TOPICS.map(({ icon: TopicIcon, x, y, size }, i) => (
        <span
          key={i}
          className="glass pop-in absolute rounded-full aspect-square flex items-center justify-center"
          style={{ left: `${x}%`, top: `${y}%`, width: `${size}%`, translate: "-50% -50%", animationDelay: `${120 + i * 70}ms`, color: "var(--primary)" }}
        >
          <TopicIcon weight="fill" className="w-[44%] h-auto" />
        </span>
      ))}
    </div>
  );
}
