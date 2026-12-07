import { Router } from 'express';
import prisma from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadImage, uploadVideo, filePath, deleteFile } from '../upload.js';
import { createFeedback, feedbackSelect, privateNoStore } from '../submissionFeedback.js';

const router = Router();

const MAX_IMAGES = 3; // US-02

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000; // v milisekundah

// Preveri podatke iz obrazca questa (US-02).
// Vrne { error } ob napaki ali { data } s pripravljenimi podatki za bazo.
function readQuestForm(body) {
  const { title, description, requirements, reward_amount, deadline } = body;

  if (!title || !description || !requirements || !reward_amount || !deadline) {
    return { error: 'Izpolni vsa polja.' };
  }

  const reward = Number(reward_amount);
  if (isNaN(reward) || reward <= 0) {
    return { error: 'Nagrada mora biti pozitivno število.' };
  }

  // Rok pride kot datum (npr. 2026-12-01) in velja do konca tega dne
  const deadlineDate = new Date(`${deadline}T23:59:59`);
  if (isNaN(deadlineDate) || deadlineDate < new Date(Date.now() + SEVEN_DAYS)) {
    return { error: 'Rok mora biti vsaj 7 dni v prihodnosti.' };
  }

  return { data: { title, description, requirements, reward_amount: reward, deadline: deadlineDate } };
}

// Poišče quest, ki pripada prijavljenemu podjetju; sicer vrne null
async function findOwnQuest(questId, userId) {
  const quest = await prisma.quest.findUnique({
    where: { id: Number(questId) },
    include: { company: true, assets: true },
  });
  if (!quest || quest.company.user_id !== userId) return null;
  return quest;
}

// Ali sme uporabnik videti quest: objavljenega vsi prijavljeni,
// osnutek in quest v pregledu pa samo lastnik in administrator
function canViewQuest(quest, user) {
  const isOwner = quest.company.user_id === user.id;
  const isPublished = ['open', 'judging', 'closed'].includes(quest.status);
  return isOwner || isPublished || user.role === 'admin';
}

const questPageSize = 12;
const maxQuestOffset = 2_147_483_647; // Največji predznačeni 32-bitni odmik.
const questSorts = {
  newest: { created_at: 'desc' },
  reward_desc: { reward_amount: 'desc' },
  deadline_asc: { deadline: 'asc' },
};

