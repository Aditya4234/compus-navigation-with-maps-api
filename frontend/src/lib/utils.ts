export function cn(...classes: (string|boolean|undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
export const categories = [
  "All","BUILDING","DEPARTMENT","CLASSROOM","LABORATORY","LIBRARY","HOSTEL","FOOD","PARKING","MEDICAL","SPORTS","ADMINISTRATION","EXAMINATION","OTHER"
];
export const categoryColors: Record<string,string> = {
  BUILDING: "bg-blue-500",
  DEPARTMENT: "bg-purple-500",
  CLASSROOM: "bg-green-500",
  LABORATORY: "bg-orange-500",
  LIBRARY: "bg-indigo-500",
  HOSTEL: "bg-pink-500",
  FOOD: "bg-amber-500",
  PARKING: "bg-gray-500",
  MEDICAL: "bg-red-500",
  SPORTS: "bg-emerald-500",
  ADMINISTRATION: "bg-slate-700",
  EXAMINATION: "bg-yellow-600",
  OTHER: "bg-zinc-500",
};
