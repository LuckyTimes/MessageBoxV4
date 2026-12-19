# MessageBox MAX relay

The datagram transport is the unchanged `solutions/max/deploy/tunnel/relay.py` from MessageBox V3 revision `c5148946340d06c9549ea3a539daab723c88fad5`. Its Git blob is `ccb16ab465cbd07d2f4ebd65d91fb1514acde146` and its SHA-256 is `336c9ebcf20a3a81bd59a1da910f4affbf71385f787825619449af21a41099a8`. The V4 entry point checks the assigned resources before starting that file.

Both roles use only the standard library from the D09 CPython 3.12.12 Debian Bookworm slim image for linux/amd64, manifest `sha256:2986c55feb36e6cae00fa1fefb454283e4b33f35e75ff8bdd123b134130be301`. The interpreter includes the Python Software Foundation license at `/usr/local/lib/python3.12/LICENSE.txt`. Debian package copyright files are available under `/usr/share/doc`. The image labels record the source and base identities.
