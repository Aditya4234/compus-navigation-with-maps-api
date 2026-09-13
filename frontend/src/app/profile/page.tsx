"use client";
import { useAuth } from "@/hooks/useAuth";
export default function Profile(){
  const {user}=useAuth();
  if(!user) return <div className="p-8">Please login</div>;
  const displayName = user.name || user.email || "Campus User";
  return (
    <div className="max-w-md mx-auto mt-10 bg-white p-6 rounded-xl border">
      <h1 className="text-xl font-bold">Profile</h1>
      <div className="mt-4 flex items-center gap-3">
        <span className="w-12 h-12 rounded-full bg-indigo-600 text-white flex items-center justify-center font-semibold text-sm">{(displayName.split(" ")[0][0] || "U").toUpperCase()}</span>
        <div>
          <div className="font-semibold">{displayName}</div>
          <div className="text-xs text-zinc-500">{user.role}</div>
        </div>
      </div>
      <div className="mt-4 space-y-2 text-sm">
        <div><span className="font-medium">Name:</span> {displayName}</div>
        <div><span className="font-medium">Email:</span> {user.email || "N/A"}</div>
        <div><span className="font-medium">Role:</span> {user.role || "N/A"}</div>
      </div>
    </div>
  )
}
