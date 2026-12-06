"""Read resolved cards through the production resolver for substantive checks."""
import copy
import json
import subprocess
from functools import lru_cache
from pathlib import Path

@lru_cache(maxsize=2)
def _catalog(locale):
    return json.loads(subprocess.check_output(['ruby', str(Path(__file__).with_name('resolve-knowledge.rb')), locale]))

def load_catalog(locale):
    return copy.deepcopy(_catalog(locale))
