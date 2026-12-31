"use client"

import { useState } from "react"
import { Acciones, Aviso, BOTON_PRINCIPAL, BOTON_SECUNDARIO, PanelBase, Rotulo } from "@/components/nuevo/EstiloBase"
import { ConNombres, SinDato } from "@/components/nuevo/FichaDeDecision"
import { NOMBRE_DEL_VERBO, NOMBRE_MIENTRAS_SALE } from "@/lib/ficha-de-decision"
import type { Decision } from "@/lib/direccion-decisiones"
import { TOPE_OBSERVACIONES, claseLegible, contestarPropuestas, dolares, efectoLegible, nombreDeLaLamina, rolLegible, textosDeLaPublicacion, tramo, type CalidadDelVideo, type ClaseDeImagen, type FormatoDeLaPieza, type PlanoDePropuesta, type PropuestaDeVideo, type Propuestas, type ResultadoDePropuestas } from "@/lib/propuestas"

/**
 * PROPUESTAS (Sprint 2 · boceto aprobado por Emilio 16-nov 22:23 · `raw/evidencia/2026-11-16-sprint2-tarjeta-propuestas/`).
 * Se abre encima de Decisiones, en el mismo lugar. Las N propuestas lado a lado; cada una con su borrador en video (decisión 22:23: «con 4 imágenes no puedo
 * descifrar la calidad»), su costo (borrador y final · «costo visible sí»), su guion gráfico en borrador (un cuadro por plano, varios si el plano dura más de 3 s)
 * y su porqué. «Elegir esta» solo marca; los únicos botones de decisión son «Aprobar» y «Pedir cambios» (vocabulario fijo de la ficha).
 * Aprobar fabrica la elegida en máxima calidad y lo demás corre solo; Pedir cambios devuelve las observaciones a la mesa, que vuelve a presentar.
 * Lo que no viene es guion rojo: nada se inventa.
 * 17-nov · también IMAGEN (historia, carrusel, foto · contrato `CONTRATO-CC5-a-CC1-CC6-CC7-propuestas-en-imagen.md` §3): la misma tarjeta; «Lámina n» / «Pieza»
 * en lugar de «Plano n · segundos», y el texto de la publicación completo bajo la línea de información.
 * 17-nov · GO Lenovo «volver al boceto» (Emilio: «se ven más imágenes»): vuelve la forma de `2-visor.png`, sin la vista previa grande arriba; el guion con 4 cuadros
 * grandes a lo ancho y flechas si hay más; costo y borrador en video en una línea bajo el guion.
 */
