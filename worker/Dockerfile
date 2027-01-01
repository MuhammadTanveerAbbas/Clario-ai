FROM python:3.12-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app

EXPOSE 8000
# Default command serves the internal API. The worker runs as a second
# process or a second deployment with: python -m app.worker
CMD ["uvicorn", "app.api:app", "--host", "0.0.0.0", "--port", "8000"]
