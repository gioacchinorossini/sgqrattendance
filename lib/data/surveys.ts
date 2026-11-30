import { query, transaction, type DbQuery } from '../db.mts';
import { requireVisibleEvent } from './events';
import { choice, fail, found, id, now, text } from './shared';

const types = ['single_choice', 'multiple_choice', 'text'];

export type SurveyRow = {
  id: string; event_id: string; title: string; description: string | null; is_active: boolean;
  created_by: string | null; created_at: string; updated_at: string | null; has_submitted?: boolean;
};

async function surveyById(run: DbQuery, surveyId: string, user, submitting = false) {
  const survey = found(await run<SurveyRow>(
    'select s.*, exists (select 1 from attendance_app.survey_responses where survey_id=s.id and user_id=$2) as has_submitted ' +
    'from attendance_app.surveys s where s.id=$1' + (submitting ? ' for share' : ''), [surveyId, user.id],
  ), 'Survey not found.');
  if ((submitting || user.role !== 'admin') && !survey.is_active) fail(404, 'Survey not found.');
  await requireVisibleEvent(survey.event_id, user, run);
  return survey;
}

async function questionsBySurvey(run: DbQuery, surveyId: string) {
  const { rows: questions } = await run<{ id: string; survey_id: string; question_text: string; question_type: string; sort_order: number }>(
    'select * from attendance_app.survey_questions where survey_id=$1 order by sort_order,id', [surveyId],
  );
  const { rows: options } = await run<{ id: string; question_id: string; option_text: string; sort_order: number }>('select o.* from attendance_app.survey_options o ' +
    'join attendance_app.survey_questions q on q.id=o.question_id where q.survey_id=$1 order by o.sort_order,o.id', [surveyId]);
  const byQuestion = Map.groupBy(options, option => option.question_id);
  return questions.map(question => ({ ...question, options: byQuestion.get(question.id) ?? [] }));
}

export async function listSurveys(params, user) {
  const eventId = id(params.get('event_id'), 'event ID');
  await requireVisibleEvent(eventId, user);
  const { rows } = await query<SurveyRow>(
    'select s.*, exists (select 1 from attendance_app.survey_responses where survey_id=s.id and user_id=$2) as has_submitted ' +
    'from attendance_app.surveys s where event_id=$1 and ($3::boolean or is_active) order by created_at desc,id desc',
    [eventId, user.id, user.role === 'admin'],
  );
  return { surveys: rows };
}

export async function surveyDetails(params, user) {
  const survey = await surveyById(query, id(params.get('survey_id'), 'survey ID'), user);
  return { survey: { ...survey, questions: await questionsBySurvey(query, survey.id) } };
}

export async function createSurvey(body, user) {
  const eventId = id(body.event_id, 'event ID');
  const title = text(body.title, 'survey title', 200, { required: true });
  const description = text(body.description, 'description', 20000, { nullable: true });
  if (!Array.isArray(body.questions) || !body.questions.length || body.questions.length > 100) {
    fail(400, 'Add between 1 and 100 survey questions.');
  }
  const questions = body.questions.map(question => {
    const type = choice(question?.type, 'question type', types);
    const field = text(question.text, 'question', 2000, { required: true });
    const options = type === 'text' ? [] : question.options;
    if (!Array.isArray(options) || options.length > 100 || (type !== 'text' && options.length < 2)) fail(400, 'Invalid question options.');
    const cleaned = options.map(option => text(option, 'option', 255, { required: true }));
    if (new Set(cleaned).size !== cleaned.length) fail(400, 'Use distinct options for each question.');
    return { type, field, options: cleaned };
  });

  return transaction(async run => {
    await requireVisibleEvent(eventId, user, run);
    const { rows: [survey] } = await run<SurveyRow>('insert into attendance_app.surveys (event_id,title,description,created_by) ' +
      'values ($1,$2,$3,$4) returning *', [eventId, title, description, user.id]);
    for (const [index, question] of questions.entries()) {
      const { rows: [record] } = await run('insert into attendance_app.survey_questions ' +
        '(survey_id,question_text,question_type,sort_order) values ($1,$2,$3,$4) returning id',
        [survey.id, question.field, question.type, index]);
      if (question.options.length) await run(
        'insert into attendance_app.survey_options (question_id,option_text,sort_order) ' +
        'select $1, label, ord - 1 from unnest($2::text[]) with ordinality as entries(label, ord)', [record.id, question.options],
      );
    }
    return { survey };
  });
}

export async function updateSurvey(body) {
  const survey = found(await query('update attendance_app.surveys set title=$1,description=$2,is_active=$3,updated_at=' +
    now + ' where id=$4 returning *', [
      text(body.title, 'survey title', 200, { required: true }), text(body.description, 'description', 20000, { nullable: true }),
      body.is_active !== false, id(body.id, 'survey ID'),
    ]), 'Survey not found.');
  return { survey };
}

