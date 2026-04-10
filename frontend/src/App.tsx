import { useEffect, useState, useCallback } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const schema = z.object({
  project_name: z.string().min(1, 'Required'),
  date: z.string().min(1, 'Required'),
  foreman_name: z.string().min(1, 'Required'),
  gc_email: z.string().email('Valid email required'),
  foreman_email: z.string().email('Valid email required'),
  weather_temp: z.number(),
  weather_conditions: z.string(),
  weather_wind: z.number(),
  crew_count: z.number().min(1, 'At least 1 crew member'),
  equipment: z.array(z.string()),
  equipment_other: z.string().optional(),
  mix_design: z.string().min(1, 'Required'),
  plant_name: z.string().min(1, 'Required'),
  ticket_numbers: z.string().optional(),
  tonnage_morning: z.number().optional(),
  tonnage_afternoon: z.number().optional(),
  area_covered: z.number().optional(),
  lift_type: z.string().min(1, 'Required'),
  trucking_used: z.boolean(),
  trucking_company: z.string().optional(),
  trucking_trucks: z.number().optional(),
  trucking_loads: z.number().optional(),
  compaction_tests: z.boolean(),
  compaction_count: z.number().optional(),
  compaction_result: z.string().optional(),
  compaction_notes: z.string().optional(),
  core_samples: z.boolean(),
  delays: z.boolean(),
  delay_reason: z.string().optional(),
  delay_duration: z.number().optional(),
  delay_notes: z.string().optional(),
  incidents: z.boolean(),
  incident_description: z.string().optional(),
  incident_reported: z.boolean().optional(),
  general_notes: z.string().optional(),
}).refine(
  data => (data.tonnage_morning ?? 0) + (data.tonnage_afternoon ?? 0) > 0,
  { message: 'At least one tonnage field required', path: ['tonnage_morning'] }
)

type FormData = z.infer<typeof schema>

const EQUIPMENT_OPTIONS = [
  'Paver', 'Steel Drum Roller', 'Rubber Tire Roller', 'Milling Machine',
  'Skid Steer', 'Excavator', 'Dump Truck (own)', 'Other',
]

const WEATHER_CONDITIONS = [
  'Clear sky', 'Partly cloudy', 'Overcast', 'Fog', 'Drizzle', 'Rain', 'Snow', 'Thunderstorm',
]

const LIFT_TYPES = ['Base Course', 'Binder Course', 'Surface Course', 'Shoulder', 'Other']
const DELAY_REASONS = ['Weather', 'Equipment Breakdown', 'Material Delay', 'Traffic Control', 'Utility Conflict', 'Other']
const COMPACTION_RESULTS = ['All Pass', 'Some Failed', 'All Failed']

function today() {
  return new Date().toISOString().split('T')[0]
}

