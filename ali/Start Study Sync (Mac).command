#!/bin/bash
# Only open the browser after our own server has successfully bound its port.
cd "$(dirname "$0")" || exit 1
if [ ! -f study-site/serve.pl ] || [ ! -x /usr/bin/perl ]; then
  echo "Extract the full Study-Sync folder, or open Study Sync Portable.html in Chrome."
  exit 1
fi
export STUDY_SYNC_LAUNCH=1
unset STUDY_SYNC_TEST_PORT STUDY_SYNC_TEST_API
/usr/bin/perl study-site/serve.pl
result=$?
if [ "$result" -ne 0 ]; then
  echo "Close any previous Study Sync window running the server and try again."
  echo "You can also open Study Sync Portable.html directly."
  read -r -p "Press Return to close." _
fi
exit "$result"
