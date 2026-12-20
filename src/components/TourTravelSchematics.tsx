import { useEffect, useState } from 'react'

const draw = { pathLength: 1 } as const

const LAT_SCALE = 96
const LON_SCALE = LAT_SCALE * Math.cos((66.6 * Math.PI) / 180)
const PAD = { left: 40, right: 184, top: 44, bottom: 52 }
const ROAD_START = 0.74
const ROAD_SPEED = 420
const TRIP_GAP = 0.5
const FLIGHT_SPEED = 150
const TOUR_SPEED = 76
const FLIGHT_TRAIL = 112
const TOUR_TRAIL = 150
const MARK = { hub: 6.8, road: 6.8, air: 8.4 } as const

type Kind = "hub" | "road" | "air"
type Anchor = "start" | "end"
type Pin = { id: string; label: string; lon: number; lat: number; kind: Kind; anchor: Anchor; delay?: number }
type Plot = Pin & { x: number; y: number }
type Pt = { x: number; y: number }

// Pins from the Northern Alaska destination map. Longitude is scaled by cos(66.6°)
// so a degree of latitude and a degree of longitude cover the same ground distance.
const pins: Pin[] = [
  { id: "fairbanks", label: "FAIRBANKS", lon: -147.8499254, lat: 64.8097868, kind: "hub", anchor: "start", delay: 0 },
  { id: "fort-yukon", label: "FORT YUKON", lon: -145.2586153, lat: 66.5696316, kind: "air", anchor: "start", delay: 0.16 },
  { id: "anaktuvuk", label: "ANAKTUVUK", lon: -151.7328707, lat: 68.1433076, kind: "air", anchor: "end", delay: 0.32 },
  { id: "barter", label: "BARTER ISLAND", lon: -143.663435, lat: 70.1266685, kind: "air", anchor: "start", delay: 0.48 },
  { id: "utqiagvik", label: "UTQIAGVIK", lon: -156.7886111, lat: 71.2905556, kind: "air", anchor: "start", delay: 0.64 },
  { id: "denali", label: "DENALI", lon: -151.0069842, lat: 63.0691689, kind: "road", anchor: "end" },
  { id: "yukon", label: "YUKON RIVER", lon: -149.7211038, lat: 65.8807478, kind: "road", anchor: "end" },
  { id: "coldfoot", label: "COLDFOOT", lon: -150.1759535, lat: 67.2514178, kind: "road", anchor: "end" },
  { id: "wiseman", label: "WISEMAN", lon: -150.107833, lat: 67.4094671, kind: "road", anchor: "start" },
  { id: "deadhorse", label: "DEADHORSE", lon: -148.4367828, lat: 70.1884689, kind: "road", anchor: "start" },
]

