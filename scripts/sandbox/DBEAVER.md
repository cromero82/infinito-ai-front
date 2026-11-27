# DBeaver vía Cloudflare (Access TCP)

La tester **no** se conecta a un Postgres público. Usa un túnel autenticado:

```
[DBeaver] → localhost:15432 → cloudflared access tcp → Cloudflare → tu Mac:5432 → controlneg_rmx_db_sandbox
```

## Una vez (tú, dueño del túnel)

### 1. DNS
CNAME en Cloudflare (zona `mayaksoluciones.com`):

| Tipo | Name | Target | Proxy |
|------|------|--------|-------|
| CNAME | `db-sandbox` | `6923b4e4-dda2-492c-a729-b222d862b370.cfargotunnel.com` | Proxied |

### 2. Túnel
En `~/.cloudflared/config.yml` debe existir:

```yaml
  - hostname: db-sandbox.mayaksoluciones.com
    service: tcp://127.0.0.1:5432
```

Reinicia `cloudflared`.

### 3. Cloudflare Zero Trust → Access (obligatorio para TCP)

1. [Zero Trust](https://one.dash.cloudflare.com) → **Access** → **Applications** → **Add an application** → **Self-hosted**
2. Application name: `POS Sandbox Postgres`
3. Public hostname: `db-sandbox.mayaksoluciones.com` (sin path)
4. Policy: Allow → Include → Emails → correo de la tester (o lista)
5. Guarda

### 4. Usuario BD (solo sandbox)

```bash
# desde infinito-ai-front
psql -d postgres -f scripts/sandbox/create-tester-db-user.sql
```

Credenciales en `scripts/sandbox/credentials.tester.local` (gitignored).

## En la máquina de la tester

### 1. Instalar cloudflared
https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/

### 2. Abrir el túnel TCP (dejar la terminal abierta)

```bash
cloudflared access tcp \
  --hostname db-sandbox.mayaksoluciones.com \
  --url 127.0.0.1:15432
```

La primera vez abre el navegador (login Access con su correo).

### 3. DBeaver — nueva conexión PostgreSQL

| Campo | Valor |
|-------|-------|
| Host | `127.0.0.1` |
| Port | `15432` |
| Database | `controlneg_rmx_db_sandbox` |
| Username | `sandbox_tester` |
| Password | *(la de credentials.tester.local)* |

SSL: normalmente **off** (el tramo local es 127.0.0.1; Access/TLS lo lleva cloudflared).

Test connection → OK.

## Notas
- Sin `cloudflared access tcp` corriendo, DBeaver no conecta.
- Ese usuario **no** tiene `CONNECT` a `controlneg_rmx_db` (tu BD de desarrollo).
- El POS web sigue en `https://pos-sandbox.mayaksoluciones.com` (no usa este túnel TCP).
