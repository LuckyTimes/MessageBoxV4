FROM docker.io/library/python:3.12.12-slim-bookworm@sha256:2986c55feb36e6cae00fa1fefb454283e4b33f35e75ff8bdd123b134130be301 AS relay
ARG SOURCE_DATE_EPOCH=0
LABEL org.opencontainers.image.title="MessageBox Telegram fixed-peer datagram relay" \
      org.opencontainers.image.revision="c5148946340d06c9549ea3a539daab723c88fad5" \
      org.messagebox.telegram.relay.git-blob="46ad0cb7ab418d0552f7e359a77c20a0e5936db5"
WORKDIR /usr/local/libexec/messagebox
COPY --chmod=0444 relay.py entrypoint.py ./
RUN --network=none printf '%s  relay.py\n' e07ea2e54ddc4600ade2e99b0144b848110fe99072a89057c1de106957e6f0aa | sha256sum -c --strict
COPY --chmod=0444 NOTICE.md /usr/share/doc/messagebox-telegram-relay/NOTICE.md
RUN --network=none chmod 0755 /usr/share/doc/messagebox-telegram-relay
USER 65534:65534
STOPSIGNAL SIGTERM
ENTRYPOINT ["/usr/local/bin/python3", "-I", "-S", "-B", "/usr/local/libexec/messagebox/entrypoint.py"]

FROM profile-base AS gateway
ARG SOURCE_DATE_EPOCH=0
LABEL org.opencontainers.image.title="MessageBox Telegram WireGuard gateway" \
      org.opencontainers.image.revision="c5148946340d06c9549ea3a539daab723c88fad5"
WORKDIR /tunnel
COPY --from=telegram-profile --chmod=0444 start.py gateway.py ./
RUN --network=none install -d -m 0755 /run/t107/public
RUN --network=none sha256sum -c --strict <<'HASHES'
55b950d33a411ac7376d14e81b389d67bf43e7ac76e0510a8516a271a6bffa3f  start.py
5e231347b889d870a7d8ed9841f7bccc5f17d38cf6437804ca51cbc49a92f700  gateway.py
HASHES
COPY --chmod=0444 NOTICE.md /usr/share/doc/messagebox-telegram-gateway/NOTICE.md
RUN --network=none chmod 0755 /usr/share/doc/messagebox-telegram-gateway
USER 0:0
STOPSIGNAL SIGTERM
ENTRYPOINT ["python3", "-E", "-s", "-S", "-B", "/tunnel/gateway.py"]
