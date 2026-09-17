import math
import heapq
from typing import List, Dict, Tuple, Optional
from sqlalchemy.orm import Session
from app.models.indoor import NavigationNode, NavigationEdge

# Heuristic: euclidean distance between nodes (x,y) + floor penalty
# Prefer accessible path: filter edges if mode == accessible

def euclidean(n1: NavigationNode, n2: NavigationNode) -> float:
    dx = (n1.x or 0) - (n2.x or 0)
    dy = (n1.y or 0) - (n2.y or 0)
    # add floor penalty if different floor (estimated 15m per floor via stairs)
    floor_penalty = 0
    if n1.floor_id != n2.floor_id:
        # if we have building info, but fallback: assume floor diff * 15m
        # try to infer floor numbers via floor relation or building floors
        try:
            f1 = getattr(n1, 'floor_number', None) or 0
            f2 = getattr(n2, 'floor_number', None) or 0
            floor_penalty = abs((f1 or 0) - (f2 or 0)) * 15
        except:
            floor_penalty = 15
    return math.sqrt(dx*dx + dy*dy) + floor_penalty

def build_graph(db: Session, accessible_only: bool = False) -> Dict[int, List[Tuple[int, float, NavigationEdge]]]:
    query = db.query(NavigationEdge).filter(NavigationEdge.is_active == True)
    if accessible_only:
        query = query.filter(NavigationEdge.accessible == True)
    edges = query.all()
    graph: Dict[int, List[Tuple[int, float, NavigationEdge]]] = {}
    for e in edges:
        # Skip logical edges without measured distance — they represent
        # connectivity but cannot be used for geometric routing.
        if e.distance is None:
            continue
        if e.from_node_id not in graph:
            graph[e.from_node_id] = []
        graph[e.from_node_id].append((e.to_node_id, e.distance, e))
        # Add reverse edge for bidirectional outdoor paths
        if e.to_node_id not in graph:
            graph[e.to_node_id] = []
        graph[e.to_node_id].append((e.from_node_id, e.distance, e))
    return graph

def reconstruct_path(came_from: Dict[int, int], current: int) -> List[int]:
    path = [current]
    while current in came_from:
        current = came_from[current]
        path.append(current)
    path.reverse()
    return path

