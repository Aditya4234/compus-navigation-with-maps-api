import { navigationAPI, indoorAPI } from "@/lib/api";
export const navigationService = {
  route: (origin:{latitude:number;longitude:number}, destination:{latitude:number;longitude:number}, travel_mode="WALK") => navigationAPI.route({origin,destination,travel_mode}).then(r=>r.data),
  history: () => navigationAPI.history().then(r=>r.data),
};
