export function Logo({ size = "md" }: { size?: "sm" | "md" }) {
  const iconSize = size === "sm" ? 28 : 32;
  const textClass = size === "sm" ? "text-[20px]" : "text-[22px]";

  return (
    <span className="inline-flex items-center gap-2.5">
      <img
        src="/brand/qveyra-mark.png"
        alt=""
        width={iconSize}
        height={iconSize}
        aria-hidden="true"
        className="shrink-0 object-contain"
        style={{ width: iconSize, height: iconSize }}
      />
      <span className={`font-heading font-bold tracking-tight text-foreground ${textClass}`}>
        Qveyra
      </span>
    </span>
  );
}
