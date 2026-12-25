FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MONDPLAY_DOCKER=1 \
    MONDPLAY_DATA_DIR=/app/data \
    MONDPLAY_MUSIC_DIR=/music

COPY requirements.txt .
RUN grep -vi '^pystray' requirements.txt > /tmp/requirements-docker.txt && \
    pip install --no-cache-dir -r /tmp/requirements-docker.txt && \
    rm -f /tmp/requirements-docker.txt

COPY app.py database.py music_scanner.py tag_writer.py updater.py version.py ./
COPY templates ./templates
COPY static ./static

RUN mkdir -p /app/data /music

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:5000/api/auth/status', timeout=3)" || exit 1

CMD ["python", "app.py"]