export function PanelPropuestas({ decision, onCerrar, fetchImpl = fetch, elegidaInicial = null, observandoInicial = false, textoInicial = "" }: {
  decision: Decision & { propuestas: Propuestas }
  /** al cerrar, Decisiones se vuelve a leer (lo decidido sale de la lista) */
  onCerrar: () => void
  fetchImpl?: typeof fetch
  /** para pruebas e imágenes */
  elegidaInicial?: string | null
  observandoInicial?: boolean
  textoInicial?: string
}) {
  const p = decision.propuestas
  // 29-nov (Emilio 09:45Z por Lenovo · «¿por qué sale elegida así?»): NINGUNA propuesta viene elegida, ni siquiera si es la única.
  //   «✓ Elegida» y «Aprobar» solo aparecen después del clic de Emilio en «Elegir esta» (sea 1 o 3).
  const [elegida, setElegida] = useState<string | null>(elegidaInicial)
  const [observando, setObservando] = useState(observandoInicial)
  const [texto, setTexto] = useState(textoInicial)
  const [enviando, setEnviando] = useState<"aprobar" | "aprobar_con_ensayo" | "pedir_cambios" | null>(null)
  // 30-nov · decisión de Emilio: el texto animado se elige en cada propuesta al aprobar (por omisión, sin: como sale hoy)
  const [textoAnimado, setTextoAnimado] = useState(false)
  // 10-dic · botón «Subtítulos» (boceto aprobado por Emilio 18:34Z): el dueño elige en cada pieza si lleva subtítulos (por omisión, sin)
  const [subtitulos, setSubtitulos] = useState(false)
  // 22-dic · (c) boceto aprobado por Emilio 20:52Z · calidad y formatos: solo si la plataforma los ofrece (`elige_calidad`); por omisión, lo de hoy (720p, 9:16).
  //   Lenovo 00:12Z (2): sin «1080p escalado» hasta que exista el escalador
  const [calidad, setCalidad] = useState<CalidadDelVideo>("720p")
  const [formatos, setFormatos] = useState<FormatoDeLaPieza[]>(["9:16"])
  const eligeCalidad = p.familia !== "imagen" ? p.elige_calidad : null
  const [resultado, setResultado] = useState<ResultadoDePropuestas | null>(null)
  const sinVueltas = p.quedan_vueltas === 0
  const laElegida = p.lista.find((x) => x.id === elegida) ?? null
  const conEnsayo = p.familia !== "imagen" && !!laElegida?.ensayo

  // 29-dic · M16 (C) · boceto aprobado por Emilio 22:11 (`muestra-para-emilio/tarjeta.png`): con ensayo, dos botones de aprobar en vez de «Sin / Con»;
  //   «Aprobar» manda los clips sin el gris y «Aprobar con ensayo 3D», con él (encarece el clip: el aviso lo dice)
  const mandar = async (v: "aprobar" | "aprobar_con_ensayo" | "pedir_cambios") => {
    setEnviando(v); setResultado(null)
    try {
      const r = v !== "pedir_cambios"
        ? await contestarPropuestas("propuestas-aprobar", { encargo_id: p.encargo_id, ronda: p.ronda, propuesta_id: elegida!, ...(p.familia !== "imagen" ? { texto_animado: textoAnimado, subtitulos, ...(eligeCalidad ? { calidad, formatos } : {}) } : {}), ...(conEnsayo ? { ensayo_3d: v === "aprobar_con_ensayo" } : {}) }, fetchImpl)
        : await contestarPropuestas("propuestas-cambios", { encargo_id: p.encargo_id, ronda: p.ronda, observaciones: texto.trim() }, fetchImpl)
      setResultado(r)
    } finally { setEnviando(null) }
  }

  const subtitulo = [decision.cliente, `ronda ${p.ronda}`, "en borrador", p.quedan_vueltas != null && !sinVueltas ? `${p.quedan_vueltas === 1 ? "queda 1 ronda" : `quedan ${p.quedan_vueltas} rondas`} de cambios` : null].filter(Boolean).join(" · ")

  // ya se contestó: se dice qué pasa ahora, y «Volver» regresa a Decisiones (que se vuelve a leer)
  if (resultado?.ok) return (
    <PanelBase titulo="Propuestas" id="propuestas-titulo" seccion="propuestas" onCerrar={onCerrar} etiquetaCerrar="Cerrar las propuestas">
      <div data-contestada={resultado.estado} role="status" className="text-center">
        <Rotulo>{resultado.estado === "aprobada" ? "Aprobada" : "Cambios pedidos"}</Rotulo>
        <p className="mt-2 text-cuerpo text-hueso">{resultado.estado === "aprobada"
          ? <>Aprobaste «{laElegida?.nombre}». La producción sigue sola, en máxima calidad.</>
          : "Tus observaciones van a la mesa. Cuando vuelva a presentar las propuestas, la decisión aparece de nuevo."}</p>
        <Acciones><button type="button" data-volver onClick={onCerrar} className={BOTON_SECUNDARIO}>Volver</button></Acciones>
      </div>
    </PanelBase>
  )

  return (
    <PanelBase titulo="Propuestas" id="propuestas-titulo" seccion="propuestas" onCerrar={onCerrar} etiquetaCerrar="Cerrar las propuestas" ancho="max-w-[min(1320px,100%)]">
      <p data-subtitulo className="mb-5 text-center text-dato text-gris">{subtitulo}</p>
      <div data-lista-de-propuestas aria-label="Las propuestas" className="grid gap-4 lg:grid-cols-[repeat(auto-fit,minmax(340px,1fr))]">
        {p.lista.map((x, k) => <Tarjeta key={x.id} x={x} k={k} total={p.lista.length} elegida={x.id === elegida} alElegir={() => setElegida(x.id)} apagada={!!enviando} imagen={p.familia === "imagen"} clase={p.clase} />)}
      </div>
      {p.avisos.length > 0 && (
        <details data-avisos className="mx-auto mt-4 w-full max-w-[720px] text-dato text-gris">
          <summary className="cursor-pointer text-center">Notas de la mesa ({p.avisos.length})</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-left">{p.avisos.map((a, i) => <li key={i}><ConNombres texto={a} /></li>)}</ul>
        </details>
      )}
      <footer data-pie className="mx-auto mt-5 w-full max-w-[720px]">
        {observando && (
          <label className="mb-3 block">
            <Rotulo className="text-center">Observaciones para la mesa</Rotulo>
            <textarea data-observaciones value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={TOPE_OBSERVACIONES} rows={3} disabled={!!enviando} autoFocus
              placeholder="Qué debe cambiar la mesa (de una propuesta o de todas)…"
              className="mt-2 block w-full resize-y rounded-control border border-linea bg-carbon px-4 py-3 text-cuerpo text-hueso placeholder:text-gris focus:border-linea-oro focus:outline-none" />
          </label>
        )}
        {eligeCalidad && laElegida && !observando && (() => {
          // costo del video de la elegida por segundo: 720p medido ≈ 0,2647/s · 1080p medido ≈ 0,6518/s (18-nov)
          const s = laElegida.segundos ?? 0
          const usd = (n: number) => `US$ ${n.toFixed(2).replace(".", ",")}`
          const todas = [
            { v: "720p" as const, t: "720p · como sale hoy", c: `≈ ${usd(s * 0.2647)}` },
            { v: "1080p" as const, t: "1080p · pedido directo", c: `≈ ${usd(s * 0.6518)}` },
          ]
          const op = todas.filter((o) => eligeCalidad.calidades.includes(o.v))
          return (
            <div data-calidad className="mb-4 flex flex-col items-center gap-2">
              <Rotulo className="text-center">Calidad del video</Rotulo>
              <div role="radiogroup" aria-label="Calidad del video" className="flex gap-2">
                {op.map((o) => {
                  const noAlcanza = eligeCalidad.no_alcanzan.includes(o.v)
                  return (
                    <button key={o.v} type="button" role="radio" aria-checked={calidad === o.v} data-opcion-calidad={o.v} {...(noAlcanza ? { "data-no-alcanza": "" } : {})} disabled={!!enviando || noAlcanza} onClick={() => setCalidad(o.v)}
                      className={`flex flex-col items-center rounded-control border px-3 py-2 text-boton font-medio ${calidad === o.v ? "border-linea-oro bg-grafito-2 text-oro" : "border-linea text-gris hover:border-linea-oro"} ${noAlcanza ? "opacity-50" : ""}`}>
                      <span>{o.t}</span><span className="num text-dato font-normal">{noAlcanza ? "no alcanza el tope de la campaña" : o.c}</span>
                    </button>
                  )
                })}
              </div>
              <p data-calidad-que className="text-center text-dato text-gris">{calidad === "720p"
                ? "El proveedor filma cada plano en 720p, como hoy."
                : "El proveedor filma cada plano en 1080p: más nítido y más del doble de caro."}</p>
              <p className="text-center text-dato text-gris">Costo estimado del video de «{laElegida.nombre}» ({s} s), sin el resto del encargo.</p>
            </div>
          )
        })()}
        {eligeCalidad && laElegida && !observando && (
          <div data-redes className="mb-4 flex flex-col items-center gap-2">
            <Rotulo className="text-center">Redes de la pieza</Rotulo>
            <div role="group" aria-label="Redes de la pieza" className="flex gap-2">
              {([["9:16", "Reels · TikTok · Shorts", "9:16"], ["4:5", "Feed", "4:5"], ["1:1", "Feed", "1:1"]] as const).filter(([v]) => eligeCalidad.formatos.includes(v)).map(([v, t, f]) => {
                const on = formatos.includes(v)
                return (
                  <button key={v} type="button" role="checkbox" aria-checked={on} data-opcion-red={v} disabled={!!enviando || (on && formatos.length === 1)}
                    onClick={() => setFormatos(on ? formatos.filter((x) => x !== v) : [...formatos, v])}
                    className={`flex flex-col items-center rounded-control border px-3 py-2 text-boton font-medio ${on ? "border-linea-oro bg-grafito-2 text-oro" : "border-linea text-gris hover:border-linea-oro"}`}>
                    <span>{t}</span><span className="num text-dato font-normal">{f}</span>
                  </button>
                )
              })}
            </div>
            <p data-redes-que className="text-center text-dato text-gris">{formatos.length === 1
              ? "Sale en un solo formato, el de la propuesta."
              : "El mismo video se recorta a cada formato, sin costo extra. Al recortar se pierde algo de arriba y de abajo del cuadro."}</p>
          </div>
        )}
        {p.familia !== "imagen" && laElegida && !observando && (
          <div data-texto-animado className="mb-4 flex flex-col items-center gap-2">
            <Rotulo className="text-center">Texto animado sobre el video</Rotulo>
            <div role="radiogroup" aria-label="Texto animado sobre el video" className="flex gap-2">
              {([[false, "Sin texto animado"], [true, "Con texto animado"]] as const).map(([v, t]) => (
                <button key={t} type="button" role="radio" aria-checked={textoAnimado === v} data-opcion={v ? "con" : "sin"} disabled={!!enviando} onClick={() => setTextoAnimado(v)}
                  className={`rounded-control border px-3 py-2 text-boton font-medio ${textoAnimado === v ? "border-linea-oro bg-grafito-2 text-oro" : "border-linea text-gris hover:border-linea-oro"}`}>{t}</button>
              ))}
            </div>
            <p data-texto-animado-que className="text-center text-dato text-gris">{textoAnimado
              ? "El texto de cada plano y el cierre con tu logo se dibujan encima del video. Sin costo extra."
              : "El video sale tal como lo filma el proveedor, sin letras encima."}</p>
          </div>
        )}
        {p.familia !== "imagen" && laElegida && !observando && (
          <div data-subtitulos className="mb-4 flex flex-col items-center gap-2">
            <Rotulo className="text-center">Subtítulos</Rotulo>
            <div role="radiogroup" aria-label="Subtítulos" className="flex gap-2">
              {([[false, "Sin subtítulos"], [true, "Con subtítulos"]] as const).map(([v, t]) => (
                <button key={t} type="button" role="radio" aria-checked={subtitulos === v} data-opcion-sub={v ? "con" : "sin"} disabled={!!enviando} onClick={() => setSubtitulos(v)}
                  className={`rounded-control border px-3 py-2 text-boton font-medio ${subtitulos === v ? "border-linea-oro bg-grafito-2 text-oro" : "border-linea text-gris hover:border-linea-oro"}`}>{t}</button>
              ))}
            </div>
            <p data-subtitulos-que className="text-center text-dato text-gris">{subtitulos
              ? "Un agente escucha la voz, corrige cada palabra con el guion y tu marca, y la escribe en grande mientras se dice. Solo el costo del agente."
              : "El video sale sin subtítulos."}</p>
          </div>
        )}
        {conEnsayo && !observando && (
          <p data-ensayo-3d-aviso className="mb-4 rounded-control border border-linea bg-grafito-2 px-4 py-3 text-dato text-hueso">{laElegida!.ensayo!.aviso}</p>
        )}
        <p data-que-pasa className="mb-1 text-center text-dato text-gris">{observando
          ? "Pedir cambios devuelve tus observaciones a la mesa: corrige el borrador y vuelve a presentar las propuestas."
          : laElegida
            ? <>Aprobar fabrica <span className="text-hueso">«{laElegida.nombre}»</span> {p.familia !== "imagen" ? (eligeCalidad ? (calidad === "720p" ? "en 720p" : "en 1080p directo") + ` para ${formatos.join(", ")}` : "en máxima calidad") : "en máxima calidad"}{p.familia !== "imagen" ? (textoAnimado ? ", con texto animado" : ", sin texto animado") + (subtitulos ? ", con subtítulos" : ", sin subtítulos") : ""}{conEnsayo ? "; con «Aprobar con ensayo 3D», los clips llevan el video gris," : p.familia !== "imagen" ? "," : ""} y el resto corre solo.{sinVueltas ? "" : " Pedir cambios devuelve tus observaciones a la mesa."}</>
            : "Elige una propuesta para aprobarla."}</p>
        {sinVueltas && <p data-sin-vueltas className="text-center text-dato text-gris">Ya no quedan rondas de cambios: elige una y apruébala.</p>}
        {(() => {
          // con ensayo son 3 en la fila (columnas del mismo ancho): en el celular, el texto baja de línea en vez de pisar al botón de al lado
          const tres = conEnsayo && !observando
          const corte = tres ? "min-w-0 py-2 leading-tight" : "whitespace-nowrap"
          const volver = observando && <button key="volver" type="button" data-volver disabled={!!enviando} onClick={() => setObservando(false)} className={`${BOTON_SECUNDARIO} ${corte}`}>Volver</button>
          const pedir = !sinVueltas && (
            <button key="pedir" type="button" data-verbo="pedir_cambios" data-tablero-accion="propuestas-cambios" disabled={!!enviando || (observando && !texto.trim())} aria-busy={enviando === "pedir_cambios" || undefined}
              onClick={() => (observando ? void mandar("pedir_cambios") : setObservando(true))} className={`${BOTON_SECUNDARIO} ${corte}`}>
              {enviando === "pedir_cambios" ? NOMBRE_MIENTRAS_SALE.pedir_cambios : NOMBRE_DEL_VERBO.pedir_cambios}
            </button>
          )
          const aprobar = !observando && (
            <button key="aprobar" type="button" data-verbo="aprobar" data-tablero-accion="propuestas-aprobar" disabled={!!enviando || !laElegida} aria-busy={enviando === "aprobar" || undefined}
              onClick={() => void mandar("aprobar")} className={`${BOTON_PRINCIPAL} ${corte}`}>
              {enviando === "aprobar" ? NOMBRE_MIENTRAS_SALE.aprobar : NOMBRE_DEL_VERBO.aprobar}
            </button>
          )
          // con ensayo, el orden del boceto aprobado: Aprobar · Aprobar con ensayo 3D · Pedir cambios
          const conGris = tres && (
            <button key="con-gris" type="button" data-verbo="aprobar" data-con-ensayo-3d data-tablero-accion="propuestas-aprobar" disabled={!!enviando} aria-busy={enviando === "aprobar_con_ensayo" || undefined}
              onClick={() => void mandar("aprobar_con_ensayo")} className={`${BOTON_SECUNDARIO} ${corte}`}>
              {enviando === "aprobar_con_ensayo" ? NOMBRE_MIENTRAS_SALE.aprobar : `${NOMBRE_DEL_VERBO.aprobar} con ensayo 3D`}
            </button>
          )
          return <Acciones>{conGris ? [aprobar, conGris, pedir] : [volver, pedir, aprobar]}</Acciones>
        })()}
        {resultado && !resultado.ok && (
          <div data-no-salio role="status">
            <Aviso rotulo="No salió">{resultado.motivo}</Aviso>
            {resultado.recargar && <Acciones><button type="button" data-volver-a-decisiones onClick={onCerrar} className={BOTON_SECUNDARIO}>Volver a Decisiones</button></Acciones>}
          </div>
        )}
      </footer>
    </PanelBase>
  )
}

