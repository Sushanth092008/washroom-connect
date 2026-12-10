"""
Washroom Connect - Strict Input Validation Helpers
--------------------------------------------------
Centralized server-side validation for JSON payloads across all Flask
blueprints. Prevents malformed JSON fallback, null-to-"None" coercion,
boolean-as-integer confusion, oversized strings, and invalid structured inputs.
"""

from __future__ import annotations

import re
from typing import Any

WASHROOM_CODE_PATTERN = re.compile(r"^[A-Z0-9_-]{2,32}$")
NUMERIC_ID_PATTERN = re.compile(r"^[1-9]\d*$")

# Maximum field lengths for washroom records
WASHROOM_MAX_LENGTHS = {
    "washroom_code": 32,
    "washroom_name": 120,
    "building": 120,
    "floor": 60,
    "block": 80,
    "gender_category": 60,
    "accessibility": 120,
    "maintenance_notes": 500,
    "facility_item": 60,
}
MAX_FACILITIES_COUNT = 25
MAX_ADMIN_REMARKS_LENGTH = 1000


class ValidationError(ValueError):
    """Raised when incoming API payload data fails strict validation."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def parse_json_object(req: Any) -> dict[str, Any]:
    """Parse a Flask request body strictly as a JSON object (dict).

    Rejects malformed JSON, missing JSON body, JSON arrays, null, numbers,
    or strings with HTTP 400.
    """
    if not req.is_json:
        raw_body = req.get_data(cache=True, as_text=True)
        if not raw_body or not raw_body.strip():
            raise ValidationError("Request body must be a valid JSON object.")

    try:
        payload = req.get_json(force=True, silent=False)
    except Exception as exc:
        raise ValidationError("Malformed JSON payload.") from exc

    if not isinstance(payload, dict):
        raise ValidationError("JSON request body must be an object.")

    return payload


def require_string(
    data: dict[str, Any],
    field: str,
    *,
    label: str,
    min_len: int = 1,
    max_len: int = 255,
    strip: bool = True,
) -> str:
    """Validate a required string field, rejecting null and non-string types."""
    if field not in data or data[field] is None:
        raise ValidationError(f"{label} is required.")

    raw = data[field]
    if not isinstance(raw, str):
        raise ValidationError(f"{label} must be a text string.")

    value = raw.strip() if strip else raw
    if len(value) < min_len:
        if min_len == 1:
            raise ValidationError(f"{label} is required.")
        raise ValidationError(f"{label} must be at least {min_len} characters.")
    if len(value) > max_len:
        raise ValidationError(f"{label} must not exceed {max_len} characters.")

    return value


def optional_string(
    data: dict[str, Any],
    field: str,
    *,
    label: str,
    default: str = "",
    min_len: int = 0,
    max_len: int = 500,
    strip: bool = True,
) -> str:
    """Validate an optional string field without silent truncation or null coercion."""
    if field not in data:
        return default

    raw = data[field]
    if raw is None or not isinstance(raw, str):
        raise ValidationError(f"{label} must be a text string.")

    value = raw.strip() if strip else raw
    if len(value) < min_len:
        raise ValidationError(f"{label} must be at least {min_len} characters.")
    if len(value) > max_len:
        raise ValidationError(f"{label} must not exceed {max_len} characters.")

    return value


def require_positive_int(data: dict[str, Any], field: str, *, label: str) -> int:
    """Validate a required positive integer ID, explicitly rejecting booleans and null."""
    if field not in data or data[field] is None:
        raise ValidationError(f"{label} is required.")

    raw = data[field]
    if isinstance(raw, bool):
        raise ValidationError(f"{label} must be a positive integer.")

    if isinstance(raw, int):
        value = raw
    elif isinstance(raw, str) and NUMERIC_ID_PATTERN.match(raw.strip()):
        value = int(raw.strip())
    else:
        raise ValidationError(f"{label} must be a positive integer.")

    if value <= 0:
        raise ValidationError(f"{label} must be a positive integer.")

    return value


def validate_facilities(
    data: dict[str, Any],
    field: str = "facilities",
    *,
    max_items: int = MAX_FACILITIES_COUNT,
    max_item_len: int = WASHROOM_MAX_LENGTHS["facility_item"],
) -> list[str]:
    """Validate a structured list of facility names, rejecting non-lists and non-strings."""
    if field not in data:
        return []

    raw = data[field]
    if not isinstance(raw, list):
        raise ValidationError("Facilities must be provided as a list of facility names.")

    if len(raw) > max_items:
        raise ValidationError(f"Facilities list cannot contain more than {max_items} items.")

    cleaned: list[str] = []
    seen: set[str] = set()
    for item in raw:
        if not isinstance(item, str):
            raise ValidationError("Each facility entry must be a text string.")
        text = item.strip()
        if not text:
            raise ValidationError("Facility entries cannot be empty.")
        if len(text) > max_item_len:
            raise ValidationError(
                f"Each facility name must not exceed {max_item_len} characters."
            )
        key = text.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(text)

    return cleaned


def require_active_flag(data: dict[str, Any], field: str = "is_active") -> int:
    """Validate is_active strictly as boolean (true/false) or integer 0/1."""
    if field not in data or data[field] is None:
        raise ValidationError("is_active must be provided as a boolean or 0/1.")

    raw = data[field]
    if isinstance(raw, bool):
        return 1 if raw else 0
    if isinstance(raw, int) and raw in (0, 1):
        return raw

    raise ValidationError("is_active must be a boolean (true/false) or 0/1.")


def validate_washroom_code(data: dict[str, Any]) -> str:
    """Validate and normalize washroom_code."""
    code = require_string(
        data,
        "washroom_code",
        label="Washroom code",
        min_len=2,
        max_len=WASHROOM_MAX_LENGTHS["washroom_code"],
    ).upper()
    if not WASHROOM_CODE_PATTERN.match(code):
        raise ValidationError(
            "Washroom code must be 2–32 characters using only letters, numbers, hyphens, or underscores."
        )
    return code
