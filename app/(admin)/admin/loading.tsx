export default function Loading() {
  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      <div className="skeleton h-10 w-56 rounded-xl mb-3" />
      <div className="skeleton h-4 w-72 rounded-lg mb-8" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 mb-8">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-36 rounded-[24px]" />)}
      </div>
      <div className="space-y-3">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-20 rounded-[24px]" />)}
      </div>
    </div>
  );
}
