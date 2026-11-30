'use client';

import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api, dateText, downloadCsv } from '../lib/client';
import { Dialog, Feedback, Field, Notice, ResourceState, Status, formValues, useAction, useResource } from './common';

export function StudentCard({ user, event, close }: {
  user: { id: string; name: string; studentId: string; course?: string; yearLevel?: string };
  event?: { id: string; title: string; start_time: string };
  close?: () => void;
}) {
  const payload = event ? { eventId: event.id, studentId: user.id } : { studentId: user.studentId || user.id };
  const value = typeof window === 'undefined'
    ? Buffer.from(JSON.stringify(payload), 'utf8').toString('base64')
    : btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(payload))));
  const content = <div className="qr-card">
    <QRCodeSVG value={value} size={236} marginSize={4} title={'Attendance QR code for ' + user.name} />
    <div><h2>{user.name}</h2><p>{[user.studentId, user.course, user.yearLevel].filter(Boolean).join(' · ')}</p></div>
    {event ? <p>{dateText(event.start_time)}</p> : <p>Use this QR code at any eligible event.</p>}
  </div>;
  return close ? <Dialog title={event.title} onClose={close}>{content}</Dialog> : <section className="card">{content}</section>;
}

export function Surveys({ event, admin, close }) {
  const [view, setView] = useState(null);
  const surveys = useResource('surveys/list_by_event', { event_id: event.id });
  const back = () => setView(null);
  const changed = () => { surveys.reload(); back(); };

  return <Dialog title={event.title} onClose={close}>
    {view && <button className="secondary section-actions" onClick={back}>Back to surveys</button>}
    {!view && <div className="stack">
      <div className="event-detail"><p>{dateText(event.start_time)} – {dateText(event.end_time)}</p>
        {event.location && <p>{event.location}</p>}{event.description && <p>{event.description}</p>}</div>
      <div className="button-row spread"><h3>Surveys</h3>
        {admin && <button className="primary" onClick={() => setView({ mode: 'create' })}>Create survey</button>}</div>
      <ResourceState resource={surveys} />
      {surveys.data && !surveys.data.surveys.length && <p className="empty">No surveys for this event.</p>}
      {surveys.data?.surveys.map(survey => <div key={survey.id} className="survey-row">
        <div><strong>{survey.title}</strong>{survey.description && <p>{survey.description}</p>}</div>
        <div className="button-row">
          {admin ? <>
            <Status value={survey.is_active ? 'Active' : 'Inactive'} />
            <button className="secondary" onClick={() => setView({ mode: 'edit', survey })}>Edit</button>
            <button className="secondary" onClick={() => setView({ mode: 'results', survey })}>Results</button>
          </> : survey.has_submitted ? <Status value="Submitted" /> :
            <button className="primary" onClick={() => setView({ mode: 'take', survey })}>Take survey</button>}
        </div>
      </div>)}
    </div>}
    {view?.mode === 'create' && <SurveyEditor event={event} done={changed} />}
    {view?.mode === 'edit' && <SurveyEditor event={event} survey={view.survey} done={changed} />}
    {view?.mode === 'results' && <SurveyResults survey={view.survey} />}
    {view?.mode === 'take' && <TakeSurvey id={view.survey.id} done={changed} />}
  </Dialog>;
}