/** cuántos cuadros del guion caben a lo ancho (boceto aprobado `2-visor.png`: 4 grandes, del mismo tamaño) */
export const CUADROS_A_LO_ANCHO = 4

/** 17-nov (GO Lenovo «volver al boceto») · cada cuadro del guion es una celda: un plano de video que dura más de 3 s da varios cuadros, que se leen como ese plano */
type Celda = { p: PlanoDePropuesta; src: string | null; i: number; de: number; /** 29-dic · M16 (C) · la celda es el video gris del plano (va junto a su imagen clave) */ gris?: string }
export function celdasDelGuion(planos: PlanoDePropuesta[]): Celda[] {
  return planos.flatMap<Celda>((p) => (p.imagenes.length ? p.imagenes.map((src, i) => ({ p, src, i, de: p.imagenes.length })) : [{ p, src: null, i: 0, de: 1 }]))
}

/** 29-dic · M16 (C) · boceto aprobado por Emilio 22:11: el video gris de un plano va junto a su imagen clave, en la celda que sigue a la primera del plano.
 *  Un plano sin gris queda igual; un video de un plano que no está, no se dibuja */
export function celdasConElGris(celdas: Celda[], videos: ReadonlyArray<{ n: number; url: string }> = []): Celda[] {
  if (!videos.length) return celdas
  return celdas.flatMap((c) => {
    const v = c.i === 0 ? videos.find((y) => y.n === c.p.n) : undefined
    return v ? [c, { p: c.p, src: null, i: 0, de: c.de, gris: v.url }] : [c]
  })
}

