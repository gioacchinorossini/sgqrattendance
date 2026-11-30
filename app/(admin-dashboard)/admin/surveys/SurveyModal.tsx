'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { AdminDialog } from '@/admin-ui/dialog';
import { dateText, label } from '@/lib/client';
import type { SurveyRow } from '@/lib/data/surveys';
import { addSurvey, readSurvey, readSurveyResponses, readSurveyStats, type SurveyDraft } from './actions';

type Question = SurveyDraft['questions'][number] & { key: number };
const questionTypes = { single_choice: 'Single choice', multiple_choice: 'Multiple choice', text: 'Text' };

function emptyQuestion(key: number): Question {
  return { key, text: '', type: 'single_choice', options: ['', ''] };
}

export function SurveyModal({ events, selection, onClose, onSaved }: {
  events: { id: string; title: string }[]; selection: string; onClose: () => void; onSaved: (row: SurveyRow) => void;
}) {
  const [questions, setQuestions] = useState([emptyQuestion(0)]);
  const nextQuestion = useRef(1);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function update(key: number, fields: Partial<Question>) {
    setQuestions(rows => rows.map(row => row.key === key ? { ...row, ...fields } : row));
  }

  return <AdminDialog title="Create Survey" wide onClose={onClose} footer={<>
    <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
    <button type="submit" form="createSurveyForm" className="btn btn-primary" disabled={pending}>
      {pending ? 'Saving…' : 'Create Survey'}
    </button>
  </>}>
    <form id="createSurveyForm" className="cabecs-form-stack" onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const draft = { event_id: String(form.get('event_id')), title: String(form.get('title')), description: String(form.get('description')),
        questions: questions.map(({ text, type, options }) => ({ text, type, options })) };
      startTransition(async () => {
        try {
          const result = await addSurvey(draft);
          if (result.survey) onSaved(result.survey);
          else setError(result.error);
        } catch { setError('Unable to create the survey. Try again.'); }
      });
    }}>
      <div className="cabecs-form-grid">
        <label className="form-label">Event<select className="form-select" name="event_id" required defaultValue={selection}>
          {events.map(event => <option value={event.id} key={event.id}>{event.title}</option>)}
        </select></label>
        <label className="form-label">Title *<input className="form-control" name="title" maxLength={200} required /></label>
        <label className="form-label cabecs-form-wide">Description<textarea className="form-control" name="description" rows={2} /></label>
      </div>
      {questions.map((question, index) => <fieldset className="cabecs-form-section" key={question.key}>
        <legend>Question {index + 1}</legend>
        <div className="cabecs-form-grid">
          <label className="form-label">Question *<input className="form-control" value={question.text} maxLength={2000} required
            onChange={event => update(question.key, { text: event.target.value })} /></label>
          <label className="form-label">Answer type<select className="form-select" value={question.type}
            onChange={event => update(question.key, { type: event.target.value })}>
            {Object.entries(questionTypes).map(([value, title]) => <option value={value} key={value}>{title}</option>)}
          </select></label>
          {question.type !== 'text' && <div className="cabecs-survey-options cabecs-form-wide">
            {question.options.map((option, optionIndex) => <label className="form-label" key={optionIndex}>Option {optionIndex + 1}
              <input className="form-control" required maxLength={255} value={option} onChange={event => update(question.key, {
                options: question.options.map((value, index) => index === optionIndex ? event.target.value : value),
              })} />
            </label>)}
            <button type="button" className="btn btn-outline-secondary btn-sm" disabled={question.options.length >= 100}
              onClick={() => update(question.key, { options: [...question.options, ''] })}>Add option</button>
            {question.options.length > 2 && <button type="button" className="btn btn-outline-secondary btn-sm"
              onClick={() => update(question.key, { options: question.options.slice(0, -1) })}>Remove last option</button>}
          </div>}
        </div>
        {questions.length > 1 && <button type="button" className="btn btn-outline-danger btn-sm mt-2"
          onClick={() => setQuestions(rows => rows.filter(row => row.key !== question.key))}>Remove question</button>}
      </fieldset>)}
      <div><button type="button" className="btn btn-outline-secondary" disabled={questions.length >= 100}
        onClick={() => { const question = emptyQuestion(nextQuestion.current++); setQuestions(rows => [...rows, question]); }}>Add question</button></div>
      {error && <p role="alert" className="alert alert-danger mb-0">{error}</p>}
    </form>
  </AdminDialog>;
}

