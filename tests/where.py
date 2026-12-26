"""Where things are, for all tests."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB, DIST = os.path.join(ROOT, "web"), os.path.join(ROOT, "web", "dist")
