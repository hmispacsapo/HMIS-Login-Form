
import { useState, useRef, useEffect } from 'react'
import {
  GoogleOAuthProvider,
  GoogleLogin,
  googleLogout
} from '@react-oauth/google'
import { useGoogleLogin } from '@react-oauth/google'
import './App.css'

const GOOGLE_CLIENT_ID =
  '221350388720-5m2230pcr767o5rra7kk99r12utllsst.apps.googleusercontent.com'

const API_URL =
  'https://hmis-form-backend.hmis-pacs-apo.workers.dev'

const HOSPITALS = [
  'Hospital 1 - Nishtar-I',
  'Hospital 2 - Nishtar-II',
  'Hospital 3 - Sahiwal Teaching Hospital',
  'Hospital 4 - Children Hospital Multan'
]

const initialForm = {
  hospital: '',
  formDate: new Date().toISOString().slice(0, 10),
  pmdcPnc: '',
  fullName: '',
  fatherName: '',
  designation: '',
  cnic: '',
  mobile: '',
  email: '',
  department: '',
  dateOfJoining: '',
  dateOfLeaving: '',
  roles: '',
  remarks: '',
  allowedToCreateLogin: ''
}

// Convert file to Base64
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      const result = reader.result
      resolve(result.split(',')[1])
    }

    reader.onerror = () => reject(
      new Error('Unable to read attachment.')
    )

    reader.readAsDataURL(file)
  })
}

// Signature component
function SignaturePad({ title, onSave, onClose }) {
  const canvasRef = useRef(null)
  const drawing = useRef(false)
  const lastPoint = useRef(null)
  const hasDrawn = useRef(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const ratio = window.devicePixelRatio || 1

    canvas.width = rect.width * ratio
    canvas.height = rect.height * ratio

    const ctx = canvas.getContext('2d')
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#111827'
  }, [])

  function getPoint(e) {
    const rect = canvasRef.current.getBoundingClientRect()

    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    }
  }

  function startDrawing(e) {
    e.preventDefault()

    const canvas = canvasRef.current
    canvas.setPointerCapture(e.pointerId)

    drawing.current = true
    lastPoint.current = getPoint(e)
  }

  function draw(e) {
    if (!drawing.current) return

    e.preventDefault()

    const point = getPoint(e)
    const ctx = canvasRef.current.getContext('2d')

    ctx.beginPath()
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y)
    ctx.lineTo(point.x, point.y)
    ctx.stroke()

    lastPoint.current = point
    hasDrawn.current = true
  }

  function stopDrawing() {
    drawing.current = false
    lastPoint.current = null
  }

  function clearSignature() {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    hasDrawn.current = false
  }

  function saveSignature() {
    if (!hasDrawn.current) {
      alert('Please draw your signature first.')
      return
    }

    onSave(canvasRef.current.toDataURL('image/png'))
    onClose()
  }

  return (
    <div className="modal-backdrop">
      <div className="signature-modal">
        <h3>{title}</h3>
        <p className="muted">Sign inside the box below.</p>

        <canvas
          ref={canvasRef}
          className="signature-canvas"
          onPointerDown={startDrawing}
          onPointerMove={draw}
          onPointerUp={stopDrawing}
          onPointerCancel={stopDrawing}
          style={{ touchAction: 'none' }}
        />

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-light"
            onClick={clearSignature}
          >
            Clear
          </button>

          <button
            type="button"
            className="btn btn-light"
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={saveSignature}
          >
            Save Signature
          </button>
        </div>
      </div>
    </div>
  )
}

