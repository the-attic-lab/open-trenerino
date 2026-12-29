# The sync service: Garmin, Strava and Withings, and the sign-ins the app asks for. One process, no published port.
FROM python:3.14-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && useradd --uid 10001 --home-dir /data app && mkdir -p /data && chown app /data
COPY runtime.py ./
COPY garmin_core garmin_core
COPY sync sync
# The files keep the modes they had on the host (a NAS share may give 600 or 700): readable by the user `app`.
RUN chmod -R a+rX,go-w /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 DATA_DIR=/data
USER app
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8081/health', timeout=3)" || exit 1
CMD ["python", "-m", "sync", "serve"]
