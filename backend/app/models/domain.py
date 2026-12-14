"""Storage-independent progress records. Completion and mastery are separate."""
from dataclasses import dataclass, asdict
from typing import Literal

@dataclass
class Progress:
    topic_id: int
    state: Literal['not_started', 'in_progress', 'mastered'] = 'not_started'
    best_score: float | None = None
    latest_score: float | None = None
    completed: bool = False
    skipped: bool = False
    started_at: str | None = None
    completed_at: str | None = None
    active_seconds: int = 0

    def to_dict(self):
        return asdict(self)
