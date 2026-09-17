"""GPS ↔ Canvas coordinate transformation using affine transform from calibration points."""
import math
from typing import List, Tuple, Optional, Dict, Any
import numpy as np


class CalibrationError(Exception):
    pass


class AffineTransform:
    """2D affine transform: maps GPS (lat,lng) to/from canvas (x,y) coordinates.

    Uses least-squares fitting for 2+ control points.
    Forward:  canvas = M_fwd @ [lng, lat, 1]
    Inverse:  [lng, lat] = M_inv @ [x, y, 1]
    """

    def __init__(self):
        self.m_forward: Optional[np.ndarray] = None  # 2x3: canvas = M_fwd @ [lng, lat, 1]
        self.m_inverse: Optional[np.ndarray] = None  # 2x3: [lng, lat] = M_inv @ [x, y, 1]
        self.residual: float = 0.0
        self.num_points: int = 0

    def fit_gps_to_canvas(self, gps_points: List[Tuple[float, float]], canvas_points: List[Tuple[float, float]]) -> None:
        """Fit transform from GPS (lat, lng) → canvas (x, y).

        Args:
            gps_points: List of (latitude, longitude) tuples
            canvas_points: List of (x, y) tuples

        Raises:
            CalibrationError: If insufficient points or degenerate configuration
        """
        if len(gps_points) != len(canvas_points):
            raise CalibrationError("GPS and canvas point counts must match")
        if len(gps_points) < 2:
            raise CalibrationError("At least 2 calibration points required")

        self.num_points = len(gps_points)
        n = len(gps_points)

        # Forward: canvas = A @ [lng, lat, 1]
        A = np.zeros((n, 3))
        bx = np.zeros(n)
        by = np.zeros(n)
        for i, ((lat, lng), (cx, cy)) in enumerate(zip(gps_points, canvas_points)):
            A[i] = [lng, lat, 1.0]
            bx[i] = cx
            by[i] = cy

        try:
            coeffs_x, _, _, _ = np.linalg.lstsq(A, bx, rcond=None)
            coeffs_y, _, _, _ = np.linalg.lstsq(A, by, rcond=None)
        except np.linalg.LinAlgError as e:
            raise CalibrationError(f"Singular matrix in forward transform: {e}")

        self.m_forward = np.array([coeffs_x, coeffs_y])

        # Inverse: [lng, lat] = B @ [x, y, 1]
        B = np.zeros((n, 3))
        blat = np.zeros(n)
        blng = np.zeros(n)
        for i, ((lat, lng), (cx, cy)) in enumerate(zip(gps_points, canvas_points)):
            B[i] = [cx, cy, 1.0]
            blat[i] = lat
            blng[i] = lng

        try:
            inv_coeffs_lat, _, _, _ = np.linalg.lstsq(B, blat, rcond=None)
            inv_coeffs_lng, _, _, _ = np.linalg.lstsq(B, blng, rcond=None)
        except np.linalg.LinAlgError as e:
            raise CalibrationError(f"Singular matrix in inverse transform: {e}")

        self.m_inverse = np.array([inv_coeffs_lng, inv_coeffs_lat])

        self._compute_residual(gps_points, canvas_points)

    def gps_to_canvas(self, lat: float, lng: float) -> Tuple[float, float]:
        """Convert GPS coordinates to canvas coordinates."""
        if self.m_forward is None:
            raise CalibrationError("Transform not fitted")
        vec = np.array([lng, lat, 1.0])
        result = self.m_forward @ vec
        return (float(result[0]), float(result[1]))

    def canvas_to_gps(self, x: float, y: float) -> Tuple[float, float]:
        """Convert canvas coordinates to GPS coordinates. Returns (lat, lng)."""
        if self.m_inverse is None:
            raise CalibrationError("Inverse transform not available")
        vec = np.array([x, y, 1.0])
        result = self.m_inverse @ vec
        return (float(result[1]), float(result[0]))  # (lat, lng)

    def _compute_residual(self, gps: List[Tuple[float, float]], canvas: List[Tuple[float, float]]) -> None:
        """Compute RMS residual error of the forward transform."""
        if self.m_forward is None:
            return
        errors = []
        for (lat, lng), (cx, cy) in zip(gps, canvas):
            try:
                est_x, est_y = self.gps_to_canvas(lat, lng)
                err = math.sqrt((est_x - cx) ** 2 + (est_y - cy) ** 2)
                errors.append(err)
            except CalibrationError:
                continue
        self.residual = math.sqrt(sum(e ** 2 for e in errors) / len(errors)) if errors else 0.0

    def to_dict(self) -> Dict[str, Any]:
        return {
            "forward": self.m_forward.tolist() if self.m_forward is not None else None,
            "inverse": self.m_inverse.tolist() if self.m_inverse is not None else None,
            "residual": self.residual,
            "num_points": self.num_points,
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "AffineTransform":
        t = cls()
        if data.get("forward"):
            t.m_forward = np.array(data["forward"])
        if data.get("inverse"):
            t.m_inverse = np.array(data["inverse"])
        t.residual = data.get("residual", 0.0)
        t.num_points = data.get("num_points", 0)
        return t


def validate_calibration_points(points: List[Dict[str, Any]]) -> List[str]:
    """Validate a list of calibration point dicts. Returns list of error messages."""
    errors = []
    if len(points) < 2:
        errors.append("At least 2 calibration points required for GPS↔canvas transformation")

    identifiers = []
    for i, p in enumerate(points):
        if not p.get("identifier"):
            errors.append(f"Point {i + 1}: missing identifier")
        else:
            identifiers.append(p["identifier"])

        lat = p.get("gps_latitude")
        lng = p.get("gps_longitude")
        if lat is None or lng is None:
            errors.append(f"Point {i + 1}: missing GPS coordinates")
        elif not (-90 <= lat <= 90):
            errors.append(f"Point {i + 1}: invalid latitude {lat}")
        elif not (-180 <= lng <= 180):
            errors.append(f"Point {i + 1}: invalid longitude {lng}")

        cx = p.get("canvas_x")
        cy = p.get("canvas_y")
        if cx is None or cy is None:
            errors.append(f"Point {i + 1}: missing canvas coordinates")
        elif cx < 0 or cy < 0:
            errors.append(f"Point {i + 1}: canvas coordinates must be non-negative")

    if identifiers:
        seen = set()
        for ident in identifiers:
            if ident in seen:
                errors.append(f"Duplicate identifier: {ident}")
            seen.add(ident)

    return errors