// Simplified driving traces: Elliott and Dalton Highways north, Parks Highway south,
// then a winding park-road approach into the Denali pin.
const northTrace: ReadonlyArray<readonly [number, number]> = [
[-147.8504,64.8096],[-147.8498,64.8146],[-147.7759,64.8113],[-147.7222,64.8236],[-147.6379,64.8351],[-147.5635,64.8533],[-147.4758,64.8947],[-147.5688,64.9123],[-147.593,64.911],[-147.5447,64.9201],[-147.542,64.9835],[-147.5075,64.9978],[-147.5783,65.0978],[-147.63,65.1121],[-147.6895,65.1459],[-147.7503,65.167],[-147.8711,65.1821],[-147.8993,65.1921],[-147.903,65.2048],[-147.9386,65.2065],[-147.961,65.1976],[-147.9581,65.17],[-148.0038,65.1872],[-148.0075,65.2047],[-147.9887,65.2015],[-148.1135,65.1734],[-148.187,65.1652],[-148.1985,65.1694],[-148.1923,65.1902],[-148.2067,65.1895],[-148.1734,65.1894],[-148.2056,65.1911],[-148.1632,65.2048],[-148.1278,65.2458],[-148.0628,65.2828],[-148.0469,65.3009],[-148.0595,65.3121],[-148.1599,65.3148],[-148.2244,65.2897],[-148.3707,65.2917],[-148.3903,65.2968],[-148.3913,65.3068],[-148.2534,65.3343],[-148.1949,65.3764],[-148.0986,65.4163],[-148.1999,65.4872],[-148.2935,65.5172],[-148.4814,65.5183],[-148.5561,65.5048],[-148.6311,65.5297],[-148.7067,65.4732],[-148.7659,65.4859],[-148.7959,65.4726],[-148.7995,65.4536],[-148.7757,65.4772],[-148.7734,65.4688],[-148.8177,65.4808],[-148.9841,65.5806],[-149.0266,65.5934],[-149.0657,65.5958],[-149.1509,65.5806],[-149.1959,65.5911],[-149.15,65.6038],[-148.9834,65.6271],[-148.9351,65.6468],[-148.9286,65.6688],[-148.9736,65.6528],[-148.9728,65.6787],[-148.9887,65.6889],[-149.191,65.7516],[-149.2429,65.752],[-149.2539,65.7308],[-149.3392,65.7173],[-149.3742,65.7211],[-149.3557,65.7356],[-149.368,65.7466],[-149.4793,65.7515],[-149.4459,65.7567],[-149.4426,65.7679],[-149.3407,65.7963],[-149.3461,65.8054],[-149.3645,65.8037],[-149.3947,65.7791],[-149.3334,65.7914],[-149.3283,65.8051],[-149.3541,65.8322],[-149.3766,65.8393],[-149.4049,65.8383],[-149.5461,65.7916],[-149.6292,65.8048],[-149.6534,65.825],[-149.6973,65.8386],[-149.7106,65.853],[-149.7123,65.8762],[-149.7217,65.8808],[-149.8157,65.8963],[-149.8753,65.9123],[-149.9914,65.9538],[-150.0205,66.0062],[-150.0693,66.0706],[-150.1346,66.1784],[-150.1632,66.2334],[-150.3222,66.2927],[-150.3965,66.3418],[-150.3707,66.3521],[-150.5007,66.4082],[-150.5227,66.4287],[-150.6808,66.4592],[-150.7299,66.4781],[-150.7465,66.4938],[-150.8123,66.4886],[-150.8229,66.4935],[-150.8578,66.5882],[-150.8482,66.5996],[-150.8203,66.6026],[-150.6557,66.5857],[-150.6123,66.5993],[-150.572,66.6424],[-150.5661,66.6793],[-150.5835,66.7053],[-150.6609,66.7237],[-150.6888,66.743],[-150.7789,66.7363],[-150.814,66.7213],[-150.7876,66.7158],[-150.7758,66.7227],[-150.7823,66.7897],[-150.7563,66.8226],[-150.614,66.8792],[-150.4662,66.8772],[-150.4394,66.8669],[-150.4052,66.8695],[-150.3253,66.9218],[-150.1947,66.988],[-150.2254,67.0328],[-150.3056,67.0317],[-150.3541,67.0482],[-150.4177,67.1899],[-150.4094,67.2077],[-150.2787,67.2364],[-150.2353,67.2351],[-150.1941,67.2262],[-150.1722,67.2331],[-150.1576,67.2673],[-150.1561,67.3004],[-150.1318,67.3467],[-150.1183,67.3767],[-150.1129,67.3984],[-150.1106,67.4088],[-150.1162,67.4153],[-150.1524,67.4054],[-150.1598,67.416],[-150.1454,67.4255],[-149.9338,67.4249],[-149.842,67.4428],[-149.7878,67.4748],[-149.8078,67.5052],[-149.7274,67.5629],[-149.7504,67.5965],[-149.7234,67.6685],[-149.76,67.7171],[-149.8791,67.7744],[-149.9082,67.7973],[-149.9054,67.8514],[-149.772,68.0101],[-149.7153,68.0492],[-149.5714,68.1139],[-149.4854,68.1346],[-149.4947,68.1463],[-149.4073,68.1302],[-149.3991,68.1131],[-149.4219,68.0959],[-149.4228,68.1266],[-149.3888,68.1581],[-149.4008,68.2127],[-149.3861,68.2256],[-149.2597,68.2745],[-149.2116,68.3399],[-149.2043,68.4001],[-149.2223,68.4143],[-149.4274,68.4514],[-149.5431,68.4899],[-149.5428,68.5086],[-149.4602,68.619],[-149.4188,68.6538],[-149.2844,68.6905],[-149.182,68.6939],[-149.0786,68.6844],[-149.0306,68.6699],[-149.0196,68.6543],[-148.8772,68.7386],[-148.7636,68.8377],[-148.7555,68.8788],[-148.7736,68.9154],[-148.7996,68.9137],[-148.794,68.8896],[-148.8562,68.9178],[-148.8695,68.9344],[-148.8461,68.9706],[-148.7892,69.0043],[-148.7853,69.0131],[-148.8433,69.0161],[-148.8476,69.0217],[-148.8009,69.0679],[-148.9169,69.0859],[-148.9221,69.112],[-148.8981,69.1556],[-148.9123,69.1633],[-148.8195,69.2151],[-148.7604,69.3321],[-148.6994,69.3643],[-148.7052,69.3793],[-148.7347,69.3818],[-148.8466,69.3408],[-148.799,69.3779],[-148.7364,69.3958],[-148.6186,69.388],[-148.5839,69.3945],[-148.561,69.5896],[-148.5863,69.6523],[-148.7228,69.7243],[-148.7176,69.7778],[-148.7266,69.7713],[-148.8441,69.7935],[-148.7797,69.9498],[-148.7027,70.0267],[-148.6231,70.0834],[-148.5207,70.134],[-148.4657,70.159],[-148.4434,70.1829]
]

