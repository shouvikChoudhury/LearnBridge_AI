import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen, Upload, Volume2, VolumeX, Mic, Send, Image as ImageIcon,
  Brain, Calculator, ClipboardList, Trash2, Headphones, Menu, X,
  CheckCircle2, AlertCircle, Loader2, FileText, Settings2, Sparkles
} from 'lucide-react'
import './style.css'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

async function api(path, options = {}) {
  const res = await fetch(`${API}${path}`, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.detail || `Request failed (${res.status})`)
  return data
}

function speak(text, rate = 0.92) {
  if (!('speechSynthesis' in window)) throw new Error('Speech synthesis is not supported in this browser.')
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  // The selected interface language is mirrored to <html lang> by App.
  utterance.lang = window.document.documentElement.lang || 'en-IN'
  utterance.rate = rate
  utterance.lang = window.document.documentElement.lang || 'en-IN'
  window.speechSynthesis.speak(utterance)
}

function App() {
  const [active, setActive] = useState('reader')
  const [document, setDocument] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [notice, setNotice] = useState({ type: '', text: '' })
  const [rate, setRate] = useState(0.92)
  const [language, setLanguage] = useState('English')
  const [question, setQuestion] = useState('')
  const [tutorMode, setTutorMode] = useState('explain')
  const [answer, setAnswer] = useState('')
  const [asking, setAsking] = useState(false)
  const [pages, setPages] = useState([])
  const [mathProblem, setMathProblem] = useState('')
  const [mathAnswer, setMathAnswer] = useState('')
  const [mathLoading, setMathLoading] = useState(false)
  const [quiz, setQuiz] = useState([])
  const [quizLoading, setQuizLoading] = useState(false)
  const [quizAnswers, setQuizAnswers] = useState({})
  const [quizResult, setQuizResult] = useState('')
  const [diagram, setDiagram] = useState(null)
  const [diagramDescription, setDiagramDescription] = useState('')
  const [visionLoading, setVisionLoading] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const fileRef = useRef(null)
  const imageRef = useRef(null)

  useEffect(() => {
    const speechLocale = { English: 'en-IN', Bengali: 'bn-IN', Hindi: 'hi-IN' }[language] || 'en-IN'
    window.document.documentElement.lang = speechLocale
    return () => window.speechSynthesis?.cancel()
  }, [language])

  function notify(type, text) {
    setNotice({ type, text })
    window.setTimeout(() => setNotice({ type: '', text: '' }), 6000)
  }

  async function uploadFile(file) {
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return notify('error', 'Please select a PDF file.')
    setUploading(true); setNotice({ type: '', text: '' })
    const form = new FormData(); form.append('file', file)
    try {
      const result = await api('/api/documents/upload', { method: 'POST', body: form })
      setDocument(result)
      const pageData = await api(`/api/documents/${result.document_id}/pages`)
      setPages(pageData.pages || [])
      setAnswer(''); setQuestion(''); setQuiz([]); setQuizAnswers({})
      notify('success', `Successfully processed ${result.filename}. ${result.readable_pages} readable pages found.`)
      setActive('reader')
    } catch (e) { notify('error', e.message) }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = '' }
  }

  async function askTutor(e) {
    e?.preventDefault()
    if (!document) return notify('error', 'Upload a textbook chapter first.')
    if (!question.trim()) return
    setAsking(true); setAnswer('')
    try {
      const result = await api('/api/tutor/ask', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          document_id: document.document_id,
          question,
          language,
          grade_level: 'school level',
          mode: tutorMode
        })
      })
      setAnswer(result.answer + `\n\nSource pages: ${result.sources.join(', ')}`)
    } catch (e) { notify('error', e.message) }
    finally { setAsking(false) }
  }

  function startVoiceInput(setter) {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition) return notify('error', 'Voice input is not available in this browser. You can type instead.')
    const recognition = new Recognition()
    recognition.lang = ({ English: 'en-IN', Bengali: 'bn-IN', Hindi: 'hi-IN' })[language] || 'en-IN'
    recognition.interimResults = false
    recognition.onresult = e => setter(e.results[0][0].transcript)
    recognition.onerror = () => notify('error', 'Voice input could not be captured. Please try again or type your question.')
    try { recognition.start() }
    catch { notify('error', 'The microphone could not be started. Check browser permissions or type instead.') }
  }

  async function generateQuiz() {
    if (!document) return notify('error', 'Upload a chapter before generating a quiz.')
    setQuizLoading(true); setQuiz([]); setQuizResult('')
    try {
      const result = await api('/api/tutor/quiz', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document_id: document.document_id, count: 5, language, difficulty: 'medium' })
      })
      setQuiz(result.questions); setQuizAnswers({})
    } catch (e) { notify('error', e.message) }
    finally { setQuizLoading(false) }
  }

  async function solveMath(e) {
    e.preventDefault()
    if (!mathProblem.trim()) return
    setMathLoading(true); setMathAnswer('')
    try {
      const result = await api('/api/tutor/math', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problem: mathProblem, language, level: 'school level' })
      })
      setMathAnswer(result.explanation)
    } catch (e) { notify('error', e.message) }
    finally { setMathLoading(false) }
  }

  async function describeImage(file) {
    if (!file) return
    if (!file.type.match(/^image\/(png|jpeg|webp)$/)) return notify('error', 'Choose a PNG, JPG or WebP image.')
    if (file.size > 8 * 1024 * 1024) return notify('error', 'Please choose an image under 8 MB.')
    const reader = new FileReader()
    reader.onload = async () => {
      setDiagram(reader.result); setDiagramDescription(''); setVisionLoading(true)
      try {
        const result = await api('/api/vision/describe', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image_data_url: reader.result,
            prompt: 'Explain this educational image clearly for a diverse learner. Describe visible text, layout, labels, arrows, relationships and the main concept. Use plain, age-appropriate language and avoid guessing when details are unclear.',
            language
          })
        })
        setDiagramDescription(result.description)
      } catch (e) { notify('error', e.message) }
      finally { setVisionLoading(false) }
    }
    reader.readAsDataURL(file)
  }

  async function deleteDocument() {
    if (!document || !window.confirm('Delete this document and its extracted text?')) return
    try {
      await api(`/api/documents/${document.document_id}`, { method: 'DELETE' })
      setDocument(null); setPages([]); setAnswer(''); setQuiz([])
      notify('success', 'Document deleted.')
    } catch (e) { notify('error', e.message) }
  }

  const nav = [
    { id: 'reader', label: 'Textbook reader', icon: BookOpen },
    { id: 'tutor', label: 'Ask about a chapter', icon: Brain },
    { id: 'diagram', label: 'Diagram explainer', icon: ImageIcon },
    { id: 'math', label: 'Math assistant', icon: Calculator },
    { id: 'quiz', label: 'Practice quiz', icon: ClipboardList }
  ]

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
      <div className="brand">
        <div className="brand-mark"><Headphones size={23} /></div>
        <div><strong>LearnBridge AI</strong><span>Learning without barriers</span></div>
        <button className="icon-btn mobile-close" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X /></button>
      </div>
      <div className="side-label">LEARNING TOOLS</div>
      <nav aria-label="Main navigation">
        {nav.map(item => <button key={item.id} className={`nav-item ${active === item.id ? 'active' : ''}`}
          onClick={() => { setActive(item.id); setMobileNav(false) }} aria-current={active === item.id ? 'page' : undefined}>
          <item.icon size={18} /><span>{item.label}</span>
        </button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="access-note"><Headphones size={16} /><span>Read, listen and practise in English, Bengali or Hindi.</span></div>
        <div className="profile"><div className="avatar">LB</div><div><strong>Learning space</strong><span>Prototype mode</span></div></div>
      </div>
    </aside>
    {mobileNav && <button className="scrim" aria-label="Close menu" onClick={() => setMobileNav(false)} />}
    <div className="main-column">
      <header className="topbar">
        <button className="icon-btn mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu /></button>
        <div><span className="top-kicker">LEARNBRIDGE · STUDY SPACE</span><strong>{nav.find(n => n.id === active)?.label}</strong></div>
        <label className="language-select">Language
          <select value={language} onChange={e => setLanguage(e.target.value)} aria-label="Response language">
            <option>English</option><option>Bengali</option><option>Hindi</option>
          </select>
        </label>
      </header>

      <main id="main-content" className="content">
        {notice.text && <div className={`notice ${notice.type}`} role="status"><span>{notice.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}</span>{notice.text}<button className="notice-close" aria-label="Dismiss message" onClick={() => setNotice({ type: '', text: '' })}>×</button></div>}

        <section className="welcome-row">
        <div><p className="eyebrow">A PLACE TO PICK UP WHERE YOU LEFT OFF</p><h1>Make room for the hard parts.</h1>
            <p className="welcome-copy">Open a chapter, hear it read aloud, or ask about a passage. Take it one page at a time.</p></div>
          <div className="welcome-art" aria-hidden="true"><div className="art-circle"><Headphones size={52} /></div><span className="art-dot one" /><span className="art-dot two" /></div>
        </section>

        <section className="workspace-grid">
          <div className="primary-panel">
            {active === 'reader' && <Reader document={document} pages={pages} uploading={uploading} fileRef={fileRef}
              uploadFile={uploadFile} rate={rate} setRate={setRate} notify={notify} />}
            {active === 'tutor' && <Tutor document={document} question={question} setQuestion={setQuestion} answer={answer}
              mode={tutorMode} setMode={setTutorMode} asking={asking} askTutor={askTutor}
              startVoiceInput={startVoiceInput} speak={speak} rate={rate} />}
            {active === 'diagram' && <Diagram diagram={diagram} diagramDescription={diagramDescription} loading={visionLoading}
              imageRef={imageRef} describeImage={describeImage} speak={speak} rate={rate} />}
            {active === 'math' && <MathPanel problem={mathProblem} setProblem={setMathProblem} answer={mathAnswer}
              loading={mathLoading} solve={solveMath} speak={speak} rate={rate} startVoiceInput={startVoiceInput} />}
            {active === 'quiz' && <Quiz document={document} quiz={quiz} answers={quizAnswers} setAnswers={setQuizAnswers}
              loading={quizLoading} generate={generateQuiz} result={quizResult} setResult={setQuizResult} speak={speak} rate={rate} />}
          </div>
          <aside className="right-panel">
            <div className="panel-card upload-card">
              <div className="panel-heading"><div className="small-icon blue"><FileText size={18} /></div><div><h3>Study material</h3><p>Your current chapter</p></div></div>
              {document ? <div className="doc-info">
                <div className="doc-file"><FileText size={18} /><span>{document.filename}</span></div>
                <div className="doc-stats"><span>{document.page_count} pages</span><span>{document.chunk_count} learning sections</span></div>
                <button className="text-danger" onClick={deleteDocument}><Trash2 size={14} /> Remove chapter</button>
              </div> : <div className="empty-doc"><BookOpen size={27} /><p>No chapter uploaded yet.</p><span>Upload a PDF to unlock your learning tools.</span></div>}
              <button className="btn btn-primary full" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="spin" size={17} /> : <Upload size={17} />} {uploading ? 'Processing…' : 'Upload textbook PDF'}
              </button>
            </div>
            <div className="panel-card settings-card">
              <div className="panel-heading"><div className="small-icon mint"><Settings2 size={18} /></div><div><h3>Listening settings</h3><p>Adjust spoken responses</p></div></div>
              <label className="range-label" htmlFor="speech-rate">Speech speed <strong>{rate.toFixed(2)}×</strong></label>
              <input id="speech-rate" type="range" min="0.65" max="1.25" step="0.05" value={rate} onChange={e => setRate(Number(e.target.value))} />
              <div className="range-ends"><span>Slower</span><span>Faster</span></div>
              <button className="btn btn-soft full" onClick={() => { try { speak('Hello. Welcome to LearnBridge AI. You can change the speech speed here.', rate) } catch (e) { notify('error', e.message) } }}><Volume2 size={16} /> Test audio</button>
            </div>
            <div className="privacy-note"><CheckCircle2 size={16} /><span>Prototype privacy: uploaded files are processed by the server. Avoid uploading personal student information.</span></div>
          </aside>
        </section>
        <footer className="footer">LearnBridge AI <span>·</span> Your learning, at your pace</footer>
      </main>
    </div>
  </div>
}

