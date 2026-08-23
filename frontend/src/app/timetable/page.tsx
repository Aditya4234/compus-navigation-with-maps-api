"use client";
import { Clock, MapPin, Navigation } from "lucide-react";
import Link from "next/link";
import { Card, PageHeader, EmptyState } from "@/components/ui";

const today = [
  { time:"09:00 AM", subject:"Database Management System", room:"B-204", building:"Block B", faculty:"Prof. Sharma", type:"LABORATORY" },
  { time:"11:00 AM", subject:"Computer Networks", room:"A-101", building:"Block A", faculty:"Dr. Verma", type:"CLASSROOM" },
  { time:"02:00 PM", subject:"Software Engineering", room:"B-205", building:"Block B", faculty:"Prof. Singh", type:"CLASSROOM" },
];

export default function Timetable(){
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader title="Timetable" subtitle="Today's classes — MUIT Lucknow" action={<Link href="/map" className="text-sm font-medium border px-4 py-2 rounded-full bg-white">View Map</Link>} />
      <div className="mt-6 space-y-3">
        {today.map(c=>(
          <Card key={c.time} className="p-4 flex gap-4 items-start">
            <div className="w-20 shrink-0 text-center">
              <div className="text-sm font-bold text-zinc-900">{c.time}</div>
              <div className="text-xs text-zinc-500">{c.type}</div>
            </div>
            <div className="flex-1">
              <div className="font-semibold text-zinc-900">{c.subject}</div>
              <div className="text-sm text-zinc-600 flex gap-2 items-center mt-1"><MapPin className="w-4 h-4 text-zinc-400"/>{c.room} • {c.building} <span className="text-zinc-400">•</span> {c.faculty}</div>
            </div>
            <Link href={`/navigation?to=${encodeURIComponent(c.room)}`} className="shrink-0 text-xs font-semibold bg-zinc-900 text-white px-3 py-2 rounded-full flex gap-1 items-center"><Navigation className="w-3 h-3"/> Navigate</Link>
          </Card>
        ))}
      </div>
      <div className="mt-6 text-xs text-zinc-500">Rooms are searchable in Map — e.g. “B-204”, “Block B”.</div>
    </div>
  )
}