const southTrace: ReadonlyArray<readonly [number, number]> = [
[-147.7138,64.758],[-147.686,64.8114],[-147.779,64.8776],[-147.8232,64.8674],[-147.8386,64.8487],[-147.8709,64.8369],[-147.8629,64.8119],[-147.8885,64.8137],[-148,64.8008],[-148.0838,64.7987],[-148.1621,64.772],[-148.2689,64.7572],[-148.3369,64.7838],[-148.4561,64.7593],[-148.47,64.7408],[-148.4433,64.7116],[-148.5056,64.6978],[-148.586,64.6764],[-148.5678,64.7139],[-148.5524,64.7082],[-148.5309,64.7285],[-148.5597,64.7266],[-148.6234,64.7009],[-148.72,64.6908],[-148.7034,64.7192],[-148.6728,64.7174],[-148.7125,64.7637],[-148.7024,64.7655],[-148.8276,64.7302],[-148.9561,64.7254],[-149.1493,64.656],[-149.229,64.6658],[-149.2951,64.5848],[-149.3158,64.5663],[-149.2612,64.6072],[-149.1957,64.5825],[-149.0771,64.5761],[-148.9978,64.4952],[-148.9819,64.4541],[-148.8165,64.3832],[-148.837,64.3582],[-148.8622,64.3999],[-148.8596,64.3534],[-149.2925,64.2781],[-149.4353,64.2336],[-149.4045,64.242],[-149.4057,64.2126],[-149.3789,64.0348],[-149.2459,64.0078],[-149.1002,63.9781],[-149.0847,63.925],[-149.0889,63.8582],[-148.9379,63.7678],[-148.933,63.7366],[-148.9124,63.7309],[-148.8877,63.7337],[-148.8639,63.7311],[-148.8671,63.7041],[-148.843,63.6873],[-148.83,63.6676],[-148.8925,63.6901],[-148.9424,63.7014],[-149.0669,63.6806],[-149.1978,63.6675],[-149.2769,63.6277],[-149.292,63.5548],[-149.3097,63.4834],[-149.4178,63.4585],[-149.6333,63.4891],[-149.8711,63.5312],[-150.012,63.5232],[-150.0107,63.4419],[-149.9427,63.3262],[-149.9414,63.2449],[-150.0823,63.237],[-150.3201,63.2791],[-150.5356,63.3097],[-150.6437,63.2848],[-150.6614,63.2133],[-150.6765,63.1405],[-150.7556,63.1007],[-150.8865,63.0876],[-151.007,63.0692]
]

const projectedX = pins.map((pin) => pin.lon * LON_SCALE)
const projectedY = pins.map((pin) => -pin.lat * LAT_SCALE)
const minX = Math.min(...projectedX)
const minY = Math.min(...projectedY)
const mapWidth = Math.ceil(Math.max(...projectedX) - minX + PAD.left + PAD.right)
const mapHeight = Math.ceil(Math.max(...projectedY) - minY + PAD.top + PAD.bottom)

