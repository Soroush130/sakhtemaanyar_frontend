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

For HTTPS, put a TLS proxy (Caddy, host nginx, or your provider's load balancer) in front of
`WEB_PORT`, forward `X-Forwarded-Proto`, and set `NUM_PROXIES=2` in the backend `.env`.
Without TLS, block the port from the internet: logins would travel unencrypted.

## Development

```bash
npm install
npm run dev     # http://localhost:5173, proxies to http://127.0.0.1:8000
```

Set `BACKEND_URL` to use another backend address.