function Reader({ document, pages, uploading, fileRef, uploadFile, rate, setRate }) {
  const [pageIndex, setPageIndex] = useState(0)
  const current = pages[pageIndex]
  useEffect(() => { setPageIndex(0) }, [document?.document_id])
  return <div className="tool-content">
    <div className="tool-heading"><div className="tool-icon"><BookOpen /></div><div><h2>Accessible textbook reader</h2><p>Listen to your chapter, one page at a time.</p></div></div>
    {!document ? <div className="dropzone" onClick={() => fileRef.current?.click()} onKeyDown={e => e.key === 'Enter' && fileRef.current?.click()} role="button" tabIndex="0" aria-label="Choose a PDF textbook">
      <div className="upload-illustration"><Upload size={25} /></div><h3>{uploading ? 'Processing your chapter…' : 'Start with a chapter'}</h3>
      <p>Choose a PDF to read its extracted text, listen page by page, and explore study tools.</p>
      <span className="btn btn-primary">{uploading ? 'Please wait' : 'Choose PDF file'}</span><small>PDF only · maximum 20 MB</small>
    </div> : <>
      <div className="reader-toolbar"><span className="page-chip">Page {current?.page ?? pageIndex + 1} of {document.page_count}</span><div className="page-actions">
        <button className="btn btn-soft" disabled={pageIndex === 0} onClick={() => setPageIndex(x => x - 1)}>Previous</button>
        <button className="btn btn-soft" disabled={pageIndex >= pages.length - 1} onClick={() => setPageIndex(x => x + 1)}>Next</button>
      </div></div>
      <div className="reading-card"><div className="reading-label"><span><FileText size={15} /> EXTRACTED TEXT</span><span>Ready to listen</span></div>
        <div className="reading-text">{current?.text || 'No text extracted for this page.'}</div>
        <div className="audio-controls"><button className="btn btn-primary" onClick={() => speak(current?.text || '', rate)}><Volume2 size={16} /> Listen to this page</button>
          <button className="btn btn-soft" onClick={() => window.speechSynthesis?.cancel()}><VolumeX size={16} /> Stop</button></div>
      </div>
      <div className="reader-tip"><Sparkles size={17} /><span>Tip: Use the page controls to move through your chapter. The transcript is available for screen readers and review.</span></div>
    </>}
    <input ref={fileRef} type="file" accept="application/pdf" className="visually-hidden" onChange={e => uploadFile(e.target.files?.[0])} aria-label="Upload textbook PDF" />
  </div>
}

