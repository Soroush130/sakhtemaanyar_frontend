/* A month of the building as one picture, to send to the neighbours' group. No names are on it. */
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { fa, faText, jalali } from '../lib/format'
import { daysFromNow } from './money'
import { Chips, Modal, useToast } from './ui'

const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
const WIDTH = 1080
const EDGE = 72

function monthOf(which) {
  const now = jalali()
  if (which === 'this') return { title: `${MONTHS[now.month - 1]} ${now.year}`, query: { from: `${now.year}/${now.month}/1` } }
  const month = now.month === 1 ? 12 : now.month - 1
  const year = now.month === 1 ? now.year - 1 : now.year
  // the day before the first of this month is the last of the one before
  return { title: `${MONTHS[month - 1]} ${year}`, query: { from: `${year}/${month}/1`, to: daysFromNow(-now.day) } }
}

function draw(canvas, { name, title, month, today, withUnits }, font) {
  const owing = today.units.filter((u) => u.active && u.debt > 0).map((u) => u.number)
  const rows = month.categories.map((c) => [c.name, `${fa(c.amount)} تومان`])
  const shown = withUnits ? owing.slice(0, 60) : []
  const lines = []
  for (let i = 0; i < shown.length; i += 12) lines.push(faText(shown.slice(i, i + 12).join('، ')))
  const height = 880 + Math.max(rows.length, 1) * 72 + lines.length * 52

  canvas.width = WIDTH
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.direction = 'rtl'
  const write = (text, x, y, size, { color = '#2f1a12', weight = 400, align = 'right', max } = {}) => {
    ctx.font = `${weight} ${size}px ${font}`
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(text, x, y, max)
  }
  const box = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, 24); ctx.fill() }
  const right = WIDTH - EDGE

  ctx.fillStyle = '#f4e9dc'
  ctx.fillRect(0, 0, WIDTH, height)
  ctx.fillStyle = '#5a2415'
  ctx.fillRect(0, 0, WIDTH, 230)
  write(name, right, 108, 58, { color: '#fff9f2', weight: 800, max: WIDTH - EDGE * 2 })
  write(`گزارش ${faText(title)}`, right, 180, 38, { color: '#f6c9a2' })

  const tiles = [['هزینه‌ی این ماه', month.total_expense, '#944123'], ['دریافتی این ماه', month.total_received, '#5f7550']]
  tiles.forEach(([label, value, color], i) => {
    const x = i === 0 ? WIDTH / 2 + 12 : EDGE
    const w = WIDTH / 2 - EDGE - 12
    box(x, 270, w, 170, '#fff9f2')
    write(label, x + w - 32, 328, 32, { color: '#7a6257' })
    write(`${fa(value)} تومان`, x + w - 32, 404, 46, { color, weight: 800, max: w - 64 })
  })

  let y = 530
  write('خرج کجا رفت', right, y, 38, { weight: 800 })
  y += 30
  box(EDGE, y, WIDTH - EDGE * 2, Math.max(rows.length, 1) * 72 + 24, '#fff9f2')
  if (!rows.length) write('در این ماه هزینه‌ای ثبت نشده است.', right - 32, y + 58, 32, { color: '#7a6257' })
  rows.forEach(([label, value], i) => {
    write(label, right - 32, y + 62 + i * 72, 34)
    write(value, EDGE + 32, y + 62 + i * 72, 34, { align: 'left', weight: 700 })
  })
  y += Math.max(rows.length, 1) * 72 + 60

  const balance = today.balance
  box(EDGE, y, WIDTH - EDGE * 2, 150 + lines.length * 52, '#fff9f2')
  write('موجودی صندوق امروز', right - 32, y + 60, 34)
  write(`${fa(Math.abs(balance))} تومان${balance < 0 ? ' کسری' : ''}`, EDGE + 32, y + 60, 36,
    { align: 'left', weight: 800, color: balance < 0 ? '#a4475a' : '#5f7550' })
  write(owing.length ? `${fa(owing.length)} واحد هنوز بدهی دارند.` : 'هیچ واحدی بدهی ندارد.', right - 32, y + 118, 34)
  lines.forEach((line, i) => write(`${i === 0 ? 'واحدهای ' : ''}${line}`, right - 32, y + 170 + i * 52, 32, { color: '#7a6257' }))

  write('ساختمان یار — sakhtemaanyar.ir', WIDTH / 2, height - 40, 30, { color: '#7a6257', align: 'center' })
}

export default function ShareReport({ buildingId, onClose }) {
  const toast = useToast()
  const canvas = useRef(null)
  const [which, setWhich] = useState('this')
  const [withUnits, setWithUnits] = useState(false)
  const [data, setData] = useState(null)

  useEffect(() => {
    let current = true
    setData(null)
    const { title, query } = monthOf(which)
    Promise.all([api(`/buildings/${buildingId}/report/?${new URLSearchParams(query)}`), api(`/buildings/${buildingId}/report/`)])
      .then(([month, today]) => current && setData({ title, month, today, name: today.building.name }))
      .catch((e) => toast(e.message, true))
    return () => { current = false }
  }, [buildingId, which]) // eslint-disable-line react-hooks/exhaustive-deps

  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(false)
    if (!data) return
    const font = getComputedStyle(document.body).fontFamily
    let current = true
    Promise.all([400, 700, 800].map((w) => document.fonts.load(`${w} 40px ${font}`, 'سلام ۱۲۳'))).catch(() => {}).then(() => {
      if (!current || !canvas.current) return
      draw(canvas.current, { ...data, withUnits }, font)
      setReady(true)
    })
    return () => { current = false }
  }, [data, withUnits])

  const picture = () => new Promise((done) => canvas.current.toBlob(done, 'image/png'))
  const save = (blob) => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'gozaresh.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  }
  const send = async () => {
    const blob = await picture()
    const file = new File([blob], 'gozaresh.png', { type: 'image/png' })
    if (!navigator.canShare?.({ files: [file] })) {
      save(blob)
      toast('عکس ذخیره شد. آن را در گروه بفرستید.')
      return
    }
    try {
      await navigator.share({ files: [file] })
    } catch (e) {
      if (e.name !== 'AbortError') save(blob)
    }
  }

  return (
    <Modal title="گزارش برای گروه همسایه‌ها" onClose={onClose}>
      <Chips label="کدام ماه؟" options={[['this', 'این ماه'], ['last', 'ماه قبل']]} value={which} onChange={setWhich} />
      <label className="form-check mb-3">
        <input type="checkbox" className="form-check-input" checked={withUnits} onChange={(e) => setWithUnits(e.target.checked)} />
        <span className="form-check-label">شماره‌ی واحدهای بدهکار هم نوشته شود</span>
      </label>
      {!ready && <p className="muted">در حال ساختن عکس…</p>}
      <canvas ref={canvas} className="w-100 border rounded-3 mb-3" hidden={!ready} role="img" aria-label="پیش‌نمایش گزارش ماهانه" />
      <div className="d-grid gap-2">
        <button type="button" className="btn btn-primary btn-lg" disabled={!ready} onClick={send}>فرستادن</button>
        <button type="button" className="btn btn-outline-primary" disabled={!ready} onClick={async () => save(await picture())}>دانلود عکس</button>
      </div>
    </Modal>
  )
}
