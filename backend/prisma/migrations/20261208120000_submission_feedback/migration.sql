CREATE TABLE "submission_feedback" (
    "submission_id" INTEGER NOT NULL,
    "author_company_id" INTEGER NOT NULL,
    "comment" VARCHAR(500) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_feedback_pkey" PRIMARY KEY ("submission_id"),
    CONSTRAINT "submission_feedback_comment_length_check" CHECK (char_length("comment") BETWEEN 1 AND 500),
    CONSTRAINT "submission_feedback_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "submission_feedback_author_company_id_fkey" FOREIGN KEY ("author_company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
