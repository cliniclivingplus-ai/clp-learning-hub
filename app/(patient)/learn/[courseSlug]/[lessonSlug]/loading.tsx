export default function Loading() {
  return (
    <div className="page-width py-6">
      <div className="skeleton h-4 w-64 rounded-lg mb-6" />
      <div className="skeleton h-10 w-80 max-w-full rounded-lg mb-6" />
      <div className="skeleton rounded-[24px] mb-6" style={{ aspectRatio: "16/9" }} />
      <div className="skeleton h-10 w-full rounded-xl" />
    </div>
  );
}
