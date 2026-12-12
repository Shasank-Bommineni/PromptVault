"""Tolerant single-pass placeholder and shadow-twin re-hydration."""

from __future__ import annotations

import re

from app.schemas import RehydrateOut

_TAG_TOLERANT_RE = re.compile(
    r"(?P<dbl>\[\s*\[\s*[A-Za-z0-9_]+?\s*\]\s*\])"
    r"|(?P<sgl>\[\s*[A-Za-z0-9_]+_\d+\s*\])"
    r"|(?P<bare>\b[A-Za-z][A-Za-z0-9_]*_\d+\b)"
)
_UPPER_BARE_RE = re.compile(r"^[A-Z][A-Z0-9_]*_\d+$")


def rehydrate(model_text: str, mapping: dict[str, str]) -> tuple[str, RehydrateOut]:
    """Restore placeholders or shadow decoys back to raw values in a single forward pass."""
    if not model_text:
        return model_text, RehydrateOut(replaced=0, unresolved=[], warnings=[])

    normalized_tags: dict[str, str] = {}
    decoy_keys: list[str] = []

    for token, secret in mapping.items():
        if token.startswith("[[") and token.endswith("]]"):
            inner = token[2:-2].strip().upper()
            normalized_tags[inner] = secret
        else:
            decoy_keys.append(token)

    decoy_keys.sort(key=len, reverse=True)

    parts: list[str] = []
    if decoy_keys:
        decoy_alt = "|".join(re.escape(k) for k in decoy_keys)
        parts.append(f"(?P<decoy>{decoy_alt})")
    parts.append(_TAG_TOLERANT_RE.pattern)
    combined_re = re.compile("|".join(parts))

    replaced = 0
    unresolved: list[str] = []
    unresolved_seen: set[str] = set()
    warnings: list[str] = []

    out_chunks: list[str] = []
    cursor = 0

    for match in combined_re.finditer(model_text):
        start, end = match.span(0)
        raw_match = match.group(0)
        out_chunks.append(model_text[cursor:start])
        cursor = end

        decoy_val = match.groupdict().get("decoy")
        if decoy_val is not None:
            out_chunks.append(mapping[decoy_val])
            replaced += 1
            continue

        dbl = match.group("dbl")
        sgl = match.group("sgl")
        bare = match.group("bare")

        if dbl is not None:
            inner = dbl.strip()[1:-1].strip()[1:-1].strip().upper()
            if inner in normalized_tags:
                out_chunks.append(normalized_tags[inner])
                replaced += 1
            else:
                out_chunks.append(raw_match)
                if raw_match not in unresolved_seen:
                    unresolved_seen.add(raw_match)
                    unresolved.append(raw_match)
        elif sgl is not None:
            inner = sgl.strip()[1:-1].strip().upper()
            if inner in normalized_tags:
                out_chunks.append(normalized_tags[inner])
                replaced += 1
            else:
                out_chunks.append(raw_match)
                if raw_match not in unresolved_seen:
                    unresolved_seen.add(raw_match)
                    unresolved.append(raw_match)
        elif bare is not None:
            inner = bare.upper()
            if inner in normalized_tags:
                out_chunks.append(normalized_tags[inner])
                replaced += 1
            elif _UPPER_BARE_RE.match(bare):
                out_chunks.append(raw_match)
                if raw_match not in unresolved_seen:
                    unresolved_seen.add(raw_match)
                    unresolved.append(raw_match)
            else:
                out_chunks.append(raw_match)
        else:
            out_chunks.append(raw_match)

    out_chunks.append(model_text[cursor:])

    if unresolved:
        warnings.append("UNRESOLVED_PLACEHOLDER")

    return "".join(out_chunks), RehydrateOut(
        replaced=replaced,
        unresolved=unresolved,
        warnings=warnings,
    )
