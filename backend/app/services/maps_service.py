import math
import httpx
from typing import List, Dict, Any
from app.core.config import settings
from app.schemas.navigation import TravelMode

def haversine(lat1, lon1, lat2, lon2):
    R = 6371000
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi/2)**2 + math.cos(phi1)*math.cos(phi2)*math.sin(dlambda/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    return R * c

def format_distance(meters: float) -> str:
    if meters < 1000:
        return f"{int(meters)} m"
    else:
        return f"{meters/1000:.1f} km"

def format_duration(seconds: float) -> str:
    if seconds < 60:
        return f"{int(seconds)} sec"
    mins = int(seconds // 60)
    if mins < 60:
        return f"{mins} min"
    hrs = mins // 60
    rem = mins % 60
    return f"{hrs} hr {rem} min" if rem else f"{hrs} hr"

# Walking speed approx 1.4 m/s, driving 11 m/s, bicycle 4.2 m/s, transit 6 m/s
SPEEDS = {
    TravelMode.WALK: 1.4,
    TravelMode.DRIVE: 11.0,
    TravelMode.BICYCLE: 4.2,
    TravelMode.TRANSIT: 6.0,
}

async def get_route(origin_lat, origin_lng, dest_lat, dest_lng, travel_mode: TravelMode):
    """
    Try Google Routes API if key is configured, otherwise fallback to haversine calculation.
    This keeps app working without billing enabled.
    """
    api_key = settings.GOOGLE_MAPS_API_KEY
    # If demo key or not set, use fallback
    if not api_key or api_key == "demo_key" or api_key == "demo_key_replace_with_real" or "your_google" in api_key:
        distance = haversine(origin_lat, origin_lng, dest_lat, dest_lng)
        speed = SPEEDS.get(travel_mode, 1.4)
        duration = distance / speed if speed else distance / 1.4
        # Generate simple step
        steps = [
            {
                "instruction": f"Head towards destination ({travel_mode.value.lower()} mode)",
                "distance_meters": distance,
                "duration_seconds": duration,
                "distance_text": format_distance(distance),
                "duration_text": format_duration(duration),
            }
        ]
        # Simple polyline placeholder (encoded would be ideal but empty is fine for fallback)
        return {
            "distance_meters": distance,
            "duration_seconds": duration,
            "distance_text": format_distance(distance),
            "duration_text": format_duration(duration),
            "steps": steps,
            "polyline": ""
        }

    # Real Google Routes API call
    url = "https://routes.googleapis.com/directions/v2:computeRoutes"
    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": api_key,
        "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.steps"
    }
    # Map travelMode to Google format
    mode_map = {
        TravelMode.WALK: "WALK",
        TravelMode.DRIVE: "DRIVE",
        TravelMode.BICYCLE: "BICYCLE",
        TravelMode.TRANSIT: "TRANSIT",
    }
    body = {
        "origin": {"location": {"latLng": {"latitude": origin_lat, "longitude": origin_lng}}},
        "destination": {"location": {"latLng": {"latitude": dest_lat, "longitude": dest_lng}}},
        "travelMode": mode_map.get(travel_mode, "WALK"),
        "computeAlternativeRoutes": False,
        "languageCode": "en-US",
        "units": "METRIC"
    }
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(url, headers=headers, json=body)
            if resp.status_code != 200:
                # fallback
                distance = haversine(origin_lat, origin_lng, dest_lat, dest_lng)
                speed = SPEEDS.get(travel_mode, 1.4)
                duration = distance / speed
                return {
                    "distance_meters": distance,
                    "duration_seconds": duration,
                    "distance_text": format_distance(distance),
                    "duration_text": format_duration(duration),
                    "steps": [],
                    "polyline": ""
                }
            data = resp.json()
            routes = data.get("routes", [])
            if not routes:
                distance = haversine(origin_lat, origin_lng, dest_lat, dest_lng)
                speed = SPEEDS.get(travel_mode, 1.4)
                duration = distance / speed
                return {
                    "distance_meters": distance,
                    "duration_seconds": duration,
                    "distance_text": format_distance(distance),
                    "duration_text": format_duration(duration),
                    "steps": [],
                    "polyline": ""
                }
            route = routes[0]
            distance = route.get("distanceMeters", haversine(origin_lat, origin_lng, dest_lat, dest_lng))
            duration_str = route.get("duration", "0s")  # e.g. "600s"
            try:
                duration = float(duration_str.replace("s", ""))
            except:
                duration = distance / SPEEDS.get(travel_mode, 1.4)
            polyline = route.get("polyline", {}).get("encodedPolyline", "")
            steps = []
            legs = route.get("legs", [])
            for leg in legs:
                for s in leg.get("steps", []):
                    steps.append({
                        "instruction": s.get("navigationInstruction", {}).get("instructions", "Continue"),
                        "distance_meters": s.get("distanceMeters", 0),
                        "duration_seconds": float(s.get("staticDuration", "0s").replace("s","")) if isinstance(s.get("staticDuration"), str) else 0,
                        "distance_text": format_distance(s.get("distanceMeters", 0)),
                        "duration_text": format_duration(float(s.get("staticDuration", "0s").replace("s","")) if isinstance(s.get("staticDuration"), str) else 0),
                    })
            return {
                "distance_meters": float(distance),
                "duration_seconds": float(duration),
                "distance_text": format_distance(float(distance)),
                "duration_text": format_duration(float(duration)),
                "steps": steps,
                "polyline": polyline
            }
    except Exception as e:
        distance = haversine(origin_lat, origin_lng, dest_lat, dest_lng)
        speed = SPEEDS.get(travel_mode, 1.4)
        duration = distance / speed
        return {
            "distance_meters": distance,
            "duration_seconds": duration,
            "distance_text": format_distance(distance),
            "duration_text": format_duration(duration),
            "steps": [],
            "polyline": ""
        }