export async function deleteSurvey(body) {
  found(await query('delete from attendance_app.surveys where id=$1 returning id', [id(body.id, 'survey ID')]), 'Survey not found.');
  return {};
}

export async function submitSurvey(body, user) {
  const surveyId = id(body.survey_id, 'survey ID');
  if (!Array.isArray(body.answers) || !body.answers.length || body.answers.length > 100) fail(400, 'Complete every question.');
  return transaction(async run => {
    const survey = await surveyById(run, surveyId, user, true);
    if (survey.has_submitted) fail(409, 'You already submitted this survey.');
    const questions = await questionsBySurvey(run, surveyId);
    const answers = new Map<string, { answer_text?: unknown; option_ids?: unknown }>(
      body.answers.map(answer => [id(answer?.question_id, 'question ID'), answer]),
    );
    if (answers.size !== questions.length || answers.size !== body.answers.length) fail(400, 'Complete every question.');
    const values = questions.flatMap(question => {
      const answer = answers.get(question.id);
      if (!answer) fail(400, 'Complete every question.');
      if (question.question_type === 'text') return [{
        question: question.id, option: null, answer: text(answer.answer_text, 'answer', 20000, { required: true }),
      }];
      const options = answer.option_ids;
      if (!Array.isArray(options) || options.length === 0 || options.length > question.options.length ||
          (question.question_type === 'single_choice' && options.length !== 1)) fail(400, 'Select valid options for each question.');
      const ids = options.map(option => id(option, 'option ID'));
      if (new Set(ids).size !== ids.length || !ids.every(option => question.options.some(row => row.id === option))) {
        fail(400, 'Select valid options for each question.');
      }
      return ids.map(option => ({ question: question.id, option, answer: null }));
    });
    const response = await run('insert into attendance_app.survey_responses (survey_id,user_id) values ($1,$2) ' +
      'on conflict (survey_id,user_id) do nothing returning id', [surveyId, user.id]);
    if (!response.rowCount) fail(409, 'You already submitted this survey.');
    await run('insert into attendance_app.survey_answers (response_id,question_id,option_id,answer_text) ' +
      'select $1, question, option, answer from jsonb_to_recordset($2::jsonb) as a(question bigint, option bigint, answer text)',
      [response.rows[0].id, JSON.stringify(values)]);
    return {};
  });
}

export async function surveyStats(params) {
  const surveyId = id(params.get('survey_id'), 'survey ID');
  const questions = await questionsBySurvey(query, surveyId);
  const [counts, total] = await Promise.all([
    query<{ question_id: string; option_id: string | null; count: number }>('select a.question_id,a.option_id,count(*)::int as count from attendance_app.survey_answers a ' +
      'join attendance_app.survey_responses r on r.id=a.response_id where r.survey_id=$1 group by a.question_id,a.option_id', [surveyId]),
    query<{ count: number }>('select count(*)::int as count from attendance_app.survey_responses where survey_id=$1', [surveyId]),
  ]);
  const tally = new Map(counts.rows.map(row => [row.question_id + ':' + row.option_id, row.count]));
  return { survey_id: surveyId, total_submissions: total.rows[0].count, questions: questions.map(question => ({
    id: question.id, text: question.question_text, type: question.question_type,
    ...(question.question_type === 'text' ? { text_answer_count: tally.get(question.id + ':null') ?? 0 } : {
      options: question.options.map(option => ({
        id: option.id, text: option.option_text, count: tally.get(question.id + ':' + option.id) ?? 0,
      })),
    }),
  })) };
}

export async function surveyResponses(params) {
  const surveyId = id(params.get('survey_id'), 'survey ID');
  const [responses, answers] = await Promise.all([
    query<{ id: string; user_id: string; submitted_at: string }>('select id,user_id,submitted_at from attendance_app.survey_responses where survey_id=$1 order by submitted_at desc,id desc', [surveyId]),
    query<{ response_id: string; question_id: string; option_id: string | null; answer_text: string | null; option_text: string | null }>('select a.response_id,a.question_id,a.option_id,a.answer_text,o.option_text from attendance_app.survey_answers a ' +
      'left join attendance_app.survey_options o on o.id=a.option_id ' +
      'join attendance_app.survey_responses r on r.id=a.response_id where r.survey_id=$1 order by a.id', [surveyId]),
  ]);
  const groups = Map.groupBy(answers.rows, row => row.response_id);
  return { survey_id: surveyId, responses: responses.rows.map(row => ({ ...row, answers: groups.get(row.id) ?? [] })) };
}