type SurveyTabs = 'questions' | 'statistics' | 'responses';
type Details = Awaited<ReturnType<typeof readSurvey>>;
type Statistics = Awaited<ReturnType<typeof readSurveyStats>>;
type Responses = Awaited<ReturnType<typeof readSurveyResponses>>;

export function SurveyDetails({ row, onClose }: { row: SurveyRow; onClose: () => void }) {
  const [tab, setTab] = useState<SurveyTabs>('questions');
  const [details, setDetails] = useState<Details>();
  const [stats, setStats] = useState<Statistics>();
  const [responses, setResponses] = useState<Responses>();
  const [failed, setFailed] = useState<SurveyTabs>();

  useEffect(() => {
    let active = true;
    const fail = () => { if (active) setFailed(tab); };
    if (tab === 'questions' && !details) void readSurvey(row.id).then(result => { if (active) setDetails(result); }).catch(fail);
    if (tab === 'statistics' && !stats) void readSurveyStats(row.id).then(result => { if (active) setStats(result); }).catch(fail);
    if (tab === 'responses' && !responses) void readSurveyResponses(row.id).then(result => { if (active) setResponses(result); }).catch(fail);
    return () => { active = false; };
  }, [tab, row.id, details, stats, responses]);

  const data = { questions: details, statistics: stats, responses }[tab];
  return <AdminDialog title={row.title} wide onClose={onClose}>
    {row.description && <p>{row.description}</p>}
    <div className="d-flex gap-2 flex-wrap mb-3" aria-label="Survey information">
      {(['questions', 'statistics', 'responses'] as const).map(value => <button className={`btn btn-${value === tab ? 'primary' : 'outline-secondary'}`}
        type="button" key={value} aria-pressed={value === tab} onClick={() => { if (value !== tab) { setFailed(undefined); setTab(value); } }}>{label(value)}</button>)}
    </div>
    {!data && (failed === tab ? <p role="alert">Unable to load survey {tab}.</p> : <p role="status">Loading survey {tab}…</p>)}
    {tab === 'questions' && details && <ol className="mb-0">{details.survey.questions.map(question => <li key={question.id} className="mb-2">
      <strong>{question.question_text}</strong> <small className="text-muted">{questionTypes[question.question_type]}</small>
      {!!question.options.length && <ul>{question.options.map(option => <li key={option.id}>{option.option_text}</li>)}</ul>}
    </li>)}</ol>}
    {tab === 'statistics' && stats && <>
      <p>Total submissions <strong>{stats.total_submissions}</strong></p>
      {stats.questions.map(question => <div key={question.id} className="mb-3">
        <strong>{question.text}</strong>
        {'options' in question ? question.options.map(option => <div className="mt-1" key={option.id}>
          <div className="d-flex justify-content-between gap-2"><span>{option.text}</span><span>{option.count}</span></div>
          <div className="progress" style={{ height: 6 }} aria-hidden="true"><div className="progress-bar"
            style={{ width: `${stats.total_submissions ? option.count / stats.total_submissions * 100 : 0}%` }} /></div>
        </div>) : <p className="text-muted mb-0">{question.text_answer_count} text answers</p>}
      </div>)}
    </>}
    {tab === 'responses' && responses && <>
      {!responses.responses.length && <p className="text-muted">No responses</p>}
      {responses.responses.map(response => <div className="border rounded p-2 mb-2" key={response.id}>
        <p className="small text-muted mb-1">User {response.user_id} · {dateText(response.submitted_at)}</p>
        {response.answers.map((answer, index) => <p className="small mb-0" key={index}>Question {answer.question_id} · {answer.option_text || answer.answer_text || '—'}</p>)}
      </div>)}
    </>}
  </AdminDialog>;
}
