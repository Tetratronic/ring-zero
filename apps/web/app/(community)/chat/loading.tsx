import { Skeleton } from "@/components/ui/skeleton";

export default function ChatLoading() {
  return (
    <main className="flex h-[calc(100dvh-4rem)] min-h-0 min-w-0 flex-none overflow-hidden">
      <section
        aria-label="Loading conversations"
        aria-busy="true"
        className="flex min-h-0 w-full min-w-0 flex-col border-r border-border/60 md:w-80 md:shrink-0"
      >
        <header className="flex min-h-16 items-center justify-between border-b border-border/60 px-4 sm:px-5">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="h-8 w-20" />
        </header>
        <div className="space-y-4 p-4">
          {[1, 2, 3, 4, 5].map((key) => (
            <div key={key} className="flex items-center gap-3">
              <Skeleton className="size-11 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="hidden min-h-0 min-w-0 flex-1 items-center justify-center p-4 md:flex">
        <Skeleton className="size-full rounded-xl opacity-30" />
      </section>
    </main>
  );
}
