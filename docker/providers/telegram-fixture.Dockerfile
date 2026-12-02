FROM python:3.12.12-slim-bookworm@sha256:593bd06efe90efa80dc4eee3948be7c0fde4134606dd40d8dd8dbcade98e669c
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /fixture
COPY requirements.lock build-requirements.lock ./
RUN --mount=type=bind,source=artifacts,target=/artifacts,ro \
    python -m pip install --no-cache-dir --no-index --find-links=/artifacts --require-hashes -r build-requirements.lock \
    && python -m pip install --no-cache-dir --no-index --find-links=/artifacts --no-build-isolation --require-hashes -r requirements.lock \
    && python -m pip check
RUN groupadd -g 10001 fixture && useradd -r -u 10001 -g fixture fixture
COPY source/ ./source/
COPY notices/ ./notices/
COPY provenance/ ./provenance/
COPY fixture.py expected-suite.json deny-status.json source-allowlist.json artifact-manifest.json fixture-config.json fixture-config.sha256 ./
RUN python -I -c 'import json,pathlib,sys; c=json.loads(pathlib.Path("fixture-config.json").read_text()); assert c["dependencyArtifactsReady"] is True; assert sys.version.split()[0]=="3.12.12"'
USER 10001:10001
HEALTHCHECK NONE
ENTRYPOINT ["python","-I","/fixture/fixture.py"]
CMD ["collect"]
