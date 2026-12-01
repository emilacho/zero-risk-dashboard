// @vitest-environment jsdom
/**
 * 1-dic · Sprint 3 · M7 + M4c · el efecto por plano en la tarjeta de propuestas (CC4 · boceto `raw/evidencia/2026-12-01-boceto-m7-efecto-por-plano/` · DALE de Emilio 08:05Z).
 *  · en la tira de tiempos, el bloque del plano lleva «✦ <efecto>» (y «+N» si hay más); su etiqueta dice los efectos con su dato;
 *  · en cada cuadro del guion gráfico, bajo el texto en pantalla, una línea por efecto «✦ Nombre · dato», o «sin efecto»;
 *  · lo que no trae id y nombre no se dibuja (no se inventa). Dos clientes de rubros distintos (taller, panadería).
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "@testing-library/react"
import { createElement } from "react"
import { normalizarDecisiones, type Decision } from "@/lib/direccion-decisiones"
import { efectoLegible, leerEfectosDelPlano, type Propuestas } from "@/lib/propuestas"
import { PanelPropuestas } from "@/components/nuevo/PanelPropuestas"

afterEach(cleanup)
const ENCARGO = "6f1e2d3c-4b5a-4968-8776-655443322110"
const IMG = (n: string) => `https://almacen.example/borradores/${n}.jpg`
const NAVAJA = { id: "corte_de_navaja", nombre: "Corte de navaja", dato: null }
const BILLETE = { id: "billete", nombre: "Billete", dato: "1.200 clientes" }
const LAPIZ = { id: "palabra_a_lapiz", nombre: "Palabra a lápiz", dato: null }
const pl = (n: number, desde: number, hasta: number, imagenes: string[], efectos?: unknown) => ({ n, desde, hasta, rol: "prueba", se_ve: `plano ${n}`, texto_en_pantalla: n === 1 ? "Hoy" : null, imagenes, ...(efectos === undefined ? {} : { efectos }) })
const PLANOS = [pl(1, 0, 2, [IMG("1")], [NAVAJA]), pl(2, 2, 8, [IMG("2a"), IMG("2b")], [BILLETE, LAPIZ]), pl(3, 8, 12, [IMG("3")], []), pl(4, 12, 14, [IMG("4")])]
const video = (planos: unknown[]) => ({
  encargo_id: ENCARGO, brief_id: "b-1", ronda: 1, quedan_vueltas: 2, avisos: [],
  lista: [{ id: "P1", nombre: "La pieza", concepto: "Algo que cambia.", segundos: 14, red: "Instagram", objetivo: "Citas", por_que: "Se ve.", video_url: null, costo: { borrador_usd: 0.28, final_usd: 6.35 }, planos }],
})
const decision = (propuestas: Record<string, unknown>, cliente: string) => {
  const fila = { id: ENCARGO, tipo: "propuestas", fuente: "oficina_turnos", client_id: "c1", cliente, titulo: "Propuestas: elige una", desde: "2026-12-01T09:00:00Z", vence: null, decidir: { ruta: null, accion: "propuestas-aprobar" }, detiene: true, propuestas }
  return normalizarDecisiones({ decisiones: [fila], fuentes: [], sin_fuente: [], completo: true }).decisiones[0] as Decision & { propuestas: Propuestas }
}
const abrir = (planos: unknown[], cliente: string) => render(createElement(PanelPropuestas, { decision: decision(video(planos), cliente), onCerrar: () => undefined, elegidaInicial: null })).container
const bloque = (c: HTMLElement, n: number) => c.querySelector(`[data-lamina-de-tiempos] [data-tramo="${n}"]`) as HTMLElement
const cuadros = (c: HTMLElement) => [...c.querySelectorAll("[data-guion-grafico] [data-plano]")] as HTMLElement[]

describe.each([["taller", "Taller El Pistón"], ["panadería", "Panadería La Espiga"]])("M7 · el efecto por plano · %s", (_r, cliente) => {
  it("🔴 en la tira: «✦ <efecto>» en el bloque del plano, «+N» si hay más, nada si no lleva", () => {
    const c = abrir(PLANOS, cliente)
    expect([1, 2, 3, 4].map((n) => bloque(c, n).querySelector("[data-efecto-del-tramo]")?.textContent ?? null)).toEqual(["✦ Corte de navaja", "✦ Billete +1", null, null])
  })
  it("🔴 la etiqueta del bloque dice los efectos con su dato (lector de pantalla y al pasar el mouse)", () => {
    const c = abrir(PLANOS, cliente)
    const b = (n: number) => bloque(c, n).querySelector("button")!
    expect(b(2).getAttribute("aria-label")).toBe("Ver el plano 2 (2–8 s) · efecto: Billete · 1.200 clientes; Palabra a lápiz")
    expect(b(2).getAttribute("title")).toBe("2 · Prueba · 2–8 s · Billete · 1.200 clientes; Palabra a lápiz")
    expect(b(3).getAttribute("aria-label")).toBe("Ver el plano 3 (8–12 s)")
  })
  it("🔴 en cada cuadro, bajo el texto: una línea por efecto con su dato, o «sin efecto»; la celda que sigue el plano no la repite", () => {
    const c = abrir(PLANOS, cliente)
    const lineas = cuadros(c).map((x) => [x.getAttribute("data-plano"), x.querySelector("[data-efecto-del-plano]")?.textContent ?? null])
    expect(lineas).toEqual([["1", "✦ Corte de navaja"], ["2", "✦ Billete · 1.200 clientes✦ Palabra a lápiz"], ["2", null], ["3", "sin efecto"]])
    const p2 = cuadros(c)[1].querySelector("[data-efecto-del-plano]")!
    expect([...p2.children].map((e) => e.textContent)).toEqual(["✦ Billete · 1.200 clientes", "✦ Palabra a lápiz"])
  })
})

describe("M7 · lo que no cuadra no se dibuja", () => {
  it("🔴 un plano sin el campo, o con basura, queda como «sin efecto» y sin marca en la tira", () => {
    const c = abrir([pl(1, 0, 4, [IMG("1")]), pl(2, 4, 8, [IMG("2")], [{ id: "x" }, { nombre: "Sin id" }, null, "corte_de_navaja"]), pl(3, 8, 12, [IMG("3")], "no es lista")], "Taller El Pistón")
    expect(c.querySelectorAll("[data-efecto-del-tramo]")).toHaveLength(0)
    expect(cuadros(c).map((x) => x.querySelector("[data-efecto-del-plano]")?.textContent)).toEqual(["sin efecto", "sin efecto", "sin efecto"])
  })
  it("🔴 la lectura: id y nombre obligatorios, dato recortado o null; en palabras, «Nombre · dato»", () => {
    expect(leerEfectosDelPlano([{ id: " billete ", nombre: " Billete ", dato: " 35 años " }, { id: "a", nombre: "" }, { id: "", nombre: "B" }, { id: "c", nombre: "C", dato: "  " }])).toEqual([{ id: "billete", nombre: "Billete", dato: "35 años" }, { id: "c", nombre: "C", dato: null }])
    for (const x of [undefined, null, {}, "x", 3]) expect(leerEfectosDelPlano(x)).toEqual([])
    expect(efectoLegible(BILLETE)).toBe("Billete · 1.200 clientes")
    expect(efectoLegible(NAVAJA)).toBe("Corte de navaja")
  })
})
