export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 text-xl font-bold tracking-tight ${className}`}>
      <span
        aria-hidden="true"
        className="flex size-9 items-center justify-center rounded-lg bg-indigo-600 text-white"
      >
        d.
      </span>
      Dashboard
    </span>
  );
}
