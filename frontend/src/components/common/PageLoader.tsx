type PageLoaderProps = { label?: string };

export default function PageLoader({ label }: PageLoaderProps) {
  return (
    <div className="fixed inset-0 z-[9999] flex h-screen w-full flex-col items-center justify-center gap-6 bg-background">
      <div className="relative flex items-center justify-center">
        <div className="absolute -inset-10 rounded-full bg-primary/5 blur-3xl" />
        <img
          src="/assets/brand.png"
          alt="TrufBook"
          width={240}
          height={62}
          className="relative h-12 w-auto sm:h-14"
        />
      </div>

      <div className="flex items-center gap-1.5">
        <span className="h-2 w-2 animate-[dot-pulse_1.4s_ease-in-out_infinite] rounded-full bg-primary [animation-delay:-0.28s]" />
        <span className="h-2 w-2 animate-[dot-pulse_1.4s_ease-in-out_infinite] rounded-full bg-primary [animation-delay:-0.14s]" />
        <span className="h-2 w-2 animate-[dot-pulse_1.4s_ease-in-out_infinite] rounded-full bg-primary [animation-delay:0s]" />
      </div>

      {label ? (
        <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">
          {label}
        </p>
      ) : null}
    </div>
  );
}