function plot(pin: Pin): Plot {
  return {
    ...pin,
    x: pin.lon * LON_SCALE - minX + PAD.left,
    y: -pin.lat * LAT_SCALE - minY + PAD.top,
  }
}

const places = Object.fromEntries(pins.map((pin) => [pin.id, plot(pin)])) as Record<string, Plot>
const arcticY = -66.563 * LAT_SCALE - minY + PAD.top

function projectTrace(trace: ReadonlyArray<readonly [number, number]>): Pt[] {
  return trace.map(([lon, lat]) => ({
    x: lon * LON_SCALE - minX + PAD.left,
    y: -lat * LAT_SCALE - minY + PAD.top,
  }))
}

function polyLength(points: Pt[]) {
  let length = 0
  for (let index = 1; index < points.length; index += 1) {
    length += Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y)
  }
  return length
}

function pathFrom(points: Pt[]) {
  const n = (value: number) => value.toFixed(1)
  if (points.length < 3) {
    return points.map((point, index) => `${index === 0 ? "M" : "L"}${n(point.x)} ${n(point.y)}`).join(" ")
  }
  const parts = [`M${n(points[0].x)} ${n(points[0].y)}`]
  for (let index = 1; index < points.length - 1; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    const next = points[index + 1]
    const before = {
      x: current.x + (previous.x - current.x) * 0.34,
      y: current.y + (previous.y - current.y) * 0.34,
    }
    const after = {
      x: current.x + (next.x - current.x) * 0.34,
      y: current.y + (next.y - current.y) * 0.34,
    }
    parts.push(`L${n(before.x)} ${n(before.y)} Q${n(current.x)} ${n(current.y)} ${n(after.x)} ${n(after.y)}`)
  }
  const last = points[points.length - 1]
  parts.push(`L${n(last.x)} ${n(last.y)}`)
  return parts.join(" ")
}

function traceLegs(trace: ReadonlyArray<readonly [number, number]>, stopIds: string[]) {
  const projected = projectTrace(trace)
  projected[0] = { x: places.fairbanks.x, y: places.fairbanks.y }
  let from = 0
  const indexes = stopIds.map((id) => {
    const stop = places[id]
    let best = from
    let bestDistance = Infinity
    for (let index = from; index < projected.length; index += 1) {
      const distance = Math.hypot(projected[index].x - stop.x, projected[index].y - stop.y)
      if (distance < bestDistance) {
        bestDistance = distance
        best = index
      }
    }
    if (best <= from && from < projected.length - 1) best = from + 1
    projected[best] = { x: stop.x, y: stop.y }
    from = best
    return best
  })

  let cursor = ROAD_START
  let previous = 0
  return stopIds.map((id, stopIndex) => {
    const end = indexes[stopIndex]
    const slice = projected.slice(previous, end + 1).map((point) => ({ ...point }))
    const origin = stopIndex === 0 ? places.fairbanks : places[stopIds[stopIndex - 1]]
    slice[0] = { x: origin.x, y: origin.y }
    slice[slice.length - 1] = { x: places[id].x, y: places[id].y }
    const length = polyLength(slice)
    const duration = Math.max(0.28, length / ROAD_SPEED)
    const leg = { id, delay: cursor, duration, length, d: pathFrom(slice) }
    cursor += duration
    previous = end
    return leg
  })
}

const legs = [
  ...traceLegs(southTrace, ["denali"]),
  ...traceLegs(northTrace, ["yukon", "coldfoot", "wiseman", "deadhorse"]),
]

function popDelay(place: Plot) {
  const leg = legs.find((item) => item.id === place.id)
  const seconds = leg ? leg.delay + leg.duration : place.delay ?? 0
  return `${seconds.toFixed(2)}s`
}

function motion(duration: number, delay: number) {
  return { ["--t" as string]: `${duration.toFixed(2)}s`, ["--d" as string]: `${delay.toFixed(2)}s` }
}

function joinPaths(paths: string[]) {
  return paths.map((path, index) => (index === 0 ? path : path.replace(/^M[-\d.]+ [-\d.]+/, ""))).join(" ")
}