function SurveyEditor({ event, survey = undefined, done }) {
  const action = useAction();
  const [questions, setQuestions] = useState([{ id: 0, type: 'single_choice' }]);
  const [sequence, setSequence] = useState(1);
  async function save(submission) {
    const values = formValues(submission);
    const result = await action.run(async () => {
      if (survey) return api('surveys/update', {
        id: survey.id, title: values.title, description: values.description, is_active: Boolean(values.is_active),
      });
      const fields = questions.map(({ id, type }) => ({
        type, text: values['text_' + id].trim(),
        options: type === 'text' ? [] : values['options_' + id].split('\n').map(option => option.trim()).filter(Boolean),
      }));
      if (!fields.length || fields.some(question => !question.text ||
        (question.type !== 'text' && new Set(question.options).size < 2))) {
        throw new Error('Add a question and at least two distinct options for each choice question.');
      }
      return api('surveys/create', { event_id: event.id, title: values.title, description: values.description, questions: fields });
    });
    if (result) done();
  }
  async function remove() {
    if (!window.confirm('Delete this survey and all its responses?')) return;
    if (await action.run(() => api('surveys/delete', { id: survey.id }))) done();
  }
  return <form className="stack" onSubmit={save}>
    <h3>{survey ? 'Edit survey' : 'Create survey'}</h3>
    <Field label="Survey title" name="title" defaultValue={survey?.title} maxLength={200} required />
    <Field label="Description" name="description" type="textarea" defaultValue={survey?.description} />
    {survey ? <label className="check"><input type="checkbox" name="is_active" defaultChecked={survey.is_active} /> Accept responses</label> :
      <>
        {questions.map((question, index) => <fieldset className="stack question" key={question.id}>
          <legend>Question {index + 1}</legend>
          <Field label="Question" name={'text_' + question.id} required />
          <Field label="Answer type" options={['single_choice', 'multiple_choice', 'text']} value={question.type}
            onChange={event => setQuestions(questions.map(item => item.id === question.id ? { ...item, type: event.target.value } : item))} />
          {question.type !== 'text' && <Field label="Options, one per line" name={'options_' + question.id} type="textarea" required />}
          <button type="button" className="secondary" disabled={questions.length === 1}
            onClick={() => setQuestions(questions.filter(item => item.id !== question.id))}>Remove question</button>
        </fieldset>)}
        <button className="secondary" type="button" onClick={() => {
          setQuestions([...questions, { id: sequence, type: 'single_choice' }]);
          setSequence(sequence + 1);
        }}>Add question</button>
      </>}
    <Feedback action={action} />
    <div className="button-row spread">
      {survey && <button className="danger" type="button" disabled={action.busy} onClick={remove}>Delete survey</button>}
      <button className="primary" disabled={action.busy}>{survey ? 'Save changes' : 'Create survey'}</button>
    </div>
  </form>;
}

function TakeSurvey({ id, done }) {
  const resource = useResource('surveys/details', { survey_id: id });
  const survey = resource.data?.survey;
  const action = useAction();
  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const answers = survey.questions.map(question => question.question_type === 'text'
      ? { question_id: question.id, answer_text: values.get(question.id) }
      : { question_id: question.id, option_ids: values.getAll(question.id) });
    if (await action.run(() => api('surveys/submit', { survey_id: id, answers }))) done();
  }
  if (!survey) return <ResourceState resource={resource} />;
  if (survey.has_submitted) return <Notice>You already submitted this survey.</Notice>;
  if (!survey.questions.length) return <p className="empty">This survey has no questions.</p>;

  return <form onSubmit={submit} className="stack">
    <h3>{survey.title}</h3>
    {survey.description && <p>{survey.description}</p>}
    {survey.questions.map(question => question.question_type === 'text' ?
      <Field key={question.id} label={question.question_text} name={question.id} type="textarea" required /> :
      <fieldset className="question stack" key={question.id}>
        <legend>{question.question_text}</legend>
        {question.options.map(option => <label className="check" key={option.id}>
          <input name={question.id} value={option.id} type={question.question_type === 'multiple_choice' ? 'checkbox' : 'radio'}
            required={question.question_type === 'single_choice'} />
          {option.option_text}
        </label>)}
      </fieldset>)}
    <Feedback action={action} />
    <button className="primary" disabled={action.busy}>Submit survey</button>
  </form>;
}

function SurveyResults({ survey }) {
  const stats = useResource('surveys/stats', { survey_id: survey.id });
  const responses = useResource('surveys/responses', { survey_id: survey.id });
  const questions = stats.data?.questions ?? [];
  const rows = responses.data?.responses ?? [];
  return <div className="stack">
    <h3>{survey.title}</h3>
    <ResourceState resource={stats} /><ResourceState resource={responses} />
    {stats.data && <strong>{stats.data.total_submissions} submissions</strong>}
    {questions.map(question => <div className="question" key={question.id}>
      <h4>{question.text}</h4>
      {question.type === 'text' ? <p>{question.text_answer_count} written answers</p> :
        <ul>{question.options.map(option => <li key={option.id}>{option.text} · {option.count}</li>)}</ul>}
    </div>)}
    {rows.length > 0 && <>
      <button className="secondary" onClick={() => downloadCsv('survey-' + survey.id,
        ['User ID', 'Submitted', 'Question', 'Answer'], rows.flatMap(row => row.answers.map(answer => [
          row.user_id, row.submitted_at, questions.find(question => question.id === answer.question_id)?.text ?? answer.question_id,
          answer.option_text ?? answer.answer_text,
        ])))}>Export responses</button>
      {rows.map(row => <details className="question" key={row.id}>
        <summary>User {row.user_id} · {dateText(row.submitted_at)}</summary>
        <ul>{row.answers.map((answer, index) => <li key={index}>
          <strong>{questions.find(question => question.id === answer.question_id)?.text ?? answer.question_id}</strong>{' '}
          {answer.option_text ?? answer.answer_text}
        </li>)}</ul>
      </details>)}
    </>}
  </div>;
}
