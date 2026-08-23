"use client";
import { useAuth } from "@/hooks/useAuth";
export default function Profile(){
  const {user}=useAuth();
  if(!user) return <div className="p-8">Please login</div>;
  return (
    <div className="max-w-md mx-auto mt-10 bg-white p-6 rounded-xl border">
      <h1 className="text-xl font-bold">Profile</h1>
      <div className="mt-4 space-y-2 text-sm">
        <div><span className="font-medium">Name:</span> {user.name}</div>
        <div><span className="font-medium">Email:</span> {user.email}</div>
        <div><span className="font-medium">Role:</span> {user.role}</div>
      </div>
    </div>
  )
}