function Tutor({ document, question, setQuestion, answer, mode, setMode, asking, askTutor, startVoiceInput, speak, rate }) {
  return <div className="tool-content">
    <div className="tool-heading"><div className="tool-icon purple"><Brain /></div><div><h2>Ask about your chapter</h2><p>Get an explanation based on the material you uploaded.</p></div></div>
    {!document && <div className="inline-warning"><AlertCircle size={17} /> Upload a textbook chapter first to ask grounded questions.</div>}
    <div className="chat-welcome"><div className="bot-avatar"><BookOpen /></div><div><strong>Questions about this chapter</strong><p>Ask about a concept, a difficult word or a section you would like summarised.</p></div></div>
    <form className="question-form" onSubmit={askTutor}>
      <label htmlFor="tutor-question">What would you like to understand?</label>
      <textarea id="tutor-question" value={question} onChange={e => setQuestion(e.target.value)} placeholder="For example: Explain photosynthesis in simple steps…" />
      <label htmlFor="tutor-mode">How should I explain it?</label>
      <select id="tutor-mode" className="tutor-mode-select" value={mode} onChange={e => setMode(e.target.value)}>
        <option value="explain">Explain simply</option>
        <option value="summarize">Summarize in key points</option>
        <option value="steps">Walk me through it step by step</option>
      </select>
      <div className="form-actions"><button type="button" className="btn btn-soft" onClick={() => startVoiceInput(setQuestion)}><Mic size={16} /> Speak question</button>
        <button type="submit" className="btn btn-primary" disabled={asking || !document || !question.trim()}>{asking ? <Loader2 className="spin" size={16} /> : <Send size={16} />} Ask tutor</button></div>
    </form>
    {answer && <div className="answer-card"><div className="answer-head"><span><Sparkles size={16} /> TUTOR RESPONSE</span><button className="icon-btn" aria-label="Read answer aloud" onClick={() => speak(answer, rate)}><Volume2 size={18} /></button></div><p>{answer}</p></div>}
    {asking && <div className="loading-line"><Loader2 className="spin" /> Finding an explanation in your chapter…</div>}
  </div>
}