def a_star(db: Session, start_id: int, goal_id: int, accessible_only: bool = False):
    # Input validation
    if not isinstance(start_id, int) or not isinstance(goal_id, int):
        return None, "Node IDs must be integers"
    if start_id <= 0 or goal_id <= 0:
        return None, "Node IDs must be positive integers"
    graph = build_graph(db, accessible_only=accessible_only)
    nodes = {n.id: n for n in db.query(NavigationNode).filter(NavigationNode.is_active==True).all()}
    if start_id not in nodes:
        return None, f"Start node {start_id} not found"
    if goal_id not in nodes:
        return None, f"Goal node {goal_id} not found"
    start = nodes[start_id]
    goal = nodes[goal_id]
    open_set = []
    heapq.heappush(open_set, (0, start_id))
    came_from: Dict[int, int] = {}
    g_score: Dict[int, float] = {nid: float('inf') for nid in nodes}
    g_score[start_id] = 0
    f_score: Dict[int, float] = {nid: float('inf') for nid in nodes}
    f_score[start_id] = euclidean(start, goal)
    visited = set()
    while open_set:
        _, current = heapq.heappop(open_set)
        if current == goal_id:
            path_ids = reconstruct_path(came_from, current)
            # compute totals
            total_dist = 0
            total_time = 0
            steps = []
            floor_changes = 0
            stairs_used = False
            elevator_used = False
            for i in range(len(path_ids)-1):
                fr = path_ids[i]
                to = path_ids[i+1]
                # find edge
                edge = None
                for nid, dist, e in graph.get(fr, []):
                    if nid == to:
                        edge = e
                        break
                if edge:
                    total_dist += edge.distance
                    total_time += edge.estimated_time or (edge.distance / 1.4)
                    if edge.floor_change:
                        floor_changes += 1
                    if edge.edge_type and edge.edge_type.value == "STAIRS":
                        stairs_used = True
                    if edge.edge_type and edge.edge_type.value == "ELEVATOR":
                        elevator_used = True
                    fn = nodes[fr]
                    tn = nodes[to]
                    instr = f"Go from {fn.name or f'Node {fn.id}'} to {tn.name or f'Node {tn.id}'}"
                    if edge.floor_change:
                        if edge.edge_type and edge.edge_type.value == "ELEVATOR":
                            instr += " via elevator"
                        elif edge.edge_type and edge.edge_type.value == "STAIRS":
                            instr += " via stairs"
                        else:
                            instr += " (floor change)"
                    steps.append({
                        "from_node_id": fr,
                        "to_node_id": to,
                        "instruction": instr,
                        "distance_meters": edge.distance,
                        "duration_seconds": edge.estimated_time or (edge.distance/1.4),
                        "distance_text": f"{int(edge.distance)} m" if edge.distance<1000 else f"{edge.distance/1000:.1f} km",
                        "duration_text": f"{int((edge.estimated_time or edge.distance/1.4)//60)} min" if (edge.estimated_time or edge.distance/1.4)>=60 else f"{int(edge.estimated_time or edge.distance/1.4)} sec",
                        "edge_type": edge.edge_type.value if edge.edge_type else "WALKING",
                        "floor_change": edge.floor_change,
                        "accessible": edge.accessible
                    })
            return {
                "path_node_ids": path_ids,
                "path_nodes": [nodes[nid] for nid in path_ids],
                "path_coordinates": [
                    {"latitude": nodes[nid].latitude, "longitude": nodes[nid].longitude}
                    for nid in path_ids if nodes[nid].latitude and nodes[nid].longitude
                ],
                "distance_meters": total_dist,
                "duration_seconds": total_time,
                "steps": steps,
                "floor_changes": floor_changes,
                "stairs_used": stairs_used,
                "elevator_used": elevator_used
            }, None
        visited.add(current)
        for neighbor, dist, edge in graph.get(current, []):
            if neighbor in visited and g_score[neighbor] <= g_score[current] + dist:
                continue
            tentative_g = g_score[current] + dist
            if tentative_g < g_score[neighbor]:
                came_from[neighbor] = current
                g_score[neighbor] = tentative_g
                f_score[neighbor] = tentative_g + euclidean(nodes[neighbor], goal)
                heapq.heappush(open_set, (f_score[neighbor], neighbor))
    return None, "No path found"

