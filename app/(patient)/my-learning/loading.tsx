export default function Loading() {
  return (
    <div className="page-width py-10">
      <div className="skeleton h-10 w-72 rounded-lg mb-2" />
      <div className="skeleton h-4 w-64 rounded-lg mb-8" />
      <div className="space-y-5">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-48 rounded-[24px]" />)}
      </div>
    </div>
  );
}