function HMISForm() {
  const [user, setUser] = useState(null)
  const [form, setForm] = useState(initialForm)

  const [cnicFile, setCnicFile] = useState(null)

  const [applicantSignature, setApplicantSignature] = useState('')
  const [hodSignature, setHodSignature] = useState('')

  const [activeSignature, setActiveSignature] = useState(null)

  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const [result, setResult] = useState(null)

  const submitLock = useRef(false)

  function update(name, value) {
    setForm(prev => ({
      ...prev,
      [name]: value
    }))
  }

const [driveToken, setDriveToken] = useState(null)

const requestDriveAccess = useGoogleLogin({
  scope: [
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/documents'
  ].join(' '),
  prompt: 'consent',
  onSuccess: (tokenResponse) => {
    if (!tokenResponse.access_token) {
      setDriveToken(null)
      setMessage({
        type: 'error',
        text: 'Google did not return a Drive access token. Please authorize again.'
      })
      return
    }

    setDriveToken(tokenResponse.access_token)
    setMessage({
      type: 'success',
      text: 'Google Drive, Sheets and Docs authorization successful.'
    })
  },
  onError: () => {
    setDriveToken(null)
    setMessage({
      type: 'error',
      text: 'Google Drive authorization failed. Please try again.'
    })
  }
})

  // Google login
  function handleGoogleLogin(response) {
    try {
      if (!response.credential) {
        throw new Error('Google login failed.')
      }

      const token = response.credential

      const encoded = token.split('.')[1]
        .replace(/-/g, '+')
        .replace(/_/g, '/')

      const payload = JSON.parse(atob(encoded))

      if (!payload.email || payload.email_verified !== true) {
        throw new Error('Verified Google email is required.')
      }

      setUser({
        email: payload.email,
        name: payload.name || '',
        credential: token
      })

      setForm(prev => ({
        ...prev,
        email: payload.email
      }))

      setMessage(null)

    } catch (error) {
      setMessage({
        type: 'error',
        text: error.message
      })
    }
  }

  function logout() {
    googleLogout()
    setUser(null)
    setDriveToken(null)

    setForm(prev => ({
      ...prev,
      email: ''
    }))

    setMessage(null)
  }

  // CNIC formatting
  function formatCNIC(value) {
    const digits = value.replace(/\D/g, '').slice(0, 13)

    let formatted = digits

    if (digits.length > 5) {
      formatted =
        digits.slice(0, 5) + '-' +
        digits.slice(5, 12)
    }

    if (digits.length > 12) {
      formatted =
        digits.slice(0, 5) + '-' +
        digits.slice(5, 12) + '-' +
        digits.slice(12, 13)
    }

    update('cnic', formatted)
  }

  // Mobile formatting
  function formatMobile(value) {
    const digits = value.replace(/\D/g, '').slice(0, 11)

    update(
      'mobile',
      digits.length > 4
        ? digits.slice(0, 4) + '-' + digits.slice(4)
        : digits
    )
  }

  // CNIC attachment
  function handleFile(file) {
    setMessage(null)

    if (!file) {
      setCnicFile(null)
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setCnicFile(null)

      setMessage({
        type: 'error',
        text: 'File size must not exceed 5 MB.'
      })

      return
    }

    if (
      ![
        'application/pdf',
        'image/jpeg',
        'image/png'
      ].includes(file.type)
    ) {
      setCnicFile(null)

      setMessage({
        type: 'error',
        text: 'Only PDF, JPG and PNG files are allowed.'
      })

      return
    }

    setCnicFile(file)
  }

  // Validate application
  function validate() {
    if (!user) return 'Please sign in with Google.'
    if (!driveToken) return 'Please authorize Google Drive, Sheets and Docs before submitting.'

    if (!HOSPITALS.includes(form.hospital)) {
      return 'Please select a valid hospital.'
    }

    if (!form.formDate) return 'Form date is required.'

    if (!form.fullName.trim()) {
      return 'Full name is required.'
    }

    if (!form.designation.trim()) {
      return 'Designation is required.'
    }

    if (form.cnic.replace(/\D/g, '').length !== 13) {
      return 'CNIC must contain exactly 13 digits.'
    }

    if (!/^03\d{9}$/.test(form.mobile.replace(/\D/g, ''))) {
      return 'Enter a valid Pakistani mobile number.'
    }

    if (!['Yes', 'No'].includes(form.allowedToCreateLogin)) {
      return 'Please select login permission.'
    }

    if (!cnicFile) return 'Please attach CNIC copy.'

    if (!applicantSignature) {
      return 'Applicant signature is required.'
    }

    if (!hodSignature) {
      return 'HOD / Admin signature is required.'
    }

    if (
      form.dateOfJoining &&
      form.dateOfLeaving &&
      form.dateOfLeaving < form.dateOfJoining
    ) {
      return 'Date of leaving cannot be before joining date.'
    }

    return null
  }

  // Submit application
  async function submitApplication(e) {
    e.preventDefault()

    if (submitLock.current) return

    setMessage(null)
    setResult(null)

    const validationError = validate()

    if (validationError) {
      setMessage({
        type: 'error',
        text: validationError
      })
      return
    }

    submitLock.current = true
    setBusy(true)

    try {
      const attachment = await fileToBase64(cnicFile)

      const payload = {
        ...form,

        cnic: form.cnic.replace(/\D/g, ''),
        mobile: form.mobile.replace(/\D/g, ''),

        email: user.email,
        googleAccessToken: driveToken,

        cnicFile: {
          data: attachment,
          mimeType: cnicFile.type,
          name: cnicFile.name
        },

        applicantSignature,
        hodSignature
      }

      const response = await fetch(`${API_URL}/submit`, {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify(payload)
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || `Server error: ${response.status}`
        )
      }

      setResult(data)

      setMessage({
        type: 'success',
        text: `Application submitted successfully! Application ID: ${data.applicationId}`
      })

    } catch (error) {
      setMessage({
        type: 'error',
        text: error.message || 'Unable to submit application.'
      })

    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }

  // Reset form
  function resetForm() {
    setForm({
      ...initialForm,
      formDate: new Date().toISOString().slice(0, 10),
      email: user?.email || ''
    })

    setCnicFile(null)

    setApplicantSignature('')
    setHodSignature('')

    setResult(null)
    setMessage(null)

    const fileInput = document.getElementById('cnic-upload')

    if (fileInput) fileInput.value = ''
  }

  return (
    <main className="page">
      <div className="form-card">

        {/* HEADER */}
        <header className="form-header">
          <div className="brand-mark">H</div>

          <div className="eyebrow">
            HOSPITAL MANAGEMENT INFORMATION SYSTEM
          </div>

          <h1>Hospital Login Creation Form</h1>

          <p className="subtitle">
            Complete all required fields and submit your application.
          </p>
        </header>

        {/* GOOGLE LOGIN */}
        <section className="form-section">
          <h2>
            <span>1</span> Google Account Verification
          </h2>

          {!user ? (
            <>
              <p className="muted">
                Sign in with your verified Google account.
              </p>

              <div style={{ marginTop: 16 }}>
                <GoogleLogin
                  onSuccess={handleGoogleLogin}
                  onError={() => {
                    setMessage({
                      type: 'error',
                      text: 'Google Sign-In failed.'
                    })
                  }}
                  useOneTap={false}
                />
              </div>
            </>
          ) : (
            <>
              <div className="notice success">
                <strong>Google account verified</strong>
                <p>{user.email}</p>

                <button
                  type="button"
                  className="text-button"
                  onClick={logout}
                >
                  Sign out
                </button>
              </div>

              <div className="notice" style={{ marginTop: 12 }}>
                <strong>
                  {driveToken ? 'Google services authorized' : 'Google Drive authorization required'}
                </strong>
                <p>
                  {driveToken
                    ? 'Drive, Google Sheets and Google Docs are connected.'
                    : 'Authorize access so the application can upload files, generate the PDF and save the record to your Google Sheet.'}
                </p>
                {!driveToken && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => requestDriveAccess()}
                  >
                    Authorize Google Drive & Sheets
                  </button>
                )}
              </div>
            </>
          )}
        </section>

        {/* APPLICATION FORM */}
        <form onSubmit={submitApplication}>

          <fieldset
            disabled={!user || busy || !!result}
            style={{
              border: 0,
              padding: 0,
              margin: 0,
              minWidth: 0
            }}
          >

            {/* SECTION 2 */}
            <section className="form-section">
              <h2>
                <span>2</span> Application Information
              </h2>

              <div className="form-grid">

                <div className="field">
                  <label>Hospital <b>*</b></label>

                  <select
                    value={form.hospital}
                    onChange={e => update('hospital', e.target.value)}
                    required
                  >
                    <option value="">Select Hospital</option>

                    {HOSPITALS.map(hospital => (
                      <option key={hospital} value={hospital}>
                        {hospital}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Form Date <b>*</b></label>

                  <input
                    type="date"
                    value={form.formDate}
                    onChange={e => update('formDate', e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label>PMDC / PNC No</label>

                  <input
                    value={form.pmdcPnc}
                    onChange={e => update('pmdcPnc', e.target.value)}
                  />
                </div>

                <div className="field">
                  <label>Full Name <b>*</b></label>

                  <input
                    value={form.fullName}
                    onChange={e => update(
                      'fullName',
                      e.target.value.toUpperCase()
                    )}
                    required
                  />
                </div>

                <div className="field">
                  <label>Father / Husband Name</label>

                  <input
                    value={form.fatherName}
                    onChange={e => update('fatherName', e.target.value)}
                  />
                </div>

                <div className="field">
                  <label>Designation <b>*</b></label>

                  <input
                    value={form.designation}
                    onChange={e => update('designation', e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label>CNIC Number <b>*</b></label>

                  <input
                    value={form.cnic}
                    onChange={e => formatCNIC(e.target.value)}
                    placeholder="36302-1247150-7"
                    maxLength={15}
                    required
                  />
                </div>

                <div className="field">
                  <label>Contact Number <b>*</b></label>

                  <input
                    value={form.mobile}
                    onChange={e => formatMobile(e.target.value)}
                    placeholder="0302-1102105"
                    maxLength={12}
                    required
                  />
                </div>

                <div className="field">
                  <label>Verified Email Address</label>

                  <input
                    value={user?.email || ''}
                    readOnly
                  />
                </div>

                <div className="field">
                  <label>Department / Ward</label>

                  <input
                    value={form.department}
                    onChange={e => update('department', e.target.value)}
                  />
                </div>

                <div className="field">
                  <label>Date of Joining</label>

                  <input
                    type="date"
                    value={form.dateOfJoining}
                    onChange={e => update('dateOfJoining', e.target.value)}
                  />
                </div>

                <div className="field">
                  <label>Date of Leaving</label>

                  <input
                    type="date"
                    value={form.dateOfLeaving}
                    onChange={e => update('dateOfLeaving', e.target.value)}
                  />
                </div>

                <div className="field full">
                  <label>Roles in Ward / Department</label>

                  <textarea
                    rows="4"
                    value={form.roles}
                    onChange={e => update('roles', e.target.value)}
                  />
                </div>

                <div className="field full">
                  <label>HOD / Admin Remarks</label>

                  <textarea
                    rows="4"
                    value={form.remarks}
                    onChange={e => update('remarks', e.target.value)}
                  />
                </div>

                <div className="field">
                  <label>Allowed to Create Login? <b>*</b></label>

                  <select
                    value={form.allowedToCreateLogin}
                    onChange={e => update(
                      'allowedToCreateLogin',
                      e.target.value
                    )}
                    required
                  >
                    <option value="">Select</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>

                <div className="field">
                  <label>CNIC Copy Attachment <b>*</b></label>

                  <input
                    id="cnic-upload"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={e => handleFile(e.target.files?.[0])}
                    required
                  />

                  <small>PDF, JPG or PNG. Maximum size: 5 MB.</small>

                  {cnicFile && (
                    <small className="file-name">
                      Selected: {cnicFile.name}
                    </small>
                  )}
                </div>

              </div>
            </section>

            {/* SECTION 3 */}
            <section className="form-section">
              <h2>
                <span>3</span> Signatures
              </h2>

              <div className="form-grid">

                <div className="field">
                  <label>Applicant Signature <b>*</b></label>

                  <button
                    type="button"
                    className="signature-box"
                    onClick={() => setActiveSignature('applicant')}
                  >
                    {applicantSignature ? (
                      <img
                        src={applicantSignature}
                        alt="Applicant signature"
                      />
                    ) : (
                      'Click here to sign'
                    )}
                  </button>

                  {applicantSignature && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setApplicantSignature('')}
                    >
                      Remove Signature
                    </button>
                  )}
                </div>

                <div className="field">
                  <label>HOD / Admin Signature <b>*</b></label>

                  <button
                    type="button"
                    className="signature-box"
                    onClick={() => setActiveSignature('hod')}
                  >
                    {hodSignature ? (
                      <img
                        src={hodSignature}
                        alt="HOD signature"
                      />
                    ) : (
                      'Click here to sign'
                    )}
                  </button>

                  {hodSignature && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setHodSignature('')}
                    >
                      Remove Signature
                    </button>
                  )}
                </div>

              </div>
            </section>

            {/* SUBMIT */}
            <button
              type="submit"
              className="submit-button"
              disabled={busy || !user}
            >
              {busy
                ? 'Submitting Application...'
                : 'Submit Application & Generate PDF'}
            </button>

            <p className="form-note">
              Please verify all information before submitting.
            </p>

          </fieldset>
        </form>

        {/* RESPONSE */}
        {message && (
          <div
            className={`notice ${message.type}`}
            role="status"
          >
            <strong>
              {message.type === 'success'
                ? 'Success'
                : 'Submission Error'}
            </strong>

            <p>{message.text}</p>

            {result?.downloadUrl && (
              <div style={{ marginTop: 15 }}>
                <a
                  className="download-btn"
                  href={result.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Download Application PDF
                </a>
              </div>
            )}

            {result && (
              <button
                type="button"
                className="text-button"
                onClick={resetForm}
              >
                Submit Another Application
              </button>
            )}
          </div>
        )}

        <footer>
          HMIS Login Creation System
        </footer>

      </div>

      {/* SIGNATURE MODAL */}
      {activeSignature && (
        <SignaturePad
          title={
            activeSignature === 'applicant'
              ? 'Applicant Signature'
              : 'HOD / Admin Signature'
          }
          onSave={
            activeSignature === 'applicant'
              ? setApplicantSignature
              : setHodSignature
          }
          onClose={() => setActiveSignature(null)}
        />
      )}
    </main>
  )
}

// MAIN APP
export default function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <HMISForm />
    </GoogleOAuthProvider>
  )
}
