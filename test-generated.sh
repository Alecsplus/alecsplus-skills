#!/bin/bash
# Runs the given test files on Node 24. No fallback: without nvm or without Node 24 it fails and says so.
. "$HOME/.nvm/nvm.sh" --no-use && nvm exec --silent 24 node --test "$@"