/** dónde empieza la ventana de 4 al pasar con la flecha: nunca más allá del final (la última ventana muestra los 4 últimos) ni antes del principio */
export function ventanaSiguiente(desde: number, hay: number): number {
  return Math.max(0, Math.min(desde + CUADROS_A_LO_ANCHO, hay - CUADROS_A_LO_ANCHO))
}
export function ventanaAnterior(desde: number): number {
  return Math.max(0, desde - CUADROS_A_LO_ANCHO)
}

/** proporción de la lámina: la historia es vertical; carrusel y foto, 4:5. El video, 9:16 */
const PROPORCION: Record<string, string> = { kit: "aspect-[9/16]", carrusel: "aspect-[4/5]", post_img: "aspect-[4/5]" }

/** una propuesta (boceto aprobado `2-visor.png`, GO Lenovo 17-nov): título, idea, línea de datos, el guion con las imágenes grandes (4 a lo ancho, flechas si hay
 *  más), debajo la línea de información (costo y el borrador en video) y el porqué. Tocarla la marca (no decide nada) */
function Tarjeta({ x, k, total, elegida, alElegir, apagada, imagen = false, clase = null }: { x: PropuestaDeVideo; k: number; total: number; elegida: boolean; alElegir: () => void; apagada: boolean; imagen?: boolean; clase?: ClaseDeImagen | null }) {
  const [verVideo, setVerVideo] = useState(false)
  const pub = x.texto_de_la_publicacion
  const textosPub = textosDeLaPublicacion(pub)
  const portada = x.planos.find((p) => p.imagenes.length)?.imagenes[0]
  return (
    <article data-propuesta={x.id} data-elegida={elegida || undefined} className={`flex min-w-0 flex-col gap-3.5 rounded-tarjeta border bg-grafito-2 p-5 ${elegida ? "border-oro" : "border-linea"}`}>
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Rotulo tono="gris">Propuesta {k + 1} de {total}</Rotulo>
          <h3 className="mt-1 text-titulo font-medio text-hueso"><ConNombres texto={x.nombre} /></h3>
        </div>
        {elegida
          ? <span data-marca-elegida className="whitespace-nowrap text-dato font-medio uppercase tracking-rotulo text-oro">✓ Elegida</span>
          : <button type="button" aria-pressed={false} data-elegir={x.id} disabled={apagada} onClick={alElegir} className={`${BOTON_SECUNDARIO} whitespace-nowrap`}>Elegir esta</button>}
      </header>
      <p data-concepto className="text-cuerpo text-hueso">{x.concepto ? <ConNombres texto={x.concepto} /> : <SinDato />}</p>
      <p data-ficha-tecnica className="flex flex-wrap gap-x-2 text-dato text-gris">
        <span className="font-medio text-hueso">{imagen ? claseLegible(clase, x.planos.length) : x.segundos != null ? `${x.segundos} s` : <SinDato />}</span><span aria-hidden>·</span>
        <span>{x.red ?? <SinDato />}</span><span aria-hidden>·</span><span>{x.objetivo ?? <SinDato />}</span>
      </p>
      {verVideo && x.video_url
        ? (
          <div data-ver-video>
            <Rotulo>Borrador en video</Rotulo>
            <video data-borrador-video src={x.video_url} poster={portada} controls autoPlay playsInline preload="metadata" className="mx-auto mt-2 block aspect-[9/16] max-h-[420px] rounded-control border border-linea bg-carbon object-cover" aria-label={`Borrador en video de ${x.nombre}`} />
          </div>
        )
        : <Guion x={x} imagen={imagen} clase={clase} />}
      <p data-costo className="flex flex-wrap items-center gap-x-2 gap-y-1 text-dato text-gris">
        <span>Borrador <span className="text-hueso [font-variant-numeric:tabular-nums]">{dolares(x.costo.borrador_usd) ?? <SinDato />}</span></span><span aria-hidden>·</span>
        {/* M7 · el final es una COTIZACIÓN (gratis, del proveedor, plano por plano): va con «≈» y dice que es cotizado */}
        <span data-costo-final>Final {x.costo.final_usd != null ? <><span className="text-hueso [font-variant-numeric:tabular-nums]">≈ {dolares(x.costo.final_usd)}</span> <span className="text-gris">cotizado gratis</span></> : <span className="text-hueso"><SinDato /></span>}</span>
        {!imagen && <span aria-hidden>·</span>}
        {!imagen && (x.video_url
          ? <button type="button" data-boton-video aria-pressed={verVideo} onClick={() => setVerVideo((v) => !v)} className="-my-3 min-h-11 rounded-control text-dato text-oro hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-linea-oro">{verVideo ? "‹ Volver al guion" : "Ver el video ›"}</button>
          : <span data-sin-video>Video <SinDato /></span>)}
      </p>
      {imagen && (
        <div data-texto-publicacion className="text-dato text-gris">
          <Rotulo tono="gris">Texto de la publicación</Rotulo>
          {textosPub.length
            ? textosPub.map((t) => <span key={t.campo} data-texto={t.campo} className="mt-1 block whitespace-pre-line text-hueso"><ConNombres texto={t.texto} /></span>)
            : <span className="mt-1 block"><SinDato /></span>}
          {pub?.hashtags.length ? <span data-hashtags className="mt-1 block text-gris">{pub.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}</span> : null}
        </div>
      )}
      <p data-por-que className="mt-auto border-t border-linea pt-3 text-dato text-gris"><span className="text-oro">Por qué · </span>{x.por_que ? <ConNombres texto={x.por_que} /> : <SinDato />}</p>
    </article>
  )
}

