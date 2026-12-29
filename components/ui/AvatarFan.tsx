import Avatar from "./Avatar";

/** A few people, overlapped. Pointing at them fans the stack open. */
export default function AvatarFan({ names, max = 5, size = 34 }: { names: string[]; max?: number; size?: number }) {
  const shown = names.slice(0, max);
  return (
    <span className="fan">
      {shown.map((name, i) => (
        <span key={`${name}-${i}`} title={name}><Avatar name={name} size={size} /></span>
      ))}
      {names.length > max && (
        <span
          className="flex items-center justify-center text-[12px] font-semibold"
          style={{ width: size, height: size, background: "var(--background)", color: "var(--foreground-secondary)" }}
        >
          +{names.length - max}
        </span>
      )}
    </span>
  );
}
