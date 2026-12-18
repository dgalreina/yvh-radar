#!/bin/bash
# Muestra el detalle de un registro de auditoría.
# Uso: ./scripts/audit-get.sh <id>
API_URL="${API_URL:-http://localhost:8888}"
[ -z "$1" ] && { echo "Uso: $0 <id>" >&2; exit 1; }

curl --silent --show-error -i "$API_URL/audit/$1"
echo