/** el guion: 4 cuadros grandes a lo ancho, del mismo tamaño. Con más de 4, flechas junto al rótulo para pasar a los siguientes (y volver); la flecha no elige nada */
function Guion({ x, imagen, clase }: { x: PropuestaDeVideo; imagen: boolean; clase: ClaseDeImagen | null }) {
  const celdas = imagen ? celdasDelGuion(x.planos) : celdasConElGris(celdasDelGuion(x.planos), x.ensayo?.videos)
  const [desde, setDesde] = useState(0)
  const hay = celdas.length
  const hasta = Math.min(desde + CUADROS_A_LO_ANCHO, hay)
  const antes = desde > 0
  const despues = hasta < hay
  const proporcion = imagen ? (PROPORCION[clase ?? ""] ?? "aspect-[4/5]") : "aspect-[9/16]"
  // las flechas van en la fila del rótulo, a la derecha: nunca encima de una imagen (CC7, `RESPUESTA-CC7-a-CC1-CC5-texto-de-la-publicacion-y-boceto.md` punto 1)
  const flecha = "flex h-11 w-11 items-center justify-center rounded-full border border-linea-oro text-titulo leading-none text-oro hover:bg-grafito focus-visible:outline focus-visible:outline-1 focus-visible:outline-oro"
  return (
    <div>
      <div className="flex min-h-11 items-center justify-between gap-2">
        <Rotulo>{imagen ? "Láminas · borrador" : "Guion gráfico · borrador"}</Rotulo>
        {hay > CUADROS_A_LO_ANCHO && (
          <div data-paso className="flex items-center gap-2">
            {antes && <button type="button" data-flecha="antes" aria-label={`Ver las imágenes anteriores de ${x.nombre}`} onClick={() => setDesde(ventanaAnterior(desde))} className={flecha}>‹</button>}
            <span data-cuantos className="text-rotulo text-gris [font-variant-numeric:tabular-nums]">{desde + 1}–{hasta} de {hay}</span>
            {despues && <button type="button" data-flecha="despues" aria-label={`Ver las imágenes siguientes de ${x.nombre}`} onClick={() => setDesde(ventanaSiguiente(desde, hay))} className={flecha}>›</button>}
          </div>
        )}
      </div>
      {!imagen && <LaminaDeTiempos planos={x.planos} segundos={x.segundos} alVer={(n) => { const i = celdas.findIndex((c) => c.p.n === n); if (i >= 0) setDesde(Math.max(0, Math.min(i, hay - CUADROS_A_LO_ANCHO))) }} />}
      {hay
        ? (
          <div className="mt-1">
            <ol data-guion-grafico className="grid grid-cols-4 gap-2">
              {celdas.slice(desde, hasta).map((c) => (imagen
                ? <Lamina key={`${c.p.n}-${c.i}`} c={c} nombre={nombreDeLaLamina(clase, c.p.n, x.planos.length)} proporcion={proporcion} />
                : c.gris ? <CuadroGris key={`${c.p.n}-gris`} c={c} /> : <Cuadro key={`${c.p.n}-${c.i}`} c={c} />))}
            </ol>
          </div>
        )
        : <p className="mt-1.5 text-dato"><SinDato /></p>}
    </div>
  )
}