function readQuestListQuery(query) {
  const { q = '', minReward, maxReward, deadlineTo, sort = 'newest', page } = query;
  if ([q, minReward, maxReward, deadlineTo, sort, page].some(
    (value) => value !== undefined && typeof value !== 'string',
  )) {
    return { error: 'Vsak parameter seznama mora imeti eno vrednost.' };
  }
  const term = q.trim();
  if (term.length > 120) return { error: 'Iskalni izraz ima lahko največ 120 znakov.' };

  const rewards = [minReward, maxReward].filter((value) => value !== undefined);
  if (rewards.some((value) => !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || !Number.isFinite(Number(value)))) {
    return { error: 'Meji nagrade morata biti nenegativni decimalni števili.' };
  }
  const min = minReward === undefined ? undefined : Number(minReward);
  const max = maxReward === undefined ? undefined : Number(maxReward);
  if (min > max) return { error: 'Najnižja nagrada ne sme presegati najvišje.' };

  let deadline;
  if (deadlineTo !== undefined) {
    const calendarDate = new Date(`${deadlineTo}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadlineTo) || Number.isNaN(calendarDate.getTime())
      || calendarDate.toISOString().slice(0, 10) !== deadlineTo) {
      return { error: 'Najpoznejši rok mora biti veljaven datum v obliki LLLL-MM-DD.' };
    }
    deadline = new Date(`${deadlineTo}T23:59:59.999`);
  }
  if (!Object.hasOwn(questSorts, sort)) return { error: 'Neveljavna razvrstitev.' };

  const pageNumber = Number(page);
  const skip = (pageNumber - 1) * questPageSize;
  if (page !== undefined && (!/^\d+$/.test(page) || pageNumber < 1
    || !Number.isSafeInteger(pageNumber) || skip > maxQuestOffset)) {
    return { error: 'Stran mora biti veljavno pozitivno celo število.' };
  }
  return { term, min, max, deadline, sort, pageNumber, skip };
}

// Seznam odprtih questov (US-16, WF-01).
// Vidijo ga ustvarjalci in admin; podjetje ima samo svoje queste (/mine).
// Za kartico potrebujemo ime podjetja in prvo sliko.
router.get('/', requireAuth('creator', 'admin'), async (req, res) => {
  const filters = readQuestListQuery(req.query);
  if (filters.error) return res.status(400).json({ error: filters.error });

  const { term, min, max, deadline, sort, pageNumber, skip } = filters;
  const where = { status: 'open', deadline: { gte: new Date() } };
  if (deadline) where.deadline.lte = deadline;
  if (min !== undefined || max !== undefined) {
    where.reward_amount = { gte: min, lte: max };
  }
  if (term) {
    const match = { contains: term.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' };
    where.OR = [{ title: match }, { description: match }];
  }
  const query = {
    where,
    include: { company: { select: { name: true } }, assets: { take: 1 } },
    orderBy: [questSorts[sort], { id: 'desc' }],
  };
  if (req.query.page === undefined) return res.json(await prisma.quest.findMany(query));

  const [quests, total] = await Promise.all([
    prisma.quest.findMany({ ...query, skip, take: questPageSize }),
    prisma.quest.count({ where }),
  ]);
  res.json({ quests, page: pageNumber, pageSize: questPageSize, total, totalPages: Math.ceil(total / questPageSize) });
});

// Ustvarjanje questa – shrani se kot osnutek (draft)
router.post('/', requireAuth('company'), async (req, res) => {
  const { error, data } = readQuestForm(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const company = await prisma.company.findUnique({ where: { user_id: req.user.id } });
  const quest = await prisma.quest.create({
    data: { ...data, company_id: company.id }, // status je privzeto draft
  });

  res.status(201).json(quest);
});

// Seznam questov prijavljenega podjetja, najnovejši prvi.
// Mora biti pred potjo /:id, sicer bi Express "mine" razumel kot id.
router.get('/mine', requireAuth('company'), async (req, res) => {
  const quests = await prisma.quest.findMany({
    where: { company: { user_id: req.user.id } },
    orderBy: { created_at: 'desc' },
  });
  res.json(quests);
});

// Podrobnosti questa (WF-02) – uporablja jih tudi obrazec za urejanje
router.get('/:id', privateNoStore, requireAuth(), async (req, res) => {
  const quest = await prisma.quest.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      company: true,
      assets: true,
      // zmagovalna oddaja z imenom avtorja (US-07)
      winner: { select: { id: true, title: true, creator: { select: { display_name: true } } } },
    },
  });
  if (!quest || !canViewQuest(quest, req.user)) {
    return res.status(404).json({ error: 'Quest ne obstaja.' });
  }

  // Ustvarjalcu dodamo še njegovo oddajo, da stran ve, ali je že oddal video
  let mySubmission = null;
  if (req.user.role === 'creator') {
    mySubmission = await prisma.submission.findUnique({
      where: { quest_id_creator_id: { quest_id: quest.id, creator_id: req.user.id } },
      include: { feedback: { select: feedbackSelect } },
    });
  }

  res.json({ ...quest, my_submission: mySubmission });
});

// Urejanje questa – samo lastnik in samo v stanju draft
router.put('/:id', requireAuth('company'), async (req, res) => {
  const quest = await findOwnQuest(req.params.id, req.user.id);
  if (!quest) {
    return res.status(404).json({ error: 'Quest ne obstaja.' });
  }
  if (quest.status !== 'draft') {
    return res.status(400).json({ error: 'Urejati je mogoče samo osnutek.' });
  }

  const { error, data } = readQuestForm(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const updated = await prisma.quest.update({ where: { id: quest.id }, data });
  res.json(updated);
});

// Pošiljanje v pregled adminu (US-02): draft -> in_review
router.post('/:id/submit', requireAuth('company'), async (req, res) => {
  const quest = await findOwnQuest(req.params.id, req.user.id);
  if (!quest) {
    return res.status(404).json({ error: 'Quest ne obstaja.' });
  }
  if (quest.status !== 'draft') {
    return res.status(400).json({ error: 'V pregled je mogoče poslati samo osnutek.' });
  }
  // Osnutek je lahko star, zato rok preverimo še enkrat
  if (quest.deadline < new Date(Date.now() + SEVEN_DAYS)) {
    return res.status(400).json({ error: 'Rok mora biti vsaj 7 dni v prihodnosti. Uredi rok.' });
  }

  const updated = await prisma.quest.update({
    where: { id: quest.id },
    data: { status: 'in_review', rejection_reason: null }, // morebitni stari razlog zavrnitve izbrišemo
  });
  res.json(updated);
});

// Nalaganje referenčne slike (US-02): samo lastnik, samo osnutek, največ 3 slike.
// Najprej preverimo quest, šele nato multer shrani datoteko.
router.post(
  '/:id/images',
  requireAuth('company'),
  async (req, res, next) => {
    const quest = await findOwnQuest(req.params.id, req.user.id);
    if (!quest) {
      return res.status(404).json({ error: 'Quest ne obstaja.' });
    }
    if (quest.status !== 'draft') {
      return res.status(400).json({ error: 'Slike je mogoče dodajati samo osnutku.' });
    }
    if (quest.assets.length >= MAX_IMAGES) {
      return res.status(400).json({ error: `Največ ${MAX_IMAGES} slike.` });
    }
    req.quest = quest;
    next();
  },
  uploadImage,
  async (req, res) => {
    const asset = await prisma.questAsset.create({
      data: {
        quest_id: req.quest.id,
        file_path: req.file.filename,
        type: 'image',
        original_name: req.file.originalname,
      },
    });
    res.status(201).json(asset);
  }
);

// Prikaz slike – enaka pravila kot za ogled questa
router.get('/:id/images/:assetId', requireAuth(), async (req, res) => {
  const asset = await prisma.questAsset.findUnique({
    where: { id: Number(req.params.assetId) },
    include: { quest: { include: { company: true } } },
  });
  if (!asset || asset.quest_id !== Number(req.params.id)) {
    return res.status(404).json({ error: 'Slika ne obstaja.' });
  }

  if (!canViewQuest(asset.quest, req.user)) {
    return res.status(404).json({ error: 'Slika ne obstaja.' });
  }

  res.sendFile(filePath(asset.file_path));
});

// Brisanje slike: samo lastnik, samo osnutek
router.delete('/:id/images/:assetId', requireAuth('company'), async (req, res) => {
  const quest = await findOwnQuest(req.params.id, req.user.id);
  const asset = quest?.assets.find((a) => a.id === Number(req.params.assetId));
  if (!asset) {
    return res.status(404).json({ error: 'Slika ne obstaja.' });
  }
  if (quest.status !== 'draft') {
    return res.status(400).json({ error: 'Slike je mogoče brisati samo osnutku.' });
  }

  await prisma.questAsset.delete({ where: { id: asset.id } });
  deleteFile(asset.file_path);
  res.json({ ok: true });
});

// Oddaja videa (US-04): samo ustvarjalec, samo odprt quest (do roka), samo ena oddaja.
// Najprej preverimo quest in prejšnjo oddajo, šele nato multer shrani video.
router.post(
  '/:id/submissions',
  requireAuth('creator'),
  async (req, res, next) => {
    const quest = await prisma.quest.findUnique({ where: { id: Number(req.params.id) } });
    // Po roku je quest že v stanju judging (closeExpiredQuests), zato zadošča preverjanje stanja
    if (!quest || quest.status !== 'open') {
      return res.status(400).json({ error: 'Oddaja je mogoča samo na odprt quest pred rokom.' });
    }

    const existing = await prisma.submission.findUnique({
      where: { quest_id_creator_id: { quest_id: quest.id, creator_id: req.user.id } },
    });
    if (existing) {
      return res.status(400).json({ error: 'Na ta quest si že oddal video.' });
    }

    req.quest = quest;
    next();
  },
  uploadVideo,
  async (req, res) => {
    // Besedilna polja multer prebere skupaj z videom
    const { title, description, ai_tool } = req.body;
    if (!title || !description || !ai_tool) {
      deleteFile(req.file.filename); // video brez podatkov ne potrebujemo
      return res.status(400).json({ error: 'Izpolni vsa polja.' });
    }

    const submission = await prisma.submission.create({
      data: {
        quest_id: req.quest.id,
        creator_id: req.user.id,
        title,
        description,
        ai_tool,
        video_path: req.file.filename, // stanje je privzeto pending
      },
    });
    res.status(201).json(submission);
  }
);

// Odobrene oddaje na questu za podjetje (US-07, WF-04).
// Podjetje vidi samo odobrene oddaje (US-05) in samo na svojih questih.
router.post('/:questId/submissions/:submissionId/feedback', privateNoStore, requireAuth('company'), createFeedback);

router.get('/:id/submissions', privateNoStore, requireAuth('company'), async (req, res) => {
  const quest = await findOwnQuest(req.params.id, req.user.id);
  if (!quest) {
    return res.status(404).json({ error: 'Quest ne obstaja.' });
  }

  const submissions = await prisma.submission.findMany({
    where: { quest_id: quest.id, status: 'approved' },
    include: {
      creator: { select: { display_name: true } },
      feedback: { select: { ...feedbackSelect, author_company_id: true } },
    },
    orderBy: { created_at: 'asc' },
  });
  res.json(submissions.map(({ feedback, ...submission }) => ({
    ...submission,
    feedback: feedback?.author_company_id === quest.company.id
      ? { comment: feedback.comment, created_at: feedback.created_at }
      : null,
  })));
});

// Izbor zmagovalca (US-07): samo lastnik, quest v stanju judging, samo odobrena oddaja.
// Quest ob tem preide v closed, izbire ni mogoče razveljaviti.
router.post('/:id/winner', requireAuth('company'), async (req, res) => {
  const quest = await findOwnQuest(req.params.id, req.user.id);
  if (!quest) {
    return res.status(404).json({ error: 'Quest ne obstaja.' });
  }
  if (quest.status !== 'judging') {
    return res.status(400).json({ error: 'Zmagovalca je mogoče izbrati samo enkrat in šele po izteku roka.' });
  }

  // Oddaja mora obstajati, biti na tem questu in biti odobrena
  const submission = await prisma.submission.findFirst({
    where: { id: Number(req.body.submission_id) || 0, quest_id: quest.id, status: 'approved' },
  });
  if (!submission) {
    return res.status(400).json({ error: 'Izbrati je mogoče samo odobreno oddajo na tem questu.' });
  }

  const updated = await prisma.quest.update({
    where: { id: quest.id },
    data: { status: 'closed', winner_submission_id: submission.id },
  });
  res.json(updated);
});

export default router;