function quadLength(from: Pt, control: Pt, to: Pt) {
  let length = 0
  let previous = from
  for (let step = 1; step <= 32; step += 1) {
    const t = step / 32
    const u = 1 - t
    const point = {
      x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
      y: u * u * from.y + 2 * u * t * control.y + t * t * to.y,
    }
    length += Math.hypot(point.x - previous.x, point.y - previous.y)
    previous = point
  }
  return length
}

function flightArc(target: Plot, bend: number) {
  const from = places.fairbanks
  const dx = target.x - from.x
  const dy = target.y - from.y
  const span = Math.hypot(dx, dy) || 1
  const control = {
    x: (from.x + target.x) / 2 + (-dy / span) * bend,
    y: (from.y + target.y) / 2 + (dx / span) * bend,
  }
  return {
    d: `M${from.x.toFixed(1)} ${from.y.toFixed(1)} Q${control.x.toFixed(1)} ${control.y.toFixed(1)} ${target.x.toFixed(1)} ${target.y.toFixed(1)}`,
    length: quadLength(from, control, target),
  }
}

const northIds = ["yukon", "coldfoot", "wiseman", "deadhorse"] as const
const northLegs = northIds.map((id) => legs.find((leg) => leg.id === id)!)
const northRoad = joinPaths(northLegs.map((leg) => leg.d))
const northLength = northLegs.reduce((sum, leg) => sum + leg.length, 0)
const roadDone = Math.max(...legs.map((leg) => leg.delay + leg.duration))

function tripClock(length: number, speed: number, trailPx: number, stagger: number) {
  const travel = Math.max(2, length / speed)
  const trail = Math.min(0.42, Math.max(0.04, trailPx / length))
  return {
    ["--enter" as string]: trail.toFixed(3),
    ["--t" as string]: `${(travel / 0.75).toFixed(2)}s`,
    ["--d" as string]: `${(roadDone + TRIP_GAP + stagger).toFixed(2)}s`,
    strokeDasharray: `${trail.toFixed(3)} 1`,
  }
}

const flights = [
  { id: "fort-yukon", bend: 72, stagger: 0.7 },
  { id: "denali", bend: -68, stagger: 1.5 },
  { id: "anaktuvuk", bend: -84, stagger: 2.3 },
  { id: "barter", bend: 78, stagger: 3.9 },
  { id: "coldfoot", bend: 70, stagger: 4.7 },
  { id: "utqiagvik", bend: -56, stagger: 5.5 },
].map((flight) => {
  const arc = flightArc(places[flight.id], flight.bend)
  return { id: flight.id, d: arc.d, clock: tripClock(arc.length, FLIGHT_SPEED, FLIGHT_TRAIL, flight.stagger) }
})

const groundTour = tripClock(northLength, TOUR_SPEED, TOUR_TRAIL, 0)

type TripSpec = {
  id: string
  kind: "flight" | "ground"
  destination: string
  delay: number
  duration: number
  stops?: { label: string; at: number }[]
}

function tripDuration(clock: ReturnType<typeof tripClock>) {
  return Number.parseFloat(clock["--t"])
}

function tripDelay(clock: ReturnType<typeof tripClock>) {
  return Number.parseFloat(clock["--d"])
}

const tripSpecs: TripSpec[] = [
  {
    id: "ground",
    kind: "ground",
    destination: places.deadhorse.label,
    delay: tripDelay(groundTour),
    duration: tripDuration(groundTour),
    stops: northLegs.reduce<{ label: string; at: number }[]>((stops, leg) => {
      const previous = stops.length === 0 ? 0 : stops[stops.length - 1].at * northLength
      stops.push({ label: places[leg.id].label, at: (previous + leg.length) / northLength })
      return stops
    }, []),
  },
  ...flights.map((flight) => ({
    id: flight.id,
    kind: "flight" as const,
    destination: places[flight.id].label,
    delay: tripDelay(flight.clock),
    duration: tripDuration(flight.clock),
  })),
]

function tripProgress(elapsed: number, trip: TripSpec) {
  if (elapsed < trip.delay) return { active: false, progress: 0, fading: false }
  const cycle = (elapsed - trip.delay) % trip.duration
  const t = cycle / trip.duration
  if (t >= 0.84) return { active: false, progress: 0, fading: false }
  return { active: true, progress: Math.min(1, t / 0.75), fading: t > 0.75 }
}

