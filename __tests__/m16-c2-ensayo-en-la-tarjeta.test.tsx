// @vitest-environment jsdom
/**
 * 01-dic · M16 C2b (CC3) · «Sin / Con ensayo 3D» en la tarjeta de Propuestas, junto a «Texto animado».
 * Solo aparece si la propuesta elegida trae ensayo (la mesa propuso ensayar algún plano). Por omisión, sin (el clip con ensayo cuesta más):
 * el aviso de costo es el que manda la plataforma (`ensayo.aviso`), sin inventar cifras aquí.
 * 29-dic · M16 (C) · CC4 · boceto aprobado por Emilio 22:11 (`muestra-para-emilio/tarjeta.png`): el «Sin / Con» pasa a dos botones de aprobar
 * («Aprobar» = sin ensayo · «Aprobar con ensayo 3D» = con él) y el aviso se ve siempre que la elegida trae ensayo. Las pruebas de abajo se adaptaron a eso.
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react"
import { createElement } from "react"
import { leerPropuestas, type Propuestas } from "@/lib/propuestas"
import { normalizarDecisiones, type Decision } from "@/lib/direccion-decisiones"
import { ACCIONES } from "@/lib/tablero-acciones"
import { PanelPropuestas } from "@/components/nuevo/PanelPropuestas"

afterEach(cleanup)
const ENCARGO = "6f1c2a90-3b7e-4d1a-9c55-0e2b7d4a8f11"
const AVISO = "Con ensayo 3D, el plano 1 (4 s) van al modelo con el video gris de referencia, que cuesta más que el clip normal (tarifa de lista desde US$ 0.47 por esos 4 s); la cifra exacta la da la cotización del proveedor antes de pedir los clips"
const plano = (n: number) => ({ n, desde: (n - 1) * 4, hasta: n * 4, rol: "captar", dice: null, se_ve: `plano ${n}`, texto_en_pantalla: null, producto: null, imagen_url: null })
const prop = (id: string, ensayo?: unknown) => ({ id, nombre: `Propuesta ${id}`, concepto: "c", segundos: 8, red: "Instagram", objetivo: "o", por_que: "p", video_url: null, costo: { borrador_usd: null, final_usd: null }, planos: [plano(1), plano(2)], ...(ensayo !== undefined ? { ensayo } : {}) })
const ENSAYO = { planos: [1], segundos: 4, precio_usd_s: 0.118, costo_de_lista_usd: 0.47, aviso: AVISO }
const fila = (extra: Record<string, unknown> = {}) => ({
  id: ENCARGO, tipo: "propuestas", fuente: "oficina_turnos", client_id: "b7c9e2d4-1a3f-4e8b-9d6c-5f0a2b3c4d5e", cliente: "Clínica", titulo: "Propuestas del video: elige una",
  desde: "2026-12-01T21:30:00Z", vence: null, decidir: { ruta: null, accion: "propuestas-aprobar" }, detiene: true,
  propuestas: { encargo_id: ENCARGO, brief_id: "brief-1", ronda: 1, quedan_vueltas: 3, avisos: [], lista: [prop("P1", ENSAYO), prop("P2")], ...extra },
})
const decision = (extra: Record<string, unknown> = {}) => normalizarDecisiones({ decisiones: [fila(extra)], fuentes: [], sin_fuente: [], completo: true }).decisiones[0] as Decision & { propuestas: Propuestas }
const ok = () => vi.fn<(u: string, i?: RequestInit) => Promise<Response>>(() => Promise.resolve(new Response(JSON.stringify({ ok: true, accion: "propuestas-aprobar" }), { status: 200, headers: { "content-type": "application/json" } })))
const conGris = (v: ReturnType<typeof render>) => v.container.querySelector("[data-con-ensayo-3d]") as HTMLButtonElement | null
const elegir = (v: ReturnType<typeof render>, id: string) => fireEvent.click(v.container.querySelector(`[data-elegir="${id}"]`)!)
const aprobar = async (v: ReturnType<typeof render>, f: ReturnType<typeof ok>) => {
  fireEvent.click(v.container.querySelector('[data-verbo="aprobar"]')!)
  await waitFor(() => expect(f).toHaveBeenCalledTimes(1))
  return JSON.parse(String(f.mock.calls[0][1]!.body))
}

describe("el dato: el ensayo de cada propuesta", () => {
  it("🔴 se lee solo con planos y aviso legibles; si no, null (no se ofrece la opción)", () => {
    const leer = (ensayo: unknown) => leerPropuestas({ ...fila().propuestas, lista: [prop("P1", ensayo)] })!.lista[0].ensayo
    expect(leer(ENSAYO)).toEqual({ planos: [1], segundos: 4, costo_de_lista_usd: 0.47, aviso: AVISO })
    for (const e of [undefined, null, {}, { planos: [], aviso: AVISO }, { planos: [1] }, { planos: [0, -1, 1.5, "1"], aviso: AVISO }, { planos: [1], aviso: "  " }, "sí"]) expect(leer(e), JSON.stringify(e)).toBeNull()
    expect(leer({ planos: [2], aviso: AVISO, costo_de_lista_usd: -3, segundos: "4" })).toEqual({ planos: [2], segundos: null, costo_de_lista_usd: null, aviso: AVISO })
  })
})

describe("la opción en la tarjeta", () => {
  it("🔴 aparece solo al elegir una propuesta con ensayo (aviso + «Aprobar con ensayo 3D»); con la otra, no", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision(), onCerrar: () => undefined }))
    expect(conGris(v)).toBeNull()
    elegir(v, "P2")
    expect(conGris(v)).toBeNull()
    expect(v.container.querySelector("[data-ensayo-3d-aviso]")).toBeNull()
    expect(v.container.querySelector("[data-que-pasa]")!.textContent).toContain("sin texto animado, sin subtítulos, y el resto corre solo")
    elegir(v, "P1")
    expect(conGris(v)!.textContent).toBe("Aprobar con ensayo 3D")
    expect(v.container.querySelector("[data-que-pasa]")!.textContent).toContain("con «Aprobar con ensayo 3D», los clips llevan el video gris")
  })
  it("🔴 con ensayo, el aviso de costo de la plataforma va tal cual, y «Aprobar con ensayo 3D» manda `ensayo_3d: true`", async () => {
    const f = ok()
    const v = render(createElement(PanelPropuestas, { decision: decision(), onCerrar: () => undefined, fetchImpl: f as never }))
    elegir(v, "P1")
    expect(v.container.querySelector("[data-ensayo-3d-aviso]")!.textContent).toBe(AVISO)
    fireEvent.click(conGris(v)!)
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1))
    expect(JSON.parse(String(f.mock.calls[0][1]!.body))).toEqual({ encargo_id: ENCARGO, ronda: 1, propuesta_id: "P1", texto_animado: false, subtitulos: false, ensayo_3d: true })
  })
  it("🔴 «Aprobar» (el principal) manda `ensayo_3d: false`", async () => {
    const f = ok()
    const v = render(createElement(PanelPropuestas, { decision: decision(), onCerrar: () => undefined, fetchImpl: f as never }))
    elegir(v, "P1")
    expect((await aprobar(v, f)).ensayo_3d).toBe(false)
  })
  it("🔴 aprobar la propuesta sin ensayo no lo manda, aunque antes se eligiera la que lo trae", async () => {
    const f = ok()
    const v = render(createElement(PanelPropuestas, { decision: decision(), onCerrar: () => undefined, fetchImpl: f as never }))
    elegir(v, "P1"); elegir(v, "P2")
    expect(await aprobar(v, f)).toEqual({ encargo_id: ENCARGO, ronda: 1, propuesta_id: "P2", texto_animado: false, subtitulos: false })
  })
  it("en IMAGEN no aparece", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision({ familia: "imagen" }), onCerrar: () => undefined }))
    elegir(v, "P1")
    expect(conGris(v)).toBeNull()
    expect(v.container.querySelector("[data-ensayo-3d-aviso]")).toBeNull()
  })
  it("al pedir cambios no aparece", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision(), onCerrar: () => undefined }))
    elegir(v, "P1"); fireEvent.click(v.container.querySelector('[data-verbo="pedir_cambios"]')!)
    expect(conGris(v)).toBeNull()
    expect(v.container.querySelector("[data-ensayo-3d-aviso]")).toBeNull()
  })
  it("🔴 la puerta del tablero pasa `ensayo_3d` solo si es verdadero o falso", () => {
    const a = ACCIONES["propuestas-aprobar"]
    expect(a.validar({ encargo_id: ENCARGO, ronda: 1, propuesta_id: "P1", ensayo_3d: true })).toEqual({ ok: true, cuerpo: { encargo_id: ENCARGO, ronda: 1, propuesta_id: "P1", ensayo_3d: true } })
    expect(a.validar({ encargo_id: ENCARGO, ronda: 1, propuesta_id: "P1", ensayo_3d: false })).toEqual({ ok: true, cuerpo: { encargo_id: ENCARGO, ronda: 1, propuesta_id: "P1", ensayo_3d: false } })
    expect(a.validar({ encargo_id: ENCARGO, ronda: 1, propuesta_id: "P1" })).toEqual({ ok: true, cuerpo: { encargo_id: ENCARGO, ronda: 1, propuesta_id: "P1" } })
    for (const t of ["true", 1, 0, null, "con", {}]) expect(a.validar({ encargo_id: ENCARGO, ronda: 1, propuesta_id: "P1", ensayo_3d: t }).ok, JSON.stringify(t)).toBe(false)
  })
})
