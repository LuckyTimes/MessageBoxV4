FROM profile-base
ARG SOURCE_DATE_EPOCH=0
WORKDIR /verify
COPY --from=max-profile gateway.py ./
COPY --from=max-relay relay.py ./
COPY --from=profile-probes fixture.py ./
COPY bench.py ./
RUN --network=none sha256sum -c <<'HASHES'
5611e8ab52568c2ee708531e73038bd2a6cfb4b4b30abf7f66b5e37e51b51e72  gateway.py
336c9ebcf20a3a81bd59a1da910f4affbf71385f787825619449af21a41099a8  relay.py
2a9f974b7ff0336985eecda787dda2c189cced19d245fcd51d5879ea50de1314  fixture.py
HASHES
ENTRYPOINT ["python3", "-E", "-s", "-S", "-B"]
