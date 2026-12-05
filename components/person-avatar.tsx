// A round badge with someone's initials, e.g. "AR" for Ali Raza.
export function PersonAvatar({ name, tone, size = "md" }: { name: string; tone: string; size?: "md" | "lg" }) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join("") || "?";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${
        size === "lg" ? "size-11 text-[15px]" : "size-10 text-sm"
      } ${tone}`}
    >
      {initials}
    </span>
  );
}