/**
 * M7 · 29-nov · LA LÁMINA DE TIEMPOS: la pieza entera en una tira, antes de pagar el video. Cada plano es un bloque tan ancho como sus segundos, con su número, su tramo
 * y su primer cuadro de borrador; tocarlo lleva el visor de abajo a ese plano (no elige nada). Sin tiempos del guion, no se dibuja (no se inventan).
 */
export function LaminaDeTiempos({ planos, segundos, alVer }: { planos: PlanoDePropuesta[]; segundos: number | null; alVer: (n: number) => void }) {
  const conTiempo = planos.filter((p) => p.desde != null && p.hasta != null && p.hasta > p.desde)
  if (!conTiempo.length) return null
  const total = segundos ?? Math.max(...conTiempo.map((p) => p.hasta as number))
  return (
    <ol data-lamina-de-tiempos aria-label="La pieza plano por plano, con sus segundos" className="mt-1 mb-2 flex w-full gap-0.5">
      {conTiempo.map((p) => {
        const dura = (p.hasta as number) - (p.desde as number)
        return (
          <li key={p.n} data-tramo={p.n} style={{ flexGrow: dura, flexBasis: 0 }} className="min-w-[2.75rem]">
            <button type="button" onClick={() => alVer(p.n)} aria-label={`Ver el plano ${p.n} (${tramo(p)})${p.efectos?.length ? ` · efecto: ${p.efectos.map(efectoLegible).join("; ")}` : ""}`} title={`${p.n} · ${rolLegible(p.rol) ?? ""} · ${tramo(p)}${p.efectos?.length ? ` · ${p.efectos.map(efectoLegible).join("; ")}` : ""}`}
              className="group relative flex h-16 w-full items-end overflow-hidden rounded-control border border-linea bg-carbon text-left hover:border-linea-oro focus-visible:outline focus-visible:outline-1 focus-visible:outline-oro">
              {/* eslint-disable-next-line @next/next/no-img-element -- cuadro del almacén de la plataforma, ya en tamaño de borrador */}
              {p.imagenes[0] && <img src={p.imagenes[0]} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-60 group-hover:opacity-80" />}
              {(p.efectos?.length ?? 0) > 0 && p.efectos && <span data-efecto-del-tramo className="absolute left-0.5 top-0.5 max-w-[calc(100%-0.25rem)] truncate rounded-control bg-carbon/85 px-1 text-rotulo leading-tight text-oro">✦ {p.efectos[0].nombre}{p.efectos.length > 1 ? ` +${p.efectos.length - 1}` : ""}</span>}
              <span className="relative w-full whitespace-nowrap bg-gradient-to-t from-carbon/90 to-transparent px-1 pb-0.5 pt-3 text-rotulo leading-tight text-hueso">
                <span className="text-oro">{p.n}</span> <span className="[font-variant-numeric:tabular-nums]">{tramo(p)}</span>
              </span>
            </button>
          </li>
        )
      })}
      <li className="sr-only">{`En total ${total} s`}</li>
    </ol>
  )
}

/** un cuadro del guion de video: su imagen en borrador, su plano y papel, sus segundos y el texto que irá en pantalla. Sin imagen, el cuadro vacío dice qué se verá.
 *  Un plano de varios cuadros lleva su nombre en cada uno; los segundos y el texto van en el primero y los demás dicen «sigue el plano» */
function Cuadro({ c }: { c: Celda }) {
  const { p } = c
  return (
    <li data-plano={p.n} data-cuadro-n={c.i + 1} className="flex min-w-0 flex-col gap-1">
      {c.src
        // eslint-disable-next-line @next/next/no-img-element -- cuadros del almacén de la plataforma, ya en tamaño de borrador
        ? <img data-cuadro src={c.src} alt={p.se_ve ?? ""} loading="lazy" className="aspect-[9/16] w-full rounded-control border border-linea bg-carbon object-cover" />
        : <div data-cuadro-vacio className="flex aspect-[9/16] w-full items-center justify-center overflow-hidden rounded-control border border-dashed border-linea p-1 text-center text-rotulo leading-tight text-gris">{p.se_ve ?? "Sin imagen"}</div>}
      <span className="text-rotulo text-oro">{p.n} · {rolLegible(p.rol) ?? <SinDato />}</span>
      {c.i > 0 ? <span data-continua className="text-rotulo text-gris">sigue el plano</span> : <>
        <span className="text-rotulo text-gris">{tramo(p) ?? <SinDato />}</span>
        <span className="text-rotulo leading-snug text-hueso">{p.texto_en_pantalla ? `«${p.texto_en_pantalla}»` : <span className="text-gris">sin texto</span>}</span>
        <span data-efecto-del-plano className="text-rotulo leading-snug">{p.efectos?.length ? p.efectos.map((e) => <span key={e.id} className="block text-oro">✦ {efectoLegible(e)}</span>) : <span className="text-gris">sin efecto</span>}</span>
      </>}
    </li>
  )
}

/** 29-dic · M16 (C) · la miniatura «Ensayo 3D»: el video gris del plano, mudo y en bucle, del mismo tamaño que la imagen clave que tiene al lado */
function CuadroGris({ c }: { c: Celda }) {
  const { p } = c
  return (
    <li data-gris={p.n} className="flex min-w-0 flex-col gap-1">
      <video data-video-gris src={c.gris} autoPlay muted loop playsInline preload="metadata" aria-label={`Ensayo 3D del plano ${p.n}`} className="aspect-[9/16] w-full rounded-control border border-linea bg-carbon object-cover" />
      <span className="self-start rounded-control bg-grafito px-1.5 text-rotulo text-hueso">Ensayo 3D</span>
      <span className="text-rotulo text-gris">plano {p.n}</span>
    </li>
  )
}

/** 26-nov · de dónde salió la foto propia («Imagen de tu web», «Cuadro de tu video», «Foto propia»): con el origen a la vista, aprobar la pieza es aprobar usarla tal cual */
export const rotuloDeLaFotoPropia = (origen: string | null | undefined): string => {
  const o = (origen ?? "").trim()
  return o && o !== "imagen generada" ? o.charAt(0).toUpperCase() + o.slice(1) : "Foto propia"
}

/** 17-nov · una lámina de imagen: su borrador entero (con su texto: no se recorta), su nombre y papel, si usa foto propia, y su texto. Sin segundos */
function Lamina({ c, nombre, proporcion }: { c: Celda; nombre: string; proporcion: string }) {
  const { p } = c
  return (
    <li data-lamina={p.n} className="flex min-w-0 flex-col gap-1">
      {c.src
        // eslint-disable-next-line @next/next/no-img-element -- lámina del almacén de la plataforma, ya en tamaño de borrador
        ? <img data-cuadro src={c.src} alt={p.se_ve ?? nombre} loading="lazy" className={`${proporcion} w-full rounded-control border border-linea bg-carbon object-contain`} />
        : <div data-cuadro-vacio className={`flex ${proporcion} w-full items-center justify-center overflow-hidden rounded-control border border-dashed border-linea p-1 text-center text-rotulo leading-tight text-gris`}>{p.se_ve ?? "Sin imagen"}</div>}
      <span className="text-rotulo text-oro">{nombre}{rolLegible(p.rol) ? ` · ${rolLegible(p.rol)}` : ""}</span>
      {p.foto_propia === true && <span data-foto-propia className="text-rotulo text-gris">{rotuloDeLaFotoPropia(p.origen_de_la_foto)}</span>}
      <span className="whitespace-pre-line text-rotulo leading-snug text-hueso">{p.texto_en_pantalla ? `«${p.texto_en_pantalla}»` : <span className="text-gris">sin texto</span>}</span>
    </li>
  )
}
