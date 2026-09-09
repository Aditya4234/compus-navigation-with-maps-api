export default function EmptyState({message, hint}:{message:string;hint?:string}){
  return <div className="bg-white border rounded-2xl p-6 text-center"><div className="text-sm font-semibold">{message}</div>{hint && <div className="text-xs text-zinc-500 mt-1">{hint}</div>}</div>;
}
