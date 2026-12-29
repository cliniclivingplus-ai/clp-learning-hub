export default function Loading() {
  return (
    <div className="page-width py-10 md:py-14">
      <div className="skeleton h-10 w-80 max-w-full rounded-lg mb-3" />
      <div className="skeleton h-4 w-96 max-w-full rounded-lg mb-8" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-72 rounded-[24px]" />)}
      </div>
    </div>
  );
}
