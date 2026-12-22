# Sakhtemaan Yar - frontend

React + Vite, Persian right-to-left interface. The API lives in
[sakhtemaanyar_backend](https://github.com/Soroush130/sakhtemaanyar_backend).

## Deploy with Docker

Start the backend first (it creates the `sakhtemoonyar` network), then:

```bash
cp .env.example .env    # WEB_PORT
docker compose up -d --build
```

nginx serves the app and proxies `/api`, `/media`, `/admin` and `/static` to the backend.

## HTTPS behind Cloudflare

1. Cloudflare: add the domain, point its nameservers at the registrar, then create the DNS records
   `A @ -> server IP` and `CNAME www -> domain`, both proxied.
2. Cloudflare, SSL/TLS -> Origin Server -> Create Certificate. On the server, in this folder:

   ```bash
   mkdir -p certs
   nano certs/origin.pem   # paste the certificate
   nano certs/origin.key   # paste the private key
   chmod 600 certs/origin.key
   ```

   `certs/` is ignored by git. Never commit or share the key.
3. In `.env` set `WEB_PORT=80` and add `COMPOSE_FILE=docker-compose.yml:docker-compose.https.yml`,
   then run `docker compose up -d --build`. Ports 80 and 443 must be open.
4. Cloudflare, SSL/TLS -> Overview: choose **Full (strict)**.
5. In the backend `.env`: `COOKIE_SECURE=1`, `NUM_PROXIES=1`, the domain in `ALLOWED_HOSTS` and
   `https://` origins in `CSRF_TRUSTED_ORIGINS`; then `docker compose up -d` there.

The Origin Certificate is trusted by Cloudflare only, so the DNS records must stay proxied.

With a different TLS proxy instead, leave `COMPOSE_FILE` unset, forward `X-Forwarded-Proto` to
`WEB_PORT`, and set `NUM_PROXIES=2` in the backend `.env`.
Never serve logins over plain http on the internet.

## Development

```bash
npm install
npm run dev     # http://localhost:5173, proxies to http://127.0.0.1:8000
```

Set `BACKEND_URL` to use another backend address.
