#!/bin/bash
# Double-click this on a Mac to open Study Sync.
cd "$(dirname "$0")" || exit 1
(sleep 1; open -a "Google Chrome" http://localhost:5180 2>/dev/null || open http://localhost:5180) &
/usr/bin/perl study-site/serve.pl
