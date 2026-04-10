import { useLocation, useNavigate } from 'react-router-dom'

export default function Submitted() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as {
    project_name?: string
    date?: string
    foreman_email?: string
    gc_email?: string
  } | null

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 py-12">
      <div className="text-center max-w-sm">
        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-orange-500 flex items-center justify-center">
          <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">Log submitted successfully</h1>

        {state?.project_name && (
          <p className="text-gray-600 mb-1 font-medium">{state.project_name}</p>
        )}
        {state?.date && (
          <p className="text-gray-500 text-sm mb-6">{state.date}</p>
        )}

        {state?.foreman_email && (
          <p className="text-gray-500 text-sm">Sent to {state.foreman_email}</p>
        )}
        {state?.gc_email && (
          <p className="text-gray-500 text-sm mb-8">Report sent to {state.gc_email}</p>
        )}

        <button
          onClick={() => navigate('/')}
          className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-3 px-6 rounded-lg text-base transition-colors"
        >
          Submit Another Log
        </button>

        <p className="mt-8 text-xs text-gray-400">Powered by Tonnage</p>
      </div>
    </div>
  )
}
