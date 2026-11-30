// @vitest-environment jsdom
/**
 * Sprint 3 · M7 (CC4 · boceto aprobado por Emilio 29-nov 14:07Z · `raw/evidencia/2026-11-29-m7-lamina-con-tiempos-y-costo/`).
 * El dueño aprueba viendo la pieza ENTERA con sus tiempos y lo que costará el final, antes de pagar el video:
 *  · arriba del visor de 4, una tira con un bloque por plano, tan ancho como sus segundos, con su número y su tramo; tocar un bloque lleva el visor a ese plano
 *    (no elige nada); sin tiempos no se dibuja (no se inventan) y en las piezas de imagen no va;
 *  · «Final ≈ US$ X cotizado gratis» cuando la plataforma cotizó; sin cifra, el «sin dato» de siempre (sin «cotizado»).
 * Dos clientes de rubros distintos (taller, panadería).
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render } from "@testing-library/react"
import { createElement } from "react"
import { normalizarDecisiones, type Decision } from "@/lib/direccion-decisiones"
import type { Propuestas } from "@/lib/propuestas"
import { PanelPropuestas } from "@/components/nuevo/PanelPropuestas"

afterEach(cleanup)
const ENCARGO = "6f1e2d3c-4b5a-4968-8776-655443322110"
const IMG = (n: string) => `https://almacen.example/borradores/${n}.jpg`
const pl = (n: number, desde: number | null, hasta: number | null, imagenes: string[]) => ({ n, desde, hasta, rol: "prueba", se_ve: `plano ${n}`, texto_en_pantalla: null, imagenes })

const video = (final: number | null, planos = [pl(1, 0, 2, [IMG("1")]), pl(2, 2, 8, [IMG("2a"), IMG("2b")]), pl(3, 8, 12, [IMG("3a"), IMG("3b")]), pl(4, 12, 14, [IMG("4")])]) => ({
  encargo_id: ENCARGO, brief_id: "b-1", ronda: 1, quedan_vueltas: 2, avisos: [],
  lista: [{ id: "P1", nombre: "El motor como nuevo", concepto: "Un motor sucio que sale limpio.", segundos: 14, red: "Instagram", objetivo: "Citas", por_que: "El cambio se ve.", video_url: null, costo: { borrador_usd: 0.28, final_usd: final }, planos }],
})
const imagen = () => ({
  encargo_id: ENCARGO, brief_id: null, ronda: 1, quedan_vueltas: 2, avisos: [], familia: "imagen", clase: "kit",
  lista: [{ id: "P1", nombre: "Pan del día", concepto: "El pan recién salido.", red: "WhatsApp", objetivo: "Pedidos", por_que: "Lo fresco vende.", costo: { borrador_usd: 0.02, final_usd: null }, planos: [1, 2, 3, 4, 5].map((n) => ({ n, rol: "prueba", se_ve: `Pan ${n}`, texto_en_pantalla: null, imagenes: [IMG(`p${n}`)] })) }],
})
const decision = (propuestas: Record<string, unknown>, cliente: string) => {
  const fila = { id: ENCARGO, tipo: "propuestas", fuente: "oficina_turnos", client_id: "c1", cliente, titulo: "Propuestas: elige una", desde: "2026-11-29T13:00:00Z", vence: null, decidir: { ruta: null, accion: "propuestas-aprobar" }, detiene: true, propuestas }
  return normalizarDecisiones({ decisiones: [fila], fuentes: [], sin_fuente: [], completo: true }).decisiones[0] as Decision & { propuestas: Propuestas }
}
const abrir = (d: Decision & { propuestas: Propuestas }) => render(createElement(PanelPropuestas, { decision: d, onCerrar: () => undefined, elegidaInicial: null })).container
const tira = (c: HTMLElement) => c.querySelector("[data-lamina-de-tiempos]") as HTMLElement | null

describe("M7 · la tira de tiempos: la pieza entera antes de pagar el video", () => {
  it("un bloque por plano, en orden, con su número y su tramo, tan ancho como sus segundos", () => {
    const c = abrir(decision(video(6.35), "Taller El Pistón"))
    const bloques = [...tira(c)!.querySelectorAll("[data-tramo]")] as HTMLElement[]
    expect(bloques.map((b) => b.getAttribute("data-tramo"))).toEqual(["1", "2", "3", "4"])
    expect(bloques.map((b) => b.textContent)).toEqual(["1 0–2 s", "2 2–8 s", "3 8–12 s", "4 12–14 s"])
    expect(bloques.map((b) => b.style.flexGrow)).toEqual(["2", "6", "4", "2"])
    // cada bloque lleva el primer cuadro de su plano
    expect(bloques.map((b) => b.querySelector("img")?.getAttribute("src"))).toEqual([IMG("1"), IMG("2a"), IMG("3a"), IMG("4")])
    expect(tira(c)!.querySelector("button")?.getAttribute("aria-label")).toBe("Ver el plano 1 (0–2 s)")
  })
  it("tocar un bloque lleva el visor a ese plano (sin pasar del final) y no elige la propuesta", () => {
    const c = abrir(decision(video(6.35), "Taller El Pistón"))
    const cuantos = () => c.querySelector("[data-cuantos]")?.textContent
    expect(cuantos()).toBe("1–4 de 6")
    fireEvent.click(tira(c)!.querySelector('[data-tramo="3"] button')!)
    // el plano 3 empieza en la celda 4 (el 2 trae dos cuadros): la ventana de 4 queda en la última posible, 3–6
    expect(cuantos()).toBe("3–6 de 6")
    expect([...c.querySelectorAll("[data-guion-grafico] [data-plano]")].map((x) => x.getAttribute("data-plano"))).toEqual(["2", "3", "3", "4"])
    fireEvent.click(tira(c)!.querySelector('[data-tramo="1"] button')!)
    expect(cuantos()).toBe("1–4 de 6")
    expect(c.querySelector("[data-marca-elegida]")).toBeNull()
  })
  it("🟡 d7 de CC5 · con menos cuadros que los que caben a lo ancho, tocar el último plano no corre el visor a negativo: se siguen viendo todos", () => {
    const c = abrir(decision(video(6.35, [pl(1, 0, 4, [IMG("1")]), pl(2, 4, 8, [IMG("2")]), pl(3, 8, 12, [IMG("3")])]), "Taller El Pistón"))
    const visibles = () => [...c.querySelectorAll("[data-guion-grafico] [data-plano]")].map((x) => x.getAttribute("data-plano"))
    expect(visibles()).toEqual(["1", "2", "3"])
    fireEvent.click(tira(c)!.querySelector('[data-tramo="3"] button')!)
    expect(visibles()).toEqual(["1", "2", "3"])
  })
  it("sin tiempos no se dibuja (no se inventan); con algún plano sin tiempos, solo van los que los traen", () => {
    expect(tira(abrir(decision(video(null, [pl(1, null, null, [IMG("1")]), pl(2, null, null, [])]), "Panadería La Espiga")))).toBeNull()
    cleanup()
    const c = abrir(decision(video(null, [pl(1, 0, 4, [IMG("1")]), pl(2, null, null, []), pl(3, 4, 4, []), pl(4, 4, 9, [])]), "Panadería La Espiga"))
    expect([...tira(c)!.querySelectorAll("[data-tramo]")].map((b) => b.getAttribute("data-tramo"))).toEqual(["1", "4"])
  })
  it("en una pieza de imagen no hay tira, aunque sus láminas traigan segundos", () => {
    expect(tira(abrir(decision(imagen(), "Panadería La Espiga")))).toBeNull()
    cleanup()
    const conSegundos = imagen()
    conSegundos.lista[0].planos = conSegundos.lista[0].planos.map((p, i) => ({ ...p, desde: i * 3, hasta: i * 3 + 3 }))
    expect(tira(abrir(decision(conSegundos, "Panadería La Espiga")))).toBeNull()
  })
})

describe("M7 · el costo final cotizado", () => {
  it("con cifra: «Final ≈ US$ 6,35 cotizado gratis»", () => {
    const c = abrir(decision(video(6.35), "Taller El Pistón"))
    expect(c.querySelector("[data-costo-final]")?.textContent).toBe("Final ≈ US$ 6,35 cotizado gratis")
  })
  it("🟡 d10 de CC5 · una cotización de US$ 0 es una cifra: «Final ≈ US$ 0,00 cotizado gratis», no el «sin dato»", () => {
    const f = abrir(decision(video(0), "Taller El Pistón")).querySelector("[data-costo-final]") as HTMLElement
    expect(f.querySelector("[data-sin-dato]")).toBeNull()
    expect(f.textContent).toMatch(/^Final ≈ US\$ 0([,.]00)? cotizado gratis$/)
  })
  it("sin cifra: el «sin dato» de siempre, sin «≈» ni «cotizado»", () => {
    const c = abrir(decision(video(null), "Panadería La Espiga"))
    const f = c.querySelector("[data-costo-final]") as HTMLElement
    expect(f.querySelector("[data-sin-dato]")).not.toBeNull()
    expect(f.textContent).not.toContain("≈")
    expect(f.textContent).not.toContain("cotizado")
  })
})