def dijkstra(db: Session, start_id: int, goal_id: int, accessible_only: bool = False):
    # Input validation
    if not isinstance(start_id, int) or not isinstance(goal_id, int):
        return None, "Node IDs must be integers"
    if start_id <= 0 or goal_id <= 0:
        return None, "Node IDs must be positive integers"
    graph = build_graph(db, accessible_only=accessible_only)
    nodes = {n.id: n for n in db.query(NavigationNode).filter(NavigationNode.is_active==True).all()}
    if start_id not in nodes:
        return None, f"Start node {start_id} not found"
    if goal_id not in nodes:
        return None, f"Goal node {goal_id} not found"
    dist = {nid: float('inf') for nid in nodes}
    prev: Dict[int, int] = {}
    dist[start_id] = 0
    pq = [(0, start_id)]
    visited=set()
    while pq:
        d,u = heapq.heappop(pq)
        if u in visited:
            continue
        visited.add(u)
        if u == goal_id:
            break
        for v, w, e in graph.get(u, []):
            if accessible_only and not e.accessible:
                continue
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))
    if dist[goal_id] == float('inf'):
        return None, "No path found"
    path_ids = reconstruct_path(prev, goal_id)
    # Build steps similar to a_star
    total_dist = 0
    total_time = 0
    steps=[]
    floor_changes=0
    stairs_used=elevator_used=False
    for i in range(len(path_ids)-1):
        fr = path_ids[i]
        to = path_ids[i+1]
        edge = None
        for nid, d, e in graph.get(fr, []):
            if nid == to:
                edge=e
                break
        if edge:
            total_dist += edge.distance
            total_time += edge.estimated_time or (edge.distance/1.4)
            if edge.floor_change: floor_changes+=1
            if edge.edge_type and edge.edge_type.value=="STAIRS": stairs_used=True
            if edge.edge_type and edge.edge_type.value=="ELEVATOR": elevator_used=True
            fn=nodes[fr]; tn=nodes[to]
            instr=f"Go from {fn.name or f'Node {fn.id}'} to {tn.name or f'Node {tn.id}'}"
            if edge.floor_change:
                instr += " via elevator" if edge.edge_type and edge.edge_type.value=="ELEVATOR" else (" via stairs" if edge.edge_type and edge.edge_type.value=="STAIRS" else " (floor change)")
            steps.append({
                "from_node_id": fr,
                "to_node_id": to,
                "instruction": instr,
                "distance_meters": edge.distance,
                "duration_seconds": edge.estimated_time or (edge.distance/1.4),
                "distance_text": f"{int(edge.distance)} m" if edge.distance<1000 else f"{edge.distance/1000:.1f} km",
                "duration_text": f"{int((edge.estimated_time or edge.distance/1.4)//60)} min" if (edge.estimated_time or edge.distance/1.4)>=60 else f"{int(edge.estimated_time or edge.distance/1.4)} sec",
                "edge_type": edge.edge_type.value if edge.edge_type else "WALKING",
                "floor_change": edge.floor_change,
                "accessible": edge.accessible
            })
    return {
        "path_node_ids": path_ids,
        "path_nodes": [nodes[nid] for nid in path_ids],
        "path_coordinates": [
            {"latitude": nodes[nid].latitude, "longitude": nodes[nid].longitude}
            for nid in path_ids if nodes[nid].latitude and nodes[nid].longitude
        ],
        "distance_meters": total_dist,
        "duration_seconds": total_time,
        "steps": steps,
        "floor_changes": floor_changes,
        "stairs_used": stairs_used,
        "elevator_used": elevator_used
    }, None

def haversine(lat1, lon1, lat2, lon2):
    R=6371000
    import math
    phi1=math.radians(lat1); phi2=math.radians(lat2)
    dphi=math.radians(lat2-lat1); dlambda=math.radians(lon2-lon1)
    a=math.sin(dphi/2)**2 + math.cos(phi1)*math.cos(phi2)*math.sin(dlambda/2)**2
    return R*2*math.atan2(math.sqrt(a), math.sqrt(1-a))

