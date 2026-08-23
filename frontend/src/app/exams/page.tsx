"use client";
import { Calendar, MapPin, Navigation } from "lucide-react";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";

const exams = [
  { subject:"Database Management System", date:"2026-09-10", time:"09:00 AM", room:"E-101", building:"Examination Block" },
  { subject:"Computer Networks", date:"2026-09-12", time:"09:00 AM", room:"E-101", building:"Examination Block" },
  { subject:"Software Engineering", date:"2026-09-15", time:"02:00 PM", room:"E-102", building:"Examination Block" },
];

export default function Exams(){
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader title="Examinations" subtitle="Upcoming exams — navigate to hall" />
      <div className="mt-6 space-y-3">
        {exams.map(e=>(
          <Card key={e.subject} className="p-4 flex gap-4">
            <span className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0"><Calendar className="w-5 h-5 text-indigo-600"/></span>
            <div className="flex-1">
              <div className="font-semibold text-zinc-900">{e.subject}</div>
              <div className="text-sm text-zinc-600">{e.date} • {e.time}</div>
              <div className="text-sm text-zinc-500 flex gap-1 items-center mt-1"><MapPin className="w-4 h-4"/>{e.room} • {e.building}</div>
            </div>
            <Link href="/navigation" className="self-center text-xs font-semibold bg-zinc-900 text-white px-3 py-2 rounded-full flex gap-1 items-center"><Navigation className="w-3 h-3"/> Navigate</Link>
          </Card>
        ))}
      </div>
    </div>
  )
}
