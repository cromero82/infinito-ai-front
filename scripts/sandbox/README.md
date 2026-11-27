# Ambiente sandbox — stubs en el repo de **desarrollo**

El código y scripts **canónicos** del stack tester están en:

**`/Users/carlosromero/Documents/dev/repos/sandbox`**

| Comando aquí (dev) | Qué hace |
|---|---|
| `npm run sandbox:up` | Delega → `sandbox/infinito-ai-front` (MS + FE estables) |
| `npm run sandbox:up:tunnel` | Igual + túnel Cloudflare |
| `npm run sandbox:down` | Delega stop al árbol sandbox |
| `./scripts/sandbox/clone-db.sh` | Delega clone BD |

Arranque directo recomendado:

```bash
cd /Users/carlosromero/Documents/dev/repos/sandbox
./up.sh --tunnel
```

Documentación completa:  
[`/Users/carlosromero/Documents/dev/repos/sandbox/README.md`](/Users/carlosromero/Documents/dev/repos/sandbox/README.md)  
y [`.../sandbox/infinito-ai-front/scripts/sandbox/README.md`](/Users/carlosromero/Documents/dev/repos/sandbox/infinito-ai-front/scripts/sandbox/README.md).

DBeaver / tester: misma guía bajo el árbol sandbox (`DBEAVER.md`).

Override opcional: `SANDBOX_ROOT=/otra/ruta npm run sandbox:up`