def format_distance(m): return f"{int(m)} m" if m<1000 else f"{m/1000:.1f} km"
def format_duration(s):
    if s<60: return f"{int(s)} sec"
    mins=int(s//60)
    if mins<60: return f"{mins} min"
    hrs=mins//60; rem=mins%60
    return f"{hrs} hr {rem} min" if rem else f"{hrs} hr"

# Multi-floor + outdoor combined
def get_multifloor_route(db: Session, origin_node_id: int, dest_node_id: int, accessible_only: bool=False, algorithm: str="astar"):
    # Use a_star or dijkstra
    func = a_star if algorithm=="astar" else dijkstra
    result, err = func(db, origin_node_id, dest_node_id, accessible_only=accessible_only)
    if result:
        return result, None
    return None, err

def get_combined_route(db: Session, origin_node_id: Optional[int], dest_node_id: Optional[int], outdoor_origin=None, outdoor_dest=None, accessible_only=False):
    """
    If nodes are in different buildings, split into indoor->outdoor->indoor.
    Simplified: compute indoor to entrance + outdoor haversine + indoor from entrance
    outdoor_origin/dest are lat/lng tuples for building entrances if nodes are None
    """
    # For MVP, if both nodes exist try direct graph. If fails due to disconnected buildings, insert outdoor segment
    # We detect building_id difference
    from app.models.indoor import NavigationNode
    from app.models.building import Building
    result, err = a_star(db, origin_node_id, dest_node_id, accessible_only=accessible_only)
    if result:
        return result, None
    # If no path and different buildings, attempt via outdoor
    if origin_node_id and dest_node_id:
        o_node = db.query(NavigationNode).filter(NavigationNode.id==origin_node_id).first()
        d_node = db.query(NavigationNode).filter(NavigationNode.id==dest_node_id).first()
        if o_node and d_node and o_node.building_id != d_node.building_id:
            # find nearest ENTRANCE nodes per building
            o_entrance = db.query(NavigationNode).filter(NavigationNode.building_id==o_node.building_id, NavigationNode.node_type=="ENTRANCE", NavigationNode.is_active==True).first()
            d_entrance = db.query(NavigationNode).filter(NavigationNode.building_id==d_node.building_id, NavigationNode.node_type=="ENTRANCE", NavigationNode.is_active==True).first()
            if o_entrance and d_entrance:
                seg1, _ = a_star(db, origin_node_id, o_entrance.id, accessible_only=accessible_only)
                seg2, _ = a_star(db, d_entrance.id, dest_node_id, accessible_only=accessible_only)
                # outdoor distance between entrances
                # use entrance lat/lng or building lat/lng fallback
                o_lat = o_entrance.latitude
                o_lng = o_entrance.longitude
                d_lat = d_entrance.latitude
                d_lng = d_entrance.longitude
                if o_lat is None or d_lat is None:
                    ob = db.query(Building).filter(Building.id==o_node.building_id).first()
                    dbld = db.query(Building).filter(Building.id==d_node.building_id).first()
                    o_lat = o_lat or (ob.latitude if ob else 0)
                    o_lng = o_lng or (ob.longitude if ob else 0)
                    d_lat = d_lat or (dbld.latitude if dbld else 0)
                    d_lng = d_lng or (dbld.longitude if dbld else 0)
                outdoor_dist = haversine(o_lat, o_lng, d_lat, d_lng)
                outdoor_time = outdoor_dist / 1.4
                # combine
                steps=[]
                total_dist=0; total_time=0; floor_changes=0
                stairs=False; elevator=False
                if seg1:
                    steps.extend(seg1["steps"])
                    total_dist+=seg1["distance_meters"]; total_time+=seg1["duration_seconds"]; floor_changes+=seg1["floor_changes"]; stairs|=seg1["stairs_used"]; elevator|=seg1["elevator_used"]
                # outdoor step
                steps.append({
                    "from_node_id": o_entrance.id,
                    "to_node_id": d_entrance.id,
                    "instruction": f"Exit {o_entrance.name or 'building'} and walk outdoors to {d_entrance.name or 'destination building'}",
                    "distance_meters": outdoor_dist,
                    "duration_seconds": outdoor_time,
                    "distance_text": format_distance(outdoor_dist),
                    "duration_text": format_duration(outdoor_time),
                    "edge_type": "OUTDOOR",
                    "floor_change": False,
                    "accessible": True
                })
                total_dist+=outdoor_dist; total_time+=outdoor_time
                if seg2:
                    steps.extend(seg2["steps"])
                    total_dist+=seg2["distance_meters"]; total_time+=seg2["duration_seconds"]; floor_changes+=seg2["floor_changes"]; stairs|=seg2["stairs_used"]; elevator|=seg2["elevator_used"]
                # build path ids
                path_ids=[]
                if seg1: path_ids.extend(seg1["path_node_ids"])
                # ensure outdoor connection ids are contiguous
                if seg2:
                    # avoid duplicate entrance nodes
                    if path_ids and path_ids[-1]==o_entrance.id:
                        pass
                    else:
                        if o_entrance.id not in path_ids: path_ids.append(o_entrance.id)
                    if d_entrance.id not in path_ids: path_ids.append(d_entrance.id)
                    # seg2 includes d_entrance as start, so skip first
                    path_ids.extend(seg2["path_node_ids"][1:])
                else:
                    path_ids.extend([o_entrance.id, d_entrance.id])
                all_nodes = {n.id:n for n in db.query(NavigationNode).filter(NavigationNode.id.in_(path_ids)).all()}
                return {
                    "path_node_ids": path_ids,
                    "path_nodes": [all_nodes.get(nid) for nid in path_ids if nid in all_nodes],
                    "distance_meters": total_dist,
                    "duration_seconds": total_time,
                    "steps": steps,
                    "floor_changes": floor_changes,
                    "stairs_used": stairs,
                    "elevator_used": elevator,
                    "is_multibuilding": True,
                    "outdoor_distance": outdoor_dist
                }, None
    return None, err or "No route found"
