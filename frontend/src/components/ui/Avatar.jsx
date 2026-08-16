const sizeClass = {
  sm: "w-8 h-8",
  md: "w-10 h-10",
  lg: "w-12 h-12",
  xl: "w-16 h-16",
  "2xl": "w-64 h-64",
};

const Avatar = ({ src, alt = "", size = "md", online, className = "" }) => (
  <div className={`relative shrink-0 ${className}`}>
    <img
      src={src || "/avatar.png"}
      alt={alt}
      className={`${sizeClass[size] || sizeClass.md} rounded-full object-cover`}
    />
    {online && (
      <span
        className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-success ring-2 ring-base-100"
        title="Online"
      />
    )}
  </div>
);

export default Avatar;
