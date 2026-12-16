export const KEY_TECLAS_ACCESO_RAPIDO = 'teclas-acceso-rapido';

export const FUNCIONALIDAD_TICKETS = 'Tickets';

/** Tooltip sin espacios, en minúsculas. Es el id del elemento. */
export function idAcceso(tooltip: string | null | undefined): string {
  return (tooltip ?? '').replace(/\s+/g, '').toLowerCase();
}

/** Tramo del elemento después del último `>`. */
export function idDesdeElemento(elemento: string): string {
  const parte = elemento.includes('>')
    ? (elemento.split('>').pop() ?? elemento)
    : elemento;
  return idAcceso(parte);
}

export interface AtajoTeclado {
  id: string;
  shift: boolean;
  ctrl: boolean;
  alt: boolean;
  meta: boolean;
  code: string | null;
  key: string | null;
}

const MODIFICADORES: Record<string, 'shift' | 'ctrl' | 'alt' | 'meta'> = {
  shift: 'shift',
  ctrl: 'ctrl',
  control: 'ctrl',
  alt: 'alt',
  meta: 'meta'
};

export function parseCombinacion(
  combinacion: string,
  elemento: string
): AtajoTeclado | null {
  const id = idDesdeElemento(elemento);
  if (!id) {
    return null;
  }
  const tokens = combinacion
    .split('+')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (tokens.length === 0) {
    return null;
  }

  const atajo: AtajoTeclado = {
    id,
    shift: false,
    ctrl: false,
    alt: false,
    meta: false,
    code: null,
    key: null
  };
  let tecla: string | null = null;
  for (const token of tokens) {
    const bracket = token.match(/^\[(.+)]$/);
    if (bracket) {
      const mod = MODIFICADORES[bracket[1].trim().toLowerCase()];
      if (!mod) {
        return null;
      }
      atajo[mod] = true;
      continue;
    }
    if (tecla) {
      return null;
    }
    tecla = token;
  }
  if (!tecla) {
    return null;
  }
  if (/^[0-9]$/.test(tecla)) {
    atajo.code = `Digit${tecla}`;
  } else {
    atajo.key = tecla.toLowerCase();
  }
  return atajo;
}

export function coincideAtajo(event: KeyboardEvent, atajo: AtajoTeclado): boolean {
  if (event.shiftKey !== atajo.shift) {
    return false;
  }
  if (event.ctrlKey !== atajo.ctrl) {
    return false;
  }
  if (event.altKey !== atajo.alt) {
    return false;
  }
  if (event.metaKey !== atajo.meta) {
    return false;
  }
  if (atajo.code) {
    return event.code === atajo.code;
  }
  return (event.key ?? '').toLowerCase() === atajo.key;
}

interface EntradaMapa {
  elemento?: string;
  combinacion?: string;
}

interface BloqueFuncionalidad {
  funcionalidad?: string;
  map?: EntradaMapa[];
}

export function atajosDeFuncionalidad(
  raw: string | null | undefined,
  funcionalidad: string
): AtajoTeclado[] {
  if (!raw || raw.trim() === '') {
    return [];
  }
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) {
    return [];
  }
  const bloque = (data as BloqueFuncionalidad[]).find(
    (item) => item?.funcionalidad === funcionalidad
  );
  if (!bloque || !Array.isArray(bloque.map)) {
    return [];
  }
  const atajos: AtajoTeclado[] = [];
  for (const entrada of bloque.map) {
    if (!entrada?.elemento || !entrada.combinacion) {
      continue;
    }
    const atajo = parseCombinacion(entrada.combinacion, entrada.elemento);
    if (atajo) {
      atajos.push(atajo);
    }
  }
  return atajos;
}

/** El POS deja el caret en este input; los atajos de Tickets deben funcionar ahí. */
export const BUSCADOR_PRODUCTO_ID = 'productSearchInput';

export function focoBloqueaAtajo(event: KeyboardEvent): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.id === BUSCADOR_PRODUCTO_ID) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

/** Primer botón con ese id que no esté deshabilitado (puede haber dos en edición). */
export function botonAccesoHabilitado(id: string): HTMLButtonElement | null {
  if (!id) {
    return null;
  }
  const nodes = document.querySelectorAll(`[id="${CSS.escape(id)}"]`);
  for (const node of nodes) {
    if (!(node instanceof HTMLButtonElement)) {
      continue;
    }
    if (node.classList.contains('metodo-pago-disabled')) {
      continue;
    }
    if (node.getAttribute('aria-disabled') === 'true') {
      continue;
    }
    return node;
  }
  return null;
}
