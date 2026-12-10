// Reto de decisión periódico en la isla: tarjeta en la columna de misiones (disponible o cuenta atrás)
// y ventana de dos cartas con la misma estética que el juego del inicio.
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import Icon from '../ui/Icon'
import { TwoCards, CardChart } from '../cards/CardGame'
import { QUIZ_EVERY, QUIZ_PTS, quizQuestion } from './questions'

const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
const EVERY_TXT = QUIZ_EVERY >= 60000 ? `${Math.round(QUIZ_EVERY / 60000)} min` : `${Math.round(QUIZ_EVERY / 1000)} s`

/** Hora actual que se refresca cada medio segundo mientras haya una cuenta atrás */
function useNow(active) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [active])
  return active ? now : Date.now()
}

/** Estado del reto: { ready, left, progress } */
export function useQuiz() {
  const quizAt = useStore((s) => s.quizAt)
  const now = useNow(quizAt > Date.now())
  const left = Math.max(0, quizAt - now)
  return { ready: left === 0, left, progress: 1 - left / QUIZ_EVERY }
}

// ---------------------------------------------------------------- tarjeta en la columna de misiones
export function QuizCard() {
  const { ready, left, progress } = useQuiz()
  const last = useStore((s) => s.quizLast)
  const n = useStore((s) => s.quizN), hits = useStore((s) => s.quizHits)
  const open = useStore((s) => s.openQuiz)
  return (
    <div className={`glass quiz-card ${ready ? 'ready' : ''}`}>
      <div className="qz-main">
        <div className="qz-head">
          <span className="mc-tag qz"><Icon name="cards" size={13} /> <span className="lbl">Reto de decisión</span><span className="lbl-s">Reto</span></span>
          {!ready && n > 0 && <span className={`qz-score ${last?.ok ? 'ok' : 'ko'}`} title={last?.ok ? `Último reto acertado: +${last.pts} pts` : 'Último reto fallado'}>{hits}/{n} aciertos</span>}
        </div>
        <span className="qz-txt">{ready ? '¡Nueva pregunta!' : <><span className="lbl">Siguiente pregunta en </span><span className="lbl-s">Siguiente en </span><b>{mmss(left)}</b></>}</span>
      </div>
      {ready
        ? <button className="btn primary sm qz-play" onClick={open} aria-label="Responder el reto" title={`Acierta y gana ${QUIZ_PTS} puntos`}><Icon name="play" size={14} /><span className="lbl">Responder</span></button>
        : <span className="qz-ring" style={{ '--p': progress }} title={`Una pregunta cada ${EVERY_TXT}`} />}
    </div>
  )
}

// ---------------------------------------------------------------- ventana de la pregunta
export function QuizModal() {
  const open = useStore((s) => s.quizOpen)
  return open ? <QuizRound /> : null
}

function QuizRound() {
  const close = useStore((s) => s.closeQuiz)
  const answer = useStore((s) => s.answerQuiz)
  const score = useStore((s) => s.score)
  // la pregunta se fija al abrir (al responder, quizN avanza y no debe cambiar la que se está viendo)
  const [{ q, flip }] = useState(() => ({ q: quizQuestion(useStore.getState().quizN), flip: Math.random() < 0.5 }))
  const [pick, setPick] = useState(null)
  const options = flip ? [['wrong', q.wrong], ['correct', q.correct]] : [['correct', q.correct], ['wrong', q.wrong]]
  const choose = (kind) => {
    if (pick) return
    setPick(kind)
    answer(kind === 'correct', QUIZ_PTS, QUIZ_EVERY)
  }
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  return (
    <div className="overlay quiz-overlay">
      <div className="game">
        <header className="game-head">
          <div className="eyebrow"><Icon name="cards" size={15} /> Reto de decisión · una pregunta cada {EVERY_TXT}</div>
          <div className="stats">
            <span className="pill"><Icon name="trophy" size={14} /> {score}</span>
            {!pick && <button className="btn ghost sm" onClick={close}>Más tarde</button>}
          </div>
        </header>
        <div className="q">
          <div className="qicon"><Icon name={q.icon} size={22} /></div>
          <div>
            <div className="eyebrow">{q.title} · +{QUIZ_PTS} pts si aciertas</div>
            <h2>{q.question}</h2>
          </div>
        </div>
        <TwoCards icon={q.icon} options={options} pick={pick} choose={choose} labels={['Acertada', 'Descartada']} />
        {pick && (
          <div className={`feedback ${pick}`}>
            <div className="fb-head">
              <b>{pick === 'correct' ? `¡Buena decisión! +${QUIZ_PTS} puntos` : 'No era esa. Los datos dicen otra cosa.'}</b>
              <button className="btn primary" onClick={close}>Volver a la isla <Icon name="arrow" size={16} /></button>
            </div>
            <div className={`fb-body ${q.chart ? '' : 'solo'}`}>
              <p>{q.insight}<span className="qz-next"><Icon name="clock" size={13} /> Siguiente reto en {EVERY_TXT}.</span></p>
              {q.chart && <div className="fb-chart"><CardChart kind={q.chart} /></div>}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
