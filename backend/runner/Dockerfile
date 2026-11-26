FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 nodejs openjdk-21-jdk-headless && rm -rf /var/lib/apt/lists/*
COPY run.py /opt/genc/run.py
ENV HOME=/work TMPDIR=/work LANG=C.UTF-8
WORKDIR /work
USER 65534:65534
ENTRYPOINT ["python3", "-I", "-B", "/opt/genc/run.py"]
