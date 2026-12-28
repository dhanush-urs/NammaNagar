FROM node:24-bookworm-slim AS ui
WORKDIR /build
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY catalog.json index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 UPLOAD_DIR=/app/uploads
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && useradd --system --uid 10001 --create-home web && mkdir /app/uploads && chown web:web /app/uploads
COPY app.py seed.py models.py catalog.json ./
COPY --from=ui /build/dist ./dist
USER web
EXPOSE 8000
CMD ["sh","-c","exec gunicorn --bind 0.0.0.0:${PORT:-8000} --workers 1 --threads 2 --timeout 60 app:app"]