function Diagram({ diagram, diagramDescription, loading, imageRef, describeImage, speak, rate }) {
  return <div className="tool-content">
    <div className="tool-heading"><div className="tool-icon orange"><ImageIcon /></div><div><h2>Diagram explainer</h2><p>Turn visual learning material into a spoken description.</p></div></div>
    <div className="diagram-upload" onClick={() => imageRef.current?.click()} onKeyDown={e => e.key === 'Enter' && imageRef.current?.click()} role="button" tabIndex="0">
      {diagram ? <img src={diagram} alt="Uploaded educational diagram for AI description" /> : <><div className="upload-illustration"><ImageIcon size={25} /></div><strong>Choose a diagram or chart</strong><span>Upload a clear JPG, PNG or WebP image.</span><span className="btn btn-primary">Select image</span></>}
    </div>
    <input ref={imageRef} type="file" accept="image/*" className="visually-hidden" onChange={e => describeImage(e.target.files?.[0])} />
    {loading && <div className="loading-line"><Loader2 className="spin" /> Analysing the visual information…</div>}
    {diagramDescription && <div className="answer-card"><div className="answer-head"><span><Sparkles size={16} /> DIAGRAM DESCRIPTION</span><button className="icon-btn" aria-label="Read diagram description aloud" onClick={() => speak(diagramDescription, rate)}><Volume2 size={18} /></button></div><p>{diagramDescription}</p></div>}
    <div className="reader-tip"><AlertCircle size={17} /><span>AI descriptions can make mistakes. For important learning or assessment, verify labels and relationships with a teacher or accessible source.</span></div>
  </div>
}

