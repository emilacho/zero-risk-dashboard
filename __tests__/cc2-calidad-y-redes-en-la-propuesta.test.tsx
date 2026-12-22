// @vitest-environment jsdom
/**
 * 22-dic · (c) calidad y redes (CC2) · boceto aprobado por Emilio 20:52Z (literal): «Recorte a otras redes: automático respetando zonas importantes (caras,
 * producto, texto); si un plano no entra bien, lo marca la revisión de calidad». Lenovo 00:12Z: (2) solo 720p y 1080p directo (sin «escalado»), (3) el recorte es de CC4.
 * Los botones salen SOLO si la plataforma los ofrece (`elige_calidad` en la tarjeta): no se muestra lo que la plataforma ignoraría.
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react"
import { createElement } from "react"
import { leerEleccionDeCalidad, leerPropuestas, type Propuestas } from "@/lib/propuestas"
import { normalizarDecisiones, type Decision } from "@/lib/direccion-decisiones"
import { ACCIONES } from "@/lib/tablero-acciones"
import { PanelPropuestas } from "@/components/nuevo/PanelPropuestas"

afterEach(cleanup)
const ENCARGO = "6f1c2a90-3b7e-4d1a-9c55-0e2b7d4a8f11"
const plano = (n: number) => ({ n, desde: (n - 1) * 4, hasta: n * 4, rol: "captar", dice: null, se_ve: `plano ${n}`, texto_en_pantalla: null, producto: null, imagen_url: null })
const prop = (id: string) => ({ id, nombre: `Propuesta ${id}`, concepto: "c", segundos: 10, red: "Instagram", objetivo: "o", por_que: "p", video_url: null, costo: { borrador_usd: null, final_usd: null }, planos: [plano(1), plano(2)] })
const ELIGE = { calidades: ["720p", "1080p"], formatos: ["9:16", "4:5", "1:1"], no_alcanzan: [] as string[] }
const fila = (extra: Record<string, unknown> = {}) => ({
  id: ENCARGO, tipo: "propuestas", fuente: "oficina_turnos", client_id: "b7c9e2d4-1a3f-4e8b-9d6c-5f0a2b3c4d5e", cliente: "Clínica", titulo: "Propuestas del video: elige una",
  desde: "2026-12-22T00:30:00Z", vence: null, decidir: { ruta: null, accion: "propuestas-aprobar" }, detiene: true,
  propuestas: { encargo_id: ENCARGO, brief_id: "brief-1", ronda: 1, quedan_vueltas: 3, avisos: [], lista: [prop("P1"), prop("P2")], ...extra },
})
const decision = (extra: Record<string, unknown> = {}) => normalizarDecisiones({ decisiones: [fila(extra)], fuentes: [], sin_fuente: [], completo: true }).decisiones[0] as Decision & { propuestas: Propuestas }
const ok = () => vi.fn<(u: string, i?: RequestInit) => Promise<Response>>(() => Promise.resolve(new Response(JSON.stringify({ ok: true, accion: "propuestas-aprobar" }), { status: 200, headers: { "content-type": "application/json" } })))
const elegir = (v: ReturnType<typeof render>, id: string) => fireEvent.click(v.container.querySelector(`[data-elegir="${id}"]`)!)
const aprobar = async (v: ReturnType<typeof render>, f: ReturnType<typeof ok>) => {
  fireEvent.click(v.container.querySelector('[data-verbo="aprobar"]')!)
  await waitFor(() => expect(f).toHaveBeenCalledTimes(1))
  return JSON.parse(String(f.mock.calls[0][1]!.body))
}
const calidadBtn = (v: ReturnType<typeof render>, c: string) => v.container.querySelector(`[data-opcion-calidad="${c}"]`) as HTMLButtonElement | null
const redBtn = (v: ReturnType<typeof render>, r: string) => v.container.querySelector(`[data-opcion-red="${r}"]`) as HTMLButtonElement | null

describe("el dato: lo que la plataforma deja elegir", () => {
  it("🔴 solo calidades y formatos conocidos, sin repetir; sin alguno de los dos, null", () => {
    expect(leerEleccionDeCalidad(ELIGE)).toEqual(ELIGE)
    expect(leerEleccionDeCalidad({ calidades: ["720p", "1080p_escalado", "4k", "720p"], formatos: ["9:16", "16:9"] })).toEqual({ calidades: ["720p"], formatos: ["9:16"], no_alcanzan: [] })
    // la que no alcanza solo cuenta si está entre las que se ofrecen; sin el dato, ninguna
    expect(leerEleccionDeCalidad({ ...ELIGE, no_alcanzan: ["1080p", "4k", "1080p"] })!.no_alcanzan).toEqual(["1080p"])
    expect(leerEleccionDeCalidad({ calidades: ["720p", "1080p"], formatos: ["9:16"] })!.no_alcanzan).toEqual([])
    for (const x of [undefined, null, {}, { calidades: ["720p"] }, { formatos: ["9:16"] }, { calidades: [], formatos: ["9:16"] }, "sí"]) expect(leerEleccionDeCalidad(x), JSON.stringify(x)).toBeNull()
  })
  it("🔴 la tarjeta lo lleva en video; en imagen, nunca", () => {
    expect(leerPropuestas(fila({ elige_calidad: ELIGE }).propuestas)!.elige_calidad).toEqual(ELIGE)
    expect(leerPropuestas(fila().propuestas)!.elige_calidad).toBeNull()
    expect(leerPropuestas(fila({ elige_calidad: ELIGE, familia: "imagen" }).propuestas)?.elige_calidad ?? null).toBeNull()
  })
})

describe("la tarjeta", () => {
  it("🔴 sin `elige_calidad` (plataforma apagada): no hay botones y aprobar no manda calidad ni formatos (como hoy)", async () => {
    const f = ok()
    const v = render(createElement(PanelPropuestas, { decision: decision(), onCerrar: () => undefined, fetchImpl: f as never }))
    elegir(v, "P1")
    expect(v.container.querySelector("[data-calidad]")).toBeNull()
    expect(v.container.querySelector("[data-redes]")).toBeNull()
    expect(v.container.querySelector("[data-que-pasa]")!.textContent).toContain("en máxima calidad")
    const body = await aprobar(v, f)
    expect(body).not.toHaveProperty("calidad")
    expect(body).not.toHaveProperty("formatos")
  })
  it("🔴 con `elige_calidad`: 720p y 1080p directo (sin «escalado»), 720p y 9:16 marcados, y aprobar los manda", async () => {
    const f = ok()
    const v = render(createElement(PanelPropuestas, { decision: decision({ elige_calidad: ELIGE }), onCerrar: () => undefined, fetchImpl: f as never }))
    elegir(v, "P1")
    expect(calidadBtn(v, "720p")!.getAttribute("aria-checked")).toBe("true")
    expect(calidadBtn(v, "1080p")).not.toBeNull()
    expect(calidadBtn(v, "1080p_escalado")).toBeNull()
    expect(v.container.textContent).not.toMatch(/escalad/i)
    expect(redBtn(v, "9:16")!.getAttribute("aria-checked")).toBe("true")
    const body = await aprobar(v, f)
    expect(body).toMatchObject({ propuesta_id: "P1", calidad: "720p", formatos: ["9:16"] })
  })
  it("🔴 el dueño elige 1080p y suma 4:5: lo dice antes de aprobar y lo manda", async () => {
    const f = ok()
    const v = render(createElement(PanelPropuestas, { decision: decision({ elige_calidad: ELIGE }), onCerrar: () => undefined, fetchImpl: f as never }))
    elegir(v, "P2")
    fireEvent.click(calidadBtn(v, "1080p")!)
    fireEvent.click(redBtn(v, "4:5")!)
    expect(v.container.querySelector("[data-calidad-que]")!.textContent).toContain("1080p")
    expect(v.container.querySelector("[data-que-pasa]")!.textContent).toContain("en 1080p directo para 9:16, 4:5")
    const body = await aprobar(v, f)
    expect(body).toMatchObject({ propuesta_id: "P2", calidad: "1080p", formatos: ["9:16", "4:5"] })
  })
  // CC6 00:19Z · el costo de cada calidad con SU cifra medida (720p ≈ 0,2647/s · 1080p ≈ 0,6518/s, 18-nov): la propuesta dura 10 s
  it("🔴 cada botón muestra el costo del video con la cifra de su calidad", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision({ elige_calidad: ELIGE }), onCerrar: () => undefined }))
    elegir(v, "P1")
    expect(calidadBtn(v, "720p")!.textContent).toContain("≈ US$ 2,65")
    expect(calidadBtn(v, "1080p")!.textContent).toContain("≈ US$ 6,52")
  })
  it("🔴 el último formato no se puede quitar (la pieza sale al menos en uno)", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision({ elige_calidad: ELIGE }), onCerrar: () => undefined }))
    elegir(v, "P1")
    expect(redBtn(v, "9:16")!.disabled).toBe(true)
    fireEvent.click(redBtn(v, "1:1")!)
    expect(redBtn(v, "9:16")!.disabled).toBe(false)
  })
  it("🔴 Lenovo 00:32Z · el tope de la campaña no cubre 1080p: el botón lo dice y no se puede elegir; 720p sí, y se aprueba en 720p", async () => {
    const f = ok()
    const v = render(createElement(PanelPropuestas, { decision: decision({ elige_calidad: { ...ELIGE, no_alcanzan: ["1080p"] } }), onCerrar: () => undefined, fetchImpl: f as never }))
    elegir(v, "P1")
    const b = calidadBtn(v, "1080p")!
    expect(b.hasAttribute("data-no-alcanza")).toBe(true)
    expect(b.disabled).toBe(true)
    expect(b.textContent).toContain("no alcanza el tope de la campaña")
    expect(calidadBtn(v, "720p")!.hasAttribute("data-no-alcanza")).toBe(false)
    expect(calidadBtn(v, "720p")!.disabled).toBe(false)
    fireEvent.click(b)
    expect((await aprobar(v, f)).calidad).toBe("720p")
  })
  it("🔴 solo se muestran los que la plataforma ofrece", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision({ elige_calidad: { calidades: ["720p"], formatos: ["9:16", "1:1"], no_alcanzan: [] } }), onCerrar: () => undefined }))
    elegir(v, "P1")
    expect(calidadBtn(v, "1080p")).toBeNull()
    expect(redBtn(v, "4:5")).toBeNull()
    expect(redBtn(v, "1:1")).not.toBeNull()
  })
})

describe("la puerta de la acción (lo que pasa a la plataforma)", () => {
  const validar = (c: Record<string, unknown>) => ACCIONES["propuestas-aprobar"].validar({ encargo_id: ENCARGO, ronda: 1, propuesta_id: "P1", ...c })
  it("🔴 calidad y formatos válidos pasan tal cual", () => {
    expect(validar({ calidad: "1080p", formatos: ["9:16", "1:1"] })).toMatchObject({ ok: true, cuerpo: { calidad: "1080p", formatos: ["9:16", "1:1"] } })
    expect(validar({})).toMatchObject({ ok: true })
    expect((validar({}) as { cuerpo: Record<string, unknown> }).cuerpo).not.toHaveProperty("calidad")
  })
  it("🔴 lo que no se fabrica se rechaza antes de salir", () => {
    for (const c of [{ calidad: "1080p_escalado" }, { calidad: "4k" }, { calidad: 1080 }, { formatos: [] }, { formatos: ["16:9"] }, { formatos: ["9:16", "9:16"] }, { formatos: "9:16" }]) expect(validar(c).ok, JSON.stringify(c)).toBe(false)
  })
})
