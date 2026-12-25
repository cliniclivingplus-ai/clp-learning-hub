import { Heartbeat, ForkKnife, Plant, Moon, Brain, FlowerLotus } from "@phosphor-icons/react/ssr";

const QUARTER = ["rounded-tl-full", "rounded-tr-full", "rounded-br-full", "rounded-bl-full"];

type Tile = { bg: string; shape?: string; corner?: number; icon?: typeof Plant };

const TILES: Tile[] = [
  { bg: "--pop-rose", icon: Heartbeat },
  { bg: "--highlight", shape: "--pop-amber", corner: 0 },
  { bg: "--pop-blue", shape: "--deep-blue", corner: 2 },
  { bg: "--pop-teal", shape: "--highlight", corner: 1 },
  { bg: "--pop-purple", icon: FlowerLotus },
  { bg: "--pop-amber", icon: ForkKnife },
  { bg: "--pop-indigo", icon: Moon },
  { bg: "--pop-rose", shape: "--deep-rose", corner: 3 },
  { bg: "--deep-teal", icon: Plant },
  { bg: "--pop-amber", shape: "--pop-rose", corner: 2 },
  { bg: "--pop-blue", icon: Brain },
  { bg: "--highlight", shape: "--pop-purple", corner: 1 },
];

/** The brand picture: a quilt of colour tiles and health icons. Decorative. */
export default function Mosaic({ className = "" }: { className?: string }) {
  return (
    <div className={`grid grid-cols-4 rounded-[28px] overflow-hidden ${className}`} aria-hidden="true">
      {TILES.map((t, i) => {
        const TileIcon = t.icon;
        return (
          <div key={i} className="aspect-square flex items-center justify-center" style={{ background: `var(${t.bg})` }}>
            {TileIcon
              ? <TileIcon weight="fill" color="white" className="w-1/2 h-auto" />
              : <span className={`w-full h-full ${QUARTER[t.corner ?? 0]}`} style={{ background: `var(${t.shape})` }} />}
          </div>
        );
      })}
    </div>
  );
}
