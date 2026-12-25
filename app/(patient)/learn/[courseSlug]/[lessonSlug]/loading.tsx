export default function Loading() {
  return (
    <div className="max-w-[90rem] mx-auto px-4 sm:px-6 py-6">
      <div className="skeleton h-4 w-64 rounded-lg mb-6" />
      <div className="skeleton h-8 w-80 rounded-lg mb-6" />
      <div className="skeleton rounded-2xl mb-6" style={{ aspectRatio: "16/9" }} />
      <div className="skeleton h-10 w-full rounded-xl" />
    </div>
  );
}
