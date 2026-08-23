import { ReactNode, ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Button({className, variant="primary", size="md", ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {variant?: "primary"|"secondary"|"ghost"|"outline", size?: "sm"|"md"|"lg"}){
  const base="inline-flex items-center justify-center font-medium rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50";
  const variants={
    primary:"bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm",
    secondary:"bg-zinc-900 text-white hover:bg-zinc-800",
    ghost:"hover:bg-zinc-100 text-zinc-700",
    outline:"border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-900"
  };
  const sizes={sm:"px-3 py-1.5 text-xs", md:"px-4 py-2.5 text-sm", lg:"px-6 py-3 text-sm"};
  return <button className={cn(base, variants[variant], sizes[size], className)} {...props} />
}
export function Card({className, children, hover=false}: {className?:string, children:ReactNode, hover?:boolean}){
  return <div className={cn("bg-white border border-zinc-200 rounded-2xl shadow-sm", hover && "hover:shadow-md hover:border-zinc-300 transition-all", className)}>{children}</div>
}
export function Badge({children, className}: {children:ReactNode, className?:string}){
  return <span className={cn("inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-900 text-white", className)}>{children}</span>
}
export function Input(props: React.InputHTMLAttributes<HTMLInputElement>){
  return <input {...props} className={cn("w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent placeholder:text-zinc-400", props.className)} />
}
export function PageHeader({title, subtitle, action}: {title:string, subtitle?:string, action?:ReactNode}){
  return <div className="flex items-start justify-between gap-4"><div><h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900">{title}</h1>{subtitle && <p className="text-sm text-zinc-500 mt-1">{subtitle}</p>}</div>{action}</div>
}
export function SectionHeader({title, action}: {title:string, action?:ReactNode}){
  return <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-zinc-900">{title}</h2>{action}</div>
}
export function Skeleton({className}:{className?:string}){ return <div className={cn("animate-pulse bg-zinc-200 rounded", className)}/> }
export function EmptyState({icon:Icon, title, desc, action}: {icon:any, title:string, desc:string, action?:ReactNode}){
  return <div className="bg-white border border-dashed border-zinc-200 rounded-2xl p-10 text-center"><div className="w-10 h-10 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-center mx-auto"><Icon className="w-5 h-5 text-zinc-400"/></div><div className="mt-3 font-semibold text-zinc-900">{title}</div><div className="text-sm text-zinc-500 mt-1">{desc}</div>{action && <div className="mt-4">{action}</div>}</div>
}
export function ErrorState({title, desc, retry}: {title:string, desc:string, retry?:()=>void}){
  return <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center"><div className="font-semibold text-red-800">{title}</div><div className="text-sm text-red-700 mt-1">{desc}</div>{retry && <button onClick={retry} className="mt-3 text-sm font-medium bg-white border border-red-200 px-4 py-2 rounded-full">Try again</button>}</div>
}
