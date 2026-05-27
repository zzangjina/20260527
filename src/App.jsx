import { useState, useEffect, useRef } from 'react'

const GEMINI_MODEL = 'gemini-2.5-flash-preview-05-20'
const STORAGE_KEY = 'gemini_api_key'

// ─── 아이콘 컴포넌트 ───────────────────────────────────────────────
const Icon = ({ path, className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={path} />
  </svg>
)

const ICONS = {
  doc: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  settings: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
  bolt: 'M13 10V3L4 14h7v7l9-11h-7z',
  copy: 'M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z',
  download: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4',
  eye: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z',
  eyeOff: 'M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21',
  trash: 'M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16',
  check: 'M5 13l4 4L19 7',
  info: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  upload: 'M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12',
}

// ─── 메인 앱 ──────────────────────────────────────────────────────
export default function App() {
  const [apiKey, setApiKey] = useState('')
  const [showApiKey, setShowApiKey] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [template, setTemplate] = useState('')
  const [requirements, setRequirements] = useState('')
  const [output, setOutput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const outputRef = useRef(null)
  const abortRef = useRef(null)

  // 저장된 API 키 불러오기
  useEffect(() => {
    const savedKey = localStorage.getItem(STORAGE_KEY) || ''
    if (savedKey) setApiKey(savedKey)
    else setShowSettings(true) // 처음 방문 시 설정 자동 열기
  }, [])

  // 출력 영역 자동 스크롤
  useEffect(() => {
    if (outputRef.current && isStreaming) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight
    }
  }, [output, isStreaming])

  const saveApiKey = (key) => {
    setApiKey(key)
    localStorage.setItem(STORAGE_KEY, key)
  }

  // ─── Gemini 스트리밍 API 호출 ──────────────────────────────────
  const generateProposal = async () => {
    if (!apiKey.trim()) {
      setError('Gemini API 키를 입력해주세요.')
      setShowSettings(true)
      return
    }
    if (!template.trim()) {
      setError('참고할 제안서 양식을 입력해주세요.')
      return
    }
    if (!requirements.trim()) {
      setError('새 제안서의 요구사항을 입력해주세요.')
      return
    }

    setIsLoading(true)
    setIsStreaming(true)
    setError('')
    setOutput('')

    const prompt = `당신은 10년 경력의 전문 제안서 작성 컨설턴트입니다.

아래는 참고할 기존 제안서 양식입니다:
═══════════════════════════════════════════════
${template}
═══════════════════════════════════════════════

위 양식을 기반으로, 다음 새 제안서 요구사항에 맞춰 완성된 제안서를 작성해주세요:
═══════════════════════════════════════════════
${requirements}
═══════════════════════════════════════════════

작성 지침:
1. 원본 양식의 구조·섹션 순서·형식을 그대로 유지하세요.
2. 각 섹션의 내용은 새로운 요구사항에 맞게 완전히 새로 작성하세요.
3. 전문적이고 설득력 있는 비즈니스 문체를 사용하세요.
4. 수치, 일정, 예산 등은 요구사항에 명시된 내용을 반영하세요.
5. 원본 양식에 있는 모든 섹션과 항목을 빠짐없이 포함하세요.
6. 양식의 언어(한국어/영어)에 맞춰 작성하세요.

완성된 제안서를 바로 아래에 작성하세요:`

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:streamGenerateContent?key=${apiKey.trim()}&alt=sse`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 16384,
            },
          }),
        }
      )

      if (!response.ok) {
        const errText = await response.text()
        let errMsg = `API 오류 (${response.status})`
        try {
          const errJson = JSON.parse(errText)
          errMsg = errJson.error?.message || errMsg
        } catch {}
        throw new Error(errMsg)
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (!data || data === '[DONE]') continue
          try {
            const json = JSON.parse(data)
            const text = json.candidates?.[0]?.content?.parts?.[0]?.text
            if (text) setOutput((prev) => prev + text)
          } catch {
            // JSON 파싱 실패 시 무시
          }
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        setOutput((prev) => prev + '\n\n[생성이 중단되었습니다]')
      } else {
        setError(`오류 발생: ${err.message}`)
      }
    } finally {
      setIsLoading(false)
      setIsStreaming(false)
      abortRef.current = null
    }
  }

  const stopGeneration = () => {
    abortRef.current?.abort()
  }

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(output)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // fallback
      const el = document.createElement('textarea')
      el.value = output
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const downloadAsText = () => {
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `제안서_${new Date().toLocaleDateString('ko-KR').replace(/\. /g, '-').replace('.', '')}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const clearAll = () => {
    setTemplate('')
    setRequirements('')
    setOutput('')
    setError('')
  }

  // 파일 업로드 처리
  const handleFileUpload = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => setTemplate(ev.target.result)
    reader.readAsText(file, 'utf-8')
    e.target.value = ''
  }

  const apiKeyIsSet = apiKey.trim().length > 0

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex flex-col">

      {/* ── 헤더 ── */}
      <header className="bg-white/80 backdrop-blur-sm border-b border-gray-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          {/* 로고 */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-md">
              <Icon path={ICONS.doc} className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900 leading-tight">AI 제안서 생성기</h1>
              <p className="text-xs text-gray-400 leading-tight hidden sm:block">Powered by Google Gemini</p>
            </div>
          </div>

          {/* API 설정 버튼 */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg border transition-all ${
              showSettings
                ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                : 'border-gray-200 text-gray-600 hover:border-indigo-300 hover:text-indigo-600'
            }`}
          >
            <Icon path={ICONS.settings} className="w-4 h-4" />
            <span className="hidden sm:inline">API 설정</span>
            <span
              className={`w-2 h-2 rounded-full ${
                apiKeyIsSet ? 'bg-green-400' : 'bg-amber-400'
              }`}
            />
          </button>
        </div>
      </header>

      {/* ── API 키 설정 패널 ── */}
      {showSettings && (
        <div className="bg-white border-b border-gray-200 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
            <div className="max-w-2xl">
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Gemini API 키{' '}
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-500 font-normal hover:underline"
                >
                  (Google AI Studio에서 무료 발급 →)
                </a>
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => saveApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <Icon path={showApiKey ? ICONS.eyeOff : ICONS.eye} className="w-4 h-4" />
                  </button>
                </div>
                <button
                  onClick={() => setShowSettings(false)}
                  disabled={!apiKeyIsSet}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  저장
                </button>
              </div>
              <div className="flex items-start gap-1.5 mt-2">
                <Icon path={ICONS.info} className="w-3.5 h-3.5 text-gray-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-gray-500">
                  API 키는 브라우저 로컬 스토리지에만 저장되며, 외부 서버로 전송되지 않습니다.
                  Gemini API 요청은 구글 서버에 직접 연결됩니다.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 메인 콘텐츠 ── */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6">
        <div className="grid lg:grid-cols-2 gap-6 h-full">

          {/* ── 왼쪽: 입력 패널 ── */}
          <div className="flex flex-col gap-4">

            {/* 제안서 양식 입력 */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">
                    1
                  </span>
                  참고할 제안서 양식
                </h2>
                <div className="flex items-center gap-2">
                  {/* 파일 업로드 */}
                  <label className="cursor-pointer flex items-center gap-1 text-xs text-gray-500 hover:text-indigo-600 border border-gray-200 rounded-lg px-2 py-1.5 hover:border-indigo-300 transition-colors">
                    <Icon path={ICONS.upload} className="w-3.5 h-3.5" />
                    <span>파일</span>
                    <input
                      type="file"
                      accept=".txt,.md,.doc,.docx"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {template && (
                    <button
                      onClick={() => setTemplate('')}
                      className="text-xs text-gray-400 hover:text-red-500 transition-colors"
                    >
                      <Icon path={ICONS.trash} className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <textarea
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                placeholder={`기존 제안서 양식을 여기에 붙여넣거나 파일을 업로드하세요.\n\n예시:\n[제안서 제목]\n제안일: \n제안사: \n\n1. 제안 배경\n   ...\n\n2. 제안 내용\n   ...\n\n3. 예산 및 일정\n   ...\n\n4. 기대 효과\n   ...`}
                className="w-full h-56 border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent font-mono text-gray-700 placeholder-gray-300 leading-relaxed"
              />
              <p className="text-xs text-gray-400 text-right">{template.length.toLocaleString()} 자</p>
            </div>

            {/* 요구사항 입력 */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center">
                  2
                </span>
                새 제안서 요구사항
              </h2>
              <textarea
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                placeholder={`새로 만들 제안서의 내용을 자유롭게 설명해주세요.\n\n예시:\n- 클라이언트: ABC 전자\n- 프로젝트: 사내 ERP 시스템 구축\n- 예산: 2억원\n- 기간: 2026년 7월 ~ 12월 (6개월)\n- 주요 요구사항:\n  · 인사/급여 모듈\n  · 재고 관리 모듈\n  · 실시간 대시보드`}
                className="w-full h-44 border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent text-gray-700 placeholder-gray-300 leading-relaxed"
              />
            </div>

            {/* 오류 메시지 */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 flex items-start gap-2">
                <span className="text-red-400 flex-shrink-0 mt-0.5">⚠</span>
                <span>{error}</span>
              </div>
            )}

            {/* 버튼 영역 */}
            <div className="flex gap-3">
              <button
                onClick={isLoading ? stopGeneration : generateProposal}
                className={`flex-1 py-3 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-md ${
                  isLoading
                    ? 'bg-red-500 hover:bg-red-600 text-white'
                    : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white'
                }`}
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    생성 중단하기
                  </>
                ) : (
                  <>
                    <Icon path={ICONS.bolt} className="w-4 h-4" />
                    제안서 생성하기
                  </>
                )}
              </button>
              {(template || requirements || output) && !isLoading && (
                <button
                  onClick={clearAll}
                  className="px-4 py-3 rounded-xl border border-gray-200 text-gray-500 hover:border-red-300 hover:text-red-500 transition-colors text-sm"
                >
                  전체 초기화
                </button>
              )}
            </div>
          </div>

          {/* ── 오른쪽: 출력 패널 ── */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col min-h-[400px] lg:min-h-0">
            <div className="flex items-center justify-between mb-3 flex-shrink-0">
              <h2 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-green-100 text-green-700 text-xs font-bold flex items-center justify-center">
                  3
                </span>
                생성된 제안서
                {isStreaming && (
                  <span className="flex items-center gap-1 text-xs text-indigo-600 font-normal">
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" />
                    생성 중...
                  </span>
                )}
              </h2>
              {output && (
                <div className="flex gap-2">
                  <button
                    onClick={copyToClipboard}
                    className={`flex items-center gap-1.5 text-xs border rounded-lg px-3 py-1.5 transition-all ${
                      copied
                        ? 'bg-green-50 border-green-300 text-green-700'
                        : 'border-gray-200 text-gray-600 hover:border-indigo-300 hover:text-indigo-600'
                    }`}
                  >
                    <Icon path={copied ? ICONS.check : ICONS.copy} className="w-3.5 h-3.5" />
                    {copied ? '복사됨' : '복사'}
                  </button>
                  <button
                    onClick={downloadAsText}
                    className="flex items-center gap-1.5 text-xs border border-gray-200 text-gray-600 hover:border-indigo-300 hover:text-indigo-600 rounded-lg px-3 py-1.5 transition-colors"
                  >
                    <Icon path={ICONS.download} className="w-3.5 h-3.5" />
                    다운로드
                  </button>
                </div>
              )}
            </div>

            {output ? (
              <div
                ref={outputRef}
                className="flex-1 overflow-y-auto scrollbar-thin rounded-xl bg-gray-50 p-4 border border-gray-100"
              >
                <pre className="whitespace-pre-wrap text-sm text-gray-800 font-sans leading-7 break-words">
                  {output}
                </pre>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center rounded-xl border-2 border-dashed border-gray-200">
                <div className="text-center px-6">
                  <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-2xl flex items-center justify-center">
                    <Icon path={ICONS.doc} className="w-8 h-8 text-gray-300" />
                  </div>
                  <p className="text-sm text-gray-400 leading-relaxed">
                    왼쪽에서 제안서 양식과<br />
                    요구사항을 입력한 후<br />
                    <span className="font-medium text-indigo-400">제안서 생성하기</span>를 클릭하세요
                  </p>
                </div>
              </div>
            )}

            {/* 글자 수 */}
            {output && (
              <p className="text-xs text-gray-400 text-right mt-2 flex-shrink-0">
                {output.length.toLocaleString()} 자 생성됨
              </p>
            )}
          </div>
        </div>
      </main>

      {/* ── 푸터 ── */}
      <footer className="text-center py-3 text-xs text-gray-400 border-t border-gray-100 bg-white/50">
        AI 제안서 생성기 · Google Gemini API 사용 · API 키는 브라우저에만 저장됩니다
      </footer>
    </div>
  )
}