export default function App() {
  const navigate = useNavigate()
  const [weatherLoading, setWeatherLoading] = useState(true)
  const [weatherManual, setWeatherManual] = useState(false)
  const [photos, setPhotos] = useState<File[]>([])
  const [photoPreviews, setPreviews] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [showSticky, setShowSticky] = useState(false)

  const { register, handleSubmit, control, watch, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: today(),
      weather_temp: 0,
      weather_conditions: 'Clear sky',
      weather_wind: 0,
      crew_count: 1,
      equipment: [],
      trucking_used: false,
      compaction_tests: false,
      core_samples: false,
      delays: false,
      incidents: false,
      lift_type: '',
    },
  })

  const truckingUsed = watch('trucking_used')
  const compactionTests = watch('compaction_tests')
  const delays = watch('delays')
  const incidents = watch('incidents')
  const equipmentList = watch('equipment')
  const tonnageMorning = watch('tonnage_morning')
  const tonnageAfternoon = watch('tonnage_afternoon')
  const totalTonnage = (tonnageMorning ?? 0) + (tonnageAfternoon ?? 0)

  useEffect(() => {
    if (!navigator.geolocation) {
      setWeatherManual(true)
      setWeatherLoading(false)
      return
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { data } = await axios.get(`${API}/api/weather`, {
            params: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          })
          setValue('weather_temp', data.temperature)
          setValue('weather_conditions', data.conditions)
          setValue('weather_wind', data.windspeed)
        } catch {
          setWeatherManual(true)
        } finally {
          setWeatherLoading(false)
        }
      },
      () => {
        setWeatherManual(true)
        setWeatherLoading(false)
      },
      { timeout: 10000 },
    )
  }, [setValue])

  useEffect(() => {
    const onScroll = () => {
      setShowSticky(window.scrollY > 800)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handlePhotos = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 5)
    setPhotos(files)
    const totalSize = files.reduce((s, f) => s + f.size, 0)
    if (totalSize > 8 * 1024 * 1024) {
      alert('Total photo size exceeds 8MB. Consider using fewer or smaller photos.')
    }
    const previews = files.map(f => URL.createObjectURL(f))
    setPreviews(prev => {
      prev.forEach(u => URL.revokeObjectURL(u))
      return previews
    })
  }, [])

  const onSubmit = async (data: FormData) => {
    setSubmitting(true)
    setSubmitError('')
    const fd = new FormData()

    Object.entries(data).forEach(([key, val]) => {
      if (key === 'equipment') {
        fd.append(key, JSON.stringify(val))
      } else if (typeof val === 'boolean') {
        fd.append(key, val ? 'true' : 'false')
      } else if (val !== undefined && val !== null) {
        fd.append(key, String(val))
      }
    })

    photos.forEach(p => fd.append('photos', p))

    try {
      await axios.post(`${API}/api/submit`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      navigate('/submitted', {
        state: {
          project_name: data.project_name,
          date: data.date,
          foreman_email: data.foreman_email,
          gc_email: data.gc_email,
        },
      })
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Submission failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleEquipment = (item: string) => {
    const current = equipmentList || []
    if (current.includes(item)) {
      setValue('equipment', current.filter(e => e !== item))
    } else {
      setValue('equipment', [...current, item])
    }
  }

  return (
    <div className="min-h-screen bg-white pb-24">
      <div className="max-w-lg mx-auto px-4 pt-8 pb-4">
        <h1 className="text-2xl font-bold text-orange-500 tracking-tight">TONNAGE</h1>
        <p className="text-sm text-gray-500 mt-1">Daily Field Log</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="max-w-lg mx-auto px-4 space-y-6">
        {submitError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {submitError}
            <button type="button" onClick={() => setSubmitError('')} className="ml-2 underline">Dismiss</button>
          </div>
        )}

        {/* Section 1: Job Info */}
        <Section title="Job Info">
          <Field label="Project Name" error={errors.project_name?.message}>
            <input {...register('project_name')} className={inputClass} placeholder="e.g. Highway 401 Resurfacing" />
          </Field>
          <Field label="Date" error={errors.date?.message}>
            <input type="date" {...register('date')} className={inputClass} />
          </Field>
          <Field label="Foreman Name" error={errors.foreman_name?.message}>
            <input {...register('foreman_name')} className={inputClass} />
          </Field>
          <Field label="GC / Office Email" error={errors.gc_email?.message}>
            <input type="email" {...register('gc_email')} className={inputClass} placeholder="gc@company.com" />
          </Field>
          <Field label="Foreman Email" error={errors.foreman_email?.message}>
            <input type="email" {...register('foreman_email')} className={inputClass} placeholder="foreman@company.com" />
          </Field>
        </Section>

        {/* Section 2: Weather */}
        <Section title="Weather">
          {weatherLoading ? (
            <div className="flex items-center gap-2 text-gray-500 text-sm py-4">
              <Spinner /> Fetching weather...
            </div>
          ) : weatherManual ? (
            <>
              <Field label="Temperature (°C)">
                <input type="number" step="0.1" {...register('weather_temp', { valueAsNumber: true })} className={inputClass} />
              </Field>
              <Field label="Conditions">
                <select {...register('weather_conditions')} className={inputClass}>
                  {WEATHER_CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Wind Speed (km/h)">
                <input type="number" step="0.1" {...register('weather_wind', { valueAsNumber: true })} className={inputClass} />
              </Field>
            </>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
                <svg className="w-4 h-4 text-orange-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                </svg>
                Auto-detected from your location
              </div>
              <WeatherRow label="Temperature" value={`${watch('weather_temp')}°C`} />
              <WeatherRow label="Conditions" value={watch('weather_conditions')} />
              <WeatherRow label="Wind Speed" value={`${watch('weather_wind')} km/h`} />
            </div>
          )}
        </Section>

        {/* Section 3: Crew & Equipment */}
        <Section title="Crew & Equipment">
          <Field label="Crew Count" error={errors.crew_count?.message}>
            <Controller
              name="crew_count"
              control={control}
              render={({ field }) => (
                <NumberStepper value={field.value} onChange={field.onChange} min={1} />
              )}
            />
          </Field>
          <Field label="Equipment">
            <div className="grid grid-cols-2 gap-2">
              {EQUIPMENT_OPTIONS.map(item => (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleEquipment(item)}
                  className={`px-3 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
                    equipmentList?.includes(item)
                      ? 'bg-orange-500 text-white border-orange-500'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-orange-300'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </Field>
          {equipmentList?.includes('Other') && (
            <Field label="Other Equipment">
              <input {...register('equipment_other')} className={inputClass} placeholder="Specify equipment" />
            </Field>
          )}
        </Section>

        {/* Section 4: Paving Operations */}
        <Section title="Paving Operations">
          <Field label="Mix Design" error={errors.mix_design?.message}>
            <input {...register('mix_design')} className={inputClass} placeholder="e.g. HL3, HL4, SP12.5" />
          </Field>
          <Field label="Plant Name" error={errors.plant_name?.message}>
            <input {...register('plant_name')} className={inputClass} />
          </Field>
          <Field label="Plant Ticket Numbers">
            <input {...register('ticket_numbers')} className={inputClass} placeholder="e.g. 4521, 4522, 4523" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tonnage AM (t)" error={errors.tonnage_morning?.message}>
              <input type="number" step="0.1" {...register('tonnage_morning', { valueAsNumber: true })} className={inputClass} placeholder="0" />
            </Field>
            <Field label="Tonnage PM (t)">
              <input type="number" step="0.1" {...register('tonnage_afternoon', { valueAsNumber: true })} className={inputClass} placeholder="0" />
            </Field>
          </div>
          <div className="bg-orange-50 rounded-lg p-4 text-center">
            <div className="text-xs text-orange-600 font-medium uppercase tracking-wider">Total Tonnage</div>
            <div className="text-3xl font-bold text-orange-500 mt-1">{totalTonnage}t</div>
          </div>
          <Field label="Area Covered (m²)">
            <input type="number" step="0.1" {...register('area_covered', { valueAsNumber: true })} className={inputClass} placeholder="Optional" />
          </Field>
          <Field label="Lift Type" error={errors.lift_type?.message}>
            <select {...register('lift_type')} className={inputClass}>
              <option value="">Select lift type</option>
              {LIFT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
        </Section>

        {/* Section 5: Trucking */}
        <Section title="Trucking">
          <Field label="Subcontractor Trucking Used?">
            <Controller name="trucking_used" control={control} render={({ field }) => (
              <Toggle checked={field.value} onChange={field.onChange} />
            )} />
          </Field>
          {truckingUsed && (
            <>
              <Field label="Trucking Company Name">
                <input {...register('trucking_company')} className={inputClass} />
              </Field>
              <Field label="Number of Trucks">
                <Controller name="trucking_trucks" control={control} render={({ field }) => (
                  <NumberStepper value={field.value ?? 0} onChange={field.onChange} min={0} />
                )} />
              </Field>
              <Field label="Number of Loads">
                <input type="number" {...register('trucking_loads', { valueAsNumber: true })} className={inputClass} placeholder="0" />
              </Field>
            </>
          )}
        </Section>

        {/* Section 6: Compaction & QC */}
        <Section title="Compaction & QC">
          <Field label="Compaction Tests Performed?">
            <Controller name="compaction_tests" control={control} render={({ field }) => (
              <Toggle checked={field.value} onChange={field.onChange} />
            )} />
          </Field>
          {compactionTests && (
            <>
              <Field label="Number of Tests">
                <Controller name="compaction_count" control={control} render={({ field }) => (
                  <NumberStepper value={field.value ?? 0} onChange={field.onChange} min={0} />
                )} />
              </Field>
              <Field label="Result">
                <select {...register('compaction_result')} className={inputClass}>
                  <option value="">Select result</option>
                  {COMPACTION_RESULTS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </Field>
              <Field label="Notes">
                <textarea {...register('compaction_notes')} className={inputClass} rows={2} />
              </Field>
            </>
          )}
          <Field label="Core Samples Taken?">
            <Controller name="core_samples" control={control} render={({ field }) => (
              <Toggle checked={field.value} onChange={field.onChange} />
            )} />
          </Field>
        </Section>

        {/* Section 7: Delays & Incidents */}
        <Section title="Delays & Incidents">
          <Field label="Any Delays Today?">
            <Controller name="delays" control={control} render={({ field }) => (
              <Toggle checked={field.value} onChange={field.onChange} />
            )} />
          </Field>
          {delays && (
            <>
              <Field label="Reason">
                <select {...register('delay_reason')} className={inputClass}>
                  <option value="">Select reason</option>
                  {DELAY_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </Field>
              <Field label="Duration (hours)">
                <input type="number" step="0.5" {...register('delay_duration', { valueAsNumber: true })} className={inputClass} placeholder="0" />
              </Field>
              <Field label="Notes">
                <textarea {...register('delay_notes')} className={inputClass} rows={2} />
              </Field>
            </>
          )}
          <Field label="Any Incidents or Near Misses?">
            <Controller name="incidents" control={control} render={({ field }) => (
              <Toggle checked={field.value} onChange={field.onChange} />
            )} />
          </Field>
          {incidents && (
            <>
              <Field label="Description">
                <textarea {...register('incident_description')} className={inputClass} rows={3} placeholder="Describe the incident..." />
              </Field>
              <Field label="Reported to Supervisor?">
                <Controller name="incident_reported" control={control} render={({ field }) => (
                  <Toggle checked={field.value ?? false} onChange={field.onChange} />
                )} />
              </Field>
            </>
          )}
        </Section>

        {/* Section 8: Photos */}
        <Section title="Photos">
          <label className="block w-full border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-orange-300 transition-colors">
            <svg className="w-8 h-8 mx-auto text-gray-400 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-sm text-gray-500">Tap to add photos (max 5)</span>
            <input type="file" accept="image/*" multiple className="hidden" onChange={handlePhotos} />
          </label>
          {photoPreviews.length > 0 && (
            <div className="grid grid-cols-3 gap-2 mt-3">
              {photoPreviews.map((src, i) => (
                <img key={i} src={src} alt={`Photo ${i + 1}`} className="w-full h-24 object-cover rounded-lg" />
              ))}
            </div>
          )}
        </Section>

        {/* Section 9: Notes */}
        <Section title="Notes">
          <Field label="General Notes">
            <textarea {...register('general_notes')} className={inputClass} rows={4} placeholder="Any additional notes for this day..." />
          </Field>
        </Section>

        {/* Submit - inline */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-semibold py-4 px-6 rounded-lg text-base transition-colors"
        >
          {submitting ? 'Generating report...' : 'Submit Daily Log'}
        </button>
      </form>

      {/* Sticky submit button */}
      {showSticky && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 z-50">
          <div className="max-w-lg mx-auto">
            <button
              type="button"
              onClick={handleSubmit(onSubmit)}
              disabled={submitting}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-semibold py-4 px-6 rounded-lg text-base transition-colors"
            >
              {submitting ? 'Generating report...' : 'Submit Daily Log'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ---- Shared UI Components ----

const inputClass = 'w-full min-h-[48px] px-3 py-3 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-gray-50 rounded-lg p-4 space-y-4">
      <h2 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-orange-500">{title}</h2>
      {children}
    </div>
  )
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  )
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative w-12 h-7 rounded-full transition-colors ${checked ? 'bg-orange-500' : 'bg-gray-300'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  )
}

function NumberStepper({ value, onChange, min = 0 }: { value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        className="w-12 h-12 rounded-lg border border-gray-300 text-xl font-bold text-gray-600 hover:bg-gray-100 flex items-center justify-center"
      >
        −
      </button>
      <span className="text-xl font-bold w-12 text-center">{value}</span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        className="w-12 h-12 rounded-lg border border-gray-300 text-xl font-bold text-gray-600 hover:bg-gray-100 flex items-center justify-center"
      >
        +
      </button>
    </div>
  )
}

function WeatherRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-900">{value}</span>
    </div>
  )
}

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4 text-orange-500" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  )
}
