import Link from "next/link";

export default function Header({
  title,
  backHref,
  action,
}: {
  title: string;
  backHref?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 flex min-h-14 items-center gap-2 border-b border-line bg-bg px-2">
      {backHref && (
        <Link
          href={backHref}
          data-back // 안드로이드 뒤로가기가 누른다 (MainActivity.java)
          aria-label="뒤로"
          className="flex size-11 items-center justify-center text-xl"
        >
          ←
        </Link>
      )}
      <h1 className="flex-1 truncate px-2 text-lg font-bold">{title}</h1>
      {action}
    </header>
  );
}
