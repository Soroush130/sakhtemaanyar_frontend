/* What the shop's forms share: a post with a picture, and the field that picks one. */
import { ImagePlus } from 'lucide-react'
import { shrink } from '../lib/image'

/** The values as a form post, with a picture made small enough when one was chosen. */
export async function post(values, name, file) {
  const form = new FormData()
  Object.entries(values).forEach(([key, value]) => form.append(key, value ?? ''))
  if (file) form.append(name, await shrink(file))
  return form
}

export function PictureField({ label, current, file, onChange }) {
  return (
    <div className="mb-3 d-flex align-items-center gap-3">
      {current && !file && <img src={current} alt="" className="market-thumb" />}
      <label className="btn btn-outline-primary mb-0">
        <ImagePlus size={18} /> {label}
        <input type="file" accept="image/jpeg,image/png" className="visually-hidden" onChange={(e) => onChange(e.target.files[0] || null)} />
      </label>
      {file && <span className="small text-break">{file.name}</span>}
    </div>
  )
}
