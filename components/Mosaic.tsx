import { Heartbeat, ForkKnife, Plant, Moon, Brain, FlowerLotus } from "@phosphor-icons/react/ssr";

const ICONS = [Heartbeat, FlowerLotus, Brain, ForkKnife, Moon, Plant];

/** The brand picture: health topics as panes of glass over colour. Decorative. */
export default function Mosaic({ className = "" }: { className?: string }) {
  return (
    <div
      className={`ink-surface rounded-[20px] overflow-hidden grid grid-cols-3 gap-3 sm:gap-4 p-6 sm:p-10 ${className}`}
      style={{ border: "1px solid rgba(255,255,255,0.22)" }}
      aria-hidden="true"
    >
      {ICONS.map((TopicIcon, i) => (
        <div key={i} className="glass aspect-square rounded-2xl flex items-center justify-center">
          <TopicIcon weight="duotone" color="white" className="w-2/5 h-auto" />
        </div>
      ))}
    </div>
  );
}
