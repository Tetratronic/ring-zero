# HTTPS reverse proxy: the only service exposed to the host.
FROM nginx:1.27-alpine

RUN apk add --no-cache openssl

# Generates a self-signed certificate on first start (stored in the certs volume)
COPY 10-generate-cert.sh /docker-entrypoint.d/10-generate-cert.sh
RUN chmod +x /docker-entrypoint.d/10-generate-cert.sh

# Rendered by the official image's envsubst step into /etc/nginx/conf.d/default.conf
COPY templates/ /etc/nginx/templates/
