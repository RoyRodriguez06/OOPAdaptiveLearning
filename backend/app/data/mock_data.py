"""Reviewed starter Java curriculum; private keys are never public API fields."""
import json
from pathlib import Path
_data=json.loads(Path(__file__).with_name('curriculum.json').read_text())
TOPICS={int(k):v for k,v in _data['topics'].items()}
QUESTIONS={int(k):v for k,v in _data['questions'].items()}
