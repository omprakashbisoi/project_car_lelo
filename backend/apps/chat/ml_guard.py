"""
ML / NLP + Regex PII & Address Guardrail for CarLelo Chat.
Prevents buyers and sellers from exchanging phone numbers, emails, UPI IDs,
social links, or physical addresses before a deal is unlocked.
"""

from dataclasses import dataclass
import re

NUMBER_WORDS = {
    "zero": "0", "oh": "0", "o": "0",
    "one": "1", "two": "2", "three": "3", "four": "4",
    "five": "5", "six": "6", "seven": "7", "eight": "8", "nine": "9",
}

EMAIL_RE = re.compile(
    r"[a-zA-Z0-9._%+-]+\s*(?:@|\[at\]|\bat\b)\s*[a-zA-Z0-9.-]+\s*(?:\.|dot)\s*[a-zA-Z]{2,}",
    re.IGNORECASE,
)
UPI_RE = re.compile(r"\b[a-zA-Z0-9._-]{2,}@(?:okicici|okaxis|oksbi|okhdfcbank|ybl|paytm|ibl|upi|axl)\b", re.IGNORECASE)
URL_RE = re.compile(r"(?:https?://|www\.|wa\.me/|t\.me/|instagram\.com/|facebook\.com/)", re.IGNORECASE)
PINCODE_CUE_RE = re.compile(r"(?:pin\s*(?:code)?|postal|zip)\s*[:\-]?\s*[1-9]\d{5}\b", re.IGNORECASE)

ADDRESS_CUES = (
    "house no", "flat no", "plot no", "door no", "building", "apartment",
    "street", "gali", "lane", "colony", "nagar", "vihar", "enclave",
    "sector", "phase", "chowk", "chauk", "road", "marg", "bypass",
    "opposite", "opp.", "behind", "near ", "beside", "landmark",
    "pincode", "pin code", "my address", "full address", "location is",
    "come to", "meet me at", "visit my",
)

CONTACT_INTENT_CUES = (
    "call me", "call on", "ring me", "whatsapp", "whats app", "watsapp",
    "my number", "my no", "phone number", "mobile no", "mob no",
    "contact me", "reach me", "ping me", "text me", "dm me", "insta",
    "telegram", "gmail", "yahoo", "mail me", "email me", "upi",
)


@dataclass
class GuardResult:
    is_blocked: bool
    reasons: list[str]
    confidence: float


def _has_phone_sequence(text: str) -> bool:
    """Detect raw, spaced/punctuated, or spelled-out phone numbers."""
    # Direct 10-digit Indian mobile number (with optional +91 / 0 prefix)
    collapsed_digits = re.sub(r"[\s\-\.\(\)]", "", text)
    if re.search(r"(?:\+?91|0)?[6-9]\d{9}\b", collapsed_digits):
        return True

    # Mixed digits and number-words (e.g. "nine eight 7 six 5 4 three two 1 0")
    tokens = re.findall(r"[a-zA-Z]+|\d+", text.lower())
    digit_stream = []
    for tok in tokens:
        if tok.isdigit():
            digit_stream.extend(list(tok))
        elif tok in NUMBER_WORDS:
            digit_stream.append(NUMBER_WORDS[tok])
        else:
            if len(digit_stream) >= 8:
                return True
            digit_stream = []
    return len(digit_stream) >= 8


def scan_message_for_pii(text: str, is_deal_unlocked: bool = False) -> GuardResult:
    """
    Scan chat text for contact info or physical addresses.
    Returns GuardResult(is_blocked=True, ...) if PII is detected prior to deal unlock.
    """
    if is_deal_unlocked:
        return GuardResult(is_blocked=False, reasons=[], confidence=0.0)

    cleaned = (text or "").strip()
    lower = cleaned.lower()
    reasons = []
    score = 0.0

    if _has_phone_sequence(cleaned):
        reasons.append("Phone number detected")
        score += 0.95

    if EMAIL_RE.search(cleaned):
        reasons.append("Email address detected")
        score += 0.95

    if UPI_RE.search(cleaned):
        reasons.append("UPI ID detected")
        score += 0.95

    if URL_RE.search(cleaned):
        reasons.append("External contact link detected")
        score += 0.90

    if PINCODE_CUE_RE.search(cleaned):
        reasons.append("Postal/PIN address cue detected")
        score += 0.80

    # NLP weighted cue scoring for addresses and bypass solicitation
    address_hits = sum(1 for cue in ADDRESS_CUES if cue in lower)
    contact_hits = sum(1 for cue in CONTACT_INTENT_CUES if cue in lower)

    if address_hits >= 1 and (re.search(r"\b\d{1,4}\b", lower) or address_hits >= 2):
        reasons.append("Physical address details detected")
        score += 0.65 + 0.15 * min(address_hits, 2)
    elif address_hits >= 2:
        reasons.append("Address landmark details detected")
        score += 0.75

    if contact_hits >= 1 and (re.search(r"\d{4,}", lower) or "@" in lower or contact_hits >= 2):
        reasons.append("Off-platform contact solicitation detected")
        score += 0.75

    is_blocked = len(reasons) > 0 and score >= 0.70
    return GuardResult(is_blocked=is_blocked, reasons=reasons, confidence=min(1.0, round(score, 2)))
