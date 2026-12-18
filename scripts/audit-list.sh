#!/bin/bash
# Lista las últimas interacciones (más recientes primero).
# Uso: ./scripts/audit-list.sh [limit] [skip]
#   API_URL=http://host:puerto para cambiar el servidor (def. http://localhost:8888)
API_URL="${API_URL:-http://localhost:8888}"
LIMIT="${1:-20}"
SKIP="${2:-0}"

curl --silent --show-error -i "$API_URL/audit?limit=$LIMIT&skip=$SKIP"
echo