function MathPanel({ problem, setProblem, answer, loading, solve, speak, rate, startVoiceInput }) {
  return <div className="tool-content">
    <div className="tool-heading"><div className="tool-icon green"><Calculator /></div><div><h2>Step-by-step maths assistant</h2><p>Hear formulas and calculations explained in a clear sequence.</p></div></div>
    <form className="question-form" onSubmit={solve}>
      <label htmlFor="math-problem">Enter a maths problem</label>
      <textarea id="math-problem" value={problem} onChange={e => setProblem(e.target.value)} placeholder="For example: Solve 2x + 5 = 15 and explain each step." />
      <div className="form-actions"><button type="button" className="btn btn-soft" onClick={() => startVoiceInput(setProblem)}><Mic size={16} /> Speak problem</button>
        <button className="btn btn-primary" disabled={loading || !problem.trim()}>{loading ? <Loader2 className="spin" size={16} /> : <Calculator size={16} />} Explain steps</button></div>
    </form>
    {loading && <div className="loading-line"><Loader2 className="spin" /> Working through the steps…</div>}
    {answer && <div className="answer-card"><div className="answer-head"><span><Calculator size={16} /> STEP-BY-STEP EXPLANATION</span><button className="icon-btn" aria-label="Read maths explanation aloud" onClick={() => speak(answer, rate)}><Volume2 size={18} /></button></div><p>{answer}</p></div>}
  </div>
}

function Quiz({ document, quiz, answers, setAnswers, loading, generate, result, setResult, speak, rate }) {
  function check() {
    if (quiz.some((_, index) => answers[index] === undefined)) {
      setResult('Please answer every question before checking your result.')
      return
    }
    let score = 0
    quiz.forEach((q, i) => { if (Number(answers[i]) === Number(q.correct_index)) score++ })
    setResult(`You answered ${score} out of ${quiz.length} correctly. Review the explanations below and try again.`)
  }
  return <div className="tool-content">
    <div className="tool-heading"><div className="tool-icon pink"><ClipboardList /></div><div><h2>Practice and remember</h2><p>Generate a short quiz from your uploaded chapter.</p></div></div>
    {!document && <div className="inline-warning"><AlertCircle size={17} /> Upload a textbook chapter before creating a quiz.</div>}
    <div className="quiz-intro"><div><strong>Ready to test your understanding?</strong><p>Questions are generated from your uploaded learning material.</p></div><button className="btn btn-primary" disabled={!document || loading} onClick={generate}>{loading ? <Loader2 className="spin" size={16} /> : <Sparkles size={16} />} Generate quiz</button></div>
    {loading && <div className="loading-line"><Loader2 className="spin" /> Creating questions from your chapter…</div>}
    {quiz.map((q, i) => <div className="quiz-question" key={i}><div className="question-number">QUESTION {i + 1}</div><h3>{q.question}</h3><button className="listen-question" onClick={() => speak(q.question + '. ' + q.options.map((o, j) => `Option ${j + 1}: ${o}`).join('. '), rate)}><Volume2 size={15} /> Listen to question</button>
      <div className="option-list">{q.options.map((o, j) => <label className={`option ${Number(answers[i]) === j ? 'selected' : ''}`} key={j}><input type="radio" name={`q-${i}`} value={j} checked={Number(answers[i]) === j} onChange={() => setAnswers(prev => ({ ...prev, [i]: j }))} /><span>{String.fromCharCode(65 + j)}.</span>{o}</label>)}</div>
      {result && <div className={`explanation ${Number(answers[i]) === Number(q.correct_index) ? 'right' : 'wrong'}`}><strong>{Number(answers[i]) === Number(q.correct_index) ? 'Correct!' : 'Review this answer'}</strong><p>{q.explanation}</p><small>Correct option: {q.options[q.correct_index]}</small></div>}
    </div>)}
    {quiz.length > 0 && <button className="btn btn-primary" onClick={check}>Check my answers</button>}
    {result && <div className="score-box"><CheckCircle2 /> {result}</div>}
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
