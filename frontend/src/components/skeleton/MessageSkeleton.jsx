const MessageSkeleton = ({ rows = 6 }) => (
  <div className="flex flex-1 flex-col gap-4 overflow-hidden p-6" aria-hidden>
    {Array.from({ length: rows }).map((_, idx) => (
      <div
        key={idx}
        className={`flex items-end gap-3 ${idx % 2 ? "justify-end" : "justify-start"}`}
      >
        <div className="skeleton size-10 shrink-0 rounded-full" />
        <div className="skeleton h-16 w-2/5 rounded-2xl" />
      </div>
    ))}
  </div>
);

export default MessageSkeleton;
