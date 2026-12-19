FROM docker.io/library/python:3.12.12-slim-bookworm@sha256:2986c55feb36e6cae00fa1fefb454283e4b33f35e75ff8bdd123b134130be301
ARG SOURCE_DATE_EPOCH=0
LABEL org.opencontainers.image.title="MessageBox MAX fixed-peer datagram relay" \
      org.opencontainers.image.revision="c5148946340d06c9549ea3a539daab723c88fad5" \
      org.opencontainers.image.base.name="docker.io/library/python:3.12.12-slim-bookworm" \
      org.opencontainers.image.base.digest="sha256:2986c55feb36e6cae00fa1fefb454283e4b33f35e75ff8bdd123b134130be301" \
      org.messagebox.max.relay.git-blob="ccb16ab465cbd07d2f4ebd65d91fb1514acde146" \
      org.messagebox.max.relay.sha256="336c9ebcf20a3a81bd59a1da910f4affbf71385f787825619449af21a41099a8"
WORKDIR /usr/local/libexec/messagebox
COPY --chmod=0444 relay.py entrypoint.py ./
RUN --network=none install -d -m 0755 /usr/share/doc/messagebox-max-relay && \
    printf '%s  relay.py\n' 336c9ebcf20a3a81bd59a1da910f4affbf71385f787825619449af21a41099a8 | sha256sum -c --strict
COPY --chmod=0444 NOTICE.md /usr/share/doc/messagebox-max-relay/NOTICE.md
USER 65534:65534
STOPSIGNAL SIGTERM
ENTRYPOINT ["/usr/local/bin/python3", "-I", "-S", "-B", "/usr/local/libexec/messagebox/entrypoint.py"]
