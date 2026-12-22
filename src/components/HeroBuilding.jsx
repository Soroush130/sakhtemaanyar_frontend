import { faText } from '../lib/format'

// An apartment block at dusk: two homes on each of four floors around a stairwell.
// A lit home has paid its charge; a dark one still owes.
const PAID = [1, 3, 4, 5, 6, 8]
const FLOOR_Y = [334, 254, 174, 94] // ground floor first
const UNIT_X = [272, 68] // odd numbers on the right, where Persian reading starts

function Home({ n, x, y, lit, balcony }) {
  return (
    <g className={lit ? 'hb-home is-lit' : 'hb-home'}>
      <rect className="hb-frame" x={x - 5} y={y - 5} width="110" height="62" rx="3" />
      <rect className="hb-glass" x={x} y={y} width="100" height="52" />
      {lit && <path className="hb-curtain" d={`M${x} ${y}h22q-4 30-22 52zM${x + 100} ${y}h-22q4 30 22 52z`} />}
      <path className="hb-mullion" d={`M${x + 50} ${y}v52M${x} ${y + 16}h100`} />
      {balcony ? (
        <g>
          <path className="hb-rail" d={`M${x - 8} ${y + 36}h116` + Array.from({ length: 12 }, (_, i) => `M${x - 4 + i * 9.8} ${y + 36}v22`).join('')} />
          <rect className="hb-slab" x={x - 12} y={y + 57} width="124" height="7" rx="2" />
        </g>
      ) : <rect className="hb-slab" x={x - 9} y={y + 57} width="118" height="6" rx="2" />}
      <circle className="hb-plate" cx={x + 50} cy={y + 2} r="11" />
      <text className="hb-num" x={x + 50} y={y + 6.5}>{faText(n)}</text>
    </g>
  )
}

function Tree({ x, s }) {
  return (
    <g transform={`translate(${x} 410) scale(${s})`}>
      <rect className="hb-trunk" x="-3" y="-34" width="6" height="34" />
      <path className="hb-leaves" d="M0-104C22-84 26-58 18-42Q10-28 0-30Q-10-28-18-42C-26-58-22-84 0-104Z" />
    </g>
  )
}

export default function HeroBuilding() {
  return (
    <figure className="hero-building">
      <figcaption>
        <span><i className="is-lit" />چراغ روشن: شارژ پرداخت شده</span>
        <span><i />خاموش: مانده دارد</span>
      </figcaption>
      <svg viewBox="0 0 440 424" role="img" aria-label="ساختمان مسکونی چهار طبقه؛ پنجره واحدهایی که شارژ داده‌اند روشن است">
        <circle className="hb-moon" cx="40" cy="34" r="17" />
        <circle className="hb-sky" cx="49" cy="28" r="15" />

        {/* roof: stair head, water coolers, antenna */}
        <rect className="hb-wall-dark" x="188" y="26" width="64" height="46" />
        <rect className="hb-stone" x="182" y="20" width="76" height="9" rx="2" />
        <rect className="hb-door" x="208" y="42" width="24" height="30" />
        {[86, 306].map((x) => (
          <g key={x}>
            <rect className="hb-cooler" x={x} y="46" width="40" height="24" rx="3" />
            <path className="hb-slats" d={`M${x + 7} 52h26M${x + 7} 58h26M${x + 7} 64h26`} />
          </g>
        ))}
        <path className="hb-antenna" d="M362 72V26M352 32h20M355 40h14" />

        {/* body */}
        <rect className="hb-wall" x="42" y="72" width="356" height="338" />
        <rect className="hb-wall-dark" x="188" y="72" width="64" height="338" />
        <rect className="hb-stone" x="32" y="66" width="376" height="14" rx="2" />
        {[154, 234, 314].map((y) => <rect key={y} className="hb-stone" x="38" y={y} width="364" height="7" />)}

        {FLOOR_Y.flatMap((y, floor) => UNIT_X.map((x, side) => {
          const n = floor * 2 + side + 1
          return <Home key={n} n={n} x={x} y={y} lit={PAID.includes(n)} balcony={floor > 0} />
        }))}

        {/* stairwell windows and entrance */}
        {[96, 176, 256].map((y) => (
          <g key={y}>
            <path className="hb-stair" d={`M204 ${y + 46}V${y + 16}a16 16 0 0 1 32 0v30z`} />
            <path className="hb-mullion" d={`M220 ${y}v46M204 ${y + 24}h32`} />
          </g>
        ))}
        <path className="hb-door" d="M196 410v-52a24 24 0 0 1 48 0v52z" />
        <path className="hb-mullion" d="M220 336v74" />
        <circle className="hb-knob" cx="214" cy="378" r="2.5" />
        <circle className="hb-knob" cx="226" cy="378" r="2.5" />
        <path className="hb-canopy" d="M182 340l8-14h60l8 14z" />

        <Tree x={20} s={1} />
        <Tree x={422} s={0.8} />
        <rect className="hb-ground" x="0" y="410" width="440" height="14" />
      </svg>
    </figure>
  )
}
