import { locationsAPI, buildingsAPI, campusesAPI } from "@/lib/api";
export const locationService = {
  list: () => locationsAPI.list().then(r=>r.data),
  get: (id:number) => locationsAPI.get(id).then(r=>r.data),
  search: (q:string) => locationsAPI.search(q).then(r=>r.data),
  nearby: (lat:number,lng:number,radius?:number) => locationsAPI.nearby(lat,lng,radius).then(r=>r.data),
};
