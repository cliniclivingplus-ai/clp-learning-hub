export default function Loading() {
  return (
    <div className="page-width pt-5 pb-14">
      <div className="skeleton h-4 w-24 rounded-lg mb-4" />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] gap-6 items-start">
        <div className="skeleton h-48 rounded-[24px]" />
        <div className="skeleton h-56 rounded-[24px] lg:row-span-2" />
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-16 rounded-[24px]" />)}
        </div>
      </div>
    </div>
  );
}
