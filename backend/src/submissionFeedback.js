import prisma from './db.js';

export const feedbackSelect = { comment: true, created_at: true };

export function privateNoStore(_req, res, next) {
  res.set('Cache-Control', 'private, no-store');
  next();
}

function isValidId(value) {
  return value.length > 0 && !/\D/.test(value) && Number(value) > 0 && Number(value) <= 2_147_483_647;
}

function readComment(body) {
  if (!body || Array.isArray(body) || Object.keys(body).length !== 1 || typeof body.comment !== 'string') {
    return null;
  }
  const comment = body.comment.replace(/\r\n?/g, '\n').trim();
  if (!comment || [...comment].length > 500 || !comment.isWellFormed() || comment.includes('\0')) return null;
  return comment;
}

export async function createFeedback(req, res) {
  const { questId, submissionId } = req.params;
  if (!isValidId(questId) || !isValidId(submissionId)) {
    return res.status(400).json({ error: 'Neveljaven ID questa ali oddaje.' });
  }
  if (req.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return res.status(415).json({ error: 'Zahtevana je vsebina application/json.' });
  }
  const comment = readComment(req.body);
  if (!comment) {
    return res.status(400).json({ error: 'Vnesi veljavno povratno informacijo z 1 do 500 znaki.' });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const [submission] = await tx.$queryRaw`
        SELECT s.status, q.status AS quest_status, c.id AS company_id
        FROM submissions s
        JOIN quests q ON q.id = s.quest_id
        JOIN companies c ON c.id = q.company_id
        WHERE s.id = ${Number(submissionId)} AND q.id = ${Number(questId)} AND c.user_id = ${req.user.id}
        FOR UPDATE OF s
      `;
      if (!submission) return { status: 404, error: 'Oddaja ne obstaja.' };
      if (submission.status !== 'approved' || !['open', 'judging', 'closed'].includes(submission.quest_status)) {
        return { status: 409, error: 'Na to oddajo trenutno ni mogoče dodati povratne informacije.' };
      }

      const feedback = await tx.submissionFeedback.create({
        data: { submission_id: Number(submissionId), author_company_id: submission.company_id, comment },
        select: feedbackSelect,
      });
      return { status: 201, feedback };
    });
    if (result.error) return res.status(result.status).json({ error: result.error });
    return res.status(201).json({ submission_id: Number(submissionId), feedback: result.feedback });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Povratna informacija za to oddajo že obstaja.' });
    }
    return res.status(500).json({ error: 'Povratne informacije ni bilo mogoče shraniti.' });
  }
}

export function feedbackJsonError(err, req, res, next) {
  if (req.method !== 'POST' || !/^\/api\/quests\/[^/]+\/submissions\/[^/]+\/feedback\/?$/i.test(req.path)) {
    return next(err);
  }
  res.set('Cache-Control', 'private, no-store');
  const errors = {
    400: 'Neveljavno telo JSON.',
    413: 'Telo zahtevka je preveliko.',
    415: 'Nepodprta vrsta vsebine.',
  };
  const status = Object.hasOwn(errors, err.status) ? err.status : 500;
  return res.status(status).json({ error: errors[status] ?? 'Zahtevka ni bilo mogoče obdelati.' });
}
