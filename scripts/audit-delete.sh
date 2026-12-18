#!/bin/bash
# Borra un registro de auditoría (204 si se borra, 404 si no existe).
# Uso: ./scripts/audit-delete.sh <id>
API_URL="${API_URL:-http://localhost:8888}"
[ -z "$1" ] && { echo "Uso: $0 <id>" >&2; exit 1; }

curl --silent --show-error -i -X DELETE "$API_URL/audit/$1"
echo
