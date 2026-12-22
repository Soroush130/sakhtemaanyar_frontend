# Sakhtemaan Yar - frontend

React + Vite, Persian right-to-left interface. The API lives in
[sakhtemaanyar_backend](https://github.com/Soroush130/sakhtemaanyar_backend).

## Deploy

The server runs one shared Caddy (Docker network `proxy`, one file per site under
`/opt/stacks/proxy/sites/`). Caddy handles HTTPS; this project publishes no ports.
Clone both repositories into `/opt/stacks/sakhtemaanyar/{backend,frontend}` and use
`sakhtemaanyar-deploy` (see the backend README). Caddy site file:

```caddyfile
sakhtemaanyar.ir {
	reverse_proxy sakhtemaanyar-web:80
}

www.sakhtemaanyar.ir {
	redir https://sakhtemaanyar.ir{uri} permanent
}
```

## Run locally with Docker

Start the backend first, then:

```bash
docker network create proxy   # once
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --build
```

The site is on http://localhost:8080.

## Development

```bash
npm install
npm run dev     # http://localhost:5173, proxies to http://127.0.0.1:8000
```

Set `BACKEND_URL` to use another backend address.
