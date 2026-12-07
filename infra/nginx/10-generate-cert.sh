#!/bin/sh

set -eu

CERT_DIR="${CERT_DIR:-/etc/nginx/certs}"
CN="${SERVER_NAME:-localhost}"

if [ -s "$CERT_DIR/server.crt" ] && [ -s "$CERT_DIR/server.key" ]; then
  echo "tls: using existing certificate in $CERT_DIR"
  exit 0
fi

mkdir -p "$CERT_DIR"
case "$CN" in
  *:*) SAN="IP:$CN" ;;
  *[!0-9.]*|'') SAN="DNS:$CN" ;;
  *) SAN="IP:$CN" ;;
esac
echo "tls: generating self-signed certificate for $CN"
openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout "$CERT_DIR/server.key" \
  -out "$CERT_DIR/server.crt" \
  -subj "/CN=$CN" \
  -addext "subjectAltName=$SAN,DNS:localhost,IP:127.0.0.1" >/dev/null 2>&1
chmod 600 "$CERT_DIR/server.key"