function groundNow(progress: number, stops: { label: string; at: number }[]) {
  let current = "FAIRBANKS"
  for (const stop of stops) {
    if (progress >= stop.at) current = stop.label
    else break
  }
  return current
}

function useTripClock(active: boolean) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    setElapsed(0)
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      setElapsed((now - start) / 1000)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [active])

  return elapsed
}

function LiveTripPanel({ active }: { active: boolean }) {
  const elapsed = useTripClock(active)
  const trips = tripSpecs.map((trip) => {
    const state = tripProgress(elapsed, trip)
    return {
      ...trip,
      ...state,
      now: trip.stops ? groundNow(state.progress, trip.stops) : trip.destination,
    }
  })

  return (
    <aside className="tour-live" aria-label="Live trips from Fairbanks">
      <p className="tour-live-kicker">Live trip</p>
      <ul>
        {trips.map((trip) => (
          <li
            key={trip.id}
            className={`tour-live-trip is-${trip.kind}${trip.active ? " is-active" : ""}${trip.fading ? " is-fading" : ""}`}
          >
            <p className="tour-live-kind">{trip.kind === "ground" ? "Ground" : "Flight"}</p>
            <p className="tour-live-route">FAIRBANKS → {trip.destination}</p>
            {trip.kind === "ground" && (
              <p className="tour-live-meta">{trip.active ? `Now · ${trip.now}` : "\u00a0"}</p>
            )}
            <span className="tour-live-track" aria-hidden="true">
              <span style={{ width: `${Math.round(trip.progress * 100)}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </aside>
  )
}

export function AlaskaTourGraphic({ active }: { active: boolean }) {
  const fort = places["fort-yukon"]
  const fortGap = MARK.air + 6

  return (
    <div className="tour-board-shell">
      <div className="tour-board">
        <figure className="schematic schematic-tall" style={{ aspectRatio: `${mapWidth} / ${mapHeight}` }} aria-label="Fairbanks hub, with the road south to Denali and north through Yukon River, Coldfoot, Wiseman, and Deadhorse. Flights leave Fairbanks for Denali, Fort Yukon, Anaktuvuk Pass, Coldfoot, Barter Island, and Utqiagvik, and a ground tour follows the road north to Deadhorse.">
          <svg viewBox={`0 0 ${mapWidth} ${mapHeight}`} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="schematic-guide schematic-fade" d={`M28 ${arcticY.toFixed(1)} H${(fort.x - fortGap).toFixed(1)} M${(fort.x + fortGap).toFixed(1)} ${arcticY.toFixed(1)} H${mapWidth - 28}`} strokeWidth="0.7" strokeDasharray="2 5" style={{ ["--o" as string]: 0.7, ["--d" as string]: "0.2s" }} />
        <text className="schematic-label schematic-caption schematic-fade" x="28" y={arcticY - 8} textAnchor="start" style={{ ["--d" as string]: "0.24s" }}>
          ARCTIC CIRCLE
        </text>

        {legs.map((leg) => (
          <path key={leg.id} className="tour-road schematic-draw" d={leg.d} strokeWidth="1.45" style={motion(leg.duration, leg.delay)} {...draw} />
        ))}

        {flights.map((flight) => (
          <path key={flight.id} className="tour-trip tour-flight" d={flight.d} pathLength={1} style={flight.clock} />
        ))}
        <path className="tour-trip tour-ground" d={northRoad} pathLength={1} style={groundTour} />

        {pins.map((pin) => {
          const place = places[pin.id]
          const gap = place.kind === "air" ? 15 : 13
          const lx = place.anchor === "start" ? place.x + gap : place.x - gap
          return (
            <g key={place.id} className="tour-pop" style={{ ["--d" as string]: popDelay(place) }}>
              <circle className={place.kind === "hub" ? "tour-hub" : place.kind === "air" ? "tour-air" : "tour-stop"} cx={place.x} cy={place.y} r={MARK[place.kind]} strokeWidth={place.kind === "air" ? 2.2 : 0} />
              <text className={`schematic-label ${place.kind === "hub" ? "tour-hub-label" : "schematic-label-sm"}`} x={lx} y={place.y + 5} textAnchor={place.anchor}>
                {place.label}
              </text>
            </g>
          )
        })}
          </svg>
        </figure>
        <LiveTripPanel active={active} />
      </div>
    </div>
  )
}
