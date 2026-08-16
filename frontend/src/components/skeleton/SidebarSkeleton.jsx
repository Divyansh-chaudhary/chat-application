import { Users } from "lucide-react";

const SidebarSkeleton = ({ count = 8 }) => (
  <div className="space-y-3 px-2 py-2" aria-hidden>
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="flex items-center gap-3">
        <div className="skeleton size-11 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="skeleton h-4 w-28" />
          <div className="skeleton h-3 w-20" />
        </div>
      </div>
    ))}
  </div>
);

export default SidebarSkeleton;
