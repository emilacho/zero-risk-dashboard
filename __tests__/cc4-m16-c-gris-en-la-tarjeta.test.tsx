// @vitest-environment jsdom
/**
 * 29-dic · M16 (C) · CC4 · el gris en la tarjeta de Propuestas, como el boceto aprobado por Emilio 22:11
 * (`raw/evidencia/2026-12-29-cc4-m16-c-seco-con-la-viva/muestra-para-emilio/tarjeta.png`):
 *  - la miniatura «Ensayo 3D» (el video gris del plano, mudo y en bucle) junto a la imagen clave de cada plano que lo trae;
 *  - con ensayo, los 3 botones en el orden del boceto: Aprobar · Aprobar con ensayo 3D · Pedir cambios;
 *  - el aviso de costo de la plataforma, tal cual.
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react"
import { createElement } from "react"
import { leerPropuestas, type Propuestas } from "@/lib/propuestas"
import { normalizarDecisiones, type Decision } from "@/lib/direccion-decisiones"
import { PanelPropuestas, celdasConElGris, celdasDelGuion } from "@/components/nuevo/PanelPropuestas"

afterEach(cleanup)
const ENCARGO = "6f1c2a90-3b7e-4d1a-9c55-0e2b7d4a8f11"
const AVISO = "Con ensayo 3D, los planos 1, 3 (7 s) van al modelo con el video gris de referencia, que cuesta más que el clip normal; la cifra exacta la da la cotización del proveedor antes de pedir los clips"
const G1 = "https://almacen.ejemplo/ensayos/p1-plano-1.mp4"
const G3 = "https://almacen.ejemplo/ensayos/p1-plano-3.mp4"
const plano = (n: number, imagenes: string[] = [`https://almacen.ejemplo/cuadros/${n}.jpg`]) => ({ n, desde: (n - 1) * 3, hasta: n * 3, rol: "captar", dice: null, se_ve: `plano ${n}`, texto_en_pantalla: null, producto: null, imagenes })
const ensayo = (videos: unknown) => ({ planos: [1, 3], segundos: 7, costo_de_lista_usd: 0.82, aviso: AVISO, videos })
const prop = (id: string, e?: unknown) => ({ id, nombre: `Propuesta ${id}`, concepto: "c", segundos: 9, red: "Instagram", objetivo: "o", por_que: "p", video_url: null, costo: { borrador_usd: null, final_usd: null }, planos: [plano(1), plano(2), plano(3)], ...(e !== undefined ? { ensayo: e } : {}) })
const fila = (lista: unknown[], extra: Record<string, unknown> = {}) => ({
  id: ENCARGO, tipo: "propuestas", fuente: "oficina_turnos", client_id: "b7c9e2d4-1a3f-4e8b-9d6c-5f0a2b3c4d5e", cliente: "Restaurante de práctica", titulo: "Propuestas del video: elige una",
  desde: "2026-12-29T21:30:00Z", vence: null, decidir: { ruta: null, accion: "propuestas-aprobar" }, detiene: true,
  propuestas: { encargo_id: ENCARGO, brief_id: "brief-1", ronda: 1, quedan_vueltas: 2, avisos: [], lista, ...extra },
})
const decision = (lista: unknown[], extra: Record<string, unknown> = {}) => normalizarDecisiones({ decisiones: [fila(lista, extra)], fuentes: [], sin_fuente: [], completo: true }).decisiones[0] as Decision & { propuestas: Propuestas }
const CON_GRIS = [prop("P1", ensayo([{ n: 1, url: G1 }, { n: 3, url: G3 }])), prop("P2")]
const ok = () => vi.fn<(u: string, i?: RequestInit) => Promise<Response>>(() => Promise.resolve(new Response(JSON.stringify({ ok: true, accion: "propuestas-aprobar" }), { status: 200, headers: { "content-type": "application/json" } })))
const tarjeta = (v: ReturnType<typeof render>, id: string) => v.container.querySelector(`[data-propuesta="${id}"]`)!
const elegir = (v: ReturnType<typeof render>, id: string) => fireEvent.click(v.container.querySelector(`[data-elegir="${id}"]`)!)
const botones = (v: ReturnType<typeof render>) => [...v.container.querySelectorAll("[data-pie] [data-verbo], [data-pie] [data-volver]")].map((b) => b.textContent)
const cuerpo = async (f: ReturnType<typeof ok>) => { await waitFor(() => expect(f).toHaveBeenCalledTimes(1)); return JSON.parse(String(f.mock.calls[0][1]!.body)) }

describe("el dato: los videos grises de la propuesta", () => {
  const leer = (videos: unknown) => leerPropuestas(fila([prop("P1", ensayo(videos))]).propuestas)!.lista[0].ensayo
  it("🔴 se leen solo con dirección web y de un plano con ensayo, uno por plano", () => {
    expect(leer([{ n: 1, url: G1 }, { n: 3, url: G3 }])!.videos).toEqual([{ n: 1, url: G1 }, { n: 3, url: G3 }])
    expect(leer([{ n: 1, url: "almacen/p1.mp4" }, { n: 2, url: G1 }, { n: 1, url: G1 }, { n: 1, url: G3 }, { n: "3", url: G3 }, "x", null])!.videos).toEqual([{ n: 1, url: G1 }])
  })
  it("🔴 sin ningún video legible, el ensayo queda como antes (sin `videos`)", () => {
    for (const v of [undefined, null, [], [{ n: 2, url: G1 }], "sí"]) expect(leer(v), JSON.stringify(v)).not.toHaveProperty("videos")
  })
})

describe("la miniatura «Ensayo 3D» junto a la imagen clave", () => {
  it("🔴 cada plano con gris lleva su video justo después de su imagen clave; el plano sin gris, no", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision(CON_GRIS), onCerrar: () => undefined }))
    const orden = [...tarjeta(v, "P1").querySelectorAll("[data-guion-grafico] > li")].map((li) => (li.hasAttribute("data-gris") ? `gris-${li.getAttribute("data-gris")}` : `plano-${li.getAttribute("data-plano")}`))
    expect(orden).toEqual(["plano-1", "gris-1", "plano-2", "plano-3"])
    const g1 = tarjeta(v, "P1").querySelector('[data-gris="1"]')!
    const video = g1.querySelector("video")!
    expect(video.getAttribute("src")).toBe(G1)
    expect(video.muted && video.loop && video.autoplay).toBe(true)
    expect(g1.textContent).toContain("Ensayo 3D")
    expect(tarjeta(v, "P2").querySelector("[data-gris]")).toBeNull()
  })
  it("🔴 el gris del plano 3 se ve al pasar con la flecha", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision(CON_GRIS), onCerrar: () => undefined }))
    fireEvent.click(tarjeta(v, "P1").querySelector('[data-flecha="despues"]')!)
    expect(tarjeta(v, "P1").querySelector('[data-gris="3"] video')!.getAttribute("src")).toBe(G3)
  })
  it("🔴 celdasConElGris: un plano de varios cuadros lleva el gris tras el primero; un video de un plano que no está, no se dibuja", () => {
    const planos = leerPropuestas(fila([{ ...prop("P1"), planos: [plano(1, ["https://a/1a.jpg", "https://a/1b.jpg"]), plano(2)] }]).propuestas)!.lista[0].planos
    const c = celdasConElGris(celdasDelGuion(planos), [{ n: 1, url: G1 }, { n: 9, url: G3 }])
    expect(c.map((x) => (x.gris ? `gris-${x.p.n}` : `${x.p.n}.${x.i}`))).toEqual(["1.0", "gris-1", "1.1", "2.0"])
    expect(celdasConElGris(celdasDelGuion(planos))).toEqual(celdasDelGuion(planos))
  })
  it("en IMAGEN no hay gris", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision(CON_GRIS, { familia: "imagen", clase: "carrusel" }), onCerrar: () => undefined }))
    expect(v.container.querySelector("[data-gris]")).toBeNull()
    // 30-dic · CC6 s14: el gris tampoco entra como lámina vacía; son las 3 láminas de los planos, cada una con su imagen
    const t = tarjeta(v, "P1")
    expect([...t.querySelectorAll("[data-lamina]")].map((l) => l.getAttribute("data-lamina"))).toEqual(["1", "2", "3"])
    expect(t.querySelector("[data-cuadro-vacio]")).toBeNull()
  })
})

describe("los 3 botones y el aviso", () => {
  it("🔴 con ensayo: Aprobar · Aprobar con ensayo 3D · Pedir cambios, y el aviso de la plataforma tal cual", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision(CON_GRIS), onCerrar: () => undefined }))
    elegir(v, "P1")
    expect(botones(v)).toEqual(["Aprobar", "Aprobar con ensayo 3D", "Pedir cambios"])
    expect(v.container.querySelector("[data-ensayo-3d-aviso]")!.textContent).toBe(AVISO)
  })
  it("🔴 «Aprobar» manda `ensayo_3d: false` y «Aprobar con ensayo 3D», `true`", async () => {
    for (const [sel, esperado] of [['[data-verbo="aprobar"]:not([data-con-ensayo-3d])', false], ["[data-con-ensayo-3d]", true]] as const) {
      const f = ok()
      const v = render(createElement(PanelPropuestas, { decision: decision(CON_GRIS), onCerrar: () => undefined, fetchImpl: f as never }))
      elegir(v, "P1"); fireEvent.click(v.container.querySelector(sel)!)
      expect((await cuerpo(f)).ensayo_3d, sel).toBe(esperado)
      cleanup()
    }
  })
  it("🔴 la propuesta sin ensayo: solo Pedir cambios y Aprobar, sin aviso, y no manda `ensayo_3d`", async () => {
    const f = ok()
    const v = render(createElement(PanelPropuestas, { decision: decision(CON_GRIS), onCerrar: () => undefined, fetchImpl: f as never }))
    elegir(v, "P2")
    expect(botones(v)).toEqual(["Pedir cambios", "Aprobar"])
    expect(v.container.querySelector("[data-ensayo-3d-aviso]")).toBeNull()
    fireEvent.click(v.container.querySelector('[data-verbo="aprobar"]')!)
    expect(await cuerpo(f)).not.toHaveProperty("ensayo_3d")
  })
  it("🔴 sin rondas de cambios, con ensayo: los dos de aprobar, sin «Pedir cambios»", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision(CON_GRIS, { quedan_vueltas: 0 }), onCerrar: () => undefined }))
    elegir(v, "P1")
    expect(botones(v)).toEqual(["Aprobar", "Aprobar con ensayo 3D"])
  })
  it("🔴 al pedir cambios: Volver y Pedir cambios; ni el botón del gris ni el aviso", () => {
    const v = render(createElement(PanelPropuestas, { decision: decision(CON_GRIS), onCerrar: () => undefined }))
    elegir(v, "P1"); fireEvent.click(v.container.querySelector('[data-verbo="pedir_cambios"]')!)
    expect(botones(v)).toEqual(["Volver", "Pedir cambios"])
    expect(v.container.querySelector("[data-ensayo-3d-aviso]")).toBeNull()
  })
  it("🔴 mientras sale «Aprobar con ensayo 3D», todos los botones quedan apagados", async () => {
    let soltar: (r: Response) => void = () => undefined
    const f = vi.fn(() => new Promise<Response>((r) => { soltar = r }))
    const v = render(createElement(PanelPropuestas, { decision: decision(CON_GRIS), onCerrar: () => undefined, fetchImpl: f as never }))
    elegir(v, "P1"); fireEvent.click(v.container.querySelector("[data-con-ensayo-3d]")!)
    await waitFor(() => expect(v.container.querySelector("[data-con-ensayo-3d]")!.getAttribute("aria-busy")).toBe("true"))
    expect([...v.container.querySelectorAll("[data-pie] button")].every((b) => (b as HTMLButtonElement).disabled)).toBe(true)
    soltar(new Response(JSON.stringify({ ok: true }), { status: 200 }))
  })
})
