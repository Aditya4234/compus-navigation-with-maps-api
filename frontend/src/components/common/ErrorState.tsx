"use client";
export default function ErrorState({message, onRetry}:{message:string;onRetry?:()=>void}){
  return <div className="bg-white border rounded-2xl p-6 text-center" role="alert"><div className="text-sm font-semibold">{message}</div>{onRetry && <button onClick={onRetry} className="mt-3 text-xs bg-zinc-900 text-white px-4 py-2 rounded-full hover:bg-zinc-800">Retry</button>}</div>;
}
