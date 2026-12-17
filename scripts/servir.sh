#!/usr/bin/env bash
# Sirve la plataforma en http://localhost:8080 en modo vista previa (sin servidor PHP: datos de ejemplo).
cd "$(dirname "$0")/../public" && exec python3 -m http.server "${PORT:-8080}"
